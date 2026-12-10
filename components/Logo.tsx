export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <g stroke="#ff8a7a" strokeWidth="1.6" strokeOpacity=".8">
        <line x1="9" y1="10" x2="23" y2="8" /><line x1="9" y1="10" x2="10" y2="23" /><line x1="23" y1="8" x2="23" y2="22" />
        <line x1="10" y1="23" x2="23" y2="22" /><line x1="9" y1="10" x2="23" y2="22" />
      </g>
      <circle cx="9" cy="10" r="4" fill="#fff" /><circle cx="23" cy="8" r="3.2" fill="#fff" />
      <circle cx="10" cy="23" r="3.2" fill="#fff" /><circle cx="23" cy="22" r="4.6" fill="#ff8a7a" />
    </svg>
  );
}
