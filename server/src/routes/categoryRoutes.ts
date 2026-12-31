import { Router, Response } from 'express';
import { z } from 'zod';
import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { protect, authorize, optionalAuth, AuthRequest } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { slugify } from '../services/pricingService.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';

const router = Router();

const categorySchema = z.object({
  name: z.string().min(2).max(100),
  slug: z.string().max(120).optional(),
  description: z.string().max(500).optional(),
  icon: z.string().max(50).optional(),
  image: z.string().max(500).optional(),
  sortOrder: z.number().optional(),
  isActive: z.boolean().optional(),
});

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const includeInactive = req.query.all === 'true' && req.user?.role === 'admin';
    const filter = includeInactive ? {} : { isActive: true };
    const categories = await Category.find(filter).sort({ sortOrder: 1, name: 1 }).lean();

    const counts = await Product.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [String(c._id), c.count as number]));

    const enriched = categories.map((cat) => ({
      ...cat,
      productCount: countMap.get(String(cat._id)) || 0,
    }));

    res.json({ success: true, categories: enriched });
  })
);

router.post(
  '/',
  protect,
  authorize('admin'),
  validate(categorySchema),
  asyncHandler(async (req, res: Response) => {
    const slug = req.body.slug ? slugify(req.body.slug) : slugify(req.body.name);
    const category = await Category.create({ ...req.body, slug });
    res.status(201).json({ success: true, category });
  })
);

router.put(
  '/:id',
  protect,
  authorize('admin'),
  validate(categorySchema.partial()),
  asyncHandler(async (req, res: Response) => {
    const update = { ...req.body };
    if (update.name && !update.slug) update.slug = slugify(update.name);
    if (update.slug) update.slug = slugify(update.slug);
    const category = await Category.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!category) throw new AppError('Category not found.', 404);
    res.json({ success: true, category });
  })
);

router.delete(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res: Response) => {
    const productCount = await Product.countDocuments({ category: req.params.id });
    if (productCount > 0) {
      throw new AppError(
        `Cannot delete category while ${productCount} product(s) reference it. Reassign them first.`,
        409
      );
    }
    const category = await Category.findByIdAndDelete(req.params.id);
    if (!category) throw new AppError('Category not found.', 404);
    res.json({ success: true, message: 'Category deleted.' });
  })
);

export default router;
