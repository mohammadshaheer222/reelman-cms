import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/apiMiddleware';
import { connectDB } from '@/lib/db';
import Conversation from '@/models/Conversation';
import Message from '@/models/Message';

// GET /api/chat/conversations - List all active conversations for the user
export async function GET(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error || !user) return error || NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    await connectDB();
    const conversations = await Conversation.find({
      userId: user.userId,
      isArchived: false,
    })
      .sort({ updatedAt: -1 })
      .limit(30)
      .lean();

    return NextResponse.json({
      success: true,
      data: conversations.map((c) => ({
        id: String(c._id),
        title: c.title,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      })),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to list conversations';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

// POST /api/chat/conversations - Create a new empty conversation
export async function POST(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error || !user) return error || NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    await connectDB();
    const body = await request.json().catch(() => ({}));
    const title = (body.title || 'New Conversation').trim();

    const conversation = await Conversation.create({
      userId: user.userId,
      title,
    });

    return NextResponse.json({
      success: true,
      data: {
        id: String(conversation._id),
        title: conversation.title,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to create conversation';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
