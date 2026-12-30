import pathlib

p = pathlib.Path(r"D:\NUVOX\bill\client\src\components\PosBilling.jsx")
s = p.read_text(encoding="utf-8")

def must(old, new, name):
    global s
    if old not in s:
        print("MISS:" + name)
        return False
    s = s.replace(old, new, 1)
    print("OK:" + name)
    return True

must(
"""    setSaving(true);
    try {
      const cust = customers.find((c) => c.id === customerId);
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
        customerId: cust ? cust.id : 'walk-in',
        customerName: cust ? cust.name : 'Walk-in Customer',
        customerMobile: cust ? cust.mobile : '',""",
"""    setSaving(true);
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
        customerMobile: custMobile,""",
"save")

must(
"""    const payload = { cart, customerId, billDiscountPct, isIgst, paymentMethod, amountReceived, splitCash, splitUpi, splitCard, heldAt: new Date().toISOString() };""",
"""    const payload = { cart, customerName, customerMobile, billDiscountPct, isIgst, paymentMethod, amountReceived, splitCash, splitUpi, splitCard, heldAt: new Date().toISOString() };""",
"hold")

must(
"""      setCustomerId(h.customerId || 'walk-in');""",
"""      setCustomerName(h.customerName || '');
      setCustomerMobile(h.customerMobile || '');""",
"recall")

must(
"""  }, [cart, customerId, billDiscountPct, isIgst, paymentMethod, amountReceived, splitCash, splitUpi, splitCard, totals, activeCounter, currentUser, settings]);""",
"""  }, [cart, customerName, customerMobile, billDiscountPct, isIgst, paymentMethod, amountReceived, splitCash, splitUpi, splitCard, totals, activeCounter, currentUser, settings]);""",
"deps")

must(
"""      setCart([]);
      setBillDiscountPct(0);
      setAmountReceived('');
      setSplitCash(0); setSplitUpi(0); setSplitCard(0);
      setScanInput('');""",
"""      setCart([]);
      setCustomerName('');
      setCustomerMobile('');
      setBillDiscountPct(0);
      setAmountReceived('');
      setSplitCash(0); setSplitUpi(0); setSplitCard(0);
      setScanInput('');""",
"reset")

old_left = """          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-3 sm:p-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">BARCODE / PRODUCT ENTRY</h3>
                <p className="text-[11px] text-slate-500">Scan barcode or enter product code, then press Enter.</p>
              </div>
              <span className={`text-[10px] px-2 py-1 rounded-full font-bold ${scanStatus.type === 'success' ? 'bg-emerald-100 text-emerald-700' : scanStatus.type === 'error' ? 'bg-red-100 text-red-700' : scanStatus.type === 'warning' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>
                {scanStatus.type === 'success' ? 'ADDED' : scanStatus.type === 'error' ? 'ERROR' : 'READY'}
              </span>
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
            <p className={`mt-2 text-[11px] ${scanStatus.type === 'error' ? 'text-red-600' : scanStatus.type === 'success' ? 'text-emerald-700' : 'text-slate-500'}`}>{scanStatus.message}</p>
          </div>"""

new_left = """          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-3 sm:p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">CUSTOMER & PRODUCT ENTRY</h3>
                <p className="text-[11px] text-slate-500">Enter customer details, then scan/add product code.</p>
              </div>
              <span className={`text-[10px] px-2 py-1 rounded-full font-bold ${scanStatus.type === 'success' ? 'bg-emerald-100 text-emerald-700' : scanStatus.type === 'error' ? 'bg-red-100 text-red-700' : scanStatus.type === 'warning' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>
                {scanStatus.type === 'success' ? 'ADDED' : scanStatus.type === 'error' ? 'ERROR' : 'READY'}
              </span>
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
          </div>"""
must(old_left, new_left, "left")

old_right = """            <div className="grid grid-cols-1 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Customer</label>
                <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold bg-white">
                  <option value="walk-in">Walk-in Customer</option>
                  {customers.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.mobile})</option>)}
                </select>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer px-3 py-2 rounded-lg border border-slate-200 bg-slate-50">
                <input type="checkbox" checked={isIgst} onChange={(e) => setIsIgst(e.target.checked)} className="accent-[#0DE292]" />
                <span className="font-medium">Inter-state (IGST)</span>
              </label>
            </div>"""
new_right = """            <div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 w-full">
                <input type="checkbox" checked={isIgst} onChange={(e) => setIsIgst(e.target.checked)} className="accent-[#0DE292]" />
                <span className="font-medium">Inter-state (IGST)</span>
              </label>
            </div>"""
must(old_right, new_right, "right")

p.write_text(s, encoding="utf-8")
print("SAVED")
