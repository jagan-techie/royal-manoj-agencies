import { Router, Response } from 'express';
import { z } from 'zod';
import { Enquiry } from '../models/Enquiry.js';
import { Notification } from '../models/Notification.js';
import { protect, authorize, optionalAuth, AuthRequest } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { formLimiter } from '../middleware/rateLimit.js';
import { generateReference } from '../services/pricingService.js';
import { notifyEnquiryCreated } from '../services/emailService.js';
import { toCsv } from '../services/inventoryService.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';

const router = Router();

const createEnquirySchema = z.object({
  enquiryType: z
    .enum(['product', 'bulk', 'general', 'feedback', 'wholesale_application'])
    .default('general'),
  customerType: z.enum(['retail', 'wholesale']).default('retail'),
  customerName: z.string().min(2).max(120),
  email: z.string().email(),
  phone: z.string().min(6).max(40),
  companyName: z.string().max(160).optional(),
  productId: z.string().optional(),
  productName: z.string().max(200).optional(),
  partNumber: z.string().max(80).optional(),
  quantity: z.number().int().min(1).optional(),
  message: z.string().min(5).max(3000),
  source: z.enum(['website', 'whatsapp', 'hero_3d', 'catalog']).default('website'),
});

router.post(
  '/',
  formLimiter,
  optionalAuth,
  validate(createEnquirySchema),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const referenceNumber = generateReference('ENQ');
    const enquiry = await Enquiry.create({
      ...req.body,
      referenceNumber,
      user: req.user?._id,
      product: req.body.productId || undefined,
    });

    await Notification.create({
      recipientRole: 'admin',
      type: 'enquiry',
      title: `New ${req.body.enquiryType} enquiry (${referenceNumber})`,
      message: `${req.body.customerName}: ${req.body.message.slice(0, 120)}`,
      link: '/admin?tab=enquiries',
    });

    notifyEnquiryCreated({
      referenceNumber,
      customerName: req.body.customerName,
      email: req.body.email,
      phone: req.body.phone,
      enquiryType: req.body.enquiryType,
      productName: req.body.productName,
      message: req.body.message,
    }).catch(() => undefined);

    res.status(201).json({ success: true, enquiry });
  })
);

router.get(
  '/mine',
  protect,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const enquiries = await Enquiry.find({
      $or: [{ user: req.user!._id }, { email: req.user!.email }],
    })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, enquiries });
  })
);

router.get(
  '/export/csv',
  protect,
  authorize('admin'),
  asyncHandler(async (_req, res: Response) => {
    const enquiries = await Enquiry.find().sort({ createdAt: -1 }).lean();
    const headers = [
      'Reference',
      'Date',
      'Type',
      'Customer Type',
      'Name',
      'Company',
      'Email',
      'Phone',
      'Product',
      'Qty',
      'Status',
      'Message',
    ];
    const rows = enquiries.map((e) => [
      e.referenceNumber,
      new Date(e.createdAt).toISOString(),
      e.enquiryType,
      e.customerType,
      e.customerName,
      e.companyName || '',
      e.email,
      e.phone,
      e.productName || '',
      e.quantity || '',
      e.status,
      e.message,
    ]);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="enquiries-export.csv"');
    res.send(toCsv(headers, rows));
  })
);

router.get(
  '/',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res: Response) => {
    const filter: Record<string, unknown> = {};
    if (req.query.status) filter.status = String(req.query.status);
    if (req.query.enquiryType) filter.enquiryType = String(req.query.enquiryType);
    const enquiries = await Enquiry.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ success: true, enquiries });
  })
);

router.patch(
  '/:id',
  protect,
  authorize('admin'),
  validate(
    z.object({
      status: z.enum(['new', 'in_review', 'responded', 'closed']).optional(),
      adminResponse: z.string().max(2000).optional(),
    })
  ),
  asyncHandler(async (req, res: Response) => {
    const enquiry = await Enquiry.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!enquiry) throw new AppError('Enquiry not found.', 404);
    res.json({ success: true, enquiry });
  })
);

export default router;
