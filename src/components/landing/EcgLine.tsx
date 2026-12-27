/** Декоративная ЭКГ-линия для героя: рисуется один раз, уважает prefers-reduced-motion. */
export function EcgLine({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1200 200"
      className={className}
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ecg-stroke" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#16a36a" stopOpacity="0" />
          <stop offset="22%" stopColor="#16a36a" />
          <stop offset="70%" stopColor="#5eead4" />
          <stop offset="100%" stopColor="#5eead4" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <path
        className="ecg-line"
        d="M0 110 L120 110 L150 104 L172 116 L200 110 L330 110 L350 98 L372 48 L394 168 L416 84 L436 110 L560 110 L586 106 L610 110 L720 110 L744 100 L762 62 L782 158 L804 92 L824 110 L960 110 L990 104 L1016 116 L1044 110 L1200 110"
        stroke="url(#ecg-stroke)"
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
