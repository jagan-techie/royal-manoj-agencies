import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { SiteConfigProvider } from './context/SiteConfigContext';
import { ToastProvider } from './context/ToastContext';
import { VehicleProvider } from './context/VehicleContext';
import { CompareProvider } from './context/CompareContext';
import { LanguageProvider } from './context/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { StickyWhatsApp } from './components/layout/StickyWhatsApp';
import { PanduWidget } from './components/pandu/PanduWidget';
import { CompareBar } from './components/product/CompareBar';
import { LanguagePickerModal } from './components/ui/LanguagePickerModal';

import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';

const CatalogPage = lazy(() =>
  import('./pages/CatalogPage').then((m) => ({ default: m.CatalogPage }))
);
const ProductDetailPage = lazy(() =>
  import('./pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
);
const CartPage = lazy(() =>
  import('./pages/CartPage').then((m) => ({ default: m.CartPage }))
);
const OrderTrackingPage = lazy(() =>
  import('./pages/OrderTrackingPage').then((m) => ({ default: m.OrderTrackingPage }))
);
const ContactPage = lazy(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const AboutUsPage = lazy(() =>
  import('./pages/AboutUsPage').then((m) => ({ default: m.AboutUsPage }))
);
const AuthPage = lazy(() =>
  import('./pages/AuthPage').then((m) => ({ default: m.AuthPage }))
);
const WholesalePortalPage = lazy(() =>
  import('./pages/WholesalePortalPage').then((m) => ({ default: m.WholesalePortalPage }))
);
const ComponentExplorerPage = lazy(() =>
  import('./pages/ComponentExplorerPage').then((m) => ({ default: m.ComponentExplorerPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const id = hash.slice(1);
      const timer = window.setTimeout(() => {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
      return () => window.clearTimeout(timer);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
    return undefined;
  }, [pathname, hash]);
  return null;
}

function PageShell({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  return (
    <motion.main
      key={pathname}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="flex-1"
    >
      {children}
    </motion.main>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <ThemeProvider>
          <LanguageProvider>
          <ToastProvider>
            <AuthProvider>
              <SiteConfigProvider>
                <VehicleProvider>
                  <CompareProvider>
                    <CartProvider>
                      <ScrollToTop />
                      <div className="flex min-h-screen flex-col overflow-x-clip bg-[#060B16] text-[#F7F5EF]">
                        <Navbar />
                        <PageShell>
                          <Suspense
                            fallback={
                              <div className="flex min-h-[60vh] items-center justify-center pt-20 text-sm text-[#96A5BD]">
                                Loading module...
                              </div>
                            }
                          >
                            <Routes>
                              <Route path="/" element={<HomePage />} />
                              <Route path="/explorer" element={<ComponentExplorerPage />} />
                              <Route path="/catalog" element={<CatalogPage />} />
                              <Route path="/products/:slug" element={<ProductDetailPage />} />
                              <Route path="/cart" element={<CartPage />} />
                              <Route path="/wholesale" element={<WholesalePortalPage />} />
                              <Route path="/track" element={<OrderTrackingPage />} />
                              <Route path="/about" element={<AboutUsPage />} />
                              <Route path="/contact" element={<ContactPage />} />
                              <Route path="/auth" element={<AuthPage />} />
                              <Route path="/admin" element={<AdminDashboardPage />} />
                              <Route path="*" element={<NotFoundPage />} />
                            </Routes>
                          </Suspense>
                        </PageShell>
                        <Footer />
                        <CompareBar />
                        <StickyWhatsApp />
                        <PanduWidget />
                        <LanguagePickerModal />
                      </div>
                    </CartProvider>
                  </CompareProvider>
                </VehicleProvider>
              </SiteConfigProvider>
            </AuthProvider>
          </ToastProvider>
          </LanguageProvider>
        </ThemeProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
