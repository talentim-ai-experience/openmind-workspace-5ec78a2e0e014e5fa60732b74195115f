export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand">
      <svg aria-hidden="true" viewBox="0 0 40 40" fill="none">
        <path
          d="M20 5C7 5 5 17 10 23c3 4 7 2 10-3s7-7 10-3c5 6 3 18-10 18M20 5c13 0 15 12 10 18-3 4-7 2-10-3s-7-7-10-3c-5 6-3 18 10 18"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
      {!compact && (
        <span>
          OpenMind<span className="brand-period">.</span>
        </span>
      )}
    </span>
  );
}
