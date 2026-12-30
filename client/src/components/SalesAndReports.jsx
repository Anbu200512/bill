import React, { useState, useMemo } from 'react';
import { Printer, RotateCcw, Download, RefreshCw, WifiOff, Wifi, Monitor, ShieldAlert, ReceiptText, BarChart3, Settings2 } from 'lucide-react';
import { apiRequest, formatINR, formatDateTime, exportToCsv } from '../api';

function PageHeader({ kicker, title, subtitle, icon: Icon, actions }) {
  return (
    <div className="ui-page-header">
      <div className="relative flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          {Icon && <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 ring-1 ring-emerald-100"><Icon className="w-5 h-5" /></div>}
          <div>
            <p className="ui-page-kicker">{kicker}</p>
            <h2 className="ui-page-title">{title}</h2>
            <p className="ui-page-subtitle">{subtitle}</p>
          </div>
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

export function SalesHistoryView({ data, currentUser, onDataRefresh, onShowToast, onOpenInvoice }) {
  const { invoices = [] } = data;
  const [search, setSearch] = useState('');
  const [counterFilter, setCounterFilter] = useState(
    currentUser.role === 'cashier' ? currentUser.counterId : 'All'
  );

  const filtered = useMemo(() => {
    return invoices.filter((inv) => {
      if (counterFilter !== 'All' && inv.counterId !== counterFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          String(inv.invoiceNumber || '').toLowerCase().includes(q) ||
          String(inv.customerName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [invoices, counterFilter, search]);

  const handleReturn = async (inv, mode) => {
    const reason = window.prompt(`Enter reason to ${mode === 'cancelled' ? 'cancel' : 'return'} ${inv.invoiceNumber}:`, 'Customer request');
    if (!reason) return;
    try {
      await apiRequest(`/invoices/${inv.id}/return`, {
        method: 'POST',
        body: { reason, mode, actor: currentUser.name },
      });
      onShowToast(`Invoice ${inv.invoiceNumber} ${mode} & stock restored.`, 'success');
      await onDataRefresh();
    } catch (err) {
      onShowToast(err.message, 'error');
    }
  };

  return (
    <div className="ui-page">
      <PageHeader kicker="Sales" title="Sales History" subtitle="View bills, reprint invoices, and process returns." icon={ReceiptText} />
      <div className="ui-card ui-card-pad">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-2">
            <label className="ui-label">Search</label>
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search invoice # or customer..." className="ui-input" />
          </div>
          {currentUser.role === 'admin' && (
            <div>
              <label className="ui-label">Counter</label>
              <select value={counterFilter} onChange={(e) => setCounterFilter(e.target.value)} className="ui-select">
                <option value="All">All Counters</option>
                <option value="counter-1">Counter 01</option>
                <option value="counter-2">Counter 02</option>
                <option value="counter-3">Counter 03</option>
              </select>
            </div>
          )}
        </div>
      </div>

      <div className="ui-card overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="ui-card-title">Invoices</h3>
            <p className="ui-card-subtitle">{filtered.length} record(s)</p>
          </div>
        </div>
        <div className="ui-table-wrap">
          <table className="ui-table min-w-[980px]">
            <thead>
              <tr>
                <th>Invoice #</th><th>Date</th><th>Counter</th><th>Customer</th><th>Payment</th><th>Sync</th><th className="text-right">Total</th><th>Status</th><th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((inv) => (
                <tr key={inv.id}>
                  <td className="font-bold text-slate-900">{inv.invoiceNumber}</td>
                  <td className="text-slate-500 whitespace-nowrap">{formatDateTime(inv.createdAt)}</td>
                  <td>{(inv.counterName || '').split(' - ')[0] || '-'}</td>
                  <td className="text-slate-700">{inv.customerName}</td>
                  <td><span className="ui-badge bg-slate-100 text-slate-700">{inv.paymentMethod}</span></td>
                  <td>
                    <span className={`ui-badge ${inv.syncStatus === 'SYNC_PENDING' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                      {inv.syncStatus || 'SYNCED'}
                    </span>
                  </td>
                  <td className="text-right font-bold text-slate-900">{formatINR(inv.grandTotal)}</td>
                  <td>
                    <span className={`ui-badge uppercase ${inv.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                      {inv.status}
                    </span>
                  </td>
                  <td className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <button onClick={() => onOpenInvoice(inv)} className="p-2 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer" title="Reprint Invoice">
                        <Printer className="w-4 h-4" />
                      </button>
                      {inv.status === 'completed' && (
                        <button onClick={() => handleReturn(inv, 'returned')} className="p-2 rounded-lg hover:bg-amber-50 text-amber-700 cursor-pointer" title="Return / Cancel">
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan="9" className="py-10 text-center text-slate-400">No invoices found.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function ReportsView({ data }) {
  const { invoices = [], products = [], returns = [] } = data;
  const [reportType, setReportType] = useState('sales');

  const completed = invoices.filter((i) => i.status === 'completed');
  const totalSales = completed.reduce((s, i) => s + Number(i.grandTotal || 0), 0);
  const totalGst = completed.reduce((s, i) => s + Number(i.gstAmount || 0), 0);
  const lowStock = products.filter((p) => p.active && p.stock <= (p.lowStockThreshold || 5));

  const handleExport = () => {
    if (reportType === 'sales') {
      exportToCsv('inba-sales-report.csv', completed.map((i) => ({
        Invoice: i.invoiceNumber, Date: i.createdAt, Counter: i.counterName, Customer: i.customerName,
        Payment: i.paymentMethod, Taxable: i.taxableValue, GST: i.gstAmount, GrandTotal: i.grandTotal,
      })));
    } else if (reportType === 'lowstock') {
      exportToCsv('inba-low-stock.csv', lowStock.map((p) => ({
        SKU: p.sku, Name: p.name, Category: p.category, Stock: p.stock, SellingPrice: p.sellingPrice,
      })));
    } else if (reportType === 'returns') {
      exportToCsv('inba-returns-report.csv', returns.map((r) => ({
        Invoice: r.invoiceNumber, Amount: r.amount, Mode: r.mode, Reason: r.reason, Date: r.createdAt,
      })));
    }
  };

  const cards = [
    { label: 'Total Invoices', value: completed.length, className: 'text-slate-900' },
    { label: 'Total Revenue', value: formatINR(totalSales), className: 'text-emerald-700' },
    { label: 'GST Collected', value: formatINR(totalGst), className: 'text-blue-700' },
    { label: 'Returns', value: returns.length, className: 'text-rose-700' },
  ];

  return (
    <div className="ui-page">
      <PageHeader
        kicker="Analytics"
        title="Reports"
        subtitle="Review sales, GST, low stock, and returns."
        icon={BarChart3}
        actions={[
          <button key="export" onClick={handleExport} className="ui-btn-secondary"><Download className="w-4 h-4" /> Export CSV</button>,
          <button key="print" onClick={() => window.print()} className="ui-btn-primary"><Printer className="w-4 h-4" /> Print</button>,
        ]}
      />

      <div className="ui-card ui-card-pad">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'sales', label: 'Sales' },
            { id: 'gst', label: 'GST Report' },
            { id: 'lowstock', label: `Low Stock (${lowStock.length})` },
            { id: 'returns', label: `Returns (${returns.length})` },
          ].map((t) => (
            <button key={t.id} onClick={() => setReportType(t.id)} className={`px-4 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${reportType === t.id ? 'bg-[#0DE292] text-[#111827] shadow-sm' : 'bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100'}`}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div id="printable-report" className="ui-card ui-card-pad space-y-4">
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 xl:grid-cols-4 gap-3">
          {cards.map((c) => (
            <div key={c.label} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-medium text-slate-500">{c.label}</p>
              <p className={`mt-2 text-2xl font-extrabold tracking-tight ${c.className}`}>{c.value}</p>
            </div>
          ))}
        </div>

        {reportType === 'lowstock' ? (
          <div className="ui-table-wrap">
            <table className="ui-table min-w-[560px]">
              <thead><tr><th>SKU</th><th>Product</th><th>Category</th><th className="text-right">Stock</th></tr></thead>
              <tbody>
                {lowStock.map((p) => (
                  <tr key={p.id}>
                    <td className="font-mono text-[11px] text-slate-600">{p.sku}</td>
                    <td className="font-semibold text-slate-800">{p.name}</td>
                    <td className="text-slate-500">{p.category}</td>
                    <td className="text-right font-bold text-red-600">{p.stock}</td>
                  </tr>
                ))}
                {lowStock.length === 0 && <tr><td colSpan="4" className="py-10 text-center text-slate-400">No low-stock items.</td></tr>}
              </tbody>
            </table>
          </div>
        ) : reportType === 'returns' ? (
          <div className="ui-table-wrap">
            <table className="ui-table min-w-[760px]">
              <thead><tr><th>Invoice</th><th>Date</th><th>Mode</th><th>Reason</th><th className="text-right">Amount</th></tr></thead>
              <tbody>
                {returns.map((r) => (
                  <tr key={r.id}>
                    <td className="font-semibold text-slate-800">{r.invoiceNumber}</td>
                    <td className="text-slate-500 whitespace-nowrap">{formatDateTime(r.createdAt)}</td>
                    <td><span className="ui-badge bg-rose-100 text-rose-700 uppercase">{r.mode}</span></td>
                    <td className="text-slate-600">{r.reason}</td>
                    <td className="text-right font-bold text-slate-900">{formatINR(r.amount)}</td>
                  </tr>
                ))}
                {returns.length === 0 && <tr><td colSpan="5" className="py-10 text-center text-slate-400">No returns recorded.</td></tr>}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="ui-table-wrap">
            <table className="ui-table min-w-[820px]">
              <thead><tr><th>Invoice</th><th>Counter</th><th>Mode</th><th className="text-right">Taxable</th><th className="text-right">GST</th><th className="text-right">Grand Total</th></tr></thead>
              <tbody>
                {completed.slice(0, 30).map((i) => (
                  <tr key={i.id}>
                    <td className="font-bold text-slate-900">{i.invoiceNumber}</td>
                    <td>{(i.counterName || '').split(' - ')[0] || '-'}</td>
                    <td><span className="ui-badge bg-slate-100 text-slate-700">{i.paymentMethod}</span></td>
                    <td className="text-right">{formatINR(i.taxableValue)}</td>
                    <td className="text-right">{formatINR(i.gstAmount)}</td>
                    <td className="text-right font-bold text-slate-900">{formatINR(i.grandTotal)}</td>
                  </tr>
                ))}
                {completed.length === 0 && <tr><td colSpan="6" className="py-10 text-center text-slate-400">No completed sales yet.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function CountersAndStaffView({ data, activeCounter, onSelectCounter }) {
  const { counters = [], users = [], invoices = [] } = data;

  return (
    <div className="ui-page">
      <PageHeader kicker="Admin" title="Staff & Counters" subtitle="Manage counter assignment and view counter sales (demo simulation)." icon={Monitor} />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {counters.map((c) => {
          const cSales = invoices.filter((i) => i.counterId === c.id && i.status === 'completed').reduce((s, i) => s + Number(i.grandTotal || 0), 0);
          const isCurrent = activeCounter.id === c.id;
          return (
            <div key={c.id} className={`ui-card p-5 space-y-4 ${isCurrent ? 'border-emerald-300 ring-2 ring-emerald-100' : ''}`}>
              <div className="flex items-center justify-between gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isCurrent ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-600'}`}><Monitor className="w-5 h-5" /></div>
                <span className={`ui-badge ${isCurrent ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{isCurrent ? 'ACTIVE' : 'AVAILABLE'}</span>
              </div>
              <div>
                <h3 className="font-bold text-base text-slate-900">{c.name}</h3>
                <p className="text-xs text-slate-500 mt-1">Assigned: {c.cashierName}</p>
              </div>
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                <span className="text-xs text-slate-500">Total Sales</span>
                <span className="text-sm font-extrabold text-slate-900">{formatINR(cSales)}</span>
              </div>
              <button onClick={() => onSelectCounter(c)} className={isCurrent ? 'ui-btn-secondary w-full !bg-slate-100 !text-slate-500' : 'ui-btn-primary w-full'}>
                {isCurrent ? 'Currently Selected' : 'Switch to This Counter'}
              </button>
            </div>
          );
        })}
      </div>

      <div className="ui-card ui-card-pad">
        <h3 className="ui-card-title">Demo Staff Accounts</h3>
        <p className="ui-card-subtitle mb-4">Login accounts available in this demo.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {users.map((u) => (
            <div key={u.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 truncate">{u.name}</p>
                <p className="text-xs text-slate-500 truncate mt-0.5">{u.email}</p>
              </div>
              <span className="ui-badge bg-white border border-slate-200 text-slate-700 uppercase shrink-0">{u.role}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SettingsView({ data, onDataRefresh, onShowToast }) {
  const { settings = {}, syncLogs = [] } = data;
  const [allowNegative, setAllowNegative] = useState(Boolean(settings.allowNegativeStock));

  const toggleOffline = async () => {
    try {
      await apiRequest('/sync/toggle-offline', { method: 'POST', body: { offline: !settings.offlineSimulation } });
      onShowToast(!settings.offlineSimulation ? 'Offline Simulation ON: Bills will queue locally.' : 'Online Restored: Ready to sync.', 'success');
      await onDataRefresh();
    } catch (err) { onShowToast(err.message, 'error'); }
  };

  const runSync = async () => {
    try {
      const res = await apiRequest('/sync/run', { method: 'POST' });
      onShowToast(`Sync Completed! ${res.synced} pending invoice(s) synced.`, 'success');
      await onDataRefresh();
    } catch (err) { onShowToast(err.message, 'error'); }
  };

  const saveNegativeStock = async (val) => {
    setAllowNegative(val);
    await apiRequest('/settings', { method: 'PUT', body: { allowNegativeStock: val } });
    onShowToast('Inventory policy updated.', 'success');
    await onDataRefresh();
  };

  const handleResetDemo = async () => {
    if (!window.confirm('Reset all demo data back to initial seeded state?')) return;
    try {
      await apiRequest('/demo/reset', { method: 'POST' });
      onShowToast('Demo data restored to original sample records!', 'success');
      await onDataRefresh();
    } catch (err) { onShowToast(err.message, 'error'); }
  };

  return (
    <div className="ui-page max-w-5xl">
      <PageHeader kicker="Admin" title="Settings" subtitle="Manage sync simulation, inventory policy, and demo controls." icon={Settings2} />

      <div className="ui-card ui-card-pad space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div>
            <h3 className="ui-card-title flex items-center gap-2">
              <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${settings.offlineSimulation ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'}`}>
                {settings.offlineSimulation ? <WifiOff className="w-4 h-4" /> : <Wifi className="w-4 h-4" />}
              </span>
              Offline & Cloud Sync (Demo)
            </h3>
            <p className="ui-card-subtitle">Current status: <span className="font-semibold text-slate-700">{settings.syncStatus || 'ONLINE'}</span></p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={toggleOffline} className={settings.offlineSimulation ? 'ui-btn-primary' : 'ui-btn-secondary'}>
              {settings.offlineSimulation ? 'Go Online' : 'Simulate Offline'}
            </button>
            <button onClick={runSync} disabled={settings.offlineSimulation} className="ui-btn-secondary disabled:opacity-50">
              <RefreshCw className="w-4 h-4" /> Sync Now
            </button>
          </div>
        </div>
        <div className="max-h-48 overflow-y-auto rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
          {syncLogs.slice(0, 10).map((l) => (
            <div key={l.id} className="flex flex-col sm:flex-row sm:items-start justify-between gap-1 text-xs">
              <span className="text-slate-600"><strong className="text-slate-800">{l.event}</strong> <span className="text-slate-400">-</span> {l.details}</span>
              <span className="text-[10px] text-slate-400 whitespace-nowrap">{formatDateTime(l.timestamp)}</span>
            </div>
          ))}
          {syncLogs.length === 0 && <p className="text-xs text-slate-400">No sync logs yet.</p>}
        </div>
      </div>

      <div className="ui-card ui-card-pad space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h4 className="text-sm font-bold text-slate-900">Allow Negative Stock</h4>
            <p className="text-xs text-slate-500 mt-1">Allow billing when stock is 0 (admin-controlled).</p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input type="checkbox" checked={allowNegative} onChange={(e) => saveNegativeStock(e.target.checked)} className="sr-only peer" />
            <div className="w-11 h-6 bg-slate-200 rounded-full peer peer-checked:bg-[#0DE292] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full"></div>
          </label>
        </div>

        <div className="pt-5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-red-700 flex items-center gap-2"><ShieldAlert className="w-4 h-4" /> Reset Demo Data</h4>
            <p className="text-xs text-slate-500 mt-1">Restore products, customers, suppliers, and invoices to seeded demo state.</p>
          </div>
          <button onClick={handleResetDemo} className="ui-btn-danger">Reset Demo Data</button>
        </div>
      </div>
    </div>
  );
}
