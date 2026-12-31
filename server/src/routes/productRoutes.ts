import { Router, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Product, deriveStockStatus } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { VehicleModel } from '../models/VehicleModel.js';
import { VehicleCompatibility } from '../models/VehicleCompatibility.js';
import { Inventory } from '../models/Inventory.js';
import { protect, authorize, optionalAuth, AuthRequest } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { slugify } from '../services/pricingService.js';
import { adjustProductStock } from '../services/inventoryService.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';

const router = Router();

const productImageSchema = z.object({
  url: z.string().min(1).max(600),
  alt: z.string().max(200).optional(),
  publicId: z.string().max(200).optional(),
});

const pricingTierSchema = z.object({
  minQty: z.number().int().min(1),
  maxQty: z.number().int().min(1).nullable().optional(),
  unitPrice: z.number().min(0).nullable().optional(),
  label: z.string().max(80).optional(),
  isCustomQuote: z.boolean().optional(),
});

const compatibilityInputSchema = z.object({
  vehicleModelId: z.string().min(1),
  variants: z.array(z.string()).default([]),
  yearFrom: z.number().int().optional(),
  yearTo: z.number().int().optional(),
  engineSpec: z.string().max(120).optional(),
  notes: z.string().max(400).optional(),
});

const productSchema = z.object({
  name: z.string().min(2).max(180),
  slug: z.string().max(200).optional(),
  partNumber: z.string().min(1).max(80),
  oemReference: z.string().max(80).optional(),
  sku: z.string().max(80).optional(),
  category: z.string().min(1),
  brand: z.string().min(1).max(100),
  shortDescription: z.string().max(320).optional(),
  description: z.string().min(5),
  images: z.array(productImageSchema).default([]),
  specifications: z
    .array(z.object({ label: z.string().min(1).max(100), value: z.string().min(1).max(200) }))
    .default([]),
  retailPrice: z.number().min(0).nullable().optional(),
  wholesalePrice: z.number().min(0).nullable().optional(),
  priceOnRequest: z.boolean().default(false),
  currency: z.string().max(10).default('INR'),
  pricingTiers: z.array(pricingTierSchema).default([]),
  minOrderQty: z.number().int().min(1).default(1),
  stockQty: z.number().int().min(0).default(0),
  lowStockThreshold: z.number().int().min(0).default(5),
  stockStatus: z.enum(['in_stock', 'low_stock', 'out_of_stock', 'on_request']).optional(),
  hotspotKey: z.string().max(60).optional(),
  isFeatured: z.boolean().default(false),
  isBestSeller: z.boolean().default(false),
  isActive: z.boolean().default(true),
  compatibility: z.array(compatibilityInputSchema).default([]),
});

router.get(
  '/brands',
  asyncHandler(async (_req, res: Response) => {
    const brands = await Product.distinct('brand', { isActive: true });
    res.json({ success: true, brands: brands.sort() });
  })
);

router.get(
  '/hotspots',
  asyncHandler(async (_req, res: Response) => {
    const products = await Product.find({
      isActive: true,
      hotspotKey: { $exists: true, $ne: '' },
    })
      .populate('category', 'name slug')
      .select(
        'name slug partNumber oemReference brand retailPrice wholesalePrice priceOnRequest currency stockStatus stockQty hotspotKey images category shortDescription pricingTiers minOrderQty'
      )
      .lean();
    res.json({ success: true, products });
  })
);

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const {
      q,
      category,
      vehicle,
      variant,
      brand,
      minPrice,
      maxPrice,
      stockStatus,
      featured,
      bestSeller,
      sort = 'newest',
      page = '1',
      limit = '12',
      includeInactive,
    } = req.query as Record<string, string | undefined>;

    const filter: Record<string, unknown> = {};
    if (!(includeInactive === 'true' && req.user?.role === 'admin')) {
      filter.isActive = true;
    }

    if (category) {
      if (mongoose.isValidObjectId(category)) {
        filter.category = category;
      } else {
        const cat = await Category.findOne({ slug: category.toLowerCase() }).lean();
        if (cat) filter.category = cat._id;
        else {
          res.json({ success: true, products: [], total: 0, page: 1, totalPages: 0 });
          return;
        }
      }
    }

    if (vehicle) {
      let vehicleDocs;
      if (mongoose.isValidObjectId(vehicle)) {
        vehicleDocs = await VehicleModel.find({ _id: vehicle }).lean();
      } else {
        vehicleDocs = await VehicleModel.find({
          $or: [{ slug: vehicle.toLowerCase() }, { category: vehicle.toLowerCase() }],
        }).lean();
      }
      if (vehicleDocs.length === 0) {
        res.json({ success: true, products: [], total: 0, page: 1, totalPages: 0 });
        return;
      }
      const compQuery: Record<string, unknown> = {
        vehicleModel: { $in: vehicleDocs.map((v) => v._id) },
      };
      if (variant) {
        compQuery.$or = [{ variants: variant }, { variants: { $size: 0 } }];
      }
      const comps = await VehicleCompatibility.find(compQuery).select('product').lean();
      filter._id = { $in: comps.map((c) => c.product) };
    }

    if (brand) {
      filter.brand = { $regex: new RegExp(`^${brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') };
    }

    if (stockStatus && ['in_stock', 'low_stock', 'out_of_stock', 'on_request'].includes(stockStatus)) {
      filter.stockStatus = stockStatus;
    }

    if (featured === 'true') filter.isFeatured = true;
    if (bestSeller === 'true') filter.isBestSeller = true;

    if (minPrice || maxPrice) {
      const priceCond: Record<string, number> = {};
      if (minPrice && !Number.isNaN(Number(minPrice))) priceCond.$gte = Number(minPrice);
      if (maxPrice && !Number.isNaN(Number(maxPrice))) priceCond.$lte = Number(maxPrice);
      if (Object.keys(priceCond).length > 0) {
        filter.retailPrice = priceCond;
      }
    }

    if (q && q.trim()) {
      const safeQ = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(safeQ, 'i');
      filter.$or = [
        { name: regex },
        { partNumber: regex },
        { oemReference: regex },
        { brand: regex },
        { shortDescription: regex },
        { sku: regex },
      ];
    }

    let sortObj: Record<string, 1 | -1> = { createdAt: -1 };
    if (sort === 'price_asc') sortObj = { retailPrice: 1, createdAt: -1 };
    else if (sort === 'price_desc') sortObj = { retailPrice: -1, createdAt: -1 };
    else if (sort === 'popular') sortObj = { soldCount: -1, viewCount: -1, createdAt: -1 };
    else if (sort === 'name_asc') sortObj = { name: 1 };

    const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
    const limitNum = Math.min(60, Math.max(1, Number.parseInt(limit, 10) || 12));
    const skip = (pageNum - 1) * limitNum;

    const [products, total] = await Promise.all([
      Product.find(filter)
        .populate('category', 'name slug icon')
        .sort(sortObj)
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Product.countDocuments(filter),
    ]);

    // Attach compatibility summary for cards
    const productIds = products.map((p) => p._id);
    const comps = await VehicleCompatibility.find({ product: { $in: productIds } })
      .populate('vehicleModel', 'name slug category brand')
      .lean();
    const compMap = new Map<string, typeof comps>();
    for (const c of comps) {
      const key = String(c.product);
      const arr = compMap.get(key) || [];
      arr.push(c);
      compMap.set(key, arr);
    }

    const enriched = products.map((p) => ({
      ...p,
      compatibility: compMap.get(String(p._id)) || [],
    }));

    res.json({
      success: true,
      products: enriched,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    });
  })
);

router.get(
  '/:slugOrId',
  optionalAuth,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const key = String(req.params.slugOrId);
    const baseQuery: Record<string, unknown> = mongoose.isValidObjectId(key)
      ? { _id: key }
      : { slug: key.toLowerCase() };
    if (req.user?.role !== 'admin') {
      baseQuery.isActive = true;
    }
    const product = await Product.findOne(baseQuery).populate('category', 'name slug icon').lean();
    if (!product) throw new AppError('Product not found.', 404);

    // Increment view count asynchronously
    Product.findByIdAndUpdate(product._id, { $inc: { viewCount: 1 } }).catch(() => undefined);

    const compatibility = await VehicleCompatibility.find({ product: product._id })
      .populate('vehicleModel', 'name slug brand category variants')
      .lean();

    const compatibleVehicleIds = compatibility.map((c) => c.vehicleModel?._id).filter(Boolean);
    const sharedProductIds = compatibleVehicleIds.length
      ? (
          await VehicleCompatibility.find({
            vehicleModel: { $in: compatibleVehicleIds },
            product: { $ne: product._id },
          })
            .select('product')
            .limit(20)
            .lean()
        ).map((c) => c.product)
      : [];

    const related = await Product.find({
      _id: { $ne: product._id },
      isActive: true,
      $or: [{ category: product.category?._id || product.category }, { _id: { $in: sharedProductIds } }],
    })
      .populate('category', 'name slug')
      .limit(4)
      .lean();

    res.json({
      success: true,
      product: { ...product, compatibility },
      related,
    });
  })
);

router.post(
  '/',
  protect,
  authorize('admin'),
  validate(productSchema),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { compatibility, ...data } = req.body;
    const baseSlug = data.slug ? slugify(data.slug) : slugify(`${data.name}-${data.partNumber}`);
    const existingSlug = await Product.findOne({ slug: baseSlug });
    const slug = existingSlug ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

    const stockStatus = deriveStockStatus(data.stockQty, data.lowStockThreshold, data.stockStatus);
    const product = await Product.create({
      ...data,
      slug,
      stockStatus,
    });

    if (data.stockQty > 0) {
      await Inventory.create({
        product: product._id,
        changeType: 'initial',
        delta: data.stockQty,
        previousQty: 0,
        newQty: data.stockQty,
        reason: 'Initial stock entry',
        performedBy: req.user?._id,
      });
    }

    if (compatibility && compatibility.length > 0) {
      await VehicleCompatibility.insertMany(
        compatibility.map((c: z.infer<typeof compatibilityInputSchema>) => ({
          product: product._id,
          vehicleModel: c.vehicleModelId,
          variants: c.variants || [],
          yearFrom: c.yearFrom,
          yearTo: c.yearTo,
          engineSpec: c.engineSpec,
          notes: c.notes,
        }))
      );
    }

    res.status(201).json({ success: true, product });
  })
);

router.put(
  '/:id',
  protect,
  authorize('admin'),
  validate(productSchema.partial()),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { compatibility, ...data } = req.body;
    const product = await Product.findById(req.params.id);
    if (!product) throw new AppError('Product not found.', 404);

    if (data.slug) data.slug = slugify(data.slug);
    const previousQty = product.stockQty;
    Object.assign(product, data);
    product.stockStatus = deriveStockStatus(
      product.stockQty,
      product.lowStockThreshold,
      data.stockStatus
    );
    await product.save();

    if (data.stockQty !== undefined && data.stockQty !== previousQty) {
      await Inventory.create({
        product: product._id,
        changeType: 'adjustment',
        delta: product.stockQty - previousQty,
        previousQty,
        newQty: product.stockQty,
        reason: 'Updated via product editor',
        performedBy: req.user?._id,
      });
    }

    if (Array.isArray(compatibility)) {
      await VehicleCompatibility.deleteMany({ product: product._id });
      if (compatibility.length > 0) {
        await VehicleCompatibility.insertMany(
          compatibility.map((c: z.infer<typeof compatibilityInputSchema>) => ({
            product: product._id,
            vehicleModel: c.vehicleModelId,
            variants: c.variants || [],
            yearFrom: c.yearFrom,
            yearTo: c.yearTo,
            engineSpec: c.engineSpec,
            notes: c.notes,
          }))
        );
      }
    }

    res.json({ success: true, product });
  })
);

router.patch(
  '/:id/stock',
  protect,
  authorize('admin'),
  validate(
    z.object({
      delta: z.number().int(),
      changeType: z.enum(['restock', 'sale', 'adjustment', 'return']).default('adjustment'),
      reason: z.string().max(400).optional(),
    })
  ),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const updated = await adjustProductStock({
      productId: String(req.params.id),
      delta: req.body.delta,
      changeType: req.body.changeType,
      reason: req.body.reason,
      performedBy: req.user?._id as mongoose.Types.ObjectId | undefined,
    });
    if (!updated) throw new AppError('Product not found.', 404);
    res.json({ success: true, product: updated });
  })
);

router.delete(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res: Response) => {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) throw new AppError('Product not found.', 404);
    await VehicleCompatibility.deleteMany({ product: product._id });
    res.json({ success: true, message: 'Product deleted.' });
  })
);

export default router;
