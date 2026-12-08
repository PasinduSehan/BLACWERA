import { X, Check, SlidersHorizontal } from 'lucide-react';

export default function DashboardConfigModal({ isOpen, onClose, config, onUpdateConfig }) {
  if (!isOpen) return null;

  const widgets = [
    { key: 'showRevenueChart', label: 'Revenue Over Time Chart' },
    { key: 'showStockDonut', label: 'Inventory Stock Donut' },
    { key: 'showCategoryBreakdown', label: 'Sales by Category' },
    { key: 'showTopProducts', label: 'Top Selling Products' },
    { key: 'showStockMonitor', label: 'Stock Monitor Table' },
    { key: 'showAuditLogs', label: 'Audit & Activity Trail' }
  ];

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Customize Dashboard</h3>
              <p className="text-xs text-slate-500">Configure revenue goals & visible modules</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-5 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Monthly Revenue Goal (LKR)
            </label>
            <input
              type="number"
              value={config.monthlyTarget}
              onChange={(e) => onUpdateConfig('monthlyTarget', Number(e.target.value))}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:border-blue-600 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2.5">
              Visible Dashboard Widgets
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {widgets.map((w) => {
                const active = config[w.key];
                return (
                  <button
                    key={w.key}
                    type="button"
                    onClick={() => onUpdateConfig(w.key, !active)}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      active
                        ? 'bg-blue-50/80 border-blue-200 text-blue-700'
                        : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                    }`}
                  >
                    <span>{w.label}</span>
                    {active && <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs transition cursor-pointer"
          >
            Done & Save Layout
          </button>
        </div>
      </div>
    </div>
  );
}