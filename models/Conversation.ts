import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IConversationDoc extends Document {
  userId: mongoose.Types.ObjectId;
  title: string;
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ConversationSchema = new Schema<IConversationDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, default: 'New Conversation', trim: true },
    isArchived: { type: Boolean, default: false },
  },
  { timestamps: true }
);

ConversationSchema.index({ userId: 1, updatedAt: -1 });

const Conversation: Model<IConversationDoc> =
  mongoose.models.Conversation ||
  mongoose.model<IConversationDoc>('Conversation', ConversationSchema);

export default Conversation;
