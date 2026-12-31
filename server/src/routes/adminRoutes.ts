import { Router, Response } from 'express';
import { z } from 'zod';
import { Product } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { Enquiry } from '../models/Enquiry.js';
import { Quotation } from '../models/Quotation.js';
import { User } from '../models/User.js';
import { Inventory } from '../models/Inventory.js';
import { Notification } from '../models/Notification.js';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';

const router = Router();

router.use(protect, authorize('admin'));

router.get(
  '/analytics',
  asyncHandler(async (_req, res: Response) => {
    const [
      totalProducts,
      activeProducts,
      totalOrders,
      totalEnquiries,
      totalQuotations,
      pendingWholesale,
      paidRevenueAgg,
      bestSellers,
      lowStockProducts,
      enquiryBreakdown,
      monthlySales,
    ] = await Promise.all([
      Product.countDocuments(),
      Product.countDocuments({ isActive: true }),
      Order.countDocuments(),
      Enquiry.countDocuments(),
      Quotation.countDocuments(),
      User.countDocuments({ wholesaleStatus: 'pending' }),
      Order.aggregate([
        { $match: { paymentStatus: 'paid', total: { $ne: null } } },
        { $group: { _id: null, revenue: { $sum: '$total' } } },
      ]),
      Product.find({ isActive: true })
        .sort({ soldCount: -1, viewCount: -1 })
        .limit(6)
        .select('name partNumber brand soldCount viewCount stockQty retailPrice stockStatus')
        .lean(),
      Product.find({
        isActive: true,
        stockStatus: { $in: ['low_stock', 'out_of_stock'] },
      })
        .sort({ stockQty: 1 })
        .limit(10)
        .select('name partNumber stockQty lowStockThreshold stockStatus')
        .lean(),
      Enquiry.aggregate([{ $group: { _id: '$customerType', count: { $sum: 1 } } }]),
      Order.aggregate([
        { $match: { createdAt: { $gte: new Date(new Date().setMonth(new Date().getMonth() - 6)) } } },
        {
          $group: {
            _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
            orders: { $sum: 1 },
            revenue: {
              $sum: {
                $cond: [{ $and: [{ $eq: ['$paymentStatus', 'paid'] }, { $ne: ['$total', null] }] }, '$total', 0],
              },
            },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
    ]);

    const wholesaleEnquiries = enquiryBreakdown.find((e) => e._id === 'wholesale')?.count || 0;
    const retailEnquiries = enquiryBreakdown.find((e) => e._id === 'retail')?.count || 0;

    res.json({
      success: true,
      analytics: {
        totalProducts,
        activeProducts,
        totalOrders,
        totalEnquiries,
        totalQuotations,
        pendingWholesale,
        verifiedRevenue: paidRevenueAgg[0]?.revenue || 0,
        bestSellers,
        lowStockProducts,
        enquirySplit: { wholesale: wholesaleEnquiries, retail: retailEnquiries },
        monthlySales: monthlySales.map((m) => ({
          label: `${m._id.year}-${String(m._id.month).padStart(2, '0')}`,
          orders: m.orders,
          revenue: m.revenue,
        })),
      },
    });
  })
);

router.get(
  '/customers',
  asyncHandler(async (_req, res: Response) => {
    const users = await User.find()
      .select('-password')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, customers: users });
  })
);

router.patch(
  '/customers/:id/wholesale',
  validate(
    z.object({
      wholesaleStatus: z.enum(['approved', 'rejected', 'pending', 'none']),
      reason: z.string().max(400).optional(),
    })
  ),
  asyncHandler(async (req, res: Response) => {
    const user = await User.findById(req.params.id);
    if (!user) throw new AppError('Customer not found.', 404);
    if (user.role === 'admin') throw new AppError('Cannot alter admin account role here.', 400);

    user.wholesaleStatus = req.body.wholesaleStatus;
    if (req.body.wholesaleStatus === 'approved') {
      user.role = 'wholesale';
      user.wholesaleRejectionReason = undefined;
    } else if (req.body.wholesaleStatus === 'rejected') {
      user.role = 'customer';
      user.wholesaleRejectionReason = req.body.reason || 'Application did not meet wholesale criteria.';
    } else {
      user.role = 'customer';
    }
    await user.save();

    await Notification.create({
      recipient: user._id,
      recipientRole: user.role,
      type: 'wholesale_request',
      title: `Wholesale Status Updated: ${req.body.wholesaleStatus.toUpperCase()}`,
      message:
        req.body.wholesaleStatus === 'approved'
          ? 'Your wholesale account is approved. You can now view wholesale pricing.'
          : req.body.reason || `Your wholesale status is now ${req.body.wholesaleStatus}.`,
      link: '/wholesale',
    });

    res.json({
      success: true,
      customer: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        wholesaleStatus: user.wholesaleStatus,
        businessDetails: user.businessDetails,
      },
    });
  })
);

router.get(
  '/inventory',
  asyncHandler(async (_req, res: Response) => {
    const [logs, lowStock] = await Promise.all([
      Inventory.find()
        .populate('product', 'name partNumber stockQty stockStatus')
        .populate('performedBy', 'name email')
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
      Product.find({ stockStatus: { $in: ['low_stock', 'out_of_stock'] } })
        .sort({ stockQty: 1 })
        .lean(),
    ]);
    res.json({ success: true, logs, lowStock });
  })
);

router.get(
  '/notifications',
  asyncHandler(async (_req, res: Response) => {
    const notifications = await Notification.find({ recipientRole: 'admin' })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json({ success: true, notifications });
  })
);

router.patch(
  '/notifications/:id/read',
  asyncHandler(async (req, res: Response) => {
    const notification = await Notification.findByIdAndUpdate(
      req.params.id,
      { isRead: true },
      { new: true }
    );
    if (!notification) throw new AppError('Notification not found.', 404);
    res.json({ success: true, notification });
  })
);

export default router;
