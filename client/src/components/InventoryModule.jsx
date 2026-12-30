import React, { useState } from 'react';
import { AlertTriangle, ArrowDownUp, History, Package } from 'lucide-react';
import { apiRequest, formatDateTime } from '../api';

export default function InventoryModule({ data, onDataRefresh, onShowToast }) {
  const { products = [], stockMovements = [] } = data;
  const [productId, setProductId] = useState(products[0]?.id || '');
  const [type, setType] = useState('stock-in');
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');

  const activeProducts = products.filter((p) => p.active);
  const lowStock = activeProducts.filter((p) => p.stock <= (p.lowStockThreshold || 5));

  const handleAdjust = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/stock/adjust', {
        method: 'POST',
        body: { productId, type, qty: Number(qty), note },
      });
      onShowToast('Stock adjusted successfully.', 'success');
      setNote('');
      await onDataRefresh();
    } catch (err) {
      onShowToast(err.message, 'error');
    }
  };

  return (
    <div className="ui-page">
      <div className="ui-page-header">
        <div className="relative">
          <p className="ui-page-kicker">Inventory</p>
          <h2 className="ui-page-title">Stock Management</h2>
          <p className="ui-page-subtitle">Adjust stock, monitor low inventory, and review movement history.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="ui-card ui-card-pad space-y-4">
          <div>
            <h3 className="ui-card-title flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center"><ArrowDownUp className="w-4 h-4" /></span>
              Stock Adjustment
            </h3>
            <p className="ui-card-subtitle">Update stock for purchases, damage, or manual corrections.</p>
          </div>
          <form onSubmit={handleAdjust} className="space-y-3">
            <div>
              <label className="ui-label">Product</label>
              <select value={productId} onChange={(e) => setProductId(e.target.value)} className="ui-select">
                {activeProducts.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} (Stock: {p.stock})</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-3">
              <div>
                <label className="ui-label">Movement Type</label>
                <select value={type} onChange={(e) => setType(e.target.value)} className="ui-select">
                  <option value="stock-in">Stock-In (+)</option>
                  <option value="stock-out">Stock-Out (-)</option>
                  <option value="damaged">Damaged Stock (-)</option>
                  <option value="adjustment">Audit Adjustment (-)</option>
                </select>
              </div>
              <div>
                <label className="ui-label">Quantity</label>
                <input type="number" min="1" required value={qty} onChange={(e) => setQty(e.target.value)} className="ui-input" />
              </div>
            </div>
            <div>
              <label className="ui-label">Note / Reason</label>
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Festival restock or damaged piece" className="ui-input" />
            </div>
            <button type="submit" className="ui-btn-primary w-full">Update Stock</button>
          </form>
        </div>

        <div className="xl:col-span-2 ui-card ui-card-pad">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="ui-card-title flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center"><AlertTriangle className="w-4 h-4" /></span>
                Low-Stock Alerts
              </h3>
              <p className="ui-card-subtitle">Products at or below threshold.</p>
            </div>
            <span className="ui-badge bg-amber-50 text-amber-700 border border-amber-200">{lowStock.length} items</span>
          </div>

          {lowStock.length === 0 ? (
            <div className="ui-empty">
              <p className="text-sm font-medium text-slate-700">All stock levels are healthy</p>
              <p className="text-xs text-slate-400 mt-1">No products are below the low-stock threshold.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[340px] overflow-y-auto pr-1">
              {lowStock.map((p) => (
                <div key={p.id} className="p-3.5 rounded-xl bg-rose-50/50 border border-rose-100 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-white border border-rose-100 text-rose-500 flex items-center justify-center shrink-0">
                      <Package className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{p.name}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{p.sku} | {p.size}</p>
                    </div>
                  </div>
                  <span className="shrink-0 px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-700 font-bold text-xs">{p.stock} left</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="ui-card overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="ui-card-title flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center"><History className="w-4 h-4" /></span>
              Stock Movement History
            </h3>
            <p className="ui-card-subtitle">Recent stock changes across products.</p>
          </div>
          <span className="text-[11px] font-semibold text-slate-500">{stockMovements.length} records</span>
        </div>
        <div className="ui-table-wrap max-h-[420px]">
          <table className="ui-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Product</th>
                <th>Type</th>
                <th className="text-right">Qty Change</th>
                <th>Reference</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {stockMovements.slice(0, 50).map((m) => (
                <tr key={m.id}>
                  <td className="text-slate-500 whitespace-nowrap">{formatDateTime(m.createdAt)}</td>
                  <td className="font-semibold text-slate-800">{m.productName}</td>
                  <td><span className="ui-badge bg-slate-100 text-slate-700 uppercase">{m.type}</span></td>
                  <td className={`text-right font-bold ${m.qtyChange > 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                    {m.qtyChange > 0 ? `+${m.qtyChange}` : m.qtyChange}
                  </td>
                  <td className="font-mono text-[11px] text-slate-600">{m.reference}</td>
                  <td className="text-slate-500">{m.note || '-'}</td>
                </tr>
              ))}
              {stockMovements.length === 0 && (
                <tr><td colSpan="6" className="py-10 text-center text-slate-400">No stock movements yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
