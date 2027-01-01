import { Router, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Order } from '../models/Order.js';
import { Product, deriveStockStatus } from '../models/Product.js';
import { Inventory } from '../models/Inventory.js';
import { Notification } from '../models/Notification.js';
import { protect, authorize, optionalAuth, AuthRequest } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { formLimiter, trackLimiter } from '../middleware/rateLimit.js';
import { resolveUnitPrice, generateReference } from '../services/pricingService.js';
import { notifyOrderOrQuoteCreated } from '../services/emailService.js';
import { toCsv } from '../services/inventoryService.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';

const router = Router();

const createOrderSchema = z.object({
  orderType: z.enum(['retail', 'wholesale']).default('retail'),
  customerInfo: z.object({
    name: z.string().min(2).max(120),
    email: z.string().email(),
    phone: z.string().min(6).max(40),
    companyName: z.string().max(160).optional(),
    gstNumber: z.string().max(60).optional(),
    address: z.string().min(4).max(300),
    city: z.string().min(2).max(100),
    state: z.string().min(2).max(100),
    postalCode: z.string().min(3).max(30),
  }),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        qty: z.number().int().min(1).max(10000),
      })
    )
    .min(1),
  notes: z.string().max(1500).optional(),
});

router.post(
  '/',
  formLimiter,
  optionalAuth,
  validate(createOrderSchema),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { orderType, customerInfo, items, notes } = req.body;
    const orderItems = [];
    const decremented: { productId: mongoose.Types.ObjectId; qty: number; prevQty: number; newQty: number }[] = [];
    let computedSubtotal = 0;
    let hasQuoteItems = false;

    const rollback = async () => {
      for (const d of decremented) {
        const p = await Product.findByIdAndUpdate(d.productId, { $inc: { stockQty: d.qty } }, { new: true });
        if (p) {
          p.stockStatus = deriveStockStatus(p.stockQty, p.lowStockThreshold);
          await p.save();
        }
      }
    };

    try {
      for (const line of items) {
        const product = await Product.findById(line.productId);
        if (!product || !product.isActive) {
          throw new AppError('One or more requested products are unavailable.', 400);
        }
        if (line.qty < product.minOrderQty) {
          throw new AppError(
            `${product.name} requires a minimum order quantity of ${product.minOrderQty}.`,
            400
          );
        }
        if (product.stockStatus === 'out_of_stock') {
          throw new AppError(`${product.name} is currently out of stock.`, 409);
        }

        // Atomically decrement live tracked stock (skip when status is 'on_request' with untracked inventory)
        if (product.stockStatus !== 'on_request' && typeof product.stockQty === 'number') {
          const updated = await Product.findOneAndUpdate(
            { _id: product._id, stockQty: { $gte: line.qty } },
            { $inc: { stockQty: -line.qty } },
            { new: true }
          );
          if (!updated) {
            throw new AppError(
              `Insufficient stock for ${product.name} (${product.stockQty} available).`,
              409
            );
          }
          const prevQty = updated.stockQty + line.qty;
          updated.stockStatus = deriveStockStatus(updated.stockQty, updated.lowStockThreshold);
          await updated.save();
          decremented.push({
            productId: product._id as mongoose.Types.ObjectId,
            qty: line.qty,
            prevQty,
            newQty: updated.stockQty,
          });
        }

        const resolved = resolveUnitPrice(product, line.qty, req.user);
        if (resolved.isCustomQuote || resolved.unitPrice == null) {
          hasQuoteItems = true;
          orderItems.push({
            product: product._id,
            name: product.name,
            partNumber: product.partNumber,
            qty: line.qty,
            unitPrice: null,
            subtotal: null,
            isCustomQuote: true,
          });
        } else {
          const lineSubtotal = resolved.unitPrice * line.qty;
          computedSubtotal += lineSubtotal;
          orderItems.push({
            product: product._id,
            name: product.name,
            partNumber: product.partNumber,
            qty: line.qty,
            unitPrice: resolved.unitPrice,
            subtotal: lineSubtotal,
            isCustomQuote: false,
          });
        }
      }

      const referenceNumber = generateReference('ORD');
      const order = await Order.create({
        referenceNumber,
        user: req.user?._id,
        orderType:
          req.user?.role === 'wholesale' && req.user?.wholesaleStatus === 'approved'
            ? 'wholesale'
            : orderType,
        customerInfo,
        items: orderItems,
        subtotal: hasQuoteItems ? null : computedSubtotal,
        tax: 0,
        total: hasQuoteItems ? null : computedSubtotal,
        hasQuoteItems,
        notes,
        statusHistory: [{ status: 'pending', note: 'Order request submitted', at: new Date() }],
      });

      for (const d of decremented) {
        await Inventory.create({
          product: d.productId,
          changeType: 'sale',
          delta: -d.qty,
          previousQty: d.prevQty,
          newQty: d.newQty,
          reason: `Website order ${referenceNumber}`,
          performedBy: req.user?._id,
          referenceId: referenceNumber,
        }).catch(() => undefined);
      }

      await Notification.create({
        recipientRole: 'admin',
        type: 'order',
        title: `New Order Request: ${referenceNumber}`,
        message: `${customerInfo.name} submitted ${orderItems.length} item(s).`,
        link: '/admin?tab=orders',
      });

      notifyOrderOrQuoteCreated({
        kind: 'Order',
        referenceNumber,
        customerName: customerInfo.name,
        email: customerInfo.email,
        itemCount: orderItems.length,
      }).catch(() => undefined);

      res.status(201).json({ success: true, order });
    } catch (err) {
      await rollback();
      throw err;
    }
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

    const order = await Order.findOne({ referenceNumber: ref }).lean();
    if (!order) throw new AppError('No order found with that reference number.', 404);

    const emailMatch = order.customerInfo.email.toLowerCase() === contact;
    const storedDigits = order.customerInfo.phone.replace(/\D/g, '');
    const inputDigits = contact.replace(/\D/g, '');
    const phoneMatch =
      inputDigits.length >= 6 &&
      storedDigits.length >= 6 &&
      (storedDigits === inputDigits ||
        (inputDigits.length >= 10 && storedDigits.slice(-10) === inputDigits.slice(-10)));
    if (!emailMatch && !phoneMatch) {
      throw new AppError('Contact details do not match this order reference.', 403);
    }

    res.json({ success: true, order });
  })
);

router.get(
  '/mine',
  protect,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const orders = await Order.find({
      $or: [{ user: req.user!._id }, { 'customerInfo.email': req.user!.email }],
    })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, orders });
  })
);

router.get(
  '/export/csv',
  protect,
  authorize('admin'),
  asyncHandler(async (_req, res: Response) => {
    const orders = await Order.find().sort({ createdAt: -1 }).lean();
    const headers = [
      'Reference',
      'Date',
      'Type',
      'Customer',
      'Email',
      'Phone',
      'Items',
      'Total',
      'Order Status',
      'Payment Status',
    ];
    const rows = orders.map((o) => [
      o.referenceNumber,
      new Date(o.createdAt).toISOString(),
      o.orderType,
      o.customerInfo.name,
      o.customerInfo.email,
      o.customerInfo.phone,
      o.items.map((i) => `${i.partNumber} x${i.qty}`).join('; '),
      o.total ?? 'Quote Required',
      o.orderStatus,
      o.paymentStatus,
    ]);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="orders-export.csv"');
    res.send(toCsv(headers, rows));
  })
);

router.get(
  '/',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res: Response) => {
    const filter: Record<string, unknown> = {};
    if (req.query.status) filter.orderStatus = String(req.query.status);
    if (req.query.orderType) filter.orderType = String(req.query.orderType);
    if (req.query.q) {
      const safe = String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(safe, 'i');
      filter.$or = [
        { referenceNumber: regex },
        { 'customerInfo.name': regex },
        { 'customerInfo.email': regex },
      ];
    }
    const orders = await Order.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ success: true, orders });
  })
);

router.patch(
  '/:id/status',
  protect,
  authorize('admin'),
  validate(
    z.object({
      orderStatus: z
        .enum(['pending', 'confirmed', 'processing', 'dispatched', 'delivered', 'cancelled'])
        .optional(),
      paymentStatus: z.enum(['unpaid', 'pending', 'paid', 'refunded']).optional(),
      note: z.string().max(400).optional(),
    })
  ),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const order = await Order.findById(req.params.id);
    if (!order) throw new AppError('Order not found.', 404);

    if (req.body.orderStatus) {
      order.orderStatus = req.body.orderStatus;
      order.statusHistory.push({
        status: req.body.orderStatus,
        note: req.body.note,
        updatedBy: req.user?._id,
        at: new Date(),
      });
    }
    if (req.body.paymentStatus) {
      order.paymentStatus = req.body.paymentStatus;
    }
    await order.save();
    res.json({ success: true, order });
  })
);

export default router;
