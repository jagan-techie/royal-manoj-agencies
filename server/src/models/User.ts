import mongoose, { Schema, Document } from 'mongoose';
import bcrypt from 'bcryptjs';

export type UserRole = 'customer' | 'wholesale' | 'admin';
export type WholesaleStatus = 'none' | 'pending' | 'approved' | 'rejected';

export interface IBusinessDetails {
  companyName?: string;
  gstNumber?: string;
  taxId?: string;
  businessType?: string;
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  vehicleFocus?: string;
  estimatedMonthlyVolume?: string;
}

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  phone?: string;
  role: UserRole;
  wholesaleStatus: WholesaleStatus;
  businessDetails?: IBusinessDetails;
  wholesaleRejectionReason?: string;
  isActive: boolean;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidate: string): Promise<boolean>;
}

const businessDetailsSchema = new Schema<IBusinessDetails>(
  {
    companyName: { type: String, trim: true },
    gstNumber: { type: String, trim: true },
    taxId: { type: String, trim: true },
    businessType: { type: String, trim: true },
    address: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    postalCode: { type: String, trim: true },
    vehicleFocus: { type: String, trim: true },
    estimatedMonthlyVolume: { type: String, trim: true },
  },
  { _id: false }
);

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    password: { type: String, required: true, minlength: 8, select: false },
    phone: { type: String, trim: true },
    role: { type: String, enum: ['customer', 'wholesale', 'admin'], default: 'customer', index: true },
    wholesaleStatus: {
      type: String,
      enum: ['none', 'pending', 'approved', 'rejected'],
      default: 'none',
      index: true,
    },
    businessDetails: { type: businessDetailsSchema, default: {} },
    wholesaleRejectionReason: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = async function (candidate: string): Promise<boolean> {
  return bcrypt.compare(candidate, this.password);
};

export const User = mongoose.model<IUser>('User', userSchema);
