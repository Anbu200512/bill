import React, { useState } from 'react';
import { Plus, Trash2, Tags, ShoppingBag, Truck, Users, Wallet } from 'lucide-react';
import { apiRequest, formatINR, formatDateTime } from '../api';

function PageHeader({ kicker, title, subtitle, icon: Icon }) {
  return (
    <div className="ui-page-header">
      <div className="relative flex items-start gap-3">
        {Icon && <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 ring-1 ring-emerald-100"><Icon className="w-5 h-5" /></div>}
        <div>
          <p className="ui-page-kicker">{kicker}</p>
          <h2 className="ui-page-title">{title}</h2>
          <p className="ui-page-subtitle">{subtitle}</p>
        </div>
      </div>
    </div>
  );
}

export function CategoriesView({ data, onDataRefresh, onShowToast }) {
  const { categories = [] } = data;
  const [name, setName] = useState('');
  const [hsnDefault, setHsnDefault] = useState('5208');
  const [gstDefault, setGstDefault] = useState(5);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/categories', { method: 'POST', body: { name, hsnDefault, gstDefault } });
      setName('');
      onShowToast('Category added.', 'success');
      await onDataRefresh();
    } catch (err) {
      onShowToast(err.message, 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiRequest(`/categories/${id}`, { method: 'DELETE' });
      onShowToast('Category removed.', 'success');
      await onDataRefresh();
    } catch (err) {
      onShowToast(err.message, 'error');
    }
  };

  return (
    <div className="ui-page">
      <PageHeader kicker="Catalog" title="Categories" subtitle="Organize products with HSN and GST defaults." icon={Tags} />
      <form onSubmit={handleAdd} className="ui-card ui-card-pad grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 items-end">
        <div className="sm:col-span-2 xl:col-span-1">
          <label className="ui-label">Category Name</label>
          <input required value={name} onChange={(e) => setName(e.target.value)} className="ui-input" placeholder="e.g. Bridal Lehengas" />
        </div>
        <div>
          <label className="ui-label">Default HSN</label>
          <input value={hsnDefault} onChange={(e) => setHsnDefault(e.target.value)} className="ui-input" />
        </div>
        <div>
          <label className="ui-label">Default GST %</label>
          <select value={gstDefault} onChange={(e) => setGstDefault(Number(e.target.value))} className="ui-select">
            <option value={5}>5%</option>
            <option value={12}>12%</option>
            <option value={18}>18%</option>
          </select>
        </div>
        <button type="submit" className="ui-btn-primary w-full"><Plus className="w-4 h-4" /> Add Category</button>
      </form>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {categories.map((c) => (
          <div key={c.id} className="ui-card p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h4 className="font-bold text-sm text-slate-900 truncate">{c.name}</h4>
              <p className="text-xs text-slate-500 mt-1">HSN: {c.hsnDefault} <span className="mx-1 text-slate-300">|</span> GST: {c.gstDefault}%</p>
            </div>
            <button onClick={() => handleDelete(c.id)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer shrink-0" title="Delete category">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
        {categories.length === 0 && <div className="ui-empty sm:col-span-2 xl:col-span-3"><p className="text-sm font-medium text-slate-700">No categories yet</p><p className="text-xs text-slate-400 mt-1">Add a category to organize products.</p></div>}
      </div>
    </div>
  );
}

export function PurchasesView({ data, onDataRefresh, onShowToast }) {
  const { purchases = [], suppliers = [], products = [] } = data;
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || '');
  const [productId, setProductId] = useState(products[0]?.id || '');
  const [qty, setQty] = useState(5);
  const [cost, setCost] = useState(products[0]?.purchasePrice || 500);
  const [paidAmount, setPaidAmount] = useState(0);

  const handleAddPurchase = async (e) => {
    e.preventDefault();
    const prod = products.find((p) => p.id === productId);
    try {
      await apiRequest('/purchases', {
        method: 'POST',
        body: {
          supplierId,
          items: [{ productId, productName: prod?.name, qty: Number(qty), cost: Number(cost), total: Number(qty) * Number(cost) }],
          paidAmount: Number(paidAmount),
        },
      });
      onShowToast('Purchase recorded & stock increased!', 'success');
      await onDataRefresh();
    } catch (err) {
      onShowToast(err.message, 'error');
    }
  };

  return (
    <div className="ui-page">
      <PageHeader kicker="Inventory" title="Purchases" subtitle="Record supplier purchases and update stock automatically." icon={ShoppingBag} />
      <form onSubmit={handleAddPurchase} className="ui-card ui-card-pad grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-3 items-end">
        <div className="xl:col-span-2">
          <label className="ui-label">Supplier</label>
          <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="ui-select">
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="xl:col-span-2">
          <label className="ui-label">Product</label>
          <select value={productId} onChange={(e) => setProductId(e.target.value)} className="ui-select">
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="ui-label">Qty</label>
          <input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} className="ui-input" />
        </div>
        <div>
          <label className="ui-label">Unit Cost (?)</label>
          <input type="number" min="1" value={cost} onChange={(e) => setCost(e.target.value)} className="ui-input" />
        </div>
        <div>
          <label className="ui-label">Paid Amount (?)</label>
          <input type="number" min="0" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} className="ui-input" />
        </div>
        <button type="submit" className="ui-btn-primary w-full xl:col-span-2">+ Record Purchase</button>
      </form>

      <div className="ui-card overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200"><h3 className="ui-card-title">Purchase History</h3><p className="ui-card-subtitle">Recent purchase entries and payment status.</p></div>
        <div className="ui-table-wrap">
          <table className="ui-table min-w-[820px]">
            <thead><tr><th>PO Number</th><th>Supplier</th><th>Date</th><th className="text-right">Total</th><th className="text-right">Paid</th><th>Status</th></tr></thead>
            <tbody>
              {purchases.map((p) => (
                <tr key={p.id}>
                  <td className="font-bold text-slate-900">{p.purchaseNumber}</td>
                  <td>{p.supplierName}</td>
                  <td className="text-slate-500 whitespace-nowrap">{formatDateTime(p.date)}</td>
                  <td className="text-right font-bold">{formatINR(p.totalAmount)}</td>
                  <td className="text-right">{formatINR(p.paidAmount)}</td>
                  <td><span className={`ui-badge uppercase ${p.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{p.status}</span></td>
                </tr>
              ))}
              {purchases.length === 0 && <tr><td colSpan="6" className="py-10 text-center text-slate-400">No purchases recorded yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function SuppliersView({ data, onDataRefresh, onShowToast }) {
  const { suppliers = [] } = data;
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [address, setAddress] = useState('');

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/suppliers', { method: 'POST', body: { name, contact, address } });
      setName(''); setContact(''); setAddress('');
      onShowToast('Supplier added.', 'success');
      await onDataRefresh();
    } catch (err) {
      onShowToast(err.message, 'error');
    }
  };

  return (
    <div className="ui-page">
      <PageHeader kicker="Inventory" title="Suppliers" subtitle="Manage supplier contacts and outstanding balances." icon={Truck} />
      <form onSubmit={handleAdd} className="ui-card ui-card-pad grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 items-end">
        <div><label className="ui-label">Supplier Name</label><input required placeholder="Supplier name" value={name} onChange={(e) => setName(e.target.value)} className="ui-input" /></div>
        <div><label className="ui-label">Contact Number</label><input required placeholder="Contact number" value={contact} onChange={(e) => setContact(e.target.value)} className="ui-input" /></div>
        <div><label className="ui-label">Address</label><input placeholder="Address" value={address} onChange={(e) => setAddress(e.target.value)} className="ui-input" /></div>
        <button type="submit" className="ui-btn-primary w-full">+ Add Supplier</button>
      </form>
      <div className="ui-card overflow-hidden">
        <div className="ui-table-wrap">
          <table className="ui-table min-w-[760px]">
            <thead><tr><th>Supplier Name</th><th>Contact</th><th>Address</th><th className="text-right">Outstanding</th></tr></thead>
            <tbody>
              {suppliers.map((s) => (
                <tr key={s.id}>
                  <td className="font-bold text-slate-900">{s.name}</td>
                  <td>{s.contact}</td>
                  <td className="text-slate-500">{s.address || '-'}</td>
                  <td className="text-right font-bold text-amber-700">{formatINR(s.outstandingAmount)}</td>
                </tr>
              ))}
              {suppliers.length === 0 && <tr><td colSpan="4" className="py-10 text-center text-slate-400">No suppliers yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function CustomersView({ data, onDataRefresh, onShowToast }) {
  const { customers = [] } = data;
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [address, setAddress] = useState('');

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/customers', { method: 'POST', body: { name, mobile, address } });
      setName(''); setMobile(''); setAddress('');
      onShowToast('Customer added.', 'success');
      await onDataRefresh();
    } catch (err) {
      onShowToast(err.message, 'error');
    }
  };

  return (
    <div className="ui-page">
      <PageHeader kicker="CRM" title="Customers" subtitle="Save customer details and track purchase history." icon={Users} />
      <form onSubmit={handleAdd} className="ui-card ui-card-pad grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 items-end">
        <div><label className="ui-label">Customer Name</label><input required placeholder="Customer name" value={name} onChange={(e) => setName(e.target.value)} className="ui-input" /></div>
        <div><label className="ui-label">Mobile Number</label><input required placeholder="Mobile number" value={mobile} onChange={(e) => setMobile(e.target.value)} className="ui-input" /></div>
        <div><label className="ui-label">Address</label><input placeholder="Address" value={address} onChange={(e) => setAddress(e.target.value)} className="ui-input" /></div>
        <button type="submit" className="ui-btn-primary w-full">+ Add Customer</button>
      </form>
      <div className="ui-card overflow-hidden">
        <div className="ui-table-wrap">
          <table className="ui-table min-w-[780px]">
            <thead><tr><th>Name</th><th>Mobile</th><th>Address</th><th className="text-right">Visits</th><th className="text-right">Total Purchases</th></tr></thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id}>
                  <td className="font-bold text-slate-900">{c.name}</td>
                  <td>{c.mobile}</td>
                  <td className="text-slate-500">{c.address || '-'}</td>
                  <td className="text-right">{c.visitCount || 0}</td>
                  <td className="text-right font-bold text-emerald-700">{formatINR(c.totalPurchaseAmount)}</td>
                </tr>
              ))}
              {customers.length === 0 && <tr><td colSpan="5" className="py-10 text-center text-slate-400">No customers yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function ExpensesView({ data, onDataRefresh, onShowToast }) {
  const { expenses = [] } = data;
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Utilities');
  const [amount, setAmount] = useState('');

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/expenses', { method: 'POST', body: { title, category, amount: Number(amount) } });
      setTitle(''); setAmount('');
      onShowToast('Expense recorded.', 'success');
      await onDataRefresh();
    } catch (err) {
      onShowToast(err.message, 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiRequest(`/expenses/${id}`, { method: 'DELETE' });
      onShowToast('Expense deleted.', 'success');
      await onDataRefresh();
    } catch (err) {
      onShowToast(err.message, 'error');
    }
  };

  return (
    <div className="ui-page">
      <PageHeader kicker="Accounts" title="Expenses" subtitle="Track daily shop expenses and categories." icon={Wallet} />
      <form onSubmit={handleAdd} className="ui-card ui-card-pad grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 items-end">
        <div><label className="ui-label">Expense Title</label><input required placeholder="Expense title" value={title} onChange={(e) => setTitle(e.target.value)} className="ui-input" /></div>
        <div>
          <label className="ui-label">Category</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="ui-select">
            <option>Utilities</option><option>Packaging</option><option>Staff Welfare</option><option>Alteration</option><option>General</option>
          </select>
        </div>
        <div><label className="ui-label">Amount (?)</label><input required type="number" placeholder="Amount" value={amount} onChange={(e) => setAmount(e.target.value)} className="ui-input" /></div>
        <button type="submit" className="ui-btn-primary w-full">+ Add Expense</button>
      </form>
      <div className="ui-card overflow-hidden">
        <div className="ui-table-wrap">
          <table className="ui-table min-w-[760px]">
            <thead><tr><th>Title</th><th>Category</th><th>Date</th><th className="text-right">Amount</th><th className="text-right">Action</th></tr></thead>
            <tbody>
              {expenses.map((ex) => (
                <tr key={ex.id}>
                  <td className="font-bold text-slate-900">{ex.title}</td>
                  <td><span className="ui-badge bg-slate-100 text-slate-700">{ex.category}</span></td>
                  <td className="text-slate-500 whitespace-nowrap">{formatDateTime(ex.date)}</td>
                  <td className="text-right font-bold text-red-600">{formatINR(ex.amount)}</td>
                  <td className="text-right">
                    <button onClick={() => handleDelete(ex.id)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer" title="Delete expense">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {expenses.length === 0 && <tr><td colSpan="5" className="py-10 text-center text-slate-400">No expenses recorded yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
