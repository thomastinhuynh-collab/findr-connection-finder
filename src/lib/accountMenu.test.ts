import { describe, it, expect } from "vitest";
import { accountMenuEntries, isAccountAreaPath } from "./accountMenu";

describe("menu du compte", () => {
  it("entrées dans l'ordre, sans pastille quand rien n'attend", () => {
    const e = accountMenuEntries([]);
    expect(e.map((x) => x.key)).toEqual(["commandes", "favoris", "gains", "parametres"]);
    expect(e.map((x) => x.href)).toEqual(["/commandes", "/favoris", "/gains", "/parametres"]);
    expect(e.every((x) => x.badge === null)).toBe(true);
    expect(accountMenuEntries(null).every((x) => x.badge === null)).toBe(true);
  });
  it("« À terminer » sur Mes gains seulement avec l'action Stripe", () => {
    const e = accountMenuEntries([{ kind: "stripe" }, { kind: "message" }]);
    expect(e.find((x) => x.key === "gains")?.badge).toBe("todo");
    expect(e.find((x) => x.key === "parametres")?.badge).toBeNull();
  });
  it("« 1 » sur Paramètres seulement avec l'adresse d'expédition à renseigner", () => {
    const e = accountMenuEntries([{ kind: "shipFrom" }]);
    expect(e.find((x) => x.key === "parametres")?.badge).toBe(1);
    expect(e.find((x) => x.key === "gains")?.badge).toBeNull();
  });
  it("pages rattachées à l'onglet Profil", () => {
    for (const p of ["/mon-compte", "/mon-espace", "/commandes", "/gains", "/favoris", "/parametres"]) expect(isAccountAreaPath(p)).toBe(true);
    expect(isAccountAreaPath("/recherches")).toBe(false);
    expect(isAccountAreaPath("/gainsx")).toBe(false);
  });
});
