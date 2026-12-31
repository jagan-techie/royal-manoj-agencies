import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IReview extends Document {
  product?: Types.ObjectId;
  user?: Types.ObjectId;
  authorName: string;
  companyName?: string;
  rating: number;
  title?: string;
  comment: string;
  type: 'product' | 'feedback';
  isApproved: boolean;
  isFeatured: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const reviewSchema = new Schema<IReview>(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User' },
    authorName: { type: String, required: true, trim: true, maxlength: 100 },
    companyName: { type: String, trim: true, maxlength: 120 },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, trim: true, maxlength: 140 },
    comment: { type: String, required: true, trim: true, maxlength: 1500 },
    type: { type: String, enum: ['product', 'feedback'], default: 'product', index: true },
    isApproved: { type: Boolean, default: false, index: true },
    isFeatured: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Review = mongoose.model<IReview>('Review', reviewSchema);
