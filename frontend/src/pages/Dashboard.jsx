import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import RevenueAreaChart from '../components/charts/RevenueAreaChart';
import StockDonutChart from '../components/charts/StockDonutChart';
import DashboardConfigModal from '../components/modals/DashboardConfigModal';
import {
  TrendingUp,
  DollarSign,
  Package,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  RefreshCw,
  SlidersHorizontal,
  Award,
  PieChart,
  UserCheck,
  Truck,
  Wallet
} from 'lucide-react';

export default function Dashboard({ user }) {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [finSummary, setFinSummary] = useState(null);
  const [products, setProducts] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [config, setConfig] = useState(() => {
    const saved = localStorage.getItem('blacwera_dash_config');
    return saved
      ? JSON.parse(saved)
      : {
          monthlyTarget: 500000,
          showRevenueChart: true,
          showStockDonut: true,
          showCategoryBreakdown: true,
          showTopProducts: true,
          showStockMonitor: true,
          showAuditLogs: true
        };
  });

  const updateConfig = (key, value) => {
    const updated = { ...config, [key]: value };
    setConfig(updated);
    localStorage.setItem('blacwera_dash_config', JSON.stringify(updated));
  };

  const fetchDashboardData = useCallback(async () => {
    try {
      const [dashRes, finRes, prodRes, invRes, custRes, supRes] = await Promise.all([
        api.get('/sales/dashboard'),
        api.get('/sales/summary').catch(() => ({ data: null })),
        api.get('/inventory/products'),
        api.get('/sales/invoices'),
        api.get('/customers').catch(() => ({ data: { customers: [] } })),
        api.get('/suppliers').catch(() => ({ data: { suppliers: [] } }))
      ]);
      setStats(dashRes.data);
      setFinSummary(finRes.data);
      setProducts(prodRes.data.products || []);
      setInvoices(invRes.data.invoices || []);
      setCustomers(custRes.data.customers || []);
      setSuppliers(supRes.data.suppliers || []);
    } catch (error) {
      console.error('Error loading dashboard:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(fetchDashboardData);
  }, [fetchDashboardData]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="flex items-center gap-3 text-blue-600 font-medium">
          <RefreshCw className="w-5 h-5 animate-spin" />
          <span>Loading enterprise metrics...</span>
        </div>
      </div>
    );
  }

  const summary = stats?.summary || {
    totalRevenue: 0,
    estimatedProfit: 0,
    totalInvoices: 0,
    totalProducts: 0,
    lowStockCount: 0
  };

  const totalInventoryValue = products.reduce(
    (sum, p) => sum + Number(p.costPrice) * p.currentStock,
    0
  );

  // Customer Receivables & Supplier Payables
  const totalCustomerCredit = customers.reduce((sum, c) => sum + Number(c.creditBalance || 0), 0);
  const topCreditCustomers = customers
    .filter((c) => Number(c.creditBalance || 0) > 0)
    .sort((a, b) => Number(b.creditBalance) - Number(a.creditBalance))
    .slice(0, 4);

  const totalSupplierPayable = suppliers.reduce(
    (sum, s) => sum + Number(s.payableBalance || 0),
    0
  );

  // Financial Summary (Sales vs Expenses & Cash in Hand)
  const netRevenue = Number(finSummary?.netRevenue ?? summary.totalRevenue ?? 0);
  const totalExpenses = Number(finSummary?.totalExpenses || 0);
  const cashInHand = Number(finSummary?.cashInHand || 0);
  const maxFinBar = Math.max(netRevenue, totalExpenses, cashInHand, 1);

  const productSalesMap = {};
  const categorySalesMap = {};
  let totalCategoryRevenue = 0;

  invoices.forEach((inv) => {
    (inv.items || []).forEach((item) => {
      const prod = products.find((p) => p.id === item.productId) || item.product;
      const prodName = prod?.name || `Product #${item.productId}`;
      const catName = prod?.category?.name || 'General';
      const revenue = Number(item.subtotal || item.unitPrice * item.quantity);

      if (!productSalesMap[prodName]) {
        productSalesMap[prodName] = { name: prodName, qty: 0, revenue: 0 };
      }
      productSalesMap[prodName].qty += item.quantity;
      productSalesMap[prodName].revenue += revenue;

      if (!categorySalesMap[catName]) {
        categorySalesMap[catName] = { name: catName, revenue: 0 };
      }
      categorySalesMap[catName].revenue += revenue;
      totalCategoryRevenue += revenue;
    });
  });

  const topSellingProducts = Object.values(productSalesMap)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const categoryBreakdown = Object.values(categorySalesMap)
    .sort((a, b) => b.revenue - a.revenue)
    .map((c) => ({
      ...c,
      percentage: totalCategoryRevenue > 0 ? Math.round((c.revenue / totalCategoryRevenue) * 100) : 0
    }));

  // Sort products so Low Stock / Out of Stock items appear first in Stock Monitor
  const sortedStockProducts = [...products]
    .sort((a, b) => Number(a.currentStock) - Number(b.currentStock))
    .slice(0, 5);

  const targetProgress = Math.min(
    Math.round((Number(summary.totalRevenue) / (config.monthlyTarget || 1)) * 100),
    100
  );

  const catColors = ['bg-blue-600', 'bg-sky-500', 'bg-indigo-500', 'bg-emerald-500', 'bg-amber-500'];

  return (
    <div className="space-y-6">
      {/* Admin Popup Customizer Modal */}
      <DashboardConfigModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        config={config}
        onUpdateConfig={updateConfig}
      />

      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500 font-medium">
          Overview of your business sales performance, credit balances, and stock health
        </p>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              setLoading(true);
              fetchDashboardData();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync Data
          </button>

          {user?.role === 'ADMIN' && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 hover:border-blue-500 hover:text-blue-600 text-xs font-semibold transition cursor-pointer shadow-xs"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600" />
              Customize Widgets
            </button>
          )}
        </div>
      </div>

      {/* Top Row: Valuation Card + 3x2 KPI Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-4 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-1 rounded-md bg-blue-50 text-blue-600 text-xs font-semibold">
                Inventory Valuation
              </span>
              <span className="text-xs text-slate-400 font-medium">
                {summary.totalProducts} Active SKUs
              </span>
            </div>

            <p className="text-xs text-slate-500 mt-4">Total Warehouse Stock Value</p>
            <p className="text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
              LKR {totalInventoryValue.toLocaleString()}
            </p>

            <div className="mt-5 pt-4 border-t border-slate-100">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-slate-600 font-medium">Monthly Revenue Goal</span>
                <span className="font-bold text-blue-600">{targetProgress}%</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all duration-500"
                  style={{ width: `${targetProgress}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1.5">
                Target: LKR {Number(config.monthlyTarget).toLocaleString()}
              </p>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-3">
            <button
              onClick={() => navigate('/inventory')}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition cursor-pointer shadow-xs"
            >
              Manage Inventory →
            </button>
            <button
              onClick={() => navigate('/pos')}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold px-4 py-2.5 rounded-xl transition cursor-pointer"
            >
              Open POS
            </button>
          </div>
        </div>

        {/* 3x2 KPI Grid (Includes Customer Credit Due & Supplier Payables) */}
        <div className="xl:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex items-start justify-between">
            <div>
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Total Revenue
              </p>
              <h3 className="text-xl font-bold text-slate-900 mt-2">
                LKR {Number(summary.totalRevenue).toLocaleString()}
              </h3>
              <p className="text-[11px] text-emerald-600 font-medium mt-2 flex items-center gap-1">
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>{summary.totalInvoices} invoices</span>
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex items-start justify-between">
            <div>
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Estimated Profit
              </p>
              <h3 className="text-xl font-bold text-slate-900 mt-2">
                LKR {Number(summary.estimatedProfit).toLocaleString()}
              </h3>
              <p className="text-[11px] text-emerald-600 font-medium mt-2 flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Cash: LKR {cashInHand.toLocaleString()}</span>
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>

          <div
            onClick={() => navigate('/customers')}
            className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex items-start justify-between hover:border-rose-300 transition cursor-pointer"
          >
            <div>
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Customer Credit Due
              </p>
              <h3 className="text-xl font-bold text-rose-600 mt-2">
                LKR {totalCustomerCredit.toLocaleString()}
              </h3>
              <p className="text-[11px] text-slate-500 font-medium mt-2">
                {topCreditCustomers.length} customer(s) owing
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
          </div>

          <div
            onClick={() => navigate('/suppliers')}
            className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex items-start justify-between hover:border-indigo-300 transition cursor-pointer"
          >
            <div>
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Supplier Payables
              </p>
              <h3 className="text-xl font-bold text-slate-900 mt-2">
                LKR {totalSupplierPayable.toLocaleString()}
              </h3>
              <p className="text-[11px] text-slate-500 mt-2">
                {suppliers.length} registered suppliers
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex items-start justify-between">
            <div>
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Active Catalog
              </p>
              <h3 className="text-xl font-bold text-slate-900 mt-2">
                {summary.totalProducts} Products
              </h3>
              <p className="text-[11px] text-slate-500 mt-2">Tracked in StockLedger</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
              <Package className="w-5 h-5" />
            </div>
          </div>

          <div
            onClick={() => navigate('/inventory')}
            className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex items-start justify-between hover:border-amber-300 transition cursor-pointer"
          >
            <div>
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Low Stock Alerts
              </p>
              <h3 className="text-xl font-bold text-amber-600 mt-2">
                {summary.lowStockCount} Items
              </h3>
              <p className="text-[11px] text-amber-600 font-medium mt-2 flex items-center gap-1">
                <ArrowDownRight className="w-3.5 h-3.5" />
                <span>Requires restocking</span>
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row: SalesPeak Smooth Area Chart + Donut Ring Chart */}
      {(config.showRevenueChart || config.showStockDonut) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {config.showRevenueChart && (
            <div className={config.showStockDonut ? 'lg:col-span-7' : 'lg:col-span-12'}>
              <RevenueAreaChart invoices={invoices} />
            </div>
          )}

          {config.showStockDonut && (
            <div className={config.showRevenueChart ? 'lg:col-span-5' : 'lg:col-span-12'}>
              <StockDonutChart products={products} onOpenPOS={() => navigate('/pos')} />
            </div>
          )}
        </div>
      )}

      {/* New Row: Sales vs. Expenses Summary + Customer Credit Receivables */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Wallet className="w-4 h-4 text-blue-600" />
                <span>Sales vs. Expenses &amp; Cash Flow</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Live net revenue, operating expenses, and Master Cash Book balance
              </p>
            </div>
            <button
              onClick={() => navigate('/reports')}
              className="text-xs text-blue-600 hover:underline font-semibold cursor-pointer"
            >
              Cash Book &amp; P&amp;L →
            </button>
          </div>

          <div className="space-y-3.5 pt-1">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-slate-700">Net Sales Revenue</span>
                <span className="font-bold text-blue-600">LKR {netRevenue.toLocaleString()}</span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full"
                  style={{ width: `${Math.round((netRevenue / maxFinBar) * 100)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-slate-700">Operating Expenses</span>
                <span className="font-bold text-rose-600">
                  LKR {totalExpenses.toLocaleString()}
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-rose-500 rounded-full"
                  style={{ width: `${Math.round((totalExpenses / maxFinBar) * 100)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-slate-700">Master Cash in Hand</span>
                <span className="font-bold text-emerald-600">
                  LKR {cashInHand.toLocaleString()}
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full"
                  style={{ width: `${Math.max(Math.round((cashInHand / maxFinBar) * 100), 0)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-rose-600" />
                  <span>Customer Credit Receivables</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Pending customer credit balances</p>
              </div>
              <button
                onClick={() => navigate('/customers')}
                className="text-xs text-blue-600 hover:underline font-semibold cursor-pointer"
              >
                Collect Due →
              </button>
            </div>

            <div className="space-y-2.5">
              {topCreditCustomers.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">
                  No unpaid customer credit balances.
                </p>
              ) : (
                topCreditCustomers.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-rose-50/50 border border-rose-100"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">{c.name}</p>
                      <p className="text-[11px] text-slate-500">{c.phone || 'No phone'}</p>
                    </div>
                    <span className="text-xs font-extrabold text-rose-600">
                      LKR {Number(c.creditBalance).toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Sales Breakdown Row: Sales by Category + Top Selling Products */}
      {(config.showCategoryBreakdown || config.showTopProducts) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {config.showCategoryBreakdown && (
            <div
              className={`${
                config.showTopProducts ? 'lg:col-span-6' : 'lg:col-span-12'
              } bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm`}
            >
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <PieChart className="w-4 h-4 text-blue-600" />
                <span>Sales by Category</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 mb-5">
                Revenue distribution across product categories
              </p>

              <div className="space-y-4">
                {categoryBreakdown.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">
                    Complete a sale in POS to see category performance.
                  </p>
                ) : (
                  categoryBreakdown.map((cat, idx) => (
                    <div key={cat.name} className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-slate-800">{cat.name}</span>
                        <span className="text-slate-600">
                          LKR {cat.revenue.toLocaleString()} ({cat.percentage}%)
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${catColors[idx % catColors.length]}`}
                          style={{ width: `${cat.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {config.showTopProducts && (
            <div
              className={`${
                config.showCategoryBreakdown ? 'lg:col-span-6' : 'lg:col-span-12'
              } bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm`}
            >
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-500" />
                <span>Top Selling Products</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 mb-5">
                Best-performing items by generated revenue
              </p>

              <div className="space-y-2.5">
                {topSellingProducts.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">
                    No sales recorded yet.
                  </p>
                ) : (
                  topSellingProducts.map((item, idx) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between p-3 rounded-xl bg-slate-50/80 border border-slate-100"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">{item.name}</p>
                          <p className="text-[11px] text-slate-500">{item.qty} units sold</p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-slate-900">
                        LKR {item.revenue.toLocaleString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Stock Monitor Table (Sorted by Lowest Stock First) */}
      {config.showStockMonitor && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Inventory Stock Monitor</h3>
              <p className="text-xs text-slate-500">
                Lowest stock items prioritized against reorder thresholds
              </p>
            </div>
            <button
              onClick={() => navigate('/inventory')}
              className="text-xs text-blue-600 hover:underline font-semibold cursor-pointer"
            >
              Manage Stock →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-100">
                  <th className="py-3 px-6">Product</th>
                  <th className="py-3 px-4">SKU</th>
                  <th className="py-3 px-4">Current Stock</th>
                  <th className="py-3 px-6 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {sortedStockProducts.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-6 font-medium text-slate-900">{item.name}</td>
                    <td className="py-3.5 px-4 text-xs font-mono text-slate-500">{item.sku}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800">
                      {item.currentStock} units
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      {item.currentStock === 0 ? (
                        <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-600">
                          Out of Stock
                        </span>
                      ) : item.lowStockAlert ? (
                        <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-600">
                          Low Stock
                        </span>
                      ) : (
                        <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-600">
                          In Stock
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Audit Logs */}
      {config.showAuditLogs && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm">
          <h3 className="font-bold text-slate-900 text-sm mb-4">Recent Audit &amp; Stock Activities</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {(stats?.recentLogs || []).slice(0, 6).map((log) => (
              <div
                key={log.id}
                className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-100 flex items-start gap-3"
              >
                <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-800 truncate">{log.action}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    By {log.user?.name || 'System'} •{' '}
                    {new Date(log.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}