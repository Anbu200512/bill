import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Search, Edit2, Trash2, QrCode, Printer, X, Download, RefreshCw, CheckCircle2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import JsBarcode from 'jsbarcode';
import { apiRequest, formatINR } from '../api';

function downloadSvgAsPng(svgId, filename, width = 1200, height = 1200) {
  const svg = document.getElementById(svgId);
  if (!svg) return;
  const serializer = new XMLSerializer();
  const source = serializer.serializeToString(svg);
  const svgBlob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    const scale = Math.min(width / img.width, height / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    const dx = (width - dw) / 2;
    const dy = (height - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
    URL.revokeObjectURL(url);
    const a = document.createElement('a');
    a.download = filename;
    a.href = canvas.toDataURL('image/png');
    a.click();
  };
  img.src = url;
}

function sanitizeFilePart(value) {
  return String(value || 'label').replace(/[^a-zA-Z0-9_-]/g, '_');
}

function detectBarcodeFormat(value) {
  const code = String(value || '').trim();
  if (/^\d{13}$/.test(code)) return 'EAN13';
  if (/^\d{12}$/.test(code)) return 'UPC';
  if (/^\d{8}$/.test(code)) return 'EAN8';
  return 'CODE128';
}

function LabelBarcode({ id, value }) {
  const svgRef = useRef(null);
  useEffect(() => {
    if (!svgRef.current) return;
    const code = String(value || '').trim() || 'NO-CODE';
    const format = detectBarcodeFormat(code);
    try {
      JsBarcode(svgRef.current, code, {
        format,
        width: 2,
        height: 60,
        margin: 8,
        displayValue: true,
        fontSize: 12,
        textMargin: 4,
        lineColor: '#111827',
        background: '#ffffff',
      });
    } catch {
      JsBarcode(svgRef.current, code, {
        format: 'CODE128',
        width: 2,
        height: 60,
        margin: 8,
        displayValue: true,
        fontSize: 12,
        textMargin: 4,
        lineColor: '#111827',
        background: '#ffffff',
      });
    }
  }, [value]);
  return <svg id={id} ref={svgRef} className="w-full max-w-[220px] h-auto" />;
}

export default function ProductsModule({ data, onDataRefresh, onShowToast, initialTab = 'list' }) {
  const { products = [], categories = [] } = data;
  const [tab, setTab] = useState(initialTab); // 'list' | 'labels'
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [labelMode, setLabelMode] = useState('product'); // 'product' | 'items'
  const [labelType, setLabelType] = useState('qr'); // 'qr' | 'barcode'
  const [labelProductId, setLabelProductId] = useState('all');
  const [generatingId, setGeneratingId] = useState(null);

  const emptyForm = {
    name: '',
    category: categories[0]?.name || 'Silk Sarees',
    brand: 'Inba Heritage (Demo)',
    size: 'Free Size',
    colour: '',
    material: '',
    designNumber: '',
    sku: '',
    barcode: '',
    purchasePrice: '',
    sellingPrice: '',
    mrp: '',
    discount: 0,
    hsn: '5208',
    gstRate: 5,
    stock: 10,
    trackPhysical: false,
  };
  const [form, setForm] = useState(emptyForm);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (!p.active) return false;
      if (catFilter !== 'All' && p.category !== catFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          String(p.name || '').toLowerCase().includes(q) ||
          String(p.sku || '').toLowerCase().includes(q) ||
          String(p.barcode || '').toLowerCase().includes(q) ||
          String(p.colour || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, catFilter, search]);

  const openAdd = () => {
    setEditing(null);
    setForm({ ...emptyForm, sku: `INB-NEW-${Math.floor(100 + Math.random() * 900)}` });
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({ ...p });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiRequest(`/products/${editing.id}`, { method: 'PUT', body: form });
        onShowToast('Product updated successfully.', 'success');
      } else {
        await apiRequest('/products', { method: 'POST', body: form });
        onShowToast('Product added successfully.', 'success');
      }
      setModalOpen(false);
      await onDataRefresh();
    } catch (err) {
      onShowToast(err.message, 'error');
    }
  };

  const handleDeactivate = async (p) => {
    if (!window.confirm(`Deactivate "${p.name}"?`)) return;
    try {
      await apiRequest(`/products/${p.id}`, { method: 'DELETE' });
      onShowToast('Product deactivated.', 'success');
      await onDataRefresh();
    } catch (err) {
      onShowToast(err.message, 'error');
    }
  };

  const handleGenerateQr = async (p) => {
    try {
      setGeneratingId(p.id);
      await apiRequest(`/products/${p.id}/generate-qr`, { method: 'POST', body: { actor: 'Admin' } });
      onShowToast(`QR codes generated for ${p.name}.`, 'success');
      await onDataRefresh();
    } catch (err) {
      onShowToast(err.message, 'error');
    } finally {
      setGeneratingId(null);
    }
  };

  const labelProducts = useMemo(() => {
    const base = filtered;
    if (labelProductId === 'all') return base;
    return base.filter((p) => p.id === labelProductId);
  }, [filtered, labelProductId]);

  const labelItems = useMemo(() => {
    const rows = [];
    for (const p of labelProducts) {
      if (labelMode === 'items') {
        const items = Array.isArray(p.physicalItems) ? p.physicalItems : [];
        if (items.length === 0 && p.trackPhysical) {
          // show placeholder row so user can generate
          rows.push({ key: p.id + '-missing', product: p, code: p.barcode || p.sku, status: 'missing', isItem: true });
        } else {
          for (const it of items) {
            rows.push({ key: p.id + '-' + it.code, product: p, code: it.code, status: it.status || 'available', isItem: true });
          }
        }
      } else {
        rows.push({ key: p.id + '-product', product: p, code: p.barcode || p.sku, status: p.active ? 'active' : 'inactive', isItem: false });
      }
    }
    return rows;
  }, [labelProducts, labelMode]);

  return (
    <div className="ui-page">
      <div className="ui-page-header">
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="ui-page-kicker">Catalog</p>
            <h2 className="ui-page-title">Products & Labels</h2>
            <p className="ui-page-subtitle">Manage products and generate QR/barcode labels for billing.</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setTab('list')}
            className={`px-3 py-2 rounded-lg text-xs font-bold cursor-pointer ${tab === 'list' ? 'bg-[#1E232B] text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
          >
            Product Catalog ({filtered.length})
          </button>
          <button
            onClick={() => setTab('labels')}
            className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${tab === 'labels' ? 'bg-[#1E232B] text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
          >
            <QrCode className="w-3.5 h-3.5" /> QR / Barcode Labels
          </button>
          <button
            onClick={openAdd}
            className="ui-btn-primary"
          >
            <Plus className="w-4 h-4" /> Add Product
          </button>
        </div>
      </div>
      </div>

      <div className="ui-card p-4 flex flex-col md:flex-row md:flex-wrap gap-3 md:items-center">
        <div className="relative flex-1 min-w-0 md:min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, SKU, barcode, colour..."
            className="ui-input !pl-9 !py-2.5 text-xs"
          />
        </div>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="ui-select !w-full md:!w-auto !py-2.5 text-xs font-semibold">
          <option value="All">All Categories</option>
          {categories.map((c) => (<option key={c.id} value={c.name}>{c.name}</option>))}
        </select>

        {tab === 'labels' && (
          <>
            <select value={labelType} onChange={(e) => setLabelType(e.target.value)} className="ui-select !w-full md:!w-auto !py-2.5 text-xs font-semibold">
              <option value="qr">QR Code Labels</option>
              <option value="barcode">Barcode Labels (EAN/UPC/Code128)</option>
            </select>
            <select value={labelMode} onChange={(e) => setLabelMode(e.target.value)} className="ui-select !w-full md:!w-auto !py-2.5 text-xs font-semibold">
              <option value="product">Product Code (barcode/SKU)</option>
              <option value="items">Individual Item Codes (tracked)</option>
            </select>
            <select value={labelProductId} onChange={(e) => setLabelProductId(e.target.value)} className="ui-select !w-full md:!max-w-[260px] !py-2.5 text-xs font-semibold">
              <option value="all">All filtered products</option>
              {filtered.map((p) => (<option key={p.id} value={p.id}>{p.name}</option>))}
            </select>
            <button onClick={() => window.print()} className="ui-btn-secondary !bg-slate-900 !text-white !border-slate-900 w-full md:w-auto">
              <Printer className="w-3.5 h-3.5" /> Print Labels
            </button>
          </>
        )}
      </div>

      {tab === 'labels' && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-xs text-emerald-900">
          <p className="font-semibold">QR / Barcode label generation (POS ready)</p>
          <p className="mt-1 text-emerald-800">Choose <span className="font-semibold">QR Code</span> or <span className="font-semibold">Barcode</span> labels. Use <span className="font-semibold">Product Code</span> for quantity items, or <span className="font-semibold">Individual Item Codes</span> for tracked pieces.</p>
        </div>
      )}

      {tab === 'list' ? (
        <div className="ui-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="ui-table min-w-[920px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-3 font-semibold">Product</th>
                  <th className="p-3 font-semibold">Category</th>
                  <th className="p-3 font-semibold">Size / Colour</th>
                  <th className="p-3 font-semibold">QR / Barcode</th>
                  <th className="p-3 font-semibold">HSN / GST</th>
                  <th className="p-3 font-semibold text-right">Selling</th>
                  <th className="p-3 font-semibold text-right">Stock</th>
                  <th className="p-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => {
                  const availableItems = (p.physicalItems || []).filter(i => i.status === 'available').length;
                  const soldItems = (p.physicalItems || []).filter(i => i.status === 'sold').length;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{p.name}</div>
                        <div className="text-[11px] text-slate-400">
                          {p.sku}
                          {p.trackPhysical && <span className="ml-1.5 px-1.5 py-0.5 bg-purple-100 text-purple-700 rounded text-[10px]">Tracked Item QR</span>}
                        </div>
                      </td>
                      <td className="p-3 text-slate-600">{p.category}</td>
                      <td className="p-3 text-slate-600">{p.size} / {p.colour}</td>
                      <td className="p-3 text-slate-600">
                        <div className="font-mono text-[11px] text-slate-800">{p.barcode || '-'}</div>
                        {p.trackPhysical ? (
                          <div className="text-[10px] text-slate-500 mt-0.5">Items: {availableItems} available / {soldItems} sold</div>
                        ) : (
                          <div className="text-[10px] text-slate-500 mt-0.5">Quantity-based product QR</div>
                        )}
                      </td>
                      <td className="p-3 text-slate-600">{p.hsn} ({p.gstRate}%)</td>
                      <td className="p-3 text-right font-bold text-slate-900">{formatINR(p.sellingPrice)}</td>
                      <td className="p-3 text-right">
                        <span className={`px-2 py-0.5 rounded font-bold ${p.stock <= (p.lowStockThreshold || 5) ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                          {p.stock}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex justify-end gap-1 flex-wrap">
                          <button onClick={() => handleGenerateQr(p)} disabled={generatingId === p.id} className="px-2 py-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer disabled:opacity-50 inline-flex items-center gap-1">
                            {generatingId === p.id ? <RefreshCw className="w-3 h-3 animate-spin" /> : <QrCode className="w-3 h-3" />} Generate QR
                          </button>
                          <button onClick={() => { setTab('labels'); setLabelProductId(p.id); setLabelMode(p.trackPhysical ? 'items' : 'product'); }} className="px-2 py-1.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-semibold cursor-pointer">Labels</button>
                          <button onClick={() => openEdit(p)} className="p-1.5 rounded hover:bg-slate-200 text-slate-600 cursor-pointer"><Edit2 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => handleDeactivate(p)} className="p-1.5 rounded hover:bg-red-100 text-red-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="text-xs text-slate-500 bg-white border border-slate-200 rounded-xl px-4 py-3">Showing {labelItems.length} label(s). {labelMode === 'items' ? 'Individual tracked item codes are unique per physical piece.' : 'Product code labels use barcode/SKU for quantity-based billing scans.'} {labelType === 'barcode' ? 'Barcode labels auto-use EAN-13/EAN-8/UPC/Code128 based on code format.' : ''}</div>
          <div id="printable-labels" className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {labelItems.map((row) => {
              const p = row.product;
              const safeCode = String(row.code || p.sku || 'NO-CODE');
              const svgId = `${labelType}-${row.key.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
              const fileName = `${sanitizeFilePart(p.sku || 'product')}-${sanitizeFilePart(safeCode)}-${labelType}.png`;
              return (
                <div key={row.key} className="ui-card p-4 flex flex-col items-center text-center hover:shadow-md transition-shadow">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">INBA TEXTILS</span>
                  <p className="text-xs font-bold text-slate-900 line-clamp-2 mt-0.5 min-h-[2rem]">{p.name}</p>
                  <p className="text-[10px] text-slate-500 mb-2">{p.size} / {p.colour}</p>
                  <div className="bg-white p-2 rounded border border-slate-100 w-full flex items-center justify-center min-h-[120px]">
                    {labelType === 'barcode' ? (
                      <LabelBarcode id={svgId} value={safeCode} />
                    ) : (
                      <QRCodeSVG id={svgId} value={safeCode} size={108} includeMargin={true} />
                    )}
                  </div>
                  <p className="text-[10px] font-mono text-slate-700 mt-2 break-all">{safeCode}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    {row.isItem ? `Item ${labelType.toUpperCase()} ? ${row.status.toUpperCase()}` : `Product ${labelType.toUpperCase()}`}
                  </p>
                  <p className="text-sm font-extrabold text-slate-900 mt-1">{formatINR(p.sellingPrice)}</p>
                  <div className="no-print mt-2 flex gap-1.5">
                    <button
                      onClick={() => downloadSvgAsPng(svgId, fileName, labelType === 'barcode' ? 1400 : 1000, labelType === 'barcode' ? 700 : 1000)}
                      className="px-2 py-1 rounded border border-slate-200 text-[10px] font-semibold hover:bg-slate-50 cursor-pointer inline-flex items-center gap-1"
                    >
                      <Download className="w-3 h-3" /> PNG
                    </button>
                    {row.isItem && p.trackPhysical && row.status === 'missing' && (
                      <button onClick={() => handleGenerateQr(p)} className="px-2 py-1 rounded border border-emerald-200 text-emerald-700 text-[10px] font-semibold hover:bg-emerald-50 cursor-pointer inline-flex items-center gap-1">
                        <QrCode className="w-3 h-3" /> Generate
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          {labelItems.length === 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">No labels to show. Add products or clear filters.</div>
          )}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-bold text-base text-slate-900">{editing ? 'Edit Product' : 'Add New Textile Product'}</h3>
              <button onClick={() => setModalOpen(false)} className="p-1 rounded hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="font-semibold text-slate-600 block mb-1">Product Name *</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="ui-input" />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Category</label>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="ui-input">
                  {categories.map((c) => (<option key={c.id} value={c.name}>{c.name}</option>))}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">SKU *</label>
                <input required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="ui-input" />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Barcode / Product QR Code (optional)</label>
                <input value={form.barcode || ''} onChange={(e) => setForm({ ...form, barcode: e.target.value })} className="ui-input" placeholder="Leave blank to auto-generate" />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Brand</label>
                <input value={form.brand || ''} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="ui-input" />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Size</label>
                <input value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })} className="ui-input" />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Colour</label>
                <input value={form.colour} onChange={(e) => setForm({ ...form, colour: e.target.value })} className="ui-input" />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Purchase Price (Rs.)</label>
                <input type="number" required value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} className="ui-input" />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Selling Price (Rs.)</label>
                <input type="number" required value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })} className="ui-input" />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">MRP (Rs.)</label>
                <input type="number" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} className="ui-input" />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">HSN Code</label>
                <input value={form.hsn} onChange={(e) => setForm({ ...form, hsn: e.target.value })} className="ui-input" />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">GST Rate (%)</label>
                <select value={form.gstRate} onChange={(e) => setForm({ ...form, gstRate: Number(e.target.value) })} className="ui-input">
                  <option value={0}>0%</option>
                  <option value={5}>5%</option>
                  <option value={12}>12%</option>
                  <option value={18}>18%</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">{editing ? 'Stock' : 'Opening Stock'}</label>
                <input type="number" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="ui-input" />
              </div>
              <div className="sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input type="checkbox" id="trackPhys" checked={form.trackPhysical} onChange={(e) => setForm({ ...form, trackPhysical: e.target.checked })} className="mt-0.5" />
                  <span>
                    <span className="font-semibold text-slate-800 block">Track individual physical item QR codes</span>
                    <span className="text-[11px] text-slate-500 block mt-0.5">Enable for unique pieces (e.g., silk saree). Each physical piece gets a unique QR and cannot be sold twice. Leave off for quantity-based products (e.g., shirts).</span>
                  </span>
                </label>
              </div>
              <div className="sm:col-span-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setModalOpen(false)} className="ui-btn-secondary">Cancel</button>
                <button type="submit" className="ui-btn-primary">Save Product</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
