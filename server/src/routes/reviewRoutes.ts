import { Router, Response } from 'express';
import { z } from 'zod';
import { Review } from '../models/Review.js';
import { Product } from '../models/Product.js';
import { Notification } from '../models/Notification.js';
import { protect, authorize, optionalAuth, AuthRequest } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { formLimiter } from '../middleware/rateLimit.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';

const router = Router();

async function recomputeProductRating(productId?: string) {
  if (!productId) return;
  const prod = await Product.findById(productId).select('_id').lean();
  if (!prod) return;
  const stats = await Review.aggregate([
    { $match: { product: prod._id, isApproved: true } },
    { $group: { _id: '$product', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  const s = stats[0];
  await Product.findByIdAndUpdate(productId, {
    averageRating: s ? Number(s.avg.toFixed(1)) : 0,
    reviewCount: s ? s.count : 0,
  });
}

router.get(
  '/',
  asyncHandler(async (req, res: Response) => {
    const filter: Record<string, unknown> = { isApproved: true };
    if (req.query.productId) filter.product = String(req.query.productId);
    if (req.query.type) filter.type = String(req.query.type);
    const reviews = await Review.find(filter).select('-user').sort({ createdAt: -1 }).limit(50).lean();
    res.json({ success: true, reviews });
  })
);

router.post(
  '/',
  formLimiter,
  optionalAuth,
  validate(
    z.object({
      productId: z.string().optional(),
      authorName: z.string().min(2).max(100),
      companyName: z.string().max(120).optional(),
      rating: z.number().int().min(1).max(5),
      title: z.string().max(140).optional(),
      comment: z.string().min(5).max(1500),
      type: z.enum(['product', 'feedback']).default('product'),
    })
  ),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const review = await Review.create({
      product: req.body.productId || undefined,
      user: req.user?._id,
      authorName: req.body.authorName,
      companyName: req.body.companyName,
      rating: req.body.rating,
      title: req.body.title,
      comment: req.body.comment,
      type: req.body.type,
      isApproved: false, // Moderated by admin before public display
    });

    await Notification.create({
      recipientRole: 'admin',
      type: 'review',
      title: `New ${req.body.type === 'feedback' ? 'Customer Feedback' : 'Product Review'}`,
      message: `${req.body.authorName} rated ${req.body.rating}/5: "${req.body.comment.slice(0, 100)}"`,
      link: '/admin?tab=reviews',
    });

    res.status(201).json({
      success: true,
      message: 'Thank you! Your submission has been recorded for review.',
      review,
    });
  })
);

router.get(
  '/admin',
  protect,
  authorize('admin'),
  asyncHandler(async (_req, res: Response) => {
    const reviews = await Review.find().populate('product', 'name partNumber').sort({ createdAt: -1 }).lean();
    res.json({ success: true, reviews });
  })
);

router.patch(
  '/:id',
  protect,
  authorize('admin'),
  validate(z.object({ isApproved: z.boolean().optional(), isFeatured: z.boolean().optional() })),
  asyncHandler(async (req, res: Response) => {
    const review = await Review.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!review) throw new AppError('Review not found.', 404);
    if (review.product) await recomputeProductRating(String(review.product));
    res.json({ success: true, review });
  })
);

router.delete(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res: Response) => {
    const review = await Review.findByIdAndDelete(req.params.id);
    if (!review) throw new AppError('Review not found.', 404);
    if (review.product) await recomputeProductRating(String(review.product));
    res.json({ success: true, message: 'Review deleted.' });
  })
);

export default router;
