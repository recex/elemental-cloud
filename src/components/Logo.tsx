export function Logo({ size = 38, text = true, light = false }: { size?: number; text?: boolean; light?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden>
        <defs>
          <linearGradient id="ecg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#22c55e" />
            <stop offset="1" stopColor="#facc15" />
          </linearGradient>
        </defs>
        <path d="M24 3l18 10.5v21L24 45 6 34.5v-21z" fill="url(#ecg)" />
        <path d="M17 15h14M17 24h10M17 33h14M17 15v18" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      </svg>
      {text && (
        <div className="leading-none">
          <div className={`font-display text-lg font-bold tracking-wide ${light ? 'text-white' : 'text-brand-900'}`}>ELEMENTAL</div>
          <div className="mt-1 text-[11px] font-semibold tracking-[0.35em] text-sun-400">CLOUD</div>
        </div>
      )}
    </div>
  );
}
