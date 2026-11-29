import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAuth } from '@/lib/apiMiddleware';
import { connectDB } from '@/lib/db';
import Conversation from '@/models/Conversation';
import Message from '@/models/Message';

// GET /api/chat/conversations/[id] - Load messages for a conversation
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error, user } = await requireAuth(request);
  if (error || !user) return error || NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: 'Invalid conversation ID' }, { status: 400 });
  }

  try {
    await connectDB();
    const conversation = await Conversation.findOne({
      _id: id,
      userId: user.userId,
    }).lean();

    if (!conversation) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    }

    const messages = await Message.find({
      conversationId: id,
      role: { $in: ['user', 'assistant'] }, // User and Assistant messages only for display
    })
      .sort({ createdAt: 1 })
      .lean();

    return NextResponse.json({
      success: true,
      conversation: {
        id: String(conversation._id),
        title: conversation.title,
        createdAt: conversation.createdAt,
      },
      messages: messages.map((m) => ({
        id: String(m._id),
        role: m.role,
        content: m.content,
        createdAt: m.createdAt,
      })),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to fetch conversation';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

// DELETE /api/chat/conversations/[id] - Archive/Delete conversation
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error, user } = await requireAuth(request);
  if (error || !user) return error || NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: 'Invalid conversation ID' }, { status: 400 });
  }

  try {
    await connectDB();
    const result = await Conversation.findOneAndUpdate(
      { _id: id, userId: user.userId },
      { isArchived: true }
    );

    if (!result) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Conversation deleted' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to delete conversation';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
