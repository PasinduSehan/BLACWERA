import { useState, useEffect } from 'react';
import api from '../api/axios';
import BlacweraLogo from '../components/BlacweraLogo';
import {
  UserCheck,
  UserPlus,
  DollarSign,
  CheckCircle2,
  Printer,
  X,
  Search,
  Receipt
} from 'lucide-react';

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [query, setQuery] = useState('');
  const [toast, setToast] = useState('');

  // Add Customer Form
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '' });

  // Settle Credit Modal
  const [payModal, setPayModal] = useState(null);
  const [payAmt, setPayAmt] = useState('');
  const [payMethod, setPayMethod] = useState('Cash');
  const [payNotes, setPayNotes] = useState('');

  // Printable Receipt Modal
  const [receiptModal, setReceiptModal] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadData = async () => {
    const [custRes, payRes] = await Promise.all([
      api.get('/customers'),
      api.get('/customers/payments')
    ]);
    setCustomers(custRes.data.customers || []);
    setPayments(payRes.data.payments || []);
  };

  useEffect(() => {
    (async () => {
      const [custRes, payRes] = await Promise.all([
        api.get('/customers'),
        api.get('/customers/payments')
      ]);
      setCustomers(custRes.data.customers || []);
      setPayments(payRes.data.payments || []);
    })();
  }, []);

  const handleAddCustomer = async (e) => {
    e.preventDefault();
    await api.post('/customers', form);
    setForm({ name: '', phone: '', email: '', address: '' });
    showToast('New customer registered in CRM!');
    loadData();
  };

  const handleSettleCredit = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post(`/customers/${payModal.id}/pay`, {
        amount: Number(payAmt),
        paymentMethod: payMethod,
        notes: payNotes
      });
      const custSnapshot = payModal;
      setPayModal(null);
      setPayAmt('');
      setPayNotes('');
      showToast('Customer credit payment recorded!');
      await loadData();

      if (res.data.payment) {
        setReceiptModal({
          ...res.data.payment,
          customer: res.data.customer || custSnapshot
        });
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Payment failed');
    }
  };

  const filtered = customers.filter((c) => {
    const q = query.trim().toLowerCase();
    return (
      !q ||
      c.name.toLowerCase().includes(q) ||
      (c.phone || '').toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q)
    );
  });

  const totalReceivables = customers.reduce((s, c) => s + Number(c.creditBalance), 0);

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 text-xs font-semibold print:hidden">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Summary Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 print:hidden">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-slate-400">Registered Customers</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{customers.length}</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-rose-500">
            Total Customer Credit Due (Receivable)
          </p>
          <p className="text-2xl font-extrabold text-rose-600 mt-1">
            LKR {totalReceivables.toLocaleString()}
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-emerald-600">
            Credit Collections Recorded
          </p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1">{payments.length}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 print:hidden">
        {/* Register Customer Form */}
        <form
          onSubmit={handleAddCustomer}
          className="lg:col-span-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4 h-fit"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <UserPlus className="w-5 h-5 text-blue-600" />
            <h3 className="font-bold text-slate-900 text-sm">Register New Customer</h3>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Nimal Perera"
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="077-1234567"
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
            />
          </div>

          <button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2.5 rounded-xl cursor-pointer"
          >
            Save Customer Profile
          </button>
        </form>

        {/* Customers Directory & Credit Ledger */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-blue-600" />
                <h3 className="font-bold text-slate-900 text-sm">
                  Customer CRM & Credit Balances ({filtered.length})
                </h3>
              </div>

              <div className="relative w-60">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search name or phone..."
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500 border-b border-slate-100">
                    <th className="py-3 px-6">Customer</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4 text-right">Total Spent</th>
                    <th className="py-3 px-4 text-right">Credit Due</th>
                    <th className="py-3 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 px-6">
                        <p className="font-bold text-slate-900">{c.name}</p>
                        <p className="text-[11px] text-slate-400">{c.address || '—'}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        <p>{c.phone || '—'}</p>
                        <p className="text-slate-400">{c.email}</p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-slate-700">
                        LKR {Number(c.totalSpent).toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-rose-600">
                        {Number(c.creditBalance) > 0
                          ? `LKR ${Number(c.creditBalance).toLocaleString()}`
                          : '—'}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        {Number(c.creditBalance) > 0 && (
                          <button
                            onClick={() => {
                              setPayModal(c);
                              setPayAmt(String(c.creditBalance));
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold cursor-pointer"
                          >
                            <DollarSign className="w-3.5 h-3.5" /> Receive Due
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Credit Payment Receipts History */}
          {payments.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
                <Receipt className="w-4 h-4 text-emerald-600" />
                <h3 className="font-bold text-slate-900 text-sm">
                  Customer Credit Payment Receipts
                </h3>
              </div>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                    <th className="py-2.5 px-6">Receipt #</th>
                    <th className="py-2.5 px-4">Customer</th>
                    <th className="py-2.5 px-4">Date & Method</th>
                    <th className="py-2.5 px-4 text-right">Collected</th>
                    <th className="py-2.5 px-6 text-right">Print</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-6 font-mono font-bold text-emerald-700">
                        {p.receiptNo}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800">
                        {p.customer?.name}
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {p.paymentMethod} • {new Date(p.paidAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700">
                        LKR {Number(p.amount).toLocaleString()}
                      </td>
                      <td className="py-3 px-6 text-right">
                        <button
                          onClick={() => setReceiptModal(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-semibold cursor-pointer"
                        >
                          <Printer className="w-3 h-3" /> Receipt
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* RECEIVE CREDIT PAYMENT MODAL */}
      {payModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 print:hidden">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Receive Credit Payment: {payModal.name}
              </h3>
              <p className="text-xs font-bold text-rose-600 mt-1">
                Outstanding Credit Due: LKR {Number(payModal.creditBalance).toLocaleString()}
              </p>
            </div>
            <form onSubmit={handleSettleCredit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Amount Received (LKR)
                </label>
                <input
                  type="number"
                  min="1"
                  max={Number(payModal.creditBalance)}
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
                  <option>Card</option>
                  <option>Bank Transfer</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                <input
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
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
                  Confirm & Print Receipt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PRINTABLE CUSTOMER CREDIT RECEIPT */}
      {receiptModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-8 shadow-2xl space-y-6">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <BlacweraLogo size={36} lightText={false} />
              <div className="text-right">
                <h3 className="text-sm font-extrabold text-emerald-700 uppercase">
                  CREDIT PAYMENT RECEIPT
                </h3>
                <p className="text-xs font-mono font-bold text-slate-800 mt-0.5">
                  {receiptModal.receiptNo}
                </p>
                <p className="text-[11px] text-slate-400">
                  {new Date(receiptModal.paidAt).toLocaleString()}
                </p>
              </div>
            </div>

            <div className="bg-slate-50 p-4 rounded-xl space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Customer:</span>
                <span className="font-bold text-slate-900">{receiptModal.customer?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Method:</span>
                <span className="font-semibold">{receiptModal.paymentMethod}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Remaining Credit Balance:</span>
                <span className="font-bold text-rose-600">
                  LKR {Number(receiptModal.customer?.creditBalance || 0).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
              <span className="text-sm font-bold text-emerald-900">Amount Received</span>
              <span className="text-xl font-extrabold text-emerald-700">
                LKR {Number(receiptModal.amount).toLocaleString()}
              </span>
            </div>

            <div className="flex justify-end gap-3 print:hidden">
              <button
                onClick={() => setReceiptModal(null)}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Close
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}