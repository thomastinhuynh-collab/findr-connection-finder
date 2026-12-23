import fr from "@/i18n/locales/fr.json";

const lookup = (key: string): unknown =>
  key.split(".").reduce<unknown>(
    (node, part) => (node && typeof node === "object" ? (node as Record<string, unknown>)[part] : undefined),
    fr,
  );

/** Traduction française pour les tests : clés réelles, pluriels français (0 et 1 au singulier). */
export const frT = (key: string, vars?: Record<string, unknown>): string => {
  let value = lookup(key);
  if (typeof value !== "string" && typeof vars?.count === "number") {
    value = lookup(`${key}_${vars.count <= 1 ? "one" : "other"}`);
  }
  return typeof value === "string"
    ? value.replace(/\{\{(\w+)\}\}/g, (_, name) => String(vars?.[name] ?? ""))
    : key;
};
