import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, ShoppingBag, FileText, CheckCircle2, ArrowRight, MessageCircle } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { isStaticHosting } from '../data/staticFallback';
import { formatMoney, getEffectiveTier, buildWhatsAppUrl } from '../lib/format';
import { EmptyState } from '../components/ui/Primitives';

export function CartPage() {
  const { items, updateQty, removeItem, clearCart } = useCart();
  const { user, isApprovedWholesale } = useAuth();
  const { settings } = useSiteConfig();
  const { showToast } = useToast();

  const [mode, setMode] = useState<'order' | 'quotation'>(isApprovedWholesale ? 'quotation' : 'order');
  const [submitting, setSubmitting] = useState(false);
  const [createdRef, setCreatedRef] = useState<{ kind: string; ref: string } | null>(null);

  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    companyName: user?.businessDetails?.companyName || '',
    gstNumber: user?.businessDetails?.gstNumber || '',
    address: user?.businessDetails?.address || '',
    city: user?.businessDetails?.city || '',
    state: user?.businessDetails?.state || '',
    postalCode: user?.businessDetails?.postalCode || '',
    notes: '',
  });

  if (createdRef) {
    const waUrl = buildWhatsAppUrl(
      settings.whatsappNumber,
      `Hello, I just submitted ${createdRef.kind} reference ${createdRef.ref}. Please assist with confirmation.`
    );
    return (
      <div className="mx-auto max-w-xl px-4 pb-20 pt-32 text-center">
        <div className="glass-panel rounded-3xl p-8">
          <CheckCircle2 className="mx-auto mb-4 h-14 w-14 text-emerald-400" />
          <h1 className="font-display text-4xl font-extrabold uppercase text-white">
            {createdRef.kind} Submitted
          </h1>
          <p className="mt-2 text-sm text-[#96A5BD]">Your tracking reference number is:</p>
          <div className="mt-3 inline-block rounded-xl border border-[#F49B5A]/40 bg-[#F49B5A]/10 px-6 py-3 font-mono text-2xl font-bold text-[#F8B17C]">
            {createdRef.ref}
          </div>
          <p className="mt-4 text-xs text-[#96A5BD]">
            Save this reference number to check status anytime on the Track Order page.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to={`/track?ref=${encodeURIComponent(createdRef.ref)}`} className="btn-primary">
              Track Status <ArrowRight className="h-4 w-4" />
            </Link>
            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500"
              >
                <MessageCircle className="h-4 w-4" />
                Send on WhatsApp
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  let hasQuote = false;
  let total = 0;
  for (const item of items) {
    const t = getEffectiveTier(item.product, item.qty, user);
    if (t.isQuote || t.unitPrice == null) hasQuote = true;
    else total += t.unitPrice * item.qty;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    if (isStaticHosting()) {
      const lines = items.map(
        (i, idx) => `${idx + 1}. ${i.product.name} (${i.product.partNumber}) × ${i.qty}`
      );
      const msg = [
        `${mode === 'order' ? 'New Order Request' : 'Bulk Quotation Request'} — ${settings.businessName}`,
        `Name: ${form.name}`,
        form.companyName ? `Company: ${form.companyName}` : '',
        `Phone: ${form.phone}`,
        `Email: ${form.email}`,
        form.address || form.city ? `Delivery: ${[form.address, form.city, form.state, form.postalCode].filter(Boolean).join(', ')}` : '',
        '',
        'Items:',
        ...lines,
        form.notes ? `\nNotes: ${form.notes}` : '',
      ].filter(Boolean).join('\n');
      const waTarget = buildWhatsAppUrl(settings.whatsappNumber, msg);
      if (waTarget) window.open(waTarget, '_blank', 'noopener,noreferrer');
      showToast('Opening your full parts list on WhatsApp for instant confirmation!', 'success');
      return;
    }
    setSubmitting(true);
    try {
      if (mode === 'order') {
        const res = await apiRequest<{ success: boolean; order: { referenceNumber: string } }>(
          '/orders',
          {
            method: 'POST',
            body: {
              orderType: isApprovedWholesale ? 'wholesale' : 'retail',
              customerInfo: {
                name: form.name,
                email: form.email,
                phone: form.phone,
                companyName: form.companyName,
                gstNumber: form.gstNumber,
                address: form.address,
                city: form.city,
                state: form.state,
                postalCode: form.postalCode,
              },
              items: items.map((i) => ({ productId: i.product._id, qty: i.qty })),
              notes: form.notes,
            } as unknown as BodyInit,
          }
        );
        clearCart();
        setCreatedRef({ kind: 'Order Request', ref: res.order.referenceNumber });
        showToast('Order request submitted!', 'success');
      } else {
        const res = await apiRequest<{ success: boolean; quotation: { referenceNumber: string } }>(
          '/quotations',
          {
            method: 'POST',
            body: {
              customerName: form.name,
              companyName: form.companyName,
              gstNumber: form.gstNumber,
              email: form.email,
              phone: form.phone,
              items: items.map((i) => ({
                productId: i.product._id,
                name: i.product.name,
                partNumber: i.product.partNumber,
                requestedQty: i.qty,
              })),
              customerNotes: form.notes,
            } as unknown as BodyInit,
          }
        );
        clearCart();
        setCreatedRef({ kind: 'Bulk Quotation', ref: res.quotation.referenceNumber });
        showToast('Bulk quotation request sent!', 'success');
      }
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060B16] pb-20 pt-24">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <div className="mb-8 border-b border-white/10 pb-5">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F49B5A]">
            Cart &amp; RFQ Checkout
          </span>
          <h1 className="mt-1 font-display text-4xl font-extrabold uppercase text-white sm:text-5xl">
            Your Parts List
          </h1>
        </div>

        {items.length === 0 ? (
          <EmptyState
            title="Your cart is empty"
            description="Browse commercial spare parts and add components to place an order request or request a bulk wholesale quotation."
            action={
              <Link to="/catalog" className="btn-primary">
                Explore Catalog
              </Link>
            }
          />
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
            {/* Cart Lines */}
            <div className="space-y-4">
              {items.map(({ product, qty }) => {
                const tier = getEffectiveTier(product, qty, user);
                return (
                  <div
                    key={product._id}
                    className="card-surface flex flex-col gap-4 rounded-2xl p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="font-mono text-[11px] font-semibold text-[#F49B5A]">
                        {product.partNumber}
                      </span>
                      <Link to={`/products/${product.slug}`}>
                        <h3 className="font-display text-xl font-bold uppercase text-white hover:text-[#F49B5A]">
                          {product.name}
                        </h3>
                      </Link>
                      <p className="text-xs text-[#96A5BD]">
                        {tier.label}:{' '}
                        <span className="font-mono text-white">
                          {tier.isQuote ? 'Price on Request' : formatMoney(tier.unitPrice, product.currency)}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center rounded-lg border border-white/15 bg-[#0B1426]">
                        <button
                          onClick={() => updateQty(product._id, qty - 1)}
                          className="px-2.5 py-1 text-white"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min={product.minOrderQty || 1}
                          value={qty}
                          onChange={(e) => updateQty(product._id, Number(e.target.value) || 1)}
                          className="w-14 bg-transparent text-center font-mono text-xs text-white focus:outline-none"
                        />
                        <button
                          onClick={() => updateQty(product._id, qty + 1)}
                          className="px-2.5 py-1 text-white"
                        >
                          +
                        </button>
                      </div>
                      <button
                        onClick={() => removeItem(product._id)}
                        className="rounded-lg p-2 text-[#6C7D99] hover:bg-red-500/10 hover:text-red-400"
                        aria-label={`Remove ${product.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}

              <div className="glass-panel flex items-center justify-between rounded-2xl p-5">
                <span className="text-sm font-semibold text-[#CCD5E3]">Estimated Total</span>
                <span className="font-mono text-2xl font-bold text-white tabular-nums">
                  {hasQuote ? 'Custom Quote Required' : formatMoney(total, settings.defaultCurrency)}
                </span>
              </div>
            </div>

            {/* Checkout / Quote Form */}
            <form onSubmit={handleSubmit} className="glass-panel space-y-4 rounded-2xl p-6">
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#0A1224] p-1">
                <button
                  type="button"
                  onClick={() => setMode('order')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold uppercase tracking-wider ${
                    mode === 'order' ? 'bg-[#F49B5A] font-semibold text-[#060B16]' : 'text-[#96A5BD]'
                  }`}
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  Order Request
                </button>
                <button
                  type="button"
                  onClick={() => setMode('quotation')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold uppercase tracking-wider ${
                    mode === 'quotation' ? 'bg-[#F49B5A] font-semibold text-[#060B16]' : 'text-[#96A5BD]'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  Bulk Quote
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label-field">Full Name *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-field">Phone *</label>
                  <input
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <label className="label-field">Email *</label>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="input-field"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label-field">Company / Workshop</label>
                  <input
                    value={form.companyName}
                    onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-field">GST / Tax ID</label>
                  <input
                    value={form.gstNumber}
                    onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>

              {mode === 'order' && (
                <>
                  <div>
                    <label className="label-field">Delivery Address *</label>
                    <input
                      required
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <input
                      required
                      placeholder="City *"
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      className="input-field"
                    />
                    <input
                      required
                      placeholder="State *"
                      value={form.state}
                      onChange={(e) => setForm({ ...form, state: e.target.value })}
                      className="input-field"
                    />
                    <input
                      required
                      placeholder="Postal Code *"
                      value={form.postalCode}
                      onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                      className="input-field"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="label-field">Notes / Fitment Details</label>
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Vehicle chassis number, preferred transport, or urgency..."
                  className="input-field"
                />
              </div>

              <button disabled={submitting} type="submit" className="btn-primary w-full py-3">
                {submitting
                  ? 'Submitting...'
                  : mode === 'order'
                    ? 'Submit Order Request'
                    : 'Request Bulk Quotation'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
