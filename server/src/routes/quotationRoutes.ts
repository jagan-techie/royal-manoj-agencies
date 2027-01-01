import { Router, Response } from 'express';
import { z } from 'zod';
import { Quotation } from '../models/Quotation.js';
import { Notification } from '../models/Notification.js';
import { protect, authorize, optionalAuth, AuthRequest } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { formLimiter, trackLimiter } from '../middleware/rateLimit.js';
import { generateReference } from '../services/pricingService.js';
import { notifyOrderOrQuoteCreated } from '../services/emailService.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';

const router = Router();

const createQuotationSchema = z.object({
  customerName: z.string().min(2).max(120),
  companyName: z.string().max(160).optional(),
  gstNumber: z.string().max(60).optional(),
  email: z.string().email(),
  phone: z.string().min(6).max(40),
  items: z
    .array(
      z.object({
        productId: z.string().optional(),
        name: z.string().min(1).max(200),
        partNumber: z.string().max(80).optional(),
        requestedQty: z.number().int().min(1).max(100000),
        notes: z.string().max(500).optional(),
      })
    )
    .min(1),
  customerNotes: z.string().max(2000).optional(),
});

router.post(
  '/',
  formLimiter,
  optionalAuth,
  validate(createQuotationSchema),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const referenceNumber = generateReference('QTN');
    const items = req.body.items.map(
      (i: { productId?: string; name: string; partNumber?: string; requestedQty: number; notes?: string }) => ({
        product: i.productId || undefined,
        name: i.name,
        partNumber: i.partNumber,
        requestedQty: i.requestedQty,
        notes: i.notes,
        quotedUnitPrice: null,
        lineTotal: null,
      })
    );

    const quotation = await Quotation.create({
      referenceNumber,
      user: req.user?._id,
      customerName: req.body.customerName,
      companyName: req.body.companyName,
      gstNumber: req.body.gstNumber,
      email: req.body.email,
      phone: req.body.phone,
      items,
      customerNotes: req.body.customerNotes,
      statusHistory: [{ status: 'pending', note: 'Quotation request submitted', at: new Date() }],
    });

    await Notification.create({
      recipientRole: 'admin',
      type: 'quotation',
      title: `Bulk Quotation Request: ${referenceNumber}`,
      message: `${req.body.companyName || req.body.customerName} requested pricing for ${items.length} line item(s).`,
      link: '/admin?tab=quotations',
    });

    notifyOrderOrQuoteCreated({
      kind: 'Quotation',
      referenceNumber,
      customerName: req.body.customerName,
      email: req.body.email,
      itemCount: items.length,
    }).catch(() => undefined);

    res.status(201).json({ success: true, quotation });
  })
);

router.get(
  '/track',
  trackLimiter,
  asyncHandler(async (req, res: Response) => {
    const ref = String(req.query.ref || '').trim().toUpperCase();
    const contact = String(req.query.contact || '').trim().toLowerCase();
    if (!ref || !contact) {
      throw new AppError('Reference number and email or phone are required.', 400);
    }

    const quotation = await Quotation.findOne({ referenceNumber: ref }).lean();
    if (!quotation) throw new AppError('No quotation found with that reference number.', 404);

    const emailMatch = quotation.email.toLowerCase() === contact;
    const storedDigits = quotation.phone.replace(/\D/g, '');
    const inputDigits = contact.replace(/\D/g, '');
    const phoneMatch =
      inputDigits.length >= 6 &&
      storedDigits.length >= 6 &&
      (storedDigits === inputDigits ||
        (inputDigits.length >= 10 && storedDigits.slice(-10) === inputDigits.slice(-10)));
    if (!emailMatch && !phoneMatch) {
      throw new AppError('Contact details do not match this quotation reference.', 403);
    }

    res.json({ success: true, quotation });
  })
);

router.get(
  '/mine',
  protect,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const quotations = await Quotation.find({
      $or: [{ user: req.user!._id }, { email: req.user!.email }],
    })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, quotations });
  })
);

router.get(
  '/',
  protect,
  authorize('admin'),
  asyncHandler(async (_req, res: Response) => {
    const quotations = await Quotation.find().sort({ createdAt: -1 }).lean();
    res.json({ success: true, quotations });
  })
);

router.patch(
  '/:id',
  protect,
  authorize('admin'),
  validate(
    z.object({
      status: z.enum(['pending', 'quoted', 'accepted', 'rejected', 'expired']).optional(),
      items: z
        .array(
          z.object({
            product: z.string().optional(),
            name: z.string(),
            partNumber: z.string().optional(),
            requestedQty: z.number().int().min(1),
            quotedUnitPrice: z.number().min(0).nullable().optional(),
            notes: z.string().optional(),
          })
        )
        .optional(),
      validUntil: z.string().nullable().optional(),
      adminNotes: z.string().max(2000).optional(),
    })
  ),
  asyncHandler(async (req, res: Response) => {
    const quotation = await Quotation.findById(req.params.id);
    if (!quotation) throw new AppError('Quotation not found.', 404);

    if (Array.isArray(req.body.items)) {
      let total = 0;
      let anyPriced = false;
      quotation.items = req.body.items.map(
        (i: {
          product?: string;
          name: string;
          partNumber?: string;
          requestedQty: number;
          quotedUnitPrice?: number | null;
          notes?: string;
        }) => {
          const lineTotal = i.quotedUnitPrice != null ? i.quotedUnitPrice * i.requestedQty : null;
          if (lineTotal != null) {
            total += lineTotal;
            anyPriced = true;
          }
          return { ...i, lineTotal };
        }
      );
      quotation.totalQuotedAmount = anyPriced ? total : null;
    }

    if (req.body.validUntil !== undefined) {
      quotation.validUntil = req.body.validUntil ? new Date(req.body.validUntil) : null;
    }
    if (req.body.adminNotes !== undefined) quotation.adminNotes = req.body.adminNotes;
    if (req.body.status) {
      quotation.status = req.body.status;
      quotation.statusHistory.push({
        status: req.body.status,
        note: req.body.adminNotes || `Status updated to ${req.body.status}`,
        at: new Date(),
      });
    }

    await quotation.save();
    res.json({ success: true, quotation });
  })
);

router.patch(
  '/:id/respond',
  protect,
  validate(z.object({ decision: z.enum(['accepted', 'rejected']) })),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const quotation = await Quotation.findById(req.params.id);
    if (!quotation) throw new AppError('Quotation not found.', 404);
    const isOwner =
      String(quotation.user) === String(req.user!._id) ||
      quotation.email.toLowerCase() === req.user!.email.toLowerCase();
    if (!isOwner && req.user!.role !== 'admin') {
      throw new AppError('Not authorized to respond to this quotation.', 403);
    }
    quotation.status = req.body.decision;
    quotation.statusHistory.push({
      status: req.body.decision,
      note: `Customer ${req.body.decision} quotation`,
      at: new Date(),
    });
    await quotation.save();
    res.json({ success: true, quotation });
  })
);

export default router;
