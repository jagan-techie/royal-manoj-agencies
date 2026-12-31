import mongoose, { Schema, Document } from 'mongoose';

export interface IBanner extends Document {
  title: string;
  subtitle?: string;
  badge?: string;
  ctaLabel?: string;
  ctaLink?: string;
  image?: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
}

const bannerSchema = new Schema<IBanner>(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    subtitle: { type: String, trim: true, maxlength: 280 },
    badge: { type: String, trim: true, maxlength: 60 },
    ctaLabel: { type: String, trim: true, maxlength: 60 },
    ctaLink: { type: String, trim: true, maxlength: 240 },
    image: { type: String, trim: true },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Banner = mongoose.model<IBanner>('Banner', bannerSchema);

export interface ITestimonial extends Document {
  authorName: string;
  roleOrCompany?: string;
  quote: string;
  rating: number;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
}

const testimonialSchema = new Schema<ITestimonial>(
  {
    authorName: { type: String, required: true, trim: true, maxlength: 100 },
    roleOrCompany: { type: String, trim: true, maxlength: 120 },
    quote: { type: String, required: true, trim: true, maxlength: 600 },
    rating: { type: Number, min: 1, max: 5, default: 5 },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Testimonial = mongoose.model<ITestimonial>('Testimonial', testimonialSchema);
