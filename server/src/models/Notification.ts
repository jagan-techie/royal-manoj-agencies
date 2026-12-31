import mongoose, { Schema, Document, Types } from 'mongoose';

export interface INotification extends Document {
  recipient?: Types.ObjectId | null;
  recipientRole: 'admin' | 'customer' | 'wholesale';
  type: 'order' | 'enquiry' | 'quotation' | 'low_stock' | 'wholesale_request' | 'review';
  title: string;
  message: string;
  link?: string;
  isRead: boolean;
  createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    recipient: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    recipientRole: {
      type: String,
      enum: ['admin', 'customer', 'wholesale'],
      default: 'admin',
      index: true,
    },
    type: {
      type: String,
      enum: ['order', 'enquiry', 'quotation', 'low_stock', 'wholesale_request', 'review'],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    link: { type: String, trim: true },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);
