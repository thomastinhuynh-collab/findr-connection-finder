import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

const NAVY = "#1B2A4A";
const MUTED = "#9A8F84";
const GOLD = "#C9A84C";
const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9BB87]";

const TIP_KEYS = ["condition", "budget", "criteria"] as const;

/**
 * Bloc « Une bonne recherche » du formulaire de publication : trois conseils courts
 * et un exemple rédigé repliable. Disparaît dès qu'une recherche a déjà été publiée.
 */
const GoodSearchTips = ({ userId }: { userId: string }) => {
  const { t } = useTranslation();
  const [exampleOpen, setExampleOpen] = useState(false);

  const { data: searchCount } = useQuery({
    queryKey: ["good-search-tips-search-count", userId],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("searches")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId);
      if (error || typeof count !== "number") throw error ?? new Error("count");
      return count;
    },
    retry: false,
  });

  // Rien pendant le chargement, et plus rien dès qu'une recherche a déjà été publiée.
  if (searchCount !== 0) return null;

  return (
    <section
      aria-labelledby="good-search-tips-title"
      className="rounded-lg"
      style={{ backgroundColor: "#FDFAF5", border: "1.5px solid #E8E2D9", padding: "14px 16px" }}
    >
      <h2 id="good-search-tips-title" className="text-sm font-semibold" style={{ color: NAVY }}>
        {t("postSearch.tips.title")}
      </h2>

      <ul className="mt-2 space-y-1.5">
        {TIP_KEYS.map((key) => (
          <li key={key} className="flex gap-2 text-[13px] leading-relaxed" style={{ color: NAVY }}>
            <span aria-hidden="true" style={{ color: GOLD }}>
              —
            </span>
            <span>{t(`postSearch.tips.${key}`)}</span>
          </li>
        ))}
      </ul>

      <Collapsible open={exampleOpen} onOpenChange={setExampleOpen} className="mt-3">
        <CollapsibleTrigger
          type="button"
          className={`text-[13px] underline underline-offset-2 ${FOCUS}`}
          style={{ color: NAVY, background: "none", border: "none", padding: 0, cursor: "pointer" }}
        >
          {t(exampleOpen ? "postSearch.tips.exampleHide" : "postSearch.tips.exampleShow")}
        </CollapsibleTrigger>
        <CollapsibleContent>
          <p
            className="mt-2 text-[13px] leading-relaxed"
            style={{ color: MUTED, borderLeft: `2px solid ${GOLD}`, paddingLeft: "12px" }}
          >
            {t("postSearch.tips.example")}
          </p>
        </CollapsibleContent>
      </Collapsible>
    </section>
  );
};

export default GoodSearchTips;
