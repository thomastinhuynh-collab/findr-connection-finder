import { useTranslation } from "react-i18next";
import TranslatedContent from "@/components/TranslatedContent";
import CategoryIcon, { hasCategoryIcon } from "@/components/CategoryIcon";
import { getCategoryShortLabelKey } from "@/lib/categories";
import { getSearchCondition } from "@/lib/searchCondition";
import { formatBudgetLabel } from "@/lib/formatBudget";

interface SearchCardBodyProps {
  search: {
    id: string;
    title: string;
    category: string;
    budget_min: number | null;
    budget_max: number | null;
    source_lang?: string | null;
    description?: string | null;
    condition?: string | null;
  };
}

/** Bas des cartes de recherche (accueil et /recherches) : catégorie, titre, état souhaité, budget. Styles : `.search-card-*`. */
const SearchCardBody = ({ search }: SearchCardBodyProps) => {
  const { t } = useTranslation();
  const shortKey = getCategoryShortLabelKey(search.category);
  const condition = getSearchCondition(search);

  return (
    <div className="search-card-body flex flex-1 flex-col">
      <div className="search-card-category">
        {hasCategoryIcon(search.category) && (
          <span className="search-card-category-ring">
            <CategoryIcon slug={search.category} size={15} />
          </span>
        )}
        <span className="min-w-0 truncate">{shortKey ? t(shortKey) : search.category}</span>
      </div>

      <TranslatedContent type="search" id={search.id} title={search.title} sourceLang={search.source_lang}>
        {({ title }) => <h3 className="search-card-title mt-1 line-clamp-2 min-h-[46px] sm:min-h-[50px]">{title}</h3>}
      </TranslatedContent>

      <div className="mt-auto pt-[14px]">
        {condition && (
          <div className="search-card-row search-card-row--condition">
            <span className="search-card-row-label">
              <span className="sm:hidden">{t("card.conditionShort")}</span>
              <span className="hidden sm:inline">{t("card.conditionLabel")}</span>
            </span>
            <span className="search-card-condition-value">{t(`card.condition.${condition}`)}</span>
          </div>
        )}
        <div className={`search-card-row search-card-row--budget${condition ? "" : " search-card-row--first"}`}>
          <span className="search-card-row-label">{t("card.budget")}</span>
          <span className="search-card-budget-value">
            {formatBudgetLabel(search.budget_min, search.budget_max, t("card.budgetUndefined"))}
          </span>
        </div>
      </div>
    </div>
  );
};

export default SearchCardBody;
