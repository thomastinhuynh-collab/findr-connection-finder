const NNBSP = "\u202F"; // espace fine insécable
const EN_DASH = "\u2013";

const formatNumber = (value: number) =>
  Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, NNBSP);

/** Budget des cartes de recherche : « 50–100 € », « < 100 € », « > 50 € », sinon `undefinedLabel`. */
export const formatBudgetLabel = (
  min: number | null | undefined,
  max: number | null | undefined,
  undefinedLabel: string,
): string => {
  const hasMin = min !== null && min !== undefined;
  const hasMax = max !== null && max !== undefined;
  if (hasMin && hasMax) return `${formatNumber(min)}${EN_DASH}${formatNumber(max)}${NNBSP}€`;
  if (hasMax) return `< ${formatNumber(max)}${NNBSP}€`;
  if (hasMin) return `> ${formatNumber(min)}${NNBSP}€`;
  return undefinedLabel;
};
