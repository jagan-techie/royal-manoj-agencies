import mongoose, { Schema, Document, Types } from 'mongoose';

export type InventoryChangeType = 'initial' | 'restock' | 'sale' | 'adjustment' | 'return';

export interface IInventory extends Document {
  product: Types.ObjectId;
  changeType: InventoryChangeType;
  delta: number;
  previousQty: number;
  newQty: number;
  reason?: string;
  performedBy?: Types.ObjectId;
  referenceId?: string;
  createdAt: Date;
}

const inventorySchema = new Schema<IInventory>(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    changeType: {
      type: String,
      enum: ['initial', 'restock', 'sale', 'adjustment', 'return'],
      required: true,
    },
    delta: { type: Number, required: true },
    previousQty: { type: Number, required: true, min: 0 },
    newQty: { type: Number, required: true, min: 0 },
    reason: { type: String, trim: true, maxlength: 400 },
    performedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    referenceId: { type: String, trim: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const Inventory = mongoose.model<IInventory>('Inventory', inventorySchema);
