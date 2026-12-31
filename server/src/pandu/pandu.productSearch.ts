import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { VehicleModel } from '../models/VehicleModel.js';
import { VehicleCompatibility } from '../models/VehicleCompatibility.js';
import { IUser } from '../models/User.js';
import { PanduSearchLog, IPanduProductCard } from '../models/Pandu.js';
import {
  extractPartNumberCandidates,
  normalizeAutomotiveQuery,
} from './pandu.prompts.js';
import { checkInventory, checkProductPrice, formatINR } from './pandu.inventory.js';

export interface SearchProductsResult {
  query: string;
  normalizedQuery: string;
  vehicleFilterApplied: string;
  categoryFilterApplied: string;
  count: number;
  matches: {
    productId: string;
    slug: string;
    name: string;
    partNumber: string;
    oemReference: string;
    brand: string;
    categoryName: string;
    shortDescription: string;
    imageUrl: string;
    priceText: string;
    stockStatus: string;
    stockLabel: string;
    stockQty: number | null;
    minOrderQty: number;
    compatibleVehicles: string[];
    matchScore: number;
    matchReason: string;
  }[];
  cards: IPanduProductCard[];
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function searchProducts(
  rawQuery: string,
  options: {
    vehicleModel?: string;
    category?: string;
    sessionId?: string;
    user?: IUser | null;
    limit?: number;
    logSearch?: boolean;
    skipAutoVehicleFilter?: boolean;
  } = {}
): Promise<SearchProductsResult> {
  const limit = Math.min(8, Math.max(1, options.limit || 5));
  const { cleaned, tokens, vehicleHint } = normalizeAutomotiveQuery(rawQuery || '');
  const partCandidates = extractPartNumberCandidates(rawQuery || '');

  // Resolve vehicle filter
  let vehicleFilterIds: mongoose.Types.ObjectId[] = [];
  let vehicleFilterLabel = '';
  const vehicleQueryText = (options.vehicleModel || '').trim();
  const effectiveVehicleKey = vehicleQueryText
    ? normalizeAutomotiveQuery(vehicleQueryText).vehicleHint || vehicleQueryText.toLowerCase()
    : options.skipAutoVehicleFilter
      ? ''
      : vehicleHint || '';

  if (effectiveVehicleKey) {
    const vDocs = await VehicleModel.find({
      isActive: true,
      $or: [
        { category: effectiveVehicleKey },
        { heroKey: effectiveVehicleKey },
        { slug: new RegExp(escapeRegex(effectiveVehicleKey), 'i') },
        { name: new RegExp(escapeRegex(vehicleQueryText || effectiveVehicleKey), 'i') },
        { brand: new RegExp(escapeRegex(effectiveVehicleKey), 'i') },
        { variants: new RegExp(escapeRegex(vehicleQueryText || effectiveVehicleKey), 'i') },
      ],
    }).select('_id name category');
    if (vDocs.length > 0) {
      vehicleFilterIds = vDocs.map((d) => d._id as mongoose.Types.ObjectId);
      vehicleFilterLabel = vDocs.map((d) => d.name).join(', ');
    }
  }

  // Resolve category filter
  let categoryFilterId: mongoose.Types.ObjectId | null = null;
  let categoryFilterLabel = '';
  if (options.category) {
    const catDoc = await Category.findOne({
      isActive: true,
      $or: [
        { slug: new RegExp(escapeRegex(options.category.trim()), 'i') },
        { name: new RegExp(escapeRegex(options.category.trim()), 'i') },
      ],
    }).select('_id name');
    if (catDoc) {
      categoryFilterId = catDoc._id as mongoose.Types.ObjectId;
      categoryFilterLabel = catDoc.name;
    }
  }

  // Fetch all active products (catalogs are usually tens to a few thousand; safe indexed prefilter if huge)
  let productFilter: Record<string, unknown> = { isActive: true };
  if (categoryFilterId) productFilter.category = categoryFilterId;

  if (vehicleFilterIds.length > 0) {
    const compatRows = await VehicleCompatibility.find({
      vehicleModel: { $in: vehicleFilterIds },
    }).select('product');
    const compatProductIds = compatRows.map((r) => r.product);
    if (compatProductIds.length > 0) {
      productFilter._id = { $in: compatProductIds };
    } else {
      // Vehicle matched in DB, but zero compatible parts mapped
      if (options.logSearch !== false) {
        await PanduSearchLog.create({
          query: rawQuery.slice(0, 300),
          normalizedQuery: cleaned.slice(0, 300) || rawQuery.toLowerCase().slice(0, 300),
          vehicleModel: vehicleFilterLabel,
          category: categoryFilterLabel,
          matchedCount: 0,
          sessionId: options.sessionId || '',
        }).catch(() => {});
      }
      return {
        query: rawQuery,
        normalizedQuery: cleaned,
        vehicleFilterApplied: vehicleFilterLabel,
        categoryFilterApplied: categoryFilterLabel,
        count: 0,
        matches: [],
        cards: [],
      };
    }
  }

  const candidates = await Product.find(productFilter)
    .populate('category', 'name slug')
    .limit(1000)
    .lean();

  // Pull compat vehicle names for returned candidates
  const candidateIds = candidates.map((c) => c._id);
  const compatDocs = await VehicleCompatibility.find({ product: { $in: candidateIds } })
    .populate('vehicleModel', 'name category variants')
    .lean();
  const compatMap = new Map<string, string[]>();
  for (const row of compatDocs) {
    const key = String(row.product);
    const vm = row.vehicleModel as unknown as { name?: string } | null;
    if (vm?.name) {
      const list = compatMap.get(key) || [];
      if (!list.includes(vm.name)) list.push(vm.name);
      compatMap.set(key, list);
    }
  }

  const genericVehicleWords = new Set(['bolero', 'mahindra', 'pickup', 'eicher', 'lorry', 'truck', 'heavy', 'commercial', 'vehicle', 'pro', 'goods', 'maxitruck', 'camper']);
  const partTokens = tokens.filter((t) => !genericVehicleWords.has(t));

  const scored: {
    doc: (typeof candidates)[number];
    score: number;
    reason: string;
  }[] = [];

  for (const doc of candidates) {
    const partNo = (doc.partNumber || '').toUpperCase();
    const oemNo = (doc.oemReference || '').toUpperCase();
    const catObj = doc.category as unknown as { name?: string; slug?: string } | null;
    const haystack = [
      doc.name,
      doc.partNumber,
      doc.oemReference || '',
      doc.brand,
      catObj?.name || '',
      catObj?.slug || '',
      doc.shortDescription || '',
      doc.description || '',
      doc.hotspotKey || '',
    ]
      .join(' ')
      .toLowerCase();

    let score = 0;
    const reasons: string[] = [];

    // Exact part number / OEM match gets top priority
    for (const cand of partCandidates) {
      if (partNo === cand || oemNo === cand) {
        score += 100;
        reasons.push(`Exact part/OEM match (${cand})`);
      } else if (partNo.includes(cand) || oemNo.includes(cand)) {
        score += 65;
        reasons.push(`Partial part/OEM match (${cand})`);
      }
    }

    // Raw substring match on partNumber/OEM even without hyphen
    const rawUpper = rawQuery.replace(/[^a-z0-9-]/gi, '').toUpperCase();
    if (rawUpper.length >= 4 && (partNo === rawUpper || oemNo === rawUpper)) {
      score += 100;
      reasons.push(`Exact part number match (${rawUpper})`);
    }

    // If user entered a part-number-like token, don't return unrelated parts
    const matchedPartTokens: string[] = [];
    for (const tok of partTokens) {
      if (doc.name.toLowerCase().includes(tok)) {
        score += 22;
        matchedPartTokens.push(tok);
      } else if ((catObj?.name || '').toLowerCase().includes(tok)) {
        score += 16;
        matchedPartTokens.push(tok);
      } else if (doc.brand.toLowerCase().includes(tok) || (doc.hotspotKey || '').toLowerCase().includes(tok)) {
        score += 12;
        matchedPartTokens.push(tok);
      } else if (haystack.includes(tok)) {
        score += 8;
        matchedPartTokens.push(tok);
      }
    }

    if (matchedPartTokens.length > 0) {
      reasons.push(`Matched keywords: ${Array.from(new Set(matchedPartTokens)).join(', ')}`);
    }

    // If user only asked for a vehicle/category ("Bolero spare parts"), score all compatible items
    if (partTokens.length === 0 && partCandidates.length === 0 && (vehicleFilterIds.length > 0 || categoryFilterId)) {
      score += (doc.isFeatured ? 15 : 10) + (doc.isBestSeller ? 5 : 0);
      reasons.push(vehicleFilterLabel ? `Compatible with ${vehicleFilterLabel}` : `In category ${categoryFilterLabel}`);
    }

    // Small relevance boost if vehicle matches and part matched too
    if (score > 0 && vehicleFilterIds.length > 0 && partTokens.length > 0) {
      score += 10;
    }

    // Require at least one meaningful match
    if (score >= 8) {
      scored.push({ doc, score, reason: reasons.join(' · ') });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, limit);

  const matches: SearchProductsResult['matches'] = [];
  const cards: IPanduProductCard[] = [];

  const enrichedTop = await Promise.all(
    top.map(async (item) => {
      const pid = String(item.doc._id);
      const [inv, price] = await Promise.all([
        checkInventory(pid),
        checkProductPrice(pid, 1, options.user),
      ]);
      return { item, pid, inv, price };
    })
  );

  for (const { item, pid, inv, price } of enrichedTop) {
    const catObj = item.doc.category as unknown as { name?: string } | null;
    const priceText =
      price.unitPrice !== null
        ? `${formatINR(price.unitPrice, price.currency)}`
        : 'Price on Request';
    const imageUrl = item.doc.images?.[0]?.url || '';

    matches.push({
      productId: pid,
      slug: item.doc.slug,
      name: item.doc.name,
      partNumber: item.doc.partNumber,
      oemReference: item.doc.oemReference || '',
      brand: item.doc.brand,
      categoryName: catObj?.name || '',
      shortDescription: item.doc.shortDescription || '',
      imageUrl,
      priceText,
      stockStatus: inv.stockStatus,
      stockLabel: inv.stockLabel,
      stockQty: inv.stockQty,
      minOrderQty: item.doc.minOrderQty || 1,
      compatibleVehicles: compatMap.get(pid) || [],
      matchScore: item.score,
      matchReason: item.reason,
    });

    cards.push({
      productId: pid,
      slug: item.doc.slug,
      name: item.doc.name,
      partNumber: item.doc.partNumber,
      oemReference: item.doc.oemReference || '',
      brand: item.doc.brand,
      priceText,
      stockStatus: inv.stockStatus,
      stockLabel: inv.stockLabel,
      stockQty: inv.stockQty,
      imageUrl,
      minOrderQty: item.doc.minOrderQty || 1,
    });
  }

  if (options.logSearch !== false && rawQuery.trim()) {
    await PanduSearchLog.create({
      query: rawQuery.slice(0, 300),
      normalizedQuery: cleaned.slice(0, 300) || rawQuery.toLowerCase().slice(0, 300),
      vehicleModel: vehicleFilterLabel,
      category: categoryFilterLabel,
      matchedCount: matches.length,
      productId: matches[0]?.productId ? new mongoose.Types.ObjectId(matches[0].productId) : null,
      productName: matches[0]?.name || '',
      partNumber: matches[0]?.partNumber || '',
      sessionId: options.sessionId || '',
    }).catch(() => {});
  }

  return {
    query: rawQuery,
    normalizedQuery: cleaned,
    vehicleFilterApplied: vehicleFilterLabel,
    categoryFilterApplied: categoryFilterLabel,
    count: matches.length,
    matches,
    cards,
  };
}

export async function getProductDetails(productId: string, user?: IUser | null) {
  if (!mongoose.isValidObjectId(productId)) {
    return { found: false, message: 'Invalid product ID.' };
  }

  const product = await Product.findById(productId)
    .populate('category', 'name slug')
    .lean();
  if (!product || !product.isActive) {
    return { found: false, message: 'Product not found in active catalog.' };
  }

  const [inventory, pricing, compatRows] = await Promise.all([
    checkInventory(productId),
    checkProductPrice(productId, 1, user),
    VehicleCompatibility.find({ product: product._id })
      .populate('vehicleModel', 'name brand category variants slug')
      .lean(),
  ]);

  const catObj = product.category as unknown as { name?: string; slug?: string } | null;

  return {
    found: true,
    productId: String(product._id),
    slug: product.slug,
    name: product.name,
    partNumber: product.partNumber,
    oemReference: product.oemReference || '',
    brand: product.brand,
    category: catObj?.name || '',
    shortDescription: product.shortDescription || '',
    description: product.description || '',
    specifications: product.specifications || [],
    minOrderQty: product.minOrderQty || 1,
    imageUrl: product.images?.[0]?.url || '',
    inventory,
    pricing,
    compatibility: compatRows.map((c) => {
      const vm = c.vehicleModel as unknown as {
        name?: string;
        brand?: string;
        category?: string;
        variants?: string[];
      } | null;
      return {
        vehicleName: vm?.name || 'Unknown Vehicle',
        brand: vm?.brand || '',
        category: vm?.category || '',
        supportedVariants:
          c.variants && c.variants.length > 0
            ? c.variants
            : vm?.variants || [],
        yearFrom: c.yearFrom || null,
        yearTo: c.yearTo || null,
        engineSpec: c.engineSpec || '',
        notes: c.notes || '',
      };
    }),
  };
}

export async function checkVehicleCompatibility(
  productId: string,
  vehicleModelQuery: string,
  variantQuery?: string
) {
  if (!mongoose.isValidObjectId(productId)) {
    return { verified: false, compatible: null, message: 'Invalid product ID.' };
  }

  const product = await Product.findById(productId).select('name partNumber isActive').lean();
  if (!product || !product.isActive) {
    return { verified: false, compatible: null, message: 'Product not found.' };
  }

  const normalized = normalizeAutomotiveQuery(vehicleModelQuery || '');
  const vehicleDocs = await VehicleModel.find({
    isActive: true,
    $or: [
      { category: normalized.vehicleHint || '__none__' },
      { name: new RegExp(escapeRegex(vehicleModelQuery.trim() || '__none__'), 'i') },
      { slug: new RegExp(escapeRegex(vehicleModelQuery.trim() || '__none__'), 'i') },
      { brand: new RegExp(escapeRegex(vehicleModelQuery.trim() || '__none__'), 'i') },
      { variants: new RegExp(escapeRegex(vehicleModelQuery.trim() || '__none__'), 'i') },
    ],
  }).lean();

  if (vehicleDocs.length === 0) {
    return {
      verified: false,
      compatible: null,
      productName: product.name,
      partNumber: product.partNumber,
      requestedVehicle: vehicleModelQuery,
      message: `I couldn't find "${vehicleModelQuery}" in our verified vehicle list. Please share the exact model, variant, year, or VIN/engine code so our team can confirm fitment.`,
    };
  }

  const compatRows = await VehicleCompatibility.find({
    product: product._id,
    vehicleModel: { $in: vehicleDocs.map((v) => v._id) },
  })
    .populate('vehicleModel', 'name brand variants')
    .lean();

  if (compatRows.length === 0) {
    return {
      verified: true,
      compatible: false,
      productName: product.name,
      partNumber: product.partNumber,
      requestedVehicle: vehicleDocs.map((v) => v.name).join(', '),
      message: `No verified compatibility record links **${product.name}** (${product.partNumber}) to **${vehicleDocs.map((v) => v.name).join(', ')}**. I cannot guarantee fitment — please confirm with Royal Manoj Agencies using your VIN or old part sample.`,
    };
  }

  const variantCheck = (variantQuery || '').trim().toLowerCase();
  const details = compatRows.map((row) => {
    const vm = row.vehicleModel as unknown as { name?: string; variants?: string[] } | null;
    const explicitVariants = row.variants && row.variants.length > 0 ? row.variants : [];
    const modelVariants = vm?.variants || [];
    let variantMatch: 'exact' | 'unspecified_all' | 'needs_check' = 'unspecified_all';

    if (variantCheck) {
      if (explicitVariants.length > 0) {
        variantMatch = explicitVariants.some((v) => v.toLowerCase().includes(variantCheck))
          ? 'exact'
          : 'needs_check';
      } else if (modelVariants.length > 0) {
        variantMatch = modelVariants.some((v) => v.toLowerCase().includes(variantCheck))
          ? 'exact'
          : 'needs_check';
      } else {
        variantMatch = 'needs_check';
      }
    }

    return {
      vehicleName: vm?.name || '',
      explicitVariants,
      modelVariants,
      variantMatch,
      yearFrom: row.yearFrom || null,
      yearTo: row.yearTo || null,
      engineSpec: row.engineSpec || '',
      notes: row.notes || '',
    };
  });

  const needsVariantVerification =
    Boolean(variantCheck) && details.every((d) => d.variantMatch === 'needs_check');

  return {
    verified: true,
    compatible: !needsVariantVerification,
    needsVariantVerification,
    productName: product.name,
    partNumber: product.partNumber,
    matches: details,
    message: needsVariantVerification
      ? `**${product.name}** (${product.partNumber}) is mapped to ${details.map((d) => d.vehicleName).join(', ')}, but variant "${variantQuery}" is not explicitly listed. Please verify your engine/chassis variant before ordering.`
      : `Verified compatibility: **${product.name}** (${product.partNumber}) is mapped to **${details.map((d) => d.vehicleName).join(', ')}**${variantCheck ? ` (variant check: ${variantQuery})` : ''}. Always double-check chassis/engine code before final installation.`,
  };
}

export async function getRelatedProducts(productId: string, limit = 4) {
  if (!mongoose.isValidObjectId(productId)) return { found: false, related: [] };

  const product = await Product.findById(productId).select('category').lean();
  if (!product) return { found: false, related: [] };

  const compatVehicles = await VehicleCompatibility.find({ product: productId })
    .select('vehicleModel')
    .lean();
  const vehicleIds = compatVehicles.map((c) => c.vehicleModel);

  const sharedCompatProducts = vehicleIds.length
    ? await VehicleCompatibility.find({
        vehicleModel: { $in: vehicleIds },
        product: { $ne: productId },
      })
        .select('product')
        .lean()
    : [];
  const sharedIds = Array.from(new Set(sharedCompatProducts.map((r) => String(r.product))));

  const relatedDocs = await Product.find({
    _id: { $ne: productId },
    isActive: true,
    $or: [
      { category: product.category },
      ...(sharedIds.length ? [{ _id: { $in: sharedIds } }] : []),
    ],
  })
    .limit(limit)
    .select('name slug partNumber brand images stockStatus stockQty retailPrice priceOnRequest currency minOrderQty')
    .lean();

  const related = [];
  for (const r of relatedDocs) {
    const inv = await checkInventory(String(r._id));
    related.push({
      productId: String(r._id),
      slug: r.slug,
      name: r.name,
      partNumber: r.partNumber,
      brand: r.brand,
      priceText: r.priceOnRequest || r.retailPrice == null ? 'Price on Request' : formatINR(r.retailPrice, r.currency),
      stockStatus: inv.stockStatus,
      stockLabel: inv.stockLabel,
      stockQty: inv.stockQty,
      imageUrl: r.images?.[0]?.url || '',
      minOrderQty: r.minOrderQty || 1,
    });
  }

  return { found: true, related };
}
