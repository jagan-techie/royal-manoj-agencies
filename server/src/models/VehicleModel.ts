import mongoose, { Schema, Document } from 'mongoose';

export type VehicleCategoryKey = 'bolero' | 'eicher' | 'heavy-lorry' | 'commercial';

export interface IVehicleModel extends Document {
  name: string;
  slug: string;
  brand: string;
  category: VehicleCategoryKey;
  variants: string[];
  description?: string;
  heroKey?: 'bolero' | 'eicher' | 'lorry';
  showcaseOrder: number;
  image?: string;
  isFeatured: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const vehicleModelSchema = new Schema<IVehicleModel>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    brand: { type: String, required: true, trim: true, index: true },
    category: {
      type: String,
      enum: ['bolero', 'eicher', 'heavy-lorry', 'commercial'],
      required: true,
      index: true,
    },
    variants: [{ type: String, trim: true }],
    description: { type: String, trim: true, maxlength: 600 },
    heroKey: { type: String, enum: ['bolero', 'eicher', 'lorry'] },
    showcaseOrder: { type: Number, default: 0 },
    image: { type: String, trim: true },
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const VehicleModel = mongoose.model<IVehicleModel>('VehicleModel', vehicleModelSchema);
