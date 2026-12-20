export default function CircloLogo({ compact = false, light = false }) {
  return (
    <div className={`circlo-logo ${compact ? 'compact' : ''} ${light ? 'light' : ''}`}>
      <svg viewBox="0 0 48 48" role="img" aria-label="Circlo">
        <defs>
          <linearGradient id="circlo-gradient" x1="5" y1="5" x2="43" y2="43">
            <stop stopColor="#8b5cf6" />
            <stop offset="1" stopColor="#5b7cfa" />
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="20" fill="url(#circlo-gradient)" />
        <path
          d="M31 15.8a11 11 0 1 0 0 16.4"
          fill="none"
          stroke="white"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <circle cx="33.5" cy="14.5" r="3.4" fill="#61e6c7" stroke="#fff" strokeWidth="1.5" />
        <circle cx="33.5" cy="33.5" r="3.4" fill="#ffca6a" stroke="#fff" strokeWidth="1.5" />
      </svg>
      {!compact && (
        <span>
          <b>circlo</b>
          <small>community console</small>
        </span>
      )}
    </div>
  );
}
