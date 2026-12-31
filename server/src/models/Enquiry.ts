import mongoose, { Schema, Document, Types } from 'mongoose';

export type EnquiryType = 'product' | 'bulk' | 'general' | 'feedback' | 'wholesale_application';
export type EnquiryStatus = 'new' | 'in_review' | 'responded' | 'closed';

export interface IEnquiry extends Document {
  referenceNumber: string;
  user?: Types.ObjectId;
  enquiryType: EnquiryType;
  customerType: 'retail' | 'wholesale';
  customerName: string;
  email: string;
  phone: string;
  companyName?: string;
  product?: Types.ObjectId;
  productName?: string;
  partNumber?: string;
  quantity?: number;
  message: string;
  status: EnquiryStatus;
  adminResponse?: string;
  source: 'website' | 'whatsapp' | 'hero_3d' | 'catalog';
  createdAt: Date;
  updatedAt: Date;
}

const enquirySchema = new Schema<IEnquiry>(
  {
    referenceNumber: { type: String, required: true, unique: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    enquiryType: {
      type: String,
      enum: ['product', 'bulk', 'general', 'feedback', 'wholesale_application'],
      default: 'general',
      index: true,
    },
    customerType: { type: String, enum: ['retail', 'wholesale'], default: 'retail', index: true },
    customerName: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    phone: { type: String, required: true, trim: true, maxlength: 40 },
    companyName: { type: String, trim: true, maxlength: 160 },
    product: { type: Schema.Types.ObjectId, ref: 'Product' },
    productName: { type: String, trim: true },
    partNumber: { type: String, trim: true },
    quantity: { type: Number, min: 1 },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
    status: {
      type: String,
      enum: ['new', 'in_review', 'responded', 'closed'],
      default: 'new',
      index: true,
    },
    adminResponse: { type: String, trim: true, maxlength: 2000 },
    source: {
      type: String,
      enum: ['website', 'whatsapp', 'hero_3d', 'catalog'],
      default: 'website',
    },
  },
  { timestamps: true }
);

export const Enquiry = mongoose.model<IEnquiry>('Enquiry', enquirySchema);
