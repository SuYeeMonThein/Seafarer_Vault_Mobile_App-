export const BRAND_BLUE = "#1D4F9E";

export function AnchorLogo({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-label="Anchor logo">
      <circle cx="50" cy="50" r="50" fill={BRAND_BLUE} />
      <circle cx="50" cy="27" r="9" fill="none" stroke="white" strokeWidth="5.5" />
      <rect x="33" y="37.5" width="34" height="6" rx="2.5" fill="white" />
      <rect x="47" y="37.5" width="6" height="39" rx="2" fill="white" />
      <path d="M 28 58 Q 28 78 47 81" fill="none" stroke="white" strokeWidth="6.5" strokeLinecap="round" />
      <path d="M 72 58 Q 72 78 53 81" fill="none" stroke="white" strokeWidth="6.5" strokeLinecap="round" />
      <path d="M20 53 L29 61 L34 51 Z" fill="white" />
      <path d="M80 53 L71 61 L66 51 Z" fill="white" />
    </svg>
  );
}
