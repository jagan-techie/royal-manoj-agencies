import zlib from 'zlib';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { PanduKnowledgeDoc, PanduKnowledgeChunk, IPanduKnowledgeDoc } from '../models/Pandu.js';
import { SiteSettings } from '../models/SiteSettings.js';
import { tokenizeForIndex, normalizeAutomotiveQuery } from './pandu.prompts.js';

const CHUNK_SIZE = 620;
const CHUNK_OVERLAP = 110;

// ==========================================
// TEXT EXTRACTION (No external npm deps)
// ==========================================

export function extractTextFromBuffer(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): { text: string; warning: string } {
  const lower = fileName.toLowerCase();
  const isTextLike =
    mimeType.startsWith('text/') ||
    mimeType === 'application/json' ||
    lower.endsWith('.txt') ||
    lower.endsWith('.md') ||
    lower.endsWith('.csv') ||
    lower.endsWith('.json');

  if (isTextLike) {
    const raw = buffer.toString('utf8');
    if (lower.endsWith('.json') || mimeType === 'application/json') {
      try {
        const parsed = JSON.parse(raw);
        return { text: JSON.stringify(parsed, null, 2), warning: '' };
      } catch {
        return { text: raw, warning: '' };
      }
    }
    return { text: raw, warning: '' };
  }

  // Best-effort DOCX XML extraction using Node's built-in zlib InflateRaw on local ZIP entries
  if (lower.endsWith('.docx') || mimeType.includes('wordprocessingml')) {
    const extracted = extractDocxBestEffort(buffer);
    if (extracted.length > 20) {
      return {
        text: extracted,
        warning: 'Extracted via built-in DOCX XML reader. Verify formatting in preview if complex tables are used.',
      };
    }
    return {
      text: '',
      warning:
        'Could not extract readable text from this DOCX file. Please upload a .txt/.csv version or paste the text directly in the Knowledge Base FAQ/Article form.',
    };
  }

  // Best-effort PDF text extraction from FlateDecode streams & literal strings
  if (lower.endsWith('.pdf') || mimeType === 'application/pdf') {
    const extracted = extractPdfBestEffort(buffer);
    if (extracted.length > 20) {
      return {
        text: extracted,
        warning:
          'Extracted via built-in PDF text reader (scanned/image-only PDFs require OCR). Review chunk text for accuracy.',
      };
    }
    return {
      text: '',
      warning:
        'No selectable text found in this PDF (it may be scanned or compressed differently). Upload a .txt/.csv export or add the verified text directly.',
    };
  }

  return {
    text: '',
    warning: 'Unsupported document format. Supported: TXT, CSV, JSON, MD, text-based PDF, DOCX.',
  };
}

function extractDocxBestEffort(buffer: Buffer): string {
  // Scan ZIP local file headers (PK\x03\x04) for word/document.xml
  let offset = 0;
  while (offset + 30 <= buffer.length) {
    if (
      buffer[offset] === 0x50 &&
      buffer[offset + 1] === 0x4b &&
      buffer[offset + 2] === 0x03 &&
      buffer[offset + 3] === 0x04
    ) {
      const compressionMethod = buffer.readUInt16LE(offset + 8);
      const compressedSize = buffer.readUInt32LE(offset + 18);
      const nameLen = buffer.readUInt16LE(offset + 26);
      const extraLen = buffer.readUInt16LE(offset + 28);
      const nameStart = offset + 30;
      const nameEnd = nameStart + nameLen;
      if (nameEnd > buffer.length) break;
      const entryName = buffer.toString('utf8', nameStart, nameEnd);
      const dataStart = nameEnd + extraLen;
      const dataEnd = dataStart + compressedSize;
      if (dataEnd > buffer.length) break;

      if (entryName === 'word/document.xml' && compressedSize > 0) {
        try {
          const payload = buffer.subarray(dataStart, dataEnd);
          const xmlBuf =
            compressionMethod === 8 ? zlib.inflateRawSync(payload) : compressionMethod === 0 ? payload : null;
          if (xmlBuf) {
            return xmlBuf
              .toString('utf8')
              .replace(/<\/w:p>/g, '\n')
              .replace(/<w:tab\/>/g, ' ')
              .replace(/<[^>]+>/g, ' ')
              .replace(/&amp;/g, '&')
              .replace(/&lt;/g, '<')
              .replace(/&gt;/g, '>')
              .replace(/&quot;/g, '"')
              .replace(/\s+\n/g, '\n')
              .replace(/[ \t]{2,}/g, ' ')
              .trim();
          }
        } catch {
          return '';
        }
      }
      offset = dataEnd > offset ? dataEnd : offset + 4;
    } else {
      offset += 1;
    }
  }
  return '';
}

function extractPdfBestEffort(buffer: Buffer): string {
  const binary = buffer.toString('latin1');
  const pieces: string[] = [];

  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  let attempts = 0;

  while ((match = streamRegex.exec(binary)) !== null && attempts < 80) {
    attempts += 1;
    const rawSlice = Buffer.from(match[1], 'latin1');
    let content = '';
    try {
      content = zlib.inflateSync(rawSlice).toString('latin1');
    } catch {
      content = rawSlice.toString('latin1');
    }
    const literalRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj|\[([^\]]+)\]\s*TJ/g;
    let litMatch: RegExpExecArray | null;
    while ((litMatch = literalRegex.exec(content)) !== null) {
      const text = litMatch[1] || litMatch[2] || '';
      const cleaned = text
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, ' ')
        .replace(/\\\(/g, '(')
        .replace(/\\\)/g, ')')
        .replace(/[^\x20-\x7E\n]/g, ' ')
        .trim();
      if (cleaned.length >= 2) pieces.push(cleaned);
    }
  }

  return pieces.join(' ').replace(/\s{2,}/g, ' ').trim();
}

export function cleanKnowledgeText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function chunkText(text: string, size = CHUNK_SIZE, overlap = CHUNK_OVERLAP): string[] {
  const cleaned = cleanKnowledgeText(text);
  if (!cleaned) return [];
  if (cleaned.length <= size) return [cleaned];

  const chunks: string[] = [];
  let start = 0;
  while (start < cleaned.length) {
    let end = Math.min(start + size, cleaned.length);
    if (end < cleaned.length) {
      const lastBreak = Math.max(
        cleaned.lastIndexOf('\n\n', end),
        cleaned.lastIndexOf('. ', end),
        cleaned.lastIndexOf('\n', end)
      );
      if (lastBreak > start + size * 0.45) {
        end = lastBreak + 1;
      }
    }
    const chunk = cleaned.slice(start, end).trim();
    if (chunk) chunks.push(chunk);
    if (end >= cleaned.length) break;
    start = Math.max(start + 1, end - overlap);
  }
  return chunks;
}

// ==========================================
// EMBEDDINGS (OpenAI, optional)
// ==========================================

export async function generateEmbedding(text: string): Promise<number[] | null> {
  if (!env.openai.apiKey) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.min(env.openai.timeoutMs, 15000));
  try {
    const res = await fetch(`${env.openai.baseUrl}/embeddings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.openai.apiKey}`,
      },
      body: JSON.stringify({
        model: env.openai.embeddingModel,
        input: text.slice(0, 6000),
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      logger.warn('OpenAI embedding request failed', { status: res.status });
      return null;
    }
    const data = (await res.json()) as { data?: { embedding?: number[] }[] };
    const vec = data.data?.[0]?.embedding;
    return Array.isArray(vec) ? vec : null;
  } catch (err) {
    logger.warn('OpenAI embedding error', { error: (err as Error).message });
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

// ==========================================
// DOCUMENT INDEXING & RETRIEVAL
// ==========================================

export async function indexKnowledgeDocument(doc: IPanduKnowledgeDoc): Promise<IPanduKnowledgeDoc> {
  const chunks = chunkText(doc.rawText);
  await PanduKnowledgeChunk.deleteMany({ document: doc._id });

  if (chunks.length === 0) {
    doc.chunkCount = 0;
    doc.hasEmbeddings = false;
    doc.status = 'error';
    await doc.save();
    return doc;
  }

  let hasEmbeddings = false;
  const chunkRows = [];
  for (let i = 0; i < chunks.length; i++) {
    const content = chunks[i];
    const tokens = tokenizeForIndex(`${doc.title} ${doc.category} ${doc.vehicleModel} ${content}`);
    const embedding = env.openai.apiKey ? (await generateEmbedding(content)) || [] : [];
    if (embedding.length > 0) hasEmbeddings = true;
    chunkRows.push({
      document: doc._id,
      documentName: doc.title,
      category: doc.category,
      vehicleModel: doc.vehicleModel,
      productCategory: doc.productCategory,
      source: doc.source,
      version: doc.version,
      uploadDate: doc.updatedAt || new Date(),
      chunkIndex: i,
      content,
      tokens,
      embedding,
    });
  }

  await PanduKnowledgeChunk.insertMany(chunkRows);
  doc.chunkCount = chunkRows.length;
  doc.hasEmbeddings = hasEmbeddings;
  doc.status = 'indexed';
  await doc.save();
  return doc;
}

export async function createAndIndexDocument(input: {
  title: string;
  fileName: string;
  mimeType: string;
  category?: string;
  vehicleModel?: string;
  productCategory?: string;
  source?: string;
  rawText: string;
  extractionWarning?: string;
  uploadedBy?: mongoose.Types.ObjectId | null;
}) {
  const cleaned = cleanKnowledgeText(input.rawText);
  if (!cleaned) {
    throw new Error(input.extractionWarning || 'Document text is empty after extraction.');
  }

  const doc = await PanduKnowledgeDoc.create({
    title: input.title.trim().slice(0, 180),
    fileName: input.fileName.trim().slice(0, 220),
    mimeType: input.mimeType || 'text/plain',
    category: (input.category || 'general').trim().toLowerCase(),
    vehicleModel: (input.vehicleModel || '').trim(),
    productCategory: (input.productCategory || '').trim(),
    source: (input.source || 'admin_upload').trim(),
    version: 1,
    rawText: cleaned.slice(0, 200000),
    extractionWarning: input.extractionWarning || '',
    status: 'pending',
    uploadedBy: input.uploadedBy || null,
  });

  return indexKnowledgeDocument(doc);
}

export async function reindexDocumentById(docId: string) {
  if (!mongoose.isValidObjectId(docId)) return null;
  const doc = await PanduKnowledgeDoc.findById(docId);
  if (!doc) return null;
  doc.version = (doc.version || 1) + 1;
  return indexKnowledgeDocument(doc);
}

export async function reindexAllDocuments() {
  const docs = await PanduKnowledgeDoc.find({});
  const results = [];
  for (const doc of docs) {
    doc.version = (doc.version || 1) + 1;
    results.push(await indexKnowledgeDocument(doc));
  }
  return results.length;
}

export async function deleteKnowledgeDocument(docId: string) {
  if (!mongoose.isValidObjectId(docId)) return false;
  const deleted = await PanduKnowledgeDoc.findByIdAndDelete(docId);
  if (!deleted) return false;
  await PanduKnowledgeChunk.deleteMany({ document: deleted._id });
  return true;
}

export interface RetrievedChunk {
  documentName: string;
  category: string;
  vehicleModel: string;
  source: string;
  version: number;
  content: string;
  score: number;
}

export async function searchKnowledgeBase(
  rawQuery: string,
  filters: { category?: string; vehicleModel?: string; limit?: number } = {}
): Promise<RetrievedChunk[]> {
  const limit = Math.min(6, Math.max(1, filters.limit || 4));
  const { cleaned, tokens } = normalizeAutomotiveQuery(rawQuery || '');
  const queryFilter: Record<string, unknown> = {};
  if (filters.category) queryFilter.category = filters.category.toLowerCase();

  const chunks = await PanduKnowledgeChunk.find(queryFilter).limit(400).lean();
  if (chunks.length === 0) return [];

  const hasAnyVectors = chunks.some((c) => c.embedding && c.embedding.length > 0);
  const queryEmbedding = hasAnyVectors && env.openai.apiKey ? await generateEmbedding(rawQuery) : null;

  const queryLower = cleaned.toLowerCase();
  const scored: RetrievedChunk[] = [];

  for (const chunk of chunks) {
    const contentLower = `${chunk.documentName} ${chunk.category} ${chunk.vehicleModel} ${chunk.content}`.toLowerCase();
    let kwScore = 0;

    if (queryLower.length >= 4 && contentLower.includes(queryLower)) {
      kwScore += 0.65;
    }

    if (tokens.length > 0) {
      let matched = 0;
      const chunkTokenSet = new Set(chunk.tokens || []);
      for (const t of tokens) {
        if (chunkTokenSet.has(t) || contentLower.includes(t)) {
          matched += 1;
        }
      }
      kwScore += (matched / tokens.length) * 0.8;
    }

    if (filters.vehicleModel && chunk.vehicleModel.toLowerCase().includes(filters.vehicleModel.toLowerCase())) {
      kwScore += 0.15;
    }

    let vecScore = 0;
    if (queryEmbedding && chunk.embedding && chunk.embedding.length > 0) {
      vecScore = Math.max(0, cosineSimilarity(queryEmbedding, chunk.embedding));
    }

    const combined =
      queryEmbedding && chunk.embedding?.length
        ? vecScore * 0.6 + Math.min(1, kwScore) * 0.4
        : Math.min(1, kwScore);

    if (combined >= 0.2) {
      scored.push({
        documentName: chunk.documentName,
        category: chunk.category,
        vehicleModel: chunk.vehicleModel,
        source: chunk.source,
        version: chunk.version,
        content: chunk.content,
        score: Number(combined.toFixed(3)),
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

// ==========================================
// FACTUAL STARTER KNOWLEDGE BASE SEED
// ==========================================

export async function ensureStarterKnowledgeBase() {
  const existing = await PanduKnowledgeDoc.countDocuments();
  if (existing > 0) return;

  const settings = await SiteSettings.findOne({ key: 'primary' }).lean();
  const businessName = settings?.businessName || 'Royal Manoj Agencies';
  const owner = settings?.ownerName || 'B. Manoj Kumar';
  const phone = settings?.phone || '+91 9392887883';
  const email = settings?.email || 'manojagencies.9392@gmail.com';
  const mapsUrl = settings?.googleMapsUrl || 'https://maps.app.goo.gl/VkHfWBMWoMkRbAf89';
  const coords =
    settings?.latitude != null && settings?.longitude != null
      ? `${settings.latitude}, ${settings.longitude}`
      : '14.6875583, 77.5839824';

  const starterDocs = [
    {
      title: `${businessName} — Shop Overview & Contact Facts`,
      fileName: 'shop-overview.txt',
      mimeType: 'text/plain',
      category: 'shop_info',
      source: 'system_verified',
      rawText: `${businessName} is a wholesale and retail commercial automobile spare-parts business managed by proprietor ${owner}.
Vehicle categories supported: Mahindra Bolero and Bolero Pickup / Goods Vehicles, Eicher commercial trucks, heavy trucks and lorries, and other compatible commercial vehicles.
Component categories sold: Engine Parts, Clutch & Gearbox, Brake Systems, Suspension Components, Steering Components, Electrical Components, Filters, Body Parts, Cooling Systems, Transmission Components, Wheel & Hub Assemblies, and Accessories & Consumables.
Customer types supported: wholesale buyers, retailers, mechanics, automobile workshops, fleet operators, and individual customers.
Contact Phone / WhatsApp: ${phone}.
Email: ${email}.
Map Location: ${mapsUrl} (Coordinates: ${coords}).
Note on opening hours, holidays, return policy, delivery timelines, and payment options: Confirm directly with ${businessName} unless configured by the administrator in Site Settings or updated in this Knowledge Base.`,
    },
    {
      title: 'Wholesale Pricing Tiers & Quotation Process',
      fileName: 'wholesale-process.txt',
      mimeType: 'text/plain',
      category: 'wholesale',
      source: 'system_verified',
      rawText: `Wholesale customers, workshops, retailers, and fleet operators can register for a wholesale account on the Wholesale Portal. Accounts require administrator approval before approved wholesale pricing is displayed.
Typical quantity tier structure configured on products:
- 1 to 5 units: Retail pricing (where configured)
- 6 to 20 units: Wholesale pricing (where configured and approved)
- 21+ units: Special bulk quotation
If a product shows "Price on Request", submit a quotation request with your vehicle model, part number, and required quantity. Final prices, discounts, GST invoices, and delivery terms are confirmed in the official quotation by ${businessName}.`,
    },
    {
      title: 'Technical Spare-Parts Identification Tips',
      fileName: 'technical-guide.txt',
      mimeType: 'text/plain',
      category: 'technical',
      source: 'system_verified',
      rawText: `How to verify exact spare-part fitment before ordering:
1. Share the exact vehicle model and variant (for example Bolero Pik-Up FB, Bolero MaxiTruck Plus, Bolero Camper, Eicher Pro 2049, Eicher Pro 2059XP, Eicher Pro 3015, 6-Wheeler Cargo, or 10-Wheeler Tipper).
2. Check the OEM part number or reference stamped on the removed part if available.
3. Engine overhaul parts, clutch plates, brake drums/shoes, and steering linkages can vary across engine codes, manufacturing years, and axle capacities — always verify compatibility before final installation.
4. For periodic diesel maintenance, inspect oil filter, fuel filter, water separator, and primary air filter elements as per the vehicle OEM service schedule.`,
    },
  ];

  for (const d of starterDocs) {
    try {
      await createAndIndexDocument(d);
    } catch (err) {
      logger.warn('Starter KB seed skipped for doc', { title: d.title, error: (err as Error).message });
    }
  }
}
