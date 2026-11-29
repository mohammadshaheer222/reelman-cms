import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAuth } from '@/lib/apiMiddleware';
import { connectDB } from '@/lib/db';
import Conversation from '@/models/Conversation';
import Message from '@/models/Message';
import { CRM_TOOLS, executeToolCall, buildSystemPrompt } from '@/lib/openaiService';
import { generateLocalCRMResponse } from '@/lib/localCRMQueryEngine';

export const runtime = 'nodejs';

interface OpenAIMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content?: string | null;
  name?: string;
  tool_call_id?: string;
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: {
      name: string;
      arguments: string;
    };
  }>;
}

export async function POST(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error || !user) return error || NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const apiKey = process.env.OPENAI_API_KEY?.trim();

  try {
    await connectDB();
    const body = await request.json();
    const { message, conversationId } = body;

    if (!message || typeof message !== 'string' || !message.trim()) {
      return NextResponse.json({ error: 'Message content is required' }, { status: 400 });
    }

    const trimmedMsg = message.trim();
    let convDoc;

    if (conversationId && mongoose.Types.ObjectId.isValid(conversationId)) {
      convDoc = await Conversation.findOne({
        _id: conversationId,
        userId: user.userId,
      });
    }

    if (!convDoc) {
      // Auto-generate title from first 30 chars of prompt
      const autoTitle = trimmedMsg.length > 40 ? `${trimmedMsg.substring(0, 40)}...` : trimmedMsg;
      convDoc = await Conversation.create({
        userId: user.userId,
        title: autoTitle,
      });
    }

    // Persist user message
    await Message.create({
      conversationId: convDoc._id,
      userId: user.userId,
      role: 'user',
      content: trimmedMsg,
    });

    // If no valid OpenAI key is supplied, run our Built-In Natural Language CRM Engine directly
    const isLocalEngine = !apiKey || apiKey === 'YOUR_OPENAI_API_KEY_HERE' || apiKey === 'free';

    if (isLocalEngine) {
      const simulatedText = await generateLocalCRMResponse(user, trimmedMsg);

      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          // Emit metadata event
          const metaPayload = JSON.stringify({
            type: 'meta',
            conversationId: String(convDoc._id),
            title: convDoc.title,
          });
          controller.enqueue(encoder.encode(`data: ${metaPayload}\n\n`));

          // Stream response by lines or clean words so newlines are preserved accurately
          const tokens = simulatedText.split(/(?<=\n)/);
          for (const token of tokens) {
            const tokenEvent = JSON.stringify({ type: 'token', content: token });
            controller.enqueue(encoder.encode(`data: ${tokenEvent}\n\n`));
            await new Promise((resolve) => setTimeout(resolve, 35));
          }

          // Persist assistant response
          await Message.create({
            conversationId: convDoc._id,
            userId: user.userId,
            role: 'assistant',
            content: simulatedText,
          });
          await Conversation.findByIdAndUpdate(convDoc._id, { updatedAt: new Date() });

          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'done' })}\n\n`));
          controller.close();
        },
      });

      return new Response(stream, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        },
      });
    }

    // Load recent conversation history (last 12 messages for cost and context balance)
    const recentMessages = await Message.find({ conversationId: convDoc._id })
      .sort({ createdAt: 1 })
      .limit(16)
      .lean();

    const openAiMessages: OpenAIMessage[] = [
      {
        role: 'system',
        content: buildSystemPrompt(user.name, user.role),
      },
    ];

    for (const msg of recentMessages) {
      if (msg.role === 'user') {
        openAiMessages.push({ role: 'user', content: msg.content });
      } else if (msg.role === 'assistant') {
        if (msg.toolCalls && msg.toolCalls.length > 0) {
          openAiMessages.push({
            role: 'assistant',
            content: msg.content || null,
            tool_calls: msg.toolCalls.map((tc) => ({
              id: tc.id,
              type: 'function',
              function: {
                name: tc.name,
                arguments: tc.arguments,
              },
            })),
          });
        } else {
          openAiMessages.push({ role: 'assistant', content: msg.content });
        }
      } else if (msg.role === 'tool') {
        openAiMessages.push({
          role: 'tool',
          tool_call_id: msg.toolCallId || '',
          content: msg.content,
        });
      }
    }

    // OpenAI-compatible Chat Completions endpoint
    const baseURL = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const OPENAI_URL = `${baseURL}/chat/completions`;
    const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

    // Step 1: Tool resolution loop (up to 4 multi-turn tool hops)
    let currentIteration = 0;
    const maxIterations = 4;

    while (currentIteration < maxIterations) {
      currentIteration++;

      const res = await fetch(OPENAI_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: MODEL,
          messages: openAiMessages,
          tools: CRM_TOOLS,
          tool_choice: 'auto',
          temperature: 0.2,
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        console.error('OpenAI tool request error:', errText);
        throw new Error(`OpenAI API error: ${res.statusText}`);
      }

      const completion = await res.json();
      const choice = completion.choices?.[0];
      const assistantMessage = choice?.message;

      if (!assistantMessage) {
        throw new Error('Received empty response from OpenAI');
      }

      // If OpenAI did not call any tools, break out and stream the response
      if (!assistantMessage.tool_calls || assistantMessage.tool_calls.length === 0) {
        break;
      }

      // Record assistant's tool-call intent
      openAiMessages.push({
        role: 'assistant',
        content: assistantMessage.content || null,
        tool_calls: assistantMessage.tool_calls,
      });

      // Execute each requested tool in parallel
      const toolPromises = assistantMessage.tool_calls.map(async (tc: any) => {
        let parsedArgs = {};
        try {
          parsedArgs = tc.function.arguments ? JSON.parse(tc.function.arguments) : {};
        } catch {
          parsedArgs = {};
        }

        const toolResult = await executeToolCall(user, tc.function.name, parsedArgs);
        return {
          id: tc.id,
          name: tc.function.name,
          result: JSON.stringify(toolResult),
        };
      });

      const executedTools = await Promise.all(toolPromises);

      // Append tool responses into conversation context
      for (const t of executedTools) {
        openAiMessages.push({
          role: 'tool',
          tool_call_id: t.id,
          content: t.result,
        });
      }
    }

    // Step 2: Stream final response with SSE
    const streamRes = await fetch(OPENAI_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: openAiMessages,
        stream: true,
        temperature: 0.3,
      }),
    });

    if (!streamRes.ok || !streamRes.body) {
      const errText = await streamRes.text();
      throw new Error(`OpenAI stream request failed: ${errText}`);
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    let accumulatedContent = '';

    const stream = new ReadableStream({
      async start(controller) {
        // First, emit metadata event containing conversationId
        const metaPayload = JSON.stringify({
          type: 'meta',
          conversationId: String(convDoc._id),
          title: convDoc.title,
        });
        controller.enqueue(encoder.encode(`data: ${metaPayload}\n\n`));

        const reader = streamRes.body!.getReader();
        let buffer = '';

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith('data:')) continue;
              const dataStr = trimmed.replace(/^data:\s*/, '');
              if (dataStr === '[DONE]') {
                continue;
              }

              try {
                const parsed = JSON.parse(dataStr);
                const delta = parsed.choices?.[0]?.delta?.content;
                if (delta) {
                  accumulatedContent += delta;
                  const chunkEvent = JSON.stringify({
                    type: 'token',
                    content: delta,
                  });
                  controller.enqueue(encoder.encode(`data: ${chunkEvent}\n\n`));
                }
              } catch {
                // Ignore malformed partial chunks
              }
            }
          }

          // Persist the assistant response in MongoDB
          if (accumulatedContent.trim()) {
            await Message.create({
              conversationId: convDoc._id,
              userId: user.userId,
              role: 'assistant',
              content: accumulatedContent,
            });

            await Conversation.findByIdAndUpdate(convDoc._id, {
              updatedAt: new Date(),
            });
          }

          const doneEvent = JSON.stringify({ type: 'done' });
          controller.enqueue(encoder.encode(`data: ${doneEvent}\n\n`));
          controller.close();
        } catch (streamErr) {
          console.error('Streaming error:', streamErr);
          controller.error(streamErr);
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  } catch (err: unknown) {
    console.error('Chat API Error:', err);
    const msg = err instanceof Error ? err.message : 'Chat assistant failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
