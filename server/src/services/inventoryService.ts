import { Types } from 'mongoose';
import { Product, deriveStockStatus } from '../models/Product.js';
import { Inventory, InventoryChangeType } from '../models/Inventory.js';
import { Notification } from '../models/Notification.js';

export async function adjustProductStock(params: {
  productId: string | Types.ObjectId;
  delta: number;
  changeType: InventoryChangeType;
  reason?: string;
  performedBy?: Types.ObjectId;
  referenceId?: string;
}) {
  const product = await Product.findById(params.productId);
  if (!product) return null;

  const previousQty = product.stockQty;
  const newQty = Math.max(0, previousQty + params.delta);
  const actualDelta = newQty - previousQty;

  product.stockQty = newQty;
  product.stockStatus = deriveStockStatus(newQty, product.lowStockThreshold);
  await product.save();

  await Inventory.create({
    product: product._id,
    changeType: params.changeType,
    delta: actualDelta,
    previousQty,
    newQty,
    reason: params.reason,
    performedBy: params.performedBy,
    referenceId: params.referenceId,
  });

  if (product.stockStatus === 'low_stock' || product.stockStatus === 'out_of_stock') {
    await Notification.create({
      recipientRole: 'admin',
      type: 'low_stock',
      title:
        product.stockStatus === 'out_of_stock'
          ? `Out of Stock: ${product.name}`
          : `Low Stock Alert: ${product.name}`,
      message: `${product.partNumber} has ${newQty} unit(s) remaining (threshold: ${product.lowStockThreshold}).`,
      link: '/admin?tab=inventory',
    });
  }

  return product;
}

export function escapeCsvCell(value: unknown): string {
  const raw = value == null ? '' : String(value);
  // Neutralize spreadsheet formula injection (CSV/Excel CWE-1236)
  const str = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return lines.join('\r\n');
}
