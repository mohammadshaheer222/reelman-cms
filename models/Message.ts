import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IToolCallRecord {
  id: string;
  name: string;
  arguments: string;
}

export interface IMessageDoc extends Document {
  conversationId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  toolCallId?: string;
  toolCalls?: IToolCallRecord[];
  createdAt: Date;
  updatedAt: Date;
}

const ToolCallRecordSchema = new Schema<IToolCallRecord>(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    arguments: { type: String, required: true },
  },
  { _id: false }
);

const MessageSchema = new Schema<IMessageDoc>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: {
      type: String,
      enum: ['user', 'assistant', 'system', 'tool'],
      required: true,
    },
    content: { type: String, default: '' },
    toolCallId: { type: String },
    toolCalls: [ToolCallRecordSchema],
  },
  { timestamps: true }
);

MessageSchema.index({ conversationId: 1, createdAt: 1 });

const Message: Model<IMessageDoc> =
  mongoose.models.Message || mongoose.model<IMessageDoc>('Message', MessageSchema);

export default Message;
