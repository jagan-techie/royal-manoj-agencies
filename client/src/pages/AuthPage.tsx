import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Building2, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useToast } from '../context/ToastContext';
import { isStaticHosting } from '../data/staticFallback';
import { BrandLogo } from '../components/ui/BrandLogo';

export function AuthPage() {
  const { login, register } = useAuth();
  const { settings } = useSiteConfig();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [sp] = useSearchParams();

  const [mode, setMode] = useState<'login' | 'register'>(
    sp.get('mode') === 'register' ? 'register' : 'login'
  );
  const [accountType, setAccountType] = useState<'customer' | 'wholesale'>(
    sp.get('type') === 'wholesale' ? 'wholesale' : 'customer'
  );
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    companyName: '',
    gstNumber: '',
    businessType: 'Workshop / Garage',
    city: '',
    state: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isStaticHosting()) {
      showToast(
        `Account login is unavailable in static preview mode. Please contact ${settings.phone || 'our shop desk'} on WhatsApp for wholesale registration or orders.`,
        'info'
      );
      return;
    }
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const u = await login(form.email, form.password);
        showToast(`Welcome back, ${u.name}!`, 'success');
        navigate(u.role === 'admin' ? '/admin' : '/wholesale');
      } else {
        const u = await register({
          name: form.name,
          email: form.email,
          password: form.password,
          phone: form.phone,
          accountType,
          businessDetails:
            accountType === 'wholesale'
              ? {
                  companyName: form.companyName,
                  gstNumber: form.gstNumber,
                  businessType: form.businessType,
                  city: form.city,
                  state: form.state,
                }
              : undefined,
        });
        showToast(
          accountType === 'wholesale'
            ? 'Wholesale account request submitted for admin approval!'
            : 'Account created successfully!',
          'success'
        );
        navigate(u.role === 'admin' ? '/admin' : '/wholesale');
      }
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="carbon-backdrop flex min-h-screen items-center justify-center px-4 pb-20 pt-28">
      <div className="glass-panel w-full max-w-lg rounded-3xl p-7 sm:p-9">
        <div className="mb-6 text-center">
          <div className="mb-4 flex justify-center">
            <BrandLogo size="lg" centered />
          </div>
          <h1 className="font-display text-3xl font-bold leading-[1.2] tracking-[0.01em] text-white">
            {mode === 'login' ? 'Sign in to your account' : 'Create an account'}
          </h1>
          <p className="mt-1 text-xs text-[#96A5BD]">
            Access wholesale pricing, bulk quotations, order history, or admin tools.
          </p>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#0A1224] p-1">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`rounded-lg py-2 text-xs font-semibold uppercase tracking-wider ${
              mode === 'login' ? 'bg-[#F49B5A] font-semibold text-[#060B16]' : 'text-[#96A5BD]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`rounded-lg py-2 text-xs font-semibold uppercase tracking-wider ${
              mode === 'register' ? 'bg-[#F49B5A] font-semibold text-[#060B16]' : 'text-[#96A5BD]'
            }`}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAccountType('customer')}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold ${
                    accountType === 'customer'
                      ? 'border-[#F49B5A] bg-[#F49B5A]/15 text-white'
                      : 'border-white/10 bg-white/[0.03] text-[#96A5BD]'
                  }`}
                >
                  <UserIcon className="h-4 w-4" />
                  Retail Buyer
                </button>
                <button
                  type="button"
                  onClick={() => setAccountType('wholesale')}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold ${
                    accountType === 'wholesale'
                      ? 'border-[#F49B5A] bg-[#F49B5A]/15 text-white'
                      : 'border-white/10 bg-white/[0.03] text-[#96A5BD]'
                  }`}
                >
                  <Building2 className="h-4 w-4" />
                  Wholesale Buyer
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
                  <label className="label-field">Phone</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="label-field">Email Address *</label>
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="input-field"
            />
          </div>

          <div>
            <label className="label-field">Password *</label>
            <input
              required
              type="password"
              minLength={mode === 'register' ? 8 : 1}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={mode === 'register' ? 'Minimum 8 characters' : ''}
              className="input-field"
            />
          </div>

          {mode === 'register' && accountType === 'wholesale' && (
            <div className="space-y-3 rounded-xl border border-white/10 bg-[#0A1224] p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#F49B5A]">
                Business Details (for Wholesale Approval)
              </div>
              <input
                required
                placeholder="Company / Workshop Name *"
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                className="input-field"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  placeholder="GST / Tax ID"
                  value={form.gstNumber}
                  onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
                  className="input-field"
                />
                <select
                  value={form.businessType}
                  onChange={(e) => setForm({ ...form, businessType: e.target.value })}
                  className="input-field"
                >
                  <option>Workshop / Garage</option>
                  <option>Spare Parts Retailer</option>
                  <option>Fleet Operator</option>
                  <option>Wholesale Distributor</option>
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  placeholder="City"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="input-field"
                />
                <input
                  placeholder="State"
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  className="input-field"
                />
              </div>
            </div>
          )}

          <button disabled={submitting} type="submit" className="btn-primary w-full py-3">
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : accountType === 'wholesale'
                  ? 'Register & Apply for Wholesale'
                  : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
