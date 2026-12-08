import { useState, useEffect } from 'react';
import api from '../api/axios';
import { Wallet, Plus } from 'lucide-react';

export default function Expenses() {
  const [expenses, setExpenses] = useState([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Utilities');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().split('T')[0]);

  const loadExpenses = () => {
    api.get('/sales/expenses').then((res) => setExpenses(res.data.expenses || []));
  };

  useEffect(() => {
    loadExpenses();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    await api.post('/sales/expenses', { title, category, amount: Number(amount), expenseDate });
    setTitle('');
    setAmount('');
    loadExpenses();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form
        onSubmit={handleAdd}
        className="lg:col-span-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4 h-fit"
      >
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Wallet className="w-5 h-5 text-blue-600" />
          <h3 className="font-bold text-slate-900 text-sm">Record Business Expense</h3>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Expense Title</label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Shop Electricity Bill"
            className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
          >
            <option>Utilities</option>
            <option>Rent & Lease</option>
            <option>Staff Salaries</option>
            <option>Transport & Delivery</option>
            <option>Marketing</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (LKR)</label>
            <input
              type="number"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
            <input
              type="date"
              required
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
            />
          </div>
        </div>

        <button
          type="submit"
          className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2.5 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Save Expense
        </button>
      </form>

      <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="font-bold text-slate-900 text-sm">Recorded Operational Expenses</h3>
        </div>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500 border-b border-slate-100">
              <th className="py-3 px-6">Title</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4">Date</th>
              <th className="py-3 px-6 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {expenses.map((exp) => (
              <tr key={exp.id}>
                <td className="py-3.5 px-6 font-medium text-slate-900">{exp.title}</td>
                <td className="py-3.5 px-4 text-xs text-slate-500">{exp.category}</td>
                <td className="py-3.5 px-4 text-xs text-slate-500">
                  {new Date(exp.expenseDate).toLocaleDateString()}
                </td>
                <td className="py-3.5 px-6 text-right font-bold text-amber-600">
                  LKR {Number(exp.amount).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
