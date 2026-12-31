import mongoose from 'mongoose';
import { SiteSettings } from '../models/SiteSettings.js';
import { Order } from '../models/Order.js';
import { Quotation } from '../models/Quotation.js';
import { Enquiry } from '../models/Enquiry.js';
import { Notification } from '../models/Notification.js';
import { Inventory } from '../models/Inventory.js';
import { Product } from '../models/Product.js';
import { IUser } from '../models/User.js';
import { generateReference, resolveUnitPrice } from '../services/pricingService.js';
import {
  searchProducts,
  getProductDetails,
  checkVehicleCompatibility,
  getRelatedProducts,
} from './pandu.productSearch.js';
import { checkInventory, checkProductPrice } from './pandu.inventory.js';
import { searchKnowledgeBase } from './pandu.retrieval.js';

export interface PanduToolContext {
  user?: IUser | null;
  sessionId: string;
}

function normalizePhoneTail(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  return digits.length >= 6 ? digits.slice(-6) : digits;
}

// ==========================================
// LIVE BUSINESS PROFILE (SiteSettings)
// ==========================================

export async function getShopInfo() {
  const s = await SiteSettings.findOne({ key: 'primary' }).lean();
  const fullAddressParts = [s?.address, s?.city, s?.state, s?.postalCode, s?.country].filter(Boolean);
  return {
    businessName: s?.businessName || 'Royal Manoj Agencies',
    ownerName: s?.ownerName || 'B. Manoj Kumar',
    tagline: s?.tagline || 'Mahindra Bolero, Eicher & Heavy Commercial Vehicle Spare Parts',
    phone: [s?.phone || '+91 9392887883', s?.secondaryPhone || '+91 9160597697']
      .filter(Boolean)
      .join(' / '),
    whatsappNumber: s?.whatsappNumber || '919392887883',
    whatsappCommunityUrl: s?.whatsappCommunityUrl || '',
    email: s?.email || 'manojagencies.9392@gmail.com',
    address: fullAddressParts.join(', ') || 'Not explicitly listed — use Google Maps pin below.',
    locationLabel: s?.locationLabel || 'Royal Manoj Agencies',
    coordinates:
      s?.latitude != null && s?.longitude != null
        ? `${s.latitude}, ${s.longitude}`
        : '14.6875583, 77.5839824',
    googleMapsUrl: s?.googleMapsUrl || 'https://maps.app.goo.gl/VkHfWBMWoMkRbAf89',
    workingHours: s?.workingHours || 'Not configured yet — please call or WhatsApp to confirm shop timings.',
  };
}

// ==========================================
// ORDER & QUOTATION TRACKING (Privacy Protected)
// ==========================================

export async function trackOrderOrQuotation(
  referenceNumber: string,
  contactVerifier: string,
  user?: IUser | null
) {
  const ref = (referenceNumber || '').trim().toUpperCase();
  if (!ref) {
    return { found: false, needsContact: false, message: 'Please provide your order or quotation reference number.' };
  }

  const order = await Order.findOne({ referenceNumber: ref }).lean();
  if (order) {
    const ownerMatch = Boolean(user && order.user && String(order.user) === String(user._id));
    const isAdmin = Boolean(user && user.role === 'admin');
    const cleanContact = (contactVerifier || '').trim().toLowerCase();
    const emailMatch = Boolean(cleanContact && order.customerInfo?.email?.toLowerCase() === cleanContact);
    const phoneTailInput = normalizePhoneTail(cleanContact);
    const phoneMatch = Boolean(
      phoneTailInput.length >= 6 && normalizePhoneTail(order.customerInfo?.phone || '') === phoneTailInput
    );

    if (!ownerMatch && !isAdmin && !emailMatch && !phoneMatch) {
      return {
        found: true,
        needsContact: true,
        referenceNumber: ref,
        message:
          'For your privacy, please confirm the email address or phone number used when placing this order so I can share its status.',
      };
    }

    return {
      found: true,
      type: 'order',
      referenceNumber: order.referenceNumber,
      status: order.orderStatus,
      paymentStatus: order.paymentStatus,
      itemCount: order.items?.length || 0,
      items: (order.items || []).map((i) => ({
        name: i.name,
        partNumber: i.partNumber,
        qty: i.qty,
      })),
      total: order.total,
      hasQuoteItems: order.hasQuoteItems,
      updatedAt: order.updatedAt?.toISOString(),
    };
  }

  const quote = await Quotation.findOne({ referenceNumber: ref }).lean();
  if (quote) {
    const ownerMatch = Boolean(user && quote.user && String(quote.user) === String(user._id));
    const isAdmin = Boolean(user && user.role === 'admin');
    const cleanContact = (contactVerifier || '').trim().toLowerCase();
    const emailMatch = Boolean(cleanContact && quote.email?.toLowerCase() === cleanContact);
    const phoneTailInput = normalizePhoneTail(cleanContact);
    const phoneMatch = Boolean(
      phoneTailInput.length >= 6 && normalizePhoneTail(quote.phone || '') === phoneTailInput
    );

    if (!ownerMatch && !isAdmin && !emailMatch && !phoneMatch) {
      return {
        found: true,
        needsContact: true,
        referenceNumber: ref,
        message:
          'For your privacy, please confirm the email address or phone number used for this quotation so I can share its status.',
      };
    }

    return {
      found: true,
      type: 'quotation',
      referenceNumber: quote.referenceNumber,
      status: quote.status,
      itemCount: quote.items?.length || 0,
      items: (quote.items || []).map((i) => ({
        name: i.name,
        partNumber: i.partNumber || '',
        qty: i.requestedQty,
        quotedUnitPrice: i.quotedUnitPrice,
      })),
      updatedAt: quote.updatedAt?.toISOString(),
    };
  }

  return {
    found: false,
    referenceNumber: ref,
    message: `No order or quotation was found matching reference **${ref}**. Please double-check the number or contact Royal Manoj Agencies directly.`,
  };
}

// ==========================================
// WHOLESALE QUOTATION CREATION (Confirmed Only)
// ==========================================

export async function createQuotationRequest(
  input: {
    customerName: string;
    phone: string;
    email: string;
    companyName?: string;
    vehicleDetails?: string;
    deliveryInfo?: string;
    items: { productId: string; qty: number }[];
    confirmed: boolean;
  },
  ctx: PanduToolContext
) {
  if (!input.confirmed) {
    return {
      created: false,
      reason: 'confirmation_required',
      message: 'Please ask the customer to explicitly confirm the products, quantities, and contact details before creating a quotation request.',
    };
  }

  const name = (input.customerName || '').trim();
  const phone = (input.phone || '').trim();
  const email = (input.email || '').trim().toLowerCase();

  if (!name || name.length < 2) {
    return { created: false, reason: 'missing_name', message: 'Customer name is required to create a quotation request.' };
  }
  if (!phone || phone.replace(/\D/g, '').length < 8) {
    return { created: false, reason: 'missing_phone', message: 'A valid phone/WhatsApp number is required.' };
  }
  const safeEmail = email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ? email
    : `${phone.replace(/\D/g, '')}@enquiry.pandu.local`;

  const resolvedItems = [];
  for (const row of input.items || []) {
    if (!mongoose.isValidObjectId(row.productId)) continue;
    const prod = await Product.findById(row.productId).select('name partNumber isActive').lean();
    if (!prod || !prod.isActive) continue;
    const qty = Math.max(1, Math.min(100000, Math.floor(Number(row.qty) || 1)));
    resolvedItems.push({
      product: prod._id,
      name: prod.name,
      partNumber: prod.partNumber,
      requestedQty: qty,
      quotedUnitPrice: null,
      lineTotal: null,
    });
  }

  if (resolvedItems.length === 0) {
    return { created: false, reason: 'no_valid_products', message: 'At least one valid catalog product is required.' };
  }

  const ref = generateReference('QT');
  const noteParts = [
    'Submitted via PANDU AI Assistant.',
    input.vehicleDetails ? `Vehicle: ${input.vehicleDetails}.` : '',
    input.deliveryInfo ? `Delivery info: ${input.deliveryInfo}.` : '',
    email ? '' : 'Customer did not provide email (WhatsApp/Phone follow-up requested).',
  ].filter(Boolean);

  const quotation = await Quotation.create({
    referenceNumber: ref,
    user: ctx.user?._id,
    customerName: name.slice(0, 120),
    companyName: (input.companyName || '').trim().slice(0, 160),
    email: safeEmail,
    phone: phone.slice(0, 40),
    items: resolvedItems,
    status: 'pending',
    customerNotes: noteParts.join(' '),
    statusHistory: [{ status: 'pending', note: 'Created via PANDU assistant after customer confirmation', at: new Date() }],
  });

  await Notification.create({
    recipientRole: 'admin',
    type: 'quotation',
    title: `New PANDU Quotation Request (${ref})`,
    message: `${name} requested ${resolvedItems.map((i) => `${i.requestedQty}× ${i.name}`).join(', ')}.`,
    link: '/admin',
  }).catch(() => {});

  return {
    created: true,
    referenceNumber: quotation.referenceNumber,
    status: quotation.status,
    itemCount: resolvedItems.length,
    items: resolvedItems.map((i) => ({ productName: i.name, partNumber: i.partNumber, qty: i.requestedQty })),
    timestamp: quotation.createdAt?.toISOString(),
  };
}

// ==========================================
// HUMAN SUPPORT ENQUIRY
// ==========================================

export async function createSupportEnquiry(
  input: {
    customerName: string;
    phone: string;
    email?: string;
    message: string;
    partNumber?: string;
  },
  ctx: PanduToolContext
) {
  const name = (input.customerName || ctx.user?.name || '').trim();
  const phone = (input.phone || ctx.user?.phone || '').trim();
  const email = (input.email || ctx.user?.email || '').trim().toLowerCase();

  if (!name || !phone || phone.replace(/\D/g, '').length < 8) {
    return {
      created: false,
      message: 'Please provide your name and phone number so our team can reach back to you.',
    };
  }

  const ref = generateReference('ENQ');
  const safeEmail = email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ? email
    : `${phone.replace(/\D/g, '')}@support.pandu.local`;

  const enquiry = await Enquiry.create({
    referenceNumber: ref,
    user: ctx.user?._id,
    enquiryType: 'general',
    customerType: ctx.user?.wholesaleStatus === 'approved' ? 'wholesale' : 'retail',
    customerName: name.slice(0, 120),
    email: safeEmail,
    phone: phone.slice(0, 40),
    partNumber: input.partNumber?.slice(0, 80),
    message: `[PANDU Handoff] ${(input.message || 'Customer requested human support.').slice(0, 2500)}`,
    status: 'new',
    source: 'website',
  });

  await Notification.create({
    recipientRole: 'admin',
    type: 'enquiry',
    title: `PANDU Human Support Request (${ref})`,
    message: `${name} (${phone}) requested callback via PANDU.`,
    link: '/admin',
  }).catch(() => {});

  return {
    created: true,
    referenceNumber: enquiry.referenceNumber,
    status: enquiry.status,
  };
}

// ==========================================
// PANDU 2.0: ATOMIC ORDER BOOKING (Confirmed Only + Idempotent)
// ==========================================

export async function createOrderFromPandu(
  input: {
    idempotencyKey: string;
    items: { productId: string; qty: number; expectedUnitPrice?: number | null }[];
    customerName: string;
    phone: string;
    email?: string;
    address: string;
    city: string;
    state: string;
    postalCode: string;
    deliveryPreference?: string;
    confirmed: boolean;
  },
  ctx: PanduToolContext
) {
  if (!input.confirmed) {
    return {
      created: false,
      reason: 'confirmation_required',
      message: 'Explicit customer confirmation is required before creating an order.',
    };
  }

  const idemKey = (input.idempotencyKey || '').trim();
  if (!idemKey || idemKey.length < 6) {
    return { created: false, reason: 'invalid_idempotency', message: 'Order session key missing.' };
  }

  // Idempotency check: prevent duplicate submissions!
  const existing = await Order.findOne({ idempotencyKey: idemKey }).lean();
  if (existing) {
    return {
      created: true,
      duplicatePrevented: true,
      referenceNumber: existing.referenceNumber,
      orderStatus: existing.orderStatus,
      paymentStatus: existing.paymentStatus,
      total: existing.total,
      hasQuoteItems: existing.hasQuoteItems,
      items: existing.items,
    };
  }

  if (!input.items.length) {
    return { created: false, reason: 'empty_items', message: 'No items in order.' };
  }

  const decremented: { productId: mongoose.Types.ObjectId; qty: number; prevQty: number; newQty: number }[] = [];
  const orderItems: {
    product: mongoose.Types.ObjectId;
    name: string;
    partNumber: string;
    qty: number;
    unitPrice: number | null;
    subtotal: number | null;
    isCustomQuote: boolean;
  }[] = [];

  let subtotal = 0;
  let hasQuoteItems = false;

  const rollbackDecrements = async () => {
    for (const d of decremented) {
      const p = await Product.findByIdAndUpdate(
        d.productId,
        { $inc: { stockQty: d.qty } },
        { new: true }
      );
      if (p && typeof p.stockQty === 'number') {
        p.stockStatus =
          p.stockQty <= 0 ? 'out_of_stock' : p.stockQty <= p.lowStockThreshold ? 'low_stock' : 'in_stock';
        await p.save();
      }
    }
  };

  for (const reqItem of input.items) {
    if (!mongoose.isValidObjectId(reqItem.productId)) {
      await rollbackDecrements();
      return { created: false, reason: 'invalid_product', message: 'Invalid product ID.' };
    }
    const qty = Math.floor(Number(reqItem.qty) || 0);
    if (qty < 1) {
      await rollbackDecrements();
      return { created: false, reason: 'invalid_qty', message: 'Quantity must be at least 1.' };
    }

    const prod = await Product.findOne({ _id: reqItem.productId, isActive: true });
    if (!prod) {
      await rollbackDecrements();
      return { created: false, reason: 'product_not_found', message: 'Product is no longer active in our catalog.' };
    }

    if (qty < (prod.minOrderQty || 1)) {
      await rollbackDecrements();
      return {
        created: false,
        reason: 'moq_not_met',
        message: `Minimum order quantity for **${prod.name}** is **${prod.minOrderQty} unit(s)**. Please adjust your quantity.`,
      };
    }

    // Re-verify live pricing
    const resolved = resolveUnitPrice(prod, qty, ctx.user);
    const priced = {
      unitPrice: resolved.unitPrice,
      subtotal: resolved.unitPrice !== null ? resolved.unitPrice * qty : null,
      isCustomQuote: resolved.isCustomQuote,
    };
    if (
      reqItem.expectedUnitPrice !== undefined &&
      reqItem.expectedUnitPrice !== null &&
      priced.unitPrice !== null &&
      priced.unitPrice !== reqItem.expectedUnitPrice
    ) {
      await rollbackDecrements();
      return {
        created: false,
        reason: 'price_changed',
        newUnitPrice: priced.unitPrice,
        message: `The unit price for **${prod.name}** changed to **₹${priced.unitPrice.toLocaleString('en-IN')}**. Please review and confirm the updated order.`,
      };
    }

    if (prod.stockStatus === 'out_of_stock' || prod.stockQty === 0) {
      await rollbackDecrements();
      return {
        created: false,
        reason: 'out_of_stock',
        availableQty: 0,
        message: `Sorry, **${prod.name}** (\`${prod.partNumber}\`) is currently **out of stock (0 units)**. I can check alternatives or raise a restock enquiry for our team.`,
      };
    }

    // Atomic conditional stock decrement when live stock qty is tracked
    if (typeof prod.stockQty === 'number') {
      const updatedProd = await Product.findOneAndUpdate(
        { _id: prod._id, stockQty: { $gte: qty } },
        { $inc: { stockQty: -qty } },
        { new: true }
      );
      if (!updatedProd) {
        await rollbackDecrements();
        const latest = await Product.findById(prod._id).select('stockQty').lean();
        const avail = typeof latest?.stockQty === 'number' ? latest.stockQty : 0;
        return {
          created: false,
          reason: 'stock_changed',
          availableQty: avail,
          message: `Inventory just updated for **${prod.name}** — only **${avail} unit(s)** are currently available (you requested ${qty}). Please confirm a new quantity or cancel.`,
        };
      }
      const prevQty = (updatedProd.stockQty ?? 0) + qty;
      const newQty = updatedProd.stockQty ?? 0;
      updatedProd.stockStatus =
        newQty <= 0 ? 'out_of_stock' : newQty <= updatedProd.lowStockThreshold ? 'low_stock' : 'in_stock';
      await updatedProd.save();
      decremented.push({
        productId: prod._id as mongoose.Types.ObjectId,
        qty,
        prevQty,
        newQty,
      });
    }

    if (priced.isCustomQuote || priced.subtotal === null) {
      hasQuoteItems = true;
    } else {
      subtotal += priced.subtotal;
    }

    orderItems.push({
      product: prod._id as mongoose.Types.ObjectId,
      name: prod.name,
      partNumber: prod.partNumber,
      qty,
      unitPrice: priced.unitPrice,
      subtotal: priced.subtotal,
      isCustomQuote: priced.isCustomQuote,
    });
  }

  const referenceNumber = generateReference('ORD');
  const safeEmail = (input.email || ctx.user?.email || 'pandu-order@royalmanoj.local').trim().toLowerCase();

  let order;
  try {
    order = await Order.create({
      referenceNumber,
      user: ctx.user?._id || undefined,
      orderType:
        ctx.user?.wholesaleStatus === 'approved' || orderItems.some((i) => i.qty >= 6)
          ? 'wholesale'
          : 'retail',
      customerInfo: {
        name: input.customerName.trim(),
        email: safeEmail,
        phone: input.phone.trim(),
        companyName: ctx.user?.businessDetails?.companyName || undefined,
        address: input.address.trim(),
        city: input.city.trim(),
        state: input.state.trim(),
        postalCode: input.postalCode.trim(),
      },
      items: orderItems,
      currency: 'INR',
      subtotal: hasQuoteItems ? null : subtotal,
      tax: 0,
      total: hasQuoteItems ? null : subtotal,
      hasQuoteItems,
      paymentStatus: 'unpaid',
      paymentMethod: input.deliveryPreference === 'pickup' ? 'pay_at_shop' : 'invoice_on_confirmation',
      orderStatus: 'pending',
      source: 'pandu_ai',
      idempotencyKey: idemKey,
      notes: `Booked via PANDU AI 2.0 (session: ${ctx.sessionId.slice(0, 24)})${input.deliveryPreference ? ` · Delivery: ${input.deliveryPreference}` : ''}`,
      statusHistory: [
        {
          status: 'pending',
          note: 'Order booked via PANDU AI 2.0 after explicit customer confirmation.',
          at: new Date(),
        },
      ],
    });
  } catch (err) {
    await rollbackDecrements();
    if ((err as { code?: number }).code === 11000) {
      const dup = await Order.findOne({ idempotencyKey: idemKey }).lean();
      if (dup) {
        return {
          created: true,
          duplicatePrevented: true,
          referenceNumber: dup.referenceNumber,
          orderStatus: dup.orderStatus,
          paymentStatus: dup.paymentStatus,
          total: dup.total,
          hasQuoteItems: dup.hasQuoteItems,
          items: dup.items,
        };
      }
    }
    throw err;
  }

  for (const d of decremented) {
    await Inventory.create({
      product: d.productId,
      changeType: 'sale',
      delta: -d.qty,
      previousQty: d.prevQty,
      newQty: d.newQty,
      reason: `PANDU AI 2.0 order ${referenceNumber}`,
      performedBy: ctx.user?._id || undefined,
      referenceId: referenceNumber,
    }).catch(() => {});
  }

  await Notification.create({
    recipientRole: 'admin',
    type: 'order',
    title: `New PANDU Order (${referenceNumber})`,
    message: `${input.customerName} booked ${orderItems.map((i) => `${i.qty}× ${i.partNumber}`).join(', ')} via PANDU AI 2.0.`,
    link: '/admin',
  }).catch(() => {});

  return {
    created: true,
    duplicatePrevented: false,
    referenceNumber: order.referenceNumber,
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    subtotal: order.subtotal,
    tax: order.tax,
    total: order.total,
    hasQuoteItems: order.hasQuoteItems,
    items: order.items,
  };
}

// ==========================================
// PANDU 2.0: CRM — RETURNING CUSTOMER ORDER HISTORY (Privacy Scoped)
// ==========================================

export async function getCustomerOrderHistory(user?: IUser | null) {
  if (!user?._id) {
    return {
      authenticated: false,
      orders: [],
      message: 'Please sign in to view your previous order history, or share your order reference number (ORD-...).',
    };
  }
  const orders = await Order.find({ user: user._id })
    .sort({ createdAt: -1 })
    .limit(5)
    .select('referenceNumber orderStatus paymentStatus total hasQuoteItems items createdAt')
    .lean();
  return {
    authenticated: true,
    customerName: user.name,
    orders: orders.map((o) => ({
      referenceNumber: o.referenceNumber,
      orderStatus: o.orderStatus,
      paymentStatus: o.paymentStatus,
      total: o.total,
      hasQuoteItems: o.hasQuoteItems,
      items: o.items.map((i) => ({
        productId: String(i.product),
        name: i.name,
        partNumber: i.partNumber,
        qty: i.qty,
      })),
      createdAt: o.createdAt?.toISOString(),
    })),
  };
}

// ==========================================
// OPENAI FUNCTION TOOL SCHEMAS (ALLOWLIST ONLY)
// ==========================================

export const PANDU_OPENAI_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'searchProducts',
      description: 'Search the live spare-parts product catalog by part name, part number, OEM number, vehicle model, or category.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Part name, keyword, or exact part/OEM number.' },
          vehicleModel: { type: 'string', description: 'Optional vehicle filter: bolero, eicher, heavy-lorry, or model name.' },
          category: { type: 'string', description: 'Optional category name or slug.' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getProductDetails',
      description: 'Retrieve full product specs, compatibility, pricing, and live inventory for a specific productId.',
      parameters: {
        type: 'object',
        properties: { productId: { type: 'string' } },
        required: ['productId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'checkInventory',
      description: 'Check real-time stock status and quantity for a productId from MongoDB.',
      parameters: {
        type: 'object',
        properties: { productId: { type: 'string' } },
        required: ['productId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'checkProductPrice',
      description: 'Check live configured retail/wholesale/tier price for a productId and quantity.',
      parameters: {
        type: 'object',
        properties: {
          productId: { type: 'string' },
          qty: { type: 'number', description: 'Requested quantity (default 1).' },
        },
        required: ['productId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'checkVehicleCompatibility',
      description: 'Verify compatibility between a productId and a vehicle model/variant using the VehicleCompatibility collection.',
      parameters: {
        type: 'object',
        properties: {
          productId: { type: 'string' },
          vehicleModel: { type: 'string' },
          variant: { type: 'string' },
        },
        required: ['productId', 'vehicleModel'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getRelatedProducts',
      description: 'Get verified related/compatible products from the catalog.',
      parameters: {
        type: 'object',
        properties: { productId: { type: 'string' } },
        required: ['productId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'searchKnowledgeBase',
      description: 'Retrieve shop policies, FAQs, technical guides, and uploaded business knowledge documents.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string' },
          category: { type: 'string' },
          vehicleModel: { type: 'string' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getShopInfo',
      description: 'Fetch live administrator-configured business contact details, owner, phone, WhatsApp, email, and map link.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'trackOrderOrQuotation',
      description: 'Look up status of an order or quotation reference number. Requires matching email/phone unless logged in as the owner.',
      parameters: {
        type: 'object',
        properties: {
          referenceNumber: { type: 'string' },
          contactVerifier: { type: 'string', description: 'Customer email or phone number used on the order/quote.' },
        },
        required: ['referenceNumber'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'createQuotationRequest',
      description: 'Submit a wholesale quotation request ONLY after the customer explicitly confirms products, quantities, name, and phone.',
      parameters: {
        type: 'object',
        properties: {
          customerName: { type: 'string' },
          phone: { type: 'string' },
          email: { type: 'string' },
          companyName: { type: 'string' },
          vehicleDetails: { type: 'string' },
          deliveryInfo: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                productId: { type: 'string' },
                qty: { type: 'number' },
              },
              required: ['productId', 'qty'],
            },
          },
          confirmed: { type: 'boolean' },
        },
        required: ['customerName', 'phone', 'items', 'confirmed'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'createSupportEnquiry',
      description: 'Create a human support callback enquiry when the customer asks for staff assistance.',
      parameters: {
        type: 'object',
        properties: {
          customerName: { type: 'string' },
          phone: { type: 'string' },
          email: { type: 'string' },
          message: { type: 'string' },
          partNumber: { type: 'string' },
        },
        required: ['customerName', 'phone', 'message'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getAlternativeProducts',
      description: 'Retrieve verified compatible alternative or related products for a given productId.',
      parameters: {
        type: 'object',
        properties: { productId: { type: 'string' } },
        required: ['productId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getCustomerOrderHistory',
      description: 'Fetch the authenticated customer own previous orders (strictly privacy-scoped).',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'createOrderFromPandu',
      description:
        'Book an order with atomic inventory check and idempotency ONLY after showing the full Order Summary and receiving explicit customer confirmation.',
      parameters: {
        type: 'object',
        properties: {
          idempotencyKey: { type: 'string' },
          customerName: { type: 'string' },
          phone: { type: 'string' },
          email: { type: 'string' },
          address: { type: 'string' },
          city: { type: 'string' },
          state: { type: 'string' },
          postalCode: { type: 'string' },
          deliveryPreference: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                productId: { type: 'string' },
                qty: { type: 'number' },
                expectedUnitPrice: { type: 'number' },
              },
              required: ['productId', 'qty'],
            },
          },
          confirmed: { type: 'boolean' },
        },
        required: ['idempotencyKey', 'customerName', 'phone', 'address', 'city', 'state', 'postalCode', 'items', 'confirmed'],
      },
    },
  },
] as const;

export async function executePanduTool(
  toolName: string,
  args: Record<string, unknown>,
  ctx: PanduToolContext
): Promise<unknown> {
  switch (toolName) {
    case 'searchProducts':
      return searchProducts(String(args.query || ''), {
        vehicleModel: args.vehicleModel ? String(args.vehicleModel) : undefined,
        category: args.category ? String(args.category) : undefined,
        sessionId: ctx.sessionId,
        user: ctx.user,
      });
    case 'getProductDetails':
      return getProductDetails(String(args.productId || ''), ctx.user);
    case 'checkInventory':
      return checkInventory(String(args.productId || ''));
    case 'checkProductPrice':
      return checkProductPrice(String(args.productId || ''), Number(args.qty || 1), ctx.user);
    case 'checkVehicleCompatibility':
      return checkVehicleCompatibility(
        String(args.productId || ''),
        String(args.vehicleModel || ''),
        args.variant ? String(args.variant) : undefined
      );
    case 'getRelatedProducts':
    case 'getAlternativeProducts':
      return getRelatedProducts(String(args.productId || ''));
    case 'getCustomerOrderHistory':
      return getCustomerOrderHistory(ctx.user);
    case 'createOrderFromPandu':
      return createOrderFromPandu(
        {
          idempotencyKey: String(args.idempotencyKey || `${ctx.sessionId}-${Date.now()}`),
          items: Array.isArray(args.items)
            ? args.items.map((i: Record<string, unknown>) => ({
                productId: String(i.productId || ''),
                qty: Number(i.qty || 1),
                expectedUnitPrice:
                  typeof i.expectedUnitPrice === 'number' ? i.expectedUnitPrice : undefined,
              }))
            : [],
          customerName: String(args.customerName || ''),
          phone: String(args.phone || ''),
          email: args.email ? String(args.email) : undefined,
          address: String(args.address || ''),
          city: String(args.city || ''),
          state: String(args.state || ''),
          postalCode: String(args.postalCode || ''),
          deliveryPreference: args.deliveryPreference ? String(args.deliveryPreference) : undefined,
          confirmed: Boolean(args.confirmed),
        },
        ctx
      );
    case 'searchKnowledgeBase':
      return searchKnowledgeBase(String(args.query || ''), {
        category: args.category ? String(args.category) : undefined,
        vehicleModel: args.vehicleModel ? String(args.vehicleModel) : undefined,
      });
    case 'getShopInfo':
      return getShopInfo();
    case 'trackOrderOrQuotation':
      return trackOrderOrQuotation(
        String(args.referenceNumber || ''),
        String(args.contactVerifier || ''),
        ctx.user
      );
    case 'createQuotationRequest':
      return createQuotationRequest(
        {
          customerName: String(args.customerName || ''),
          phone: String(args.phone || ''),
          email: String(args.email || ''),
          companyName: args.companyName ? String(args.companyName) : undefined,
          vehicleDetails: args.vehicleDetails ? String(args.vehicleDetails) : undefined,
          deliveryInfo: args.deliveryInfo ? String(args.deliveryInfo) : undefined,
          items: Array.isArray(args.items)
            ? args.items.map((i: Record<string, unknown>) => ({
                productId: String(i.productId || ''),
                qty: Number(i.qty || 1),
              }))
            : [],
          confirmed: Boolean(args.confirmed),
        },
        ctx
      );
    case 'createSupportEnquiry':
      return createSupportEnquiry(
        {
          customerName: String(args.customerName || ''),
          phone: String(args.phone || ''),
          email: args.email ? String(args.email) : undefined,
          message: String(args.message || ''),
          partNumber: args.partNumber ? String(args.partNumber) : undefined,
        },
        ctx
      );
    default:
      throw new Error(`Unauthorized tool call rejected: ${toolName}`);
  }
}
