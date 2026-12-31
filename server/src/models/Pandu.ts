import mongoose, { Schema, Document, Types } from 'mongoose';

export type PanduLanguageMode = 'auto' | 'en' | 'te' | 'hi';
export type PanduDetectedLanguage = 'en' | 'te' | 'tinglish' | 'hi';

export interface IPanduConfig extends Document {
  key: string;
  enabled: boolean;
  modelName: string;
  systemPrompt: string;
  defaultLanguage: PanduLanguageMode;
  confidenceThreshold: number;
  maxTokens: number;
  fallbackMessage: string;
  dailyMessageLimit: number;
  updatedAt: Date;
}

const panduConfigSchema = new Schema<IPanduConfig>(
  {
    key: { type: String, default: 'primary', unique: true },
    enabled: { type: Boolean, default: true },
    modelName: { type: String, default: 'gpt-4o-mini', trim: true, maxlength: 80 },
    systemPrompt: { type: String, default: '', maxlength: 8000 },
    defaultLanguage: {
      type: String,
      enum: ['auto', 'en', 'te', 'hi'],
      default: 'auto',
    },
    confidenceThreshold: { type: Number, default: 0.35, min: 0.05, max: 0.95 },
    maxTokens: { type: Number, default: 700, min: 150, max: 2000 },
    fallbackMessage: {
      type: String,
      default:
        "I couldn't verify that from our current catalog or shop records. I can connect you with our team at Royal Manoj Agencies or raise a support enquiry for you.",
      maxlength: 1000,
    },
    dailyMessageLimit: { type: Number, default: 120, min: 10, max: 1000 },
  },
  { timestamps: { createdAt: false, updatedAt: true } }
);

export const PanduConfig = mongoose.model<IPanduConfig>('PanduConfig', panduConfigSchema);

// ==========================================
// KNOWLEDGE BASE DOCUMENTS & CHUNKS
// ==========================================

export type PanduDocStatus = 'indexed' | 'pending' | 'error';

export interface IPanduKnowledgeDoc extends Document {
  title: string;
  fileName: string;
  mimeType: string;
  category: string;
  vehicleModel: string;
  productCategory: string;
  source: string;
  version: number;
  rawText: string;
  chunkCount: number;
  hasEmbeddings: boolean;
  extractionWarning?: string;
  status: PanduDocStatus;
  uploadedBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const panduKnowledgeDocSchema = new Schema<IPanduKnowledgeDoc>(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    fileName: { type: String, required: true, trim: true, maxlength: 220 },
    mimeType: { type: String, default: 'text/plain', maxlength: 120 },
    category: { type: String, default: 'general', trim: true, maxlength: 80, index: true },
    vehicleModel: { type: String, default: '', trim: true, maxlength: 100, index: true },
    productCategory: { type: String, default: '', trim: true, maxlength: 100, index: true },
    source: { type: String, default: 'admin_upload', trim: true, maxlength: 120 },
    version: { type: Number, default: 1, min: 1 },
    rawText: { type: String, required: true, maxlength: 200000 },
    chunkCount: { type: Number, default: 0, min: 0 },
    hasEmbeddings: { type: Boolean, default: false },
    extractionWarning: { type: String, default: '' },
    status: { type: String, enum: ['indexed', 'pending', 'error'], default: 'pending', index: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

panduKnowledgeDocSchema.index({ title: 'text', rawText: 'text', category: 'text' });

export const PanduKnowledgeDoc = mongoose.model<IPanduKnowledgeDoc>(
  'PanduKnowledgeDoc',
  panduKnowledgeDocSchema
);

export interface IPanduKnowledgeChunk extends Document {
  document: Types.ObjectId;
  documentName: string;
  category: string;
  vehicleModel: string;
  productCategory: string;
  source: string;
  version: number;
  uploadDate: Date;
  chunkIndex: number;
  content: string;
  tokens: string[];
  embedding: number[];
}

const panduKnowledgeChunkSchema = new Schema<IPanduKnowledgeChunk>({
  document: { type: Schema.Types.ObjectId, ref: 'PanduKnowledgeDoc', required: true, index: true },
  documentName: { type: String, required: true, trim: true },
  category: { type: String, default: 'general', index: true },
  vehicleModel: { type: String, default: '', index: true },
  productCategory: { type: String, default: '', index: true },
  source: { type: String, default: 'admin_upload' },
  version: { type: Number, default: 1 },
  uploadDate: { type: Date, default: Date.now },
  chunkIndex: { type: Number, required: true },
  content: { type: String, required: true },
  tokens: { type: [String], default: [], index: true },
  embedding: { type: [Number], default: [] },
});

export const PanduKnowledgeChunk = mongoose.model<IPanduKnowledgeChunk>(
  'PanduKnowledgeChunk',
  panduKnowledgeChunkSchema
);

// ==========================================
// CONVERSATIONS & MEMORY
// ==========================================

export interface IPanduProductCard {
  productId: string;
  slug: string;
  name: string;
  partNumber: string;
  oemReference?: string;
  brand: string;
  priceText: string;
  stockStatus: string;
  stockLabel: string;
  stockQty?: number | null;
  imageUrl?: string;
  minOrderQty?: number;
}

export interface IPanduMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  attachment?: {
    url: string;
    fileName: string;
  };
  toolsUsed?: string[];
  cards?: IPanduProductCard[];
  quickReplies?: string[];
  feedback?: 'helpful' | 'not_helpful' | null;
  feedbackComment?: string;
  confidence?: number;
}

export type PanduConversationState =
  | 'GREETING'
  | 'BUSINESS_INFORMATION'
  | 'PRODUCT_DISCOVERY'
  | 'VEHICLE_IDENTIFICATION'
  | 'PRODUCT_MATCHING'
  | 'INVENTORY_CHECK'
  | 'PRICE_ENQUIRY'
  | 'WHOLESALE_ENQUIRY'
  | 'ORDER_COLLECTION'
  | 'ORDER_REVIEW'
  | 'CUSTOMER_CONFIRMATION'
  | 'ORDER_PROCESSING'
  | 'ORDER_CONFIRMED'
  | 'ORDER_TRACKING'
  | 'HUMAN_HANDOFF';

export interface IPanduPendingOrder {
  idempotencyKey: string;
  items: {
    productId: string;
    productName: string;
    partNumber: string;
    vehicleModel?: string;
    qty: number;
    expectedUnitPrice: number | null;
    expectedStockQty: number | null;
  }[];
  customerName?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  deliveryPreference?: string;
  awaitingField?: 'qty' | 'customerName' | 'phone' | 'address' | 'city_state_pin' | 'confirm';
  lastOrderRef?: string;
}

export interface IPanduPendingQuotation {
  items: {
    productId: string;
    productName: string;
    partNumber: string;
    qty: number;
  }[];
  vehicleModel?: string;
  customerName?: string;
  phone?: string;
  email?: string;
  companyName?: string;
  deliveryInfo?: string;
  awaitingField?: 'qty' | 'vehicle' | 'customerName' | 'contact' | 'confirm';
}

export interface IPanduConversationContext {
  vehicleCategory?: string;
  vehicleModel?: string;
  vehicleYear?: string;
  variant?: string;
  brand?: string;
  activeQuery?: string;
  activeCategorySlug?: string;
  activeProductId?: string;
  activeProductName?: string;
  activePartNumber?: string;
  lastMatchedProductIds?: string[];
  awaitingClarification?: 'vehicle_variant' | 'brand_or_product' | 'tracking_contact' | 'handoff_contact' | null;
  pendingTrackingRef?: string;
  pendingQuotation?: IPanduPendingQuotation | null;
  pendingOrder?: IPanduPendingOrder | null;
  returningCustomerGreeted?: boolean;
}

export interface IPanduConversation extends Document {
  sessionId: string;
  user?: Types.ObjectId | null;
  status: 'active' | 'resolved' | 'needs_human';
  conversationState: PanduConversationState;
  language: PanduDetectedLanguage;
  context: IPanduConversationContext;
  messages: IPanduMessage[];
  handoffRequested: boolean;
  ordersCreatedCount: number;
  quotationsCreatedCount: number;
  adminReply?: string;
  totalTokensUsed: number;
  lastMessageAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const panduMessageSchema = new Schema<IPanduMessage>(
  {
    id: { type: String, required: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true, maxlength: 6000 },
    timestamp: { type: Date, default: Date.now },
    attachment: {
      url: { type: String },
      fileName: { type: String },
    },
    toolsUsed: { type: [String], default: [] },
    cards: { type: [Schema.Types.Mixed] as unknown as IPanduProductCard[], default: [] },
    quickReplies: { type: [String], default: [] },
    feedback: { type: String, enum: ['helpful', 'not_helpful', null], default: null },
    feedbackComment: { type: String, maxlength: 500 },
    confidence: { type: Number },
  },
  { _id: false }
);

const panduConversationSchema = new Schema<IPanduConversation>(
  {
    sessionId: { type: String, required: true, index: true, maxlength: 120 },
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    status: {
      type: String,
      enum: ['active', 'resolved', 'needs_human'],
      default: 'active',
      index: true,
    },
    conversationState: {
      type: String,
      enum: [
        'GREETING',
        'BUSINESS_INFORMATION',
        'PRODUCT_DISCOVERY',
        'VEHICLE_IDENTIFICATION',
        'PRODUCT_MATCHING',
        'INVENTORY_CHECK',
        'PRICE_ENQUIRY',
        'WHOLESALE_ENQUIRY',
        'ORDER_COLLECTION',
        'ORDER_REVIEW',
        'CUSTOMER_CONFIRMATION',
        'ORDER_PROCESSING',
        'ORDER_CONFIRMED',
        'ORDER_TRACKING',
        'HUMAN_HANDOFF',
      ],
      default: 'GREETING',
      index: true,
    },
    language: { type: String, enum: ['en', 'te', 'tinglish', 'hi'], default: 'en' },
    context: { type: Schema.Types.Mixed, default: {} },
    messages: { type: [panduMessageSchema], default: [] },
    handoffRequested: { type: Boolean, default: false, index: true },
    ordersCreatedCount: { type: Number, default: 0 },
    quotationsCreatedCount: { type: Number, default: 0 },
    adminReply: { type: String, default: '', maxlength: 2000 },
    totalTokensUsed: { type: Number, default: 0 },
    lastMessageAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

panduConversationSchema.index({ sessionId: 1, lastMessageAt: -1 });

export const PanduConversation = mongoose.model<IPanduConversation>(
  'PanduConversation',
  panduConversationSchema
);

// ==========================================
// UNANSWERED QUESTIONS & SEARCH ANALYTICS
// ==========================================

export interface IPanduUnanswered extends Document {
  conversationId: Types.ObjectId;
  sessionId: string;
  question: string;
  normalizedQuestion: string;
  language: PanduDetectedLanguage;
  reason: string;
  status: 'open' | 'resolved' | 'added_to_kb';
  verifiedAnswer?: string;
  resolvedBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const panduUnansweredSchema = new Schema<IPanduUnanswered>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: 'PanduConversation', required: true },
    sessionId: { type: String, required: true },
    question: { type: String, required: true, maxlength: 1000 },
    normalizedQuestion: { type: String, required: true, index: true, maxlength: 500 },
    language: { type: String, enum: ['en', 'te', 'tinglish', 'hi'], default: 'en' },
    reason: { type: String, default: 'no_verified_match', maxlength: 200 },
    status: { type: String, enum: ['open', 'resolved', 'added_to_kb'], default: 'open', index: true },
    verifiedAnswer: { type: String, default: '', maxlength: 4000 },
    resolvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export const PanduUnanswered = mongoose.model<IPanduUnanswered>(
  'PanduUnanswered',
  panduUnansweredSchema
);

export interface IPanduSearchLog extends Document {
  query: string;
  normalizedQuery: string;
  vehicleModel?: string;
  category?: string;
  matchedCount: number;
  productId?: Types.ObjectId | null;
  productName?: string;
  partNumber?: string;
  sessionId?: string;
  createdAt: Date;
}

const panduSearchLogSchema = new Schema<IPanduSearchLog>(
  {
    query: { type: String, required: true, maxlength: 300 },
    normalizedQuery: { type: String, required: true, index: true, maxlength: 300 },
    vehicleModel: { type: String, default: '' },
    category: { type: String, default: '' },
    matchedCount: { type: Number, default: 0 },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null, index: true },
    productName: { type: String, default: '' },
    partNumber: { type: String, default: '' },
    sessionId: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const PanduSearchLog = mongoose.model<IPanduSearchLog>('PanduSearchLog', panduSearchLogSchema);
