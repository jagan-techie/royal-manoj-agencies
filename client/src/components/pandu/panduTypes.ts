export interface PanduProductCard {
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

export interface PanduMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  attachment?: {
    url: string;
    fileName: string;
  };
  toolsUsed?: string[];
  cards?: PanduProductCard[];
  quickReplies?: string[];
  feedback?: 'helpful' | 'not_helpful' | null;
}

export interface PanduStatus {
  enabled: boolean;
  name: string;
  fullName: string;
  tagline: string;
  aiMode: 'openai' | 'grounded_local';
  welcomeMessage: string;
}

export interface PanduKnowledgeDoc {
  _id: string;
  title: string;
  fileName: string;
  category: string;
  vehicleModel: string;
  productCategory: string;
  source: string;
  version: number;
  chunkCount: number;
  hasEmbeddings: boolean;
  extractionWarning?: string;
  status: 'indexed' | 'pending' | 'error';
  updatedAt: string;
}

export interface PanduAnalytics {
  totalConversations: number;
  totalUserQuestions: number;
  handoffRequests: number;
  unansweredOpen: number;
  totalKnowledgeDocs: number;
  ordersCreatedViaPandu?: number;
  quotationsCreatedViaPandu?: number;
  stateBreakdown?: Record<string, number>;
  helpfulCount: number;
  notHelpfulCount: number;
  satisfactionPct: number | null;
  totalTokensUsed: number;
  aiMode: 'openai' | 'grounded_local';
  mostSearched: {
    query: string;
    count: number;
    productName: string;
    partNumber: string;
    matched: boolean;
  }[];
  frequentlyAsked: {
    question: string;
    count: number;
  }[];
}

export interface PanduConversationSummary {
  _id: string;
  sessionId: string;
  user?: { name: string; email: string; role: string } | null;
  status: 'active' | 'resolved' | 'needs_human';
  language: string;
  handoffRequested: boolean;
  adminReply?: string;
  messages: PanduMessage[];
  lastMessageAt: string;
}

export interface PanduUnansweredItem {
  _id: string;
  question: string;
  language: string;
  reason: string;
  status: 'open' | 'resolved' | 'added_to_kb';
  verifiedAnswer?: string;
  createdAt: string;
}

export interface PanduConfigData {
  enabled: boolean;
  modelName: string;
  systemPrompt: string;
  defaultLanguage: 'auto' | 'en' | 'te' | 'hi';
  confidenceThreshold: number;
  maxTokens: number;
  fallbackMessage: string;
  dailyMessageLimit: number;
  updatedAt?: string;
}
