import { TrendingUp } from 'lucide-react';

export default function RevenueAreaChart({ invoices }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const dateKey = d.toISOString().split('T')[0];
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const revenue = invoices
      .filter((inv) => inv.createdAt?.startsWith(dateKey))
      .reduce((sum, inv) => sum + Number(inv.totalAmount), 0);
    return { dateKey, label, revenue };
  });

  const maxVal = Math.max(...days.map((d) => d.revenue), 5000);
  const width = 560;
  const height = 180;
  const padX = 24;
  const padY = 20;

  const points = days.map((d, idx) => {
    const x = padX + (idx * (width - padX * 2)) / (days.length - 1);
    const y = height - padY - (d.revenue / maxVal) * (height - padY * 2);
    return { x, y, ...d };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${
    height - padY
  } L ${points[0].x.toFixed(1)} ${height - padY} Z`;

  return (
    <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-blue-600" />
            <span>Revenue Performance Over Time</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">7-day sales trajectory across all POS terminals</p>
        </div>
        <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold">
          Daily
        </span>
      </div>

      <div className="w-full overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height + 24}`} className="w-full h-52 overflow-visible">
          <defs>
            <linearGradient id="revAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#2563EB" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Subtle Grid Lines */}
          {[0.25, 0.5, 0.75, 1].map((step) => {
            const yPos = height - padY - step * (height - padY * 2);
            return (
              <line
                key={step}
                x1={padX}
                y1={yPos}
                x2={width - padX}
                y2={yPos}
                stroke="#F1F5F9"
                strokeWidth="1.5"
              />
            );
          })}

          {/* Area Fill & Smooth Line */}
          <path d={areaPath} fill="url(#revAreaGrad)" />
          <path
            d={linePath}
            fill="none"
            stroke="#2563EB"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Data Nodes & Labels */}
          {points.map((p) => (
            <g key={p.dateKey} className="group">
              <circle
                cx={p.x}
                cy={p.y}
                r="4.5"
                fill="#FFFFFF"
                stroke="#2563EB"
                strokeWidth="2.5"
              />
              <text
                x={p.x}
                y={height + 14}
                textAnchor="middle"
                className="fill-slate-400 text-[11px] font-medium"
              >
                {p.label}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}