import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Tags,
  QrCode,
  Warehouse,
  ShoppingBag,
  Truck,
  Users,
  ReceiptText,
  RotateCcw,
  Wallet,
  BarChart3,
  Monitor,
  Settings,
  LogOut,
  Menu,
  X,
  Wifi,
  WifiOff,
  Store,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { apiRequest, socket } from './api';
import LoginScreen from './components/LoginScreen';
import MobileScannerPage from './components/MobileScannerPage';
import Dashboard from './components/Dashboard';
import PosBilling from './components/PosBilling';
import ProductsModule from './components/ProductsModule';
import InventoryModule from './components/InventoryModule';
import InvoiceModal from './components/InvoiceModal';
import {
  CategoriesView,
  PurchasesView,
  SuppliersView,
  CustomersView,
  ExpensesView,
} from './components/PartiesAndCatalog';
import {
  SalesHistoryView,
  ReportsView,
  CountersAndStaffView,
  SettingsView,
} from './components/SalesAndReports';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin'] },
  { id: 'pos', label: 'POS Billing', icon: ShoppingCart, roles: ['admin', 'cashier'] },
  { id: 'products', label: 'Products', icon: Package, roles: ['admin'] },
  { id: 'categories', label: 'Categories', icon: Tags, roles: ['admin'] },
  { id: 'qr-labels', label: 'QR / Barcode', icon: QrCode, roles: ['admin'] },
  { id: 'inventory', label: 'Inventory / Stock', icon: Warehouse, roles: ['admin'] },
  { id: 'purchases', label: 'Purchases', icon: ShoppingBag, roles: ['admin'] },
  { id: 'suppliers', label: 'Suppliers', icon: Truck, roles: ['admin'] },
  { id: 'customers', label: 'Customers', icon: Users, roles: ['admin', 'cashier'] },
  { id: 'sales', label: 'Sales History', icon: ReceiptText, roles: ['admin', 'cashier'] },
  { id: 'returns', label: 'Returns & Cancel', icon: RotateCcw, roles: ['admin'] },
  { id: 'expenses', label: 'Expenses', icon: Wallet, roles: ['admin'] },
  { id: 'reports', label: 'Reports', icon: BarChart3, roles: ['admin'] },
  { id: 'counters', label: 'Staff & Counters', icon: Monitor, roles: ['admin'] },
  { id: 'settings', label: 'Settings', icon: Settings, roles: ['admin'] },
];

export default function App() {
  const isScannerRoute = typeof window !== 'undefined' && window.location.pathname.startsWith('/scanner');
  const [user, setUser] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeRoute, setActiveRoute] = useState('dashboard');
  const [activeCounter, setActiveCounter] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(false);
  const [toast, setToast] = useState(null);
  const [invoiceModal, setInvoiceModal] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const fetchData = useCallback(async () => {
    try {
      const res = await apiRequest('/bootstrap');
      setData(res);
      setActiveCounter((prev) => prev || res.counters?.[0] || { id: 'counter-1', name: 'Counter 01 - Main Billing' });
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    if (user) {
      setLoading(true);
      fetchData().finally(() => setLoading(false));
    }
  }, [user, fetchData]);

  useEffect(() => {
    const handler = () => {
      if (user) fetchData();
    };
    socket.on('data_updated', handler);
    return () => socket.off('data_updated', handler);
  }, [user, fetchData]);

  const handleLogin = (loggedInUser) => {
    setUser(loggedInUser);
    setActiveRoute(loggedInUser.role === 'cashier' ? 'pos' : 'dashboard');
    if (loggedInUser.counterId) {
      setActiveCounter({ id: loggedInUser.counterId, name: loggedInUser.counterName });
    }
  };

  if (isScannerRoute) {
    return <MobileScannerPage />;
  }

  if (!user) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const settings = data?.settings || {};
  const isOffline = Boolean(settings.offlineSimulation);

  const renderContent = () => {
    if (loading || !data) {
      return (
        <div className="flex items-center justify-center h-64 text-sm text-slate-500">
          Loading NUVOX Smart Billing Demo...
        </div>
      );
    }

    switch (activeRoute) {
      case 'dashboard':
        return <Dashboard data={data} onNavigate={setActiveRoute} />;
      case 'pos':
        return (
          <PosBilling
            data={data}
            activeCounter={activeCounter}
            currentUser={user}
            onDataRefresh={fetchData}
            onShowToast={showToast}
            onOpenInvoice={setInvoiceModal}
          />
        );
      case 'products':
        return <ProductsModule data={data} onDataRefresh={fetchData} onShowToast={showToast} initialTab="list" />;
      case 'qr-labels':
        return <ProductsModule data={data} onDataRefresh={fetchData} onShowToast={showToast} initialTab="labels" />;
      case 'categories':
        return <CategoriesView data={data} onDataRefresh={fetchData} onShowToast={showToast} />;
      case 'inventory':
        return <InventoryModule data={data} onDataRefresh={fetchData} onShowToast={showToast} />;
      case 'purchases':
        return <PurchasesView data={data} onDataRefresh={fetchData} onShowToast={showToast} />;
      case 'suppliers':
        return <SuppliersView data={data} onDataRefresh={fetchData} onShowToast={showToast} />;
      case 'customers':
        return <CustomersView data={data} onDataRefresh={fetchData} onShowToast={showToast} />;
      case 'sales':
      case 'returns':
        return (
          <SalesHistoryView
            data={data}
            currentUser={user}
            onDataRefresh={fetchData}
            onShowToast={showToast}
            onOpenInvoice={setInvoiceModal}
          />
        );
      case 'expenses':
        return <ExpensesView data={data} onDataRefresh={fetchData} onShowToast={showToast} />;
      case 'reports':
        return <ReportsView data={data} />;
      case 'counters':
        return (
          <CountersAndStaffView
            data={data}
            activeCounter={activeCounter}
            onSelectCounter={(c) => {
              setActiveCounter(c);
              showToast(`Switched to ${c.name}`, 'success');
            }}
          />
        );
      case 'settings':
        return <SettingsView data={data} onDataRefresh={fetchData} onShowToast={showToast} />;
      default:
        return <Dashboard data={data} onNavigate={setActiveRoute} />;
    }
  };

  return (
    <div className="min-h-screen lg:h-screen flex bg-[#F4F6F8] text-slate-900 overflow-x-hidden lg:overflow-hidden">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Dark Charcoal Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 w-[270px] bg-[#11161D] text-slate-300 flex flex-col border-r border-white/5 shadow-2xl transition-all duration-200 lg:static lg:h-full lg:shrink-0 lg:translate-x-0 lg:shadow-none ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } ${desktopSidebarCollapsed ? 'lg:w-[84px]' : 'lg:w-64'}`}
      >
        <div className={`px-4 py-4 border-b border-white/10 ${desktopSidebarCollapsed ? 'lg:px-3' : ''}`}>
          <div className="flex items-center justify-between gap-3">
            <div className={`flex items-center gap-3 min-w-0 ${desktopSidebarCollapsed ? 'lg:justify-center lg:w-full' : ''}`}>
              <div className="w-11 h-11 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center overflow-hidden shrink-0">
                <img
                  src="/inba-logo.jpg"
                  alt="INBA TEXTILS"
                  className="w-9 h-9 rounded-full object-cover bg-white"
                />
              </div>
              {!desktopSidebarCollapsed && (
                <div className="min-w-0">
                  <h1 className="text-sm font-extrabold text-white tracking-wide truncate">INBA TEXTILS</h1>
                  <p className="text-[10px] text-slate-400 mt-0.5">NUVOX Smart Billing</p>
                </div>
              )}
            </div>
            <button onClick={() => setSidebarOpen(false)} className="lg:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {!desktopSidebarCollapsed && (
          <div className="px-3 pt-4 pb-2">
            <p className="px-3 text-[10px] font-bold tracking-[0.18em] text-slate-500 uppercase">Menu</p>
          </div>
        )}

        <nav className="flex-1 min-h-0 overflow-y-auto px-3 pb-3 space-y-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveRoute(item.id);
                  setSidebarOpen(false);
                }}
                title={item.label}
                className={`group w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all cursor-pointer ${desktopSidebarCollapsed ? 'lg:justify-center lg:px-2' : ''} ${
                  active
                    ? 'bg-[#0DE292] text-[#0f1720] shadow-[0_8px_20px_rgba(13,226,146,0.18)]'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition ${active ? 'bg-black/10 text-[#0f1720]' : 'bg-white/[0.03] text-slate-400 group-hover:text-white group-hover:bg-white/[0.06]'}`}>
                  <Icon className="w-4 h-4" />
                </span>
                {!desktopSidebarCollapsed && <span className="truncate">{item.label}</span>}
                {!desktopSidebarCollapsed && active && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#0f1720]/60" />}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10">
          <div className={`rounded-xl bg-white/[0.04] border border-white/5 ${desktopSidebarCollapsed ? 'p-2' : 'p-3'}`}>
            <div className={`flex items-center gap-3 ${desktopSidebarCollapsed ? 'lg:justify-center' : ''}`}>
              <div className="w-9 h-9 rounded-full bg-[#0DE292]/15 text-[#0DE292] flex items-center justify-center text-xs font-extrabold shrink-0">
                {(user.name || 'U').split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()}
              </div>
              {!desktopSidebarCollapsed && (
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white truncate">{user.name}</p>
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">{user.role}</p>
                </div>
              )}
            </div>
            <button
              onClick={() => setUser(null)}
              title="Sign Out"
              className={`mt-3 w-full py-2.5 rounded-lg bg-white/[0.04] hover:bg-red-500/10 border border-white/5 hover:border-red-400/20 text-slate-200 hover:text-red-200 flex items-center justify-center gap-2 text-xs font-semibold transition cursor-pointer ${desktopSidebarCollapsed ? 'lg:px-0' : ''}`}
            >
              <LogOut className="w-3.5 h-3.5" /> {!desktopSidebarCollapsed && 'Sign Out'}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-y-auto">
        {/* Top Bar */}
        <header className="no-print bg-white border-b border-slate-200 px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 sticky top-0 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 text-slate-700"
              title="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              onClick={() => setDesktopSidebarCollapsed((v) => !v)}
              className="hidden lg:inline-flex p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              title={desktopSidebarCollapsed ? 'Open sidebar' : 'Close sidebar'}
            >
              {desktopSidebarCollapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
            </button>
            <span className="shrink-0 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-300 rounded">
              DEMO MODE
            </span>
            {activeCounter && (
              <span className="hidden sm:inline-block text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg truncate max-w-[220px]">
                {activeCounter.name}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5 ${
                isOffline
                  ? 'bg-red-100 text-red-700'
                  : settings.syncStatus === 'SYNC PENDING'
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {isOffline ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
              {settings.syncStatus || 'ONLINE'}
            </span>
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-5 lg:p-6 max-w-[1440px] w-full mx-auto min-w-0">
          {renderContent()}
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`no-print fixed bottom-4 right-4 left-4 sm:left-auto sm:right-5 sm:max-w-sm z-50 px-4 py-3 rounded-xl shadow-lg text-xs font-bold text-white ${
            toast.type === 'error' ? 'bg-red-600' : 'bg-[#1E232B] border border-[#0DE292]'
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* Invoice Print Modal */}
      {invoiceModal && (
        <InvoiceModal
          invoice={invoiceModal}
          settings={settings}
          onClose={() => setInvoiceModal(null)}
        />
      )}
    </div>
  );
}
