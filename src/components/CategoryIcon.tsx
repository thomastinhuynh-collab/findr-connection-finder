import type { CSSProperties, ReactNode } from "react";

/** Icônes de catégorie au trait (même épaisseur pour toutes), indexées par slug de `CATEGORIES`. */
const ICONS: Record<string, ReactNode> = {
  "Mode & Maroquinerie": (
    <>
      <path d="m4.126 15.367l6.002-3.377A3.7 3.7 0 0 1 12 11.5a3.7 3.7 0 0 1 1.872.49l6.002 3.377a2.208 2.208 0 0 1-1.082 4.133H5.208a2.208 2.208 0 0 1-1.082-4.133" />
      <path d="M10 6.405c0-1.052.895-1.905 2-1.905s2 .853 2 1.905c0 .72-.42 1.346-1.038 1.67c-.489.256-.962.682-.962 1.235v2.19" />
    </>
  ),
  "Pop Culture & TCG": (
    <>
      <path d="M11.6 5.6V4.6a1.6 1.6 0 0 1 1.6-1.6h4.8a1.6 1.6 0 0 1 1.6 1.6v8a1.6 1.6 0 0 1-1.6 1.6H13.4" />
      <rect x="13.4" y="4.8" width="4.4" height="3.4" rx=".6" />
      <rect x="3.6" y="5.6" width="9.8" height="15.6" rx="1.9" />
      <rect x="5.4" y="7.6" width="6.2" height="4.8" rx=".8" />
      <path d="M7.2 15.6v2.6M5.9 16.9h2.6" />
    </>
  ),
  "Livres & BD": (
    <>
      <path d="M15.5 7h-7m3.999 4h-4M20 22H6a2 2 0 0 1-2-2m0 0a2 2 0 0 1 2-2h14V6c0-1.886 0-2.828-.586-3.414S17.886 2 16 2h-6c-2.828 0-4.243 0-5.121.879C4 3.757 4 5.172 4 8z" />
      <path d="M19.5 18s-1 .763-1 2s1 2 1 2" />
    </>
  ),
  "Vinyles & Musique": (
    <>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="2" />
    </>
  ),
  "Photo & Électronique": (
    <>
      <path d="M12.697 3.5h-1.394c-.715 0-1.072 0-1.392.112a2 2 0 0 0-.545.292c-.271.204-.47.501-.866 1.096c-.203.305-.502.753-.621.879a2 2 0 0 1-1.106.591c-.17.03-.353.03-.72.03c-.98 0-1.47 0-1.87.113a3 3 0 0 0-2.07 2.07C2 9.083 2 9.573 2 10.553V14.5c0 2.828 0 4.243.879 5.121S5.172 20.5 8 20.5h8c2.829 0 4.243 0 5.122-.879C22 18.743 22 17.328 22 14.5v-3.946c0-.98 0-1.47-.113-1.871a3 3 0 0 0-2.07-2.07c-.4-.113-.89-.113-1.87-.113c-.366 0-.55 0-.72-.03a2 2 0 0 1-1.105-.591c-.12-.126-.419-.574-.622-.879c-.396-.595-.594-.892-.865-1.096a2 2 0 0 0-.545-.292c-.32-.112-.678-.112-1.393-.112" />
      <path d="M16 13a4 4 0 1 1-8 0a4 4 0 0 1 8 0" />
      <path d="M19.125 9.5H19m.25 0a.25.25 0 1 1-.5 0a.25.25 0 0 1 .5 0Z" />
    </>
  ),
  "Bijoux & Accessoires": (
    <path d="M10 8h4M8.823 3h6.354c1.357 0 2.036 0 2.63.28l.024.01c.592.285 1.027.813 1.896 1.87C21.24 7 21.997 7.92 22 9.008v.041c-.012 1.087-.775 2.002-2.302 3.831l-4.67 5.594C13.624 20.158 12.92 21 12 21s-1.623-.842-3.029-2.526L4.302 12.88C2.775 11.05 2.012 10.136 2 9.05v-.042c.003-1.087.76-2.007 2.274-3.848c.868-1.057 1.303-1.585 1.895-1.87l.023-.01C6.787 3 7.466 3 8.822 3" />
  ),
  "Déco & Mobilier": (
    <>
      <path d="M4.5 19.5V21m15-1.5V21M2 11.5v1.333c0 2.493 0 3.739.536 4.667A4 4 0 0 0 4 18.964c.928.536 2.174.536 4.667.536h6.666c2.493 0 3.739 0 4.667-.536a4 4 0 0 0 1.464-1.464c.536-.928.536-2.174.536-4.667V11.5a2 2 0 1 0-4 0v2c0 .943 0 1.414-.293 1.707s-.764.293-1.707.293H8c-.943 0-1.414 0-1.707-.293S6 14.443 6 13.5v-2a2 2 0 1 0-4 0" />
      <path d="M6 12V9c0-2.828 0-4.243.879-5.121C7.757 3 9.172 3 12 3s4.243 0 5.121.879C18 4.757 18 6.172 18 9v3" />
    </>
  ),
};

/** Vrai si la catégorie a une icône ; sinon la rangée catégorie s'affiche sans le rond. */
export const hasCategoryIcon = (slug?: string | null) => !!slug && slug in ICONS;

interface CategoryIconProps {
  slug?: string | null;
  size?: number;
  className?: string;
  style?: CSSProperties;
}

const CategoryIcon = ({ slug, size = 24, className, style }: CategoryIconProps) => {
  const icon = slug ? ICONS[slug] : undefined;
  if (!icon) return null;
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
      style={{ flexShrink: 0, ...style }}
    >
      {icon}
    </svg>
  );
};

export default CategoryIcon;
