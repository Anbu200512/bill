import React, { useMemo } from 'react';
import {
  IndianRupee,
  FileText,
  AlertTriangle,
  TrendingUp,
  ArrowRight,
  ShoppingCart,
  PackagePlus,
  BarChart3,
  CalendarDays,
  Banknote,
  Smartphone,
  CreditCard,
} from 'lucide-react';
import { formatINR, formatDateTime } from '../api';

export default function Dashboard({ data, onNavigate }) {
  const { invoices = [], products = [] } = data;

  const stats = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().slice(0, 10);
    const monthStr = todayStr.slice(0, 7);

    const activeInvoices = invoices.filter((i) => i.status === 'completed');
    const todayInvoices = activeInvoices.filter((i) => (i.createdAt || '').slice(0, 10) === todayStr);
    const yesterdayInvoices = activeInvoices.filter((i) => (i.createdAt || '').slice(0, 10) === yesterdayStr);
    const monthInvoices = activeInvoices.filter((i) => (i.createdAt || '').slice(0, 7) === monthStr);

    const todaySales = todayInvoices.reduce((s, i) => s + Number(i.grandTotal || 0), 0);
    const yesterdaySales = yesterdayInvoices.reduce((s, i) => s + Number(i.grandTotal || 0), 0);
    const monthSales = monthInvoices.reduce((s, i) => s + Number(i.grandTotal || 0), 0);

    let cashTotal = 0;
    let upiTotal = 0;
    let cardTotal = 0;
    todayInvoices.forEach((inv) => {
      if (inv.paymentMethod === 'Cash') cashTotal += Number(inv.grandTotal || 0);
      else if (inv.paymentMethod === 'UPI') upiTotal += Number(inv.grandTotal || 0);
      else if (inv.paymentMethod === 'Card') cardTotal += Number(inv.grandTotal || 0);
      else if (inv.paymentMethod === 'Split' && inv.splitDetails) {
        cashTotal += Number(inv.splitDetails.cash || 0);
        upiTotal += Number(inv.splitDetails.upi || 0);
        cardTotal += Number(inv.splitDetails.card || 0);
      }
    });

    const activeProducts = products.filter((p) => p.active);
    const lowStockProducts = activeProducts
      .filter((p) => Number(p.stock) <= Number(p.lowStockThreshold || 5))
      .sort((a, b) => Number(a.stock) - Number(b.stock));

    const last7Days = [];
    for (let d = 6; d >= 0; d--) {
      const dt = new Date(now);
      dt.setDate(now.getDate() - d);
      const key = dt.toISOString().slice(0, 10);
      const label = dt.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' });
      const total = activeInvoices
        .filter((i) => (i.createdAt || '').slice(0, 10) === key)
        .reduce((s, i) => s + Number(i.grandTotal || 0), 0);
      last7Days.push({ key, label, total });
    }
    const maxDaySales = Math.max(...last7Days.map((d) => d.total), 1);
    const avgBill = todayInvoices.length ? todaySales / todayInvoices.length : 0;
    const salesChangePct = yesterdaySales > 0 ? ((todaySales - yesterdaySales) / yesterdaySales) * 100 : null;

    return {
      todaySales,
      todayCount: todayInvoices.length,
      salesChangePct,
      monthSales,
      monthCount: monthInvoices.length,
      avgBill,
      cashTotal,
      upiTotal,
      cardTotal,
      lowStockCount: lowStockProducts.length,
      lowStockProducts: lowStockProducts.slice(0, 5),
      last7Days,
      maxDaySales,
      recentTransactions: [...invoices]
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
        .slice(0, 5),
    };
  }, [invoices, products]);

  const kpis = [
    {
      label: "Today's Sales",
      value: formatINR(stats.todaySales),
      icon: IndianRupee,
      iconWrap: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
      note: stats.salesChangePct === null
        ? 'Today\'s completed sales'
        : `${stats.salesChangePct >= 0 ? '+' : ''}${stats.salesChangePct.toFixed(1)}% vs yesterday`,
      noteClass: stats.salesChangePct === null ? 'text-slate-500' : stats.salesChangePct >= 0 ? 'text-emerald-600' : 'text-rose-600',
    },
    {
      label: "Today's Bills",
      value: String(stats.todayCount),
      icon: FileText,
      iconWrap: 'bg-blue-50 text-blue-600 ring-blue-100',
      note: `Avg bill ${formatINR(stats.avgBill)}`,
      noteClass: 'text-slate-500',
    },
    {
      label: 'This Month',
      value: formatINR(stats.monthSales),
      icon: CalendarDays,
      iconWrap: 'bg-violet-50 text-violet-600 ring-violet-100',
      note: `${stats.monthCount} completed bills`,
      noteClass: 'text-slate-500',
    },
    {
      label: 'Low Stock',
      value: String(stats.lowStockCount),
      icon: AlertTriangle,
      iconWrap: stats.lowStockCount > 0 ? 'bg-rose-50 text-rose-600 ring-rose-100' : 'bg-slate-100 text-slate-600 ring-slate-200',
      note: stats.lowStockCount > 0 ? 'Items need restock' : 'Stock is healthy',
      noteClass: stats.lowStockCount > 0 ? 'text-rose-600' : 'text-slate-500',
      onClick: () => onNavigate('inventory'),
    },
  ];

  const quickActions = [
    { label: 'New Bill', icon: ShoppingCart, onClick: () => onNavigate('pos'), primary: true },
    { label: 'Add Product', icon: PackagePlus, onClick: () => onNavigate('products') },
    { label: 'View Reports', icon: BarChart3, onClick: () => onNavigate('reports') },
  ];

  const paymentSplit = [
    { label: 'Cash', value: stats.cashTotal, icon: Banknote, bar: 'bg-emerald-500', iconWrap: 'bg-emerald-50 text-emerald-600' },
    { label: 'UPI', value: stats.upiTotal, icon: Smartphone, bar: 'bg-blue-500', iconWrap: 'bg-blue-50 text-blue-600' },
    { label: 'Card', value: stats.cardTotal, icon: CreditCard, bar: 'bg-violet-500', iconWrap: 'bg-violet-50 text-violet-600' },
  ];
  const paymentTotal = Math.max(stats.todaySales, 1);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(13,226,146,0.16),transparent_35%),linear-gradient(to_right,rgba(248,250,252,0.9),rgba(255,255,255,1))]" />
        <div className="relative p-5 sm:p-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-[11px] font-bold tracking-[0.18em] uppercase text-emerald-700/80">Admin Dashboard</p>
            <h2 className="mt-1 text-2xl sm:text-[28px] font-extrabold tracking-tight text-slate-900">Business Overview</h2>
            <p className="mt-1.5 text-sm text-slate-500">Track today&apos;s sales, bills, and stock at a glance.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-xs font-medium text-slate-600 shadow-sm">
              <CalendarDays className="w-4 h-4 text-slate-400" />
              {nowLabel()}
            </div>
            <button
              onClick={() => onNavigate('pos')}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0DE292] px-4 py-2.5 text-sm font-bold text-[#111827] shadow-sm hover:bg-[#0bc982] transition cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4" /> New Bill
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              onClick={k.onClick}
              className={`group rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm ${k.onClick ? 'cursor-pointer hover:border-emerald-200 hover:shadow-md transition-all' : ''}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold tracking-wide text-slate-500">{k.label}</p>
                  <p className="mt-2 text-2xl sm:text-[28px] font-extrabold leading-none tracking-tight text-slate-900 break-words">{k.value}</p>
                </div>
                <div className={`shrink-0 rounded-xl p-2.5 ring-1 ${k.iconWrap}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <p className={`mt-3 text-[11px] font-medium ${k.noteClass}`}>{k.note}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm min-w-0">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between mb-5">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <TrendingUp className="w-4 h-4" />
                </span>
                Sales Trend
              </h3>
              <p className="text-xs text-slate-500 mt-1">Last 7 days completed sales</p>
            </div>
            <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              Best day: <span className="font-semibold text-slate-700">{formatINR(stats.maxDaySales > 1 ? stats.maxDaySales : 0)}</span>
            </div>
          </div>
          <div className="h-56 sm:h-64 flex items-end gap-2 sm:gap-3 overflow-x-auto pb-1">
            {stats.last7Days.map((d) => {
              const pct = Math.max(6, Math.round((d.total / paymentTotalMax(stats.maxDaySales)) * 100));
              return (
                <div key={d.key} className="flex-1 min-w-[44px] h-full flex flex-col items-center justify-end gap-2">
                  <span className="text-[10px] font-semibold text-slate-500 whitespace-nowrap">{d.total > 0 ? compactINR(d.total) : '\u20B90'}</span>
                  <div className="w-full max-w-[52px] h-[180px] sm:h-[210px] bg-slate-100 rounded-xl flex items-end p-1">
                    <div
                      className="w-full rounded-lg bg-gradient-to-t from-[#0bc982] to-[#34e7a2] shadow-[0_6px_14px_rgba(13,226,146,0.25)]"
                      style={{ height: `${pct}%` }}
                      title={`${d.label}: ${formatINR(d.total)}`}
                    />
                  </div>
                  <span className="text-[10px] sm:text-[11px] text-slate-500 font-medium text-center leading-tight">{d.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm min-w-0">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900">Today&apos;s Payment Split</h3>
            <p className="text-xs text-slate-500 mt-1">Collection by payment mode</p>
          </div>
          <div className="space-y-3.5">
            {paymentSplit.map((item) => {
              const Icon = item.icon;
              const pct = Math.round((Number(item.value || 0) / paymentTotal) * 100);
              return (
                <div key={item.label} className="rounded-xl border border-slate-200/80 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${item.iconWrap}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800">{item.label}</p>
                        <p className="text-[11px] text-slate-500">{pct}% of today</p>
                      </div>
                    </div>
                    <p className="text-sm font-bold text-slate-900">{formatINR(item.value)}</p>
                  </div>
                  <div className="mt-2.5 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${item.bar}`} style={{ width: `${Math.max(item.value > 0 ? 4 : 0, pct)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
            <span className="text-sm font-semibold text-slate-600">Total Collected</span>
            <span className="text-lg font-extrabold text-emerald-700">{formatINR(stats.todaySales)}</span>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Quick Actions</h3>
            <p className="text-xs text-slate-500 mt-1">Common tasks for daily operations</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.label}
                  onClick={action.onClick}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                    action.primary
                      ? 'bg-[#0DE292] hover:bg-[#0bc982] text-[#111827] shadow-sm'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {action.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Recent Bills</h3>
              <p className="text-xs text-slate-500 mt-1">Latest billing activity</p>
            </div>
            <button
              onClick={() => onNavigate('sales')}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer inline-flex items-center gap-1"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 font-semibold">Invoice</th>
                  <th className="py-2.5 font-semibold">Customer</th>
                  <th className="py-2.5 font-semibold">Payment</th>
                  <th className="py-2.5 font-semibold text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.recentTransactions.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-2">
                      <div className="font-semibold text-slate-800">{inv.invoiceNumber}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{formatDateTime(inv.createdAt)}</div>
                    </td>
                    <td className="py-3 pr-2 text-slate-700">{inv.customerName || 'Walk-in'}</td>
                    <td className="py-3 pr-2">
                      <span className="inline-flex px-2 py-1 rounded-md bg-slate-100 text-slate-700 font-medium">
                        {inv.paymentMethod}
                      </span>
                    </td>
                    <td className="py-3 text-right font-bold text-slate-900">{formatINR(inv.grandTotal)}</td>
                  </tr>
                ))}
                {stats.recentTransactions.length === 0 && (
                  <tr>
                    <td colSpan="4" className="py-10 text-center">
                      <p className="text-sm font-medium text-slate-700">No bills yet</p>
                      <p className="text-xs text-slate-400 mt-1">New sales will appear here.</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${stats.lowStockCount > 0 ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-500'}`}>
                  <AlertTriangle className="w-4 h-4" />
                </span>
                Low Stock Alert
              </h3>
              <p className="text-xs text-slate-500 mt-1">Products that need attention</p>
            </div>
            <button
              onClick={() => onNavigate('inventory')}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer inline-flex items-center gap-1"
            >
              Manage <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {stats.lowStockProducts.length === 0 ? (
            <div className="py-10 text-center rounded-xl bg-slate-50 border border-dashed border-slate-200">
              <p className="text-sm font-medium text-slate-700">All stock levels are healthy</p>
              <p className="text-xs text-slate-400 mt-1">No products are below the low-stock threshold.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {stats.lowStockProducts.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-rose-50/50 border border-rose-100">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800 truncate">{p.name}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{p.sku} {p.size ? `? ${p.size}` : ''}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-flex px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-700 text-[11px] font-bold">
                      {p.stock} left
                    </span>
                  </div>
                </div>
              ))}
              {stats.lowStockCount > stats.lowStockProducts.length && (
                <p className="text-[11px] text-slate-500 pt-1">
                  +{stats.lowStockCount - stats.lowStockProducts.length} more low-stock items
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function nowLabel() {
  return new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function compactINR(value) {
  const n = Number(value || 0);
  if (n >= 100000) return `\u20B9${(n / 100000).toFixed(1)}L`;
  if (n >= 1000) return `\u20B9${(n / 1000).toFixed(1)}k`;
  return `\u20B9${Math.round(n)}`;
}

function paymentTotalMax(maxDaySales) {
  return Math.max(Number(maxDaySales || 0), 1);
}
