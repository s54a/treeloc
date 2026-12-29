export function BrandMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#0c1016" />
      <rect
        x="0.75"
        y="0.75"
        width="30.5"
        height="30.5"
        rx="6.25"
        stroke="#2a3647"
        strokeWidth="1.5"
      />
      <path
        d="M9 8v15a2 2 0 0 0 2 2h4"
        stroke="#39d0d8"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9 14h6"
        stroke="#39d0d8"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <rect x="18" y="8" width="6" height="2.4" rx="1.2" fill="#4ad295" />
      <rect x="18" y="12.8" width="8" height="2.4" rx="1.2" fill="#f0b849" />
      <rect x="18" y="17.6" width="5" height="2.4" rx="1.2" fill="#4ad295" />
      <rect x="18" y="22.4" width="9" height="2.4" rx="1.2" fill="#f06565" />
    </svg>
  );
}
