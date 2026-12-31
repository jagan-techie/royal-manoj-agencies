import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  MessageSquare,
  FileText,
  Users,
  Boxes,
  Settings,
  Star,
  Download,
  Plus,
  Edit3,
  Trash2,
  Upload,
  AlertTriangle,
  ShieldAlert,
  Bell,
  Bot,
  Building2,
} from 'lucide-react';
import { PanduAdminPanel } from '../components/pandu/PanduAdminPanel';
import { AboutAdminPanel } from '../components/about/AboutAdminPanel';
import { useAuth } from '../context/AuthContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useToast } from '../context/ToastContext';
import { apiRequest, downloadAuthenticatedCsv } from '../lib/api';
import { formatMoney } from '../lib/format';
import {
  Product,
  OrderRecord,
  EnquiryRecord,
  QuotationRecord,
  ReviewRecord,
  User,
  SiteSettings,
  Banner,
  Testimonial,
} from '../types';
import { StatusBadge, StockBadge, Modal, ConfirmDialog } from '../components/ui/Primitives';

type AdminTab =
  | 'analytics'
  | 'products'
  | 'orders'
  | 'enquiries'
  | 'quotations'
  | 'customers'
  | 'inventory'
  | 'reviews'
  | 'pandu'
  | 'about'
  | 'settings';

interface AnalyticsPayload {
  totalProducts: number;
  activeProducts: number;
  totalOrders: number;
  totalEnquiries: number;
  totalQuotations: number;
  pendingWholesale: number;
  verifiedRevenue: number;
  bestSellers: Product[];
  lowStockProducts: Product[];
  enquirySplit: { wholesale: number; retail: number };
  monthlySales: { label: string; orders: number; revenue: number }[];
}

const HOTSPOT_KEYS = [
  '',
  'engine',
  'front-wheel',
  'brakes',
  'suspension',
  'gearbox',
  'cooling',
  'steering',
  'cabin',
  'filters',
  'electrical',
];

export function AdminDashboardPage() {
  const { user, isAdmin, loading: authLoading } = useAuth();
  const { categories, vehicles, refreshConfig } = useSiteConfig();
  const { showToast } = useToast();

  const [tab, setTab] = useState<AdminTab>('analytics');
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [quotations, setQuotations] = useState<QuotationRecord[]>([]);
  const [customers, setCustomers] = useState<User[]>([]);
  const [inventoryLogs, setInventoryLogs] = useState<
    { _id: string; changeType: string; delta: number; previousQty: number; newQty: number; reason?: string; createdAt: string; product?: { name: string; partNumber: string } }[]
  >([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [notifications, setNotifications] = useState<
    { _id: string; title: string; message: string; isRead: boolean; createdAt: string }[]
  >([]);
  const [settingsForm, setSettingsForm] = useState<Partial<SiteSettings>>({});
  const [banners, setBanners] = useState<Banner[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);

  // Product Editor Modal
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [editingProd, setEditingProd] = useState<Product | null>(null);
  const [prodForm, setProdForm] = useState({
    name: '',
    partNumber: '',
    oemReference: '',
    brand: 'OEM Spec',
    category: '',
    shortDescription: '',
    description: '',
    retailPrice: '',
    wholesalePrice: '',
    priceOnRequest: true,
    stockQty: 0,
    lowStockThreshold: 5,
    minOrderQty: 1,
    hotspotKey: '',
    isFeatured: false,
    isBestSeller: false,
    imageUrls: [] as { url: string; alt?: string }[],
    vehicleIds: [] as string[],
  });
  const [uploading, setUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  // Quotation editor modal
  const [quoteModal, setQuoteModal] = useState<QuotationRecord | null>(null);
  const [quotePrices, setQuotePrices] = useState<(string | number)[]>([]);
  const [quoteNotes, setQuoteNotes] = useState('');

  // CMS mini forms
  const [newBannerTitle, setNewBannerTitle] = useState('');
  const [newBannerSubtitle, setNewBannerSubtitle] = useState('');
  const [newTestAuthor, setNewTestAuthor] = useState('');
  const [newTestQuote, setNewTestQuote] = useState('');

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const [an, pr, ord, enq, qtn, cust, inv, rev, notif, setRes, banRes, testRes] =
        await Promise.all([
          apiRequest<{ analytics: AnalyticsPayload }>('/admin/analytics'),
          apiRequest<{ products: Product[] }>('/products', { params: { limit: 60, includeInactive: true } }),
          apiRequest<{ orders: OrderRecord[] }>('/orders'),
          apiRequest<{ enquiries: EnquiryRecord[] }>('/enquiries'),
          apiRequest<{ quotations: QuotationRecord[] }>('/quotations'),
          apiRequest<{ customers: User[] }>('/admin/customers'),
          apiRequest<{ logs: typeof inventoryLogs }>('/admin/inventory'),
          apiRequest<{ reviews: ReviewRecord[] }>('/reviews/admin'),
          apiRequest<{ notifications: typeof notifications }>('/admin/notifications'),
          apiRequest<{ settings: SiteSettings }>('/settings'),
          apiRequest<{ banners: Banner[] }>('/settings/banners'),
          apiRequest<{ testimonials: Testimonial[] }>('/settings/testimonials'),
        ]);
      setAnalytics(an.analytics);
      setProducts(pr.products || []);
      setOrders(ord.orders || []);
      setEnquiries(enq.enquiries || []);
      setQuotations(qtn.quotations || []);
      setCustomers(cust.customers || []);
      setInventoryLogs(inv.logs || []);
      setReviews(rev.reviews || []);
      setNotifications(notif.notifications || []);
      setSettingsForm(setRes.settings || {});
      setBanners(banRes.banners || []);
      setTestimonials(testRes.testimonials || []);
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  }, [isAdmin, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (authLoading) {
    return <div className="pt-32 text-center text-sm text-[#96A5BD]">Verifying admin session...</div>;
  }

  if (!user || !isAdmin) {
    return (
      <div className="mx-auto max-w-lg px-4 pb-20 pt-32 text-center">
        <div className="glass-panel rounded-3xl p-8">
          <ShieldAlert className="mx-auto mb-4 h-12 w-12 text-[#F49B5A]" />
          <h1 className="font-display text-4xl font-bold uppercase text-white">Admin Access Required</h1>
          <p className="mt-2 text-sm text-[#96A5BD]">
            Sign in with an administrator account to manage inventory, pricing tiers, quotations, orders, and business settings.
          </p>
          <Link to="/auth" className="btn-primary mt-6">
            Sign In as Admin
          </Link>
        </div>
      </div>
    );
  }

  const openNewProduct = () => {
    setEditingProd(null);
    setProdForm({
      name: '',
      partNumber: '',
      oemReference: '',
      brand: 'OEM Spec',
      category: categories[0]?._id || '',
      shortDescription: '',
      description: '',
      retailPrice: '',
      wholesalePrice: '',
      priceOnRequest: true,
      stockQty: 0,
      lowStockThreshold: 5,
      minOrderQty: 1,
      hotspotKey: '',
      isFeatured: false,
      isBestSeller: false,
      imageUrls: [],
      vehicleIds: [],
    });
    setProdModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProd(p);
    setProdForm({
      name: p.name,
      partNumber: p.partNumber,
      oemReference: p.oemReference || '',
      brand: p.brand,
      category: p.category?._id || '',
      shortDescription: p.shortDescription || '',
      description: p.description,
      retailPrice: p.retailPrice != null ? String(p.retailPrice) : '',
      wholesalePrice: p.wholesalePrice != null ? String(p.wholesalePrice) : '',
      priceOnRequest: p.priceOnRequest,
      stockQty: p.stockQty,
      lowStockThreshold: p.lowStockThreshold,
      minOrderQty: p.minOrderQty,
      hotspotKey: p.hotspotKey || '',
      isFeatured: p.isFeatured,
      isBestSeller: p.isBestSeller,
      imageUrls: p.images || [],
      vehicleIds: (p.compatibility || []).map((c) => c.vehicleModel?._id).filter(Boolean) as string[],
    });
    setProdModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiRequest<{ image: { url: string; publicId?: string } }>('/uploads/image', {
        method: 'POST',
        body: fd,
      });
      setProdForm((prev) => ({
        ...prev,
        imageUrls: [...prev.imageUrls, { url: res.image.url, alt: prev.name }],
      }));
      showToast('Image uploaded successfully!', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setUploading(false);
    }
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const retail = prodForm.retailPrice === '' ? null : Number(prodForm.retailPrice);
    const wholesale = prodForm.wholesalePrice === '' ? null : Number(prodForm.wholesalePrice);

    const payload = {
      name: prodForm.name,
      partNumber: prodForm.partNumber,
      oemReference: prodForm.oemReference || undefined,
      brand: prodForm.brand,
      category: prodForm.category,
      shortDescription: prodForm.shortDescription,
      description: prodForm.description,
      retailPrice: retail,
      wholesalePrice: wholesale,
      priceOnRequest: prodForm.priceOnRequest,
      stockQty: Number(prodForm.stockQty),
      lowStockThreshold: Number(prodForm.lowStockThreshold),
      minOrderQty: Number(prodForm.minOrderQty),
      hotspotKey: prodForm.hotspotKey || undefined,
      isFeatured: prodForm.isFeatured,
      isBestSeller: prodForm.isBestSeller,
      images: prodForm.imageUrls,
      pricingTiers: [
        { minQty: 1, maxQty: 5, unitPrice: prodForm.priceOnRequest ? null : retail, label: 'Retail (1–5)', isCustomQuote: prodForm.priceOnRequest || retail == null },
        { minQty: 6, maxQty: 20, unitPrice: prodForm.priceOnRequest ? null : wholesale ?? retail, label: 'Wholesale (6–20)', isCustomQuote: prodForm.priceOnRequest || (wholesale == null && retail == null) },
        { minQty: 21, maxQty: null, unitPrice: null, label: 'Bulk Quotation (21+)', isCustomQuote: true },
      ],
      compatibility: prodForm.vehicleIds.map((vid) => ({ vehicleModelId: vid, variants: [] })),
    };

    try {
      if (editingProd) {
        await apiRequest(`/products/${editingProd._id}`, { method: 'PUT', body: payload as unknown as BodyInit });
        showToast('Product updated!', 'success');
      } else {
        await apiRequest('/products', { method: 'POST', body: payload as unknown as BodyInit });
        showToast('Product created!', 'success');
      }
      setProdModalOpen(false);
      await loadAll();
      refreshConfig();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/products/${deleteTarget._id}`, { method: 'DELETE' });
      showToast('Product deleted.', 'success');
      setDeleteTarget(null);
      loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const updateOrderStatus = async (id: string, orderStatus: string, paymentStatus?: string) => {
    try {
      await apiRequest(`/orders/${id}/status`, {
        method: 'PATCH',
        body: { orderStatus, paymentStatus } as unknown as BodyInit,
      });
      showToast('Order updated.', 'success');
      loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const updateWholesaleStatus = async (id: string, wholesaleStatus: 'approved' | 'rejected') => {
    try {
      await apiRequest(`/admin/customers/${id}/wholesale`, {
        method: 'PATCH',
        body: { wholesaleStatus } as unknown as BodyInit,
      });
      showToast(`Customer wholesale status: ${wholesaleStatus}`, 'success');
      loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const saveQuotationResponse = async () => {
    if (!quoteModal) return;
    try {
      await apiRequest(`/quotations/${quoteModal._id}`, {
        method: 'PATCH',
        body: {
          status: 'quoted',
          adminNotes: quoteNotes,
          items: quoteModal.items.map((item, idx) => ({
            ...item,
            quotedUnitPrice: quotePrices[idx] === '' ? null : Number(quotePrices[idx]),
          })),
        } as unknown as BodyInit,
      });
      showToast('Quotation pricing sent!', 'success');
      setQuoteModal(null);
      loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/settings', { method: 'PUT', body: settingsForm as unknown as BodyInit });
      await refreshConfig();
      showToast('Business settings saved!', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'analytics', label: 'Analytics', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    { id: 'enquiries', label: 'Enquiries', icon: MessageSquare },
    { id: 'quotations', label: 'Quotations', icon: FileText },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'inventory', label: 'Inventory', icon: Boxes },
    { id: 'reviews', label: 'Reviews', icon: Star },
    { id: 'pandu', label: 'PANDU AI', icon: Bot },
    { id: 'about', label: 'About Us', icon: Building2 },
    { id: 'settings', label: 'CMS & Settings', icon: Settings },
  ];

  const maxMonthlyOrders = Math.max(1, ...(analytics?.monthlySales.map((m) => m.orders) || [1]));

  return (
    <div className="min-h-screen bg-[#060B16] pb-20 pt-24">
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-10">
        {/* Top Bar */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <span className="text-[12px] font-semibold text-[#F49B5A]">
              Operations Console
            </span>
            <h1 className="mt-1 font-display text-3xl font-bold leading-[1.18] tracking-[0.01em] text-white sm:text-4xl">
              Admin Dashboard
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => downloadAuthenticatedCsv('/orders/export/csv', 'orders.csv').catch((e) => showToast(e.message, 'error'))}
              className="btn-secondary py-2 text-xs"
            >
              <Download className="h-3.5 w-3.5" /> Export Orders CSV
            </button>
            <button
              onClick={() => downloadAuthenticatedCsv('/enquiries/export/csv', 'enquiries.csv').catch((e) => showToast(e.message, 'error'))}
              className="btn-secondary py-2 text-xs"
            >
              <Download className="h-3.5 w-3.5" /> Export Enquiries CSV
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mb-8 flex gap-2 overflow-x-auto pb-2">
          {navItems.map((n) => (
            <button
              key={n.id}
              onClick={() => setTab(n.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold uppercase tracking-wider transition-all ${
                tab === n.id
                  ? 'border-[#F49B5A] bg-[#F49B5A] font-semibold text-[#060B16] shadow-glow'
                  : 'border-white/10 bg-[#0E172B] text-[#96A5BD] hover:border-white/25 hover:text-white'
              }`}
            >
              <n.icon className="h-4 w-4" />
              {n.label}
            </button>
          ))}
        </div>

        {/* ANALYTICS */}
        {tab === 'analytics' && analytics && (
          <div className="space-y-8">
            {(() => {
              const pricedStockValue = products.reduce(
                (sum, p) => (p.retailPrice != null && p.stockQty > 0 ? sum + p.retailPrice * p.stockQty : sum),
                0
              );
              const pendingQuotes = quotations.filter((q) => q.status === 'pending').length;
              const conversion =
                analytics.totalEnquiries > 0
                  ? Math.round((analytics.totalOrders / analytics.totalEnquiries) * 100)
                  : 0;
              return (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                  {[
                    { label: 'Total Products', value: analytics.totalProducts, sub: `${analytics.activeProducts} active` },
                    { label: 'Stock Value (Priced)', value: pricedStockValue > 0 ? formatMoney(pricedStockValue) : '—', sub: 'Configured retail qty' },
                    { label: 'Total Orders', value: analytics.totalOrders, sub: `${conversion}% vs enquiries` },
                    { label: 'Enquiries', value: analytics.totalEnquiries, sub: `${analytics.enquirySplit.wholesale} wholesale · ${analytics.enquirySplit.retail} retail` },
                    { label: 'Pending Quotes', value: pendingQuotes, sub: `${analytics.totalQuotations} total RFQs` },
                    { label: 'Paid Revenue', value: formatMoney(analytics.verifiedRevenue), sub: 'Verified paid only' },
                  ].map((k) => (
                    <div key={k.label} className="glass-panel rounded-xl p-4">
                      <div className="text-[11px] font-medium text-[#96A5BD]">{k.label}</div>
                      <div className="mt-1.5 font-display text-2xl font-bold text-white tabular-nums">
                        {k.value}
                      </div>
                      <div className="mt-1 text-[11px] text-[#6C7D99]">{k.sub}</div>
                    </div>
                  ))}
                </div>
              );
            })()}

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Monthly Orders Trend Chart */}
              <div className="card-surface rounded-2xl p-6">
                <h3 className="mb-4 font-display text-2xl font-bold uppercase text-white">
                  Monthly Order Trend
                </h3>
                {analytics.monthlySales.length === 0 ? (
                  <p className="py-10 text-center text-sm text-[#6C7D99]">
                    No order records yet. Trends populate automatically as real orders come in.
                  </p>
                ) : (
                  <div className="flex h-44 items-end gap-3 pt-4">
                    {analytics.monthlySales.map((m) => (
                      <div key={m.label} className="flex flex-1 flex-col items-center gap-2">
                        <span className="font-mono text-xs text-white">{m.orders}</span>
                        <div
                          className="w-full rounded-t-lg bg-gradient-to-t from-[#D4783A] to-[#F8B17C]"
                          style={{ height: `${Math.max(12, (m.orders / maxMonthlyOrders) * 120)}px` }}
                        />
                        <span className="font-mono text-[10px] text-[#6C7D99]">{m.label}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Wholesale vs Retail Enquiries & Notifications */}
              <div className="card-surface rounded-2xl p-6">
                <h3 className="mb-4 flex items-center gap-2 font-display text-2xl font-bold uppercase text-white">
                  <Bell className="h-5 w-5 text-[#F49B5A]" /> Recent Admin Alerts
                </h3>
                <div className="max-h-52 space-y-2.5 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="py-8 text-center text-sm text-[#6C7D99]">All caught up — no unread alerts.</p>
                  ) : (
                    notifications.slice(0, 6).map((n) => (
                      <div key={n._id} className="rounded-xl border border-white/10 bg-[#0B1426] p-3 text-xs">
                        <div className="font-semibold text-white">{n.title}</div>
                        <div className="mt-0.5 text-[#96A5BD]">{n.message}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {analytics.lowStockProducts.length > 0 && (
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.05] p-5">
                <h3 className="mb-3 flex items-center gap-2 font-display text-xl font-bold uppercase text-amber-300">
                  <AlertTriangle className="h-5 w-5" /> Low Stock Alerts
                </h3>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {analytics.lowStockProducts.map((p) => (
                    <div key={p._id} className="low-stock-row flex items-center justify-between rounded-lg bg-black/40 px-3 py-2 text-xs">
                      <span className="truncate font-semibold text-white">{p.name}</span>
                      <span className="font-mono text-amber-400">{p.stockQty} left</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* PRODUCTS */}
        {tab === 'products' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-[#96A5BD]">{products.length} products in database</p>
              <button onClick={openNewProduct} className="btn-primary">
                <Plus className="h-4 w-4" /> Add Product
              </button>
            </div>

            <div className="card-surface overflow-x-auto rounded-2xl">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-[10px] uppercase tracking-wider text-[#6C7D99]">
                  <tr>
                    <th className="p-4">Part / OEM</th>
                    <th className="p-4">Name</th>
                    <th className="p-4">Category</th>
                    <th className="p-4">Retail / Wholesale</th>
                    <th className="p-4">Stock</th>
                    <th className="p-4">3D Hotspot</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {products.map((p) => (
                    <tr key={p._id} className="hover:bg-white/[0.02]">
                      <td className="p-4 font-mono text-[#F8B17C]">{p.partNumber}</td>
                      <td className="p-4 font-semibold text-white">{p.name}</td>
                      <td className="p-4 text-[#96A5BD]">{p.category?.name}</td>
                      <td className="p-4 font-mono text-[#CCD5E3]">
                        {p.priceOnRequest
                          ? 'On Request'
                          : `${p.retailPrice ?? '—'} / ${p.wholesalePrice ?? '—'}`}
                      </td>
                      <td className="p-4">
                        <StockBadge status={p.stockStatus} stockQty={p.stockQty} />
                      </td>
                      <td className="p-4 font-mono text-[#96A5BD]">{p.hotspotKey || '—'}</td>
                      <td className="p-4 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            onClick={() => openEditProduct(p)}
                            className="rounded-lg border border-white/10 p-1.5 text-[#CCD5E3] hover:border-[#F49B5A] hover:text-white"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(p)}
                            className="rounded-lg border border-white/10 p-1.5 text-[#CCD5E3] hover:border-red-500 hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="card-surface rounded-2xl p-10 text-center text-sm text-[#6C7D99]">
                No orders yet.
              </div>
            ) : (
              orders.map((o) => (
                <div key={o._id} className="card-surface flex flex-col gap-4 rounded-2xl p-5 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-base font-bold text-white">{o.referenceNumber}</span>
                      <StatusBadge status={o.orderStatus} />
                      <StatusBadge status={o.paymentStatus} />
                      <span className="rounded bg-white/[0.06] px-2 py-0.5 text-[10px] uppercase text-[#CCD5E3]">
                        {o.orderType}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-[#96A5BD]">
                      {o.customerInfo.name} · {o.customerInfo.email} · {o.customerInfo.phone}
                    </div>
                    <div className="mt-1 font-mono text-xs text-[#6C7D99]">
                      {o.items.map((i) => `${i.partNumber}×${i.qty}`).join(', ')} ·{' '}
                      {o.total != null ? formatMoney(o.total, o.currency) : 'Quote Required'}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <select
                      value={o.orderStatus}
                      onChange={(e) => updateOrderStatus(o._id, e.target.value, o.paymentStatus)}
                      className="input-field w-auto py-1.5 text-xs"
                    >
                      {['pending', 'confirmed', 'processing', 'dispatched', 'delivered', 'cancelled'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    <select
                      value={o.paymentStatus}
                      onChange={(e) => updateOrderStatus(o._id, o.orderStatus, e.target.value)}
                      className="input-field w-auto py-1.5 text-xs"
                    >
                      {['unpaid', 'pending', 'paid', 'refunded'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* ENQUIRIES */}
        {tab === 'enquiries' && (
          <div className="space-y-4">
            {enquiries.map((e) => (
              <div key={e._id} className="card-surface rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-white">{e.referenceNumber}</span>
                    <span className="ml-2 text-xs text-[#F8B17C]">{e.enquiryType}</span>
                    <span className="ml-2 text-xs text-[#6C7D99]">{e.customerName} ({e.email})</span>
                  </div>
                  <select
                    value={e.status}
                    onChange={async (ev) => {
                      await apiRequest(`/enquiries/${e._id}`, {
                        method: 'PATCH',
                        body: { status: ev.target.value } as unknown as BodyInit,
                      });
                      showToast('Enquiry status updated.', 'success');
                      loadAll();
                    }}
                    className="input-field w-auto py-1 text-xs"
                  >
                    {['new', 'in_review', 'responded', 'closed'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <p className="mt-2 text-xs text-[#CCD5E3]">{e.message}</p>
              </div>
            ))}
            {enquiries.length === 0 && (
              <div className="card-surface rounded-2xl p-10 text-center text-sm text-[#6C7D99]">
                No customer enquiries received yet.
              </div>
            )}
          </div>
        )}

        {/* QUOTATIONS */}
        {tab === 'quotations' && (
          <div className="space-y-4">
            {quotations.map((q) => (
              <div key={q._id} className="card-surface flex flex-col gap-3 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-white">{q.referenceNumber}</span>
                    <StatusBadge status={q.status} />
                  </div>
                  <div className="mt-1 text-xs text-[#96A5BD]">
                    {q.companyName || q.customerName} · {q.items.length} line item(s) · {q.email}
                  </div>
                </div>
                <button
                  onClick={() => {
                    setQuoteModal(q);
                    setQuotePrices(q.items.map((i) => i.quotedUnitPrice ?? ''));
                    setQuoteNotes(q.adminNotes || '');
                  }}
                  className="btn-primary py-2 text-xs"
                >
                  Prepare / Send Quote
                </button>
              </div>
            ))}
            {quotations.length === 0 && (
              <div className="card-surface rounded-2xl p-10 text-center text-sm text-[#6C7D99]">
                No quotation requests yet.
              </div>
            )}
          </div>
        )}

        {/* CUSTOMERS */}
        {tab === 'customers' && (
          <div className="card-surface overflow-x-auto rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-[10px] uppercase tracking-wider text-[#6C7D99]">
                <tr>
                  <th className="p-4">Name</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">Company</th>
                  <th className="p-4">Role / Wholesale</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {customers.map((c) => (
                  <tr key={c._id || c.id}>
                    <td className="p-4 font-semibold text-white">{c.name}</td>
                    <td className="p-4 text-[#96A5BD]">{c.email}</td>
                    <td className="p-4 text-[#CCD5E3]">{c.businessDetails?.companyName || '—'}</td>
                    <td className="p-4">
                      <StatusBadge status={c.role === 'admin' ? 'admin' : c.wholesaleStatus} />
                    </td>
                    <td className="p-4 text-right">
                      {c.role !== 'admin' && (
                        <div className="inline-flex gap-2">
                          <button
                            onClick={() => updateWholesaleStatus((c._id || c.id)!, 'approved')}
                            className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-400 hover:bg-emerald-500/20"
                          >
                            Approve Wholesale
                          </button>
                          <button
                            onClick={() => updateWholesaleStatus((c._id || c.id)!, 'rejected')}
                            className="rounded border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-[11px] font-semibold text-red-400 hover:bg-red-500/20"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* INVENTORY */}
        {tab === 'inventory' && (
          <div className="card-surface overflow-x-auto rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-[10px] uppercase tracking-wider text-[#6C7D99]">
                <tr>
                  <th className="p-4">Date</th>
                  <th className="p-4">Part</th>
                  <th className="p-4">Type</th>
                  <th className="p-4">Change</th>
                  <th className="p-4">Prev → New</th>
                  <th className="p-4">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {inventoryLogs.map((l) => (
                  <tr key={l._id}>
                    <td className="p-4 font-mono text-[#6C7D99]">{new Date(l.createdAt).toLocaleString()}</td>
                    <td className="p-4 font-semibold text-white">{l.product?.partNumber} — {l.product?.name}</td>
                    <td className="p-4 uppercase text-[#F8B17C]">{l.changeType}</td>
                    <td className="p-4 font-mono text-white">{l.delta > 0 ? `+${l.delta}` : l.delta}</td>
                    <td className="p-4 font-mono text-[#96A5BD]">{l.previousQty} → {l.newQty}</td>
                    <td className="p-4 text-[#96A5BD]">{l.reason || '—'}</td>
                  </tr>
                ))}
                {inventoryLogs.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-[#6C7D99]">
                      No stock movement logs yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* REVIEWS */}
        {tab === 'reviews' && (
          <div className="space-y-3">
            {reviews.map((r) => (
              <div key={r._id} className="card-surface flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
                <div className="max-w-2xl">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">{r.authorName}</span>
                    <span className="text-xs text-[#F49B5A]">{'★'.repeat(r.rating)}</span>
                    <StatusBadge status={r.isApproved ? 'approved' : 'pending'} />
                  </div>
                  <p className="mt-1 text-xs text-[#CCD5E3]">{r.comment}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={async () => {
                      await apiRequest(`/reviews/${r._id}`, {
                        method: 'PATCH',
                        body: { isApproved: !r.isApproved } as unknown as BodyInit,
                      });
                      loadAll();
                    }}
                    className="btn-secondary py-1.5 text-xs"
                  >
                    {r.isApproved ? 'Hide' : 'Approve'}
                  </button>
                  <button
                    onClick={async () => {
                      await apiRequest(`/reviews/${r._id}`, { method: 'DELETE' });
                      loadAll();
                    }}
                    className="rounded-lg border border-red-500/30 px-3 py-1.5 text-xs text-red-400"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
            {reviews.length === 0 && (
              <div className="card-surface rounded-2xl p-10 text-center text-sm text-[#6C7D99]">
                No reviews or feedback submitted yet.
              </div>
            )}
          </div>
        )}

        {/* PANDU AI MANAGEMENT */}
        {tab === 'pandu' && <PanduAdminPanel />}

        {/* ABOUT US MANAGEMENT */}
        {tab === 'about' && <AboutAdminPanel />}

        {/* CMS & SETTINGS */}
        {tab === 'settings' && (
          <div className="grid gap-8 lg:grid-cols-2">
            <form onSubmit={saveSettings} className="glass-panel space-y-4 rounded-2xl p-6">
              <h2 className="font-display text-2xl font-bold uppercase text-white">
                Business Contact &amp; Site Settings
              </h2>
              <div className="rounded-xl border border-slate-400/20 bg-[#0A1224] p-4">
                <label className="label-field">Main Brand Logo (PNG / JPG / WEBP)</label>
                <div className="flex flex-wrap items-center gap-3">
                  {settingsForm.logoUrl && (
                    <img
                      src={settingsForm.logoUrl}
                      alt="Brand Logo"
                      className="h-12 w-12 rounded-lg border border-white/15 bg-[#0E172B] object-contain p-1"
                    />
                  )}
                  <label className="btn-secondary cursor-pointer py-2 text-xs">
                    <Upload className="h-3.5 w-3.5" />
                    {uploading ? 'Uploading...' : 'Upload Main Logo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setUploading(true);
                        try {
                          const fd = new FormData();
                          fd.append('image', file);
                          const res = await apiRequest<{ image: { url: string } }>('/uploads/image', {
                            method: 'POST',
                            body: fd,
                          });
                          setSettingsForm((prev) => ({ ...prev, logoUrl: res.image.url }));
                          showToast('Logo uploaded — click Save Business Settings to publish!', 'success');
                        } catch (err) {
                          showToast((err as Error).message, 'error');
                        } finally {
                          setUploading(false);
                        }
                      }}
                    />
                  </label>
                <input
                  placeholder="Or paste logo URL / path"
                  value={settingsForm.logoUrl || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, logoUrl: e.target.value })}
                  className="input-field flex-1 min-w-[180px]"
                />
                </div>
              </div>

              {/* Vehicle PDF Catalogs Uploader */}
              <div className="space-y-3 rounded-xl border border-[#F49B5A]/30 bg-[#0A1224] p-4">
                <div>
                  <label className="label-field mb-0">Vehicle PDF Catalogs (Bolero, Eicher, Heavy Lorries)</label>
                  <p className="mt-0.5 text-[11px] text-[#96A5BD]">
                    Upload PDF catalogs (up to 25MB each) so customers can open them directly from the Spares page and order. Click <strong>Save Business Settings</strong> after uploading.
                  </p>
                </div>
                {(settingsForm.vehicleCatalogs && settingsForm.vehicleCatalogs.length > 0
                  ? settingsForm.vehicleCatalogs
                  : [
                      {
                        key: 'bolero' as const,
                        title: 'Mahindra Bolero (All Types)',
                        subtitle: 'Bolero, Pik-Up, MaxiTruck, Camper & goods vehicle spare parts.',
                        badge: '01 · Bolero',
                        imageUrl: '/images/vehicles/bolero-hero.jpg',
                        pdfUrl: '',
                        pdfName: '',
                      },
                      {
                        key: 'eicher' as const,
                        title: 'Eicher Commercial Vehicles',
                        subtitle: 'Engine, clutch, air-brake, filter & cabin spares for Eicher trucks.',
                        badge: '02 · Eicher',
                        imageUrl: '/images/vehicles/eicher-hero.jpg',
                        pdfUrl: '',
                        pdfName: '',
                      },
                      {
                        key: 'heavy-lorry' as const,
                        title: 'Heavy Lorries & Trucks',
                        subtitle: 'Heavy-duty multi-axle bogie, drivetrain, suspension & brake spares.',
                        badge: '03 · Lorries',
                        imageUrl: '/images/vehicles/lorry-hero.jpg',
                        pdfUrl: '',
                        pdfName: '',
                      },
                    ]
                ).map((cat, idx, arr) => (
                  <div
                    key={cat.key}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0E172B] px-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-white">{cat.title}</div>
                      <div className="truncate text-[10px] text-[#96A5BD]">
                        {cat.pdfUrl ? cat.pdfName || cat.pdfUrl : 'No PDF uploaded yet'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <label className="btn-secondary cursor-pointer px-2.5 py-1.5 text-[11px]">
                        <Upload className="h-3 w-3" />
                        {uploading ? '...' : cat.pdfUrl ? 'Replace PDF' : 'Upload PDF'}
                        <input
                          type="file"
                          accept="application/pdf,.pdf"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            setUploading(true);
                            try {
                              const fd = new FormData();
                              fd.append('pdf', file);
                              const res = await apiRequest<{
                                pdf: { url: string; originalName: string };
                              }>('/uploads/pdf', { method: 'POST', body: fd });
                              const next = arr.map((item, i) =>
                                i === idx
                                  ? { ...item, pdfUrl: res.pdf.url, pdfName: res.pdf.originalName }
                                  : item
                              );
                              setSettingsForm((prev) => ({ ...prev, vehicleCatalogs: next }));
                              showToast(
                                `${cat.title} PDF uploaded — click Save Business Settings to publish!`,
                                'success'
                              );
                            } catch (err) {
                              showToast((err as Error).message, 'error');
                            } finally {
                              setUploading(false);
                              e.target.value = '';
                            }
                          }}
                        />
                      </label>
                      {cat.pdfUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = arr.map((item, i) =>
                              i === idx ? { ...item, pdfUrl: '', pdfName: '' } : item
                            );
                            setSettingsForm((prev) => ({ ...prev, vehicleCatalogs: next }));
                          }}
                          className="rounded-lg border border-red-500/30 bg-red-500/10 px-2 py-1.5 text-[11px] font-semibold text-red-300 hover:bg-red-500/20"
                          title="Remove PDF"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label-field">Business Name</label>
                  <input
                    value={settingsForm.businessName || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, businessName: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-field">Owner / Proprietor Name</label>
                  <input
                    value={settingsForm.ownerName || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, ownerName: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label-field">Location Pin Label</label>
                  <input
                    placeholder="e.g. Royal Manoj Agencies"
                    value={settingsForm.locationLabel || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, locationLabel: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-field">Default Currency</label>
                  <input
                    value={settingsForm.defaultCurrency || 'INR'}
                    onChange={(e) => setSettingsForm({ ...settingsForm, defaultCurrency: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label-field">Latitude</label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g. 17.3850"
                    value={settingsForm.latitude ?? ''}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        latitude: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                    className="input-field font-mono"
                  />
                </div>
                <div>
                  <label className="label-field">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g. 78.4867"
                    value={settingsForm.longitude ?? ''}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        longitude: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                    className="input-field font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="label-field">Google Maps Share Link (Optional)</label>
                <input
                  placeholder="https://maps.app.goo.gl/..."
                  value={settingsForm.googleMapsUrl || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, googleMapsUrl: e.target.value })}
                  className="input-field"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="label-field">Primary Phone Number</label>
                  <input
                    value={settingsForm.phone || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-field">Secondary Phone Number</label>
                  <input
                    value={settingsForm.secondaryPhone || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, secondaryPhone: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-field">WhatsApp Number (with country code)</label>
                  <input
                    value={settingsForm.whatsappNumber || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, whatsappNumber: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>
              <div>
                <label className="label-field">WhatsApp Community Group Invite Link (Optional)</label>
                <input
                  placeholder="https://chat.whatsapp.com/..."
                  value={settingsForm.whatsappCommunityUrl || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, whatsappCommunityUrl: e.target.value })}
                  className="input-field"
                />
                <p className="mt-1 text-[11px] text-[#6C7D99]">
                  Paste your WhatsApp Group or Channel invite URL so visitors can join directly. Leave blank to let them request an invite from your WhatsApp number.
                </p>
              </div>
              <div>
                <label className="label-field">Business Email</label>
                <input
                  value={settingsForm.email || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, email: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-field">Address</label>
                <input
                  value={settingsForm.address || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
                  className="input-field"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  placeholder="City"
                  value={settingsForm.city || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, city: e.target.value })}
                  className="input-field"
                />
                <input
                  placeholder="State"
                  value={settingsForm.state || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, state: e.target.value })}
                  className="input-field"
                />
                <input
                  placeholder="Postal Code"
                  value={settingsForm.postalCode || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, postalCode: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-field">Working Hours</label>
                <input
                  placeholder="e.g. Mon–Sat: 9:00 AM – 7:00 PM"
                  value={settingsForm.workingHours || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, workingHours: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-field">Google Maps Embed URL</label>
                <input
                  placeholder="https://www.google.com/maps/embed?..."
                  value={settingsForm.googleMapsEmbedUrl || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, googleMapsEmbedUrl: e.target.value })}
                  className="input-field"
                />
              </div>
              <div className="space-y-3 rounded-xl border border-white/10 bg-[#0A1224] p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#F8B17C]">
                  Follow Us Social Links (Optional)
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    placeholder="Twitter / X URL (https://x.com/...)"
                    value={settingsForm.socialLinks?.twitter || ''}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        socialLinks: { ...settingsForm.socialLinks, twitter: e.target.value },
                      })
                    }
                    className="input-field text-xs"
                  />
                  <input
                    placeholder="Facebook URL (https://facebook.com/...)"
                    value={settingsForm.socialLinks?.facebook || ''}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        socialLinks: { ...settingsForm.socialLinks, facebook: e.target.value },
                      })
                    }
                    className="input-field text-xs"
                  />
                  <input
                    placeholder="Telegram URL (https://t.me/...)"
                    value={settingsForm.socialLinks?.telegram || ''}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        socialLinks: { ...settingsForm.socialLinks, telegram: e.target.value },
                      })
                    }
                    className="input-field text-xs"
                  />
                  <input
                    placeholder="Instagram URL (https://instagram.com/...)"
                    value={settingsForm.socialLinks?.instagram || ''}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        socialLinks: { ...settingsForm.socialLinks, instagram: e.target.value },
                      })
                    }
                    className="input-field text-xs"
                  />
                </div>
              </div>
              <button type="submit" className="btn-primary w-full py-3">
                Save Business Settings
              </button>
            </form>

            <div className="space-y-6">
              {/* Banners */}
              <div className="card-surface space-y-3 rounded-2xl p-6">
                <h3 className="font-display text-2xl font-bold uppercase text-white">Homepage Banners</h3>
                <div className="flex gap-2">
                  <input
                    placeholder="Banner title"
                    value={newBannerTitle}
                    onChange={(e) => setNewBannerTitle(e.target.value)}
                    className="input-field"
                  />
                  <input
                    placeholder="Subtitle"
                    value={newBannerSubtitle}
                    onChange={(e) => setNewBannerSubtitle(e.target.value)}
                    className="input-field"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!newBannerTitle) return;
                      await apiRequest('/settings/banners', {
                        method: 'POST',
                        body: { title: newBannerTitle, subtitle: newBannerSubtitle } as unknown as BodyInit,
                      });
                      setNewBannerTitle('');
                      setNewBannerSubtitle('');
                      loadAll();
                      refreshConfig();
                    }}
                    className="btn-primary shrink-0 px-4"
                  >
                    Add
                  </button>
                </div>
                {banners.map((b) => (
                  <div key={b._id} className="flex items-center justify-between rounded-lg bg-[#0A1224] px-3 py-2 text-xs">
                    <span className="text-white">{b.title}</span>
                    <button
                      onClick={async () => {
                        await apiRequest(`/settings/banners/${b._id}`, { method: 'DELETE' });
                        loadAll();
                        refreshConfig();
                      }}
                      className="text-red-400"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>

              {/* Testimonials */}
              <div className="card-surface space-y-3 rounded-2xl p-6">
                <h3 className="font-display text-2xl font-bold uppercase text-white">Testimonials</h3>
                <input
                  placeholder="Customer / Workshop Name"
                  value={newTestAuthor}
                  onChange={(e) => setNewTestAuthor(e.target.value)}
                  className="input-field"
                />
                <textarea
                  rows={2}
                  placeholder="Verified quote..."
                  value={newTestQuote}
                  onChange={(e) => setNewTestQuote(e.target.value)}
                  className="input-field"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!newTestAuthor || !newTestQuote) return;
                    await apiRequest('/settings/testimonials', {
                      method: 'POST',
                      body: { authorName: newTestAuthor, quote: newTestQuote, rating: 5 } as unknown as BodyInit,
                    });
                    setNewTestAuthor('');
                    setNewTestQuote('');
                    loadAll();
                    refreshConfig();
                  }}
                  className="btn-primary py-2 text-xs"
                >
                  Add Testimonial
                </button>
                {testimonials.map((t) => (
                  <div key={t._id} className="flex items-center justify-between rounded-lg bg-[#0A1224] px-3 py-2 text-xs">
                    <span className="truncate text-white">{t.authorName}: “{t.quote}”</span>
                    <button
                      onClick={async () => {
                        await apiRequest(`/settings/testimonials/${t._id}`, { method: 'DELETE' });
                        loadAll();
                        refreshConfig();
                      }}
                      className="ml-2 text-red-400"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Product Editor Modal */}
      <Modal
        open={prodModalOpen}
        onClose={() => setProdModalOpen(false)}
        title={editingProd ? 'Edit Spare Part' : 'Add Spare Part'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={saveProduct} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">Product Name *</label>
              <input required value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-field">Part Number *</label>
              <input required value={prodForm.partNumber} onChange={(e) => setProdForm({ ...prodForm, partNumber: e.target.value })} className="input-field font-mono uppercase" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label-field">OEM Ref</label>
              <input value={prodForm.oemReference} onChange={(e) => setProdForm({ ...prodForm, oemReference: e.target.value })} className="input-field font-mono" />
            </div>
            <div>
              <label className="label-field">Brand *</label>
              <input required value={prodForm.brand} onChange={(e) => setProdForm({ ...prodForm, brand: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-field">Category *</label>
              <select required value={prodForm.category} onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })} className="input-field">
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="label-field">Retail Price</label>
              <input type="number" min="0" step="0.01" value={prodForm.retailPrice} onChange={(e) => setProdForm({ ...prodForm, retailPrice: e.target.value })} className="input-field font-mono" />
            </div>
            <div>
              <label className="label-field">Wholesale Price</label>
              <input type="number" min="0" step="0.01" value={prodForm.wholesalePrice} onChange={(e) => setProdForm({ ...prodForm, wholesalePrice: e.target.value })} className="input-field font-mono" />
            </div>
            <div>
              <label className="label-field">Stock Qty</label>
              <input type="number" min="0" value={prodForm.stockQty} onChange={(e) => setProdForm({ ...prodForm, stockQty: Number(e.target.value) })} className="input-field font-mono" />
            </div>
            <div>
              <label className="label-field">MOQ</label>
              <input type="number" min="1" value={prodForm.minOrderQty} onChange={(e) => setProdForm({ ...prodForm, minOrderQty: Number(e.target.value) })} className="input-field font-mono" />
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-[#CCD5E3]">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={prodForm.priceOnRequest} onChange={(e) => setProdForm({ ...prodForm, priceOnRequest: e.target.checked })} />
              Price on Request
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={prodForm.isFeatured} onChange={(e) => setProdForm({ ...prodForm, isFeatured: e.target.checked })} />
              Featured on Homepage
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={prodForm.isBestSeller} onChange={(e) => setProdForm({ ...prodForm, isBestSeller: e.target.checked })} />
              Best Seller
            </label>
          </div>
          <div>
            <label className="label-field">Link to 3D Hero Component Hotspot</label>
            <select value={prodForm.hotspotKey} onChange={(e) => setProdForm({ ...prodForm, hotspotKey: e.target.value })} className="input-field">
              {HOTSPOT_KEYS.map((k) => (
                <option key={k} value={k}>{k || '— None —'}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-field">Compatible Vehicles</label>
            <div className="flex flex-wrap gap-2">
              {vehicles.map((v) => {
                const checked = prodForm.vehicleIds.includes(v._id);
                return (
                  <button
                    key={v._id}
                    type="button"
                    onClick={() =>
                      setProdForm((prev) => ({
                        ...prev,
                        vehicleIds: checked
                          ? prev.vehicleIds.filter((id) => id !== v._id)
                          : [...prev.vehicleIds, v._id],
                      }))
                    }
                    className={`rounded-lg border px-2.5 py-1 text-xs ${
                      checked ? 'border-[#F49B5A] bg-[#F49B5A]/15 text-white' : 'border-white/10 text-[#96A5BD]'
                    }`}
                  >
                    {v.name}
                  </button>
                );
              })}
            </div>
          </div>
          <input placeholder="Short description" value={prodForm.shortDescription} onChange={(e) => setProdForm({ ...prodForm, shortDescription: e.target.value })} className="input-field" />
          <textarea required rows={3} placeholder="Full description *" value={prodForm.description} onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })} className="input-field" />

          <div>
            <label className="label-field">Product Images</label>
            <div className="flex flex-wrap items-center gap-2">
              <label className="btn-secondary cursor-pointer py-2 text-xs">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? 'Uploading...' : 'Upload Image'}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleImageUpload} />
              </label>
              {prodForm.imageUrls.map((img, i) => (
                <div key={i} className="relative h-12 w-12 overflow-hidden rounded border border-white/15">
                  <img src={img.url} alt="" className="h-full w-full object-cover" />
                </div>
              ))}
            </div>
          </div>

          <button type="submit" className="btn-primary w-full py-3">
            {editingProd ? 'Save Changes' : 'Create Product'}
          </button>
        </form>
      </Modal>

      {/* Quote Response Modal */}
      <Modal
        open={Boolean(quoteModal)}
        onClose={() => setQuoteModal(null)}
        title={`Respond to ${quoteModal?.referenceNumber || ''}`}
      >
        {quoteModal && (
          <div className="space-y-4">
            {quoteModal.items.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between gap-3 text-xs">
                <span className="flex-1 text-white">{item.name} (×{item.requestedQty})</span>
                <input
                  type="number"
                  min="0"
                  placeholder="Unit Price"
                  value={quotePrices[idx] ?? ''}
                  onChange={(e) => {
                    const next = [...quotePrices];
                    next[idx] = e.target.value;
                    setQuotePrices(next);
                  }}
                  className="input-field w-32 font-mono"
                />
              </div>
            ))}
            <textarea
              rows={3}
              placeholder="Terms, lead time, GST notes..."
              value={quoteNotes}
              onChange={(e) => setQuoteNotes(e.target.value)}
              className="input-field"
            />
            <button onClick={saveQuotationResponse} className="btn-primary w-full py-2.5">
              Send Quoted Proposal
            </button>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Product"
        message={`Are you sure you want to delete "${deleteTarget?.name}" (${deleteTarget?.partNumber})?`}
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
