import { Router, Response } from 'express';
import { z } from 'zod';
import {
  BusinessProfile,
  TeamMember,
  BusinessGallery,
  BusinessCapability,
  BusinessMilestone,
} from '../models/AboutUs.js';
import { SiteSettings } from '../models/SiteSettings.js';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import { ensureAboutDefaults } from '../services/aboutSeedService.js';

const router = Router();

async function getOrCreateProfile() {
  let profile = await BusinessProfile.findOne({ key: 'primary' });
  if (!profile) {
    await ensureAboutDefaults();
    profile = await BusinessProfile.findOne({ key: 'primary' });
  }
  return profile!;
}

// ==========================================
// PUBLIC CONSOLIDATED ENDPOINT
// ==========================================

router.get(
  '/',
  asyncHandler(async (_req, res: Response) => {
    const [profile, team, gallery, capabilities, milestones, settings] = await Promise.all([
      getOrCreateProfile(),
      TeamMember.find({ isVisible: true }).sort({ sortOrder: 1, createdAt: 1 }),
      BusinessGallery.find({ isVisible: true }).sort({ isFeatured: -1, sortOrder: 1, createdAt: -1 }),
      BusinessCapability.find({ isVisible: true }).sort({ sortOrder: 1, createdAt: 1 }),
      BusinessMilestone.find({ isVisible: true }).sort({ sortOrder: 1, year: 1 }),
      SiteSettings.findOne({ key: 'primary' }),
    ]);

    res.json({
      success: true,
      about: {
        profile,
        team,
        gallery,
        capabilities,
        milestones,
        contact: settings || null,
      },
    });
  })
);

// ==========================================
// ADMIN FULL PAYLOAD (including hidden items)
// ==========================================

router.get(
  '/admin/all',
  protect,
  authorize('admin'),
  asyncHandler(async (_req, res: Response) => {
    const [profile, team, gallery, capabilities, milestones] = await Promise.all([
      getOrCreateProfile(),
      TeamMember.find().sort({ sortOrder: 1, createdAt: 1 }),
      BusinessGallery.find().sort({ isFeatured: -1, sortOrder: 1, createdAt: -1 }),
      BusinessCapability.find().sort({ sortOrder: 1, createdAt: 1 }),
      BusinessMilestone.find().sort({ sortOrder: 1, year: 1 }),
    ]);

    res.json({
      success: true,
      profile,
      team,
      gallery,
      capabilities,
      milestones,
    });
  })
);

// ==========================================
// PROFILE & PAGE SETTINGS
// ==========================================

const updateProfileSchema = z.object({
  heroEyebrow: z.string().max(80).optional(),
  heroHeadline: z.string().min(2).max(140).optional(),
  heroSubtitle: z.string().max(500).optional(),
  heroImageUrl: z.string().max(600).optional(),
  heroImageAlt: z.string().max(200).optional(),
  showWholesaleBadge: z.boolean().optional(),
  showRetailBadge: z.boolean().optional(),
  metaTitle: z.string().max(160).optional(),
  metaDescription: z.string().max(300).optional(),
  ogImageUrl: z.string().max(600).optional(),
  businessName: z.string().min(2).max(140).optional(),
  establishedYear: z.number().int().min(1900).max(2100).nullable().optional(),
  introduction: z.string().max(2500).optional(),
  history: z.string().max(2500).optional(),
  vision: z.string().max(1000).optional(),
  mission: z.string().max(1000).optional(),
  coreValues: z.array(z.string().max(100)).max(20).optional(),
  experienceSummary: z.string().max(1000).optional(),
  mainActivities: z.array(z.string().max(200)).max(20).optional(),
  customerSegments: z.array(z.string().max(120)).max(20).optional(),
  locationSummary: z.string().max(400).optional(),
  galleryCategories: z.array(z.string().max(80)).max(30).optional(),
  highlights: z
    .array(
      z.object({
        label: z.string().min(1).max(80),
        value: z.string().max(60),
        numericValue: z.number().nullable().optional(),
        suffix: z.string().max(16).optional(),
        isVisible: z.boolean().default(true),
      })
    )
    .max(12)
    .optional(),
  whyChooseUs: z
    .array(
      z.object({
        icon: z.string().max(40).default('ShieldCheck'),
        title: z.string().min(1).max(100),
        description: z.string().min(1).max(400),
        isVisible: z.boolean().default(true),
      })
    )
    .max(12)
    .optional(),
  sections: z
    .object({
      showOverview: z.boolean().optional(),
      showCapabilities: z.boolean().optional(),
      showTeam: z.boolean().optional(),
      showGallery: z.boolean().optional(),
      showHighlights: z.boolean().optional(),
      showWhyChooseUs: z.boolean().optional(),
      showTimeline: z.boolean().optional(),
      showContact: z.boolean().optional(),
    })
    .optional(),
  isPublished: z.boolean().optional(),
});

router.put(
  '/profile',
  protect,
  authorize('admin'),
  validate(updateProfileSchema),
  asyncHandler(async (req, res: Response) => {
    const profile = await getOrCreateProfile();
    const { sections, ...rest } = req.body;
    Object.assign(profile, rest);
    if (sections) {
      profile.sections = { ...profile.sections, ...sections };
    }
    await profile.save();
    res.json({ success: true, profile });
  })
);

// ==========================================
// TEAM MEMBERS CRUD
// ==========================================

const teamSchema = z.object({
  fullName: z.string().min(2).max(120),
  designation: z.string().min(2).max(120),
  department: z.string().max(100).optional(),
  responsibilities: z.array(z.string().max(200)).max(20).optional(),
  bio: z.string().max(1500).optional(),
  experience: z.string().max(120).optional(),
  imageUrl: z.string().max(600).optional(),
  imageAlt: z.string().max(200).optional(),
  sortOrder: z.number().int().optional(),
  isVisible: z.boolean().optional(),
});

router.post(
  '/team',
  protect,
  authorize('admin'),
  validate(teamSchema),
  asyncHandler(async (req, res: Response) => {
    const member = await TeamMember.create(req.body);
    res.status(201).json({ success: true, member });
  })
);

router.put(
  '/team/:id',
  protect,
  authorize('admin'),
  validate(teamSchema.partial()),
  asyncHandler(async (req, res: Response) => {
    const member = await TeamMember.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!member) throw new AppError('Team member not found.', 404);
    res.json({ success: true, member });
  })
);

router.delete(
  '/team/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res: Response) => {
    const deleted = await TeamMember.findByIdAndDelete(req.params.id);
    if (!deleted) throw new AppError('Team member not found.', 404);
    res.json({ success: true, deleted: true });
  })
);

// ==========================================
// INFRASTRUCTURE GALLERY CRUD
// ==========================================

const gallerySchema = z.object({
  title: z.string().min(2).max(140),
  description: z.string().max(600).optional(),
  category: z.string().min(2).max(80),
  imageUrl: z.string().min(1).max(600),
  imageAlt: z.string().max(200).optional(),
  isFeatured: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
  isVisible: z.boolean().optional(),
});

router.post(
  '/gallery',
  protect,
  authorize('admin'),
  validate(gallerySchema),
  asyncHandler(async (req, res: Response) => {
    const item = await BusinessGallery.create(req.body);
    res.status(201).json({ success: true, item });
  })
);

router.post(
  '/gallery/bulk',
  protect,
  authorize('admin'),
  validate(z.object({ items: z.array(gallerySchema).min(1).max(20) })),
  asyncHandler(async (req, res: Response) => {
    const items = await BusinessGallery.insertMany(req.body.items);
    res.status(201).json({ success: true, items });
  })
);

router.put(
  '/gallery/:id',
  protect,
  authorize('admin'),
  validate(gallerySchema.partial()),
  asyncHandler(async (req, res: Response) => {
    const item = await BusinessGallery.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!item) throw new AppError('Gallery image not found.', 404);
    res.json({ success: true, item });
  })
);

router.delete(
  '/gallery/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res: Response) => {
    const deleted = await BusinessGallery.findByIdAndDelete(req.params.id);
    if (!deleted) throw new AppError('Gallery image not found.', 404);
    res.json({ success: true, deleted: true });
  })
);

// ==========================================
// BUSINESS CAPABILITIES CRUD
// ==========================================

const capabilitySchema = z.object({
  title: z.string().min(2).max(120),
  description: z.string().min(2).max(500),
  icon: z.string().max(40).optional(),
  imageUrl: z.string().max(600).optional(),
  catalogLink: z.string().max(240).optional(),
  sortOrder: z.number().int().optional(),
  isVisible: z.boolean().optional(),
});

router.post(
  '/capabilities',
  protect,
  authorize('admin'),
  validate(capabilitySchema),
  asyncHandler(async (req, res: Response) => {
    const capability = await BusinessCapability.create(req.body);
    res.status(201).json({ success: true, capability });
  })
);

router.put(
  '/capabilities/:id',
  protect,
  authorize('admin'),
  validate(capabilitySchema.partial()),
  asyncHandler(async (req, res: Response) => {
    const capability = await BusinessCapability.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!capability) throw new AppError('Capability not found.', 404);
    res.json({ success: true, capability });
  })
);

router.delete(
  '/capabilities/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res: Response) => {
    const deleted = await BusinessCapability.findByIdAndDelete(req.params.id);
    if (!deleted) throw new AppError('Capability not found.', 404);
    res.json({ success: true, deleted: true });
  })
);

// ==========================================
// BUSINESS MILESTONES / TIMELINE CRUD
// ==========================================

const milestoneSchema = z.object({
  year: z.string().min(2).max(20),
  title: z.string().min(2).max(140),
  description: z.string().max(800).optional(),
  imageUrl: z.string().max(600).optional(),
  sortOrder: z.number().int().optional(),
  isVisible: z.boolean().optional(),
});

router.post(
  '/milestones',
  protect,
  authorize('admin'),
  validate(milestoneSchema),
  asyncHandler(async (req, res: Response) => {
    const milestone = await BusinessMilestone.create(req.body);
    res.status(201).json({ success: true, milestone });
  })
);

router.put(
  '/milestones/:id',
  protect,
  authorize('admin'),
  validate(milestoneSchema.partial()),
  asyncHandler(async (req, res: Response) => {
    const milestone = await BusinessMilestone.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!milestone) throw new AppError('Milestone not found.', 404);
    res.json({ success: true, milestone });
  })
);

router.delete(
  '/milestones/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res: Response) => {
    const deleted = await BusinessMilestone.findByIdAndDelete(req.params.id);
    if (!deleted) throw new AppError('Milestone not found.', 404);
    res.json({ success: true, deleted: true });
  })
);

export default router;
