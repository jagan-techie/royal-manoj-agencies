import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IVehicleCompatibility extends Document {
  product: Types.ObjectId;
  vehicleModel: Types.ObjectId;
  variants: string[];
  yearFrom?: number;
  yearTo?: number;
  engineSpec?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const vehicleCompatibilitySchema = new Schema<IVehicleCompatibility>(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    vehicleModel: { type: Schema.Types.ObjectId, ref: 'VehicleModel', required: true, index: true },
    variants: [{ type: String, trim: true }],
    yearFrom: { type: Number },
    yearTo: { type: Number },
    engineSpec: { type: String, trim: true },
    notes: { type: String, trim: true, maxlength: 400 },
  },
  { timestamps: true }
);

vehicleCompatibilitySchema.index({ product: 1, vehicleModel: 1 }, { unique: true });

export const VehicleCompatibility = mongoose.model<IVehicleCompatibility>(
  'VehicleCompatibility',
  vehicleCompatibilitySchema
);
