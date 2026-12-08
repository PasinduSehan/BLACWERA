import { ShoppingCart } from 'lucide-react';

export default function StockDonutChart({ products, onOpenPOS }) {
  const inStockCount = products.filter((p) => p.currentStock > p.reorderLevel).length;
  const lowStockCount = products.filter(
    (p) => p.currentStock > 0 && p.currentStock <= p.reorderLevel
  ).length;
  const outOfStockCount = products.filter((p) => p.currentStock === 0).length;
  const totalProd = products.length || 1;

  const inStockPct = Math.round((inStockCount / totalProd) * 100);
  const lowStockPct = Math.round((lowStockCount / totalProd) * 100);

  return (
    <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between">
      <div>
        <h3 className="font-bold text-slate-900 text-sm">Inventory Stock Status</h3>
        <p className="text-xs text-slate-500 mt-0.5">Real-time warehouse health distribution</p>
      </div>

      <div className="flex items-center justify-around my-6">
        <div
          className="w-36 h-36 rounded-full flex items-center justify-center relative shadow-xs"
          style={{
            background: `conic-gradient(#10B981 0% ${inStockPct}%, #F59E0B ${inStockPct}% ${
              inStockPct + lowStockPct
            }%, #EF4444 ${inStockPct + lowStockPct}% 100%)`
          }}
        >
          <div className="w-24 h-24 rounded-full bg-white flex flex-col items-center justify-center shadow-inner">
            <span className="text-xl font-extrabold text-slate-900">{products.length}</span>
            <span className="text-[10px] font-semibold text-slate-400 uppercase">Total SKUs</span>
          </div>
        </div>

        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between gap-6">
            <span className="flex items-center gap-2 text-slate-600 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Healthy Stock
            </span>
            <span className="font-bold text-slate-900">{inStockCount}</span>
          </div>
          <div className="flex items-center justify-between gap-6">
            <span className="flex items-center gap-2 text-slate-600 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              Low Stock
            </span>
            <span className="font-bold text-slate-900">{lowStockCount}</span>
          </div>
          <div className="flex items-center justify-between gap-6">
            <span className="flex items-center gap-2 text-slate-600 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
              Out of Stock
            </span>
            <span className="font-bold text-slate-900">{outOfStockCount}</span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
        <span>StockLedger Sync: Active</span>
        <button
          onClick={onOpenPOS}
          className="text-blue-600 font-semibold hover:underline flex items-center gap-1 cursor-pointer"
        >
          <ShoppingCart className="w-3.5 h-3.5" />
          New Sale
        </button>
      </div>
    </div>
  );
}