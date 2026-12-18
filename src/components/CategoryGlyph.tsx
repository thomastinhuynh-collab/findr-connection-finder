import type { CSSProperties } from "react";
import CategoryIcon from "@/components/CategoryIcon";

interface CategoryGlyphProps {
  slug: string;
  size?: number;
  className?: string;
  style?: CSSProperties;
}

/** Relais vers `CategoryIcon` : une seule source pour les icônes de catégorie. */
const CategoryGlyph = ({ slug, size = 14, className, style }: CategoryGlyphProps) => (
  <CategoryIcon slug={slug} size={size} className={className} style={style} />
);

export default CategoryGlyph;
