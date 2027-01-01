import { useState, useEffect, useRef, Fragment } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Send,
  X,
  Minus,
  RotateCcw,
  Paperclip,
  ThumbsUp,
  ThumbsDown,
  Headphones,
  ArrowRight,
  MessageCircle,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { buildWhatsAppUrl, assetUrl } from '../../lib/format';
import { useFreeDrag } from '../../hooks/useFreeDrag';
import { isStaticHosting, filterStaticProducts, STATIC_PRODUCTS } from '../../data/staticFallback';
import type { PanduMessage, PanduProductCard, PanduStatus } from './panduTypes';

const SESSION_KEY = 'pandu_session_id';

function getOrCreateSessionId(): string {
  try {
    let existing = localStorage.getItem(SESSION_KEY);
    if (!existing || existing.length < 10) {
      const rand =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
      existing = `pandu-${rand}`;
      localStorage.setItem(SESSION_KEY, existing);
    }
    return existing;
  } catch {
    return `pandu-mem-${Date.now()}`;
  }
}

function isSafeUrl(url: string): boolean {
  return url.startsWith('https://') || url.startsWith('http://') || url.startsWith('/');
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const rx = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = rx.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(<Fragment key={`t-${idx++}`}>{text.slice(lastIndex, match.index)}</Fragment>);
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`b-${idx++}`} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`c-${idx++}`}
          className="rounded bg-[#060B16]/80 px-1.5 py-0.5 font-mono text-[11px] text-[#FCD0AD] ring-1 ring-white/10"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const lm = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (lm && isSafeUrl(lm[2])) {
        nodes.push(
          <a
            key={`a-${idx++}`}
            href={lm[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#F8B17C] underline decoration-[#F49B5A]/50 underline-offset-2 hover:text-[#FCD0AD]"
          >
            {lm[1]}
          </a>
        );
      } else {
        nodes.push(<Fragment key={`l-${idx++}`}>{token}</Fragment>);
      }
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(<Fragment key={`e-${idx++}`}>{text.slice(lastIndex)}</Fragment>);
  }
  return nodes;
}

function SafeMarkdown({ content }: { content: string }) {
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyIdx: number) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`ul-${keyIdx}`} className="my-1.5 space-y-1 pl-4 text-[13px] leading-relaxed text-[#E4ECF7]">
        {listItems.map((li, i) => (
          <li key={i} className="list-disc marker:text-[#F49B5A]">
            {renderInlineMarkdown(li)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, i) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(i);
      return;
    }
    if (line.startsWith('- ') || line.startsWith('* ')) {
      listItems.push(line.slice(2));
    } else if (/^\d+\.\s+/.test(line)) {
      listItems.push(line.replace(/^\d+\.\s+/, ''));
    } else {
      flushList(i);
      const isItalic = line.startsWith('*') && line.endsWith('*') && !line.startsWith('**');
      blocks.push(
        <p
          key={`p-${i}`}
          className={`my-1 text-[13px] leading-relaxed ${
            isItalic ? 'text-[12px] italic text-[#96A5BD]' : 'text-[#E4ECF7]'
          }`}
        >
          {renderInlineMarkdown(isItalic ? line.slice(1, -1) : line)}
        </p>
      );
    }
  });
  flushList(lines.length + 1);
  return <div>{blocks}</div>;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function PanduWidget() {
  const { settings } = useSiteConfig();
  const { showToast } = useToast();
  const { lang, t } = useLanguage();
  const localizedWelcome = t('pandu.welcome');
  const localizedQuickActions = [
    t('pandu.qaFind'),
    t('pandu.qaStock'),
    t('pandu.qaWholesale'),
    t('pandu.qaTrack'),
    t('pandu.qaContact'),
  ];
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [status, setStatus] = useState<PanduStatus | null>(null);
  const [sessionId] = useState<string>(() => getOrCreateSessionId());
  const [messages, setMessages] = useState<PanduMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState<{ url: string; fileName: string } | null>(null);
  const [showHandoffForm, setShowHandoffForm] = useState(false);
  const [handoffForm, setHandoffForm] = useState({ name: '', phone: '', message: '' });
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const hasLoadedRef = useRef(false);
  const panduDrag = useFreeDrag('rma_pos_pandu');

  // Fetch safe public status once (skip API call on static GitHub Pages without VITE_API_URL)
  useEffect(() => {
    const localStatus: PanduStatus = {
      enabled: true,
      name: 'PANDU',
      fullName: 'Parts Assistant & Navigation for Dependable Utility',
      tagline: 'Your Smart Partner for Every Spare Part.',
      aiMode: 'grounded_local',
      welcomeMessage: localizedWelcome,
    };
    if (isStaticHosting()) {
      setStatus(localStatus);
      return;
    }
    apiRequest<{ pandu: PanduStatus }>('/pandu/status')
      .then((res) => setStatus(res.pandu))
      .catch(() => setStatus(localStatus));
  }, []);

  // Load history when opened for first time
  useEffect(() => {
    if (!open || hasLoadedRef.current) return;
    hasLoadedRef.current = true;
    const seedWelcome = () =>
      setMessages([
        {
          id: 'welcome-local',
          role: 'assistant',
          content: localizedWelcome,
          timestamp: new Date().toISOString(),
          quickReplies: localizedQuickActions,
        },
      ]);
    if (isStaticHosting()) {
      seedWelcome();
      return;
    }
    setLoadingHistory(true);
    apiRequest<{ messages: PanduMessage[] }>('/pandu/history', { params: { sessionId } })
      .then((res) => {
        if (Array.isArray(res.messages) && res.messages.length > 0 && !(res.messages.length === 1 && res.messages[0].id.startsWith('welcome'))) {
          setMessages(res.messages);
        } else {
          seedWelcome();
        }
      })
      .catch(() => seedWelcome())
      .finally(() => setLoadingHistory(false));
  }, [open, sessionId, status]);

  useEffect(() => {
    if (open && !minimized) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, sending, open, minimized]);

  // Keep the welcome bubble synchronized whenever the user switches language (en / te / hi)
  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].id.startsWith('welcome')
        ? [
            {
              ...prev[0],
              content: t('pandu.welcome'),
              quickReplies: [
                t('pandu.qaFind'),
                t('pandu.qaStock'),
                t('pandu.qaWholesale'),
                t('pandu.qaTrack'),
                t('pandu.qaContact'),
              ],
            },
          ]
        : prev
    );
  }, [lang, t]);

  if (status && !status.enabled) return null;

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if ((!content && !pendingAttachment) || sending) return;

    const attachmentToSend = pendingAttachment || undefined;
    const optimisticUser: PanduMessage = {
      id: `local-${Date.now()}`,
      role: 'user',
      content: content || `[Attached image: ${attachmentToSend?.fileName}]`,
      timestamp: new Date().toISOString(),
      attachment: attachmentToSend,
    };

    setMessages((prev) => [...prev, optimisticUser]);
    if (!textOverride) setInput('');
    setPendingAttachment(null);
    setSending(true);

    const buildStaticReply = (query: string): PanduMessage => {
      const lower = query.toLowerCase();
      if (/(contact|phone|address|map|location|email|whatsapp|owner|manoj|shop)/i.test(lower)) {
        return {
          id: `static-${Date.now()}`,
          role: 'assistant',
          content: `**${settings.businessName}** (Proprietor: **${settings.ownerName || 'B. Manoj Kumar'}**)\n\n- **Phone / WhatsApp:** ${settings.phone}${settings.secondaryPhone ? ` / ${settings.secondaryPhone}` : ''}\n- **Email:** ${settings.email}\n- **Address:** ${[settings.address, settings.city, settings.state, settings.postalCode].filter(Boolean).join(', ')}\n- **Google Maps:** [Open Location](${settings.googleMapsUrl})`,
          timestamp: new Date().toISOString(),
          quickReplies: ['Find Spare Parts', 'Bolero clutch plate', 'Eicher filter'],
        };
      }
      const stopWords = new Set(['do', 'you', 'have', 'a', 'an', 'the', 'for', 'is', 'in', 'me', 'need', 'want', 'price', 'stock', 'available', 'availability', 'check', 'find', 'parts', 'part', 'spare', 'please', 'of', 'to', 'bolero', 'eicher', 'lorry', 'truck', 'pickup']);
      const tokens = lower.replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter((w) => w.length >= 3 && !stopWords.has(w));
      let matches = filterStaticProducts({ q: query }).slice(0, 3);
      if (matches.length === 0 && tokens.length > 0) {
        const scored = STATIC_PRODUCTS.map((p) => {
          const hay = [p.name, p.partNumber, p.oemReference || '', p.category.name, p.shortDescription || '', p.description || ''].join(' ').toLowerCase();
          const score = tokens.reduce((acc, tok) => acc + (hay.includes(tok) ? 1 : 0), 0);
          return { p, score };
        }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
        matches = scored.slice(0, 3).map((x) => x.p);
      }
      if (matches.length > 0) {
        return {
          id: `static-${Date.now()}`,
          role: 'assistant',
          content: `Here are matching parts from our catalog reference (live stock & pricing are confirmed directly by our shop desk on **${settings.phone}**):`,
          timestamp: new Date().toISOString(),
          cards: matches.map((p) => ({
            productId: p._id,
            slug: p.slug,
            name: p.name,
            partNumber: p.partNumber,
            oemReference: p.oemReference,
            brand: p.brand,
            priceText: 'Price on Request',
            stockStatus: p.stockStatus,
            stockLabel: 'Check Availability',
            stockQty: null,
            imageUrl: p.images?.[0]?.url,
            minOrderQty: p.minOrderQty,
          })),
          quickReplies: ['Contact Shop', 'Wholesale Enquiry'],
        };
      }
      return {
        id: `static-${Date.now()}`,
        role: 'assistant',
        content: `For exact live availability, wholesale pricing, or order confirmation, please message **${settings.businessName}** directly on WhatsApp or call **${settings.phone}**${settings.secondaryPhone ? ` / **${settings.secondaryPhone}**` : ''}.`,
        timestamp: new Date().toISOString(),
        quickReplies: ['Contact Shop', 'Engine Assembly', 'Clutch Plate', 'Brake Drum'],
      };
    };

    if (isStaticHosting()) {
      setMessages((prev) => [...prev, buildStaticReply(content)]);
      setSending(false);
      return;
    }

    try {
      const res = await apiRequest<{ message: PanduMessage; aiMode: 'openai' | 'grounded_local' }>(
        '/pandu/chat',
        {
          method: 'POST',
          body: {
            sessionId,
            message: content,
            preferredLanguage: lang,
            attachment: attachmentToSend,
          } as unknown as BodyInit,
        }
      );
      setMessages((prev) => [...prev, res.message]);
    } catch {
      setMessages((prev) => [...prev, buildStaticReply(content)]);
    } finally {
      setSending(false);
    }
  };

  const handleReset = async () => {
    const clearLocal = () => {
      setMessages([
        {
          id: `welcome-${Date.now()}`,
          role: 'assistant',
          content: localizedWelcome,
          timestamp: new Date().toISOString(),
          quickReplies: localizedQuickActions,
        },
      ]);
      showToast('Conversation cleared.', 'info');
    };
    if (isStaticHosting()) {
      clearLocal();
      return;
    }
    try {
      await apiRequest('/pandu/reset', {
        method: 'POST',
        body: { sessionId } as unknown as BodyInit,
      });
      clearLocal();
    } catch {
      clearLocal();
    }
  };

  const handleFeedback = async (msgId: string, helpful: boolean) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId ? { ...m, feedback: helpful ? 'helpful' : 'not_helpful' } : m
      )
    );
    if (isStaticHosting()) return;
    try {
      await apiRequest('/pandu/feedback', {
        method: 'POST',
        body: { sessionId, messageId: msgId, helpful } as unknown as BodyInit,
      });
    } catch {
      // non-blocking
    }
  };

  const handleUploadAttachment = async (file: File) => {
    if (isStaticHosting()) {
      showToast('Please send part photos directly on WhatsApp so our desk can match the exact part.', 'info');
      if (fileRef.current) fileRef.current.value = '';
      return;
    }
    setUploadingImg(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiRequest<{ attachment: { url: string; fileName: string } }>(
        '/pandu/upload-image',
        { method: 'POST', body: fd }
      );
      setPendingAttachment(res.attachment);
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setUploadingImg(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSubmitHandoff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isStaticHosting()) {
      const msg = `Callback Request — ${settings.businessName}\nName: ${handoffForm.name}\nPhone: ${handoffForm.phone}\nNote: ${handoffForm.message || 'Callback requested from PANDU chat window.'}`;
      const url = buildWhatsAppUrl(settings.whatsappNumber, msg);
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      setShowHandoffForm(false);
      setHandoffForm({ name: '', phone: '', message: '' });
      setMessages((prev) => [
        ...prev,
        {
          id: `handoff-${Date.now()}`,
          role: 'assistant',
          content: `Opening WhatsApp with your callback request for **${settings.businessName}**. You can also call us directly at **${settings.phone}**${settings.secondaryPhone ? ` / **${settings.secondaryPhone}**` : ''}.`,
          timestamp: new Date().toISOString(),
          quickReplies: ['Find Spare Parts', 'Contact Shop'],
        },
      ]);
      showToast('Redirecting your callback request to WhatsApp.', 'success');
      return;
    }
    try {
      const res = await apiRequest<{ referenceNumber: string }>('/pandu/handoff', {
        method: 'POST',
        body: {
          sessionId,
          customerName: handoffForm.name,
          phone: handoffForm.phone,
          message: handoffForm.message || 'Callback requested from PANDU chat window.',
        } as unknown as BodyInit,
      });
      setShowHandoffForm(false);
      setHandoffForm({ name: '', phone: '', message: '' });
      setMessages((prev) => [
        ...prev,
        {
          id: `handoff-${Date.now()}`,
          role: 'assistant',
          content: `Callback request logged! Reference: **\`${res.referenceNumber}\`**. Our team at ${settings.businessName} will reach out shortly.`,
          timestamp: new Date().toISOString(),
          quickReplies: ['Find Spare Parts', 'Contact Shop'],
        },
      ]);
      showToast('Human support request submitted!', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const lastMessage = messages[messages.length - 1];
  const contextualReplies =
    !sending && lastMessage?.role === 'assistant' && lastMessage.quickReplies?.length
      ? lastMessage.quickReplies
      : [];

  return (
    <>
      {/* FLOATING FREE-HAND DRAGGABLE LAUNCHER */}
      <AnimatePresence>
        {(!open || minimized) && (
          <motion.div
            ref={panduDrag.ref}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className={`fixed z-50 flex items-center gap-2.5 select-none ${
              panduDrag.position ? '' : 'right-4 sm:right-5'
            } ${panduDrag.isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
            style={
              panduDrag.style || { bottom: 'max(1.25rem, env(safe-area-inset-bottom))' }
            }
          >
            <button
              type="button"
              {...panduDrag.dragHandlers}
              onClick={(e) => {
                if (panduDrag.consumeDragFlag()) {
                  e.preventDefault();
                  e.stopPropagation();
                  return;
                }
                setOpen(true);
                setMinimized(false);
              }}
              aria-label="Open PANDU AI Spare Parts Assistant"
              title="Drag to move anywhere · Click to chat with PANDU AI"
              className={`group relative flex h-[60px] w-[60px] items-center justify-center bg-transparent p-0 touch-none transition-transform duration-150 sm:h-[72px] sm:w-[72px] ${
                panduDrag.isDragging
                  ? 'scale-110 cursor-grabbing'
                  : 'cursor-grab hover:-translate-y-0.5 hover:scale-105 active:scale-95'
              }`}
            >
              <img
                src={assetUrl('/images/pandu-avatar.png')}
                alt="PANDU AI Assistant"
                draggable={false}
                className="pointer-events-none h-full w-full select-none object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.55)]"
              />
              <span className="pointer-events-none absolute bottom-1 right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-[#060B16] bg-emerald-400 shadow-sm" />
              {!panduDrag.isDragging && (
                <span
                  className={`pointer-events-none absolute hidden whitespace-nowrap rounded-lg border border-white/10 bg-[#0E172B]/95 px-3 py-1.5 text-left shadow-xl backdrop-blur-md transition-opacity group-hover:opacity-100 sm:block sm:opacity-0 ${
                    panduDrag.isOnLeftHalf ? 'left-[4.75rem]' : 'right-[4.75rem]'
                  }`}
                >
                  <span className="block font-display text-xs font-bold tracking-wide text-white">
                    PANDU AI
                  </span>
                  <span className="block text-[10px] text-[#96A5BD]">
                    Drag to move · Click to chat
                  </span>
                </span>
              )}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CHAT WINDOW */}
      <AnimatePresence>
        {open && !minimized && (
          <motion.section
            role="dialog"
            aria-label="PANDU AI Spare Parts Assistant"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="fixed inset-0 z-[60] flex flex-col overflow-hidden border border-[#F49B5A]/25 bg-[#091122]/98 shadow-[0_24px_80px_rgba(0,0,0,0.68)] backdrop-blur-xl sm:inset-auto sm:bottom-5 sm:right-5 sm:h-[630px] sm:max-h-[calc(100dvh-2.5rem)] sm:w-[410px] sm:rounded-2xl"
          >
            {/* Header */}
            <header className="preserve-dark flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-gradient-to-r from-[#0E172B] via-[#121F3B] to-[#0E172B] px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="relative flex h-11 w-11 shrink-0 items-center justify-center bg-transparent">
                  <img
                    src={assetUrl('/images/pandu-avatar.png')}
                    alt="PANDU"
                    draggable={false}
                    className="h-full w-full select-none object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
                  />
                  <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#0E172B] bg-emerald-400" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="font-display text-sm font-bold tracking-wide text-white">
                      PANDU
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-emerald-300">
                      <Sparkles className="h-2.5 w-2.5" />
                      {status?.aiMode === 'openai' ? 'AI Live' : t('pandu.online')}
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-[#96A5BD]">
                    {t('pandu.subtitle')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowHandoffForm((v) => !v)}
                  title={t('pandu.humanSupport')}
                  aria-label={t('pandu.humanSupport')}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#96A5BD] hover:bg-white/10 hover:text-[#F8B17C]"
                >
                  <Headphones className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  title={t('pandu.reset')}
                  aria-label={t('pandu.reset')}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#96A5BD] hover:bg-white/10 hover:text-white"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setMinimized(true)}
                  title={t('pandu.minimize')}
                  aria-label={t('pandu.minimize')}
                  className="hidden h-8 w-8 items-center justify-center rounded-lg text-[#96A5BD] hover:bg-white/10 hover:text-white sm:flex"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  title={t('pandu.close')}
                  aria-label={t('pandu.close')}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#96A5BD] hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </header>

            {/* Optional Human Support Callback Drawer */}
            {showHandoffForm && (
              <form
                onSubmit={handleSubmitHandoff}
                className="shrink-0 space-y-2 border-b border-[#F49B5A]/25 bg-[#101C35] px-4 py-3"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-[#F8B17C]">
                  <span>{t('pandu.handoffTitle')}</span>
                  <button
                    type="button"
                    onClick={() => setShowHandoffForm(false)}
                    className="text-[#96A5BD] hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    placeholder="Your name"
                    value={handoffForm.name}
                    onChange={(e) => setHandoffForm((f) => ({ ...f, name: e.target.value }))}
                    className="rounded-lg border border-white/15 bg-[#060B16] px-2.5 py-2 text-base text-white placeholder:text-[#6C7D99] focus:border-[#F49B5A] focus:outline-none sm:text-xs"
                  />
                  <input
                    required
                    placeholder="Phone / WhatsApp"
                    value={handoffForm.phone}
                    onChange={(e) => setHandoffForm((f) => ({ ...f, phone: e.target.value }))}
                    className="rounded-lg border border-white/15 bg-[#060B16] px-2.5 py-2 text-base text-white placeholder:text-[#6C7D99] focus:border-[#F49B5A] focus:outline-none sm:text-xs"
                  />
                </div>
                <input
                  placeholder="Part needed or question (optional)"
                  value={handoffForm.message}
                  onChange={(e) => setHandoffForm((f) => ({ ...f, message: e.target.value }))}
                  className="w-full rounded-lg border border-white/15 bg-[#060B16] px-2.5 py-2 text-base text-white placeholder:text-[#6C7D99] focus:border-[#F49B5A] focus:outline-none sm:text-xs"
                />
                <div className="flex items-center justify-between gap-2">
                  {settings.whatsappNumber && (
                    <a
                      href={
                        buildWhatsAppUrl(
                          settings.whatsappNumber,
                          'Hello, I need human assistance from Royal Manoj Agencies.'
                        ) || undefined
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 hover:underline"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Desk
                    </a>
                  )}
                  <button
                    type="submit"
                    className="rounded-lg bg-[#F49B5A] px-3 py-1.5 text-xs font-semibold text-[#060B16] hover:bg-[#F8B17C]"
                  >
                    {t('pandu.handoffSend')}
                  </button>
                </div>
              </form>
            )}

            {/* Message List */}
            <div className="flex-1 space-y-3 overflow-y-auto px-3.5 py-4">
              {loadingHistory ? (
                <div className="flex h-full items-center justify-center text-xs text-[#96A5BD]">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#F49B5A]" />
                  Loading conversation...
                </div>
              ) : (
                messages.map((m) => {
                  const isUser = m.role === 'user';
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-sm ${
                          isUser
                            ? 'rounded-br-sm border border-[#F8B17C]/30 bg-gradient-to-br from-[#F49B5A] to-[#DF7E38] text-[13px] font-medium text-[#060B16]'
                            : 'rounded-bl-sm border border-white/10 bg-[#121D35] text-[#E4ECF7]'
                        }`}
                      >
                        {m.attachment && (
                          <div className="mb-2 overflow-hidden rounded-lg border border-black/15">
                            <img
                              src={assetUrl(m.attachment.url)}
                              alt={m.attachment.fileName}
                              className="max-h-36 w-full object-cover"
                            />
                            <div className="bg-black/25 px-2 py-0.5 text-[10px]">
                              {m.attachment.fileName}
                            </div>
                          </div>
                        )}
                        {isUser ? (
                          <p className="whitespace-pre-wrap break-words leading-relaxed">{m.content}</p>
                        ) : (
                          <SafeMarkdown content={m.content} />
                        )}

                        {/* Product Cards */}
                        {!isUser && m.cards && m.cards.length > 0 && (
                          <div className="mt-2.5 space-y-2">
                            {m.cards.map((card: PanduProductCard) => (
                              <div
                                key={card.productId}
                                className="overflow-hidden rounded-xl border border-white/10 bg-[#0A1326] p-2.5"
                              >
                                <div className="flex gap-2.5">
                                  {card.imageUrl && (
                                    <img
                                      src={assetUrl(card.imageUrl)}
                                      alt={card.name}
                                      className="h-14 w-14 shrink-0 rounded-lg border border-white/10 object-cover"
                                    />
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <div className="truncate font-display text-xs font-semibold text-white">
                                      {card.name}
                                    </div>
                                    <div className="mt-0.5 font-mono text-[10px] text-[#F8B17C]">
                                      {card.partNumber}
                                    </div>
                                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                                      <span className="font-semibold text-white">{card.priceText}</span>
                                      <span
                                        className={`rounded-full px-1.5 py-0.5 font-medium ${
                                          card.stockStatus === 'in_stock'
                                            ? 'bg-emerald-500/15 text-emerald-300'
                                            : card.stockStatus === 'out_of_stock'
                                              ? 'bg-red-500/15 text-red-300'
                                              : 'bg-amber-500/15 text-amber-200'
                                        }`}
                                      >
                                        {card.stockStatus === 'in_stock'
                                          ? 'In Stock'
                                          : card.stockStatus === 'out_of_stock'
                                            ? 'Out of Stock'
                                            : card.stockStatus === 'low_stock'
                                              ? 'Low Stock'
                                              : 'On Request'}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                                <div className="mt-2 flex items-center gap-2 border-t border-white/[0.06] pt-2">
                                  <Link
                                    to={`/products/${card.slug}`}
                                    onClick={() => setMinimized(true)}
                                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#F49B5A]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#F8B17C] hover:bg-[#F49B5A]/25"
                                  >
                                    View Part <ArrowRight className="h-3 w-3" />
                                  </Link>
                                  {settings.whatsappNumber && (
                                    <a
                                      href={
                                        buildWhatsAppUrl(
                                          settings.whatsappNumber,
                                          `Hello, I enquired via PANDU about ${card.name} (${card.partNumber}). Please confirm price & availability.`
                                        ) || undefined
                                      }
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                                    >
                                      <MessageCircle className="h-3 w-3" /> Enquire
                                    </a>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Timestamp + Feedback */}
                      <div className="mt-1 flex items-center gap-2 px-1 text-[10px] text-[#6C7D99]">
                        <span>{formatTime(m.timestamp)}</span>
                        {!isUser && !m.id.startsWith('welcome') && !m.id.startsWith('err') && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleFeedback(m.id, true)}
                              aria-label="Helpful"
                              className={`rounded p-0.5 transition-colors ${
                                m.feedback === 'helpful'
                                  ? 'text-emerald-400'
                                  : 'text-[#6C7D99] hover:text-emerald-400'
                              }`}
                            >
                              <ThumbsUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFeedback(m.id, false)}
                              aria-label="Not helpful"
                              className={`rounded p-0.5 transition-colors ${
                                m.feedback === 'not_helpful'
                                  ? 'text-red-400'
                                  : 'text-[#6C7D99] hover:text-red-400'
                              }`}
                            >
                              <ThumbsDown className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {/* Typing animation */}
              {sending && (
                <div className="flex items-start">
                  <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-white/10 bg-[#121D35] px-4 py-3">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-[#F49B5A] [animation-delay:-0.3s]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-[#F49B5A] [animation-delay:-0.15s]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-[#F49B5A]" />
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>

            {/* Quick Action Chips */}
            {contextualReplies.length > 0 && (
              <div className="flex shrink-0 gap-1.5 overflow-x-auto border-t border-white/[0.06] bg-[#0B1427] px-3 py-2">
                {contextualReplies.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => sendMessage(chip)}
                    className="shrink-0 rounded-full border border-[#F49B5A]/30 bg-[#13203B] px-3 py-1.5 text-[11px] font-medium text-[#FCD0AD] touch-manipulation transition-colors hover:border-[#F49B5A] hover:bg-[#F49B5A]/15"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            )}

            {/* Pending Image Preview */}
            {pendingAttachment && (
              <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-[#0E172B] px-3.5 py-2 text-xs text-[#CCD5E3]">
                <span className="truncate">Attached: {pendingAttachment.fileName}</span>
                <button
                  type="button"
                  onClick={() => setPendingAttachment(null)}
                  className="text-[#96A5BD] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="flex shrink-0 items-center gap-2 border-t border-white/10 bg-[#0E172B] px-3 py-2.5"
              style={{ paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))' }}
            >
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleUploadAttachment(file);
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploadingImg || sending}
                title={t('pandu.attach')}
                aria-label={t('pandu.attach')}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#14223E] text-[#96A5BD] touch-manipulation hover:border-[#F49B5A]/50 hover:text-[#F8B17C] disabled:opacity-50"
              >
                {uploadingImg ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Paperclip className="h-4 w-4" />
                )}
              </button>

              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t('pandu.placeholder')}
                aria-label="Type your spare parts question"
                className="h-10 min-w-0 flex-1 rounded-xl border border-white/10 bg-[#060B16] px-3 text-base text-white placeholder:text-[#6C7D99] focus:border-[#F49B5A] focus:outline-none sm:text-sm"
              />

              <button
                type="submit"
                disabled={sending || (!input.trim() && !pendingAttachment)}
                aria-label="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F8B17C] to-[#DF7D3B] text-[#060B16] shadow-md touch-manipulation transition-transform hover:scale-105 disabled:opacity-40"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
