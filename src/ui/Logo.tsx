/** FanFlow mark: two overlapping rounded shapes in the hero gradient. */
export function Logo({ size = 48 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" role="img" aria-label="FanFlow">
      <defs>
        <linearGradient id="ffg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FF8A9B" />
          <stop offset="1" stopColor="#FFB38A" />
        </linearGradient>
      </defs>
      <rect width="96" height="96" rx="26" fill="url(#ffg)" />
      <circle cx="38" cy="46" r="18" fill="#fff" fillOpacity=".92" />
      <circle cx="58" cy="50" r="18" fill="#fff" fillOpacity=".55" />
      <path d="M48 64c-6-4.5-12-9-12-15a6 6 0 0 1 12-1 6 6 0 0 1 12 1c0 6-6 10.5-12 15z" fill="#E5536B" />
    </svg>
  );
}
