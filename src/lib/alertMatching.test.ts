import { describe, expect, it } from "vitest";
import { alertMatchesSearch, keywordMatches, searchesForAlerts } from "./alertMatching";
import * as shared from "../../supabase/functions/_shared/alertMatching";

const search = (over: Partial<shared.SearchCandidate> = {}): shared.SearchCandidate => ({
  id: "s1",
  title: "Montre vintage Omega",
  description: "Cuir marron, 38 mm",
  category: "Mode & Maroquinerie",
  subcategory: "Vestes & Manteaux",
  user_id: "owner",
  ...over,
});

const alert = (over: Partial<shared.AlertTarget> = {}): shared.AlertTarget => ({
  keyword: null,
  category: null,
  subcategory: null,
  ...over,
});

describe("alertMatchesSearch", () => {
  it("motive le mot-clé dans le titre et la description, sans tenir compte de la casse", () => {
    expect(alertMatchesSearch(alert({ keyword: "montre" }), search())).toBe(true);
    expect(alertMatchesSearch(alert({ keyword: "OMEGA" }), search())).toBe(true);
    expect(alertMatchesSearch(alert({ keyword: "cuir" }), search())).toBe(true);
    expect(alertMatchesSearch(alert({ keyword: "vanneau" }), search())).toBe(false);
    expect(keywordMatches("  montre  ", search())).toBe(true);
  });

  it("motive la catégorie seule sur toute la catégorie", () => {
    expect(alertMatchesSearch(alert({ category: "Mode & Maroquinerie" }), search())).toBe(true);
    expect(alertMatchesSearch(alert({ category: "Livres & BD" }), search())).toBe(false);
  });

  it("motive les deux ensemble : la recherche doit satisfaire le mot-clé et la catégorie", () => {
    const both = alert({ keyword: "montre", category: "Mode & Maroquinerie" });
    expect(alertMatchesSearch(both, search())).toBe(true);
    expect(alertMatchesSearch(both, search({ category: "Livres & BD" }))).toBe(false);
    expect(alertMatchesSearch(both, search({ title: "Veste en cuir", description: null }))).toBe(false);
  });

  it("ajoute la sous-catégorie à sa catégorie", () => {
    expect(alertMatchesSearch(alert({ category: "Mode & Maroquinerie", subcategory: "Vestes & Manteaux" }), search())).toBe(true);
    expect(alertMatchesSearch(alert({ category: "Mode & Maroquinerie", subcategory: "Chaussures" }), search())).toBe(false);
  });

  it("ne motive rien quand l'alerte n'a aucun critère", () => {
    expect(alertMatchesSearch(alert(), search())).toBe(false);
    expect(alertMatchesSearch(alert({ keyword: "   " }), search())).toBe(false);
  });
});

describe("searchesForAlerts", () => {
  const searches = [
    search({ id: "s1" }),
    search({ id: "s2", title: "Veste en cuir" }),
    search({ id: "s3", category: "Livres & BD", title: "Manga", description: null }),
  ];

  it("regroupe sans doublon et sans les recherches du destinataire", () => {
    const matches = searchesForAlerts(
      [alert({ keyword: "cuir" }), alert({ category: "Mode & Maroquinerie" })],
      searches,
      "someone-else",
    );
    expect(matches.map((s) => s.id)).toEqual(["s1", "s2"]);
  });

  it("écarte les recherches publiées par le destinataire lui-même", () => {
    const matches = searchesForAlerts([alert({ keyword: "montre" })], [search({ user_id: "owner" })], "owner");
    expect(matches).toEqual([]);
  });
});

describe("miroir server / browser", () => {
  it("les deux copies donnent le même résultat", () => {
    const cases: Array<[shared.AlertTarget, shared.SearchCandidate]> = [
      [alert({ keyword: "montre" }), search()],
      [alert({ category: "Livres & BD" }), search()],
      [alert({ keyword: "montre", category: "Mode & Maroquinerie" }), search()],
      [alert({ category: "Mode & Maroquinerie", subcategory: "Chaussures" }), search()],
      [alert(), search()],
    ];
    for (const [a, s] of cases) {
      expect(alertMatchesSearch(a, s)).toBe(shared.alertMatchesSearch(a, s));
    }
    const alerts = [alert({ keyword: "cuir" })];
    expect(searchesForAlerts(alerts, [search()], "owner")).toEqual(shared.searchesForAlerts(alerts, [search()], "owner"));
  });
});
