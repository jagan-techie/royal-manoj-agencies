import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  FileText,
  Package,
  MessageSquare,
  Plus,
  Trash2,
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  Upload,
  Download,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { formatMoney } from '../lib/format';
import { OrderRecord, QuotationRecord, EnquiryRecord, Product } from '../types';
import { StatusBadge, EmptyState } from '../components/ui/Primitives';

export function WholesalePortalPage() {
  const { user, refreshUser, isApprovedWholesale } = useAuth();
  const { addItem } = useCart();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'overview' | 'rfq' | 'quotations' | 'orders' | 'enquiries'>('overview');
  const [quickPaste, setQuickPaste] = useState('');
  const [quotations, setQuotations] = useState<QuotationRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [catalog, setCatalog] = useState<Product[]>([]);

  // Wholesale application form
  const [appForm, setAppForm] = useState({
    companyName: user?.businessDetails?.companyName || '',
    gstNumber: user?.businessDetails?.gstNumber || '',
    businessType: user?.businessDetails?.businessType || 'Workshop / Garage',
    address: user?.businessDetails?.address || '',
    city: user?.businessDetails?.city || '',
    state: user?.businessDetails?.state || '',
    postalCode: user?.businessDetails?.postalCode || '',
    vehicleFocus: user?.businessDetails?.vehicleFocus || 'Bolero, Eicher & Heavy Lorries',
    estimatedMonthlyVolume: user?.businessDetails?.estimatedMonthlyVolume || '',
  });
  const [applying, setApplying] = useState(false);

  // Bulk RFQ Builder
  const [rfqLines, setRfqLines] = useState<
    { productId?: string; name: string; partNumber: string; requestedQty: number }[]
  >([{ name: '', partNumber: '', requestedQty: 10 }]);
  const [rfqNotes, setRfqNotes] = useState('');
  const [rfqSubmitting, setRfqSubmitting] = useState(false);

  const loadPortalData = async () => {
    if (!user) return;
    try {
      const [qRes, oRes, eRes, pRes] = await Promise.all([
        apiRequest<{ success: boolean; quotations: QuotationRecord[] }>('/quotations/mine'),
        apiRequest<{ success: boolean; orders: OrderRecord[] }>('/orders/mine'),
        apiRequest<{ success: boolean; enquiries: EnquiryRecord[] }>('/enquiries/mine'),
        apiRequest<{ success: boolean; products: Product[] }>('/products', { params: { limit: 60 } }),
      ]);
      setQuotations(qRes.quotations || []);
      setOrders(oRes.orders || []);
      setEnquiries(eRes.enquiries || []);
      setCatalog(pRes.products || []);
    } catch {
      // handled softly
    }
  };

  useEffect(() => {
    loadPortalData();
  }, [user]);

  if (!user) {
    return (
      <div className="carbon-backdrop mx-auto max-w-3xl px-4 pb-20 pt-32 text-center">
        <div className="glass-panel rounded-3xl p-10">
          <Building2 className="mx-auto mb-4 h-14 w-14 text-[#F49B5A]" />
          <h1 className="font-display text-5xl font-extrabold uppercase text-white">
            Wholesale Buyer Portal
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#96A5BD]">
            Register your workshop, spare-parts retail shop, or commercial fleet to unlock approved wholesale pricing tiers, submit bulk RFQs, and track orders and quotations.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/auth?mode=register&type=wholesale" className="btn-primary px-6 py-3">
              Register as Wholesale Buyer
            </Link>
            <Link to="/auth" className="btn-secondary px-6 py-3">
              Sign In to Existing Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setApplying(true);
    try {
      await apiRequest('/auth/wholesale-apply', {
        method: 'POST',
        body: appForm as unknown as BodyInit,
      });
      await refreshUser();
      showToast('Wholesale application submitted for approval!', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setApplying(false);
    }
  };

  const handleRfqSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validLines = rfqLines.filter((l) => l.name.trim());
    if (validLines.length === 0) {
      showToast('Add at least one part line item.', 'error');
      return;
    }
    setRfqSubmitting(true);
    try {
      const res = await apiRequest<{ success: boolean; quotation: QuotationRecord }>('/quotations', {
        method: 'POST',
        body: {
          customerName: user.name,
          companyName: user.businessDetails?.companyName || '',
          gstNumber: user.businessDetails?.gstNumber || '',
          email: user.email,
          phone: user.phone || 'Not provided',
          items: validLines,
          customerNotes: rfqNotes,
        } as unknown as BodyInit,
      });
      showToast(`Quotation ${res.quotation.referenceNumber} submitted!`, 'success');
      setRfqLines([{ name: '', partNumber: '', requestedQty: 10 }]);
      setRfqNotes('');
      await loadPortalData();
      setTab('quotations');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setRfqSubmitting(false);
    }
  };

  const respondQuote = async (id: string, decision: 'accepted' | 'rejected') => {
    try {
      await apiRequest(`/quotations/${id}/respond`, {
        method: 'PATCH',
        body: { decision } as unknown as BodyInit,
      });
      showToast(`Quotation ${decision}!`, 'success');
      loadPortalData();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  /** Parse pasted or CSV lines like "ENG-ASM-001,10" or "WHL-FRT-002 5" into RFQ rows */
  const importPartLines = (raw: string) => {
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !/^part\s*number/i.test(l));
    const parsed: { productId?: string; name: string; partNumber: string; requestedQty: number }[] = [];
    for (const line of lines) {
      const parts = line.split(/[,\t;]+|\s{2,}/).map((p) => p.trim()).filter(Boolean);
      const pn = (parts[0] || '').toUpperCase();
      const qty = Math.max(1, Number.parseInt(parts[1] || '1', 10) || 1);
      if (!pn) continue;
      const match = catalog.find(
        (c) => c.partNumber.toUpperCase() === pn || (c.oemReference || '').toUpperCase() === pn
      );
      parsed.push({
        productId: match?._id,
        name: match?.name || `Part ${pn}`,
        partNumber: match?.partNumber || pn,
        requestedQty: qty,
      });
    }
    if (parsed.length === 0) {
      showToast('No valid part number lines found.', 'error');
      return;
    }
    setRfqLines((prev) => [...prev.filter((l) => l.name.trim()), ...parsed]);
    setQuickPaste('');
    showToast(`Imported ${parsed.length} part line(s) into Bulk Quote!`, 'success');
  };

  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => importPartLines(String(reader.result || ''));
    reader.readAsText(file);
    e.target.value = '';
  };

  const downloadCsvTemplate = () => {
    const csv = 'PartNumber,Qty\r\nENG-ASM-001,10\r\nWHL-FRT-002,6\r\nBRK-DRM-003,12';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rma-bulk-order-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRepeatOrder = (order: OrderRecord) => {
    let added = 0;
    for (const item of order.items) {
      const match = catalog.find(
        (p) => p._id === item.product || p.partNumber === item.partNumber
      );
      if (match) {
        addItem(match, item.qty);
        added++;
      }
    }
    if (added > 0) {
      showToast(`Re-added ${added} item(s) from ${order.referenceNumber} to your cart!`, 'success');
    } else {
      showToast('Could not match those items in the current active catalog.', 'info');
    }
  };

  return (
    <div className="min-h-screen bg-[#060B16] pb-20 pt-24">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        {/* Header */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <span className="text-[12px] font-semibold text-[#F49B5A]">
              Wholesale &amp; Customer Portal
            </span>
            <h1 className="mt-1 font-display text-3xl font-bold leading-[1.18] tracking-[0.01em] text-white sm:text-4xl">
              Welcome, {user.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#96A5BD]">
              <span>{user.email}</span>
              <span>•</span>
              <StatusBadge status={isApprovedWholesale ? 'approved' : user.wholesaleStatus} />
              {user.businessDetails?.companyName && (
                <span className="text-white">{user.businessDetails.companyName}</span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { id: 'overview', label: 'Overview', icon: Building2 },
              { id: 'rfq', label: 'Bulk Quotation', icon: Plus },
              { id: 'quotations', label: `Quotes (${quotations.length})`, icon: FileText },
              { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
              { id: 'enquiries', label: `Enquiries (${enquiries.length})`, icon: MessageSquare },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id as typeof tab)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  tab === t.id
                    ? 'border-[#F49B5A] bg-[#F49B5A]/15 text-white'
                    : 'border-white/10 bg-white/[0.03] text-[#96A5BD] hover:text-white'
                }`}
              >
                <t.icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Overview / Wholesale Approval Card */}
        {tab === 'overview' && (
          <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
            <div className="space-y-4">
              <div className="glass-panel rounded-2xl p-6">
                <div className="flex items-center gap-3">
                  {isApprovedWholesale ? (
                    <ShieldCheck className="h-8 w-8 text-emerald-400" />
                  ) : user.wholesaleStatus === 'pending' ? (
                    <Clock className="h-8 w-8 text-amber-400" />
                  ) : (
                    <Building2 className="h-8 w-8 text-[#F49B5A]" />
                  )}
                  <div>
                    <h2 className="font-display text-2xl font-bold uppercase text-white">
                      {isApprovedWholesale
                        ? 'Wholesale Account Approved'
                        : user.wholesaleStatus === 'pending'
                          ? 'Approval Pending'
                          : 'Retail Account'}
                    </h2>
                    <p className="text-xs text-[#96A5BD]">
                      {isApprovedWholesale
                        ? 'Wholesale tier rates are automatically displayed across the catalog where configured.'
                        : user.wholesaleStatus === 'pending'
                          ? 'Our team is reviewing your business details.'
                          : 'Submit your business details to unlock wholesale pricing and bulk terms.'}
                    </p>
                  </div>
                </div>
                {user.wholesaleRejectionReason && (
                  <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">
                    Note: {user.wholesaleRejectionReason}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="card-surface rounded-xl p-4 text-center">
                  <div className="font-display text-3xl font-bold text-white">{quotations.length}</div>
                  <div className="text-[11px] uppercase tracking-wider text-[#6C7D99]">Quotations</div>
                </div>
                <div className="card-surface rounded-xl p-4 text-center">
                  <div className="font-display text-3xl font-bold text-white">{orders.length}</div>
                  <div className="text-[11px] uppercase tracking-wider text-[#6C7D99]">Orders</div>
                </div>
                <div className="card-surface rounded-xl p-4 text-center">
                  <div className="font-display text-3xl font-bold text-white">{enquiries.length}</div>
                  <div className="text-[11px] uppercase tracking-wider text-[#6C7D99]">Enquiries</div>
                </div>
              </div>
            </div>

            {!isApprovedWholesale && (
              <form onSubmit={handleApply} className="card-surface space-y-4 rounded-2xl p-6">
                <h3 className="font-display text-2xl font-bold uppercase text-white">
                  Apply for Wholesale Pricing
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    placeholder="Company / Workshop Name *"
                    value={appForm.companyName}
                    onChange={(e) => setAppForm({ ...appForm, companyName: e.target.value })}
                    className="input-field"
                  />
                  <input
                    placeholder="GST / Tax ID"
                    value={appForm.gstNumber}
                    onChange={(e) => setAppForm({ ...appForm, gstNumber: e.target.value })}
                    className="input-field"
                  />
                </div>
                <select
                  value={appForm.businessType}
                  onChange={(e) => setAppForm({ ...appForm, businessType: e.target.value })}
                  className="input-field"
                >
                  <option>Workshop / Garage</option>
                  <option>Spare Parts Retailer</option>
                  <option>Fleet Operator</option>
                  <option>Wholesale Distributor</option>
                </select>
                <input
                  required
                  placeholder="Business Address *"
                  value={appForm.address}
                  onChange={(e) => setAppForm({ ...appForm, address: e.target.value })}
                  className="input-field"
                />
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    required
                    placeholder="City *"
                    value={appForm.city}
                    onChange={(e) => setAppForm({ ...appForm, city: e.target.value })}
                    className="input-field"
                  />
                  <input
                    required
                    placeholder="State *"
                    value={appForm.state}
                    onChange={(e) => setAppForm({ ...appForm, state: e.target.value })}
                    className="input-field"
                  />
                  <input
                    required
                    placeholder="Postal Code *"
                    value={appForm.postalCode}
                    onChange={(e) => setAppForm({ ...appForm, postalCode: e.target.value })}
                    className="input-field"
                  />
                </div>
                <button disabled={applying} type="submit" className="btn-primary">
                  {applying ? 'Submitting...' : 'Submit Wholesale Application'}
                </button>
              </form>
            )}
          </div>
        )}

        {/* Bulk Quotation Builder */}
        {tab === 'rfq' && (
          <form onSubmit={handleRfqSubmit} className="glass-panel space-y-5 rounded-2xl p-6">
            <div>
              <h2 className="font-display text-3xl font-bold text-white">
                Request Bulk Quotation
              </h2>
              <p className="text-xs text-[#96A5BD]">
                Select catalog parts, paste part numbers directly, or upload a CSV file (`PartNumber,Qty`).
              </p>
            </div>

            {/* Quick Order by Part Number + CSV Bulk Upload */}
            <div className="rounded-xl border border-white/10 bg-[#0A1224] p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">
                  Quick Order by Part Number / CSV Import
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={downloadCsvTemplate}
                    className="btn-secondary py-1.5 px-3 text-[11px]"
                  >
                    <Download className="h-3.5 w-3.5" /> CSV Template
                  </button>
                  <label className="btn-secondary cursor-pointer py-1.5 px-3 text-[11px]">
                    <Upload className="h-3.5 w-3.5" /> Upload CSV
                    <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleCsvFile} />
                  </label>
                </div>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <textarea
                  rows={2}
                  value={quickPaste}
                  onChange={(e) => setQuickPaste(e.target.value)}
                  placeholder={'ENG-ASM-001,10\nWHL-FRT-002,6'}
                  className="input-field flex-1 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => importPartLines(quickPaste)}
                  className="btn-secondary shrink-0 px-4 text-xs"
                >
                  Parse &amp; Add Lines
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {rfqLines.map((line, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-[1.5fr_1fr_110px_auto]">
                  <select
                    value={line.productId || ''}
                    onChange={(e) => {
                      const prod = catalog.find((p) => p._id === e.target.value);
                      const next = [...rfqLines];
                      if (prod) {
                        next[idx] = {
                          ...next[idx],
                          productId: prod._id,
                          name: prod.name,
                          partNumber: prod.partNumber,
                        };
                      } else {
                        next[idx] = { ...next[idx], productId: undefined };
                      }
                      setRfqLines(next);
                    }}
                    className="input-field"
                  >
                    <option value="">Select catalog part (or type below)</option>
                    {catalog.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.partNumber} — {p.name}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    placeholder="Part Name *"
                    value={line.name}
                    onChange={(e) => {
                      const next = [...rfqLines];
                      next[idx].name = e.target.value;
                      setRfqLines(next);
                    }}
                    className="input-field"
                  />
                  <input
                    required
                    type="number"
                    min={1}
                    placeholder="Qty"
                    value={line.requestedQty}
                    onChange={(e) => {
                      const next = [...rfqLines];
                      next[idx].requestedQty = Math.max(1, Number(e.target.value) || 1);
                      setRfqLines(next);
                    }}
                    className="input-field font-mono"
                  />
                  <button
                    type="button"
                    disabled={rfqLines.length === 1}
                    onClick={() => setRfqLines(rfqLines.filter((_, i) => i !== idx))}
                    className="rounded-lg border border-white/10 p-2.5 text-[#6C7D99] hover:text-red-400 disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                setRfqLines([...rfqLines, { name: '', partNumber: '', requestedQty: 10 }])
              }
              className="btn-secondary text-xs"
            >
              <Plus className="h-3.5 w-3.5" /> Add Another Line Item
            </button>

            <textarea
              rows={3}
              placeholder="Delivery timeline, target brand preference, or vehicle fleet details..."
              value={rfqNotes}
              onChange={(e) => setRfqNotes(e.target.value)}
              className="input-field"
            />

            <button disabled={rfqSubmitting} type="submit" className="btn-primary px-6 py-3">
              {rfqSubmitting ? 'Submitting RFQ...' : 'Submit Bulk Quotation Request'}
            </button>
          </form>
        )}

        {/* Quotations History */}
        {tab === 'quotations' && (
          <div className="space-y-4">
            {quotations.length === 0 ? (
              <EmptyState
                title="No Quotations Yet"
                description="Submit a bulk quotation request to receive custom wholesale pricing from our team."
                action={
                  <button onClick={() => setTab('rfq')} className="btn-primary">
                    Build Bulk Quote
                  </button>
                }
              />
            ) : (
              quotations.map((q) => (
                <div key={q._id} className="card-surface rounded-2xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                    <div>
                      <span className="font-mono text-base font-bold text-white">
                        {q.referenceNumber}
                      </span>
                      <span className="ml-3 text-xs text-[#6C7D99]">
                        {new Date(q.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <StatusBadge status={q.status} />
                  </div>
                  <div className="mt-3 space-y-1.5 text-xs">
                    {q.items.map((i, idx) => (
                      <div key={idx} className="flex justify-between text-[#CCD5E3]">
                        <span>
                          {i.name} × {i.requestedQty}
                        </span>
                        <span className="font-mono text-white">
                          {i.quotedUnitPrice != null
                            ? `${formatMoney(i.quotedUnitPrice, q.currency)}/u`
                            : 'Pending'}
                        </span>
                      </div>
                    ))}
                  </div>
                  {q.totalQuotedAmount != null && (
                    <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
                      <span className="text-xs font-semibold uppercase text-[#96A5BD]">
                        Total Quoted
                      </span>
                      <span className="font-mono text-lg font-bold text-white">
                        {formatMoney(q.totalQuotedAmount, q.currency)}
                      </span>
                    </div>
                  )}
                  {q.adminNotes && (
                    <p className="mt-2 rounded-lg bg-[#0A1224] p-2.5 text-xs text-[#CCD5E3]">
                      Admin Note: {q.adminNotes}
                    </p>
                  )}
                  {q.status === 'quoted' && (
                    <div className="mt-4 flex gap-2">
                      <button
                        onClick={() => respondQuote(q._id, 'accepted')}
                        className="btn-primary py-2 text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Accept Quote
                      </button>
                      <button
                        onClick={() => respondQuote(q._id, 'rejected')}
                        className="btn-secondary py-2 text-xs text-red-400"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Decline
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* Orders History */}
        {tab === 'orders' && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <EmptyState
                title="No Orders Yet"
                description="Orders placed from your cart will appear here with live status tracking."
              />
            ) : (
              orders.map((o) => (
                <div key={o._id} className="card-surface rounded-2xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-white">{o.referenceNumber}</span>
                    <div className="flex gap-2">
                      <StatusBadge status={o.orderStatus} />
                      <StatusBadge status={o.paymentStatus} />
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#96A5BD]">
                    <span>
                      {o.items.length} item(s) ·{' '}
                      {o.total != null ? formatMoney(o.total, o.currency) : 'Quote Required'} ·{' '}
                      {new Date(o.createdAt).toLocaleDateString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRepeatOrder(o)}
                      className="btn-secondary py-1.5 px-3 text-[11px]"
                    >
                      <RotateCcw className="h-3 w-3" /> Repeat Order
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Enquiries History */}
        {tab === 'enquiries' && (
          <div className="space-y-4">
            {enquiries.length === 0 ? (
              <EmptyState
                title="No Enquiries Yet"
                description="Your product and wholesale enquiries will be tracked here."
              />
            ) : (
              enquiries.map((e) => (
                <div key={e._id} className="card-surface rounded-2xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-white">{e.referenceNumber}</span>
                    <StatusBadge status={e.status} />
                  </div>
                  <p className="mt-2 text-xs text-[#CCD5E3]">{e.message}</p>
                  {e.adminResponse && (
                    <p className="mt-2 rounded-lg bg-emerald-500/10 p-2.5 text-xs text-emerald-200">
                      Response: {e.adminResponse}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
