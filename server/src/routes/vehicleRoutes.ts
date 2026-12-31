import { Router, Response } from 'express';
import { z } from 'zod';
import { VehicleModel } from '../models/VehicleModel.js';
import { VehicleCompatibility } from '../models/VehicleCompatibility.js';
import { Product } from '../models/Product.js';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { slugify } from '../services/pricingService.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';

const router = Router();

const vehicleSchema = z.object({
  name: z.string().min(2).max(120),
  slug: z.string().max(140).optional(),
  brand: z.string().min(2).max(80),
  category: z.enum(['bolero', 'eicher', 'heavy-lorry', 'commercial']),
  variants: z.array(z.string()).default([]),
  description: z.string().max(600).optional(),
  heroKey: z.enum(['bolero', 'eicher', 'lorry']).optional(),
  showcaseOrder: z.number().optional(),
  image: z.string().max(500).optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

router.get(
  '/',
  asyncHandler(async (req, res: Response) => {
    const filter: Record<string, unknown> = {};
    if (req.query.all !== 'true') filter.isActive = true;
    if (req.query.category) filter.category = String(req.query.category);
    const vehicles = await VehicleModel.find(filter).sort({ showcaseOrder: 1, name: 1 }).lean();
    res.json({ success: true, vehicles });
  })
);

router.get(
  '/:slug/hotspots',
  asyncHandler(async (req, res: Response) => {
    const vehicle = await VehicleModel.findOne({
      $or: [{ slug: req.params.slug }, { heroKey: req.params.slug }],
      isActive: true,
    }).lean();

    // Find products compatible with this vehicle that also carry a hotspotKey
    let compatibleIds: string[] = [];
    if (vehicle) {
      const comps = await VehicleCompatibility.find({ vehicleModel: vehicle._id }).lean();
      compatibleIds = comps.map((c) => String(c.product));
    }

    const query: Record<string, unknown> = {
      isActive: true,
      hotspotKey: { $exists: true, $ne: '' },
    };

    const allHotspotProducts = await Product.find(query)
      .populate('category', 'name slug')
      .select(
        'name slug partNumber oemReference brand retailPrice wholesalePrice priceOnRequest currency stockStatus stockQty hotspotKey images category shortDescription pricingTiers minOrderQty'
      )
      .lean();

    // Prioritize products explicitly compatible with this vehicle; never attach an
    // incompatible part when the vehicle has its own compatibility mappings.
    const hotspotMap: Record<string, (typeof allHotspotProducts)[number]> = {};
    for (const p of allHotspotProducts) {
      const key = p.hotspotKey?.toLowerCase();
      if (!key) continue;
      const isCompatible = compatibleIds.includes(String(p._id));
      if (isCompatible || (compatibleIds.length === 0 && !hotspotMap[key])) {
        hotspotMap[key] = p;
      }
    }

    res.json({ success: true, vehicle, hotspots: hotspotMap });
  })
);

router.post(
  '/',
  protect,
  authorize('admin'),
  validate(vehicleSchema),
  asyncHandler(async (req, res: Response) => {
    const slug = req.body.slug ? slugify(req.body.slug) : slugify(req.body.name);
    const vehicle = await VehicleModel.create({ ...req.body, slug });
    res.status(201).json({ success: true, vehicle });
  })
);

router.put(
  '/:id',
  protect,
  authorize('admin'),
  validate(vehicleSchema.partial()),
  asyncHandler(async (req, res: Response) => {
    const update = { ...req.body };
    if (update.slug) update.slug = slugify(update.slug);
    const vehicle = await VehicleModel.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!vehicle) throw new AppError('Vehicle model not found.', 404);
    res.json({ success: true, vehicle });
  })
);

router.delete(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res: Response) => {
    await VehicleCompatibility.deleteMany({ vehicleModel: req.params.id });
    const vehicle = await VehicleModel.findByIdAndDelete(req.params.id);
    if (!vehicle) throw new AppError('Vehicle model not found.', 404);
    res.json({ success: true, message: 'Vehicle model deleted.' });
  })
);

export default router;
