import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Star,
  Quote,
  MessageSquarePlus,
  X,
  CheckCircle2,
  Send,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { SectionHeading } from '../ui/Primitives';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { buildWhatsAppUrl } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { apiRequest } from '../../lib/api';
import { isStaticHosting } from '../../data/staticFallback';
import { ReviewRecord } from '../../types';

interface StoryItem {
  id: string;
  authorName: string;
  roleOrCompany?: string;
  title?: string;
  comment: string;
  rating: number;
  createdAt?: string;
  source: 'testimonial' | 'feedback';
}

export function FeedbackStoriesSection() {
  const { testimonials, settings } = useSiteConfig();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [feedbackRows, setFeedbackRows] = useState<ReviewRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const [form, setForm] = useState({
    authorName: user?.name || '',
    companyName: user?.businessDetails?.companyName || '',
    title: '',
    rating: 5,
    comment: '',
  });

  useEffect(() => {
    let active = true;
    if (isStaticHosting()) {
      setLoading(false);
      return () => {
        active = false;
      };
    }
    apiRequest<{ success: boolean; reviews: ReviewRecord[] }>('/reviews', {
      params: { type: 'feedback' },
    })
      .then((res) => {
        if (!active) return;
        setFeedbackRows(res.reviews || []);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (user && !form.authorName) {
      setForm((prev) => ({
        ...prev,
        authorName: user.name || '',
        companyName: prev.companyName || user.businessDetails?.companyName || '',
      }));
    }
  }, [user, form.authorName]);

  const stories: StoryItem[] = [
    ...testimonials.map((t) => ({
      id: `t-${t._id}`,
      authorName: t.authorName,
      roleOrCompany: t.roleOrCompany,
      comment: t.quote,
      rating: t.rating,
      source: 'testimonial' as const,
    })),
    ...feedbackRows.map((r) => ({
      id: `r-${r._id}`,
      authorName: r.authorName,
      roleOrCompany: r.companyName,
      title: r.title,
      comment: r.comment,
      rating: r.rating,
      createdAt: r.createdAt,
      source: 'feedback' as const,
    })),
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.comment.trim().length < 5) {
      showToast('Please write a short story (at least 5 characters).', 'error');
      return;
    }
    if (isStaticHosting()) {
      const msg = `Customer Story (${form.rating}/5★) — ${settings.businessName}\nName: ${form.authorName.trim()}${form.companyName.trim() ? ` (${form.companyName.trim()})` : ''}${form.title.trim() ? `\nTitle: ${form.title.trim()}` : ''}\n${form.comment.trim()}`;
      const url = buildWhatsAppUrl(settings.whatsappNumber, msg);
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      setSubmitted(true);
      setForm((prev) => ({ ...prev, title: '', comment: '', rating: 5 }));
      showToast('Thank you! Opening WhatsApp to share your story with our team.', 'success');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/reviews', {
        method: 'POST',
        body: {
          authorName: form.authorName.trim(),
          companyName: form.companyName.trim() || undefined,
          title: form.title.trim() || undefined,
          rating: form.rating,
          comment: form.comment.trim(),
          type: 'feedback',
        } as unknown as BodyInit,
      });
      setSubmitted(true);
      setForm((prev) => ({ ...prev, title: '', comment: '', rating: 5 }));
      showToast('Thank you! Your story has been submitted for approval.', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openModal = () => {
    setSubmitted(false);
    setModalOpen(true);
  };

  return (
    <section
      id="customer-stories"
      className="carbon-backdrop relative border-y border-[#F49B5A]/15 py-20"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <SectionHeading
          eyebrow={t('stories.eyebrow')}
          title={t('stories.title')}
          subtitle={t('stories.subtitle')}
          action={
            <button type="button" onClick={openModal} className="btn-primary px-5 py-2.5">
              <MessageSquarePlus className="h-4 w-4" />
              {t('stories.shareBtn')}
            </button>
          }
        />

        {loading ? (
          <div className="grid gap-5 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-48 animate-pulse rounded-2xl border border-white/[0.06] bg-[#0E172B]"
              />
            ))}
          </div>
        ) : stories.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {stories.map((story) => (
              <article
                key={story.id}
                className="card-surface card-surface-hover group relative flex flex-col justify-between overflow-hidden rounded-2xl p-6"
              >
                <div>
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex gap-1 text-[#F49B5A]">
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star
                          key={idx}
                          className={`h-4 w-4 ${
                            idx < story.rating ? 'fill-current' : 'text-[#31415E]'
                          }`}
                        />
                      ))}
                    </div>
                    <Quote className="h-5 w-5 text-[#F49B5A]/30 transition-colors group-hover:text-[#F49B5A]/60" />
                  </div>

                  {story.title && (
                    <h3 className="mb-2 font-display text-base font-semibold text-[#F7F5EF]">
                      {story.title}
                    </h3>
                  )}

                  <p className="text-sm leading-relaxed text-[#CCD5E3]">“{story.comment}”</p>
                </div>

                <div className="mt-6 flex items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[#F7F5EF]">
                      {story.authorName}
                    </div>
                    {story.roleOrCompany && (
                      <div className="truncate text-xs text-[#96A5BD]">{story.roleOrCompany}</div>
                    )}
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#F49B5A]/25 bg-[#F49B5A]/10 px-2.5 py-0.5 text-[10px] font-medium text-[#FCD0AD]">
                    <ShieldCheck className="h-3 w-3" />
                    {t('stories.verified')}
                  </span>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="glass-panel relative overflow-hidden rounded-3xl p-8 sm:p-10">
            <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#F49B5A]/40 bg-[#F49B5A]/15 text-[#F8B17C]">
                  <Wrench className="h-5 w-5" />
                </div>
                <div className="max-w-xl">
                  <h3 className="font-display text-xl font-bold text-[#F7F5EF] sm:text-2xl">
                    {t('stories.emptyTitle')}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#96A5BD]">
                    {t('stories.emptyDesc')}
                  </p>
                </div>
              </div>
              <button type="button" onClick={openModal} className="btn-primary shrink-0 px-6 py-3">
                <MessageSquarePlus className="h-4 w-4" />
                {t('stories.writeBtn')}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Share Story Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="absolute inset-0 bg-[#040812]/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 14 }}
              transition={{ duration: 0.18 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="share-story-heading"
              className="relative z-10 max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#F49B5A]/30 bg-[#0E172B] p-5 shadow-[0_28px_72px_-12px_rgba(2,6,18,0.9)] sm:p-7"
            >
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close dialog"
                className="absolute right-4 top-4 rounded-lg p-1.5 text-[#96A5BD] transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>

              {submitted ? (
                <div className="py-6 text-center">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-400">
                    <CheckCircle2 className="h-7 w-7" />
                  </div>
                  <h3
                    id="share-story-heading"
                    className="font-display text-2xl font-bold text-[#F7F5EF]"
                  >
                    {t('stories.thanksTitle')}
                  </h3>
                  <p className="mx-auto mt-2 max-w-sm text-sm text-[#96A5BD]">
                    {t('stories.thanksDesc')}
                  </p>
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="btn-primary mt-6 px-6 py-2.5"
                  >
                    {t('stories.backBtn')}
                  </button>
                </div>
              ) : (
                <>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F8B17C]">
                    {t('stories.modalEyebrow')}
                  </span>
                  <h3
                    id="share-story-heading"
                    className="mt-1 font-display text-2xl font-bold text-[#F7F5EF]"
                  >
                    {t('stories.modalTitle')}
                  </h3>
                  <p className="mt-1 text-xs text-[#96A5BD]">
                    {t('stories.modalDesc')}
                  </p>

                  <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <div>
                        <label className="label-field">{t('stories.nameLabel')}</label>
                        <input
                          required
                          minLength={2}
                          placeholder={t('stories.namePlaceholder')}
                          value={form.authorName}
                          onChange={(e) => setForm({ ...form, authorName: e.target.value })}
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="label-field">{t('stories.companyLabel')}</label>
                        <input
                          placeholder={t('stories.companyPlaceholder')}
                          value={form.companyName}
                          onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                          className="input-field"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="label-field">{t('stories.ratingLabel')}</label>
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setForm({ ...form, rating: star })}
                            aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                            className="rounded-lg p-1 transition-transform hover:scale-110"
                          >
                            <Star
                              className={`h-6 w-6 ${
                                star <= form.rating
                                  ? 'fill-[#F49B5A] text-[#F49B5A]'
                                  : 'text-[#31415E]'
                              }`}
                            />
                          </button>
                        ))}
                        <span className="ml-2 font-mono text-xs text-[#96A5BD]">
                          {form.rating} / 5
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="label-field">{t('stories.headlineLabel')}</label>
                      <input
                        maxLength={140}
                        placeholder={t('stories.headlinePlaceholder')}
                        value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                        className="input-field"
                      />
                    </div>

                    <div>
                      <label className="label-field">{t('stories.commentLabel')}</label>
                      <textarea
                        required
                        minLength={5}
                        maxLength={1500}
                        rows={4}
                        placeholder={t('stories.commentPlaceholder')}
                        value={form.comment}
                        onChange={(e) => setForm({ ...form, comment: e.target.value })}
                        className="input-field resize-none"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => setModalOpen(false)}
                        className="btn-secondary px-4 py-2.5"
                      >
                        {t('stories.cancel')}
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="btn-primary px-6 py-2.5"
                      >
                        <Send className="h-4 w-4" />
                        {submitting ? t('stories.submitting') : t('stories.submit')}
                      </button>
                    </div>
                  </form>
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
