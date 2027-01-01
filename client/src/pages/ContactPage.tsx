import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Phone, Mail, MapPin, Clock, MessageCircle, Send, Star, CheckCircle2, User, ExternalLink, Users } from 'lucide-react';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { apiRequest } from '../lib/api';
import { isStaticHosting } from '../data/staticFallback';
import { buildWhatsAppUrl, buildGoogleMapsUrl, buildGoogleMapsEmbedUrl } from '../lib/format';

export function ContactPage() {
  const { settings } = useSiteConfig();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();

  const prePart = searchParams.get('part') || '';
  const prePartNo = searchParams.get('partNo') || '';
  const preVehicle = searchParams.get('vehicle') || '';
  const preQty = searchParams.get('qty') || '';

  const [tab, setTab] = useState<'enquiry' | 'feedback'>(
    searchParams.get('tab') === 'feedback' ? 'feedback' : 'enquiry'
  );
  const [submittedRef, setSubmittedRef] = useState('');
  const [sending, setSending] = useState(false);

  const [form, setForm] = useState({
    customerName: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    companyName: user?.businessDetails?.companyName || '',
    customerType: (user?.role === 'wholesale' ? 'wholesale' : 'retail') as 'retail' | 'wholesale',
    enquiryType: (prePart ? 'product' : 'general') as 'product' | 'bulk' | 'general',
    productName: prePart,
    partNumber: prePartNo,
    quantity: preQty ? Number(preQty) : 1,
    message: prePart
      ? `Interested in ${prePart}${prePartNo ? ` (${prePartNo})` : ''}${preVehicle ? ` for ${preVehicle}` : ''}. Please share pricing and availability.`
      : '',
  });

  const [fb, setFb] = useState({
    authorName: user?.name || '',
    companyName: user?.businessDetails?.companyName || '',
    rating: 5,
    comment: '',
  });

  const fullAddress = [
    settings.address,
    settings.city,
    settings.state,
    settings.postalCode,
    settings.country,
  ]
    .filter(Boolean)
    .join(', ');

  const waUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    form.message || 'Hello Royal Manoj Agencies, I would like to enquire about commercial vehicle spare parts.'
  );
  const communityHref =
    settings.whatsappCommunityUrl?.trim() ||
    buildWhatsAppUrl(
      settings.whatsappNumber,
      `Hello ${settings.ownerName || 'B. Manoj Kumar'}, please add me to the ${settings.businessName || 'Royal Manoj Agencies'} WhatsApp Community group.`
    );
  const mapsUrl = buildGoogleMapsUrl(settings);
  const mapsEmbedUrl = buildGoogleMapsEmbedUrl(settings);
  const locationDisplay = settings.locationLabel || settings.businessName || 'Royal Manoj Agencies';

  const handleEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isStaticHosting()) {
      const msg = [
        `New ${form.enquiryType} enquiry (${form.customerType}) — ${settings.businessName}`,
        `Name: ${form.customerName}`,
        form.companyName ? `Company: ${form.companyName}` : '',
        `Phone: ${form.phone}`,
        `Email: ${form.email}`,
        form.productName ? `Part: ${form.productName}` : '',
        form.partNumber ? `Part No: ${form.partNumber}` : '',
        `Qty: ${form.quantity}`,
        `Message: ${form.message}`,
      ].filter(Boolean).join('\n');
      const targetUrl = buildWhatsAppUrl(settings.whatsappNumber, msg);
      if (targetUrl) window.open(targetUrl, '_blank', 'noopener,noreferrer');
      setSubmittedRef('WHATSAPP');
      showToast('Opening your enquiry on WhatsApp for instant response!', 'success');
      return;
    }
    setSending(true);
    try {
      const res = await apiRequest<{ success: boolean; enquiry: { referenceNumber: string } }>(
        '/enquiries',
        {
          method: 'POST',
          body: {
            ...form,
            source: preVehicle ? 'hero_3d' : 'website',
          } as unknown as BodyInit,
        }
      );
      setSubmittedRef(res.enquiry.referenceNumber);
      showToast('Enquiry sent successfully!', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isStaticHosting()) {
      const msg = `Customer Feedback (${fb.rating}/5★) — ${settings.businessName}\nName: ${fb.authorName}${fb.companyName ? ` (${fb.companyName})` : ''}\n${fb.comment}`;
      const targetUrl = buildWhatsAppUrl(settings.whatsappNumber, msg);
      if (targetUrl) window.open(targetUrl, '_blank', 'noopener,noreferrer');
      setFb({ ...fb, comment: '' });
      showToast('Thank you! Opening WhatsApp to share your feedback with our team.', 'success');
      return;
    }
    setSending(true);
    try {
      await apiRequest('/reviews', {
        method: 'POST',
        body: { ...fb, type: 'feedback' } as unknown as BodyInit,
      });
      setFb({ ...fb, comment: '' });
      showToast('Thank you for your feedback!', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060B16] pb-20 pt-24">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <div className="mb-10 border-b border-white/10 pb-6">
          <span className="text-[12px] font-semibold text-[#F49B5A]">
            {t('contact.eyebrow')}
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold leading-[1.2] tracking-[0.01em] text-white sm:text-4xl">
            {t('contact.title')}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#96A5BD]">
            {t('contact.subtitle')}
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_1.35fr]">
          {/* Contact Details strictly from Admin SiteSettings */}
          <div className="space-y-5">
            {!settings.isConfigured && (
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.06] p-4 text-xs leading-relaxed text-amber-200">
                <strong>Business contact details are not configured yet.</strong> To keep business information accurate, no fake phone numbers or addresses are shown. Set your real contact details under <em>Admin Dashboard → CMS &amp; Settings</em>.
              </div>
            )}

            <div className="card-surface space-y-5 rounded-2xl p-6">
              {settings.ownerName && (
                <div className="flex items-start gap-3.5 border-b border-white/[0.07] pb-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F49B5A]/15 text-[#F8B17C]">
                    <User className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-xs text-[#6C7D99]">{t('contact.ownerLabel')}</div>
                    <div className="text-base font-semibold text-white">{settings.ownerName}</div>
                    <div className="text-xs text-[#96A5BD]">{settings.businessName}</div>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F49B5A]/15 text-[#F8B17C]">
                  <Phone className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs text-[#6C7D99]">{t('contact.phone')}</div>
                  {settings.phone ? (
                    <div className="flex flex-col gap-0.5">
                      <a
                        href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                        className="font-mono text-base font-semibold text-white hover:text-[#F8B17C]"
                      >
                        {settings.phone}
                      </a>
                      {settings.secondaryPhone && (
                        <a
                          href={`tel:${settings.secondaryPhone.replace(/\s+/g, '')}`}
                          className="font-mono text-base font-semibold text-white hover:text-[#F8B17C]"
                        >
                          {settings.secondaryPhone}
                        </a>
                      )}
                    </div>
                  ) : (
                    <span className="text-sm text-[#6C7D99]">Not configured</span>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                  <MessageCircle className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs text-[#6C7D99]">WhatsApp</div>
                  {waUrl ? (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-semibold text-emerald-400 hover:underline"
                    >
                      Chat on WhatsApp ({settings.phone || settings.whatsappNumber})
                    </a>
                  ) : (
                    <span className="text-sm text-[#6C7D99]">Not configured</span>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F49B5A]/15 text-[#F8B17C]">
                  <Mail className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-[#6C7D99]">{t('contact.email')}</div>
                  {settings.email ? (
                    <a
                      href={`mailto:${settings.email}`}
                      className="block break-words text-[13px] font-semibold text-white hover:text-[#F8B17C] sm:text-sm"
                    >
                      {settings.email}
                    </a>
                  ) : (
                    <span className="text-sm text-[#6C7D99]">Not configured</span>
                  )}
                </div>
              </div>

              <div id="location" className="flex items-start gap-3.5">
                {mapsUrl ? (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open shop location in Google Maps"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F49B5A]/20 text-[#F8B17C] transition-transform hover:scale-105 hover:bg-[#F49B5A] hover:text-[#060B16]"
                  >
                    <MapPin className="h-5 w-5" />
                  </a>
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F49B5A]/15 text-[#F8B17C]">
                    <MapPin className="h-5 w-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-[#6C7D99]">{t('contact.location')}</div>
                  <div className="text-sm font-semibold text-white">{locationDisplay}</div>
                  {fullAddress ? (
                    <p className="mt-0.5 text-xs text-[#96A5BD]">{fullAddress}</p>
                  ) : settings.latitude != null && settings.longitude != null ? (
                    <p className="mt-0.5 font-mono text-xs text-[#96A5BD]">
                      {settings.latitude.toFixed(7)}, {settings.longitude.toFixed(7)}
                    </p>
                  ) : null}
                  {mapsUrl && (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[#F49B5A]/35 bg-[#F49B5A]/12 px-3 py-1.5 text-xs font-semibold text-[#F8B17C] transition-colors hover:bg-[#F49B5A] hover:text-[#060B16]"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      {t('contact.openMaps')}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>

              {communityHref && (
                <div className="border-t border-white/[0.08] pt-4">
                  <a
                    href={communityHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/12 px-4 py-2.5 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20"
                  >
                    <Users className="h-4 w-4" />
                    {settings.whatsappCommunityUrl?.trim()
                      ? t('contact.joinCommunity')
                      : t('contact.requestCommunity')}
                    <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                  </a>
                </div>
              )}

              {settings.workingHours && (
                <div className="flex items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F49B5A]/15 text-[#F8B17C]">
                    <Clock className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-xs text-[#6C7D99]">Working Hours</div>
                    <p className="text-sm text-[#CCD5E3]">{settings.workingHours}</p>
                  </div>
                </div>
              )}
            </div>

            {mapsEmbedUrl && (
              <div className="overflow-hidden rounded-2xl border border-slate-400/20">
                <iframe
                  title={`${locationDisplay} — Map`}
                  src={mapsEmbedUrl}
                  className="h-64 w-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            )}
          </div>

          {/* Enquiry & Feedback Tabs */}
          <div className="glass-panel rounded-2xl p-6 sm:p-8">
            <div className="mb-6 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#0A1224] p-1">
              <button
                onClick={() => setTab('enquiry')}
                className={`min-h-[44px] rounded-lg px-2 py-2.5 text-xs font-semibold ${
                  tab === 'enquiry' ? 'bg-[#F49B5A] font-semibold text-[#060B16]' : 'text-[#96A5BD]'
                }`}
              >
                {t('contact.tabEnquiry')}
              </button>
              <button
                onClick={() => setTab('feedback')}
                className={`min-h-[44px] rounded-lg px-2 py-2.5 text-xs font-semibold ${
                  tab === 'feedback' ? 'bg-[#F49B5A] font-semibold text-[#060B16]' : 'text-[#96A5BD]'
                }`}
              >
                {t('contact.tabFeedback')}
              </button>
            </div>

            {tab === 'enquiry' ? (
              submittedRef ? (
                <div className="py-10 text-center">
                  <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-emerald-400" />
                  <h3 className="font-display text-2xl font-bold text-white sm:text-3xl">
                    {t('contact.receivedTitle')}
                  </h3>
                  {submittedRef === 'WHATSAPP' ? (
                    <p className="mt-2 text-sm text-[#96A5BD]">
                      Your enquiry is ready to send on WhatsApp to{' '}
                      <span className="font-mono font-bold text-[#F8B17C]">{settings.phone}</span>.
                    </p>
                  ) : (
                    <p className="mt-2 text-sm text-[#96A5BD]">
                      {t('contact.refId')}{' '}
                      <span className="font-mono font-bold text-[#F8B17C]">{submittedRef}</span>
                    </p>
                  )}
                  <button
                    onClick={() => setSubmittedRef('')}
                    className="btn-secondary mt-6"
                  >
                    {t('contact.sendAnother')}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleEnquiry} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label-field">{t('contact.fullName')}</label>
                      <input
                        required
                        value={form.customerName}
                        onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="label-field">{t('contact.phoneNumber')}</label>
                      <input
                        required
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        className="input-field"
                      />
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label-field">{t('contact.emailReq')}</label>
                      <input
                        required
                        type="email"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="label-field">{t('contact.buyerType')}</label>
                      <select
                        value={form.customerType}
                        onChange={(e) =>
                          setForm({ ...form, customerType: e.target.value as 'retail' | 'wholesale' })
                        }
                        className="input-field"
                      >
                        <option value="retail">{t('contact.buyerRetail')}</option>
                        <option value="wholesale">{t('contact.buyerWholesale')}</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="label-field">{t('contact.enquiryType')}</label>
                      <select
                        value={form.enquiryType}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            enquiryType: e.target.value as 'product' | 'bulk' | 'general',
                          })
                        }
                        className="input-field"
                      >
                        <option value="general">{t('contact.typeGeneral')}</option>
                        <option value="product">{t('contact.typeProduct')}</option>
                        <option value="bulk">{t('contact.typeBulk')}</option>
                      </select>
                    </div>
                    <div>
                      <label className="label-field">{t('contact.partName')}</label>
                      <input
                        value={form.productName}
                        onChange={(e) => setForm({ ...form, productName: e.target.value })}
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="label-field">{t('contact.partNo')}</label>
                      <input
                        value={form.partNumber}
                        onChange={(e) => setForm({ ...form, partNumber: e.target.value })}
                        className="input-field font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="label-field">{t('contact.message')}</label>
                    <textarea
                      required
                      rows={4}
                      value={form.message}
                      onChange={(e) => setForm({ ...form, message: e.target.value })}
                      placeholder={t('contact.messagePlaceholder')}
                      className="input-field"
                    />
                  </div>
                  <button disabled={sending} type="submit" className="btn-primary w-full py-3">
                    <Send className="h-4 w-4" />
                    {sending ? t('contact.sending') : t('contact.submitEnquiry')}
                  </button>
                </form>
              )
            ) : (
              <form onSubmit={handleFeedback} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label-field">{t('contact.fbName')}</label>
                    <input
                      required
                      value={fb.authorName}
                      onChange={(e) => setFb({ ...fb, authorName: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-field">{t('contact.fbWorkshop')}</label>
                    <input
                      value={fb.companyName}
                      onChange={(e) => setFb({ ...fb, companyName: e.target.value })}
                      className="input-field"
                    />
                  </div>
                </div>
                <div>
                  <label className="label-field">{t('contact.fbRating')}</label>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setFb({ ...fb, rating: n })}
                        className={`inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold ${
                          fb.rating >= n
                            ? 'border-[#F49B5A] bg-[#F49B5A]/15 text-[#F8B17C]'
                            : 'border-white/10 text-[#6C7D99]'
                        }`}
                      >
                        <Star className="h-3.5 w-3.5 fill-current" />
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="label-field">{t('contact.fbComment')}</label>
                  <textarea
                    required
                    rows={4}
                    value={fb.comment}
                    onChange={(e) => setFb({ ...fb, comment: e.target.value })}
                    placeholder={t('contact.fbPlaceholder')}
                    className="input-field"
                  />
                </div>
                <button disabled={sending} type="submit" className="btn-primary w-full py-3">
                  {sending ? t('contact.fbSubmitting') : t('contact.fbSubmit')}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
