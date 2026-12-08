import { useState, useEffect } from 'react';
import api from '../api/axios';
import BlacweraLogo from '../components/BlacweraLogo';
import {
  Search,
  Copy,
  Check,
  Printer,
  Eye,
  X,
  CheckCircle2,
  RotateCcw
} from 'lucide-react';

export default function Invoices() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL | PAID | DUE | RETURNED
  const [copiedId, setCopiedId] = useState(null);
  const [toast, setToast] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const loadInvoices = async () => {
    try {
      const res = await api.get('/sales/invoices');
      setInvoices(res.data.invoices || []);
    } catch (err) {
      console.error('Failed to load invoices:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    Promise.resolve().then(loadInvoices);
  }, []);

  const handleCopyInvoice = (inv) => {
    navigator.clipboard.writeText(inv.invoiceNumber);
    setCopiedId(inv.id);
    showToast(`Copied ${inv.invoiceNumber} to clipboard!`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Compute Payment & Return Status for each invoice
  const enrichedInvoices = invoices.map((inv) => {
    const total = Number(inv.totalAmount || 0);
    const paid = Number(inv.paidAmount ?? total);
    const due = Math.max(total - paid, 0);
    const refunded = (inv.returns || []).reduce((sum, r) => sum + Number(r.refundAmount || 0), 0);

    let payStatus = 'PAID';
    if (due > 0 && paid > 0) payStatus = 'PARTIAL';
    else if (due > 0 && paid === 0) payStatus = 'CREDIT';

    return {
      ...inv,
      total,
      paid,
      due,
      refunded,
      payStatus
    };
  });

  const filteredInvoices = enrichedInvoices.filter((inv) => {
    if (statusFilter === 'PAID' && inv.payStatus !== 'PAID') return false;
    if (statusFilter === 'DUE' && inv.due <= 0) return false;
    if (statusFilter === 'RETURNED' && inv.refunded <= 0) return false;

    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;

    return (
      inv.invoiceNumber.toLowerCase().includes(q) ||
      (inv.customerName || '').toLowerCase().includes(q) ||
      (inv.paymentMethod || '').toLowerCase().includes(q)
    );
  });

  const totalSalesSum = enrichedInvoices.reduce((s, i) => s + i.total, 0);
  const totalDueSum = enrichedInvoices.reduce((s, i) => s + i.due, 0);
  const dueInvoicesCount = enrichedInvoices.filter((i) => i.due > 0).length;

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 text-xs font-semibold print:hidden">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Top Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 print:hidden">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-slate-400">Total Sales Invoices</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{invoices.length}</p>
          <p className="text-[11px] text-slate-500 mt-1">
            Gross Value: <strong>LKR {totalSalesSum.toLocaleString()}</strong>
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-emerald-600">Collected Cash / Card</p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1">
            LKR {(totalSalesSum - totalDueSum).toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Paid at POS checkout</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-rose-500">Unpaid Credit Invoices</p>
          <p className="text-2xl font-extrabold text-rose-600 mt-1">
            LKR {totalDueSum.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">{dueInvoicesCount} invoice(s) with balance due</p>
        </div>
      </div>

      {/* Search & Status Filter Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Invoice #, Customer Name, or Method..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'ALL', label: `All (${invoices.length})` },
            { id: 'PAID', label: 'Paid in Full' },
            { id: 'DUE', label: `Credit / Partial (${dueInvoicesCount})` },
            { id: 'RETURNED', label: 'Has Returns' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden print:hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                <th className="py-3.5 px-5">Invoice # (1-Click Copy)</th>
                <th className="py-3.5 px-4">Date &amp; Time</th>
                <th className="py-3.5 px-4">Customer</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Total Bill</th>
                <th className="py-3.5 px-4 text-right">Paid / Due</th>
                <th className="py-3.5 px-5 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-slate-400">
                    Loading sales invoices...
                  </td>
                </tr>
              ) : filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-10 text-center text-slate-400">
                    No invoices match your filter.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-blue-600">
                          {inv.invoiceNumber}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyInvoice(inv)}
                          title="Copy Invoice Number"
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-600 transition cursor-pointer"
                        >
                          {copiedId === inv.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      {inv.refunded > 0 && (
                        <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded bg-rose-50 text-rose-600 text-[10px] font-bold">
                          <RotateCcw className="w-2.5 h-2.5" /> Returned: LKR{' '}
                          {inv.refunded.toLocaleString()}
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                      {new Date(inv.createdAt).toLocaleString([], {
                        year: 'numeric',
                        month: 'short',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </td>

                    <td className="py-3.5 px-4">
                      <p className="font-bold text-slate-900">{inv.customerName}</p>
                      <p className="text-[11px] text-slate-400">
                        {inv.items?.length || 0} item(s) • {inv.paymentMethod}
                      </p>
                    </td>

                    <td className="py-3.5 px-4">
                      {inv.payStatus === 'PAID' ? (
                        <span className="inline-flex px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700">
                          PAID
                        </span>
                      ) : inv.payStatus === 'PARTIAL' ? (
                        <span className="inline-flex px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-700">
                          PARTIAL
                        </span>
                      ) : (
                        <span className="inline-flex px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-rose-50 text-rose-600">
                          CREDIT DUE
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right font-extrabold text-slate-900">
                      LKR {inv.total.toLocaleString()}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <p className="font-semibold text-emerald-700">
                        Paid: {inv.paid.toLocaleString()}
                      </p>
                      {inv.due > 0 && (
                        <p className="text-[11px] font-bold text-rose-600">
                          Due: {inv.due.toLocaleString()}
                        </p>
                      )}
                    </td>

                    <td className="py-3.5 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedInvoice(inv)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 font-semibold transition cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> View / Print
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PRINTABLE INVOICE RECEIPT MODAL */}
      {selectedInvoice && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl max-w-md w-full p-7 shadow-2xl space-y-5 print:shadow-none print:max-w-none print:p-0">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <BlacweraLogo size={36} lightText={false} />
              <div className="text-right">
                <h3 className="text-sm font-extrabold text-slate-900 uppercase">SALES INVOICE</h3>
                <p className="text-xs font-mono font-bold text-blue-600 mt-0.5">
                  {selectedInvoice.invoiceNumber}
                </p>
                <p className="text-[11px] text-slate-400">
                  {new Date(selectedInvoice.createdAt).toLocaleString()}
                </p>
              </div>
            </div>

            <div className="flex justify-between text-xs bg-slate-50 p-3 rounded-xl">
              <div>
                <p className="text-slate-400">Billed To:</p>
                <p className="font-bold text-slate-900">{selectedInvoice.customerName}</p>
              </div>
              <div className="text-right">
                <p className="text-slate-400">Payment Mode:</p>
                <p className="font-bold text-slate-900">{selectedInvoice.paymentMethod}</p>
              </div>
            </div>

            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2">Item</th>
                  <th className="py-2 text-center">Qty</th>
                  <th className="py-2 text-right">Price</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(selectedInvoice.items || []).map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 font-semibold text-slate-800">
                      {item.product?.name || 'Item'}
                    </td>
                    <td className="py-2 text-center">{item.quantity}</td>
                    <td className="py-2 text-right">{Number(item.unitPrice).toLocaleString()}</td>
                    <td className="py-2 text-right font-bold">
                      {Number(item.subtotal).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-slate-200 pt-3 space-y-1.5 text-xs">
              {Number(selectedInvoice.discountAmount) > 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>Discount:</span>
                  <span>- LKR {Number(selectedInvoice.discountAmount).toLocaleString()}</span>
                </div>
              )}
              {Number(selectedInvoice.taxAmount) > 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>VAT / Tax:</span>
                  <span>+ LKR {Number(selectedInvoice.taxAmount).toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-1">
                <span>Grand Total:</span>
                <span>LKR {selectedInvoice.total.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Amount Paid:</span>
                <span>LKR {selectedInvoice.paid.toLocaleString()}</span>
              </div>
              {selectedInvoice.due > 0 && (
                <div className="flex justify-between text-rose-600 font-bold">
                  <span>Balance Due:</span>
                  <span>LKR {selectedInvoice.due.toLocaleString()}</span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2.5 pt-2 print:hidden">
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print Invoice
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

