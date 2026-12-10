import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AccountMenu from "./AccountMenu";
import MyAccount from "@/pages/MyAccount";
import { accountMenuEntries } from "@/lib/accountMenu";

const todo = vi.hoisted(() => ({ items: [] as { kind: string }[] }));
vi.mock("@/hooks/useAccountMenu", () => ({
  useAccountMenu: () => ({
    user: { id: "u1", email: "lea@example.com" },
    profile: { id: "u1", full_name: "Léa", avatar_url: null },
    entries: accountMenuEntries(todo.items),
    signOut: async () => {},
  }),
}));
vi.mock("@/components/Footer", () => ({ default: () => null }));

class RO { observe() {} unobserve() {} disconnect() {} }
(globalThis as any).ResizeObserver = (globalThis as any).ResizeObserver || RO;

afterEach(() => { cleanup(); todo.items = []; });
const hrefs = (els: HTMLElement[]) => els.map((a) => a.getAttribute("href"));
const ORDER = ["/mon-espace", "/commandes", "/favoris", "/gains", "/parametres"];

describe("menu déroulant du compte (ordinateur)", () => {
  it("bouton avatar nommé, entrées dans l'ordre puis Se déconnecter, sans pastille", () => {
    render(<MemoryRouter><AccountMenu defaultOpen /></MemoryRouter>);
    const items = screen.getAllByRole("menuitem");
    expect(hrefs(items.slice(0, 5))).toEqual(ORDER);
    expect(items).toHaveLength(6);
    expect(items[5].getAttribute("href")).toBeNull();
    expect(screen.queryAllByTestId("account-badge")).toHaveLength(0);
  });
  it("pastilles sur Mes gains et Paramètres selon les actions en attente", () => {
    todo.items = [{ kind: "stripe" }, { kind: "shipFrom" }];
    render(<MemoryRouter><AccountMenu defaultOpen /></MemoryRouter>);
    const items = screen.getAllByRole("menuitem");
    expect(within(items[3]).getByTestId("account-badge")).toBeTruthy();
    expect(within(items[4]).getByTestId("account-badge").textContent).toContain("1");
    expect(within(items[1]).queryByTestId("account-badge")).toBeNull();
    expect(within(items[2]).queryByTestId("account-badge")).toBeNull();
  });
});

describe("page /mon-compte (téléphone)", () => {
  it("profil, lignes dans l'ordre, Se déconnecter en dernier", () => {
    todo.items = [{ kind: "stripe" }];
    render(<MemoryRouter><MyAccount /></MemoryRouter>);
    expect(hrefs(screen.getAllByRole("link"))).toEqual(ORDER);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getAllByTestId("account-badge")).toHaveLength(1);
    for (const a of screen.getAllByRole("link").slice(1)) expect(a.className).toContain("min-h-14");
    // Une icône décorative par entrée, déconnexion comprise.
    const icons = screen.getAllByTestId("account-menu-icon");
    expect(icons).toHaveLength(5);
    for (const i of icons) expect(i.getAttribute("aria-hidden")).toBe("true");
  });
});
