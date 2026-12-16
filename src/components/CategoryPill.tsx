import { BookOpen, Camera, Disc3, Gem, Lamp, ShoppingBag, Sparkles, Tag, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CATEGORIES } from "@/lib/categories";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  "Mode & Maroquinerie": ShoppingBag,
  "Pop Culture & TCG": Sparkles,
  "Livres & BD": BookOpen,
  "Vinyles & Musique": Disc3,
  "Photo & Électronique": Camera,
  "Bijoux & Accessoires": Gem,
  "Déco & Mobilier": Lamp,
};

/** Category chip shown under a search title; the label wraps on whole words and is never cut. */
const CategoryPill = ({ category, className }: { category: string; className?: string }) => {
  const { t } = useTranslation();
  const index = CATEGORIES.findIndex((c) => c.slug === category || c.name === category);
  const label = index >= 0 ? t(`categoryNav.categories.c${index + 1}.name`) : category;
  const Icon = ICONS[CATEGORIES[index]?.slug ?? ""] ?? Tag;
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-start gap-1.5 rounded-full border border-accent/40 bg-accent/15 px-2.5 py-1 text-[11px] font-medium leading-4 text-primary",
        className,
      )}
    >
      <Icon aria-hidden="true" className="mt-px h-3.5 w-3.5 shrink-0 text-primary" />
      <span className="min-w-0 break-normal [overflow-wrap:normal] [hyphens:none]">{label}</span>
    </span>
  );
};

export default CategoryPill;
