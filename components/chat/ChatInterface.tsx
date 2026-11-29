'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Send,
  Plus,
  Trash2,
  Copy,
  Check,
  Bot,
  User as UserIcon,
  HelpCircle,
  TrendingUp,
  Calendar,
  AlertCircle,
  DollarSign,
  Users,
  ChevronRight,
  MessageSquare,
} from 'lucide-react';
import { MarkdownRenderer } from './MarkdownRenderer';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';

interface ChatMessage {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
}

interface ConversationSummary {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

const SUGGESTED_PROMPTS = [
  {
    icon: TrendingUp,
    label: 'Business summary',
    query: 'Give me a summary of my business this month.',
  },
  {
    icon: DollarSign,
    label: 'Pending payments',
    query: 'Which clients have pending payments and what are the amounts?',
  },
  {
    icon: Calendar,
    label: 'Upcoming shoots',
    query: 'Who are my upcoming clients and booked shoots?',
  },
  {
    icon: Users,
    label: 'December clients',
    query: 'Show clients booked for December and their statuses.',
  },
  {
    icon: HelpCircle,
    label: 'Advance not paid',
    query: "Which clients haven't paid their advance?",
  },
  {
    icon: AlertCircle,
    label: 'Pending clients',
    query: 'Show all clients whose status is pending.',
  },
];

export function ChatInterface() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  // Load conversation list
  const fetchConversations = async () => {
    try {
      const res = await fetch('/api/chat/conversations');
      if (res.ok) {
        const json = await res.json();
        setConversations(json.data || []);
      }
    } catch (err) {
      console.error('Failed to load conversations', err);
    }
  };

  useEffect(() => {
    fetchConversations();
  }, []);

  // Switch conversation
  const loadConversation = async (convId: string) => {
    try {
      setErrorMsg(null);
      setIsLoading(true);
      setActiveConvId(convId);
      const res = await fetch(`/api/chat/conversations/${convId}`);
      if (res.ok) {
        const json = await res.json();
        setMessages(
          (json.messages || []).map((m: any) => ({
            id: m.id,
            role: m.role,
            content: m.content,
          }))
        );
      }
    } catch (err) {
      console.error('Failed to load conversation', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Start new conversation
  const startNewConversation = () => {
    setActiveConvId(null);
    setMessages([]);
    setErrorMsg(null);
    setInput('');
    textareaRef.current?.focus();
  };

  // Delete conversation
  const deleteConversation = async (convId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await fetch(`/api/chat/conversations/${convId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setConversations((prev) => prev.filter((c) => c.id !== convId));
        if (activeConvId === convId) {
          startNewConversation();
        }
      }
    } catch (err) {
      console.error('Failed to delete conversation', err);
    }
  };

  // Copy response
  const handleCopy = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  // Send message with streaming
  const handleSend = async (overridePrompt?: string) => {
    const textToSend = (overridePrompt ?? input).trim();
    if (!textToSend || isLoading) return;

    setErrorMsg(null);
    setInput('');
    setIsLoading(true);

    // Optimistically append user message
    const newMessages: ChatMessage[] = [
      ...messages,
      { role: 'user', content: textToSend },
      { role: 'assistant', content: '' },
    ];
    setMessages(newMessages);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend,
          conversationId: activeConvId,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || 'Failed to get response from assistant');
      }

      if (!res.body) {
        throw new Error('ReadableStream not supported by browser');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = '';
      let buffer = '';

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
          if (!dataStr) continue;

          try {
            const parsed = JSON.parse(dataStr);
            if (parsed.type === 'meta') {
              if (parsed.conversationId && parsed.conversationId !== activeConvId) {
                setActiveConvId(parsed.conversationId);
                fetchConversations();
              }
            } else if (parsed.type === 'token') {
              accumulated += parsed.content;
              setMessages((prev) => {
                const updated = [...prev];
                const last = updated[updated.length - 1];
                if (last && last.role === 'assistant') {
                  last.content = accumulated;
                }
                return updated;
              });
            } else if (parsed.type === 'done') {
              // Complete
            }
          } catch {
            // Partial JSON ignore
          }
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error communicating with AI assistant';
      setErrorMsg(message);
      // Remove placeholder assistant message on immediate failure
      setMessages((prev) => {
        if (prev.length > 0 && prev[prev.length - 1].role === 'assistant' && !prev[prev.length - 1].content) {
          return prev.slice(0, -1);
        }
        return prev;
      });
    } finally {
      setIsLoading(false);
      fetchConversations();
    }
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] w-full overflow-hidden bg-gray-50/50 dark:bg-[#0d0f12]">
      {/* Sidebar: Conversations history */}
      <aside className="hidden md:flex w-72 flex-col border-r border-gray-200/80 dark:border-neutral-800 bg-white dark:bg-[#111317]">
        {/* New chat action */}
        <div className="p-4 border-b border-gray-100 dark:border-neutral-800">
          <button
            onClick={startNewConversation}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#111827] dark:bg-white text-white dark:text-[#111827] text-xs font-semibold shadow-xs hover:opacity-90 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Conversation</span>
          </button>
        </div>

        {/* Conversation list */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-gray-400">
            Recent Chats
          </div>
          {conversations.length === 0 ? (
            <div className="py-8 text-center text-xs text-gray-400">
              No previous chats yet
            </div>
          ) : (
            conversations.map((c) => {
              const active = c.id === activeConvId;
              return (
                <div
                  key={c.id}
                  onClick={() => loadConversation(c.id)}
                  className={cn(
                    'group flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium cursor-pointer transition-colors',
                    active
                      ? 'bg-gray-100 dark:bg-neutral-800 text-gray-900 dark:text-white font-semibold'
                      : 'text-gray-600 dark:text-neutral-400 hover:bg-gray-50 dark:hover:bg-neutral-800/50 hover:text-gray-900 dark:hover:text-white'
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0 pr-2">
                    <MessageSquare className="w-3.5 h-3.5 shrink-0 text-gray-400" />
                    <span className="truncate">{c.title || 'Untitled Chat'}</span>
                  </div>
                  <button
                    onClick={(e) => deleteConversation(c.id, e)}
                    className="opacity-0 group-hover:opacity-100 p-1 hover:text-red-500 rounded transition-opacity"
                    title="Delete chat"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Assistant Info Footer */}
        <div className="p-3 border-t border-gray-100 dark:border-neutral-800 bg-gray-50/50 dark:bg-neutral-900/40">
          <div className="flex items-center gap-2 text-[11px] text-gray-500 dark:text-neutral-400">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            <span>Powered by OpenAI & Reelman CRM Data</span>
          </div>
        </div>
      </aside>

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col h-full overflow-hidden bg-white dark:bg-[#111317]">
        {/* Chat Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-6 md:px-8 space-y-6">
          {messages.length === 0 ? (
            /* Welcome / Zero State */
            <div className="max-w-2xl mx-auto py-8 text-center space-y-6">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 shadow-xs">
                <Sparkles className="w-7 h-7" />
              </div>

              <div>
                <h2 className="text-xl font-black text-gray-900 dark:text-white">
                  Photographers AI Assistant
                </h2>
                <p className="text-xs text-gray-500 dark:text-neutral-400 mt-1 max-w-md mx-auto">
                  Ask questions about your bookings, revenue, pending payments, calendar schedule, or specific clients in natural language.
                </p>
              </div>

              {/* Suggested Questions Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-4 text-left">
                {SUGGESTED_PROMPTS.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={idx}
                      onClick={() => handleSend(item.query)}
                      className="p-3 rounded-xl border border-gray-200/90 dark:border-neutral-800 bg-white dark:bg-[#13161c] hover:border-gray-900 dark:hover:border-neutral-600 hover:shadow-xs transition-all text-left group cursor-pointer"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[11px] font-bold text-gray-700 dark:text-neutral-200 flex items-center gap-1.5">
                          <Icon className="w-3.5 h-3.5 text-indigo-500" />
                          {item.label}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-gray-400 group-hover:translate-x-0.5 transition-transform" />
                      </div>
                      <p className="text-[11px] text-gray-500 dark:text-neutral-400 line-clamp-2">
                        &quot;{item.query}&quot;
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-5">
              {messages.map((msg, idx) => {
                const isAssistant = msg.role === 'assistant';
                return (
                  <div
                    key={idx}
                    className={cn(
                      'flex items-start gap-3.5',
                      isAssistant ? 'justify-start' : 'justify-end'
                    )}
                  >
                    {isAssistant && (
                      <div className="w-8 h-8 rounded-xl bg-indigo-600 dark:bg-indigo-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                        <Bot className="w-4 h-4" />
                      </div>
                    )}

                    <div
                      className={cn(
                        'max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed transition-all relative group',
                        isAssistant
                          ? 'bg-gray-50/90 dark:bg-neutral-800/60 text-gray-900 dark:text-white border border-gray-100 dark:border-neutral-800 shadow-xs'
                          : 'bg-[#111827] dark:bg-white text-white dark:text-[#111827] font-medium'
                      )}
                    >
                      {isAssistant ? (
                        <>
                          {msg.content ? (
                            <MarkdownRenderer content={msg.content} />
                          ) : (
                            /* Typing indicator */
                            <div className="flex items-center gap-1.5 py-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce" />
                              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce [animation-delay:0.2s]" />
                              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce [animation-delay:0.4s]" />
                              <span className="text-[11px] text-gray-400 ml-2">Consulting database...</span>
                            </div>
                          )}

                          {msg.content && (
                            <div className="mt-2.5 pt-2 border-t border-gray-200/50 dark:border-neutral-700/50 flex items-center justify-between">
                              <span className="text-[10px] text-gray-400">
                                Verified via CRM database
                              </span>
                              <button
                                onClick={() => handleCopy(msg.content, idx)}
                                className="inline-flex items-center gap-1 text-[11px] text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors cursor-pointer"
                                title="Copy response"
                              >
                                {copiedIndex === idx ? (
                                  <>
                                    <Check className="w-3 h-3 text-green-500" />
                                    <span className="text-green-500">Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="whitespace-pre-wrap">{msg.content}</div>
                      )}
                    </div>

                    {!isAssistant && (
                      <div className="w-8 h-8 rounded-xl bg-gray-200 dark:bg-neutral-700 text-gray-700 dark:text-gray-200 flex items-center justify-center shrink-0">
                        <UserIcon className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                );
              })}

              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Bar */}
        <div className="p-4 border-t border-gray-200/80 dark:border-neutral-800 bg-white dark:bg-[#111317]">
          <div className="max-w-3xl mx-auto">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-center gap-2 bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 rounded-2xl px-3 py-2 focus-within:ring-2 focus-within:ring-[#111827] dark:focus-within:ring-white transition-all shadow-xs"
            >
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                rows={1}
                placeholder="Ask about clients, revenue, shoots, pending payments..."
                className="flex-1 bg-transparent border-0 outline-none resize-none text-xs text-gray-900 dark:text-white placeholder-gray-400 py-1 max-h-32"
              />
              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                className={cn(
                  'p-2 rounded-xl transition-all cursor-pointer',
                  input.trim() && !isLoading
                    ? 'bg-[#111827] dark:bg-white text-white dark:text-[#111827] shadow-xs'
                    : 'text-gray-400 bg-transparent cursor-not-allowed'
                )}
                title="Send query"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
            <p className="text-[10px] text-center text-gray-400 mt-2">
              The AI assistant retrieves real-time data directly from your MongoDB CRM collections.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
