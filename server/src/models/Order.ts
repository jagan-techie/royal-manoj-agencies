import mongoose, { Schema, Document, Types } from 'mongoose';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'dispatched'
  | 'delivered'
  | 'cancelled';

export type PaymentStatus = 'unpaid' | 'pending' | 'paid' | 'refunded';

export interface IOrderItem {
  product: Types.ObjectId;
  name: string;
  partNumber: string;
  qty: number;
  unitPrice: number | null;
  subtotal: number | null;
  isCustomQuote: boolean;
}

export interface IStatusHistoryEntry {
  status: string;
  note?: string;
  updatedBy?: Types.ObjectId;
  at: Date;
}

export interface IOrder extends Document {
  referenceNumber: string;
  user?: Types.ObjectId;
  orderType: 'retail' | 'wholesale';
  customerInfo: {
    name: string;
    email: string;
    phone: string;
    companyName?: string;
    gstNumber?: string;
    address: string;
    city: string;
    state: string;
    postalCode: string;
  };
  items: IOrderItem[];
  currency: string;
  subtotal: number | null;
  tax: number;
  total: number | null;
  hasQuoteItems: boolean;
  paymentStatus: PaymentStatus;
  paymentMethod: string;
  orderStatus: OrderStatus;
  source?: 'website' | 'pandu_ai';
  idempotencyKey?: string;
  notes?: string;
  statusHistory: IStatusHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const orderItemSchema = new Schema<IOrderItem>(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    partNumber: { type: String, required: true },
    qty: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, default: null },
    subtotal: { type: Number, default: null },
    isCustomQuote: { type: Boolean, default: false },
  },
  { _id: false }
);

const historySchema = new Schema<IStatusHistoryEntry>(
  {
    status: { type: String, required: true },
    note: { type: String },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const orderSchema = new Schema<IOrder>(
  {
    referenceNumber: { type: String, required: true, unique: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    orderType: { type: String, enum: ['retail', 'wholesale'], default: 'retail', index: true },
    customerInfo: {
      name: { type: String, required: true, trim: true },
      email: { type: String, required: true, lowercase: true, trim: true, index: true },
      phone: { type: String, required: true, trim: true },
      companyName: { type: String, trim: true },
      gstNumber: { type: String, trim: true },
      address: { type: String, required: true, trim: true },
      city: { type: String, required: true, trim: true },
      state: { type: String, required: true, trim: true },
      postalCode: { type: String, required: true, trim: true },
    },
    items: { type: [orderItemSchema], required: true },
    currency: { type: String, default: 'INR' },
    subtotal: { type: Number, default: null },
    tax: { type: Number, default: 0 },
    total: { type: Number, default: null },
    hasQuoteItems: { type: Boolean, default: false },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'pending', 'paid', 'refunded'],
      default: 'unpaid',
      index: true,
    },
    paymentMethod: { type: String, default: 'invoice_on_confirmation' },
    orderStatus: {
      type: String,
      enum: ['pending', 'confirmed', 'processing', 'dispatched', 'delivered', 'cancelled'],
      default: 'pending',
      index: true,
    },
    notes: { type: String, trim: true, maxlength: 1500 },
    source: { type: String, enum: ['website', 'pandu_ai'], default: 'website', index: true },
    idempotencyKey: { type: String, trim: true, sparse: true, unique: true },
    statusHistory: { type: [historySchema], default: [] },
  },
  { timestamps: true }
);

export const Order = mongoose.model<IOrder>('Order', orderSchema);
