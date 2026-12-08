import { useState, useEffect } from 'react';
import api from '../api/axios';
import BlacweraLogo from '../components/BlacweraLogo';
import {
  RotateCcw,
  CheckCircle2,
  PackageCheck,
  PackageX,
  Printer,
  X,
  Search
} from 'lucide-react';

export default function Returns() {
  const [invoices, setInvoices] = useState([]);
  const [returns, setReturns] = useState([]);
  const [toast, setToast] = useState('');

  // Invoice Search & Selection States
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [showInvoiceDropdown, setShowInvoiceDropdown] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');

  // Return Form States
  const [selectedProductId, setSelectedProductId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [condition, setCondition] = useState('GOOD'); // GOOD | DAMAGED
  const [refundMethod, setRefundMethod] = useState('Cash');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Printable Credit Note Modal
  const [creditNote, setCreditNote] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadData = async () => {
    try {
      const [invRes, retRes] = await Promise.all([
        api.get('/sales/invoices'),
        api.get('/sales/returns')
      ]);
      setInvoices(invRes.data.invoices || []);
      setReturns(retRes.data.returns || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    let active = true;

    const fetchInitialData = async () => {
      try {
        const [invRes, retRes] = await Promise.all([
          api.get('/sales/invoices'),
          api.get('/sales/returns')
        ]);

        if (active) {
          setInvoices(invRes.data.invoices || []);
          setReturns(retRes.data.returns || []);
        }
      } catch (err) {
        console.error(err);
      }
    };

    fetchInitialData();
    return () => {
      active = false;
    };
  }, []);

  const selectedInvoice = invoices.find((inv) => inv.id === selectedInvoiceId);

  // Filter invoices by Invoice Number, Customer Name, or Customer Phone
  const matchingInvoices = invoices.filter((inv) => {
    const q = invoiceSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      inv.invoiceNumber.toLowerCase().includes(q) ||
      (inv.customerName || '').toLowerCase().includes(q) ||
      (inv.customer?.phone || '').toLowerCase().includes(q)
    );
  });

  // Auto-select if user pastes or types an exact Invoice Number (e.g., INV-123456)
  const handleInvoiceSearchChange = (val) => {
    setInvoiceSearch(val);
    setShowInvoiceDropdown(true);

    const trimmed = val.trim().toLowerCase();
    if (!trimmed) {
      setSelectedInvoiceId('');
      setSelectedProductId('');
      return;
    }

    const exactMatch = invoices.find(
      (inv) => inv.invoiceNumber.toLowerCase() === trimmed
    );
    if (exactMatch) {
      selectInvoice(exactMatch);
    } else if (selectedInvoice && selectedInvoice.invoiceNumber.toLowerCase() !== trimmed) {
      setSelectedInvoiceId('');
      setSelectedProductId('');
    }
  };

  const selectInvoice = (inv) => {
    setSelectedInvoiceId(inv.id);
    setInvoiceSearch(`${inv.invoiceNumber} — ${inv.customerName}`);
    setShowInvoiceDropdown(false);
    setSelectedProductId('');
    setQuantity(1);

    if (inv?.customer && Number(inv.customer.creditBalance) > 0) {
      setRefundMethod('Credit Adjustment');
    } else {
      setRefundMethod('Cash');
    }
  };

  const clearSelectedInvoice = () => {
    setSelectedInvoiceId('');
    setInvoiceSearch('');
    setSelectedProductId('');
    setQuantity(1);
    setShowInvoiceDropdown(false);
  };

  // Calculate remaining returnable quantities per product on the selected invoice
  const invoiceItemsWithRemaining = (selectedInvoice?.items || []).map((item) => {
    const alreadyReturned = (selectedInvoice?.returns || [])
      .filter((r) => r.productId === item.productId)
      .reduce((sum, r) => sum + r.quantity, 0);
    const remainingQty = Math.max(item.quantity - alreadyReturned, 0);
    return {
      ...item,
      alreadyReturned,
      remainingQty
    };
  });

  const selectedItem = invoiceItemsWithRemaining.find((i) => i.productId === selectedProductId);
  const maxQty = selectedItem ? selectedItem.remainingQty : 1;
  const estimatedRefund = selectedItem ? Number(selectedItem.unitPrice) * Number(quantity || 0) : 0;

  const handleProductChange = (prodId) => {
    setSelectedProductId(prodId);
    setQuantity(1);
  };

  const handleSubmitReturn = async (e) => {
    e.preventDefault();
    if (!selectedInvoiceId || !selectedProductId || maxQty <= 0) return;
    setSubmitting(true);

    try {
      const res = await api.post('/sales/returns', {
        invoiceId: selectedInvoiceId,
        productId: selectedProductId,
        quantity: Number(quantity),
        condition,
        refundMethod,
        reason
      });

      const createdReturn = res.data.salesReturn;
      showToast(
        condition === 'GOOD'
          ? 'Return processed & stock restored to inventory!'
          : 'Damaged return recorded (excluded from sellable stock).'
      );

      setSelectedProductId('');
      setQuantity(1);
      setReason('');
      await loadData();

      if (createdReturn) {
        setCreditNote({
          ...createdReturn,
          invoiceNumber: selectedInvoice?.invoiceNumber,
          customerName: selectedInvoice?.customerName || 'Walk-in Customer'
        });
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Return processing failed');
    } finally {
      setSubmitting(false);
    }
  };

  const totalRefunded = returns.reduce((sum, r) => sum + Number(r.refundAmount), 0);
  const damagedCount = returns
    .filter((r) => r.condition === 'DAMAGED')
    .reduce((sum, r) => sum + r.quantity, 0);

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 text-xs font-semibold print:hidden">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Top KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 print:hidden">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-slate-400">Total Return Vouchers</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{returns.length}</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-rose-500">Total Value Refunded</p>
          <p className="text-2xl font-extrabold text-rose-600 mt-1">
            LKR {totalRefunded.toLocaleString()}
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-amber-600">Damaged Write-Off Units</p>
          <p className="text-2xl font-extrabold text-amber-700 mt-1">{damagedCount} units</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 print:hidden">
        {/* LEFT: SMART RETURN FORM */}
        <form
          onSubmit={handleSubmitReturn}
          className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4 h-fit"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <RotateCcw className="w-5 h-5 text-blue-600" />
            <h3 className="font-bold text-slate-900 text-sm">Process Customer Return</h3>
          </div>

          {/* Step 1: Searchable / Copy-Paste Invoice Selector */}
          <div className="relative">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              1. Search or Paste Invoice #
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={invoiceSearch}
                onFocus={() => setShowInvoiceDropdown(true)}
                onChange={(e) => handleInvoiceSearchChange(e.target.value)}
                placeholder="Paste INV-123456 or search customer name..."
                className={`w-full pl-9 pr-8 py-2 border rounded-xl text-xs font-semibold outline-none transition ${
                  selectedInvoice
                    ? 'bg-emerald-50/60 border-emerald-500 text-emerald-950'
                    : 'bg-slate-50 border-slate-200 focus:bg-white focus:border-blue-600'
                }`}
              />
              {invoiceSearch && (
                <button
                  type="button"
                  onClick={clearSelectedInvoice}
                  title="Clear invoice selection"
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Selected Invoice Confirmation Pill */}
            {selectedInvoice && (
              <div className="mt-1.5 flex items-center justify-between text-[11px] bg-blue-50 text-blue-800 px-3 py-1.5 rounded-lg font-medium">
                <span>
                  Selected: <strong>{selectedInvoice.invoiceNumber}</strong> ({selectedInvoice.customerName})
                </span>
                <span>LKR {Number(selectedInvoice.totalAmount).toLocaleString()}</span>
              </div>
            )}

            {/* Instant Search Results Dropdown */}
            {showInvoiceDropdown && !selectedInvoice && (
              <div className="absolute z-20 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg max-h-56 overflow-y-auto divide-y divide-slate-100">
                {matchingInvoices.length === 0 ? (
                  <div className="p-3 text-xs text-slate-400 text-center">
                    No matching invoices found for "{invoiceSearch}"
                  </div>
                ) : (
                  matchingInvoices.slice(0, 15).map((inv) => (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => selectInvoice(inv)}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-blue-50/70 transition flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div>
                        <p className="text-xs font-mono font-bold text-blue-600">
                          {inv.invoiceNumber}
                        </p>
                        <p className="text-[11px] font-semibold text-slate-800">
                          {inv.customerName}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {new Date(inv.createdAt).toLocaleDateString()} • {inv.items?.length || 0} item(s)
                        </p>
                      </div>
                      <span className="text-xs font-bold text-slate-700 shrink-0">
                        LKR {Number(inv.totalAmount).toLocaleString()}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Step 2: Select Product with Remaining Returnable Protection */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              2. Select Product to Return
            </label>
            <select
              required
              disabled={!selectedInvoice}
              value={selectedProductId}
              onChange={(e) => handleProductChange(e.target.value)}
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold disabled:opacity-50"
            >
              <option value="">-- Choose Product --</option>
              {invoiceItemsWithRemaining.map((item) => (
                <option
                  key={item.id}
                  value={item.productId}
                  disabled={item.remainingQty <= 0}
                >
                  {item.product?.name} — Bought: {item.quantity} | Returnable: {item.remainingQty}
                  {item.remainingQty <= 0 ? ' (Fully Returned)' : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Step 3: Quantity & Condition (Good vs Damaged) */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Return Qty (Max: {selectedItem ? maxQty : 0})
              </label>
              <input
                type="number"
                min="1"
                max={maxQty}
                required
                disabled={!selectedItem || maxQty <= 0}
                value={quantity}
                onChange={(e) =>
                  setQuantity(Math.min(Math.max(1, Number(e.target.value) || 1), maxQty))
                }
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Refund Settlement
              </label>
              <select
                value={refundMethod}
                onChange={(e) => setRefundMethod(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
              >
                <option value="Cash">Cash Refund</option>
                {selectedInvoice?.customerId && (
                  <option value="Credit Adjustment">Deduct from Customer Credit</option>
                )}
              </select>
            </div>
          </div>

          {/* Item Condition Toggle: GOOD (Restock) vs DAMAGED (Write-Off) */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              3. Item Inspection Condition
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCondition('GOOD')}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  condition === 'GOOD'
                    ? 'border-emerald-600 bg-emerald-50/70 text-emerald-900'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <PackageCheck className="w-4 h-4 text-emerald-600" />
                  <span>Good / Resellable</span>
                </div>
                <p className="text-[10px] mt-1 opacity-80">Adds back to active sellable stock</p>
              </button>

              <button
                type="button"
                onClick={() => setCondition('DAMAGED')}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  condition === 'DAMAGED'
                    ? 'border-amber-600 bg-amber-50/70 text-amber-900'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <PackageX className="w-4 h-4 text-amber-600" />
                  <span>Damaged / Defective</span>
                </div>
                <p className="text-[10px] mt-1 opacity-80">Write-off; does NOT add to stock</p>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Return Reason / Notes
            </label>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Size exchange, stitching defect..."
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
            />
          </div>

          {selectedItem && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between">
              <span className="text-xs font-bold text-rose-900">Refund / Credit Value:</span>
              <span className="text-base font-extrabold text-rose-700">
                LKR {estimatedRefund.toLocaleString()}
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={!selectedItem || maxQty <= 0 || submitting}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-3 rounded-xl shadow-sm disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Processing Return...' : 'Confirm Return & Print Credit Note'}
          </button>
        </form>

        {/* RIGHT: RETURNS AUDIT LOG */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden h-fit">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-sm">
              Sales Returns &amp; Credit Notes ({returns.length})
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                  <th className="py-3 px-5">Return #</th>
                  <th className="py-3 px-4">Item &amp; Condition</th>
                  <th className="py-3 px-4 text-center">Qty</th>
                  <th className="py-3 px-4 text-right">Refund</th>
                  <th className="py-3 px-5 text-right">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {returns.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="py-8 text-center text-slate-400">
                      No sales returns recorded yet.
                    </td>
                  </tr>
                ) : (
                  returns.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 px-5">
                        <p className="font-mono font-bold text-blue-600">{r.returnNumber}</p>
                        <p className="text-[10px] text-slate-400">
                          Ref: {r.invoice?.invoiceNumber}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900">{r.productName}</p>
                        <span
                          className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            r.condition === 'DAMAGED'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {r.condition === 'DAMAGED' ? 'DAMAGED (Write-off)' : 'GOOD (Restocked)'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center font-bold">{r.quantity}</td>
                      <td className="py-3.5 px-4 text-right">
                        <p className="font-bold text-rose-600">
                          LKR {Number(r.refundAmount).toLocaleString()}
                        </p>
                        <p className="text-[10px] text-slate-400">{r.refundMethod}</p>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          onClick={() =>
                            setCreditNote({
                              ...r,
                              invoiceNumber: r.invoice?.invoiceNumber,
                              customerName: r.invoice?.customerName || 'Walk-in Customer'
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                        >
                          <Printer className="w-3 h-3" /> Print
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* PRINTABLE SALES RETURN CREDIT NOTE MODAL */}
      {creditNote && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-8 shadow-2xl space-y-5">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <BlacweraLogo size={36} lightText={false} />
              <div className="text-right">
                <h3 className="text-sm font-extrabold text-rose-700 uppercase">
                  SALES RETURN CREDIT NOTE
                </h3>
                <p className="text-xs font-mono font-bold text-slate-800 mt-0.5">
                  {creditNote.returnNumber}
                </p>
                <p className="text-[11px] text-slate-400">
                  {new Date(creditNote.createdAt).toLocaleString()}
                </p>
              </div>
            </div>

            <div className="bg-slate-50 p-4 rounded-xl space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Customer:</span>
                <span className="font-bold text-slate-900">{creditNote.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Original Invoice:</span>
                <span className="font-mono font-bold text-blue-600">
                  {creditNote.invoiceNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Returned Item:</span>
                <span className="font-semibold text-slate-900">
                  {creditNote.productName} × {creditNote.quantity}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Stock Condition:</span>
                <span className="font-bold">
                  {creditNote.condition === 'DAMAGED'
                    ? 'Damaged (Written Off)'
                    : 'Good (Restocked)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Settlement Mode:</span>
                <span className="font-semibold">{creditNote.refundMethod}</span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between">
              <span className="text-sm font-bold text-rose-900">Total Credit / Refund</span>
              <span className="text-xl font-extrabold text-rose-700">
                LKR {Number(creditNote.refundAmount).toLocaleString()}
              </span>
            </div>

            <div className="flex justify-end gap-3 print:hidden">
              <button
                onClick={() => setCreditNote(null)}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Close
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print Credit Note
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

