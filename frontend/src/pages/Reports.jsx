import { useState, useEffect } from 'react';
import api from '../api/axios';
import BlacweraLogo from '../components/BlacweraLogo';
import { Printer, Calendar, Wallet } from 'lucide-react';

const toLocalDateStr = (dateInput) => {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-CA');
};

export default function Reports() {
  const [invoices, setInvoices] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [returns, setReturns] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [supplierPayments, setSupplierPayments] = useState([]);
  const [capitalEntries, setCapitalEntries] = useState([]);
  const [customers, setCustomers] = useState([]);

  const [periodType, setPeriodType] = useState('month');
  const [selectedValue, setSelectedValue] = useState(toLocalDateStr(new Date()).slice(0, 7));

  // Add Capital Modal
  const [showCapModal, setShowCapModal] = useState(false);
  const [capTitle, setCapTitle] = useState('Business Capital Deposit');
  const [capAmount, setCapAmount] = useState('');
  const [capNotes, setCapNotes] = useState('');

  const loadAll = () => {
    Promise.all([
      api.get('/sales/invoices'),
      api.get('/inventory/products'),
      api.get('/inventory/categories'),
      api.get('/sales/returns'),
      api.get('/sales/expenses'),
      api.get('/suppliers/grn').catch(() => ({ data: { purchaseOrders: [] } })),
      api.get('/suppliers/payments').catch(() => ({ data: { payments: [] } })),
      api.get('/sales/capital').catch(() => ({ data: { entries: [] } })),
      api.get('/customers').catch(() => ({ data: { customers: [] } }))
    ]).then(([invRes, prodRes, catRes, retRes, expRes, poRes, supPayRes, capRes, custRes]) => {
      setInvoices(invRes.data.invoices || []);
      setProducts(prodRes.data.products || []);
      setCategories(catRes.data.categories || []);
      setReturns(retRes.data.returns || []);
      setExpenses(expRes.data.expenses || []);
      setPurchaseOrders(poRes.data.purchaseOrders || []);
      setSupplierPayments(supPayRes.data.payments || []);
      setCapitalEntries(capRes.data.entries || []);
      setCustomers(custRes.data.customers || []);
    });
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleAddCapital = async (e) => {
    e.preventDefault();
    await api.post('/sales/capital', {
      title: capTitle,
      amount: Number(capAmount),
      notes: capNotes
    });
    setCapAmount('');
    setCapNotes('');
    setShowCapModal(false);
    loadAll();
  };

  const handlePeriodChange = (type) => {
    setPeriodType(type);
    const todayLocal = toLocalDateStr(new Date());
    if (type === 'day' || type === 'week') setSelectedValue(todayLocal);
    if (type === 'month') setSelectedValue(todayLocal.slice(0, 7));
    if (type === 'year') setSelectedValue(todayLocal.slice(0, 4));
  };

  const getWeekBounds = (endDateStr) => {
    const end = new Date(`${endDateStr}T23:59:59`);
    const start = new Date(`${endDateStr}T00:00:00`);
    start.setDate(start.getDate() - 6);
    return { start, end, startStr: toLocalDateStr(start), endStr: endDateStr };
  };

  const isWithinPeriod = (isoDate) => {
    if (!isoDate) return false;
    const localStr = toLocalDateStr(isoDate);
    if (periodType === 'day') return localStr === selectedValue;
    if (periodType === 'month') return localStr.startsWith(selectedValue);
    if (periodType === 'year') return localStr.startsWith(selectedValue);
    if (periodType === 'week') {
      const { start, end } = getWeekBounds(selectedValue);
      const d = new Date(isoDate);
      return d >= start && d <= end;
    }
    return true;
  };

  // Flatten all Customer Credit Settlement Payments from customers list
  const allCustomerPayments = customers.flatMap((c) =>
    (c.payments || []).map((p) => ({
      ...p,
      customerName: c.name
    }))
  );

  const filteredCapital = capitalEntries.filter((c) => isWithinPeriod(c.createdAt));
  const filteredInvoices = invoices.filter((i) => isWithinPeriod(i.createdAt));
  const filteredReturns = returns.filter((r) => isWithinPeriod(r.createdAt));
  const filteredExpenses = expenses.filter((e) => isWithinPeriod(e.expenseDate));
  const filteredPOs = purchaseOrders.filter((po) => isWithinPeriod(po.createdAt));
  const filteredSupPayments = supplierPayments.filter((p) => isWithinPeriod(p.paidAt));
  const filteredCustPayments = allCustomerPayments.filter((cp) => isWithinPeriod(cp.paidAt));

  // 1. ALL-TIME CHRONOLOGICAL CASH BOOK (Accurate Cash Paid vs Credit Sales & Customer Settlements)
  const allCashEvents = [
    ...capitalEntries.map((c) => ({
      id: `cap-${c.id}`,
      timestamp: new Date(c.createdAt).getTime(),
      dateStr: c.createdAt,
      category: 'CAPITAL IN',
      ref: 'OWNER-FUND',
      description: c.title + (c.notes ? ` (${c.notes})` : ''),
      cashIn: Number(c.amount),
      cashOut: 0
    })),
    ...supplierPayments.map((sp) => ({
      id: `sup-${sp.id}`,
      timestamp: new Date(sp.paidAt).getTime(),
      dateStr: sp.paidAt,
      category: 'SUPPLIER PAYMENT',
      ref: sp.voucherNo,
      description: `Paid to ${sp.supplier?.name || 'Supplier'} (${
        sp.purchaseOrder?.grnNumber || 'General'
      })`,
      cashIn: 0,
      cashOut: Number(sp.amount)
    })),
    ...invoices
      .filter((inv) => Number(inv.paidAmount ?? inv.totalAmount) > 0)
      .map((inv) => ({
        id: `inv-${inv.id}`,
        timestamp: new Date(inv.createdAt).getTime(),
        dateStr: inv.createdAt,
        category: 'PRODUCT SALE',
        ref: inv.invoiceNumber,
        description: `Sold to ${inv.customerName} (${inv.paymentMethod})`,
        cashIn: Number(inv.paidAmount ?? inv.totalAmount),
        cashOut: 0
      })),
    ...allCustomerPayments.map((cp) => ({
      id: `cp-${cp.id}`,
      timestamp: new Date(cp.paidAt).getTime(),
      dateStr: cp.paidAt,
      category: 'CREDIT COLLECTED',
      ref: cp.receiptNo,
      description: `Credit settlement from ${cp.customerName} (${cp.paymentMethod})`,
      cashIn: Number(cp.amount),
      cashOut: 0
    })),
    ...returns
      .filter((r) => r.refundMethod !== 'Credit Adjustment' && Number(r.refundAmount) > 0)
      .map((r) => ({
        id: `ret-${r.id}`,
        timestamp: new Date(r.createdAt).getTime(),
        dateStr: r.createdAt,
        category: 'CUSTOMER REFUND',
        ref: r.returnNumber,
        description: `Refund for ${r.invoice?.invoiceNumber || 'Invoice'} [${
          r.condition || 'GOOD'
        }] (${r.reason || 'Return'})`,
        cashIn: 0,
        cashOut: Number(r.refundAmount)
      })),
    ...expenses.map((ex) => ({
      id: `exp-${ex.id}`,
      timestamp: new Date(ex.expenseDate).getTime(),
      dateStr: ex.expenseDate,
      category: 'SHOP EXPENSE',
      ref: ex.category,
      description: ex.title,
      cashIn: 0,
      cashOut: Number(ex.amount)
    }))
  ].sort((a, b) => a.timestamp - b.timestamp);

  const cashBookWithBalance = allCashEvents.reduce((events, ev) => {
    const previousBalance = events[events.length - 1]?.balanceAfter ?? 0;
    const balanceAfter = previousBalance + ev.cashIn - ev.cashOut;
    events.push({ ...ev, balanceAfter });
    return events;
  }, []);

  const periodCashBook = cashBookWithBalance.filter((ev) => isWithinPeriod(ev.dateStr));
  const availableBusinessCash = cashBookWithBalance[cashBookWithBalance.length - 1]?.balanceAfter ?? 0;

  // ALL-TIME TOTALS
  const totalCapitalInvested = capitalEntries.reduce((s, c) => s + Number(c.amount), 0);
  const currentUnsoldStockValue = products.reduce(
    (s, p) => s + Number(p.costPrice) * Number(p.currentStock || 0),
    0
  );
  const totalCustomerReceivables = customers.reduce((s, c) => s + Number(c.creditBalance || 0), 0);

  // 2. PERIOD TRADING PROFIT & LOSS (Good vs Damaged Return COGS aware)
  let grossSales = 0;
  let grossCogs = 0;
  let totalUnitsSold = 0;

  filteredInvoices.forEach((inv) => {
    grossSales += Number(inv.totalAmount);
    (inv.items || []).forEach((item) => {
      totalUnitsSold += item.quantity;
      const prod = products.find((p) => p.id === item.productId);
      if (prod) grossCogs += Number(prod.costPrice) * item.quantity;
    });
  });

  // Only GOOD condition returns restore inventory value; DAMAGED returns remain a cost loss
  let restockedCogs = 0;
  filteredReturns.forEach((r) => {
    if ((r.condition || 'GOOD') === 'GOOD') {
      const prod = products.find((p) => p.id === r.productId);
      if (prod) restockedCogs += Number(prod.costPrice) * r.quantity;
    }
  });

  const cogs = Math.max(grossCogs - restockedCogs, 0);
  const totalRefunds = filteredReturns.reduce((s, r) => s + Number(r.refundAmount), 0);
  const netSales = Math.max(grossSales - totalRefunds, 0);
  const totalExpenses = filteredExpenses.reduce((s, e) => s + Number(e.amount), 0);
  const netProfitOrLoss = netSales - cogs - totalExpenses;

  const totalSupplierPaid = filteredSupPayments.reduce((s, p) => s + Number(p.amount), 0);
  const unpaidSupplierDue = filteredPOs.reduce(
    (s, po) => s + Math.max(Number(po.totalAmount) - Number(po.paidAmount), 0),
    0
  );

  // 3. CATEGORY-WISE FINANCIAL ANALYTICS
  const categoryStats = categories.map((cat) => {
    const catProducts = products.filter((p) => p.categoryId === cat.id);
    const catProductIds = new Set(catProducts.map((p) => p.id));

    const unsoldValue = catProducts.reduce(
      (s, p) => s + Number(p.costPrice) * Number(p.currentStock || 0),
      0
    );

    let purchasedCost = 0;
    filteredPOs.forEach((po) => {
      (po.items || []).forEach((it) => {
        if (catProductIds.has(it.productId)) purchasedCost += Number(it.subtotal);
      });
    });

    let catGrossSales = 0;
    let catSoldCogs = 0;
    filteredInvoices.forEach((inv) => {
      (inv.items || []).forEach((it) => {
        if (catProductIds.has(it.productId)) {
          catGrossSales += Number(it.subtotal);
          const prod = catProducts.find((p) => p.id === it.productId);
          if (prod) catSoldCogs += Number(prod.costPrice) * it.quantity;
        }
      });
    });

    let catReturns = 0;
    let catRestockedCogs = 0;
    filteredReturns.forEach((r) => {
      if (catProductIds.has(r.productId)) {
        catReturns += Number(r.refundAmount);
        if ((r.condition || 'GOOD') === 'GOOD') {
          const prod = catProducts.find((p) => p.id === r.productId);
          if (prod) catRestockedCogs += Number(prod.costPrice) * r.quantity;
        }
      }
    });

    const catNetSales = Math.max(catGrossSales - catReturns, 0);
    const catNetCogs = Math.max(catSoldCogs - catRestockedCogs, 0);
    const catProfit = catNetSales - catNetCogs;

    return {
      id: cat.id,
      name: cat.name,
      purchasedCost,
      unsoldValue,
      catGrossSales,
      catReturns,
      catNetCogs,
      catProfit
    };
  });

  const maxBar = Math.max(
    grossSales,
    cogs + totalExpenses,
    totalSupplierPaid,
    Math.abs(netProfitOrLoss),
    1000
  );

  const periodDisplayLabel =
    periodType === 'week'
      ? `WEEKLY (${getWeekBounds(selectedValue).startStr} to ${selectedValue})`
      : `${periodType.toUpperCase()} (${selectedValue})`;

  return (
    <div className="space-y-6">
      {/* Filter & Actions Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            {[
              { id: 'day', label: 'Daily' },
              { id: 'week', label: 'Weekly (7 Days)' },
              { id: 'month', label: 'Monthly' },
              { id: 'year', label: 'Yearly' }
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => handlePeriodChange(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  periodType === t.id ? 'bg-white text-blue-600 shadow-2xs' : 'text-slate-600'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {periodType === 'day' && (
            <input
              type="date"
              value={selectedValue}
              onChange={(e) => setSelectedValue(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
            />
          )}
          {periodType === 'week' && (
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-semibold">7 Days ending:</span>
              <input
                type="date"
                value={selectedValue}
                onChange={(e) => setSelectedValue(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
              />
            </div>
          )}
          {periodType === 'month' && (
            <input
              type="month"
              value={selectedValue}
              onChange={(e) => setSelectedValue(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
            />
          )}
          {periodType === 'year' && (
            <input
              type="number"
              min="2020"
              max="2035"
              value={selectedValue}
              onChange={(e) => setSelectedValue(e.target.value)}
              className="w-24 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
            />
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowCapModal(true)}
            className="inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold px-3.5 py-2.5 rounded-xl cursor-pointer"
          >
            <Wallet className="w-4 h-4" />
            + Deposit Capital / Cash
          </button>

          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print / Save Full PDF Report
          </button>
        </div>
      </div>

      {/* PRINTABLE REPORT */}
      <div
        style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
        className="bg-white p-8 rounded-2xl border border-slate-200/80 shadow-sm space-y-8 print:shadow-none print:border-none print:p-0"
      >
        <div className="flex items-start justify-between border-b border-slate-200 pb-6">
          <BlacweraLogo size={40} lightText={false} />
          <div className="text-right">
            <h2 className="text-lg font-extrabold text-slate-900 uppercase">
              Master Financial, Cash Book &amp; Category Report
            </h2>
            <p className="text-xs font-semibold text-blue-600 mt-1">
              Period: {periodDisplayLabel}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5 flex items-center justify-end gap-1">
              <Calendar className="w-3 h-3" /> Generated: {new Date().toLocaleString()}
            </p>
          </div>
        </div>

        {/* 1. LIVE TREASURY & ASSET SUMMARY */}
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2.5">
            1. Live Business Cash Pool &amp; Asset Position
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <p className="text-[10px] font-bold uppercase text-slate-500">Total Capital Added</p>
              <p className="text-sm font-extrabold text-slate-900 mt-1">
                LKR {totalCapitalInvested.toLocaleString()}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">{capitalEntries.length} deposits</p>
            </div>

            <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200/70">
              <p className="text-[10px] font-bold uppercase text-indigo-600">
                Unsold Stock Value
              </p>
              <p className="text-sm font-extrabold text-indigo-900 mt-1">
                LKR {currentUnsoldStockValue.toLocaleString()}
              </p>
              <p className="text-[10px] text-indigo-500 mt-0.5">Remaining inventory cost</p>
            </div>

            <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200/70">
              <p className="text-[10px] font-bold uppercase text-rose-600">
                Customer Credit Due
              </p>
              <p className="text-sm font-extrabold text-rose-700 mt-1">
                LKR {totalCustomerReceivables.toLocaleString()}
              </p>
              <p className="text-[10px] text-rose-500 mt-0.5">Receivable from buyers</p>
            </div>

            <div
              className={`p-3.5 rounded-xl border ${
                availableBusinessCash >= 0
                  ? 'bg-emerald-50 border-emerald-200'
                  : 'bg-rose-50 border-rose-200'
              }`}
            >
              <p className="text-[10px] font-bold uppercase text-slate-600">
                Remaining Cash Balance
              </p>
              <p
                className={`text-sm font-extrabold mt-1 ${
                  availableBusinessCash >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                LKR {availableBusinessCash.toLocaleString()}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">Actual cash in hand</p>
            </div>

            <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/70">
              <p className="text-[10px] font-bold uppercase text-blue-600">
                Total Business Worth
              </p>
              <p className="text-sm font-extrabold text-blue-900 mt-1">
                LKR{' '}
                {(
                  availableBusinessCash +
                  currentUnsoldStockValue +
                  totalCustomerReceivables
                ).toLocaleString()}
              </p>
              <p className="text-[10px] text-blue-500 mt-0.5">Cash + Stock + Receivables</p>
            </div>
          </div>
        </div>

        {/* 2. PERIOD TRADING PROFIT & LOSS SUMMARY */}
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2.5">
            2. Period Profit &amp; Loss Summary ({periodDisplayLabel})
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
              <p className="text-[10px] font-bold uppercase text-slate-400">Gross Sales</p>
              <p className="text-sm font-extrabold text-slate-900 mt-1">
                LKR {grossSales.toLocaleString()}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">{totalUnitsSold} units</p>
            </div>

            <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-100">
              <p className="text-[10px] font-bold uppercase text-rose-500">Customer Returns</p>
              <p className="text-sm font-extrabold text-rose-600 mt-1">
                - LKR {totalRefunds.toLocaleString()}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-100">
              <p className="text-[10px] font-bold uppercase text-amber-600">Sold Goods Cost</p>
              <p className="text-sm font-extrabold text-amber-700 mt-1">
                - LKR {cogs.toLocaleString()}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-orange-50/70 border border-orange-100">
              <p className="text-[10px] font-bold uppercase text-orange-600">Op. Expenses</p>
              <p className="text-sm font-extrabold text-orange-700 mt-1">
                - LKR {totalExpenses.toLocaleString()}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-100">
              <p className="text-[10px] font-bold uppercase text-sky-600">Supplier Paid</p>
              <p className="text-sm font-extrabold text-sky-800 mt-1">
                - LKR {totalSupplierPaid.toLocaleString()}
              </p>
              <p className="text-[10px] text-sky-500 mt-0.5">
                Due: LKR {unpaidSupplierDue.toLocaleString()}
              </p>
            </div>

            <div
              className={`p-3.5 rounded-xl border ${
                netProfitOrLoss >= 0
                  ? 'bg-emerald-50 border-emerald-200'
                  : 'bg-red-50 border-red-200'
              }`}
            >
              <p className="text-[10px] font-bold uppercase text-slate-500">
                {netProfitOrLoss >= 0 ? 'Net Profit' : 'Net Loss'}
              </p>
              <p
                className={`text-sm font-extrabold mt-1 ${
                  netProfitOrLoss >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                LKR {netProfitOrLoss.toLocaleString()}
              </p>
            </div>
          </div>
        </div>

        {/* SVG Chart */}
        <div className="p-5 rounded-2xl border border-slate-200/80 bg-slate-50/40">
          <h3 className="text-xs font-bold uppercase text-slate-700 mb-4">
            Period Financial Comparison
          </h3>
          <svg viewBox="0 0 650 165" className="w-full h-44">
            {[
              { label: 'Net Sales', val: netSales, color: '#2563EB', x: 55 },
              { label: 'Returns', val: totalRefunds, color: '#F43F5E', x: 160 },
              { label: 'Sold COGS', val: cogs, color: '#F59E0B', x: 265 },
              { label: 'Expenses', val: totalExpenses, color: '#EA580C', x: 370 },
              { label: 'Sup. Paid', val: totalSupplierPaid, color: '#4F46E5', x: 475 },
              {
                label: netProfitOrLoss >= 0 ? 'Net Profit' : 'Net Loss',
                val: Math.abs(netProfitOrLoss),
                color: netProfitOrLoss >= 0 ? '#10B981' : '#DC2626',
                x: 580
              }
            ].map((bar) => {
              const barH = Math.max((bar.val / maxBar) * 110, 8);
              return (
                <g key={bar.label}>
                  <rect
                    x={bar.x - 22}
                    y={132 - barH}
                    width="44"
                    height={barH}
                    rx="6"
                    fill={bar.color}
                  />
                  <text
                    x={bar.x}
                    y={125 - barH}
                    textAnchor="middle"
                    fill="#1E293B"
                    fontSize="10"
                    fontWeight="bold"
                  >
                    {(bar.val / 1000).toFixed(1)}k
                  </text>
                  <text
                    x={bar.x}
                    y={152}
                    textAnchor="middle"
                    fill="#475569"
                    fontSize="10"
                    fontWeight="600"
                  >
                    {bar.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* TABLE A: CAPITAL & CASH DEPOSITS HISTORY */}
        <div>
          <h3 className="text-xs font-bold uppercase text-emerald-800 mb-3">
            A. Business Capital &amp; Cash Deposits Log ({filteredCapital.length})
          </h3>
          <table className="w-full text-left text-xs border-collapse border border-emerald-200">
            <thead>
              <tr className="bg-emerald-50 text-emerald-900 border-b border-emerald-200">
                <th className="py-2.5 px-4 border-r border-emerald-200">Date &amp; Time</th>
                <th className="py-2.5 px-4 border-r border-emerald-200">Description</th>
                <th className="py-2.5 px-4 border-r border-emerald-200">Notes</th>
                <th className="py-2.5 px-4 text-right">Deposited Amount (LKR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-100">
              {filteredCapital.length === 0 ? (
                <tr>
                  <td colSpan="4" className="py-4 text-center text-slate-400">
                    No capital deposits recorded in this period.
                  </td>
                </tr>
              ) : (
                filteredCapital.map((cap) => (
                  <tr key={cap.id}>
                    <td className="py-2.5 px-4 text-slate-600 border-r border-emerald-100">
                      {new Date(cap.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 font-bold text-slate-800 border-r border-emerald-100">
                      {cap.title}
                    </td>
                    <td className="py-2.5 px-4 text-slate-500 border-r border-emerald-100">
                      {cap.notes || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-extrabold text-emerald-700">
                      + {Number(cap.amount).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* TABLE B: MASTER CHRONOLOGICAL CASH BOOK */}
        <div>
          <h3 className="text-xs font-bold uppercase text-slate-800 mb-3">
            B. Master Business Cash Book &amp; Running Balance ({periodCashBook.length} Entries)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse border border-slate-200">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <th className="py-2.5 px-3 border-r border-slate-200">Date &amp; Time</th>
                  <th className="py-2.5 px-3 border-r border-slate-200">Type</th>
                  <th className="py-2.5 px-3 border-r border-slate-200">Ref #</th>
                  <th className="py-2.5 px-3 border-r border-slate-200">Description</th>
                  <th className="py-2.5 px-3 text-right border-r border-slate-200 text-emerald-700">
                    Money IN (+)
                  </th>
                  <th className="py-2.5 px-3 text-right border-r border-slate-200 text-rose-600">
                    Money OUT (-)
                  </th>
                  <th className="py-2.5 px-3 text-right">Cash Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {periodCashBook.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-5 text-center text-slate-400">
                      No cash movements recorded in this period.
                    </td>
                  </tr>
                ) : (
                  periodCashBook.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2.5 px-3 text-slate-600 border-r border-slate-200 whitespace-nowrap">
                        {new Date(row.dateStr).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-[10px] border-r border-slate-200">
                        {row.category}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-blue-600 border-r border-slate-200">
                        {row.ref}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 border-r border-slate-200">
                        {row.description}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-emerald-700 border-r border-slate-200">
                        {row.cashIn > 0 ? `+ ${row.cashIn.toLocaleString()}` : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-rose-600 border-r border-slate-200">
                        {row.cashOut > 0 ? `- ${row.cashOut.toLocaleString()}` : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-extrabold text-slate-900">
                        LKR {row.balanceAfter.toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* TABLE C: CATEGORY-WISE PURCHASING, STOCK, SALES & PROFIT/LOSS */}
        <div>
          <h3 className="text-xs font-bold uppercase text-slate-800 mb-3">
            C. Category-Wise Purchasing, Stock, Sales &amp; Profit / Loss Breakdown
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse border border-slate-200">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <th className="py-2.5 px-4 border-r border-slate-200">Category</th>
                  <th className="py-2.5 px-4 text-right border-r border-slate-200">
                    Bought (GRN Cost)
                  </th>
                  <th className="py-2.5 px-4 text-right border-r border-slate-200">
                    Unsold Stock Value
                  </th>
                  <th className="py-2.5 px-4 text-right border-r border-slate-200">Gross Sales</th>
                  <th className="py-2.5 px-4 text-right border-r border-slate-200">Returns</th>
                  <th className="py-2.5 px-4 text-right border-r border-slate-200">
                    Sold Cost (COGS)
                  </th>
                  <th className="py-2.5 px-4 text-right">Net Profit / Loss</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {categoryStats.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 px-4 font-bold text-slate-900 border-r border-slate-200">
                      {c.name}
                    </td>
                    <td className="py-2.5 px-4 text-right text-indigo-700 font-semibold border-r border-slate-200">
                      {c.purchasedCost.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right text-slate-600 border-r border-slate-200">
                      {c.unsoldValue.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right font-semibold border-r border-slate-200">
                      {c.catGrossSales.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right text-rose-600 border-r border-slate-200">
                      {c.catReturns > 0 ? `- ${c.catReturns.toLocaleString()}` : '0'}
                    </td>
                    <td className="py-2.5 px-4 text-right text-amber-700 border-r border-slate-200">
                      {c.catNetCogs.toLocaleString()}
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right font-extrabold ${
                        c.catProfit >= 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      LKR {c.catProfit.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* TABLE D: DETAILED SALES TRANSACTIONS */}
        <div>
          <h3 className="text-xs font-bold uppercase text-slate-700 mb-3">
            D. Detailed Sales Transactions ({filteredInvoices.length})
          </h3>
          <table className="w-full text-left text-xs border-collapse border border-slate-200">
            <thead>
              <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                <th className="py-2.5 px-4 border-r border-slate-200">Invoice #</th>
                <th className="py-2.5 px-4 border-r border-slate-200">Date &amp; Time</th>
                <th className="py-2.5 px-4 border-r border-slate-200">Customer</th>
                <th className="py-2.5 px-4 border-r border-slate-200">Items Sold</th>
                <th className="py-2.5 px-4 text-right">Amount (LKR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-6 text-center text-slate-400">
                    No invoices recorded for this period.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => {
                  const invReturns = returns.filter((r) => r.invoiceId === inv.id);
                  const refundedTotal = invReturns.reduce((s, r) => s + Number(r.refundAmount), 0);

                  return (
                    <tr key={inv.id} className={refundedTotal > 0 ? 'bg-rose-50/30' : ''}>
                      <td className="py-2.5 px-4 font-mono font-bold text-blue-600 border-r border-slate-200">
                        <div>{inv.invoiceNumber}</div>
                        {refundedTotal > 0 && (
                          <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[9px] font-sans font-bold uppercase">
                            Returned (-{refundedTotal.toLocaleString()})
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 border-r border-slate-200">
                        {new Date(inv.createdAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4 font-medium border-r border-slate-200">
                        {inv.customerName}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 border-r border-slate-200">
                        {(inv.items || [])
                          .map((it) => `${it.product?.name || 'Item'} (x${it.quantity})`)
                          .join(', ')}
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold">
                        {Number(inv.totalAmount).toLocaleString()}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* TABLE E: CUSTOMER RETURNS & REFUNDS */}
        {filteredReturns.length > 0 && (
          <div>
            <h3 className="text-xs font-bold uppercase text-rose-700 mb-3">
              E. Customer Returns &amp; Refunds ({filteredReturns.length})
            </h3>
            <table className="w-full text-left text-xs border-collapse border border-rose-200">
              <thead>
                <tr className="bg-rose-50 text-rose-800 border-b border-rose-200">
                  <th className="py-2.5 px-4 border-r border-rose-200">Return #</th>
                  <th className="py-2.5 px-4 border-r border-rose-200">Original Invoice</th>
                  <th className="py-2.5 px-4 border-r border-rose-200">Returned Item &amp; Condition</th>
                  <th className="py-2.5 px-4 border-r border-rose-200">Reason</th>
                  <th className="py-2.5 px-4 border-r border-rose-200">Date &amp; Time</th>
                  <th className="py-2.5 px-4 text-right">Refund (LKR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-100">
                {filteredReturns.map((ret) => {
                  const prod = products.find((p) => p.id === ret.productId);
                  return (
                    <tr key={ret.id}>
                      <td className="py-2.5 px-4 font-mono font-bold text-rose-600 border-r border-rose-100">
                        {ret.returnNumber}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-slate-700 border-r border-rose-100">
                        {ret.invoice?.invoiceNumber || 'N/A'}
                      </td>
                      <td className="py-2.5 px-4 font-medium border-r border-rose-100">
                        {prod?.name || 'Product'} (x{ret.quantity}){' '}
                        <span className="text-[10px] font-bold uppercase text-slate-500">
                          [{ret.condition || 'GOOD'}]
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 border-r border-rose-100">
                        {ret.reason || '—'}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 border-r border-rose-100">
                        {new Date(ret.createdAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-rose-600">
                        - {Number(ret.refundAmount).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* TABLE F: SUPPLIER STOCK PAYMENTS */}
        {filteredSupPayments.length > 0 && (
          <div>
            <h3 className="text-xs font-bold uppercase text-indigo-700 mb-3">
              F. Supplier Stock Payments ({filteredSupPayments.length})
            </h3>
            <table className="w-full text-left text-xs border-collapse border border-indigo-200">
              <thead>
                <tr className="bg-indigo-50 text-indigo-900 border-b border-indigo-200">
                  <th className="py-2.5 px-4 border-r border-indigo-200">Voucher #</th>
                  <th className="py-2.5 px-4 border-r border-indigo-200">Supplier</th>
                  <th className="py-2.5 px-4 border-r border-indigo-200">GRN Ref</th>
                  <th className="py-2.5 px-4 border-r border-indigo-200">Method &amp; Date</th>
                  <th className="py-2.5 px-4 text-right">Amount Paid (LKR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-indigo-100">
                {filteredSupPayments.map((sp) => (
                  <tr key={sp.id}>
                    <td className="py-2.5 px-4 font-mono font-bold text-indigo-700 border-r border-indigo-100">
                      {sp.voucherNo}
                    </td>
                    <td className="py-2.5 px-4 font-medium border-r border-indigo-100">
                      {sp.supplier?.name}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-600 border-r border-indigo-100">
                      {sp.purchaseOrder?.grnNumber || 'General Account'}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 border-r border-indigo-100">
                      {sp.paymentMethod} • {new Date(sp.paidAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right font-bold text-indigo-700">
                      - {Number(sp.amount).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TABLE G: BUSINESS OPERATING EXPENSES */}
        {filteredExpenses.length > 0 && (
          <div>
            <h3 className="text-xs font-bold uppercase text-orange-700 mb-3">
              G. Business Operating Expenses ({filteredExpenses.length})
            </h3>
            <table className="w-full text-left text-xs border-collapse border border-orange-200">
              <thead>
                <tr className="bg-orange-50 text-orange-900 border-b border-orange-200">
                  <th className="py-2.5 px-4 border-r border-orange-200">Expense Title</th>
                  <th className="py-2.5 px-4 border-r border-orange-200">Category</th>
                  <th className="py-2.5 px-4 border-r border-orange-200">Date</th>
                  <th className="py-2.5 px-4 text-right">Amount (LKR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-orange-100">
                {filteredExpenses.map((exp) => (
                  <tr key={exp.id}>
                    <td className="py-2.5 px-4 font-medium text-slate-800 border-r border-orange-100">
                      {exp.title}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 border-r border-orange-100">
                      {exp.category}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 border-r border-orange-100">
                      {new Date(exp.expenseDate).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 px-4 text-right font-bold text-orange-700">
                      - {Number(exp.amount).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TABLE H: CUSTOMER CREDIT SETTLEMENT RECEIPTS */}
        {filteredCustPayments.length > 0 && (
          <div>
            <h3 className="text-xs font-bold uppercase text-teal-800 mb-3">
              H. Customer Credit Settlements Collected ({filteredCustPayments.length})
            </h3>
            <table className="w-full text-left text-xs border-collapse border border-teal-200">
              <thead>
                <tr className="bg-teal-50 text-teal-900 border-b border-teal-200">
                  <th className="py-2.5 px-4 border-r border-teal-200">Receipt #</th>
                  <th className="py-2.5 px-4 border-r border-teal-200">Customer</th>
                  <th className="py-2.5 px-4 border-r border-teal-200">Method &amp; Date</th>
                  <th className="py-2.5 px-4 text-right">Amount Collected (LKR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-teal-100">
                {filteredCustPayments.map((cp) => (
                  <tr key={cp.id}>
                    <td className="py-2.5 px-4 font-mono font-bold text-teal-700 border-r border-teal-100">
                      {cp.receiptNo}
                    </td>
                    <td className="py-2.5 px-4 font-medium border-r border-teal-100">
                      {cp.customerName}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 border-r border-teal-100">
                      {cp.paymentMethod} • {new Date(cp.paidAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right font-bold text-teal-700">
                      + {Number(cp.amount).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ADD BUSINESS CAPITAL MODAL */}
      {showCapModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 print:hidden">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Deposit Business Capital / Cash
            </h3>
            <p className="text-xs text-slate-500">
              Record investment or cash added to the business pool (tracked by exact date &amp; time)
            </p>
            <form onSubmit={handleAddCapital} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <input
                  required
                  value={capTitle}
                  onChange={(e) => setCapTitle(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Amount (LKR)
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={capAmount}
                  onChange={(e) => setCapAmount(e.target.value)}
                  placeholder="e.g., 5000000"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Notes (Optional)
                </label>
                <input
                  value={capNotes}
                  onChange={(e) => setCapNotes(e.target.value)}
                  placeholder="e.g., Bank transfer from owner account"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCapModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-emerald-600 text-white rounded-xl cursor-pointer"
                >
                  Add to Business Cash
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
