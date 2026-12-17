interface KestrelMarkProps {
  className?: string;
  size?: number;
}

/** The app mark: a kestrel in flight inside selection corners. Below 24px the corners drop out. */
export function KestrelMark({ size = 24, className }: KestrelMarkProps) {
  const small = size < 24;
  return (
    <svg
      aria-hidden="true"
      className={className}
      height={size}
      viewBox="0 0 64 64"
      width={size}
    >
      <rect fill="#1D2026" height="64" rx={small ? 14 : 16} width="64" />
      {small ? null : (
        <path
          d="M13 22V13h9 M42 13h9v9 M51 42v9h-9 M22 51h-9v-9"
          fill="none"
          stroke="#FFFFFF"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="3.5"
        />
      )}
      <path
        d={
          small
            ? "M10 38 Q21 25 32 33 Q43 25 54 38"
            : "M13 36 Q22.5 25.5 32 32.5 Q41.5 25.5 51 36"
        }
        fill="none"
        stroke="#FFFFFF"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={small ? 7 : 4.5}
      />
    </svg>
  );
}
