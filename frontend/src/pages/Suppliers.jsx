import { useState, useEffect } from 'react';
import api from '../api/axios';
import BlacweraLogo from '../components/BlacweraLogo';
import {
  Truck,
  Plus,
  PackagePlus,
  Trash2,
  CheckCircle2,
  DollarSign,
  Eye,
  Printer,
  X,
  Receipt,
  Sparkles
} from 'lucide-react';

export default function Suppliers() {
  const [activeTab, setActiveTab] = useState('grn');
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [payments, setPayments] = useState([]);
  const [toast, setToast] = useState('');

  // New Supplier Form
  const [supForm, setSupForm] = useState({ name: '', phone: '', email: '', address: '' });

  // New GRN Form
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [grnItems, setGrnItems] = useState([]);
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [notes, setNotes] = useState('');

  // Quick-Create Product Modal
  const [showQuickProd, setShowQuickProd] = useState(false);
  const [quickProd, setQuickProd] = useState({
    sku: '',
    name: '',
    brand: '',
    size: '',
    color: '',
    categoryId: '',
    costPrice: '',
    sellingPrice: '',
    reorderLevel: 5
  });

  // Settle Due Modal
  const [payModal, setPayModal] = useState(null);
  const [payAmt, setPayAmt] = useState('');
  const [payMethod, setPayMethod] = useState('Cash');
  const [payNotes, setPayNotes] = useState('');

  // Printable GRN Receipt & Printable Payment Voucher Modals
  const [receiptGrn, setReceiptGrn] = useState(null);
  const [receiptVoucher, setReceiptVoucher] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const fetchData = () =>
    Promise.all([
      api.get('/suppliers'),
      api.get('/inventory/products'),
      api.get('/inventory/categories'),
      api.get('/suppliers/grn'),
      api.get('/suppliers/payments')
    ]);

  const applyData = ([supRes, prodRes, catRes, poRes, payRes]) => {
    setSuppliers(supRes.data.suppliers || []);
    setProducts(prodRes.data.products || []);
    setCategories(catRes.data.categories || []);
    setPurchaseOrders(poRes.data.purchaseOrders || []);
    setPayments(payRes.data.payments || []);
  };

  const loadData = async () => {
    applyData(await fetchData());
  };

  useEffect(() => {
    let active = true;
    fetchData().then((data) => {
      if (active) applyData(data);
    });
    return () => {
      active = false;
    };
  }, []);

  // Low-Stock Products Detection & 1-Click Auto-Fill into GRN
  const lowStockProducts = products.filter(
    (p) => Number(p.currentStock || 0) <= Number(p.reorderLevel || 5)
  );

  const handleAutoFillLowStock = () => {
    if (lowStockProducts.length === 0) {
      showToast('All products are currently above their reorder level!');
      return;
    }

    const mappedRows = lowStockProducts.map((p) => {
      const targetLevel = Math.max(Number(p.reorderLevel || 5) * 2, 10);
      const suggestedQty = Math.max(targetLevel - Number(p.currentStock || 0), 5);
      return {
        productId: p.id,
        quantity: suggestedQty,
        unitCost: Number(p.costPrice || 0)
      };
    });

    setActiveTab('grn');
    setGrnItems(mappedRows);
    if (!notes) setNotes('Low-Stock Automated Replenishment');
    showToast(`Auto-filled ${mappedRows.length} low-stock item(s) into GRN!`);
  };

  const handleAddSupplier = async (e) => {
    e.preventDefault();
    await api.post('/suppliers', supForm);
    setSupForm({ name: '', phone: '', email: '', address: '' });
    showToast('New supplier added to directory!');
    await loadData();
  };

  const handleQuickCreateProduct = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/inventory/products', {
        ...quickProd,
        costPrice: Number(quickProd.costPrice),
        sellingPrice: Number(quickProd.sellingPrice),
        reorderLevel: Number(quickProd.reorderLevel)
      });
      const created = res.data.product;
      await loadData();
      setGrnItems((prev) => [
        ...prev,
        { productId: created.id, quantity: 1, unitCost: Number(created.costPrice) }
      ]);
      setQuickProd({
        sku: '',
        name: '',
        brand: '',
        size: '',
        color: '',
        categoryId: '',
        costPrice: '',
        sellingPrice: '',
        reorderLevel: 5
      });
      setShowQuickProd(false);
      showToast(`Product "${created.name}" created & added to GRN!`);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create product');
    }
  };

  const addGrnRow = () => {
    setGrnItems([...grnItems, { productId: '', quantity: 1, unitCost: 0 }]);
  };

  const updateGrnRow = (index, field, value) => {
    const updated = [...grnItems];
    updated[index][field] = value;
    if (field === 'productId') {
      const prod = products.find((p) => p.id === value);
      if (prod) updated[index].unitCost = Number(prod.costPrice);
    }
    setGrnItems(updated);
  };

  const removeGrnRow = (index) => {
    setGrnItems(grnItems.filter((_, idx) => idx !== index));
  };

  const grnTotal = grnItems.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.unitCost || 0),
    0
  );

  const effectivePaidNow = paidAmount === '' ? grnTotal : Number(paidAmount);
  const balanceDuePreview = Math.max(grnTotal - effectivePaidNow, 0);

  const handleCreateGrn = async (e) => {
    e.preventDefault();
    if (!selectedSupplierId || grnItems.length === 0) return;
    try {
      const res = await api.post('/suppliers/grn', {
        supplierId: selectedSupplierId,
        items: grnItems,
        paidAmount: effectivePaidNow,
        paymentMethod,
        notes
      });
      setSelectedSupplierId('');
      setGrnItems([]);
      setPaidAmount('');
      setNotes('');
      showToast('GRN recorded & inventory stock increased!');
      await loadData();
      setReceiptGrn(res.data.purchaseOrder);
    } catch (err) {
      alert(err.response?.data?.message || 'GRN creation failed');
    }
  };

  const openPayModal = (supplier, purchaseOrder = null) => {
    const due = purchaseOrder
      ? Math.max(Number(purchaseOrder.totalAmount) - Number(purchaseOrder.paidAmount), 0)
      : Number(supplier.payableBalance);
    setPayModal({ supplier, purchaseOrder, maxDue: due });
    setPayAmt(String(due));
    setPayMethod('Cash');
    setPayNotes('');
  };

  const handleSettlePayment = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post(`/suppliers/${payModal.supplier.id}/pay`, {
        purchaseOrderId: payModal.purchaseOrder?.id || null,
        amount: Number(payAmt),
        paymentMethod: payMethod,
        notes: payNotes
      });
      const paidSupplier = payModal.supplier;
      const paidPo = payModal.purchaseOrder;
      setPayModal(null);
      setPayAmt('');
      showToast('Supplier balance payment recorded & updated!');
      await loadData();

      if (res.data.payment) {
        setReceiptVoucher({
          ...res.data.payment,
          supplier: res.data.supplier || paidSupplier,
          purchaseOrder: paidPo
        });
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Payment failed');
    }
  };

  // Live Supplier Financial Summary Totals
  const totalStockPurchased = purchaseOrders.reduce((s, po) => s + Number(po.totalAmount), 0);
  const totalPaidToSuppliers = purchaseOrders.reduce((s, po) => s + Number(po.paidAmount), 0);
  const totalRemainingDue = Math.max(totalStockPurchased - totalPaidToSuppliers, 0);

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 text-xs font-semibold print:hidden">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Supplier Purchase & Payable Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 print:hidden">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-slate-400">
            Total Stock Purchased (GRNs)
          </p>
          <p className="text-xl font-extrabold text-slate-900 mt-1">
            LKR {totalStockPurchased.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">{purchaseOrders.length} GRN bills</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-emerald-600">
            Total Cash Paid to Suppliers
          </p>
          <p className="text-xl font-extrabold text-emerald-700 mt-1">
            LKR {totalPaidToSuppliers.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">{payments.length} payment vouchers</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-rose-600">
            Unpaid Supplier Balance (Due)
          </p>
          <p className="text-xl font-extrabold text-rose-600 mt-1">
            LKR {totalRemainingDue.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Pending settlements</p>
        </div>
      </div>

      {/* Top Navigation Tabs */}
      <div className="bg-white p-1.5 rounded-2xl border border-slate-200/80 shadow-xs inline-flex flex-wrap gap-1 print:hidden">
        <button
          onClick={() => setActiveTab('grn')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            activeTab === 'grn' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <PackagePlus className="w-4 h-4" />
          Purchase Orders / GRN
        </button>

        <button
          onClick={() => setActiveTab('directory')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            activeTab === 'directory' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Truck className="w-4 h-4" />
          Suppliers &amp; Balances ({suppliers.length})
        </button>

        <button
          onClick={() => setActiveTab('payments')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            activeTab === 'payments' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Receipt className="w-4 h-4" />
          Supplier Payment Vouchers ({payments.length})
        </button>
      </div>

      {/* TAB 1: GRN / PURCHASE ORDERS */}
      {activeTab === 'grn' && (
        <div className="space-y-6 print:hidden">
          <form
            onSubmit={handleCreateGrn}
            className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  New Goods Received Note (GRN)
                </h3>
                <p className="text-[11px] text-slate-400">
                  Receive stock from a supplier, register new items on the fly, and print a payment voucher
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAutoFillLowStock}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Auto-Fill Low Stock ({lowStockProducts.length})
                </button>
                <button
                  type="button"
                  onClick={() => setShowQuickProd(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> New Product
                </button>
                <button
                  type="button"
                  onClick={addGrnRow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Item Row
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Supplier
                </label>
                <select
                  required
                  value={selectedSupplierId}
                  onChange={(e) => setSelectedSupplierId(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                >
                  <option value="">Choose Supplier...</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Amount Paid Now (LKR)
                </label>
                <input
                  type="number"
                  min="0"
                  max={grnTotal || undefined}
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  placeholder={`Full: ${grnTotal}`}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                >
                  <option>Cash</option>
                  <option>Bank Transfer</option>
                  <option>Cheque</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Supplier Ref / Notes
                </label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., Supplier Inv #402"
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                />
              </div>
            </div>

            {grnItems.length > 0 && (
              <div className="space-y-2">
                {grnItems.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-3 rounded-xl border border-slate-100"
                  >
                    <div className="col-span-5">
                      <select
                        required
                        value={row.productId}
                        onChange={(e) => updateGrnRow(idx, 'productId', e.target.value)}
                        className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                      >
                        <option value="">Select Product...</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.sku} — {p.name} {p.size ? `(${p.size})` : ''} [Stock: {p.currentStock}]
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-2">
                      <input
                        type="number"
                        min="1"
                        required
                        value={row.quantity}
                        onChange={(e) => updateGrnRow(idx, 'quantity', e.target.value)}
                        placeholder="Qty"
                        className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                      />
                    </div>
                    <div className="col-span-3">
                      <input
                        type="number"
                        min="0"
                        required
                        value={row.unitCost}
                        onChange={(e) => updateGrnRow(idx, 'unitCost', e.target.value)}
                        placeholder="Unit Cost"
                        className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                      />
                    </div>
                    <div className="col-span-2 flex items-center justify-end gap-2">
                      <span className="text-xs font-bold text-slate-700">
                        {(Number(row.quantity) * Number(row.unitCost)).toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeGrnRow(idx)}
                        className="text-slate-400 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-100">
              <div className="flex items-center gap-6 text-xs">
                <div>
                  <span className="text-slate-400">GRN Total: </span>
                  <span className="text-sm font-extrabold text-slate-900">
                    LKR {grnTotal.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Paid Now: </span>
                  <span className="text-sm font-extrabold text-emerald-600">
                    LKR {effectivePaidNow.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Balance Due: </span>
                  <span
                    className={`text-sm font-extrabold ${
                      balanceDuePreview > 0 ? 'text-rose-600' : 'text-slate-400'
                    }`}
                  >
                    LKR {balanceDuePreview.toLocaleString()}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={grnItems.length === 0}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50"
              >
                Confirm GRN &amp; Print Supplier Bill
              </button>
            </div>
          </form>

          {/* GRN History Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Purchase Orders &amp; GRN Ledger</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500 border-b border-slate-100">
                    <th className="py-3 px-6">GRN #</th>
                    <th className="py-3 px-4">Supplier</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Total Bill</th>
                    <th className="py-3 px-4 text-right">Paid</th>
                    <th className="py-3 px-4 text-right">Balance Due</th>
                    <th className="py-3 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {purchaseOrders.map((po) => {
                    const due = Math.max(Number(po.totalAmount) - Number(po.paidAmount), 0);
                    const status =
                      due === 0 ? 'PAID' : Number(po.paidAmount) > 0 ? 'PARTIAL' : 'UNPAID';

                    return (
                      <tr key={po.id} className="hover:bg-slate-50/60">
                        <td className="py-3.5 px-6">
                          <p className="font-mono text-xs font-bold text-blue-600">
                            {po.grnNumber}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {new Date(po.createdAt).toLocaleDateString()}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-800">
                          {po.supplier?.name}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              status === 'PAID'
                                ? 'bg-emerald-50 text-emerald-700'
                                : status === 'PARTIAL'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold">
                          LKR {Number(po.totalAmount).toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-right text-xs font-semibold text-emerald-600">
                          LKR {Number(po.paidAmount).toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-right text-xs font-bold text-rose-600">
                          {due > 0 ? `LKR ${due.toLocaleString()}` : '—'}
                        </td>
                        <td className="py-3.5 px-6 text-right space-x-1.5">
                          {due > 0 && (
                            <button
                              onClick={() => openPayModal(po.supplier, po)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold cursor-pointer"
                            >
                              <DollarSign className="w-3.5 h-3.5" /> Pay Due
                            </button>
                          )}
                          <button
                            onClick={() => setReceiptGrn(po)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-600 text-xs font-semibold cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" /> GRN Bill
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SUPPLIERS DIRECTORY */}
      {activeTab === 'directory' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 print:hidden">
          <form
            onSubmit={handleAddSupplier}
            className="lg:col-span-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4 h-fit"
          >
            <h3 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-3">
              Register New Supplier
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Company / Supplier Name
              </label>
              <input
                required
                value={supForm.name}
                onChange={(e) => setSupForm({ ...supForm, name: e.target.value })}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input
                value={supForm.phone}
                onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={supForm.email}
                onChange={(e) => setSupForm({ ...supForm, email: e.target.value })}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
              <input
                value={supForm.address}
                onChange={(e) => setSupForm({ ...supForm, address: e.target.value })}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2.5 rounded-xl cursor-pointer"
            >
              Save Supplier
            </button>
          </form>

          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500 border-b border-slate-100">
                  <th className="py-3 px-6">Supplier</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4 text-right">Total Payable Due</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {suppliers.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3.5 px-6">
                      <p className="font-bold text-slate-900">{s.name}</p>
                      <p className="text-[11px] text-slate-400">{s.address}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      <p>{s.phone}</p>
                      <p className="text-slate-400">{s.email}</p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-rose-600">
                      LKR {Number(s.payableBalance).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      {Number(s.payableBalance) > 0 && (
                        <button
                          onClick={() => openPayModal(s, null)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold cursor-pointer"
                        >
                          <DollarSign className="w-3.5 h-3.5" /> Settle Due
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: SUPPLIER PAYMENT VOUCHERS LEDGER WITH PRINTABLE RECEIPT */}
      {activeTab === 'payments' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden print:hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="font-bold text-slate-900 text-sm">
              Supplier Payment Vouchers &amp; Settlements
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500 border-b border-slate-100">
                  <th className="py-3 px-6">Voucher #</th>
                  <th className="py-3 px-4">Supplier</th>
                  <th className="py-3 px-4">GRN Ref</th>
                  <th className="py-3 px-4">Method &amp; Date</th>
                  <th className="py-3 px-4 text-right">Amount Paid</th>
                  <th className="py-3 px-6 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3.5 px-6 font-mono text-xs font-bold text-emerald-700">
                      {p.voucherNo}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800">{p.supplier?.name}</td>
                    <td className="py-3.5 px-4 font-mono text-xs text-blue-600">
                      {p.purchaseOrder?.grnNumber || 'General Balance'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500">
                      {p.paymentMethod} • {new Date(p.paidAt).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-emerald-700">
                      LKR {Number(p.amount).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <button
                        onClick={() => setReceiptVoucher(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" /> Print Bill
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* QUICK-CREATE NEW PRODUCT MODAL */}
      {showQuickProd && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 print:hidden">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 mb-1">
              Quick-Register New Product
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Creates the product in Inventory and adds it immediately to your current GRN
            </p>
            <form onSubmit={handleQuickCreateProduct} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">SKU Code</label>
                  <input
                    required
                    value={quickProd.sku}
                    onChange={(e) => setQuickProd({ ...quickProd, sku: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                    placeholder="PRD-NEW-01"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    required
                    value={quickProd.categoryId}
                    onChange={(e) => setQuickProd({ ...quickProd, categoryId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white"
                  >
                    <option value="">Select Category...</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name</label>
                <input
                  required
                  value={quickProd.name}
                  onChange={(e) => setQuickProd({ ...quickProd, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Brand</label>
                  <input
                    value={quickProd.brand}
                    onChange={(e) => setQuickProd({ ...quickProd, brand: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Size</label>
                  <input
                    value={quickProd.size}
                    onChange={(e) => setQuickProd({ ...quickProd, size: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Color</label>
                  <input
                    value={quickProd.color}
                    onChange={(e) => setQuickProd({ ...quickProd, color: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Buying Cost (LKR)
                  </label>
                  <input
                    type="number"
                    required
                    value={quickProd.costPrice}
                    onChange={(e) => setQuickProd({ ...quickProd, costPrice: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Retail Selling Price (LKR)
                  </label>
                  <input
                    type="number"
                    required
                    value={quickProd.sellingPrice}
                    onChange={(e) => setQuickProd({ ...quickProd, sellingPrice: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowQuickProd(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-xl cursor-pointer"
                >
                  Create &amp; Add to GRN
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SETTLE REMAINING DUE MODAL */}
      {payModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 print:hidden">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Settle Supplier Due: {payModal.supplier.name}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {payModal.purchaseOrder
                  ? `Against GRN: ${payModal.purchaseOrder.grnNumber}`
                  : 'Against General Supplier Payable Balance'}
              </p>
              <p className="text-xs font-bold text-rose-600 mt-1">
                Remaining Balance Due: LKR {payModal.maxDue.toLocaleString()}
              </p>
            </div>

            <form onSubmit={handleSettlePayment} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Amount (LKR)
                </label>
                <input
                  type="number"
                  min="1"
                  max={payModal.maxDue}
                  required
                  value={payAmt}
                  onChange={(e) => setPayAmt(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Method
                </label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm"
                >
                  <option>Cash</option>
                  <option>Bank Transfer</option>
                  <option>Cheque</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                <input
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="Optional reference..."
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayModal(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-emerald-600 text-white rounded-xl cursor-pointer"
                >
                  Confirm Payment &amp; Print Voucher
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PRINTABLE SUPPLIER GRN BILL */}
      {receiptGrn && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-xl w-full p-8 shadow-2xl space-y-6">
            <div className="flex items-start justify-between border-b border-slate-200 pb-5">
              <BlacweraLogo size={38} lightText={false} />
              <div className="text-right">
                <h3 className="text-base font-extrabold text-slate-900 uppercase">
                  GOODS RECEIVED &amp; SUPPLIER BILL
                </h3>
                <p className="text-xs font-mono font-bold text-blue-600 mt-0.5">
                  {receiptGrn.grnNumber}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {new Date(receiptGrn.createdAt).toLocaleString()}
                </p>
              </div>
            </div>

            <div className="flex justify-between text-xs bg-slate-50 p-4 rounded-xl">
              <div>
                <p className="text-slate-400">Supplier:</p>
                <p className="font-bold text-slate-900 text-sm mt-0.5">
                  {receiptGrn.supplier?.name}
                </p>
                {receiptGrn.supplier?.phone && (
                  <p className="text-slate-500">{receiptGrn.supplier.phone}</p>
                )}
              </div>
              <div className="text-right">
                <p className="text-slate-400">Payment Status:</p>
                {Number(receiptGrn.totalAmount) - Number(receiptGrn.paidAmount) <= 0 ? (
                  <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                    FULLY PAID
                  </span>
                ) : (
                  <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[11px]">
                    PARTIAL / DUE PENDING
                  </span>
                )}
              </div>
            </div>

            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2">Received Item</th>
                  <th className="py-2 text-center">Qty</th>
                  <th className="py-2 text-right">Unit Cost</th>
                  <th className="py-2 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(receiptGrn.items || []).map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 font-medium text-slate-800">
                      {item.product?.name} ({item.product?.sku})
                    </td>
                    <td className="py-2.5 text-center">{item.quantity}</td>
                    <td className="py-2.5 text-right">{Number(item.unitCost).toLocaleString()}</td>
                    <td className="py-2.5 text-right font-semibold">
                      {Number(item.subtotal).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-slate-200 pt-4 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Total GRN Value:</span>
                <span className="font-bold text-slate-900">
                  LKR {Number(receiptGrn.totalAmount).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Total Amount Paid:</span>
                <span className="font-bold">
                  LKR {Number(receiptGrn.paidAmount).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-sm font-extrabold pt-2 border-t border-slate-100">
                <span className="text-slate-700">Remaining Balance Due:</span>
                <span
                  className={
                    Number(receiptGrn.totalAmount) - Number(receiptGrn.paidAmount) > 0
                      ? 'text-rose-600'
                      : 'text-emerald-600'
                  }
                >
                  LKR{' '}
                  {Math.max(
                    Number(receiptGrn.totalAmount) - Number(receiptGrn.paidAmount),
                    0
                  ).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2 print:hidden">
              <button
                onClick={() => setReceiptGrn(null)}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Close
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print / Save Supplier Bill
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PRINTABLE SUPPLIER PAYMENT VOUCHER RECEIPT */}
      {receiptVoucher && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-8 shadow-2xl space-y-6">
            <div className="flex items-start justify-between border-b border-slate-200 pb-5">
              <BlacweraLogo size={38} lightText={false} />
              <div className="text-right">
                <h3 className="text-base font-extrabold text-emerald-700 uppercase">
                  SUPPLIER PAYMENT VOUCHER
                </h3>
                <p className="text-xs font-mono font-bold text-slate-800 mt-0.5">
                  {receiptVoucher.voucherNo}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {new Date(receiptVoucher.paidAt).toLocaleString()}
                </p>
              </div>
            </div>

            <div className="bg-slate-50 p-4 rounded-xl space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Paid To Supplier:</span>
                <span className="font-bold text-slate-900">{receiptVoucher.supplier?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Reference GRN:</span>
                <span className="font-mono font-semibold text-blue-600">
                  {receiptVoucher.purchaseOrder?.grnNumber || 'General Payable Settlement'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Method:</span>
                <span className="font-semibold text-slate-800">{receiptVoucher.paymentMethod}</span>
              </div>
              {receiptVoucher.notes && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Notes:</span>
                  <span className="text-slate-700">{receiptVoucher.notes}</span>
                </div>
              )}
            </div>

            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
              <span className="text-sm font-bold text-emerald-900">Amount Paid</span>
              <span className="text-xl font-extrabold text-emerald-700">
                LKR {Number(receiptVoucher.amount).toLocaleString()}
              </span>
            </div>

            <div className="flex justify-end gap-3 pt-2 print:hidden">
              <button
                onClick={() => setReceiptVoucher(null)}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Close
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print / Save Payment Voucher
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
