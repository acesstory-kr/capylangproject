const svgProps = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  'aria-hidden': true,
  focusable: 'false',
} as const;

export const PlayIcon = () => (
  <svg {...svgProps}>
    <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
  </svg>
);
export const StopIcon = () => (
  <svg {...svgProps}>
    <rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor" />
  </svg>
);
export const RepeatIcon = () => (
  <svg {...svgProps}>
    <path
      d="M4 12a8 8 0 0 1 13.7-5.6M20 12a8 8 0 0 1-13.7 5.6M17.7 3.5v3.1h-3.1M6.3 20.5v-3.1h3.1"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
