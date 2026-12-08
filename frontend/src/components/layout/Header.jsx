import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { ShoppingCart, Bell, AlertTriangle, CheckCircle2 } from 'lucide-react';

export default function Header({ user }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState([]);
  const [showNotif, setShowNotif] = useState(false);

  useEffect(() => {
    api
      .get('/inventory/products')
      .then((res) => {
        const low = (res.data.products || []).filter((p) => p.lowStockAlert);
        setAlerts(low);
      })
      .catch(() => {});
  }, [location.pathname]);

  const titles = {
    '/dashboard': 'Executive Dashboard',
    '/inventory': 'Inventory & Product Variants',
    '/pos': 'Point of Sale (POS)',
    '/invoices': 'Sales Invoices & Receipts',
    '/returns': 'Customer Returns & Refunds',
    '/expenses': 'Business Operational Expenses',
    '/reports': 'Profit & Loss Analytics',
    '/settings': 'Profile & System Settings'
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200/80 px-6 sm:px-8 flex items-center justify-between sticky top-0 z-30 print:hidden">
      <h1 className="text-lg font-bold text-slate-900">
        {titles[location.pathname] || 'BLACWERA ERP'}
      </h1>

      <div className="flex items-center gap-3.5 relative">
        <button
          onClick={() => navigate('/pos')}
          className="hidden sm:inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition cursor-pointer shadow-xs"
        >
          <ShoppingCart className="w-3.5 h-3.5" />
          Quick POS
        </button>

        <button
          onClick={() => setShowNotif(!showNotif)}
          className="relative w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition cursor-pointer"
        >
          <Bell className="w-4 h-4" />
          {alerts.length > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
              {alerts.length}
            </span>
          )}
        </button>

        <button
          onClick={() => navigate('/settings')}
          className="flex items-center gap-2.5 pl-2 pr-3 py-1 rounded-full hover:bg-slate-100 transition cursor-pointer border border-slate-200/70"
        >
          <div className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold overflow-hidden flex items-center justify-center shrink-0">
            {user?.avatarUrl ? (
              <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover object-top" />
            ) : (
              user?.name?.charAt(0).toUpperCase()
            )}
          </div>
          <span className="hidden md:inline text-xs font-semibold text-slate-700">
            {user?.name}
          </span>
        </button>

        {showNotif && (
          <div className="absolute right-0 top-12 w-80 bg-white rounded-2xl shadow-xl border border-slate-200/80 p-4 z-50">
            <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-900">Stock Alerts</span>
              <span className="text-[10px] font-semibold text-blue-600">
                {alerts.length} Active
              </span>
            </div>

            {alerts.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                <span>All stock levels are healthy!</span>
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {alerts.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => {
                      setShowNotif(false);
                      navigate('/inventory');
                    }}
                    className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-100 flex items-start gap-2.5 cursor-pointer hover:bg-amber-100/70"
                  >
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-bold text-slate-800">{item.name}</p>
                      <p className="text-[11px] text-amber-700">
                        Only {item.currentStock} left (Reorder at {item.reorderLevel})
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
