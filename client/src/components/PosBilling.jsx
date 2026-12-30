import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Search,
  QrCode,
  Trash2,
  Plus,
  Minus,
  User,
  CreditCard,
  Banknote,
  Smartphone,
  Split,
  CheckCircle2,
  ScanLine,
  X,
  Volume2,
  VolumeX,
  AlertTriangle,
  CheckCircle,
  Clock,
  Hash,
  Printer,
} from 'lucide-react';
import { apiRequest, formatINR, socket } from '../api';

function playScanSound(success = true) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = success ? 'sine' : 'square';
    osc.frequency.value = success ? 880 : 220;
    gain.gain.value = 0.04;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (success ? 0.08 : 0.18));
    osc.onended = () => ctx.close().catch(() => {});
  } catch {}
}

export default function PosBilling({
  data,
  activeCounter,
  currentUser,
  onDataRefresh,
  onShowToast,
  onOpenInvoice,
}) {
  const { products = [], categories = [], settings = {} } = data;

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [scanInput, setScanInput] = useState('');
  const [lastScan, setLastScan] = useState(null);
  const [scanStatus, setScanStatus] = useState({ type: 'ready', message: 'Ready. Enter product code to add item (scanner tab also works).' });
  const [soundOn, setSoundOn] = useState(true);

  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [billDiscountPct, setBillDiscountPct] = useState(0);
  const [isIgst, setIsIgst] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [amountReceived, setAmountReceived] = useState('');
  const [splitCash, setSplitCash] = useState(0);
  const [splitUpi, setSplitUpi] = useState(0);
  const [splitCard, setSplitCard] = useState(0);
  const [saving, setSaving] = useState(false);


  // Wireless mobile scanner (Socket.IO)
  const handleScanLookupRef = useRef(null);
  const seenScanIdsRef = useRef(new Set());
  const [scannerInfo, setScannerInfo] = useState(null);
  useEffect(() => {
    let mounted = true;
    apiRequest('/scanner/info').then((d) => { if (mounted) setScannerInfo(d); }).catch(() => {});
    const onStatus = (d) => setScannerInfo((prev) => ({ ...(prev || {}), ...d, pairingCode: prev?.pairingCode || d?.pairingCode }));
    socket.on('scanner:status', onStatus);
    return () => { mounted = false; socket.off('scanner:status', onStatus); };
  }, []);

  const scanInputRef = useRef(null);
  const searchInputRef = useRef(null);
  const scanBurstRef = useRef({ count: 0, startedAt: 0, lastAt: 0, timer: null });
  const cartRef = useRef(cart);
  const lastAcceptedCodeRef = useRef('');
  const lastAcceptedAtRef = useRef(0);

  useEffect(() => { cartRef.current = cart; }, [cart]);

  const focusScanner = () => {
    const ae = document.activeElement;
    const tag = ae?.tagName?.toLowerCase();
    const isTypingField = tag === 'input' || tag === 'textarea' || tag === 'select';
    const isOwnField = ae === scanInputRef.current || ae === searchInputRef.current;
    if (isTypingField && !isOwnField) return;
    scanInputRef.current?.focus();
  };

  useEffect(() => {
    const t = setTimeout(() => scanInputRef.current?.focus(), 100);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    return () => {
      if (scanBurstRef.current.timer) clearTimeout(scanBurstRef.current.timer);
    };
  }, []);

  const activeProducts = useMemo(
    () =>
      products.filter((p) => {
        if (!p.active) return false;
        if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
        const q = (search || scanInput || '').trim().toLowerCase();
        if (q) {
          return (
            String(p.name || '').toLowerCase().includes(q) ||
            String(p.sku || '').toLowerCase().includes(q) ||
            String(p.barcode || '').toLowerCase().includes(q) ||
            String(p.colour || '').toLowerCase().includes(q)
          );
        }
        return true;
      }),
    [products, selectedCategory, search, scanInput]
  );

  const setFeedback = (type, message, extra = {}) => {
    setScanStatus({ type, message });
    if (extra.lastScan) setLastScan(extra.lastScan);
  };

  const canAcceptManualScan = (code) => {
    // Light debounce to avoid double-enter from manual/USB input.
    const now = Date.now();
    const last = { code: lastAcceptedCodeRef.current, at: lastAcceptedAtRef.current || 0 };
    if (last.code === code && now - last.at < 800) return false;
    return true;
  };

  const addToCart = (product, physicalCode = null) => {
    if (!settings.allowNegativeStock && Number(product.stock) <= 0) {
      const msg = 'Out of stock.';
      setFeedback('error', msg, { lastScan: { code: physicalCode || product.barcode || product.sku, name: product.name, size: product.size, colour: product.colour, price: product.sellingPrice, status: 'error', time: new Date().toISOString(), message: msg } });
      if (soundOn) playScanSound(false);
      onShowToast(`${product.name} is out of stock!`, 'error');
      return { ok: false, error: msg, duplicate: false };
    }
    let result = { ok: true, duplicate: false };
    setCart((prev) => {
      if (physicalCode) {
        if (prev.some((item) => item.physicalCode === physicalCode)) {
          result = { ok: false, error: 'This item has already been sold.', duplicate: true };
          return prev;
        }
        return [...prev, { productId: product.id, name: product.name, sku: product.sku, size: product.size, colour: product.colour, hsn: product.hsn, gstRate: Number(product.gstRate ?? 5), rate: Number(product.sellingPrice), qty: 1, discountPct: Number(product.discount || 0), maxStock: product.stock, physicalCode }];
      }
      const existing = prev.find((i) => i.productId === product.id && !i.physicalCode);
      if (existing) {
        if (!settings.allowNegativeStock && existing.qty + 1 > Number(product.stock)) {
          result = { ok: false, error: `Out of stock. Only ${product.stock} available.`, duplicate: false };
          return prev;
        }
        return prev.map((i) => i.productId === product.id && !i.physicalCode ? { ...i, qty: i.qty + 1 } : i);
      }
      return [...prev, { productId: product.id, name: product.name, sku: product.sku, size: product.size, colour: product.colour, hsn: product.hsn, gstRate: Number(product.gstRate ?? 5), rate: Number(product.sellingPrice), qty: 1, discountPct: Number(product.discount || 0), maxStock: product.stock, physicalCode: null }];
    });
    return result;
  };

  const handleScanLookup = async (codeToLookup, source = 'manual') => {
    const code = String(codeToLookup || scanInput).trim();
    if (!code) return;
    if (source !== 'camera' && !canAcceptManualScan(code.toLowerCase())) {
      const msg = `Duplicate scan ignored (${code}).`;
      setFeedback('warning', msg); if (soundOn) playScanSound(false); setScanInput(''); setTimeout(() => scanInputRef.current?.focus(), 0); return;
    }
    try {
      const res = await apiRequest('/products/lookup/' + encodeURIComponent(code));
      // Frontend guard: unique physical item already in cart (backend also enforces on save)
      if (res.physicalCode && cartRef.current.some((c) => c.physicalCode === res.physicalCode)) {
        const msg = 'This item has already been sold.';
        const scan = { code: res.physicalCode, name: res.product.name, size: res.product.size, colour: res.product.colour, price: res.product.sellingPrice, status: 'error', time: new Date().toISOString(), message: msg, source };
        setFeedback('error', msg, { lastScan: scan });
        if (soundOn) playScanSound(false);
        onShowToast(msg, 'error');
        setScanInput('');
        return { ok: false, duplicate: true };
      }
      const addResult = addToCart(res.product, res.physicalCode);
      if (!addResult.ok) {
        const scan = { code: res.physicalCode || code, name: res.product.name, size: res.product.size, colour: res.product.colour, price: res.product.sellingPrice, status: 'error', time: new Date().toISOString(), message: addResult.error || 'Could not add item.', source };
        setFeedback('error', addResult.error || 'Could not add item.', { lastScan: scan });
        if (soundOn) playScanSound(false);
        if (addResult.duplicate) onShowToast(addResult.error, 'error');
        setScanInput('');
        return addResult;
      }
      const now = new Date().toISOString();
      const msg = res.physicalCode ? `Scanned ${res.physicalCode} and added to cart.` : `Scanned ${code} and added ${res.product.name} to cart.`;
      setFeedback('success', msg, { lastScan: { code: res.physicalCode || code, name: res.product.name, size: res.product.size, colour: res.product.colour, price: res.product.sellingPrice, status: 'success', time: now, message: msg, source } });

      lastAcceptedCodeRef.current = String(res.physicalCode || code).toLowerCase();
      lastAcceptedAtRef.current = Date.now();
      if (soundOn) playScanSound(true);
      setScanInput('');
      return { ok: true };
    } catch (err) {
      const msg = err.message || 'Product not found. Please register this product.';
      const now = new Date().toISOString();
      setFeedback('error', msg, { lastScan: { code, name: '-', size: '-', colour: '-', price: 0, status: 'error', time: now, message: msg, source } });

      if (soundOn) playScanSound(false);
      onShowToast(msg, 'error');
      return { ok: false, error: msg };
    } finally {
      setTimeout(() => scanInputRef.current?.focus(), 0);
    }
  };

  useEffect(() => { handleScanLookupRef.current = handleScanLookup; });
  useEffect(() => {
    const onScan = async (evt) => {
      if (!evt?.barcode || !evt?.scanId) return;
      if (seenScanIdsRef.current.has(evt.scanId)) return;
      seenScanIdsRef.current.add(evt.scanId);
      if (seenScanIdsRef.current.size > 300) {
        const it = seenScanIdsRef.current.values().next().value;
        seenScanIdsRef.current.delete(it);
      }
      const fn = handleScanLookupRef.current;
      if (fn) await fn(evt.barcode, 'mobile');
    };
    socket.on('barcode:scanned', onScan);
    return () => {
      socket.off('barcode:scanned', onScan);
    };
  }, []);

  const handleScanInputChange = (e) => {
    const val = e.target.value; setScanInput(val);
    const now = Date.now(); const burst = scanBurstRef.current;
    if (!burst.startedAt || now - burst.lastAt > 400) { burst.startedAt = now; burst.count = 0; }
    burst.count += 1; burst.lastAt = now; if (burst.timer) clearTimeout(burst.timer);
    const trimmed = val.trim(); const looksLikeCode = trimmed.length >= 6 && !/\s/.test(trimmed);
    const fastBurst = burst.count >= 6 && (now - burst.startedAt) < 500;
    if (looksLikeCode && fastBurst) {
      burst.timer = setTimeout(() => { if (scanInputRef.current && scanInputRef.current.value.trim() === trimmed) handleScanLookup(trimmed, 'scanner'); }, 140);
    }
  };

  const handleScanKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault(); if (scanBurstRef.current.timer) { clearTimeout(scanBurstRef.current.timer); scanBurstRef.current.timer = null; } handleScanLookup(scanInput, 'scanner');
    }
  };


    const updateQty = (idx, delta) => {
    setCart((prev) =>
      prev
        .map((item, i) => {
          if (i !== idx) return item;
          if (item.physicalCode && delta > 0) { onShowToast('Unique physical QR item has qty 1.', 'error'); return item; }
          const nextQty = item.qty + delta;
          if (nextQty <= 0) return null;
          if (!settings.allowNegativeStock && nextQty > item.maxStock) { onShowToast(`Max available stock is ${item.maxStock}`, 'error'); return item; }
          return { ...item, qty: nextQty };
        })
        .filter(Boolean)
    );
    setTimeout(() => scanInputRef.current?.focus(), 0);
  };

  const updateItemDiscount = (idx, pct) => {
    const val = Math.max(0, Math.min(100, Number(pct) || 0));
    setCart((prev) => prev.map((it, i) => (i === idx ? { ...it, discountPct: val } : it)));
  };

  const removeItem = (idx) => { setCart((prev) => prev.filter((_, i) => i !== idx)); setTimeout(() => scanInputRef.current?.focus(), 0); };

  // Calculations
  const totals = useMemo(() => {
    let subtotal = 0;
    let itemDiscountTotal = 0;
    let totalGst = 0;

    const computedItems = cart.map((it) => {
      const gross = it.rate * it.qty;
      const itemDisc = gross * (it.discountPct / 100);
      const afterItemDisc = gross - itemDisc;
      subtotal += gross;
      itemDiscountTotal += itemDisc;
      return { ...it, gross, itemDisc, afterItemDisc };
    });

    const afterItemDiscTotal = subtotal - itemDiscountTotal;
    const billDiscAmount = afterItemDiscTotal * (Number(billDiscountPct || 0) / 100);
    const totalDiscount = itemDiscountTotal + billDiscAmount;
    const taxableValue = Math.max(0, subtotal - totalDiscount);

    computedItems.forEach((it) => {
      const share = afterItemDiscTotal > 0 ? it.afterItemDisc / afterItemDiscTotal : 0;
      const itemTaxable = Math.max(0, it.afterItemDisc - billDiscAmount * share);
      totalGst += itemTaxable * (it.gstRate / 100);
    });

    const rawTotal = taxableValue + totalGst;
    const grandTotal = Math.round(rawTotal);
    const roundOff = Number((grandTotal - rawTotal).toFixed(2));
    const cgst = isIgst ? 0 : Number((totalGst / 2).toFixed(2));
    const sgst = isIgst ? 0 : Number((totalGst / 2).toFixed(2));
    const igst = isIgst ? Number(totalGst.toFixed(2)) : 0;

    return {
      subtotal: Number(subtotal.toFixed(2)),
      discountAmount: Number(totalDiscount.toFixed(2)),
      taxableValue: Number(taxableValue.toFixed(2)),
      cgst,
      sgst,
      igst,
      gstAmount: Number(totalGst.toFixed(2)),
      roundOff,
      grandTotal,
    };
  }, [cart, billDiscountPct, isIgst]);

  const receivedNum =
    paymentMethod === 'Split'
      ? Number(splitCash || 0) + Number(splitUpi || 0) + Number(splitCard || 0)
      : amountReceived === ''
      ? totals.grandTotal
      : Number(amountReceived);
  const changeAmount = Math.max(0, receivedNum - totals.grandTotal);

  const handleSaveInvoice = async () => {
    if (cart.length === 0) {
      onShowToast('Add at least one product to the cart.', 'error');
      return;
    }
    if (paymentMethod === 'Split' && receivedNum < totals.grandTotal) {
      onShowToast('Split payment total is less than Grand Total.', 'error');
      return;
    }
    setSaving(true);
    try {
      const custName = (customerName || '').trim() || 'Walk-in Customer';
      const custMobile = (customerMobile || '').trim();
      const lineBases = cart.map((it) => {
        const gross = Number(it.rate || 0) * Number(it.qty || 0);
        const itemDisc = gross * (Number(it.discountPct || 0) / 100);
        return { it, gross, itemDisc, afterItemDisc: gross - itemDisc };
      });
      const afterItemDiscTotal = lineBases.reduce((s, l) => s + l.afterItemDisc, 0);
      const billDiscAmount = afterItemDiscTotal * (Number(billDiscountPct || 0) / 100);

      const payload = {
        counterId: activeCounter.id,
        counterName: activeCounter.name,
        cashierName: currentUser.name,
        customerId: 'walk-in',
        customerName: custName,
        customerMobile: custMobile,
        items: lineBases.map(({ it, gross, itemDisc, afterItemDisc }) => {
          const share = afterItemDiscTotal > 0 ? afterItemDisc / afterItemDiscTotal : 0;
          const billShare = billDiscAmount * share;
          const taxable = Math.max(0, afterItemDisc - billShare);
          const gstAmount = taxable * (Number(it.gstRate || 0) / 100);
          return {
            productId: it.productId,
            name: it.name,
            sku: it.sku,
            size: it.size,
            colour: it.colour,
            hsn: it.hsn,
            gstRate: it.gstRate,
            qty: it.qty,
            rate: it.rate,
            discount: Number((itemDisc + billShare).toFixed(2)),
            taxableValue: Number(taxable.toFixed(2)),
            gstAmount: Number(gstAmount.toFixed(2)),
            total: Number((taxable + gstAmount).toFixed(2)),
            physicalCode: it.physicalCode || null,
          };
        }),
        ...totals,
        paymentMethod,
        splitDetails:
          paymentMethod === 'Split'
            ? { cash: Number(splitCash), upi: Number(splitUpi), card: Number(splitCard) }
            : null,
        amountReceived: receivedNum,
        changeAmount,
      };

      const created = await apiRequest('/invoices', { method: 'POST', body: payload });
      onShowToast(`Invoice ${created.invoiceNumber} saved!`, 'success');
      setCart([]);
      setCustomerName('');
      setCustomerMobile('');
      setBillDiscountPct(0);
      setAmountReceived('');
      setSplitCash(0); setSplitUpi(0); setSplitCard(0);
      setScanInput('');
      setLastScan((prev) => prev ? { ...prev, message: `Last sale completed: ${created.invoiceNumber}` } : prev);
      await onDataRefresh();
      onOpenInvoice(created);
    } catch (err) {
      onShowToast(err.message, 'error');
      setFeedback('error', err.message || 'Failed to save invoice.');
    } finally {
      setSaving(false);
      setTimeout(() => scanInputRef.current?.focus(), 0);
    }
  };


  const holdBill = () => {
    if (cart.length === 0) { onShowToast('No items to hold.', 'error'); return; }
    const payload = { cart, customerName, customerMobile, billDiscountPct, isIgst, paymentMethod, amountReceived, splitCash, splitUpi, splitCard, heldAt: new Date().toISOString() };
    localStorage.setItem('inba_pos_hold', JSON.stringify(payload));
    setCart([]); setScanInput(''); setSearch('');
    onShowToast('Bill held (demo). Use Recall to restore.', 'success');
  };
  const recallHeldBill = () => {
    try {
      const raw = localStorage.getItem('inba_pos_hold');
      if (!raw) { onShowToast('No held bill found.', 'error'); return; }
      const h = JSON.parse(raw);
      if (!Array.isArray(h.cart) || h.cart.length === 0) { onShowToast('Held bill is empty.', 'error'); return; }
      setCart(h.cart);
      setCustomerName(h.customerName || '');
      setCustomerMobile(h.customerMobile || '');
      setBillDiscountPct(h.billDiscountPct ?? 0);
      setIsIgst(!!h.isIgst);
      setPaymentMethod(h.paymentMethod || 'Cash');
      setAmountReceived(h.amountReceived ?? '');
      setSplitCash(h.splitCash ?? 0); setSplitUpi(h.splitUpi ?? 0); setSplitCard(h.splitCard ?? 0);
      localStorage.removeItem('inba_pos_hold');
      onShowToast('Held bill recalled.', 'success');
    } catch { onShowToast('Could not recall held bill.', 'error'); }
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'F2') { e.preventDefault(); handleSaveInvoice(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cart, customerName, customerMobile, billDiscountPct, isIgst, paymentMethod, amountReceived, splitCash, splitUpi, splitCard, totals, activeCounter, currentUser, settings]);

  const quickAddFromSearch = () => {
    const code = String(scanInput || '').trim();
    if (code) { handleScanLookup(code, 'manual'); return; }
    scanInputRef.current?.focus();
  };
  const scanStatusStyles = {
    ready: 'bg-slate-50 border-slate-200 text-slate-700',
    success: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    error: 'bg-red-50 border-red-200 text-red-700',
    warning: 'bg-amber-50 border-amber-200 text-amber-800',
  };
  const ScanStatusIcon = scanStatus.type === 'success' ? CheckCircle : scanStatus.type === 'error' ? AlertTriangle : scanStatus.type === 'warning' ? AlertTriangle : QrCode;



  return (
    <div className="space-y-3" onClick={() => { focusScanner(); }}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">POS Billing</h2>
          <p className="text-xs text-slate-500 mt-0.5">Scan/search products, bill in table, complete sale.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700">
            <span className="text-slate-400">Counter</span>{(activeCounter?.name || 'Counter').split(' - ')[0].trim()}
          </span>
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700">
            <span className="text-slate-400">Cashier</span>{currentUser?.name || 'User'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-8 min-w-0 space-y-3">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-3 sm:p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">CUSTOMER & PRODUCT ENTRY</h3>
                <p className="text-[11px] text-slate-500">Enter customer details, then scan/add product code.</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] px-2 py-1 rounded-md bg-slate-50 border border-slate-200 text-slate-500">
                  Pair code: <span className="font-mono font-bold text-slate-700">{scannerInfo?.pairingCode || '------'}</span>
                </span>
                <span className={`text-[10px] px-2 py-1 rounded-full font-bold ${scanStatus.type === 'success' ? 'bg-emerald-100 text-emerald-700' : scanStatus.type === 'error' ? 'bg-red-100 text-red-700' : scanStatus.type === 'warning' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>
                  {scanStatus.type === 'success' ? 'ADDED' : scanStatus.type === 'error' ? 'ERROR' : 'READY'}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Customer Name</label>
                <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Enter customer name" className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0DE292]" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Mobile Number</label>
                <input value={customerMobile} onChange={(e) => setCustomerMobile(e.target.value)} placeholder="Enter mobile number" className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0DE292]" />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-2">
              <div className="relative">
                <QrCode className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  ref={scanInputRef}
                  type="text"
                  value={scanInput}
                  onChange={handleScanInputChange}
                  onKeyDown={handleScanKeyDown}
                  placeholder="Scan barcode or enter product code..."
                  className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0DE292] focus:border-[#0DE292]"
                  autoComplete="off"
                />
              </div>
              <button onClick={quickAddFromSearch} className="px-4 py-2.5 bg-[#0DE292] hover:bg-[#0bc982] text-[#111827] rounded-lg text-xs font-extrabold cursor-pointer">Add Item</button>
            </div>
            <p className={`text-[11px] ${scanStatus.type === 'error' ? 'text-red-600' : scanStatus.type === 'success' ? 'text-emerald-700' : 'text-slate-500'}`}>{scanStatus.message}</p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-3 sm:px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">PRODUCT BILLING TABLE</h3>
                <p className="text-[11px] text-slate-500">Billed items (edit qty/rate/discount in table).</p>
              </div>
              <div className="text-[11px] text-slate-500">{cart.length} items</div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                  <tr>
                    <th className="px-2 py-2 text-left w-12">S.No</th>
                    <th className="px-2 py-2 text-left">Barcode</th>
                    <th className="px-2 py-2 text-left">Product</th>
                    <th className="px-2 py-2 text-left">Batch/Size</th>
                    <th className="px-2 py-2 text-center w-24">Qty</th>
                    <th className="px-2 py-2 text-right">Rate</th>
                    <th className="px-2 py-2 text-right">Disc%</th>
                    <th className="px-2 py-2 text-right">Amount</th>
                    <th className="px-2 py-2 text-center w-16">Act</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">

                  {cart.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-10 text-center text-slate-400">
                        <p className="font-medium text-slate-600">No items billed yet</p>
                        <p className="text-[11px] mt-1">Scan barcode or enter product code above to add.</p>
                      </td>
                    </tr>
                  ) : cart.map((item, idx) => {
                    const lineGross = Number(item.rate || 0) * Number(item.qty || 0);
                    const lineDiscount = lineGross * (Number(item.discountPct || 0) / 100);
                    const lineTotal = lineGross - lineDiscount;
                    return (
                      <tr key={`${item.productId}-${item.physicalCode || idx}`} className="align-top hover:bg-slate-50/50">
                        <td className="px-2 py-2 text-slate-500">{idx + 1}</td>
                        <td className="px-2 py-2 font-mono text-[10px] text-slate-700 break-all">{item.physicalCode || item.sku || item.barcode || '-'}</td>
                        <td className="px-2 py-2">
                          <p className="font-semibold text-slate-800 break-words">{item.name}</p>
                          <p className="text-[10px] text-slate-500">{item.sku}{item.colour ? ` ? ${item.colour}` : ''}</p>
                        </td>
                        <td className="px-2 py-2 text-slate-600">{item.size || '-'}</td>
                        <td className="px-2 py-2">
                          <div className="inline-flex items-center border border-slate-200 rounded overflow-hidden bg-white">
                            <button onClick={() => updateQty(idx, -1)} className="px-2 py-1 bg-slate-50 hover:bg-slate-100 cursor-pointer"><Minus className="w-3 h-3" /></button>
                            <input data-cart-qty={idx} value={item.qty} onChange={(e)=>{ const v=Number(e.target.value||0); setCart(prev=>prev.map((it,i)=> i!==idx?it:({...it, qty: Math.max(1, isNaN(v)?1:v)}))); }} className="w-8 text-center text-[11px] font-bold outline-none" />
                            <button onClick={() => updateQty(idx, 1)} className="px-2 py-1 bg-slate-50 hover:bg-slate-100 cursor-pointer"><Plus className="w-3 h-3" /></button>
                          </div>
                        </td>
                        <td className="px-2 py-2 text-right whitespace-nowrap">{formatINR(item.rate)}</td>
                        <td className="px-2 py-2 text-right">
                          <input type="number" min="0" max="100" value={item.discountPct} onChange={(e) => updateItemDiscount(idx, e.target.value)} className="w-14 ml-auto block text-[11px] border border-slate-300 rounded px-1 py-1 text-right bg-white" />
                        </td>
                        <td className="px-2 py-2 text-right font-bold whitespace-nowrap text-slate-900">{formatINR(lineTotal)}</td>
                        <td className="px-2 py-2 text-center">
                          <button onClick={() => removeItem(idx)} className="p-1.5 rounded text-red-500 hover:bg-red-50 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="xl:col-span-4 min-w-0">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-3 sm:p-4 space-y-4 xl:sticky xl:top-20">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">BILL DETAILS</h3>
              <p className="text-[11px] text-slate-500">Totals and payment</p>
            </div>

            <div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 w-full">
                <input type="checkbox" checked={isIgst} onChange={(e) => setIsIgst(e.target.checked)} className="accent-[#0DE292]" />
                <span className="font-medium">Inter-state (IGST)</span>
              </label>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2 text-xs">
              <div className="flex justify-between gap-3"><span className="text-slate-600">Subtotal</span><span className="font-medium">{formatINR(totals.subtotal)}</span></div>
              <div className="flex justify-between gap-3"><span className="text-slate-600">CGST</span><span className="font-medium">{formatINR(totals.cgst)}</span></div>
              <div className="flex justify-between gap-3"><span className="text-slate-600">SGST</span><span className="font-medium">{formatINR(totals.sgst)}</span></div>
              {Number(totals.igst) > 0 && <div className="flex justify-between gap-3"><span className="text-slate-600">IGST</span><span className="font-medium">{formatINR(totals.igst)}</span></div>}
              <div className="flex justify-between gap-3 text-emerald-700"><span>Discount</span><span className="font-medium">-{formatINR(totals.discountAmount)}</span></div>
              <div className="flex justify-between gap-3"><span className="text-slate-600">Round Off</span><span className="font-medium">{formatINR(totals.roundOff || 0)}</span></div>
              <div className="pt-2 border-t border-slate-300 flex justify-between gap-3 items-end">
                <span className="text-sm font-extrabold text-slate-900">GRAND TOTAL</span>
                <span className="text-xl font-extrabold text-[#111827]">{formatINR(totals.grandTotal)}</span>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Bill Discount (%)</label>
              <input type="number" min="0" max="100" value={billDiscountPct} onChange={(e) => setBillDiscountPct(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-2">Payment Mode</label>
              <div className="grid grid-cols-4 gap-2">
                {['Cash','UPI','Card','Split'].map((pm) => (
                  <button key={pm} type="button" onClick={() => setPaymentMethod(pm)} className={`py-2 rounded-lg text-[11px] font-bold border cursor-pointer ${paymentMethod === pm ? 'bg-[#1E232B] text-[#0DE292] border-[#1E232B]' : 'bg-white text-slate-600 border-slate-200'}`}>{pm}</button>
                ))}
              </div>
            </div>

            {paymentMethod !== 'Split' ? (
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="block text-[10px] text-slate-500 mb-1">Amount Received</label>
                  <input type="number" min="0" placeholder={String(totals.grandTotal)} value={amountReceived} onChange={(e) => setAmountReceived(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-semibold" />
                </div>
                <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200">
                  <span className="text-[10px] text-emerald-700/80 block">Balance / Change</span>
                  <span className="text-base font-extrabold text-emerald-700">{formatINR(changeAmount)}</span>
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  <input type="number" min="0" value={splitCash} onChange={(e) => setSplitCash(e.target.value)} className="border border-slate-300 rounded-lg px-2 py-2" placeholder="Cash" />
                  <input type="number" min="0" value={splitUpi} onChange={(e) => setSplitUpi(e.target.value)} className="border border-slate-300 rounded-lg px-2 py-2" placeholder="UPI" />
                  <input type="number" min="0" value={splitCard} onChange={(e) => setSplitCard(e.target.value)} className="border border-slate-300 rounded-lg px-2 py-2" placeholder="Card" />
                </div>
                <div className="flex justify-between p-2 rounded bg-slate-50 border border-slate-200"><span>Balance due</span><span className="font-bold">{formatINR(Math.max(0, totals.grandTotal - receivedNum))}</span></div>
              </div>
            )}

            <button onClick={handleSaveInvoice} disabled={saving || cart.length === 0} className="w-full py-3.5 bg-[#0DE292] hover:bg-[#0bc982] text-[#111827] font-extrabold rounded-xl text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
              <CheckCircle2 className="w-4 h-4" />
              {saving ? 'Saving...' : 'COMPLETE SALE'}
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-2 sm:p-3">
        <div className="flex flex-wrap gap-2">
          <button onClick={handleSaveInvoice} disabled={saving || cart.length === 0} className="px-3 py-2 rounded-lg bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50">F2 Thermal Print</button>
          <button onClick={() => { scanInputRef.current?.focus(); }} className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold cursor-pointer">Add Item</button>
          <button onClick={() => { if (cart.length===0) return; const idx = cart.length-1; const el = document.querySelector(`[data-cart-qty="${idx}"]`); if (el) { el.focus(); el.select?.(); } }} className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold cursor-pointer">Modify</button>
          <button onClick={holdBill} className="px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 text-amber-800 text-xs font-bold cursor-pointer">Hold</button>
          <button onClick={recallHeldBill} className="px-3 py-2 rounded-lg border border-blue-300 bg-blue-50 text-blue-800 text-xs font-bold cursor-pointer">Recall</button>
          <button onClick={() => { setCart([]); setScanInput(''); setSearch(''); setTimeout(()=>scanInputRef.current?.focus(),0); }} className="px-3 py-2 rounded-lg border border-red-300 bg-red-50 text-red-700 text-xs font-bold cursor-pointer">Clear</button>
          <div className="flex-1" />
          <button onClick={handleSaveInvoice} disabled={saving || cart.length === 0} className="px-5 py-2 rounded-lg bg-[#0DE292] hover:bg-[#0bc982] text-[#111827] text-xs font-extrabold cursor-pointer disabled:opacity-50">COMPLETE SALE</button>
        </div>
      </div>
    </div>
  );
}