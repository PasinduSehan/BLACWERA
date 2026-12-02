export default function BlacweraLogo({ size = 40, lightText = false }) {
  return (
    <div className="inline-flex items-center gap-3 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-sm"
      >
        <defs>
          <linearGradient id="bwTop" x1="8" y1="4" x2="40" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
          <linearGradient id="bwLeft" x1="6" y1="14" x2="24" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1D4ED8" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </linearGradient>
          <linearGradient id="bwRight" x1="24" y1="22" x2="42" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0EA5E9" />
            <stop offset="100%" stopColor="#0284C7" />
          </linearGradient>
        </defs>
        {/* Top Face */}
        <path d="M24 4L41 13.8L24 23.6L7 13.8L24 4Z" fill="url(#bwTop)" />
        {/* Left Face */}
        <path d="M7 13.8L24 23.6V43.2L7 33.4V13.8Z" fill="url(#bwLeft)" />
        {/* Right Face */}
        <path d="M41 13.8L24 23.6V43.2L41 33.4V13.8Z" fill="url(#bwRight)" />
        {/* Inner White Accent Line */}
        <path
          d="M24 11L34 16.8L24 22.6L14 16.8L24 11Z"
          fill="white"
          fillOpacity="0.22"
        />
      </svg>

      <div className="text-left">
        <span
          className={`block font-extrabold tracking-tight leading-none ${
            size > 40 ? 'text-2xl' : 'text-xl'
          } ${lightText ? 'text-white' : 'text-slate-900'}`}
        >
          BLACWERA
        </span>
        <span
          className={`block text-[10px] font-semibold tracking-[0.2em] uppercase mt-1 ${
            lightText ? 'text-sky-300' : 'text-blue-600'
          }`}
        >
          Enterprise ERP
        </span>
      </div>
    </div>
  );
}