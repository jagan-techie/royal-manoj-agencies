import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import rateLimit from 'express-rate-limit';
import { protect, authorize, optionalAuth } from '../middleware/auth.js';
import { uploadImage } from '../middleware/upload.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  getStatus,
  postChat,
  getHistory,
  resetConversation,
  submitFeedback,
  requestHandoff,
  uploadChatImage,
  adminListKnowledge,
  adminUploadKnowledge,
  adminCreateFaq,
  adminDeleteKnowledge,
  adminReindexKnowledge,
  adminReindexAll,
  adminGetAnalytics,
  adminListConversations,
  adminUpdateConversation,
  adminListUnanswered,
  adminResolveUnanswered,
  adminGetConfig,
  adminUpdateConfig,
} from './pandu.controller.js';

const router = Router();

const panduChatLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 500 : 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many chat messages sent in a short window. Please wait a minute and try again.',
  },
});

const ALLOWED_DOC_EXT = new Set(['.txt', '.csv', '.json', '.md', '.pdf', '.docx']);
const uploadKnowledgeFile = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 8 * 1024 * 1024, // 8MB max doc
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_DOC_EXT.has(ext)) {
      return cb(new AppError('Allowed document formats: TXT, CSV, JSON, MD, PDF, DOCX (max 8MB).', 400));
    }
    cb(null, true);
  },
});

// Public / customer endpoints
router.get('/status', getStatus);
router.post('/chat', panduChatLimiter, optionalAuth, postChat);
router.get('/history', optionalAuth, getHistory);
router.post('/reset', optionalAuth, resetConversation);
router.post('/feedback', optionalAuth, submitFeedback);
router.post('/handoff', panduChatLimiter, optionalAuth, requestHandoff);
router.post('/upload-image', panduChatLimiter, optionalAuth, uploadImage.single('image'), uploadChatImage);

// Admin-only management endpoints
router.get('/admin/knowledge', protect, authorize('admin'), adminListKnowledge);
router.post(
  '/admin/knowledge',
  protect,
  authorize('admin'),
  uploadKnowledgeFile.single('file'),
  adminUploadKnowledge
);
router.post('/admin/knowledge/faq', protect, authorize('admin'), adminCreateFaq);
router.post('/admin/knowledge/reindex-all', protect, authorize('admin'), adminReindexAll);
router.post('/admin/knowledge/:id/reindex', protect, authorize('admin'), adminReindexKnowledge);
router.delete('/admin/knowledge/:id', protect, authorize('admin'), adminDeleteKnowledge);

router.get('/admin/analytics', protect, authorize('admin'), adminGetAnalytics);
router.get('/admin/conversations', protect, authorize('admin'), adminListConversations);
router.patch('/admin/conversations/:id', protect, authorize('admin'), adminUpdateConversation);
router.get('/admin/unanswered', protect, authorize('admin'), adminListUnanswered);
router.post('/admin/unanswered/:id/resolve', protect, authorize('admin'), adminResolveUnanswered);
router.get('/admin/config', protect, authorize('admin'), adminGetConfig);
router.put('/admin/config', protect, authorize('admin'), adminUpdateConfig);

export default router;
