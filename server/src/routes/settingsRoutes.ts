import { Router, Response } from 'express';
import { z } from 'zod';
import { SiteSettings, DEFAULT_VEHICLE_CATALOGS } from '../models/SiteSettings.js';
import { Banner, Testimonial } from '../models/Cms.js';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';

const router = Router();

async function getOrCreateSettings() {
  let settings = await SiteSettings.findOne({ key: 'primary' });
  if (!settings) {
    settings = await SiteSettings.create({
      key: 'primary',
      vehicleCatalogs: DEFAULT_VEHICLE_CATALOGS,
    });
  } else if (!settings.vehicleCatalogs || settings.vehicleCatalogs.length === 0) {
    settings.vehicleCatalogs = DEFAULT_VEHICLE_CATALOGS;
    await settings.save();
  }
  return settings;
}

router.get(
  '/',
  asyncHandler(async (_req, res: Response) => {
    const [settings, banners, testimonials] = await Promise.all([
      getOrCreateSettings(),
      Banner.find({ isActive: true }).sort({ sortOrder: 1, createdAt: -1 }),
      Testimonial.find({ isActive: true }).sort({ sortOrder: 1, createdAt: -1 }),
    ]);
    res.json({ success: true, settings, banners, testimonials });
  })
);

const safeUrlString = (max = 600) =>
  z
    .string()
    .max(max)
    .refine(
      (v) => !v || /^(https?:\/\/|\/)/i.test(v.trim()),
      'URL must start with https://, http://, or /'
    );

const updateSettingsSchema = z.object({
  businessName: z.string().min(2).max(120).optional(),
  ownerName: z.string().max(120).optional(),
  logoUrl: safeUrlString(600).optional(),
  tagline: z.string().max(240).optional(),
  phone: z.string().max(40).optional(),
  secondaryPhone: z.string().max(40).optional(),
  whatsappNumber: z.string().max(40).optional(),
  whatsappCommunityUrl: z
    .string()
    .max(600)
    .refine(
      (v) => !v || /^https:\/\/(chat\.whatsapp\.com|whatsapp\.com\/channel)\//i.test(v.trim()),
      'Please enter a valid https://chat.whatsapp.com/... or WhatsApp Channel invite link.'
    )
    .optional(),
  email: z.string().max(140).optional(),
  address: z.string().max(300).optional(),
  city: z.string().max(100).optional(),
  state: z.string().max(100).optional(),
  postalCode: z.string().max(30).optional(),
  country: z.string().max(100).optional(),
  locationLabel: z.string().max(160).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  googleMapsUrl: safeUrlString(600).optional(),
  workingHours: z.string().max(240).optional(),
  googleMapsEmbedUrl: safeUrlString(600).optional(),
  googleAnalyticsId: z.string().max(80).optional(),
  defaultCurrency: z.string().max(10).optional(),
  heroHeading: z.string().max(140).optional(),
  heroSubheading: z.string().max(320).optional(),
  wholesaleNote: z.string().max(500).optional(),
  footerNote: z.string().max(300).optional(),
  socialLinks: z
    .object({
      twitter: safeUrlString(300).optional(),
      facebook: safeUrlString(300).optional(),
      telegram: safeUrlString(300).optional(),
      instagram: safeUrlString(300).optional(),
      youtube: safeUrlString(300).optional(),
      linkedin: safeUrlString(300).optional(),
    })
    .optional(),
  vehicleCatalogs: z
    .array(
      z.object({
        key: z.enum(['bolero', 'eicher', 'heavy-lorry']),
        title: z.string().min(2).max(120),
        subtitle: z.string().max(260).optional().default(''),
        badge: z.string().max(40).optional().default(''),
        imageUrl: safeUrlString(600).optional().default(''),
        pdfUrl: safeUrlString(600).optional().default(''),
        pdfName: z.string().max(200).optional().default(''),
      })
    )
    .max(6)
    .optional(),
});

router.put(
  '/',
  protect,
  authorize('admin'),
  validate(updateSettingsSchema),
  asyncHandler(async (req, res: Response) => {
    const settings = await getOrCreateSettings();
    Object.assign(settings, req.body);
    if (req.body.socialLinks) {
      settings.socialLinks = { ...settings.socialLinks, ...req.body.socialLinks };
    }
    settings.isConfigured = Boolean(
      settings.phone || settings.whatsappNumber || settings.email || settings.address
    );
    await settings.save();
    res.json({ success: true, settings });
  })
);

// Banners CRUD
const bannerSchema = z.object({
  title: z.string().min(2).max(140),
  subtitle: z.string().max(280).optional(),
  badge: z.string().max(60).optional(),
  ctaLabel: z.string().max(60).optional(),
  ctaLink: z.string().max(240).optional(),
  image: z.string().max(500).optional(),
  sortOrder: z.number().optional(),
  isActive: z.boolean().optional(),
});

router.get(
  '/banners',
  protect,
  authorize('admin'),
  asyncHandler(async (_req, res: Response) => {
    const banners = await Banner.find().sort({ sortOrder: 1, createdAt: -1 });
    res.json({ success: true, banners });
  })
);

router.post(
  '/banners',
  protect,
  authorize('admin'),
  validate(bannerSchema),
  asyncHandler(async (req, res: Response) => {
    const banner = await Banner.create(req.body);
    res.status(201).json({ success: true, banner });
  })
);

router.put(
  '/banners/:id',
  protect,
  authorize('admin'),
  validate(bannerSchema.partial()),
  asyncHandler(async (req, res: Response) => {
    const banner = await Banner.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!banner) throw new AppError('Banner not found.', 404);
    res.json({ success: true, banner });
  })
);

router.delete(
  '/banners/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res: Response) => {
    const banner = await Banner.findByIdAndDelete(req.params.id);
    if (!banner) throw new AppError('Banner not found.', 404);
    res.json({ success: true, message: 'Banner removed.' });
  })
);

// Testimonials CRUD
const testimonialSchema = z.object({
  authorName: z.string().min(2).max(100),
  roleOrCompany: z.string().max(120).optional(),
  quote: z.string().min(5).max(600),
  rating: z.number().min(1).max(5).default(5),
  isActive: z.boolean().optional(),
  sortOrder: z.number().optional(),
});

router.get(
  '/testimonials',
  protect,
  authorize('admin'),
  asyncHandler(async (_req, res: Response) => {
    const testimonials = await Testimonial.find().sort({ sortOrder: 1, createdAt: -1 });
    res.json({ success: true, testimonials });
  })
);

router.post(
  '/testimonials',
  protect,
  authorize('admin'),
  validate(testimonialSchema),
  asyncHandler(async (req, res: Response) => {
    const testimonial = await Testimonial.create(req.body);
    res.status(201).json({ success: true, testimonial });
  })
);

router.put(
  '/testimonials/:id',
  protect,
  authorize('admin'),
  validate(testimonialSchema.partial()),
  asyncHandler(async (req, res: Response) => {
    const testimonial = await Testimonial.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!testimonial) throw new AppError('Testimonial not found.', 404);
    res.json({ success: true, testimonial });
  })
);

router.delete(
  '/testimonials/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res: Response) => {
    const testimonial = await Testimonial.findByIdAndDelete(req.params.id);
    if (!testimonial) throw new AppError('Testimonial not found.', 404);
    res.json({ success: true, message: 'Testimonial removed.' });
  })
);

export default router;
