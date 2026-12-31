import React, { useState, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  ShoppingCart,
  Search,
  User as UserIcon,
  ShieldCheck,
  LogOut,
  Building2,
  BookmarkCheck,
  Globe,
  Sun,
  Moon,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { BrandLogo } from '../ui/BrandLogo';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useMyVehicle } from '../../context/VehicleContext';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { LANGUAGE_OPTIONS } from '../../i18n/translations';

export function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const { totalItems } = useCart();
  const { myVehicle } = useMyVehicle();
  const { settings } = useSiteConfig();
  const { lang, setLang, openLanguagePicker, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const activeLangMeta = LANGUAGE_OPTIONS.find((o) => o.code === lang) || LANGUAGE_OPTIONS[0];

  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    navigate(`/catalog?q=${encodeURIComponent(query.trim())}`);
    setSearchOpen(false);
    setQuery('');
  };

  const navLinks = [
    { to: '/', label: t('nav.showroom'), end: true },
    { to: '/catalog', label: t('nav.parts') },
    { to: '/wholesale', label: t('nav.wholesale') },
    { to: '/track', label: t('nav.track') },
    { to: '/about', label: t('nav.about') },
    { to: '/contact', label: t('nav.contact') },
  ];

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `relative py-1 text-[13px] font-medium transition-colors ${
      isActive ? 'text-white' : 'text-[#96A5BD] hover:text-white'
    }`;

  return (
    <>
      <header
        className={`site-navbar fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
          scrolled
            ? 'scrolled border-b border-[#F49B5A]/20 bg-[#060B16]/94 shadow-[0_12px_36px_rgba(2,6,18,0.65)] md:bg-[#060B16]/86 md:backdrop-blur-xl'
            : 'bg-gradient-to-b from-[#060B16]/92 to-transparent'
        }`}
      >
        <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-1.5 px-2.5 py-2.5 sm:gap-4 sm:px-6 sm:py-3 lg:px-10">
          {/* Brand Wordmark — Stylish Royal Manoj Agencies Crest */}
          <Link to="/" className="group min-w-0 shrink overflow-hidden transition-opacity hover:opacity-95 max-[360px]:origin-left max-[360px]:scale-[0.88]">
            <BrandLogo size="md" showTagline />
          </Link>

          {/* Desktop Navigation with animated active underline */}
          <nav className="hidden items-center gap-6 lg:flex">
            {navLinks.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
                {({ isActive }) => (
                  <>
                    {item.label}
                    {isActive && (
                      <motion.span
                        layoutId="rma-nav-indicator"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-[#F49B5A]"
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Right Actions */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-2.5">
            {myVehicle && (
              <Link
                to={`/catalog?vehicle=${encodeURIComponent(myVehicle.slug || myVehicle.category || '')}`}
                title={`${t('nav.myVehicle')}: ${myVehicle.name}`}
                className="hidden h-9 items-center gap-1.5 rounded-lg border border-[#F49B5A]/35 bg-[#F49B5A]/10 px-2.5 text-[11px] font-medium text-[#F7F5EF] transition-colors hover:border-[#F49B5A] xl:flex"
              >
                <BookmarkCheck className="h-3.5 w-3.5 text-[#F8B17C]" />
                <span className="max-w-[110px] truncate">{myVehicle.name}</span>
              </Link>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#FCD0AD] touch-manipulation transition-colors hover:border-[#F49B5A]/50 hover:text-white sm:h-9 sm:w-9"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={openLanguagePicker}
              className="flex h-8 items-center gap-1 rounded-lg border border-[#F49B5A]/30 bg-[#F49B5A]/10 px-1.5 text-[11px] font-semibold text-[#FCD0AD] touch-manipulation transition-colors hover:border-[#F49B5A] hover:bg-[#F49B5A]/20 sm:h-9 sm:px-2.5 sm:text-xs"
              aria-label={t('lang.chooseTitle')}
              title={t('lang.changeAnytime')}
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{activeLangMeta.shortLabel}</span>
            </button>
            <button
              onClick={() => setSearchOpen((v) => !v)}
              className="hidden h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#CCD5E3] touch-manipulation transition-colors hover:border-[#F49B5A]/50 hover:text-white sm:flex"
              aria-label={t('nav.search')}
            >
              <Search className="h-4 w-4" />
            </button>

            <Link
              to="/cart"
              className="relative hidden h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-xs font-semibold text-[#F7F5EF] touch-manipulation transition-colors hover:border-[#F49B5A]/50 hover:text-white sm:flex"
              aria-label={t('nav.cart')}
            >
              <ShoppingCart className="h-4 w-4" />
              <span>{t('nav.cart')}</span>
              {totalItems > 0 && (
                <span className="ml-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F49B5A] px-1 text-[10px] font-bold text-[#060B16] tabular-nums">
                  {totalItems}
                </span>
              )}
            </Link>

            {user ? (
              <div className="hidden items-center gap-2 sm:flex">
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="flex h-9 items-center gap-1.5 rounded-lg border border-[#F49B5A]/40 bg-[#F49B5A]/15 px-3 text-xs font-semibold text-[#F8B17C] transition-colors hover:bg-[#F49B5A]/25"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {t('nav.admin')}
                  </Link>
                )}
                <Link
                  to="/wholesale"
                  className="flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-xs font-semibold text-[#F7F5EF] hover:border-white/25"
                >
                  <Building2 className="h-3.5 w-3.5 text-[#F49B5A]" />
                  <span className="max-w-[96px] truncate">{user.name.split(' ')[0]}</span>
                </Link>
                <button
                  onClick={() => {
                    logout();
                    navigate('/');
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#96A5BD] hover:border-red-500/40 hover:text-red-400"
                  title={t('nav.signOut')}
                  aria-label={t('nav.signOut')}
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                className="nav-signin-btn hidden h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3.5 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:border-[#F49B5A]/60 hover:bg-[#F49B5A]/15 sm:flex"
              >
                <UserIcon className="h-3.5 w-3.5" />
                {t('nav.signIn')}
              </Link>
            )}

            <button
              onClick={() => setMobileOpen((v) => !v)}
              className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-white touch-manipulation sm:h-9 sm:w-9 lg:hidden"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              {!mobileOpen && totalItems > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F49B5A] px-1 text-[9px] font-bold text-[#060B16] tabular-nums">
                  {totalItems}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Inline Quick Search Dropbar */}
        {searchOpen && (
          <div className="border-t border-white/10 bg-[#0B1426]/95 px-4 py-3 backdrop-blur-xl">
            <form onSubmit={handleSearch} className="mx-auto flex max-w-2xl items-center gap-2">
              <Search className="h-4 w-4 shrink-0 text-[#96A5BD]" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('nav.searchPlaceholder')}
                className="flex-1 bg-transparent text-base text-white placeholder:text-[#6C7D99] focus:outline-none sm:text-sm"
              />
              <button type="submit" className="btn-primary shrink-0 py-2 text-xs">
                {t('nav.search')}
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-[#060B16]/98 px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-20 backdrop-blur-xl lg:hidden">
          {/* Quick Search & Cart inside Mobile Drawer */}
          <div className="mb-5 space-y-3">
            <form
              onSubmit={(e) => {
                handleSearch(e);
                setMobileOpen(false);
              }}
              className="flex items-center gap-2 rounded-xl border border-white/12 bg-[#0E172B] px-3 py-2"
            >
              <Search className="h-4 w-4 shrink-0 text-[#96A5BD]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('nav.searchPlaceholder')}
                className="min-w-0 flex-1 bg-transparent text-base text-white placeholder:text-[#6C7D99] focus:outline-none"
              />
              <button type="submit" className="btn-primary shrink-0 px-3 py-1.5 text-xs">
                {t('nav.search')}
              </button>
            </form>
            <Link
              to="/cart"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-between rounded-xl border border-[#F49B5A]/30 bg-[#0E172B] px-4 py-3 text-sm font-semibold text-white"
            >
              <span className="inline-flex items-center gap-2.5">
                <ShoppingCart className="h-4 w-4 text-[#F8B17C]" />
                {t('nav.cart')}
              </span>
              <span className="rounded-full bg-[#F49B5A] px-2.5 py-0.5 text-xs font-bold text-[#060B16] tabular-nums">
                {totalItems}
              </span>
            </Link>
          </div>

          <nav className="flex flex-col gap-3.5">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className="py-1 font-display text-2xl font-bold text-white hover:text-[#F49B5A]"
              >
                {item.label}
              </NavLink>
            ))}

            {/* Inline Theme Toggle inside Mobile Menu */}
            <div className="mt-2 flex items-center justify-between rounded-2xl border border-[#F49B5A]/20 bg-[#0E172B] px-4 py-3">
              <span className="flex items-center gap-2 text-xs font-semibold text-[#FCD0AD]">
                {theme === 'dark' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
              </span>
              <button
                type="button"
                onClick={toggleTheme}
                className="rounded-lg border border-[#F49B5A]/40 bg-[#F49B5A]/15 px-3 py-1.5 text-xs font-semibold text-white touch-manipulation"
              >
                Switch to {theme === 'dark' ? 'Light' : 'Dark'}
              </button>
            </div>

            {/* Inline Language Settings inside Mobile Menu */}
            <div className="mt-2 rounded-2xl border border-[#F49B5A]/20 bg-[#0E172B] p-4">
              <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-[#FCD0AD]">
                <Globe className="h-3.5 w-3.5" />
                {t('lang.button')} / భాష / भाषा
              </div>
              <div className="grid grid-cols-3 gap-2">
                {LANGUAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setLang(opt.code, false)}
                    className={`rounded-xl border px-2 py-2.5 text-xs font-bold touch-manipulation transition-colors ${
                      lang === opt.code
                        ? 'border-[#F49B5A] bg-[#F49B5A] text-[#060B16]'
                        : 'border-white/10 bg-[#060B16]/60 text-[#CCD5E3] hover:border-[#F49B5A]/50'
                    }`}
                  >
                    {opt.nativeLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="my-1 h-px bg-white/10" />
            {user ? (
              <>
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 font-display text-xl font-bold text-[#F49B5A]"
                  >
                    <ShieldCheck className="h-5 w-5" />
                    {t('nav.adminDashboard')}
                  </Link>
                )}
                <button
                  onClick={() => {
                    logout();
                    setMobileOpen(false);
                    navigate('/');
                  }}
                  className="flex items-center gap-2 text-left text-sm font-semibold text-red-400"
                >
                  <LogOut className="h-4 w-4" />
                  {t('nav.signOut')} ({user.name})
                </button>
              </>
            ) : (
              <Link
                to="/auth"
                onClick={() => setMobileOpen(false)}
                className="btn-primary w-full py-3.5 text-sm"
              >
                {t('nav.signInRegister')}
              </Link>
            )}
          </nav>
        </div>
      )}
    </>
  );
}
