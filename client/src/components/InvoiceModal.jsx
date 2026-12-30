import React, { useState } from 'react';
import { Printer, X, FileText, Receipt } from 'lucide-react';
import { formatINR, formatDateTime } from '../api';

function numberToWordsINR(num) {
  const n = Math.round(Number(num) || 0);
  if (n === 0) return 'Rupees Zero Only';
  const a = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (x) => (x < 20 ? a[x] : `${b[Math.floor(x / 10)]}${x % 10 ? ' ' + a[x % 10] : ''}`);
  const threeDigits = (x) => {
    const h = Math.floor(x / 100);
    const rem = x % 100;
    return `${h ? a[h] + ' Hundred' : ''}${h && rem ? ' ' : ''}${rem ? twoDigits(rem) : ''}`.trim();
  };

  let rem = n;
  const crore = Math.floor(rem / 10000000); rem %= 10000000;
  const lakh = Math.floor(rem / 100000); rem %= 100000;
  const thousand = Math.floor(rem / 1000); rem %= 1000;
  const rest = rem;

  const parts = [];
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest) parts.push(threeDigits(rest));

  return `Rupees ${parts.join(' ')} Only`;
}

function formatPlainINR(amount) {
  const num = Number(amount || 0);
  return num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function InvoiceModal({ invoice, settings, onClose }) {
  const [layout, setLayout] = useState('a4'); // 'a4' | '80mm'

  if (!invoice) return null;

  const handlePrint = () => {
    window.print();
  };

  const totalQty = (invoice.items || []).reduce((sum, it) => sum + Number(it.qty || 0), 0);
  const isCancelled = invoice.status === 'cancelled' || invoice.status === 'returned';

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto print:static print:inset-auto print:p-0 print:bg-white print:overflow-visible print:block">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden print:max-h-none print:overflow-visible print:shadow-none print:rounded-none print:w-full print:max-w-none">
        {/* Modal Toolbar (hidden on print) */}
        <div className="no-print px-5 py-3.5 bg-[#1E232B] text-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm">Invoice {invoice.invoiceNumber}</span>
            <span className="px-2 py-0.5 text-[10px] bg-amber-400/20 text-amber-300 rounded font-bold">
              DEMO INVOICE
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setLayout('80mm')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                layout === '80mm' ? 'bg-[#0DE292] text-[#111827]' : 'bg-slate-700 text-slate-200'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" /> 80mm Thermal
            </button>
            <button
              onClick={() => setLayout('a4')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                layout === 'a4' ? 'bg-[#0DE292] text-[#111827]' : 'bg-slate-700 text-slate-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> A4 Invoice
            </button>
            <button
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-slate-900 hover:bg-slate-100 flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print / Save PDF
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Area */}
        <div className="p-2 sm:p-6 overflow-y-auto overflow-x-hidden bg-slate-100 flex justify-center print:p-0 print:m-0 print:bg-white print:overflow-visible print:block">
          <div
            id="printable-invoice"
            data-print-layout={layout}
            className={`bg-white text-slate-900 shadow-sm border border-slate-200 min-w-0 w-full ${
              layout === '80mm' ? 'max-w-[320px] p-2 text-[10px] font-mono leading-snug print:max-w-none print:w-full print:border-0 print:shadow-none' : 'max-w-[760px] p-3 sm:p-6 text-xs print:max-w-none print:w-full print:border-0 print:shadow-none'
            }`}
          >
            {/* Header with Round Shop Logo */}
            <div className="text-center border-b border-dashed border-slate-300 pb-3 mb-3 flex flex-col items-center">
              <img
                src="/inba-logo.jpg"
                alt="INBA TEXTILS Logo"
                className={`${layout === '80mm' ? 'w-16 h-16' : 'w-20 h-20'} rounded-full object-contain mb-1.5`}
              />
              <h2 className={`${layout === '80mm' ? 'text-base' : 'text-xl'} font-extrabold tracking-tight`}>
                {settings?.shopName || 'INBA TEXTILS'}
              </h2>
              <p className="text-slate-600">{settings?.address || 'Villupuram - Tiruvannamalai Main Road, Tamil Nadu'}</p>
              <p className="text-slate-600">Phone: {settings?.phone || '00000 00000 (DEMO)'}</p>
              {settings?.gstin && <p className="text-slate-500">GSTIN: {settings.gstin} (DEMO)</p>}
              <p className="mt-1 font-bold uppercase tracking-wider text-[10px] text-slate-500">
                Tax Invoice (Demo Mode)
              </p>
            </div>

            {/* Meta */}
            <div className={`grid ${layout === '80mm' ? 'grid-cols-1 gap-2' : 'grid-cols-2 gap-6'} mb-3 pb-3 border-b border-slate-200`}>
              <div className="space-y-1">
                <p><span className="font-semibold text-slate-600">Invoice No:</span> <span className="font-bold">{invoice.invoiceNumber}</span></p>
                <p><span className="font-semibold text-slate-600">Date:</span> {formatDateTime(invoice.createdAt)}</p>
                <p><span className="font-semibold text-slate-600">Counter:</span> {invoice.counterName}</p>
                <p><span className="font-semibold text-slate-600">Cashier:</span> {invoice.cashierName}</p>
              </div>
              <div className={`${layout === '80mm' ? '' : 'text-right'} space-y-1`}>
                <p><span className="font-semibold text-slate-600">Customer:</span> {invoice.customerName || 'Walk-in Customer'}</p>
                <p><span className="font-semibold text-slate-600">Mobile:</span> {invoice.customerMobile || '-'}</p>
                <p><span className="font-semibold text-slate-600">Payment:</span> {invoice.paymentMethod}</p>
                <p>
                  <span className="font-semibold text-slate-600">Status:</span>{' '}
                  <span className={`font-bold ${isCancelled ? 'text-red-600' : 'text-emerald-700'}`}>
                    {String(invoice.status || 'completed').toUpperCase()}
                  </span>
                </p>
              </div>
            </div>

            {/* Items */}
            <table className="w-full text-left border-collapse mb-3">
              <colgroup>
                {layout === 'a4' ? (
                  <>
                    <col style={{ width: '5%' }} />
                    <col style={{ width: '31%' }} />
                    <col style={{ width: '10%' }} />
                    <col style={{ width: '7%' }} />
                    <col style={{ width: '13%' }} />
                    <col style={{ width: '11%' }} />
                    <col style={{ width: '8%' }} />
                    <col style={{ width: '15%' }} />
                  </>
                ) : (
                  <>
                    <col style={{ width: '8%' }} />
                    <col style={{ width: '46%' }} />
                    <col style={{ width: '10%' }} />
                    <col style={{ width: '16%' }} />
                    <col style={{ width: '20%' }} />
                  </>
                )}
              </colgroup>
              <thead>
                <tr className="border-b border-slate-300 text-slate-700">
                  <th className="py-1.5 pr-1">#</th>
                  <th className="py-1.5 pr-1">Item</th>
                  {layout === 'a4' && <th className="py-1.5 pr-1">HSN</th>}
                  <th className="py-1.5 pr-1 text-right">Qty</th>
                  <th className="py-1.5 pr-1 text-right">Rate</th>
                  {layout === 'a4' && <th className="py-1.5 pr-1 text-right">Disc</th>}
                  {layout === 'a4' && <th className="py-1.5 pr-1 text-right">GST</th>}
                  <th className="py-1.5 text-right">Amt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(invoice.items || []).map((it, idx) => (
                  <tr key={idx} className="align-top">
                    <td className="py-1.5 pr-1 text-slate-500">{idx + 1}</td>
                    <td className="py-1.5 pr-1">
                      <div className="font-semibold leading-snug text-slate-900 break-words">{it.name}</div>
                      <div className="text-[9px] text-slate-500 mt-0.5 leading-snug break-words">
                        {it.sku}
                        {it.size ? ` | ${it.size}` : ''}
                        {it.colour ? ` | ${it.colour}` : ''}
                      </div>
                      {layout === 'a4' && it.physicalCode && (
                        <div className="text-[9px] text-slate-500 break-all">QR: {it.physicalCode}</div>
                      )}
                      {layout === '80mm' && (
                        <div className="text-[9px] text-slate-500 break-words">HSN:{it.hsn || '-'} GST:{it.gstRate}%</div>
                      )}
                    </td>
                    {layout === 'a4' && <td className="py-1.5 pr-1">{it.hsn || '-'}</td>}
                    <td className="py-1.5 pr-1 text-right print-num font-medium">{it.qty}</td>
                    <td className="py-1.5 pr-1 text-right print-num">{formatPlainINR(it.rate)}</td>
                    {layout === 'a4' && <td className="py-1.5 pr-1 text-right print-num">{formatPlainINR(it.discount || 0)}</td>}
                    {layout === 'a4' && <td className="py-1.5 pr-1 text-right print-num">{it.gstRate}%</td>}
                    <td className="py-1.5 text-right print-num font-semibold">{formatPlainINR(it.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Items Summary */}
            <div className="flex flex-wrap justify-between gap-2 text-[11px] text-slate-600 border-t border-slate-200 pt-2 mb-3">
              <span>Total Items: <span className="font-semibold text-slate-800">{(invoice.items || []).length}</span></span>
              <span>Total Qty: <span className="font-semibold text-slate-800">{totalQty}</span></span>
            </div>

            {/* Totals */}
            <div className={`border-t border-dashed border-slate-300 pt-3 ${layout === 'a4' ? 'flex justify-end' : ''}`}>
              <div className={`${layout === 'a4' ? 'w-72' : 'w-full'} space-y-1.5`}>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-600">Subtotal</span>
                  <span className="font-medium print-num">{formatPlainINR(invoice.subtotal)}</span>
                </div>
                {Number(invoice.discountAmount) > 0 && (
                  <div className="flex justify-between gap-3 text-emerald-700">
                    <span>Discount</span>
                    <span className="print-num">-{formatPlainINR(invoice.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <span className="text-slate-600">Taxable Value</span>
                  <span className="font-medium print-num">{formatPlainINR(invoice.taxableValue)}</span>
                </div>
                {Number(invoice.igst) > 0 ? (
                  <div className="flex justify-between gap-3 text-slate-600">
                    <span>IGST</span>
                    <span className="print-num">{formatPlainINR(invoice.igst)}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between gap-3 text-slate-600">
                      <span>CGST</span>
                      <span className="print-num">{formatPlainINR(invoice.cgst)}</span>
                    </div>
                    <div className="flex justify-between gap-3 text-slate-600">
                      <span>SGST</span>
                      <span className="print-num">{formatPlainINR(invoice.sgst)}</span>
                    </div>
                  </>
                )}
                {Number(invoice.roundOff) !== 0 && (
                  <div className="flex justify-between gap-3 text-slate-500">
                    <span>Round Off</span>
                    <span className="print-num">{formatPlainINR(invoice.roundOff)}</span>
                  </div>
                )}
                <div className="flex justify-between items-start gap-3 font-extrabold text-sm sm:text-base border-t border-slate-300 pt-2 mt-1 print-total-row">
                  <span className="shrink-0">GRAND TOTAL</span>
                  <span className="text-[#111827] print-num text-right">{formatINR(invoice.grandTotal)}</span>
                </div>
                <div className="text-[10px] sm:text-[11px] font-semibold text-slate-700 bg-slate-50 px-2 py-1.5 rounded border border-slate-200 leading-relaxed break-words">
                  Amount in Words: {numberToWordsINR(invoice.grandTotal)}
                </div>
                <div className="flex justify-between gap-3 text-slate-600 pt-1">
                  <span>Amount Received</span>
                  <span className="print-num">{formatPlainINR(invoice.amountReceived ?? invoice.grandTotal)}</span>
                </div>
                <div className="flex justify-between gap-3 text-slate-600">
                  <span>Balance / Change</span>
                  <span className="font-semibold text-emerald-700 print-num">{formatPlainINR(invoice.changeAmount ?? 0)}</span>
                </div>
                {invoice.paymentMethod === 'Split' && invoice.splitDetails && (
                  <div className="text-[10px] text-slate-500 border-t border-slate-200 pt-1.5 mt-1.5 space-y-0.5">
                    <div className="font-semibold text-slate-600">Split Payment:</div>
                    <div className="flex justify-between"><span>Cash</span><span>{formatINR(invoice.splitDetails.cash || 0)}</span></div>
                    <div className="flex justify-between"><span>UPI</span><span>{formatINR(invoice.splitDetails.upi || 0)}</span></div>
                    <div className="flex justify-between"><span>Card</span><span>{formatINR(invoice.splitDetails.card || 0)}</span></div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="border-t border-dashed border-slate-300 mt-5 pt-3 text-[10px] text-slate-500 space-y-2">
              {layout === 'a4' && (
                <div className="flex justify-between gap-6 pt-2 pb-1">
                  <div className="flex-1">
                    <div className="h-10 border-b border-slate-300 mb-1" />
                    <p className="text-center text-slate-600">Customer Signature</p>
                  </div>
                  <div className="flex-1">
                    <div className="h-10 border-b border-slate-300 mb-1" />
                    <p className="text-center text-slate-600">Authorized Signatory</p>
                  </div>
                </div>
              )}
              <div className="text-center space-y-1 pt-1">
                <p className="font-semibold text-slate-700">Thank you for shopping at {settings?.shopName || 'INBA TEXTILS'}!</p>
                <p>Exchange within 7 days with original bill &amp; price tag intact.</p>
                <p>Powered by {settings?.softwareBrand || 'NUVOX SMART BILLING'} - DEMO MODE</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
