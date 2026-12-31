import { Router, Response } from 'express';
import { z } from 'zod';
import { User, IUser } from '../models/User.js';
import { Notification } from '../models/Notification.js';
import { protect, signToken, AuthRequest } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';

const router = Router();

const businessSchema = z
  .object({
    companyName: z.string().max(160).optional(),
    gstNumber: z.string().max(60).optional(),
    taxId: z.string().max(60).optional(),
    businessType: z.string().max(80).optional(),
    address: z.string().max(300).optional(),
    city: z.string().max(100).optional(),
    state: z.string().max(100).optional(),
    postalCode: z.string().max(30).optional(),
    vehicleFocus: z.string().max(200).optional(),
    estimatedMonthlyVolume: z.string().max(120).optional(),
  })
  .optional();

const registerSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(100),
  phone: z.string().max(40).optional(),
  accountType: z.enum(['customer', 'wholesale']).default('customer'),
  businessDetails: businessSchema,
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const updateProfileSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  phone: z.string().max(40).optional(),
  businessDetails: businessSchema,
});

function serializeUser(u: IUser) {
  return {
    id: u._id,
    name: u.name,
    email: u.email,
    phone: u.phone || '',
    role: u.role,
    wholesaleStatus: u.wholesaleStatus,
    businessDetails: u.businessDetails || {},
    wholesaleRejectionReason: u.wholesaleRejectionReason || '',
    createdAt: u.createdAt,
  };
}

router.post(
  '/register',
  authLimiter,
  validate(registerSchema),
  asyncHandler(async (req, res: Response) => {
    const { name, email, password, phone, accountType, businessDetails } = req.body;
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      throw new AppError('An account with this email already exists.', 409);
    }

    const isWholesaleRequest = accountType === 'wholesale';
    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password,
      phone,
      role: 'customer', // Wholesale role granted only after admin approval
      wholesaleStatus: isWholesaleRequest ? 'pending' : 'none',
      businessDetails: businessDetails || {},
    });

    if (isWholesaleRequest) {
      await Notification.create({
        recipientRole: 'admin',
        type: 'wholesale_request',
        title: `New Wholesale Application: ${businessDetails?.companyName || name}`,
        message: `${email} requested wholesale account approval.`,
        link: '/admin?tab=customers',
      });
    }

    const token = signToken(String(user._id), user.role);
    res.status(201).json({
      success: true,
      token,
      user: serializeUser(user),
    });
  })
);

router.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res: Response) => {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user || !user.isActive) {
      throw new AppError('Invalid email or password.', 401);
    }

    const match = await user.comparePassword(password);
    if (!match) {
      throw new AppError('Invalid email or password.', 401);
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(String(user._id), user.role);
    res.json({
      success: true,
      token,
      user: serializeUser(user),
    });
  })
);

router.get(
  '/me',
  protect,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    res.json({ success: true, user: serializeUser(req.user!) });
  })
);

router.put(
  '/me',
  protect,
  validate(updateProfileSchema),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const user = req.user!;
    if (req.body.name) user.name = req.body.name;
    if (req.body.phone !== undefined) user.phone = req.body.phone;
    if (req.body.businessDetails) {
      user.businessDetails = { ...user.businessDetails, ...req.body.businessDetails };
    }
    await user.save();
    res.json({ success: true, user: serializeUser(user) });
  })
);

router.post(
  '/wholesale-apply',
  protect,
  validate(
    z.object({
      companyName: z.string().min(2).max(160),
      gstNumber: z.string().max(60).optional(),
      taxId: z.string().max(60).optional(),
      businessType: z.string().min(2).max(80),
      address: z.string().min(4).max(300),
      city: z.string().min(2).max(100),
      state: z.string().min(2).max(100),
      postalCode: z.string().min(3).max(30),
      vehicleFocus: z.string().max(200).optional(),
      estimatedMonthlyVolume: z.string().max(120).optional(),
    })
  ),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const user = req.user!;
    if (user.wholesaleStatus === 'approved') {
      throw new AppError('Your wholesale account is already approved.', 400);
    }
    user.businessDetails = req.body;
    user.wholesaleStatus = 'pending';
    user.wholesaleRejectionReason = undefined;
    await user.save();

    await Notification.create({
      recipientRole: 'admin',
      type: 'wholesale_request',
      title: `Wholesale Application: ${req.body.companyName}`,
      message: `${user.name} (${user.email}) submitted business details for wholesale approval.`,
      link: '/admin?tab=customers',
    });

    res.json({ success: true, user: serializeUser(user) });
  })
);

export default router;
