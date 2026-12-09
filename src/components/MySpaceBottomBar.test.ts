import { describe, it, expect } from "vitest";
import { BOTTOM_BAR_ITEMS, bottomBarHref, bottomBarActive, bottomBarHidden } from "./MySpaceBottomBar";

describe("barre du bas du téléphone", () => {
  it("Accueil · Poster · Messagerie · Profil", () => {
    expect(BOTTOM_BAR_ITEMS).toEqual(["accueil", "poster", "messagerie", "compte"]);
    expect(bottomBarHref("accueil")).toBe("/");
    expect(bottomBarHref("poster")).toBe("/poster");
    expect(bottomBarHref("compte")).toBe("/mon-compte");
  });
  it("onglet actif et masquage en conversation", () => {
    for (const path of ["/mon-compte", "/mon-espace", "/gains", "/favoris", "/parametres"]) expect(bottomBarActive(path)).toBe("compte");
    expect(bottomBarActive("/")).toBe("accueil");
    expect(bottomBarActive("/recherches")).toBeNull();
    expect(bottomBarHidden("/messagerie/abc")).toBe(true);
    expect(bottomBarHidden("/messagerie")).toBe(false);
  });
});
