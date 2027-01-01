import { Response } from 'express';
import { z } from 'zod';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs/promises';
import mongoose from 'mongoose';
import { AuthRequest } from '../middleware/auth.js';
import { assertValidImageBuffer } from '../middleware/upload.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import { env } from '../config/env.js';
import {
  PanduConversation,
  PanduKnowledgeDoc,
  PanduUnanswered,
  PanduSearchLog,
} from '../models/Pandu.js';
import { Order } from '../models/Order.js';
import {
  PANDU_NAME,
  PANDU_FULL_NAME,
  PANDU_TAGLINE,
  PANDU_WELCOME_MESSAGE,
} from './pandu.prompts.js';
import { handlePanduChat, getOrCreatePanduConfig } from './pandu.service.js';
import {
  extractTextFromBuffer,
  createAndIndexDocument,
  reindexDocumentById,
  reindexAllDocuments,
  deleteKnowledgeDocument,
} from './pandu.retrieval.js';
import { createSupportEnquiry } from './pandu.tools.js';

export const chatBodySchema = z.object({
  sessionId: z.string().min(6).max(120),
  message: z.string().max(2000).default(''),
  preferredLanguage: z.enum(['en', 'te', 'hi']).optional(),
  attachment: z
    .object({
      url: z.string().max(500),
      fileName: z.string().max(220),
    })
    .optional(),
});

export const feedbackBodySchema = z.object({
  sessionId: z.string().min(6).max(120),
  messageId: z.string().min(2).max(120),
  helpful: z.boolean(),
  comment: z.string().max(500).optional(),
});

export const handoffBodySchema = z.object({
  sessionId: z.string().min(6).max(120),
  customerName: z.string().min(2).max(120),
  phone: z.string().min(8).max(40),
  email: z.string().email().optional().or(z.literal('')),
  message: z.string().min(2).max(1500),
  partNumber: z.string().max(80).optional(),
});

export const faqBodySchema = z.object({
  title: z.string().min(2).max(180),
  question: z.string().min(2).max(500),
  answer: z.string().min(2).max(4000),
  category: z.string().max(80).default('faq'),
  vehicleModel: z.string().max(100).optional(),
  productCategory: z.string().max(100).optional(),
});

export const configUpdateSchema = z.object({
  enabled: z.boolean().optional(),
  modelName: z.string().min(2).max(80).optional(),
  systemPrompt: z.string().min(20).max(8000).optional(),
  defaultLanguage: z.enum(['auto', 'en', 'te', 'hi']).optional(),
  confidenceThreshold: z.number().min(0.05).max(0.95).optional(),
  maxTokens: z.number().int().min(150).max(2000).optional(),
  fallbackMessage: z.string().min(10).max(1000).optional(),
  dailyMessageLimit: z.number().int().min(10).max(1000).optional(),
});

// ==========================================
// PUBLIC ENDPOINTS
// ==========================================

export const getStatus = asyncHandler(async (_req: AuthRequest, res: Response) => {
  const cfg = await getOrCreatePanduConfig();
  res.json({
    success: true,
    pandu: {
      enabled: cfg.enabled,
      name: PANDU_NAME,
      fullName: PANDU_FULL_NAME,
      tagline: PANDU_TAGLINE,
      defaultLanguage: cfg.defaultLanguage,
      aiMode: env.openai.apiKey ? 'openai' : 'grounded_local',
      welcomeMessage: PANDU_WELCOME_MESSAGE,
    },
  });
});

export const postChat = asyncHandler(async (req: AuthRequest, res: Response) => {
  const parsed = chatBodySchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError('Invalid chat payload.', 400);
  }
  const result = await handlePanduChat({
    sessionId: parsed.data.sessionId,
    message: parsed.data.message,
    preferredLanguage: parsed.data.preferredLanguage,
    user: req.user,
    attachment: parsed.data.attachment,
  });
  res.json({ success: true, ...result });
});

export const getHistory = asyncHandler(async (req: AuthRequest, res: Response) => {
  const sessionId = String(req.query.sessionId || '').trim();
  if (!sessionId || sessionId.length < 6) {
    throw new AppError('Valid sessionId is required.', 400);
  }

  // Strict privacy: guests can ONLY read their own anonymous session where user === null;
  // logged-in users can read sessions belonging to their account or anonymous matching sessionId.
  const filter = req.user
    ? { sessionId, $or: [{ user: req.user._id }, { user: null }] }
    : { sessionId, user: null };

  const conv = await PanduConversation.findOne(filter).sort({ lastMessageAt: -1 }).lean();
  if (!conv) {
    res.json({
      success: true,
      conversationId: null,
      status: 'active',
      messages: [
        {
          id: 'welcome',
          role: 'assistant',
          content: PANDU_WELCOME_MESSAGE,
          timestamp: new Date().toISOString(),
          quickReplies: [
            'Find Spare Parts',
            'Check Availability',
            'Wholesale Enquiry',
            'Track My Order',
            'Contact Shop',
          ],
        },
      ],
    });
    return;
  }

  res.json({
    success: true,
    conversationId: String(conv._id),
    status: conv.status,
    messages: conv.messages,
  });
});

export const resetConversation = asyncHandler(async (req: AuthRequest, res: Response) => {
  const sessionId = String(req.body?.sessionId || '').trim();
  if (!sessionId || sessionId.length < 6) {
    throw new AppError('Valid sessionId is required.', 400);
  }
  const filter = req.user
    ? { sessionId, $or: [{ user: req.user._id }, { user: null }] }
    : { sessionId, user: null };

  const conv = await PanduConversation.findOne(filter).sort({ lastMessageAt: -1 });
  if (conv) {
    conv.context = {};
    conv.status = 'active';
    conv.conversationState = 'GREETING';
    conv.handoffRequested = false;
    conv.messages = [
      {
        id: `msg-${crypto.randomBytes(6).toString('hex')}`,
        role: 'assistant',
        content: PANDU_WELCOME_MESSAGE,
        timestamp: new Date(),
        quickReplies: [
          'Find Spare Parts',
          'Check Availability',
          'Wholesale Enquiry',
          'Track My Order',
          'Contact Shop',
        ],
      },
    ];
    conv.markModified('context');
    await conv.save();
  }

  res.json({ success: true, reset: true });
});

export const submitFeedback = asyncHandler(async (req: AuthRequest, res: Response) => {
  const parsed = feedbackBodySchema.safeParse(req.body);
  if (!parsed.success) throw new AppError('Invalid feedback payload.', 400);

  const filter = req.user
    ? { sessionId: parsed.data.sessionId, $or: [{ user: req.user._id }, { user: null }] }
    : { sessionId: parsed.data.sessionId, user: null };

  const conv = await PanduConversation.findOne(filter).sort({ lastMessageAt: -1 });
  if (!conv) throw new AppError('Conversation not found.', 404);

  const target = conv.messages.find((m) => m.id === parsed.data.messageId && m.role === 'assistant');
  if (!target) throw new AppError('Message not found.', 404);

  target.feedback = parsed.data.helpful ? 'helpful' : 'not_helpful';
  if (parsed.data.comment) target.feedbackComment = parsed.data.comment.slice(0, 500);
  conv.markModified('messages');
  await conv.save();

  res.json({ success: true, messageId: target.id, feedback: target.feedback });
});

export const requestHandoff = asyncHandler(async (req: AuthRequest, res: Response) => {
  const parsed = handoffBodySchema.safeParse(req.body);
  if (!parsed.success) throw new AppError('Please provide name, valid phone number, and message.', 400);

  const created = await createSupportEnquiry(
    {
      customerName: parsed.data.customerName,
      phone: parsed.data.phone,
      email: parsed.data.email || undefined,
      message: parsed.data.message,
      partNumber: parsed.data.partNumber,
    },
    { user: req.user, sessionId: parsed.data.sessionId }
  );

  if (!created.created) {
    throw new AppError(created.message || 'Could not create support request.', 400);
  }

  const convFilter = req.user
    ? { sessionId: parsed.data.sessionId, $or: [{ user: req.user._id }, { user: null }] }
    : { sessionId: parsed.data.sessionId, user: null };

  await PanduConversation.findOneAndUpdate(convFilter, {
    $set: { handoffRequested: true, status: 'needs_human', conversationState: 'HUMAN_HANDOFF' },
  });

  res.status(201).json({ success: true, ...created });
});

export const uploadChatImage = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.file) {
    throw new AppError('Please attach an image file (JPG, PNG, or WEBP up to 5MB).', 400);
  }
  assertValidImageBuffer(req.file.buffer, req.file.mimetype);
  const uploadDir = path.resolve(process.cwd(), 'uploads', 'pandu');
  await fs.mkdir(uploadDir, { recursive: true });
  const ext = path.extname(req.file.originalname).toLowerCase() || '.jpg';
  const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  await fs.writeFile(path.join(uploadDir, filename), req.file.buffer);
  res.status(201).json({
    success: true,
    attachment: {
      url: `/uploads/pandu/${filename}`,
      fileName: req.file.originalname.slice(0, 120),
    },
  });
});

// ==========================================
// ADMIN ENDPOINTS (Never expose API keys!)
// ==========================================

export const adminListKnowledge = asyncHandler(async (_req: AuthRequest, res: Response) => {
  const docs = await PanduKnowledgeDoc.find({})
    .select('-rawText')
    .sort({ updatedAt: -1 })
    .lean();
  res.json({ success: true, documents: docs });
});

export const adminUploadKnowledge = asyncHandler(async (req: AuthRequest, res: Response) => {
  const title = String(req.body?.title || req.file?.originalname || '').trim();
  const category = String(req.body?.category || 'general').trim();
  const vehicleModel = String(req.body?.vehicleModel || '').trim();
  const productCategory = String(req.body?.productCategory || '').trim();
  const source = String(req.body?.source || 'admin_upload').trim();
  const pastedText = String(req.body?.content || '').trim();

  if (!req.file && !pastedText) {
    throw new AppError('Attach a document file (TXT/CSV/JSON/PDF/DOCX) or paste content.', 400);
  }

  let extractedText = pastedText;
  let extractionWarning = '';
  let fileName = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'article'}.txt`;
  let mimeType = 'text/plain';

  if (req.file) {
    fileName = req.file.originalname;
    mimeType = req.file.mimetype;
    const out = extractTextFromBuffer(req.file.buffer, fileName, mimeType);
    extractedText = out.text;
    extractionWarning = out.warning;
    if (!extractedText) {
      throw new AppError(extractionWarning || 'Could not extract readable text from file.', 400);
    }
  }

  const doc = await createAndIndexDocument({
    title: title || fileName,
    fileName,
    mimeType,
    category,
    vehicleModel,
    productCategory,
    source,
    rawText: extractedText,
    extractionWarning,
    uploadedBy: (req.user?._id as mongoose.Types.ObjectId) || null,
  });

  res.status(201).json({
    success: true,
    document: {
      _id: doc._id,
      title: doc.title,
      fileName: doc.fileName,
      category: doc.category,
      vehicleModel: doc.vehicleModel,
      productCategory: doc.productCategory,
      version: doc.version,
      chunkCount: doc.chunkCount,
      hasEmbeddings: doc.hasEmbeddings,
      extractionWarning: doc.extractionWarning,
      status: doc.status,
      updatedAt: doc.updatedAt,
    },
  });
});

export const adminCreateFaq = asyncHandler(async (req: AuthRequest, res: Response) => {
  const parsed = faqBodySchema.safeParse(req.body);
  if (!parsed.success) throw new AppError('Invalid FAQ payload.', 400);

  const doc = await createAndIndexDocument({
    title: parsed.data.title,
    fileName: 'faq-entry.txt',
    mimeType: 'text/plain',
    category: parsed.data.category || 'faq',
    vehicleModel: parsed.data.vehicleModel || '',
    productCategory: parsed.data.productCategory || '',
    source: 'admin_faq',
    rawText: `Q: ${parsed.data.question}\nA: ${parsed.data.answer}`,
    uploadedBy: (req.user?._id as mongoose.Types.ObjectId) || null,
  });

  res.status(201).json({ success: true, document: doc });
});

export const adminDeleteKnowledge = asyncHandler(async (req: AuthRequest, res: Response) => {
  const ok = await deleteKnowledgeDocument(String(req.params.id));
  if (!ok) throw new AppError('Knowledge document not found.', 404);
  res.json({ success: true, deleted: true });
});

export const adminReindexKnowledge = asyncHandler(async (req: AuthRequest, res: Response) => {
  const doc = await reindexDocumentById(String(req.params.id));
  if (!doc) throw new AppError('Knowledge document not found.', 404);
  res.json({ success: true, document: doc });
});

export const adminReindexAll = asyncHandler(async (_req: AuthRequest, res: Response) => {
  const count = await reindexAllDocuments();
  res.json({ success: true, reindexedCount: count });
});

export const adminGetAnalytics = asyncHandler(async (_req: AuthRequest, res: Response) => {
  const [
    totalConversations,
    handoffRequests,
    unansweredOpen,
    conversations,
    topSearches,
    totalDocs,
  ] = await Promise.all([
    PanduConversation.countDocuments(),
    PanduConversation.countDocuments({ handoffRequested: true }),
    PanduUnanswered.countDocuments({ status: 'open' }),
    PanduConversation.find({}).select('messages totalTokensUsed quotationsCreatedCount conversationState').lean(),
    PanduSearchLog.aggregate([
      { $match: { normalizedQuery: { $ne: '' } } },
      {
        $group: {
          _id: '$normalizedQuery',
          count: { $sum: 1 },
          productName: { $first: '$productName' },
          partNumber: { $first: '$partNumber' },
          lastMatched: { $max: '$matchedCount' },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
    PanduKnowledgeDoc.countDocuments(),
  ]);

  let totalUserQuestions = 0;
  let helpfulCount = 0;
  let notHelpfulCount = 0;
  let totalTokens = 0;
  const faqCounts = new Map<string, number>();

  for (const conv of conversations) {
    totalTokens += conv.totalTokensUsed || 0;
    for (const m of conv.messages || []) {
      if (m.role === 'user') {
        totalUserQuestions += 1;
        const k = m.content.trim().toLowerCase().slice(0, 80);
        if (k.length >= 4) faqCounts.set(k, (faqCounts.get(k) || 0) + 1);
      } else {
        if (m.feedback === 'helpful') helpfulCount += 1;
        if (m.feedback === 'not_helpful') notHelpfulCount += 1;
      }
    }
  }

  const totalFeedback = helpfulCount + notHelpfulCount;
  const satisfactionPct = totalFeedback > 0 ? Math.round((helpfulCount / totalFeedback) * 100) : null;
  const frequentlyAsked = Array.from(faqCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([question, count]) => ({ question, count }));

  const ordersCreatedViaPandu = await Order.countDocuments({ source: 'pandu_ai' });

  let quotationsCreatedViaPandu = 0;
  const stateBreakdown: Record<string, number> = {};
  for (const c of conversations as unknown as {
    quotationsCreatedCount?: number;
    conversationState?: string;
  }[]) {
    quotationsCreatedViaPandu += c.quotationsCreatedCount || 0;
    const st = c.conversationState || 'GREETING';
    stateBreakdown[st] = (stateBreakdown[st] || 0) + 1;
  }

  res.json({
    success: true,
    analytics: {
      totalConversations,
      totalUserQuestions,
      handoffRequests,
      unansweredOpen,
      totalKnowledgeDocs: totalDocs,
      ordersCreatedViaPandu,
      quotationsCreatedViaPandu,
      stateBreakdown,
      helpfulCount,
      notHelpfulCount,
      satisfactionPct,
      totalTokensUsed: totalTokens,
      aiMode: env.openai.apiKey ? 'openai' : 'grounded_local',
      mostSearched: topSearches.map((s) => ({
        query: s._id,
        count: s.count,
        productName: s.productName || '',
        partNumber: s.partNumber || '',
        matched: s.lastMatched > 0,
      })),
      frequentlyAsked,
    },
  });
});

export const adminListConversations = asyncHandler(async (_req: AuthRequest, res: Response) => {
  const convs = await PanduConversation.find({})
    .populate('user', 'name email role')
    .sort({ lastMessageAt: -1 })
    .limit(50)
    .lean();
  res.json({ success: true, conversations: convs });
});

export const adminUpdateConversation = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { status, adminReply } = req.body || {};
  const update: Record<string, unknown> = {};
  if (status && ['active', 'resolved', 'needs_human'].includes(status)) {
    update.status = status;
  }
  if (typeof adminReply === 'string') {
    update.adminReply = adminReply.trim().slice(0, 2000);
  }
  const conv = await PanduConversation.findByIdAndUpdate(
    req.params.id,
    { $set: update },
    { new: true }
  );
  if (!conv) throw new AppError('Conversation not found.', 404);
  res.json({ success: true, conversation: conv });
});

export const adminListUnanswered = asyncHandler(async (_req: AuthRequest, res: Response) => {
  const rows = await PanduUnanswered.find({}).sort({ createdAt: -1 }).limit(100).lean();
  res.json({ success: true, items: rows });
});

export const adminResolveUnanswered = asyncHandler(async (req: AuthRequest, res: Response) => {
  const item = await PanduUnanswered.findById(req.params.id);
  if (!item) throw new AppError('Unanswered record not found.', 404);

  const verifiedAnswer = String(req.body?.verifiedAnswer || '').trim();
  const addToKnowledgeBase = Boolean(req.body?.addToKnowledgeBase);

  item.verifiedAnswer = verifiedAnswer.slice(0, 4000);
  item.resolvedBy = (req.user?._id as mongoose.Types.ObjectId) || null;

  if (addToKnowledgeBase && verifiedAnswer) {
    await createAndIndexDocument({
      title: `Verified FAQ: ${item.question.slice(0, 90)}`,
      fileName: 'verified-answer.txt',
      mimeType: 'text/plain',
      category: 'faq',
      source: 'admin_verified_unanswered',
      rawText: `Q: ${item.question}\nA: ${verifiedAnswer}`,
      uploadedBy: (req.user?._id as mongoose.Types.ObjectId) || null,
    });
    item.status = 'added_to_kb';
  } else {
    item.status = 'resolved';
  }

  await item.save();
  res.json({ success: true, item });
});

export const adminGetConfig = asyncHandler(async (_req: AuthRequest, res: Response) => {
  const cfg = await getOrCreatePanduConfig();
  res.json({
    success: true,
    config: {
      enabled: cfg.enabled,
      modelName: cfg.modelName,
      systemPrompt: cfg.systemPrompt,
      defaultLanguage: cfg.defaultLanguage,
      confidenceThreshold: cfg.confidenceThreshold,
      maxTokens: cfg.maxTokens,
      fallbackMessage: cfg.fallbackMessage,
      dailyMessageLimit: cfg.dailyMessageLimit,
      updatedAt: cfg.updatedAt,
    },
    apiKeyConfigured: Boolean(env.openai.apiKey), // boolean ONLY — NEVER return key!
    aiMode: env.openai.apiKey ? 'openai' : 'grounded_local',
  });
});

export const adminUpdateConfig = asyncHandler(async (req: AuthRequest, res: Response) => {
  const parsed = configUpdateSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError('Invalid configuration values.', 400);

  const cfg = await getOrCreatePanduConfig();
  Object.assign(cfg, parsed.data);
  await cfg.save();

  res.json({
    success: true,
    config: {
      enabled: cfg.enabled,
      modelName: cfg.modelName,
      systemPrompt: cfg.systemPrompt,
      defaultLanguage: cfg.defaultLanguage,
      confidenceThreshold: cfg.confidenceThreshold,
      maxTokens: cfg.maxTokens,
      fallbackMessage: cfg.fallbackMessage,
      dailyMessageLimit: cfg.dailyMessageLimit,
      updatedAt: cfg.updatedAt,
    },
  });
});
