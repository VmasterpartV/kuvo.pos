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

const isCatalogPath = (): boolean => {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.replace(/\/+$/, '');
  const hash = window.location.hash.toLowerCase();
  return path.endsWith('/catalogo') || hash === '#/catalogo' || hash === '#catalogo';
};

const MainApp: React.FC = () => {
  const { currentUser, persistedUser, authLoading, isUserAuthorized } = usePOS();

  // Public catalog view is active when URL path is /catalogo
  const [isCatalogRoute, setIsCatalogRoute] = useState<boolean>(isCatalogPath);

  const [activeTab, setActiveTab] = useState<ActiveTab>('pos');
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState<boolean>(false);
  const [lastCompletedSale, setLastCompletedSale] = useState<Sale | null>(null);

  // Sync routing on browser navigation (Back / Forward buttons)
  useEffect(() => {
    const handleRouteSync = () => {
      setIsCatalogRoute(isCatalogPath());
    };
    window.addEventListener('popstate', handleRouteSync);
    window.addEventListener('hashchange', handleRouteSync);
    return () => {
      window.removeEventListener('popstate', handleRouteSync);
      window.removeEventListener('hashchange', handleRouteSync);
    };
  }, []);

  const navigateToCatalog = () => {
    setIsCatalogRoute(true);
    if (typeof window !== 'undefined' && window.history.pushState) {
      const baseUrl = import.meta.env.BASE_URL || '/';
      const cleanBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
      window.history.pushState({}, '', `${cleanBase}catalogo`);
    }
  };

  const navigateToPos = () => {
    setIsCatalogRoute(false);
    if (typeof window !== 'undefined' && window.history.pushState) {
      const baseUrl = import.meta.env.BASE_URL || '/';
      window.history.pushState({}, '', baseUrl);
    }
  };

  // If on /catalogo path, show the Public Catalog View
  if (isCatalogRoute) {
    return (
      <PublicCatalogView
        onBackToPos={navigateToPos}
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

  // If not authenticated via Google nor saved session, require Google Sign-in as normal
  if (!currentUser && !persistedUser) {
    return <LoginView onOpenCatalog={navigateToCatalog} />;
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
          <ProductList onOpenPublicCatalog={navigateToCatalog} />
        )}
        {activeTab === 'calculator' && (
          <CalculatorView onNavigateToPos={() => setActiveTab('pos')} />
        )}
        {activeTab === 'sales' && <SalesHistory onNavigateToPos={() => setActiveTab('pos')} />}
        {activeTab === 'settings' && <SettingsView onOpenPublicCatalog={navigateToCatalog} />}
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
