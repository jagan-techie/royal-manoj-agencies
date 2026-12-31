import crypto from 'crypto';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { IUser } from '../models/User.js';
import {
  PanduConfig,
  PanduConversation,
  PanduUnanswered,
  IPanduConversation,
  IPanduMessage,
  IPanduProductCard,
  PanduDetectedLanguage,
} from '../models/Pandu.js';
import {
  DEFAULT_PANDU_SYSTEM_PROMPT,
  PANDU_WELCOME_MESSAGE,
  detectPromptInjection,
  detectLanguage,
  normalizeAutomotiveQuery,
  extractPartNumberCandidates,
} from './pandu.prompts.js';
import {
  searchProducts,
  getProductDetails,
  checkVehicleCompatibility,
  getRelatedProducts,
} from './pandu.productSearch.js';
import { checkInventory, checkProductPrice, formatINR } from './pandu.inventory.js';
import { searchKnowledgeBase } from './pandu.retrieval.js';
import {
  PANDU_OPENAI_TOOLS,
  executePanduTool,
  getShopInfo,
  trackOrderOrQuotation,
  createQuotationRequest,
  createOrderFromPandu,
  getCustomerOrderHistory,
  createSupportEnquiry,
} from './pandu.tools.js';

export interface PanduChatInput {
  sessionId: string;
  message: string;
  preferredLanguage?: 'en' | 'te' | 'hi';
  user?: IUser | null;
  attachment?: { url: string; fileName: string };
}

export interface PanduChatOutput {
  sessionId: string;
  conversationId: string;
  message: IPanduMessage;
  aiMode: 'openai' | 'grounded_local';
  handoffSuggested: boolean;
}

export async function getOrCreatePanduConfig() {
  let cfg = await PanduConfig.findOne({ key: 'primary' });
  if (!cfg) {
    cfg = await PanduConfig.create({
      key: 'primary',
      enabled: true,
      modelName: env.openai.model || 'gpt-4o-mini',
      systemPrompt: DEFAULT_PANDU_SYSTEM_PROMPT,
      defaultLanguage: 'auto',
      confidenceThreshold: 0.35,
      maxTokens: 700,
    });
  }
  return cfg;
}

async function getOrCreateConversation(
  sessionId: string,
  user?: IUser | null
): Promise<IPanduConversation> {
  const safeSession = sessionId.trim().slice(0, 120);
  let conv = await PanduConversation.findOne({
    sessionId: safeSession,
    ...(user ? { $or: [{ user: user._id }, { user: null }] } : { user: null }),
  }).sort({ lastMessageAt: -1 });

  if (!conv) {
    conv = await PanduConversation.create({
      sessionId: safeSession,
      user: user?._id || null,
      status: 'active',
      language: 'en',
      context: {},
      messages: [
        {
          id: `msg-${crypto.randomBytes(6).toString('hex')}`,
          role: 'assistant',
          content: PANDU_WELCOME_MESSAGE,
          timestamp: new Date(),
          quickReplies: [
            'Find Spare Parts',
            'Check Availability',
            'Wholesale Enquiry',
            'Track My Order',
            'Contact Shop',
          ],
        },
      ],
      lastMessageAt: new Date(),
    });
  } else if (user && !conv.user) {
    conv.user = user._id as mongoose.Types.ObjectId;
    await conv.save();
  }
  return conv;
}

function makeMsgId(): string {
  return `msg-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
}

function localizedPrefix(lang: PanduDetectedLanguage, en: string, tinglish: string, te: string, hi: string): string {
  if (lang === 'te') return te;
  if (lang === 'tinglish') return tinglish;
  if (lang === 'hi') return hi;
  return en;
}

function extractQuantity(text: string): number | null {
  // Ignore standalone 4-digit model years (e.g. "2022 Bolero") unless explicitly paired with a qty unit
  const explicitUnitMatch = text.match(
    /\b(\d{1,5})\s*(?:pcs?|pieces?|units?|nos?|sets?|kits?|filters?|plates?|drums?|springs?|boxes?|number|quantity|qty)\b/i
  );
  if (explicitUnitMatch) {
    const val = Number(explicitUnitMatch[1]);
    if (val > 0 && val <= 50000) return val;
  }

  const m = text.match(/\b(\d{1,5})\b/);
  if (!m) return null;
  const val = Number(m[1]);
  if (val <= 0 || val > 50000) return null;
  if (val >= 1980 && val <= 2035) return null;
  if ([2049, 2059, 3015, 11, 10, 6, 12, 14].includes(val) && /pro\s*\d+|wheeler|\.\d+/i.test(text)) {
    return null;
  }
  if (/^\d{10,}$/.test(m[1])) return null;
  return val;
}

function extractModelYear(text: string): string | null {
  const m = text.match(/\b(19[9]\d|20[0-3]\d)\b/);
  return m ? m[1] : null;
}

function extractPhone(text: string): string | null {
  const m = text.match(/(?:\+?91[\s-]?)?([6-9]\d{9})\b/);
  return m ? m[0].replace(/\s+/g, '') : null;
}

function extractEmail(text: string): string | null {
  const m = text.match(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i);
  return m ? m[0].toLowerCase() : null;
}

function extractReferenceNumber(text: string): string | null {
  const m = text.match(/\b(?:ORD|QTN|QT|ENQ)-[A-Z0-9-]{4,20}\b/i);
  return m ? m[0].toUpperCase() : null;
}

function extractCustomerName(text: string): string | null {
  const m = text.match(/(?:my name is|i am|name[:\s]+)\s*([a-zA-Z][a-zA-Z.\s]{1,40}?)(?:,|\.|phone|ph|mobile|number|email|$)/i);
  if (m && m[1]) return m[1].trim();
  return null;
}

function isConfirmationMessage(text: string): boolean {
  return /^(yes|yes please|confirm|confirmed|ok confirm|go ahead|submit|proceed|haan|ha|avunu|okay confirm|submit quote|confirm quotation)\b/i.test(
    text.trim()
  );
}

function isCancellationMessage(text: string): boolean {
  return /^(no|cancel|stop|don'?t|never mind|voddu|vaddu|nahi)\b/i.test(text.trim());
}

async function logUnanswered(
  conv: IPanduConversation,
  question: string,
  language: PanduDetectedLanguage,
  reason: string
) {
  const { cleaned } = normalizeAutomotiveQuery(question);
  await PanduUnanswered.create({
    conversationId: conv._id,
    sessionId: conv.sessionId,
    question: question.slice(0, 1000),
    normalizedQuestion: (cleaned || question.toLowerCase()).slice(0, 500),
    language,
    reason,
    status: 'open',
  }).catch(() => {});
}

// ==========================================
// MODE A: OPENAI TOOL-CALLING ORCHESTRATOR
// ==========================================

async function runOpenAiAgent(
  conv: IPanduConversation,
  userMessage: string,
  systemPrompt: string,
  modelName: string,
  maxTokens: number,
  user?: IUser | null,
  attachment?: { url: string; fileName: string }
): Promise<{
  text: string;
  toolsUsed: string[];
  cards: IPanduProductCard[];
  tokensUsed: number;
} | null> {
  if (!env.openai.apiKey) return null;

  const recent = conv.messages.slice(-10).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const contextSummary =
    conv.context && Object.keys(conv.context).length > 0
      ? `\nActive conversation context JSON: ${JSON.stringify({
          vehicleModel: conv.context.vehicleModel,
          variant: conv.context.variant,
          activeProductId: conv.context.activeProductId,
          activeProductName: conv.context.activeProductName,
          activePartNumber: conv.context.activePartNumber,
        })}`
      : '';

  const messages: Record<string, unknown>[] = [
    { role: 'system', content: `${systemPrompt}${contextSummary}` },
    ...recent,
    {
      role: 'user',
      content: attachment
        ? `${userMessage}\n[Customer attached product image: ${attachment.fileName}]`
        : userMessage,
    },
  ];

  const toolsUsed: string[] = [];
  const cards: IPanduProductCard[] = [];
  let tokensUsed = 0;

  for (let step = 0; step < 4; step++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), env.openai.timeoutMs);
    let data: {
      choices?: {
        message?: {
          content?: string | null;
          tool_calls?: { id: string; function: { name: string; arguments: string } }[];
        };
      }[];
      usage?: { total_tokens?: number };
    };

    try {
      const res = await fetch(`${env.openai.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.openai.apiKey}`,
        },
        body: JSON.stringify({
          model: modelName || env.openai.model,
          messages,
          tools: PANDU_OPENAI_TOOLS,
          tool_choice: 'auto',
          temperature: 0.25,
          max_tokens: maxTokens,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        logger.warn('OpenAI chat completion returned non-OK', { status: res.status });
        return null;
      }
      data = (await res.json()) as typeof data;
    } catch (err) {
      logger.warn('OpenAI chat completion error; falling back to grounded local engine', {
        error: (err as Error).message,
      });
      return null;
    } finally {
      clearTimeout(timer);
    }

    tokensUsed += data.usage?.total_tokens || 0;
    const msg = data.choices?.[0]?.message;
    if (!msg) return null;

    if (!msg.tool_calls || msg.tool_calls.length === 0) {
      return {
        text: (msg.content || '').trim(),
        toolsUsed,
        cards,
        tokensUsed,
      };
    }

    messages.push({
      role: 'assistant',
      content: msg.content || null,
      tool_calls: msg.tool_calls,
    });

    for (const tc of msg.tool_calls) {
      const toolName = tc.function.name;
      toolsUsed.push(toolName);
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(tc.function.arguments || '{}');
      } catch {
        args = {};
      }
      try {
        const result = await executePanduTool(toolName, args, {
          user,
          sessionId: conv.sessionId,
        });
        if (
          toolName === 'searchProducts' &&
          result &&
          typeof result === 'object' &&
          Array.isArray((result as { cards?: IPanduProductCard[] }).cards)
        ) {
          for (const c of (result as { cards: IPanduProductCard[] }).cards.slice(0, 3)) {
            if (!cards.some((existing) => existing.productId === c.productId)) {
              cards.push(c);
            }
          }
        }
        messages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: JSON.stringify(result).slice(0, 8000),
        });
      } catch (err) {
        messages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: JSON.stringify({ error: (err as Error).message }),
        });
      }
    }
  }

  return null;
}

function extractPincode(text: string): string | null {
  const m = text.match(/\b([1-9]\d{5})\b/);
  return m ? m[1] : null;
}

function buildOrderSummaryText(
  order: NonNullable<IPanduConversation['context']['pendingOrder']>,
  unitPrice: number | null,
  lang: PanduDetectedLanguage
): string {
  const item = order.items[0];
  const qty = item.qty;
  const subtotal = unitPrice !== null ? unitPrice * qty : null;
  const priceLine = unitPrice !== null ? formatINR(unitPrice) : 'To be confirmed on invoice';
  const subtotalLine = subtotal !== null ? formatINR(subtotal) : 'Quote required';
  const totalLine = subtotal !== null ? formatINR(subtotal) : 'To be confirmed';

  return localizedPrefix(
    lang,
    `Please review your order summary before I confirm:\n\n- **PRODUCT:** ${item.productName}\n- **PART NUMBER:** \`${item.partNumber}\`\n- **VEHICLE:** ${item.vehicleModel || 'To verify at dispatch'}\n- **QUANTITY:** ${qty}\n- **UNIT PRICE:** ${priceLine}\n- **SUBTOTAL:** ${subtotalLine}\n- **TAX:** As applicable on final invoice\n- **DELIVERY:** Confirmed by shop desk (${order.city}, ${order.state} - ${order.postalCode})\n- **TOTAL:** ${totalLine}\n- **CUSTOMER:** ${order.customerName} (${order.phone})\n- **ADDRESS:** ${order.address}, ${order.city}, ${order.state} - ${order.postalCode}\n\nWould you like me to confirm this order?`,
    `Order details okasari check cheyandi:\n\n- **PRODUCT:** ${item.productName}\n- **PART NUMBER:** \`${item.partNumber}\`\n- **QUANTITY:** ${qty}\n- **UNIT PRICE:** ${priceLine}\n- **TOTAL:** ${totalLine}\n- **CUSTOMER:** ${order.customerName} (${order.phone})\n- **ADDRESS:** ${order.address}, ${order.city}, ${order.state} - ${order.postalCode}\n\nOrder confirm cheyyamantara?`,
    `మీ ఆర్డర్ వివరాలు ఒకసారి చెక్ చేయండి:\n\n- **పార్ట్:** ${item.productName}\n- **పార్ట్ నంబర్:** \`${item.partNumber}\`\n- **ఎన్ని (Qty):** ${qty}\n- **ధర (Unit):** ${priceLine}\n- **మొత్తం (Total):** ${totalLine}\n- **కస్టమర్:** ${order.customerName} (${order.phone})\n- **అడ్రస్:** ${order.address}, ${order.city}, ${order.state} - ${order.postalCode}\n\nఈ ఆర్డర్ కన్ఫర్మ్ చేయమంటారా?`,
    `कृपया अपना ऑर्डर विवरण एक बार जांच लें:\n\n- **पार्ट:** ${item.productName}\n- **पार्ट नंबर:** \`${item.partNumber}\`\n- **मात्रा (Qty):** ${qty}\n- **कीमत (Unit):** ${priceLine}\n- **कुल राशि (Total):** ${totalLine}\n- **ग्राहक:** ${order.customerName} (${order.phone})\n- **पता:** ${order.address}, ${order.city}, ${order.state} - ${order.postalCode}\n\nक्या मैं यह ऑर्डर कन्फर्म कर दूँ?`
  );
}

// ==========================================
// MODE B: GROUNDED DETERMINISTIC ORCHESTRATOR
// ==========================================

async function runGroundedLocalAgent(
  conv: IPanduConversation,
  rawText: string,
  lang: PanduDetectedLanguage,
  fallbackMessage: string,
  user?: IUser | null,
  attachment?: { url: string; fileName: string }
): Promise<{
  text: string;
  toolsUsed: string[];
  cards: IPanduProductCard[];
  quickReplies: string[];
  confidence: number;
  handoffSuggested: boolean;
}> {
  const lower = rawText.toLowerCase().trim();
  const normalized = normalizeAutomotiveQuery(rawText);
  const toolsUsed: string[] = [];
  const cards: IPanduProductCard[] = [];
  const ctx = conv.context || {};

  // 1. Handle attached image acknowledgement cleanly
  if (attachment && rawText.trim().length < 5) {
    return {
      text: `Thanks for sharing **${attachment.fileName}**! In the current local mode I cannot visually identify parts from photos automatically, so please share the **part name**, **OEM number**, or **vehicle model** — or send this photo directly to Royal Manoj Agencies on WhatsApp for instant visual confirmation.`,
      toolsUsed: ['attachment_received'],
      cards: [],
      quickReplies: ['Contact Shop', 'Find Spare Parts'],
      confidence: 0.75,
      handoffSuggested: true,
    };
  }

  // 2. Greetings (First-time vs Authenticated Returning Customer!)
  if (/^(hi|hello|hey|namaste|namaskaram|good morning|good afternoon|good evening|hlo|vanakkam)\b[!. ]*$/i.test(rawText.trim())) {
    conv.conversationState = 'GREETING';
    if (user?.name) {
      return {
        text: localizedPrefix(
          lang,
          `Welcome back, **${user.name}**! Great to see you again at Royal Manoj Agencies. Are you looking for any spare parts, a stock check, or a reorder today?`,
          `Welcome back, **${user.name}**! Royal Manoj Agencies ki mallie swagatam. Eeroju ye spare parts kavali cheppandi!`,
          `మళ్ళీ స్వాగతం, **${user.name}**! Royal Manoj Agencies లో ఈరోజు ఏ స్పేర్ పార్ట్స్ కావాలి లేదా పాత ఆర్డర్ రిపీట్ చేయాలా?`,
          `वापस स्वागत है, **${user.name}**! Royal Manoj Agencies में आज कौन-से स्पेयर पार्ट्स चाहिए या पुराना ऑर्डर दोहराना है?`
        ),
        toolsUsed: [],
        cards: [],
        quickReplies:
          lang === 'te'
            ? ['స్పేర్ పార్ట్స్ వెతకండి', 'నా పాత ఆర్డర్లు', 'షాప్‌ను సంప్రదించండి']
            : lang === 'hi'
              ? ['स्पेयर पार्ट्स खोजें', 'मेरे पुराने ऑर्डर', 'दुकान से संपर्क करें']
              : ['Find Spare Parts', 'My Orders', 'Check Availability', 'Contact Shop'],
        confidence: 0.96,
        handoffSuggested: false,
      };
    }
    return {
      text: localizedPrefix(
        lang,
        "Hello! Welcome to Royal Manoj Agencies. I'm **PANDU**, your personal spare-parts assistant. I can help you find Bolero, Eicher, or lorry parts, check live stock, get wholesale quotes, and book orders. How can I help you today?",
        'Namaskaram! Nenu **PANDU** — Royal Manoj Agencies smart spare-parts assistant. Meeru Bolero, Eicher, leda lorry lo ye part kavali cheppandi!',
        'నమస్కారం! నేను **PANDU** — Royal Manoj Agencies స్పేర్ పార్ట్స్ అసిస్టెంట్. మీకు బొలెరో, ఐషర్ లేదా లారీలో ఏ పార్ట్ కావాలో చెప్పండి!',
        'नमस्ते! मैं **PANDU** हूँ — Royal Manoj Agencies का स्पेयर पार्ट्स असिस्टेंट। बताइए, आपको बोलेरो, आयशर या लॉरी के लिए कौन-सा पार्ट चाहिए?'
      ),
      toolsUsed: [],
      cards: [],
      quickReplies: ['Find Spare Parts', 'Check Availability', 'Wholesale Enquiry', 'Contact Shop'],
      confidence: 0.95,
      handoffSuggested: false,
    };
  }

  // 2b. PANDU 2.0: Thank-you / Conversation Close gratitude
  if (/^(thanks|thank you|thankyou|thx|dhanyavad|dhanyavadamulu|shukriya|bye|goodbye)\b[!. ]*$/i.test(rawText.trim())) {
    return {
      text: localizedPrefix(
        lang,
        'Thank you for visiting Royal Manoj Agencies! We truly appreciate your support. Have a wonderful day, and feel free to contact me whenever you need spare parts.',
        'Royal Manoj Agencies ni visit chesinanduku chala thanks! Eppudu spare parts kavali anna nenu ikkade untanu.',
        'Royal Manoj Agencies ని సందర్శించినందుకు ధన్యవాదాలు! ఎప్పుడైనా స్పేర్ పార్ట్స్ అవసరం అయితే తప్పకుండా అడగండి.',
        'Royal Manoj Agencies पर आने के लिए धन्यवाद! आपका दिन शुभ हो, जब भी स्पेयर पार्ट्स की ज़रूरत हो हमसे संपर्क करें।'
      ),
      toolsUsed: [],
      cards: [],
      quickReplies: ['Find Spare Parts', 'Contact Shop'],
      confidence: 0.96,
      handoffSuggested: false,
    };
  }

  // 2c. PANDU 2.0: Pending Online Order Booking Multi-Turn State Machine
  if (ctx.pendingOrder) {
    const po = ctx.pendingOrder;

    // Cancel order draft
    if (/^(cancel|cancel order|stop|abort|no|voddu|vaddu|nahi)\b/i.test(rawText.trim())) {
      ctx.pendingOrder = null;
      conv.conversationState = 'PRODUCT_DISCOVERY';
      conv.context = ctx;
      conv.markModified('context');
      return {
        text: localizedPrefix(
          lang,
          'No problem — I cancelled that order draft. No stock was deducted. Let me know if you want to explore another part or speak with our team.',
          'Parledu — order draft cancel chesanu. Stock deduct avvaledu. Vere part chudala?',
          'సరే, ఈ ఆర్డర్ డ్రాఫ్ట్ క్యాన్సిల్ చేశాను. స్టాక్‌లో ఎలాంటి మార్పు లేదు. వేరే పార్ట్ కావాలా?',
          'कोई बात नहीं — मैंने ऑर्डर ड्राफ्ट रद्द कर दिया है। कोई स्टॉक नहीं काटा गया।'
        ),
        toolsUsed: [],
        cards: [],
        quickReplies: ['Find Spare Parts', 'Contact Shop'],
        confidence: 0.95,
        handoffSuggested: false,
      };
    }

    // Edit order draft
    if (/^(edit|edit order|change|modify|change qty|change quantity)\b/i.test(rawText.trim())) {
      po.awaitingField = 'qty';
      conv.conversationState = 'ORDER_COLLECTION';
      conv.context = ctx;
      conv.markModified('context');
      return {
        text: `Sure! How many pieces of **${po.items[0].productName}** would you like to order?`,
        toolsUsed: [],
        cards: [],
        quickReplies: ['1', '2', '5', 'Cancel Order'],
        confidence: 0.94,
        handoffSuggested: false,
      };
    }

    // Explicit Confirm Order -> Atomic Backend Creation!
    if (/^(confirm|confirm order|yes|yes confirm|book it|place order|proceed|ok confirm)\b/i.test(rawText.trim()) && po.customerName && po.phone && po.address && po.city && po.state && po.postalCode) {
      conv.conversationState = 'ORDER_PROCESSING';
      toolsUsed.push('createOrderFromPandu');
      const created = await createOrderFromPandu(
        {
          idempotencyKey: po.idempotencyKey,
          items: po.items.map((i) => ({
            productId: i.productId,
            qty: i.qty,
            expectedUnitPrice: i.expectedUnitPrice,
          })),
          customerName: po.customerName,
          phone: po.phone,
          email: po.email,
          address: po.address,
          city: po.city,
          state: po.state,
          postalCode: po.postalCode,
          deliveryPreference: po.deliveryPreference || 'delivery',
          confirmed: true,
        },
        { user, sessionId: conv.sessionId }
      );

      if (created.created) {
        const refNo = created.referenceNumber || '';
        if (!created.duplicatePrevented) {
          conv.ordersCreatedCount = (conv.ordersCreatedCount || 0) + 1;
        }
        ctx.pendingOrder = null;
        conv.conversationState = 'ORDER_CONFIRMED';
        conv.context = ctx;
        conv.markModified('context');

        const dupNote = created.duplicatePrevented
          ? '\n\n*(Duplicate submission prevented — this order was already booked!)*'
          : '';

        return {
          text: localizedPrefix(
            lang,
            `Your order has been successfully booked! Thank you for choosing **Royal Manoj Agencies**.\n\n- **Order Reference:** \`${refNo}\`\n- **Product:** ${po.items[0].productName} (\`${po.items[0].partNumber}\`)\n- **Quantity:** ${po.items[0].qty}\n- **Final Amount:** ${created.hasQuoteItems ? 'Custom quote (to be confirmed)' : formatINR(created.total ?? null)}\n- **Booking Status:** ${String(created.orderStatus).toUpperCase()}\n- **Payment Status:** ${String(created.paymentStatus).toUpperCase()}${dupNote}\n\nYou can track this order anytime using \`${refNo}\`.`,
            `Mee order book ayyindi! **Royal Manoj Agencies** ni choose chesinanduku thanks!\n\n- **Order ID:** \`${refNo}\`\n- **Product:** ${po.items[0].productName} (\`${po.items[0].partNumber}\`)\n- **Qty:** ${po.items[0].qty}\n- **Total:** ${created.hasQuoteItems ? 'Quote confirmation pending' : formatINR(created.total ?? null)}\n- **Status:** ${String(created.orderStatus).toUpperCase()}${dupNote}`,
            `మీ ఆర్డర్ విజయవంతంగా బుక్ అయింది! **Royal Manoj Agencies** ని ఎంచుకున్నందుకు ధన్యవాదాలు!\n\n- **ఆర్డర్ నంబర్:** \`${refNo}\`\n- **పార్ట్:** ${po.items[0].productName} (\`${po.items[0].partNumber}\`)\n- **ఎన్ని (Qty):** ${po.items[0].qty}\n- **మొత్తం:** ${created.hasQuoteItems ? 'కొటేషన్ కన్ఫర్మ్ అవుతుంది' : formatINR(created.total ?? null)}\n- **స్టేటస్:** ${String(created.orderStatus).toUpperCase()}${dupNote}`,
            `आपका ऑर्डर सफलतापूर्वक बुक हो गया है! **Royal Manoj Agencies** चुनने के लिए धन्यवाद!\n\n- **ऑर्डर नंबर:** \`${refNo}\`\n- **पार्ट:** ${po.items[0].productName} (\`${po.items[0].partNumber}\`)\n- **मात्रा:** ${po.items[0].qty}\n- **कुल राशि:** ${created.hasQuoteItems ? 'कोटेशन कन्फर्म होगा' : formatINR(created.total ?? null)}\n- **स्टेटस:** ${String(created.orderStatus).toUpperCase()}${dupNote}`
          ),
          toolsUsed,
          cards: [],
          quickReplies: ['Track My Order', 'Find Spare Parts', 'Contact Shop'],
          confidence: 0.99,
          handoffSuggested: false,
        };
      }

      // Stock / Price changed during checkout — ask customer to approve updated details!
      if (created.reason === 'stock_changed' || created.reason === 'price_changed') {
        po.awaitingField = 'qty';
        if (typeof created.availableQty === 'number') {
          po.items[0].expectedStockQty = created.availableQty;
        }
        if (typeof created.newUnitPrice === 'number') {
          po.items[0].expectedUnitPrice = created.newUnitPrice;
        }
        conv.conversationState = 'ORDER_COLLECTION';
        conv.context = ctx;
        conv.markModified('context');
        return {
          text: created.message || 'Inventory or price updated. Please review and reply with your desired quantity or Cancel Order.',
          toolsUsed,
          cards: [],
          quickReplies:
            typeof created.availableQty === 'number' && created.availableQty > 0
              ? [String(created.availableQty), 'Cancel Order']
              : ['Cancel Order', 'Talk to Human'],
          confidence: 0.9,
          handoffSuggested: created.availableQty === 0,
        };
      }

      ctx.pendingOrder = null;
      conv.conversationState = 'HUMAN_HANDOFF';
      conv.context = ctx;
      conv.markModified('context');
      return {
        text: created.message || 'Could not complete order booking. Please contact our team for assistance.',
        toolsUsed,
        cards: [],
        quickReplies: ['Talk to Human', 'Contact Shop'],
        confidence: 0.75,
        handoffSuggested: true,
      };
    }

    // Extract customer order details incrementally
    const qtyCandidate = po.awaitingField === 'qty' ? extractQuantity(rawText) : null;
    if (qtyCandidate && qtyCandidate >= 1) {
      po.items[0].qty = qtyCandidate;
      po.awaitingField = undefined;
    }

    // Parse composite "Name, 9876543210, 12 Main Rd, City, State, 515001" OR single step inputs
    const foundPhone = extractPhone(rawText);
    const foundEmail = extractEmail(rawText);
    const foundPin = extractPincode(rawText);
    if (foundPhone) po.phone = foundPhone;
    if (foundEmail) po.email = foundEmail;
    if (foundPin) po.postalCode = foundPin;

    const commaParts = rawText.split(',').map((s) => s.trim()).filter(Boolean);
    if (po.awaitingField === 'customerName' && !po.customerName && commaParts.length === 1 && !foundPhone && rawText.trim().length >= 2) {
      po.customerName = rawText.trim().slice(0, 80);
    } else if (!po.customerName) {
      const explicitName = extractCustomerName(rawText);
      if (explicitName) po.customerName = explicitName;
      else if (commaParts.length >= 4 && !/^\d/.test(commaParts[0])) {
        po.customerName = commaParts[0].slice(0, 80);
      }
    }

    if (po.awaitingField === 'address' && !po.address && rawText.trim().length >= 5) {
      po.address = rawText.trim().slice(0, 250);
    } else if (!po.address && commaParts.length >= 4) {
      po.address = commaParts.find((c) => !extractPhone(c) && c !== po.customerName && !/^\d{6}$/.test(c))?.slice(0, 250);
    }

    if (po.awaitingField === 'city_state_pin' || commaParts.length >= 5) {
      const textParts = commaParts.filter(
        (c) =>
          c !== po.customerName &&
          c !== po.address &&
          !extractPhone(c) &&
          !extractEmail(c) &&
          !/^\d{6}$/.test(c)
      );
      if (textParts[0] && !po.city) po.city = textParts[0].replace(/\b\d{6}\b/g, '').trim();
      if (textParts[1] && !po.state) po.state = textParts[1].replace(/\b\d{6}\b/g, '').trim();
      if (po.awaitingField === 'city_state_pin' && commaParts.length === 1 && !po.city) {
        const words = rawText.replace(/\b\d{6}\b/g, '').trim().split(/\s+/).filter(Boolean);
        if (words[0]) po.city = words[0];
        if (words[1]) po.state = words.slice(1).join(' ');
      }
    }

    // Prefill authenticated profile
    if (!po.customerName && user?.name) po.customerName = user.name;
    if (!po.phone && user?.phone) po.phone = user.phone;
    if (!po.email && user?.email) po.email = user.email;

    if (!po.items[0].qty || po.items[0].qty < 1) {
      po.awaitingField = 'qty';
      conv.conversationState = 'ORDER_COLLECTION';
      conv.context = ctx;
      conv.markModified('context');
      return {
        text: `How many pieces of **${po.items[0].productName}** would you like to order?`,
        toolsUsed,
        cards: [],
        quickReplies: ['1', '2', '5', 'Cancel Order'],
        confidence: 0.92,
        handoffSuggested: false,
      };
    }
    if (!po.customerName) {
      po.awaitingField = 'customerName';
      conv.conversationState = 'ORDER_COLLECTION';
      conv.context = ctx;
      conv.markModified('context');
      return {
        text: `Thanks! Please share your **full name** for the order.`,
        toolsUsed,
        cards: [],
        quickReplies: ['Cancel Order'],
        confidence: 0.92,
        handoffSuggested: false,
      };
    }
    if (!po.phone) {
      po.awaitingField = 'phone';
      conv.conversationState = 'ORDER_COLLECTION';
      conv.context = ctx;
      conv.markModified('context');
      return {
        text: `Thanks, ${po.customerName}. Please share your **10-digit phone / WhatsApp number**.`,
        toolsUsed,
        cards: [],
        quickReplies: ['Cancel Order'],
        confidence: 0.92,
        handoffSuggested: false,
      };
    }
    if (!po.address) {
      po.awaitingField = 'address';
      conv.conversationState = 'ORDER_COLLECTION';
      conv.context = ctx;
      conv.markModified('context');
      return {
        text: `Please share your **delivery address** (street / landmark).`,
        toolsUsed,
        cards: [],
        quickReplies: ['Cancel Order'],
        confidence: 0.92,
        handoffSuggested: false,
      };
    }
    if (!po.city || !po.state || !po.postalCode) {
      po.awaitingField = 'city_state_pin';
      conv.conversationState = 'ORDER_COLLECTION';
      conv.context = ctx;
      conv.markModified('context');
      return {
        text: `Please share your **City, State, and 6-digit PIN code** (e.g. \`Anantapur, Andhra Pradesh, 515001\`).`,
        toolsUsed,
        cards: [],
        quickReplies: ['Cancel Order'],
        confidence: 0.92,
        handoffSuggested: false,
      };
    }

    // All details collected! Check live price & stock, then present Order Summary for explicit confirmation
    toolsUsed.push('checkInventory', 'checkProductPrice');
    const [inv, price] = await Promise.all([
      checkInventory(po.items[0].productId),
      checkProductPrice(po.items[0].productId, po.items[0].qty, user),
    ]);
    if (inv.stockStatus === 'out_of_stock' || inv.stockQty === 0) {
      ctx.pendingOrder = null;
      conv.conversationState = 'INVENTORY_CHECK';
      conv.context = ctx;
      conv.markModified('context');
      return {
        text: `I'm sorry — **${po.items[0].productName}** (\`${po.items[0].partNumber}\`) is currently **out of stock (0 units)**. I can help you check alternatives or submit a restock request to our team.`,
        toolsUsed,
        cards: [],
        quickReplies: ['Related parts', 'Talk to Human'],
        confidence: 0.94,
        handoffSuggested: true,
      };
    }
    po.items[0].expectedUnitPrice = price.unitPrice;
    po.items[0].expectedStockQty = inv.stockQty;
    po.awaitingField = 'confirm';
    conv.conversationState = 'CUSTOMER_CONFIRMATION';
    conv.context = ctx;
    conv.markModified('context');

    return {
      text: buildOrderSummaryText(po, price.unitPrice, lang),
      toolsUsed,
      cards: [],
      quickReplies: ['Confirm Order', 'Edit Order', 'Cancel Order'],
      confidence: 0.97,
      handoffSuggested: false,
    };
  }

  // 2d. PANDU 2.0: Returning Customer Order History / Reorder (strictly privacy-scoped!)
  if (/(my orders?|previous orders?|order history|last order|reorder|నా పాత ఆర్డర్లు|मेरे पुराने ऑर्डर)/i.test(lower)) {
    toolsUsed.push('getCustomerOrderHistory');
    const hist = await getCustomerOrderHistory(user);
    conv.conversationState = 'ORDER_TRACKING';
    if (!hist.authenticated) {
      return {
        text: hist.message || 'Please sign in to view your own orders, or share an order reference number (`ORD-...`).',
        toolsUsed,
        cards: [],
        quickReplies: ['Track My Order', 'Contact Shop'],
        confidence: 0.9,
        handoffSuggested: false,
      };
    }
    if (hist.orders.length === 0) {
      return {
        text: `I checked your account, **${hist.customerName}** — you don't have any past orders yet. Tell me which spare part you'd like to explore!`,
        toolsUsed,
        cards: [],
        quickReplies: ['Find Spare Parts', 'Wholesale Enquiry'],
        confidence: 0.92,
        handoffSuggested: false,
      };
    }
    const listText = hist.orders
      .map(
        (o) =>
          `- **\`${o.referenceNumber}\`** · ${String(o.orderStatus).toUpperCase()} · ${o.items.map((i) => `${i.qty}× ${i.partNumber}`).join(', ')} (${o.hasQuoteItems ? 'Quote' : formatINR(o.total)})`
      )
      .join('\n');
    return {
      text: `Here are your recent orders, **${hist.customerName}**:\n\n${listText}\n\nLet me know if you want to track or reorder any item (I'll always confirm product and quantity before booking).`,
      toolsUsed,
      cards: [],
      quickReplies: ['Find Spare Parts', 'Contact Shop'],
      confidence: 0.95,
      handoffSuggested: false,
    };
  }

  // 2e. PANDU 2.0: Complaints & Payment Failure Escalation
  if (/(complaint|damaged|wrong part|refund|bad service|payment failed|money deducted|transaction failed|upi failed|dispute)/i.test(lower)) {
    toolsUsed.push('getShopInfo');
    const shop = await getShopInfo();
    conv.handoffRequested = true;
    conv.status = 'needs_human';
    conv.conversationState = 'HUMAN_HANDOFF';
    return {
      text: `I'm truly sorry you ran into this issue — we take complaints and payment concerns seriously. **Please note:** I never confirm a payment as successful without verified payment-provider confirmation.\n\nPlease contact **${shop.ownerName}** at **${shop.businessName}** right away so our team can resolve this quickly:\n\n- **Phone / WhatsApp:** ${shop.phone}\n- **Email:** ${shop.email}\n\nYou can also reply **Talk to Human** with your name and phone number for a priority callback.`,
      toolsUsed,
      cards: [],
      quickReplies: ['Talk to Human', 'Contact Shop'],
      confidence: 0.95,
      handoffSuggested: true,
    };
  }

  // 2f. PANDU 2.0: Initiate Order Booking Flow ("order this", "buy now", "book order", "place order")
  if (ctx.activeProductId && /^(order|order this|buy|buy now|book|book order|book this|place order|i want to order|i want to buy|order cheyali|ऑर्डर करें)/i.test(lower)) {
    toolsUsed.push('checkInventory', 'checkProductPrice');
    const [inv, price] = await Promise.all([
      checkInventory(ctx.activeProductId),
      checkProductPrice(ctx.activeProductId, 1, user),
    ]);
    if (inv.stockStatus === 'out_of_stock' || inv.stockQty === 0) {
      conv.conversationState = 'INVENTORY_CHECK';
      return {
        text: `I'm sorry — **${ctx.activeProductName}** (\`${ctx.activePartNumber}\`) is currently **out of stock (0 units)** and cannot be booked right now. I can check verified alternatives or raise a restock enquiry for our team.`,
        toolsUsed,
        cards: [],
        quickReplies: ['Related parts', 'Talk to Human'],
        confidence: 0.95,
        handoffSuggested: true,
      };
    }

    const qtyFromText = extractQuantity(rawText) || 0;
    const idemKey = `pandu-${conv.sessionId}-${ctx.activeProductId}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    ctx.pendingOrder = {
      idempotencyKey: idemKey,
      items: [
        {
          productId: ctx.activeProductId,
          productName: ctx.activeProductName || 'Spare Part',
          partNumber: ctx.activePartNumber || '',
          vehicleModel: ctx.vehicleModel,
          qty: qtyFromText,
          expectedUnitPrice: price.unitPrice,
          expectedStockQty: inv.stockQty,
        },
      ],
      customerName: user?.name || undefined,
      phone: user?.phone || undefined,
      email: user?.email || undefined,
      awaitingField: qtyFromText >= 1 ? 'customerName' : 'qty',
    };
    conv.conversationState = 'ORDER_COLLECTION';
    conv.context = ctx;
    conv.markModified('context');
    return {
      text: qtyFromText >= 1
        ? `Great! Starting an order for **${qtyFromText}× ${ctx.activeProductName}** (\`${ctx.activePartNumber}\`). Please share your **full name** to continue.`
        : `Great! I'll help you book **${ctx.activeProductName}** (\`${ctx.activePartNumber}\` — ${price.displayText}).\n\nHow many pieces would you like to order?`,
      toolsUsed,
      cards: [],
      quickReplies: qtyFromText >= 1 ? ['Cancel Order'] : ['1', '2', '5', 'Cancel Order'],
      confidence: 0.94,
      handoffSuggested: false,
    };
  }

  // 3. Pending quotation multi-turn flow
  if (ctx.pendingQuotation) {
    const pq = ctx.pendingQuotation;

    if (isCancellationMessage(rawText)) {
      ctx.pendingQuotation = null;
      conv.context = ctx;
      conv.markModified('context');
      return {
        text: 'No problem — I cancelled that quotation draft. Let me know whenever you need help with another spare part or enquiry.',
        toolsUsed: [],
        cards: [],
        quickReplies: ['Find Spare Parts', 'Contact Shop'],
        confidence: 0.95,
        handoffSuggested: false,
      };
    }

    const foundPhone = extractPhone(rawText);
    const foundEmail = extractEmail(rawText);
    const foundName = extractCustomerName(rawText);
    const foundQty = extractQuantity(rawText);

    if (foundPhone) pq.phone = foundPhone;
    if (foundEmail) pq.email = foundEmail;
    if (foundName) pq.customerName = foundName;
    if (pq.awaitingField === 'qty' && foundQty && pq.items[0]) {
      pq.items[0].qty = foundQty;
    }
    if (!pq.vehicleModel && normalized.vehicleHint) {
      pq.vehicleModel = normalized.variantHint || normalized.vehicleHint;
    }
    if (pq.awaitingField === 'customerName' && !pq.customerName && rawText.trim().length >= 2 && !foundPhone && !isConfirmationMessage(rawText)) {
      pq.customerName = rawText.trim().slice(0, 80);
    }

    // If user is logged in, prefill missing identity
    if (!pq.customerName && user?.name) pq.customerName = user.name;
    if (!pq.phone && user?.phone) pq.phone = user.phone;
    if (!pq.email && user?.email) pq.email = user.email;

    if (isConfirmationMessage(rawText) && pq.customerName && pq.phone && pq.items.length > 0 && pq.items[0].qty >= 1) {
      toolsUsed.push('createQuotationRequest');
      const created = await createQuotationRequest(
        {
          customerName: pq.customerName,
          phone: pq.phone,
          email: pq.email || '',
          companyName: pq.companyName,
          vehicleDetails: pq.vehicleModel,
          deliveryInfo: pq.deliveryInfo,
          items: pq.items.map((i) => ({ productId: i.productId, qty: i.qty })),
          confirmed: true,
        },
        { user, sessionId: conv.sessionId }
      );

      ctx.pendingQuotation = null;
      conv.context = ctx;
      conv.markModified('context');

      if (created.created) {
        conv.quotationsCreatedCount = (conv.quotationsCreatedCount || 0) + 1;
        conv.conversationState = 'WHOLESALE_ENQUIRY';
        return {
          text: `Your wholesale quotation request has been submitted!\n\n- **Reference Number:** \`${created.referenceNumber}\`\n- **Status:** Pending Review\n- **Items:** ${pq.items.map((i) => `${i.qty}× ${i.productName} (${i.partNumber})`).join(', ')}\n\nOur team at Royal Manoj Agencies will review current availability and wholesale pricing and contact you. You can track this anytime using \`${created.referenceNumber}\`.`,
          toolsUsed,
          cards: [],
          quickReplies: ['Track My Order', 'Find Spare Parts', 'Contact Shop'],
          confidence: 0.98,
          handoffSuggested: false,
        };
      }
      return {
        text: created.message || 'Could not submit quotation request. Please check your details and try again.',
        toolsUsed,
        cards: [],
        quickReplies: ['Contact Shop'],
        confidence: 0.6,
        handoffSuggested: true,
      };
    }

    // Ask for remaining missing detail
    if (!pq.items[0]?.qty) {
      pq.awaitingField = 'qty';
      conv.context = ctx;
      conv.markModified('context');
      return {
        text: `How many units of **${pq.items[0]?.productName}** do you need for the quotation?`,
        toolsUsed,
        cards: [],
        quickReplies: ['10 units', '25 units', '100 units', 'Cancel'],
        confidence: 0.9,
        handoffSuggested: false,
      };
    }
    if (!pq.customerName) {
      pq.awaitingField = 'customerName';
      conv.context = ctx;
      conv.markModified('context');
      return {
        text: `Got it — **${pq.items[0].qty}× ${pq.items[0].productName}**. Please share your **name** (and optional workshop/company name) for the quotation.`,
        toolsUsed,
        cards: [],
        quickReplies: ['Cancel'],
        confidence: 0.9,
        handoffSuggested: false,
      };
    }
    if (!pq.phone) {
      pq.awaitingField = 'contact';
      conv.context = ctx;
      conv.markModified('context');
      return {
        text: `Thanks, ${pq.customerName}. Please share your **phone / WhatsApp number** (and optional email) so our team can send your quotation.`,
        toolsUsed,
        cards: [],
        quickReplies: ['Cancel'],
        confidence: 0.9,
        handoffSuggested: false,
      };
    }

    pq.awaitingField = 'confirm';
    conv.context = ctx;
    conv.markModified('context');
    return {
      text: `Please confirm these wholesale quotation details before I submit:\n\n- **Customer:** ${pq.customerName}\n- **Phone:** ${pq.phone}${pq.email ? `\n- **Email:** ${pq.email}` : ''}${pq.vehicleModel ? `\n- **Vehicle:** ${pq.vehicleModel}` : ''}\n- **Items:** ${pq.items.map((i) => `${i.qty}× ${i.productName} (${i.partNumber})`).join(', ')}\n\nReply **Confirm** to submit your quotation request, or **Cancel** to abort.`,
      toolsUsed,
      cards: [],
      quickReplies: ['Confirm', 'Cancel'],
      confidence: 0.95,
      handoffSuggested: false,
    };
  }

  // 4. Pending handoff contact collection
  if (ctx.awaitingClarification === 'handoff_contact') {
    if (isCancellationMessage(rawText)) {
      ctx.awaitingClarification = null;
      conv.context = ctx;
      conv.markModified('context');
      return {
        text: 'Okay, I cancelled the callback request. Feel free to ask another question anytime.',
        toolsUsed: [],
        cards: [],
        quickReplies: ['Find Spare Parts', 'Contact Shop'],
        confidence: 0.9,
        handoffSuggested: false,
      };
    }
    const phone = extractPhone(rawText);
    const name = extractCustomerName(rawText) || user?.name || '';
    if (phone && name) {
      toolsUsed.push('createSupportEnquiry');
      const res = await createSupportEnquiry(
        {
          customerName: name,
          phone,
          email: extractEmail(rawText) || user?.email,
          message: `Callback requested via PANDU. Last part discussed: ${ctx.activeProductName || 'General enquiry'}.`,
          partNumber: ctx.activePartNumber,
        },
        { user, sessionId: conv.sessionId }
      );
      ctx.awaitingClarification = null;
      conv.handoffRequested = true;
      conv.status = 'needs_human';
      conv.context = ctx;
      conv.markModified('context');
      if (res.created) {
        return {
          text: `Done! I raised a human support request (**\`${res.referenceNumber}\`**) for **${name}** (${phone}). Our team at Royal Manoj Agencies will follow up shortly.`,
          toolsUsed,
          cards: [],
          quickReplies: ['Find Spare Parts', 'Contact Shop'],
          confidence: 0.95,
          handoffSuggested: false,
        };
      }
    }
    const shop = await getShopInfo();
    return {
      text: `To raise a callback request, please share your **name and 10-digit phone number** (e.g. \`My name is Ramesh, 9876543210\`), or reach us directly at **${shop.phone}**.`,
      toolsUsed: ['getShopInfo'],
      cards: [],
      quickReplies: ['Cancel'],
      confidence: 0.85,
      handoffSuggested: true,
    };
  }

  // 5. Pending order/quotation tracking verification
  if (ctx.awaitingClarification === 'tracking_contact' && ctx.pendingTrackingRef) {
    const email = extractEmail(rawText);
    const phone = extractPhone(rawText);
    const verifier = email || phone || rawText.trim();
    toolsUsed.push('trackOrderOrQuotation');
    const tracked = await trackOrderOrQuotation(ctx.pendingTrackingRef, verifier, user);
    if (!tracked.needsContact) {
      ctx.awaitingClarification = null;
      ctx.pendingTrackingRef = undefined;
      conv.context = ctx;
      conv.markModified('context');
    }
    return formatTrackingReply(tracked, toolsUsed);
  }

  // 6. Explicit human support / handoff intent
  if (/(talk to (a )?human|real person|speak to (owner|staff|someone|manoj|agent)|call me back|human support|support enquiry|customer care|callback)/i.test(lower)) {
    toolsUsed.push('getShopInfo');
    const shop = await getShopInfo();
    conv.handoffRequested = true;
    conv.status = 'needs_human';
    ctx.awaitingClarification = 'handoff_contact';
    conv.context = ctx;
    conv.markModified('context');
    return {
      text: `Of course! You can reach **${shop.ownerName}** at **${shop.businessName}** directly:\n\n- **Phone / WhatsApp:** ${shop.phone}\n- **Email:** ${shop.email}\n- **Location:** [Open Google Maps](${shop.googleMapsUrl})\n\nOr reply with your **name and phone number** and I'll log a support callback request for our team right away.`,
      toolsUsed,
      cards: [],
      quickReplies: ['Cancel'],
      confidence: 0.95,
      handoffSuggested: true,
    };
  }

  // 7. Quick action / Order tracking intent
  const refInText = extractReferenceNumber(rawText);
  if (refInText || /(track\s+(my\s+)?order|order\s+status|quotation\s+status|track\s+quote|order\s+ekkada|my\s+order)/i.test(lower)) {
    if (!refInText) {
      return {
        text: 'Sure! Please share your **order or quotation reference number** (for example `ORD-...` or `QT-...`) along with your phone number or email so I can check the live status.',
        toolsUsed: [],
        cards: [],
        quickReplies: ['Contact Shop', 'Find Spare Parts'],
        confidence: 0.9,
        handoffSuggested: false,
      };
    }
    const verifier = extractEmail(rawText) || extractPhone(rawText) || '';
    toolsUsed.push('trackOrderOrQuotation');
    const tracked = await trackOrderOrQuotation(refInText, verifier, user);
    if (tracked.needsContact) {
      ctx.awaitingClarification = 'tracking_contact';
      ctx.pendingTrackingRef = refInText;
      conv.context = ctx;
      conv.markModified('context');
    }
    return formatTrackingReply(tracked, toolsUsed);
  }

  // 8. Shop info / contact / hours / location / return / payment / delivery policies
  const isShopQuery =
    /(contact\s+shop|shop\s+(info|details|location|address|timing|hours|open|closed|holiday)|where\s+is\s+(the\s+|your\s+)?shop|phone\s+number|whatsapp|email\s+address|map\s+link|google\s+map|owner|proprietor|manoj|return\s+policy|refund|delivery\s+(available|time|charges|timeline)|payment\s+(option|method|mode|upi|cod)|ekkada|ekada|dukaan|number\s+ivvandi|opening\s+hours|working\s+hours|షాప్|ఎక్కడ|అడ్రస్|లొకేషన్|ఫోన్|నెంబర్|దగ్గర.*ఎక్కడ|दुकान|कहाँ|कहा|लोकेशन|पता|फोन|नंबर)/i.test(
      lower
    );
  if (isShopQuery && extractPartNumberCandidates(rawText).length === 0) {
    toolsUsed.push('getShopInfo');
    const shop = await getShopInfo();

    // Check KB for specific policies like returns/holidays/delivery/payment
    if (/(return|refund|holiday|delivery|payment|upi|cod|discount|timing|hours|open)/i.test(lower)) {
      toolsUsed.push('searchKnowledgeBase');
      const kbHits = await searchKnowledgeBase(rawText, { limit: 2 });
      const kbSnippet = kbHits.length > 0 ? `\n\n**From our knowledge base:**\n${kbHits[0].content}` : '';
      return {
        text: `Here is what is verified for **${shop.businessName}**:\n\n- **Opening Hours:** ${shop.workingHours}\n- **Phone / WhatsApp:** ${shop.phone}\n- **Email:** ${shop.email}\n- **Map:** [Open Location](${shop.googleMapsUrl}) (${shop.coordinates})${kbSnippet}\n\nNote: For holidays, exact delivery timelines, payment modes, or return terms not explicitly configured here, please confirm directly with our team so we never give inaccurate promises.`,
        toolsUsed,
        cards: [],
        quickReplies: ['Talk to Human', 'Find Spare Parts', 'Wholesale Enquiry'],
        confidence: 0.88,
        handoffSuggested: false,
      };
    }

    const shopReplyText = localizedPrefix(
      lang,
      `**${shop.businessName}** (Proprietor: **${shop.ownerName}**)\n\n- **Phone / WhatsApp:** ${shop.phone}\n- **Email:** ${shop.email}\n- **Location Pin:** [Open Google Maps](${shop.googleMapsUrl})\n- **Coordinates:** \`${shop.coordinates}\`\n- **Hours:** ${shop.workingHours}\n\nWe supply Mahindra Bolero/Pickup, Eicher commercial trucks, heavy trucks, and lorry spare parts (wholesale & retail).`,
      `**${shop.businessName}** (Owner: **${shop.ownerName}**)\n\n- **Phone / WhatsApp:** ${shop.phone}\n- **Email:** ${shop.email}\n- **Location:** [Google Maps lo chudandi](${shop.googleMapsUrl})\n- **Coordinates:** \`${shop.coordinates}\`\n\nBolero, Eicher, mariyu heavy lorry spare parts wholesale & retail dorukutayi.`,
      `**${shop.businessName}** (యజమాని: **${shop.ownerName}**)\n\n- **ఫోన్ / వాట్సాప్:** ${shop.phone}\n- **ఈమెయిల్:** ${shop.email}\n- **లొకేషన్:** [గూగుల్ మ్యాప్స్‌లో చూడండి](${shop.googleMapsUrl})\n- **కోఆర్డినేట్స్:** \`${shop.coordinates}\`\n\nమా దగ్గర మహీంద్రా బొలెరో/పికప్, ఐషర్ ట్రక్కులు, హెవీ లారీ స్పేర్ పార్ట్స్ హోల్‌సేల్ & రిటైల్‌లో దొరుకుతాయి.`,
      `**${shop.businessName}** (प्रोपराइटर: **${shop.ownerName}**)\n\n- **फोन / व्हाट्सएप:** ${shop.phone}\n- **ईमेल:** ${shop.email}\n- **लोकेशन:** [गूगल मैप्स में देखें](${shop.googleMapsUrl})\n- **कोऑर्डिनेट्स:** \`${shop.coordinates}\`\n\nहमारे पास महिंद्रा बोलेरो/पिकअप, आयशर ट्रक और हेवी लॉरी के स्पेयर पार्ट्स थोक और रिटेल में उपलब्ध हैं।`
    );

    return {
      text: shopReplyText,
      toolsUsed,
      cards: [],
      quickReplies:
        lang === 'te'
          ? ['స్పేర్ పార్ట్స్ వెతకండి', 'హోల్‌సేల్ ధర కోసం అడగండి', 'మా టీమ్‌తో మాట్లాడండి']
          : lang === 'hi'
            ? ['स्पेयर पार्ट्स खोजें', 'थोक मूल्य पूछें', 'हमारी टीम से बात करें']
            : ['Find Spare Parts', 'Wholesale Enquiry', 'Talk to Human'],
      confidence: 0.96,
      handoffSuggested: false,
    };
  }

  // 9. Quick action helper prompts (exact chip matches only so full questions hit live DB!)
  if (/^(find spare parts|స్పేర్ పార్ట్స్ వెతకండి|स्पेयर पार्ट्स खोजें)$/i.test(lower)) {
    return {
      text: localizedPrefix(
        lang,
        'Tell me the **part name or OEM number** and your **vehicle model** — for example:\n- "Bolero Pickup clutch plate"\n- "Eicher oil filter"\n- "Heavy lorry brake drum"\n- "ENG-ASM-001"',
        'Mee vehicle model mariyu part peru / OEM number cheppandi — udaharana:\n- "Bolero Pickup clutch plate"\n- "Eicher oil filter"\n- "ENG-ASM-001"',
        'మీ వెహికల్ మోడల్ మరియు కావలసిన **పార్ట్ పేరు లేదా OEM నంబర్** చెప్పండి:\n- "బొలెరో పికప్ క్లచ్ ప్లేట్"\n- "ఐషర్ ఆయిల్ ఫిల్టర్"\n- "ENG-ASM-001"',
        'अपनी गाड़ी का मॉडल और **पार्ट नाम या OEM नंबर** बताइए:\n- "बोलेरो पिकअप क्लच प्लेट"\n- "आयशर ऑयल फिल्टर"\n- "ENG-ASM-001"'
      ),
      toolsUsed: [],
      cards: [],
      quickReplies:
        lang === 'te'
          ? ['బొలెరో పికప్ క్లచ్ ప్లేట్', 'ఐషర్ ఆయిల్ ఫిల్టర్', 'బ్రేక్ షూ ధర']
          : lang === 'hi'
            ? ['बोलेरो पिकअप क्लच प्लेट', 'आयशर ऑयल फिल्टर', 'ब्रेक शू कीमत']
            : ['Bolero Pickup clutch plate', 'Eicher oil filter', 'Brake drum price'],
      confidence: 0.95,
      handoffSuggested: false,
    };
  }
  if (/^(check availability|ఈ పార్ట్ స్టాక్‌లో ఉందో లేదో చూడండి|उपलब्धता जांचें)$/i.test(lower)) {
    return {
      text: localizedPrefix(
        lang,
        'Which spare part would you like me to check live stock for? Share the **part name** or **part number** (e.g. `GBX-CLT-005` or "Bolero brake shoe").',
        'Ye part stock lo undo ledo check cheyyali? Part peru leda part number (`GBX-CLT-005`) cheppandi.',
        'ఏ స్పేర్ పార్ట్ స్టాక్ చెక్ చేయాలి? **పార్ట్ పేరు** లేదా **పార్ట్ నంబర్** (ఉదా. `GBX-CLT-005` లేదా "బొలెరో బ్రేక్ షూ") చెప్పండి.',
        'आप किस पार्ट का स्टॉक जांचना चाहते हैं? **पार्ट का नाम** या **पार्ट नंबर** (जैसे `GBX-CLT-005` या "बोलेरो ब्रेक शू") लिखें।'
      ),
      toolsUsed: [],
      cards: [],
      quickReplies: ['GBX-CLT-005', 'FLT-SRV-009', 'BRK-DRM-003'],
      confidence: 0.95,
      handoffSuggested: false,
    };
  }
  if (/^(wholesale enquiry|హోల్‌సేల్ ధర కోసం అడగండి|थोक मूल्य पूछें|హోల్‌సేల్ ధర ఎంత ఇస్తారు\??|थोक में कितनी कीमत मिलेगी\??|do you offer wholesale pricing\??)$/i.test(lower)) {
    toolsUsed.push('searchKnowledgeBase');
    return {
      text: localizedPrefix(
        lang,
        'I can raise a wholesale quotation request right here! Tell me:\n1. **Part name or number** (e.g., Eicher oil filter)\n2. **Required quantity** (e.g., 100 units)\n\nFor example: *"I need 100 Eicher oil filters"*.',
        'Nenu ikkade wholesale quotation request pettagalanu! Meeku kavalisina:\n1. **Part peru / number**\n2. **Enni units kavali (Qty)**\n\nUdaharana: *"Naku 50 oil filters kavali"*.',
        'నేను ఇక్కడే హోల్‌సేల్ కొటేషన్ రిక్వెస్ట్ పెడతాను! మీకు కావలసిన:\n1. **పార్ట్ పేరు లేదా నంబర్** (ఉదా. ఐషర్ ఆయిల్ ఫిల్టర్)\n2. **ఎన్ని కావాలి (Qty)** (ఉదా. 50 ఆయిల్ ఫిల్టర్లు)\n\nఉదాహరణకు: *"నాకు 50 ఆయిల్ ఫిల్టర్లు కావాలి"*.',
        'मैं यहीं आपका थोक कोटेशन अनुरोध बना सकता हूँ! कृपया बताएं:\n1. **पार्ट का नाम या नंबर** (जैसे आयशर ऑयल फिल्टर)\n2. **मात्रा (Qty)** (जैसे 50 ऑयल फिल्टर)\n\nउदाहरण: *"मुझे 50 ऑयल फिल्टर चाहिए"*।'
      ),
      toolsUsed,
      cards: [],
      quickReplies:
        lang === 'te'
          ? ['నాకు 50 ఆయిల్ ఫిల్టర్లు కావాలి', '20 బొలెరో క్లచ్ ప్లేట్లు', 'షాప్‌ను సంప్రదించండి']
          : lang === 'hi'
            ? ['मुझे 50 ऑयल फिल्टर चाहिए', '20 बोलेरो क्लच प्लेट', 'दुकान से संपर्क करें']
            : ['I need 50 Eicher oil filters', '20 Bolero clutch plates', 'Contact Shop'],
      confidence: 0.95,
      handoffSuggested: false,
    };
  }

  // 10. Context follow-up: e.g. user said "Pickup" or "MaxiTruck" or "2022" or "Yes check price" or "Related parts"
  let effectiveQuery = rawText;
  let vehicleModelFilter = normalized.vehicleHint || ctx.vehicleModel;
  let variantFilter = normalized.variantHint || ctx.variant;
  const detectedYear = extractModelYear(rawText);
  if (detectedYear) {
    ctx.vehicleYear = detectedYear;
  }

  const isYearOnlyFollowup =
    Boolean(detectedYear) &&
    rawText.trim().split(/\s+/).length <= 3 &&
    Boolean(ctx.activeQuery);

  const isShortVariantFollowup =
    ctx.awaitingClarification === 'vehicle_variant' &&
    rawText.trim().split(/\s+/).length <= 4 &&
    (Boolean(normalized.variantHint) || Boolean(detectedYear) || /pickup|maxitruck|camper|2049|2059|3015|tipper|6.?wheel|10.?wheel|12.?wheel|14.?wheel|fb|city/i.test(lower));

  if (isYearOnlyFollowup && ctx.activeQuery) {
    effectiveQuery = ctx.activeQuery;
    ctx.awaitingClarification = null;
    conv.context = ctx;
    conv.markModified('context');
  } else if (isShortVariantFollowup && ctx.activeQuery) {
    variantFilter = normalized.variantHint || (detectedYear ? ctx.variant : rawText.trim());
    effectiveQuery = `${ctx.activeQuery} ${rawText}`;
    ctx.variant = variantFilter;
    ctx.awaitingClarification = null;
    conv.context = ctx;
    conv.markModified('context');
  }

  // Follow-up about the active product (e.g. "price?", "stock?", "is it compatible with Eicher?", "related parts?")
  if (ctx.activeProductId) {
    if (/^(what is (its|the) |check )?(related|similar|other compatible|alternative)/i.test(lower)) {
      toolsUsed.push('getRelatedProducts');
      const rel = await getRelatedProducts(ctx.activeProductId, 4);
      if (rel.related.length > 0) {
        for (const r of rel.related.slice(0, 3)) {
          cards.push({
            productId: r.productId,
            slug: r.slug,
            name: r.name,
            partNumber: r.partNumber,
            brand: r.brand,
            priceText: r.priceText,
            stockStatus: r.stockStatus,
            stockLabel: r.stockLabel,
            stockQty: r.stockQty,
            imageUrl: r.imageUrl,
            minOrderQty: r.minOrderQty,
          });
        }
        return {
          text: `Here are verified related parts connected to **${ctx.activeProductName}** in our catalog:`,
          toolsUsed,
          cards,
          quickReplies: ['Wholesale Enquiry', 'Contact Shop'],
          confidence: 0.88,
          handoffSuggested: false,
        };
      }
    }

    const isCompatFollowup =
      /(fit|compatible|compatibility|suitable|work with|support).*(bolero|eicher|lorry|truck|pickup|camper|maxitruck|2049|2059|3015|tipper)/i.test(
        lower
      ) && !extractPartNumberCandidates(rawText).length;

    if (isCompatFollowup && normalized.vehicleHint) {
      toolsUsed.push('checkVehicleCompatibility');
      const compat = await checkVehicleCompatibility(
        ctx.activeProductId,
        normalized.vehicleHint,
        normalized.variantHint
      );
      return {
        text: compat.message,
        toolsUsed,
        cards: [],
        quickReplies: ['Check Availability', 'Wholesale Enquiry', 'Contact Shop'],
        confidence: compat.verified ? 0.9 : 0.65,
        handoffSuggested: !compat.verified || compat.compatible === false,
      };
    }

    const isPriceOnlyFollowup =
      /^(price|rate|cost|dhara|entha|price entha|how much|kitna|wholesale price|what is (its|the) price|ధర ఎంత|దీని ధర ఎంత|कीमत कितनी है|इसका दाम क्या है)\??$/i.test(lower);
    const isStockOnlyFollowup =
      /^(stock|availability|available|is it available|is (this|it)( part)? (in stock|available)|stock unda|undi|in stock|check stock|ఈ పార్ట్ స్టాక్‌లో ఉందా|స్టాక్‌లో ఉందా|ఉందా|क्या यह पार्ट स्टॉक में उपलब्ध है|स्टॉक में है|उपलब्ध है)[?.। ]*$/i.test(lower);

    if (isPriceOnlyFollowup || isStockOnlyFollowup) {
      toolsUsed.push('checkInventory', 'checkProductPrice');
      const [inv, price] = await Promise.all([
        checkInventory(ctx.activeProductId),
        checkProductPrice(ctx.activeProductId, 1, user),
      ]);
      return {
        text: localizedPrefix(
          lang,
          `Live check for **${ctx.activeProductName}** (\`${ctx.activePartNumber}\`):\n\n- **Price:** ${price.displayText}\n- **Availability:** ${inv.availabilityMessage}${inv.lastUpdatedAt ? `\n- **Last updated:** ${new Date(inv.lastUpdatedAt).toLocaleDateString('en-IN')}` : ''}\n\nWould you like a wholesale quotation for this part?`,
          `**${ctx.activeProductName}** (\`${ctx.activePartNumber}\`) live check:\n\n- **Price:** ${price.displayText}\n- **Stock:** ${inv.availabilityMessage}\n\nWholesale quotation kavala?`,
          `**${ctx.activeProductName}** (\`${ctx.activePartNumber}\`) లైవ్ వివరాలు:\n\n- **ధర:** ${price.displayText}\n- **స్టాక్:** ${inv.availabilityMessage}\n\nఈ పార్ట్‌కు హోల్‌సేల్ కొటేషన్ కావాలా?`,
          `**${ctx.activeProductName}** (\`${ctx.activePartNumber}\`) की लाइव जानकारी:\n\n- **कीमत:** ${price.displayText}\n- **स्टॉक:** ${inv.availabilityMessage}\n\nक्या आपको इस पार्ट का थोक कोटेशन चाहिए?`
        ),
        toolsUsed,
        cards: [],
        quickReplies:
          lang === 'te'
            ? ['హోల్‌సేల్ ధర కోసం అడగండి', 'షాప్‌ను సంప్రదించండి']
            : lang === 'hi'
              ? ['थोक मूल्य पूछें', 'दुकान से संपर्क करें']
              : ['Wholesale Enquiry', 'Related parts', 'Contact Shop'],
        confidence: 0.94,
        handoffSuggested: false,
      };
    }
  }

  // 11. Detect obvious unrelated questions (weather, cricket, recipes, coding, jokes, etc.)
  const isClearlyUnrelated =
    /\b(weather|cricket|score|movie|song|recipe|cook|biryani|joke|poem|essay|homework|math|bitcoin|stock market|president|prime minister|football|game|capital of|write python|write code|javascript tutorial)\b/i.test(
      lower
    ) && !/(bolero|eicher|lorry|truck|clutch|brake|filter|engine|spare|part|oil|radiator|wheel)/i.test(lower);

  if (isClearlyUnrelated) {
    return {
      text: "I'm **PANDU**, specialized only in commercial automobile spare parts for Mahindra Bolero, Eicher trucks, and heavy lorries at Royal Manoj Agencies. I can't help with unrelated topics — ask me about spare parts, OEM numbers, availability, compatibility, or wholesale quotations!",
      toolsUsed: [],
      cards: [],
      quickReplies: ['Find Spare Parts', 'Check Availability', 'Contact Shop'],
      confidence: 0.92,
      handoffSuggested: false,
    };
  }

  // 12. Wholesale bulk intent check (English / Telugu / Hindi)
  const qty = extractQuantity(rawText);
  const isWholesaleIntent =
    /(wholesale|bulk|quotation|quote|rfq|order\s+\d+|i need\s+\d+|kavali\s+\d+|\d+\s+pcs|\d+\s+units|\d+\s+nos|\d+\s+eicher|\d+\s+bolero|నాకు\s+\d+|హోల్‌సేల్|హోల్సేల్|मुझे\s+\d+|थोक|होलसेल)/i.test(
      lower
    ) && qty !== null && qty >= 5;

  // 13. Run live catalog search + inventory + pricing
  const explicitPartNumbers = extractPartNumberCandidates(rawText);
  const isCompatibilityQuestion =
    /(compatible|compatibility|fit|fits|suit|suitable|support|work with|సరిపోతుందా|ఫిట్|फिट|सही)/i.test(lower) &&
    Boolean(normalized.vehicleHint);

  const hasPartOrVehicleSignal =
    normalized.tokens.length > 0 ||
    Boolean(normalized.vehicleHint) ||
    explicitPartNumbers.length > 0;

  if (hasPartOrVehicleSignal) {
    toolsUsed.push('searchProducts');
    // For explicit compatibility checks naming a part number (e.g. "Is FLT-SRV-009 compatible with Bolero?"),
    // locate the part first WITHOUT filtering by the queried vehicle so we can accurately report incompatibility!
    let searchRes = await searchProducts(effectiveQuery, {
      vehicleModel: isCompatibilityQuestion && explicitPartNumbers.length > 0 ? undefined : vehicleModelFilter,
      skipAutoVehicleFilter: isCompatibilityQuestion && explicitPartNumbers.length > 0,
      sessionId: conv.sessionId,
      user,
      limit: 5,
    });

    // If a stale vehicle filter from an earlier turn yielded 0 results for a brand-new part query
    // (e.g. asking about Bolero clutch, then asking "50 oil filters"), retry across ALL vehicles!
    if (searchRes.count === 0 && !normalized.vehicleHint && vehicleModelFilter) {
      searchRes = await searchProducts(effectiveQuery, {
        vehicleModel: undefined,
        skipAutoVehicleFilter: true,
        sessionId: conv.sessionId,
        user,
        limit: 5,
      });
      if (searchRes.count > 0) {
        vehicleModelFilter = undefined;
      }
    }

    if (searchRes.count > 0) {
      const top = searchRes.matches[0];
      ctx.vehicleModel = vehicleModelFilter || ctx.vehicleModel;
      ctx.activeQuery = effectiveQuery;
      ctx.activeProductId = top.productId;
      ctx.activeProductName = top.name;
      ctx.activePartNumber = top.partNumber;
      ctx.lastMatchedProductIds = searchRes.matches.map((m) => m.productId);

      // Compatibility explicit query?
      if (/(compatible|fit|suit|suitable|support|సరిపోతుందా|ఫిట్|फिट)/i.test(lower) && normalized.vehicleHint) {
        toolsUsed.push('checkVehicleCompatibility');
        const compat = await checkVehicleCompatibility(
          top.productId,
          normalized.vehicleHint,
          variantFilter
        );
        conv.context = ctx;
        conv.markModified('context');
        return {
          text: `${compat.message}\n\n- **Price:** ${top.priceText}\n- **Availability:** ${top.stockLabel}`,
          toolsUsed,
          cards: searchRes.cards.slice(0, 1),
          quickReplies: ['Wholesale Enquiry', 'Check Availability', 'Contact Shop'],
          confidence: 0.9,
          handoffSuggested: compat.compatible === false,
        };
      }

      // Wholesale RFQ initiation
      if (isWholesaleIntent && qty) {
        toolsUsed.push('checkInventory', 'checkProductPrice');
        const [inv, price] = await Promise.all([
          checkInventory(top.productId),
          checkProductPrice(top.productId, qty, user),
        ]);

        ctx.pendingQuotation = {
          items: [
            {
              productId: top.productId,
              productName: top.name,
              partNumber: top.partNumber,
              qty,
            },
          ],
          vehicleModel: vehicleModelFilter || top.compatibleVehicles[0] || '',
          customerName: user?.name || undefined,
          phone: user?.phone || undefined,
          email: user?.email || undefined,
          awaitingField: user?.name && user?.phone ? 'confirm' : user?.name ? 'contact' : 'customerName',
        };
        conv.context = ctx;
        conv.markModified('context');

        const nextPrompt =
          ctx.pendingQuotation.awaitingField === 'confirm'
            ? localizedPrefix(
                lang,
                `Reply **Confirm** to submit this wholesale quotation request right now, or **Cancel** to edit.`,
                `Confirm cheyyadaniki **Confirm** ani reply ivvandi, leda **Cancel** anandi.`,
                `ఈ హోల్‌సేల్ కొటేషన్ రిక్వెస్ట్ పంపడానికి **Confirm** అని రిప్లై ఇవ్వండి, లేదా మార్చడానికి **Cancel** అని పంపండి.`,
                `यह थोक कोटेशन अनुरोध भेजने के लिए **Confirm** लिखें, या रद्द करने के लिए **Cancel** लिखें।`
              )
            : ctx.pendingQuotation.awaitingField === 'contact'
              ? localizedPrefix(
                  lang,
                  `Please share your **phone / WhatsApp number** (and optional email) to prepare the quotation request.`,
                  `Quotation kosam mee **phone / WhatsApp number** cheppandi.`,
                  `కొటేషన్ రిక్వెస్ట్ కోసం మీ **ఫోన్ / వాట్సాప్ నంబర్** చెప్పండి.`,
                  `कोटेशन अनुरोध के लिए कृपया अपना **फोन / व्हाट्सएप नंबर** बताएं।`
                )
              : localizedPrefix(
                  lang,
                  `Please share your **name** (and optional workshop/company name) so I can prepare the quotation request for **${qty} units**.`,
                  `**${qty} units** quotation kosam mee **peru** (workshop/company peru optional) cheppandi.`,
                  `**${qty} యూనిట్ల** కొటేషన్ రిక్వెస్ట్ కోసం మీ **పేరు** (వర్క్‌షాప్/షాప్ పేరు ఐచ్ఛికం) చెప్పండి.`,
                  `**${qty} यूनिट** के कोटेशन अनुरोध के लिए कृपया अपना **नाम** (वर्कशॉप/व्यवसाय का नाम वैकल्पिक) बताएं।`
                );

        return {
          text: localizedPrefix(
            lang,
            `Great — I matched **${top.name}** (\`${top.partNumber}\`) for your bulk enquiry of **${qty} units**:\n\n- **Live Pricing:** ${price.displayText}\n- **Live Stock:** ${inv.availabilityMessage}\n\n${nextPrompt}`,
            `Super — mee **${qty} units** bulk enquiry kosam **${top.name}** (\`${top.partNumber}\`) match ayyindi:\n\n- **Live Price:** ${price.displayText}\n- **Live Stock:** ${inv.availabilityMessage}\n\n${nextPrompt}`,
            `మీ **${qty} యూనిట్ల** బల్క్ ఎన్క్వైరీకి **${top.name}** (\`${top.partNumber}\`) మ్యాచ్ అయింది:\n\n- **లైవ్ ధర:** ${price.displayText}\n- **లైవ్ స్టాక్:** ${inv.availabilityMessage}\n\n${nextPrompt}`,
            `आपके **${qty} यूनिट** के थोक अनुरोध के लिए **${top.name}** (\`${top.partNumber}\`) मिला है:\n\n- **लाइव कीमत:** ${price.displayText}\n- **लाइव स्टॉक:** ${inv.availabilityMessage}\n\n${nextPrompt}`
          ),
          toolsUsed,
          cards: [searchRes.cards[0]],
          quickReplies:
            ctx.pendingQuotation.awaitingField === 'confirm' ? ['Confirm', 'Cancel'] : ['Cancel'],
          confidence: 0.92,
          handoffSuggested: false,
        };
      }

      // Ambiguous multi-match handling when user gave a broad part query without vehicle/variant
      const isGenericPartQuery =
        !normalized.vehicleHint &&
        searchRes.count > 1 &&
        extractPartNumberCandidates(rawText).length === 0 &&
        searchRes.matches[0].matchScore - searchRes.matches[1].matchScore <= 12;

      if (isGenericPartQuery) {
        ctx.awaitingClarification = 'vehicle_variant';
        conv.context = ctx;
        conv.markModified('context');
        return {
          text: localizedPrefix(
            lang,
            `I found **${searchRes.count} matching items** in our catalog. Which vehicle model/variant do you need (Bolero Pickup, Eicher truck, or heavy lorry) so I can confirm the exact fit?`,
            `Catalog lo **${searchRes.count} matching parts** dorikayi. Exact fit kosam mee vehicle model (Bolero Pickup, Eicher, leda heavy lorry) cheppandi?`,
            `మన కేటలాగ్‌లో **${searchRes.count} మ్యాచింగ్ పార్ట్స్** ఉన్నాయి. ఖచ్చితమైన ఫిట్ కోసం మీ వాహన మోడల్ (బొలెరో పికప్, ఐషర్ లేదా హెవీ లారీ) చెప్పగలరా?`,
            `कैटलॉग में **${searchRes.count} मैचिंग पार्ट्स** मिले हैं। सही फिटिंग के लिए आपका वाहन मॉडल (बोलेरो पिकअप, आयशर या हेवी लॉरी) बताइए।`
          ),
          toolsUsed,
          cards: searchRes.cards.slice(0, 3),
          quickReplies: ['Bolero Pickup', 'Eicher Pro 2059XP', 'Heavy Lorry'],
          confidence: 0.82,
          handoffSuggested: false,
        };
      }

      // Single strong match — fetch fresh full details + inventory + price
      toolsUsed.push('getProductDetails', 'checkInventory', 'checkProductPrice');
      const [details, inv, price] = await Promise.all([
        getProductDetails(top.productId, user),
        checkInventory(top.productId),
        checkProductPrice(top.productId, qty || 1, user),
      ]);

      // Ask variant clarification when user asked e.g. "Bolero clutch plate" without specifying variant
      const askedForVariantClarification =
        Boolean(normalized.vehicleHint) && !variantFilter && !extractPartNumberCandidates(rawText).length && /(bolero|eicher|lorry|truck)/i.test(rawText);

      if (askedForVariantClarification) {
        ctx.awaitingClarification = 'vehicle_variant';
      } else {
        ctx.awaitingClarification = null;
      }
      conv.context = ctx;
      conv.markModified('context');

      const compatLine =
        details.found && details.compatibility && details.compatibility.length > 0
          ? details.compatibility.map((c) => c.vehicleName).join(', ')
          : 'Not mapped yet — verify with VIN/sample';

      const stockNote =
        inv.stockStatus === 'out_of_stock'
          ? `**Out of Stock (0 units)** — ask us for restock timeline.`
          : inv.stockStatus === 'on_request'
            ? `**Availability on Request** (exact live stock qty not configured yet).`
            : `**${inv.stockLabel}**`;

      const heading = localizedPrefix(
        lang,
        `I found a matching spare part:`,
        `Meeku saripoye spare part dorikindi:`,
        `మీకు సరిపోయే స్పేర్ పార్ట్ దొరికింది:`,
        `मुझे मिलता-जुलता स्पेयर पार्ट मिला है:`
      );

      const variantAsk = askedForVariantClarification
        ? localizedPrefix(
            lang,
            `\n\n*Which exact variant is your vehicle (for example ${normalized.vehicleHint === 'bolero' ? 'Bolero Pik-Up FB / MaxiTruck / Camper' : normalized.vehicleHint === 'eicher' ? 'Pro 2049 / 2059XP / 3015' : '6-Wheeler / 10-Wheeler Tipper / 12-Wheeler'})? Share it to confirm fitment.*`,
            `\n\n*Mee vehicle exact variant cheppandi (${normalized.vehicleHint === 'bolero' ? 'Pik-Up FB / MaxiTruck / Camper' : normalized.vehicleHint === 'eicher' ? 'Pro 2049 / 2059XP / 3015' : '6-Wheeler / 10-Wheeler Tipper'}) — exact fit confirm chestanu.*`,
            `\n\n*మీ వెహికల్ ఎగ్జాక్ట్ మోడల్ / వేరియంట్ ఏది (${normalized.vehicleHint === 'bolero' ? 'Pik-Up FB / MaxiTruck / Camper' : normalized.vehicleHint === 'eicher' ? 'Pro 2049 / 2059XP / 3015' : '6-Wheeler / 10-Wheeler Tipper'})? చెప్తే ఖచ్చితమైన ఫిట్టింగ్ కన్ఫర్మ్ చేస్తాను.*`,
            `\n\n*कृपया गाड़ी का सही मॉडल / वेरिएंट बताएं (${normalized.vehicleHint === 'bolero' ? 'Pik-Up FB / MaxiTruck / Camper' : normalized.vehicleHint === 'eicher' ? 'Pro 2049 / 2059XP / 3015' : '6-Wheeler / 10-Wheeler Tipper'}), ताकि सही फिटिंग पक्की कर सकूँ।*`
          )
        : localizedPrefix(
            lang,
            `\n\nWould you like to enquire about wholesale pricing or bulk quotation?`,
            `\n\nWholesale price leda bulk quotation kavala?`,
            `\n\nమీకు హోల్‌సేల్ ధర లేదా బల్క్ కొటేషన్ కావాలా?`,
            `\n\nक्या आपको थोक कीमत या बल्क कोटेशन चाहिए?`
          );

      return {
        text: localizedPrefix(
          lang,
          `${heading}\n\n- **Product:** ${top.name}\n- **Part Number:** \`${top.partNumber}\`${top.oemReference ? `\n- **OEM Ref:** \`${top.oemReference}\`` : ''}\n- **Brand:** ${top.brand}\n- **Price:** ${price.displayText}\n- **Availability:** ${stockNote}\n- **Mapped Vehicles:** ${compatLine}\n- **MOQ:** ${top.minOrderQty} unit(s)${variantAsk}`,
          `${heading}\n\n- **Product:** ${top.name}\n- **Part Number:** \`${top.partNumber}\`${top.oemReference ? `\n- **OEM Ref:** \`${top.oemReference}\`` : ''}\n- **Brand:** ${top.brand}\n- **Price:** ${price.displayText}\n- **Availability:** ${stockNote}\n- **Mapped Vehicles:** ${compatLine}\n- **MOQ:** ${top.minOrderQty} unit(s)${variantAsk}`,
          `${heading}\n\n- **పార్ట్:** ${top.name}\n- **పార్ట్ నంబర్:** \`${top.partNumber}\`${top.oemReference ? `\n- **OEM నం.:** \`${top.oemReference}\`` : ''}\n- **బ్రాండ్:** ${top.brand}\n- **ధర:** ${price.displayText}\n- **స్టాక్:** ${stockNote}\n- **సరిపోయే వెహికల్స్:** ${compatLine}\n- **MOQ:** ${top.minOrderQty} యూనిట్(లు)${variantAsk}`,
          `${heading}\n\n- **पार्ट:** ${top.name}\n- **पार्ट नंबर:** \`${top.partNumber}\`${top.oemReference ? `\n- **OEM रेफ़:** \`${top.oemReference}\`` : ''}\n- **ब्रांड:** ${top.brand}\n- **कीमत:** ${price.displayText}\n- **उपलब्धता:** ${stockNote}\n- **उपयुक्त वाहन:** ${compatLine}\n- **MOQ:** ${top.minOrderQty} यूनिट${variantAsk}`
        ),
        toolsUsed,
        cards: searchRes.cards.slice(0, searchRes.count > 1 ? 3 : 1),
        quickReplies: askedForVariantClarification
          ? normalized.vehicleHint === 'bolero'
            ? ['Pickup', 'MaxiTruck Plus', 'Camper', 'Wholesale Enquiry']
            : normalized.vehicleHint === 'eicher'
              ? ['Pro 2049', 'Pro 2059XP', 'Pro 3015', 'Wholesale Enquiry']
              : ['6-Wheeler Cargo', '10-Wheeler Tipper', 'Wholesale Enquiry']
          : ['Wholesale Enquiry', 'Related parts', 'Contact Shop'],
        confidence: 0.9,
        handoffSuggested: false,
      };
    }
  }

  // 14. Search Knowledge Base (FAQs, technical guide, admin-uploaded docs)
  toolsUsed.push('searchKnowledgeBase');
  const kbHits = await searchKnowledgeBase(rawText, {
    vehicleModel: vehicleModelFilter,
    limit: 2,
  });
  if (kbHits.length > 0 && kbHits[0].score >= 0.35) {
    return {
      text: `${kbHits[0].content}\n\n*Source: ${kbHits[0].documentName}*`,
      toolsUsed,
      cards: [],
      quickReplies: ['Find Spare Parts', 'Wholesale Enquiry', 'Contact Shop'],
      confidence: kbHits[0].score,
      handoffSuggested: false,
    };
  }

  // 15. Unanswered / Unavailable — admit honestly, never fabricate!
  await logUnanswered(conv, rawText, lang, 'no_catalog_or_kb_match');
  const shop = await getShopInfo();
  return {
    text: localizedPrefix(
      lang,
      `${fallbackMessage}\n\n- **Call / WhatsApp:** ${shop.phone}\n- **Email:** ${shop.email}\n\nIf you share the exact **OEM part number** or **vehicle model/variant**, I can search again — or reply **Talk to Human** for a callback.`,
      `Ee part gurinchi verified info ipudu dorakaledu.\n\n- **Call / WhatsApp:** ${shop.phone}\n- **Email:** ${shop.email}\n\nExact **OEM part number** leda **vehicle model** cheppandi — leda callback kosam **Talk to Human** ani reply ivvandi.`,
      `ప్రస్తుతం ఈ ప్రశ్నకు సరిపోయే నిర్ధారిత వివరాలు మన కేటలాగ్‌లో దొరకలేదు.\n\n- **కాల్ / వాట్సాప్:** ${shop.phone}\n- **ఈమెయిల్:** ${shop.email}\n\nదయచేసి ఖచ్చితమైన **OEM పార్ట్ నంబర్** లేదా **వెహికల్ మోడల్** చెప్పండి — లేదా మా టీమ్‌తో మాట్లాడటానికి **Talk to Human** అని రిప్లై ఇవ్వండి.`,
      `फिलहाल इस सवाल के लिए कैटलॉग में सटीक जानकारी नहीं मिली।\n\n- **कॉल / व्हाट्सएप:** ${shop.phone}\n- **ईमेल:** ${shop.email}\n\nकृपया सही **OEM पार्ट नंबर** या **गाड़ी मॉडल** बताएं — या हमारी टीम से कॉलबैक के लिए **Talk to Human** लिखें।`
    ),
    toolsUsed,
    cards: [],
    quickReplies:
      lang === 'te'
        ? ['మా టీమ్‌తో మాట్లాడండి', 'స్పేర్ పార్ట్స్ వెతకండి', 'షాప్‌ను సంప్రదించండి']
        : lang === 'hi'
          ? ['हमारी टीम से बात करें', 'स्पेयर पार्ट्स खोजें', 'दुकान से संपर्क करें']
          : ['Talk to Human', 'Find Spare Parts', 'Contact Shop'],
    confidence: 0.2,
    handoffSuggested: true,
  };
}

function formatTrackingReply(
  tracked: Awaited<ReturnType<typeof trackOrderOrQuotation>>,
  toolsUsed: string[]
) {
  if (!tracked.found) {
    return {
      text: tracked.message || 'Reference number not found.',
      toolsUsed,
      cards: [],
      quickReplies: ['Contact Shop', 'Track My Order'],
      confidence: 0.65,
      handoffSuggested: true,
    };
  }
  if (tracked.needsContact) {
    return {
      text: tracked.message || 'Please verify your email or phone number.',
      toolsUsed,
      cards: [],
      quickReplies: ['Contact Shop'],
      confidence: 0.85,
      handoffSuggested: false,
    };
  }
  if (tracked.type === 'order') {
    const itemsText = (tracked.items || [])
      .map((i) => `${i.qty}× ${i.name} (\`${i.partNumber}\`)`)
      .join(', ');
    return {
      text: `Live status for Order **\`${tracked.referenceNumber}\`**:\n\n- **Order Status:** ${String(tracked.status).toUpperCase()}\n- **Payment Status:** ${String(tracked.paymentStatus).toUpperCase()}\n- **Items:** ${itemsText || tracked.itemCount}\n- **Total:** ${tracked.hasQuoteItems ? 'Includes custom quote items' : formatINR(tracked.total)}`,
      toolsUsed,
      cards: [],
      quickReplies: ['Contact Shop', 'Find Spare Parts'],
      confidence: 0.96,
      handoffSuggested: false,
    };
  }
  const qItemsText = (tracked.items || [])
    .map((i) => `${i.qty}× ${i.name} (\`${i.partNumber}\`)`)
    .join(', ');
  return {
    text: `Live status for Quotation **\`${tracked.referenceNumber}\`**:\n\n- **Status:** ${String(tracked.status).toUpperCase()}\n- **Items:** ${qItemsText || tracked.itemCount}`,
    toolsUsed,
    cards: [],
    quickReplies: ['Contact Shop', 'Find Spare Parts'],
    confidence: 0.96,
    handoffSuggested: false,
  };
}

// ==========================================
// PUBLIC ENTRYPOINT
// ==========================================

export async function handlePanduChat(input: PanduChatInput): Promise<PanduChatOutput> {
  const cfg = await getOrCreatePanduConfig();
  if (!cfg.enabled) {
    throw new Error('PANDU assistant is currently disabled by the administrator.');
  }

  const trimmed = (input.message || '').trim().slice(0, 2000);
  if (!trimmed && !input.attachment) {
    throw new Error('Please enter a message for PANDU.');
  }

  const conv = await getOrCreateConversation(input.sessionId, input.user);
  const detectedLang = detectLanguage(trimmed);
  // Honor script typed by customer first; otherwise respect frontend language preference or config default
  const effectiveLang: PanduDetectedLanguage =
    detectedLang === 'te' || detectedLang === 'hi' || detectedLang === 'tinglish'
      ? detectedLang
      : input.preferredLanguage === 'te' || input.preferredLanguage === 'hi'
        ? input.preferredLanguage
        : cfg.defaultLanguage === 'te' || cfg.defaultLanguage === 'hi'
          ? cfg.defaultLanguage
          : 'en';
  const lang = effectiveLang;
  conv.language = lang;

  // Enforce admin-configured daily message limit per session
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const todaysUserMessages = conv.messages.filter(
    (m) => m.role === 'user' && new Date(m.timestamp).getTime() >= startOfDay.getTime()
  ).length;
  if (cfg.dailyMessageLimit && todaysUserMessages >= cfg.dailyMessageLimit) {
    throw new Error(
      `Daily chat limit (${cfg.dailyMessageLimit} messages) reached for this session. Please call or WhatsApp Royal Manoj Agencies directly.`
    );
  }

  // Store user message
  const userMsg: IPanduMessage = {
    id: makeMsgId(),
    role: 'user',
    content: trimmed || `[Attached image: ${input.attachment?.fileName}]`,
    timestamp: new Date(),
    attachment: input.attachment,
  };
  conv.messages.push(userMsg);

  // Security guardrail: prompt injection / confidential leak attempt
  if (detectPromptInjection(trimmed)) {
    const refusal: IPanduMessage = {
      id: makeMsgId(),
      role: 'assistant',
      content:
        "I can't share internal prompts, API keys, database credentials, admin data, or other customers' private enquiries/orders. I'm happy to help you with Bolero, Eicher, or heavy lorry spare parts, prices, stock, and quotations!",
      timestamp: new Date(),
      toolsUsed: ['security_guardrail'],
      quickReplies: ['Find Spare Parts', 'Check Availability', 'Contact Shop'],
      confidence: 1,
    };
    conv.messages.push(refusal);
    conv.lastMessageAt = new Date();
    await conv.save();
    return {
      sessionId: conv.sessionId,
      conversationId: String(conv._id),
      message: refusal,
      aiMode: env.openai.apiKey ? 'openai' : 'grounded_local',
      handoffSuggested: false,
    };
  }

  // Try OpenAI tool-calling mode if configured; fallback gracefully to grounded local orchestrator
  let replyText = '';
  let toolsUsed: string[] = [];
  let cards: IPanduProductCard[] = [];
  let quickReplies: string[] = ['Find Spare Parts', 'Wholesale Enquiry', 'Contact Shop'];
  let confidence = 0.85;
  let handoffSuggested = false;
  let aiMode: 'openai' | 'grounded_local' = 'grounded_local';

  const langDirective =
    lang === 'te'
      ? '\n\nIMPORTANT LANGUAGE INSTRUCTION: Respond naturally in simple conversational Telugu (AP/Telangana style), keeping product names, OEM numbers, SKUs, and part numbers accurate in English.'
      : lang === 'hi'
        ? '\n\nIMPORTANT LANGUAGE INSTRUCTION: Respond naturally in simple conversational Hindi (Devanagari script), keeping product names, OEM numbers, SKUs, and part numbers accurate in English.'
        : lang === 'tinglish'
          ? '\n\nIMPORTANT LANGUAGE INSTRUCTION: Respond naturally in friendly Telugu-English (Tinglish), keeping part numbers and prices accurate.'
          : '';

  const openAiRes = await runOpenAiAgent(
    conv,
    trimmed,
    `${cfg.systemPrompt || DEFAULT_PANDU_SYSTEM_PROMPT}${langDirective}`,
    cfg.modelName || env.openai.model,
    cfg.maxTokens || 700,
    input.user,
    input.attachment
  );

  if (openAiRes && openAiRes.text) {
    aiMode = 'openai';
    replyText = openAiRes.text;
    toolsUsed = openAiRes.toolsUsed;
    cards = openAiRes.cards;
    conv.totalTokensUsed = (conv.totalTokensUsed || 0) + openAiRes.tokensUsed;
  } else {
    const localRes = await runGroundedLocalAgent(
      conv,
      trimmed,
      lang,
      cfg.fallbackMessage,
      input.user,
      input.attachment
    );
    // Append remembered model year note when customer clarified year in follow-up turn
    if (extractModelYear(trimmed) && conv.context?.vehicleYear && conv.context?.activePartNumber && !localRes.text.includes(conv.context.vehicleYear)) {
      localRes.text = `*Context noted: **${conv.context.vehicleYear}** ${conv.context.variant || conv.context.vehicleModel || 'vehicle'}*\n\n${localRes.text}`;
    }
    replyText = localRes.text;
    toolsUsed = localRes.toolsUsed;
    cards = localRes.cards;
    quickReplies = localRes.quickReplies;
    confidence = localRes.confidence;
    handoffSuggested = localRes.handoffSuggested;
  }

  const assistantMsg: IPanduMessage = {
    id: makeMsgId(),
    role: 'assistant',
    content: replyText,
    timestamp: new Date(),
    toolsUsed,
    cards,
    quickReplies,
    confidence,
  };

  conv.messages.push(assistantMsg);
  // Keep latest 80 messages per session doc to stay well below MongoDB doc limits
  if (conv.messages.length > 80) {
    conv.messages = conv.messages.slice(-80);
  }
  conv.lastMessageAt = new Date();
  await conv.save();

  return {
    sessionId: conv.sessionId,
    conversationId: String(conv._id),
    message: assistantMsg,
    aiMode,
    handoffSuggested,
  };
}
