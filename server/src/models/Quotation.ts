import mongoose, { Schema, Document, Types } from 'mongoose';

export type QuotationStatus = 'pending' | 'quoted' | 'accepted' | 'rejected' | 'expired';

export interface IQuotationItem {
  product?: Types.ObjectId;
  name: string;
  partNumber?: string;
  requestedQty: number;
  quotedUnitPrice?: number | null;
  lineTotal?: number | null;
  notes?: string;
}

export interface IQuotation extends Document {
  referenceNumber: string;
  user?: Types.ObjectId;
  customerName: string;
  companyName?: string;
  gstNumber?: string;
  email: string;
  phone: string;
  items: IQuotationItem[];
  currency: string;
  totalQuotedAmount: number | null;
  validUntil?: Date | null;
  status: QuotationStatus;
  customerNotes?: string;
  adminNotes?: string;
  statusHistory: { status: string; note?: string; at: Date }[];
  createdAt: Date;
  updatedAt: Date;
}

const quotationItemSchema = new Schema<IQuotationItem>(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product' },
    name: { type: String, required: true, trim: true },
    partNumber: { type: String, trim: true },
    requestedQty: { type: Number, required: true, min: 1 },
    quotedUnitPrice: { type: Number, default: null, min: 0 },
    lineTotal: { type: Number, default: null, min: 0 },
    notes: { type: String, trim: true, maxlength: 500 },
  },
  { _id: false }
);

const quotationSchema = new Schema<IQuotation>(
  {
    referenceNumber: { type: String, required: true, unique: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    customerName: { type: String, required: true, trim: true },
    companyName: { type: String, trim: true },
    gstNumber: { type: String, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    phone: { type: String, required: true, trim: true },
    items: { type: [quotationItemSchema], required: true },
    currency: { type: String, default: 'INR' },
    totalQuotedAmount: { type: Number, default: null, min: 0 },
    validUntil: { type: Date, default: null },
    status: {
      type: String,
      enum: ['pending', 'quoted', 'accepted', 'rejected', 'expired'],
      default: 'pending',
      index: true,
    },
    customerNotes: { type: String, trim: true, maxlength: 2000 },
    adminNotes: { type: String, trim: true, maxlength: 2000 },
    statusHistory: [
      {
        status: { type: String, required: true },
        note: { type: String },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export const Quotation = mongoose.model<IQuotation>('Quotation', quotationSchema);
