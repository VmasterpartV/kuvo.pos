import React, { useState, useEffect } from 'react';
import { POSProvider, usePOS } from './context/POSContext';
import { LoginView } from './components/auth/LoginView';
import { UnauthorizedView } from './components/auth/UnauthorizedView';
import { Navbar } from './components/layout/Navbar';
import { BottomNav, type ActiveTab } from './components/layout/BottomNav';
import { ProductGrid } from './components/pos/ProductGrid';
import { CartDrawer } from './components/pos/CartDrawer';
import { CheckoutModal } from './components/pos/CheckoutModal';
import { ReceiptModal } from './components/pos/ReceiptModal';
import { ProductList } from './components/inventory/ProductList';
import { SalesHistory } from './components/sales/SalesHistory';
import { SettingsView } from './components/settings/SettingsView';
import { PublicCatalogView } from './components/catalog/PublicCatalogView';
import { CalculatorView } from './components/calculator/CalculatorView';
import { UpdateProvider } from './context/UpdateContext';
import { UpdatePromptModal } from './components/common/UpdatePromptModal';
import type { Sale } from './types/pos';
import { RefreshCw } from 'lucide-react';

const MainApp: React.FC = () => {
  const { currentUser, persistedUser, authLoading, isUserAuthorized } = usePOS();

  // Unauthenticated guests default to viewing the public catalog directly as a view (no query params needed).
  const [guestView, setGuestView] = useState<'catalog' | 'login'>(() => {
    if (typeof window === 'undefined') return 'catalog';
    const hash = window.location.hash.toLowerCase();
    return hash.includes('login') || hash.includes('admin') ? 'login' : 'catalog';
  });

  // Authenticated sellers can preview the public catalog view
  const [isSellerPreviewingCatalog, setIsSellerPreviewingCatalog] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.location.hash.includes('catalogo');
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('pos');
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState<boolean>(false);
  const [lastCompletedSale, setLastCompletedSale] = useState<Sale | null>(null);

  // Clean any legacy '?catalogo' query parameter and listen to hash navigation
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('catalogo')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('catalogo');
      window.history.replaceState({}, '', url.pathname + (url.search ? url.search : '') + url.hash);
    }

    const handleHashChange = () => {
      const hash = window.location.hash.toLowerCase();
      if (hash.includes('login') || hash.includes('admin')) {
        setGuestView('login');
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // If authenticated seller is previewing the public catalog view
  if ((currentUser || persistedUser) && isUserAuthorized && isSellerPreviewingCatalog) {
    return (
      <PublicCatalogView
        onBackToPos={() => setIsSellerPreviewingCatalog(false)}
      />
    );
  }

  // If checking authentication (only on first load if no saved session)
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col items-center justify-center gap-4 p-4 pt-[calc(env(safe-area-inset-top,0px)+1rem)] pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] animate-in fade-in duration-200">
        <div className="relative">
          <img
            src={`${import.meta.env.BASE_URL}brand-logo.png`}
            alt="KUVO"
            className="w-20 h-20 rounded-3xl shadow-2xl shadow-kuvo-blue/50 border border-kuvo-cream/20 object-cover"
          />
          <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-kuvo-blue flex items-center justify-center border-2 border-slate-900">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-kuvo-cream" />
          </div>
        </div>
        <div className="text-center">
          <h2 className="text-base font-black tracking-wider text-kuvo-cream">KUVO</h2>
          <span className="text-xs text-slate-400 font-medium">Cargando KUVO...</span>
        </div>
      </div>
    );
  }

  // If visitor is NOT authenticated:
  // Public customers see the Catalog VIEW by default with zero params.
  if (!currentUser && !persistedUser) {
    if (guestView === 'login') {
      return <LoginView onOpenCatalog={() => setGuestView('catalog')} />;
    }
    return (
      <PublicCatalogView
        onSellerLogin={() => setGuestView('login')}
      />
    );
  }

  // If authenticated but not authorized in the allowlist, show Unauthorized View
  if (!isUserAuthorized) {
    return <UnauthorizedView />;
  }

  const handleSaleSuccess = (sale: Sale) => {
    setIsCheckoutOpen(false);
    setIsCartOpen(false);
    setLastCompletedSale(sale);
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans select-none">
      {/* Top Header */}
      <Navbar
        onOpenCart={() => setIsCartOpen(true)}
        onNavigateToSettings={() => setActiveTab('settings')}
      />

      {/* Main View Area */}
      <main className="flex-1 flex flex-col overflow-y-auto">
        {activeTab === 'pos' && (
          <ProductGrid
            onOpenCart={() => setIsCartOpen(true)}
            onProceedToCheckout={() => setIsCheckoutOpen(true)}
          />
        )}
        {activeTab === 'inventory' && (
          <ProductList onOpenPublicCatalog={() => setIsSellerPreviewingCatalog(true)} />
        )}
        {activeTab === 'calculator' && (
          <CalculatorView onNavigateToPos={() => setActiveTab('pos')} />
        )}
        {activeTab === 'sales' && <SalesHistory onNavigateToPos={() => setActiveTab('pos')} />}
        {activeTab === 'settings' && <SettingsView onOpenPublicCatalog={() => setIsSellerPreviewingCatalog(true)} />}
      </main>

      {/* Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        onProceedToCheckout={() => setIsCheckoutOpen(true)}
      />

      {/* Checkout Modal */}
      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        onSuccess={handleSaleSuccess}
      />

      {/* Receipt Modal */}
      <ReceiptModal
        isOpen={!!lastCompletedSale}
        sale={lastCompletedSale}
        onClose={() => setLastCompletedSale(null)}
        onNewSale={() => { setActiveTab('pos'); setLastCompletedSale(null); }}
      />

      {/* Mobile Fixed Bottom Nav */}
      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />
    </div>
  );
};

export function App() {
  return (
    <UpdateProvider>
      <POSProvider>
        <MainApp />
        <UpdatePromptModal />
      </POSProvider>
    </UpdateProvider>
  );
}

export default App;
