import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Settings from "./Settings";

const todo = vi.hoisted(() => ({ items: [] as { kind: string }[] }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" }, loading: false }) }));
vi.mock("@/hooks/useMyProfile", () => ({ useMyProfile: () => ({ profile: { id: "p1", bio: null }, refetch: () => {} }) }));
vi.mock("@/components/TodoNowBlock", () => ({ useTodoItems: () => ({ items: todo.items }) }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/account/ProfileAbout", () => ({ default: () => <div data-testid="bloc-profil" /> }));
vi.mock("@/components/account/EditProfileDialog", () => ({ default: () => null }));
vi.mock("@/components/ShipFromCard", () => ({ default: () => <div data-testid="bloc-adresse" /> }));
vi.mock("@/components/MessageEmailPreference", () => ({ default: () => <div data-testid="bloc-notifications" /> }));
vi.mock("@/components/account/AccountDataSection", () => ({ default: () => <div data-testid="bloc-donnees" /> }));

const open = (path: string) => render(<MemoryRouter initialEntries={[path]}><Settings /></MemoryRouter>);
afterEach(() => { cleanup(); todo.items = []; });

describe("page Paramètres", () => {
  it("sans ancre : première rubrique, liste visible et contenu masqué sur téléphone", () => {
    open("/parametres");
    expect(screen.getByTestId("bloc-profil")).toBeTruthy();
    expect(screen.queryByTestId("bloc-adresse")).toBeNull();
    expect(screen.getByTestId("settings-profil").className).toContain("hidden md:block");
    expect(screen.getByRole("navigation").className).toBe("block");
  });
  it("#adresse ouvre l'adresse d'expédition, en pleine page sur téléphone", () => {
    open("/parametres#adresse");
    expect(screen.getByTestId("bloc-adresse")).toBeTruthy();
    expect(screen.queryByTestId("bloc-profil")).toBeNull();
    expect(screen.getByRole("navigation").className).toBe("hidden md:block");
    expect(screen.getAllByRole("link").some((a) => a.getAttribute("href") === "/parametres")).toBe(true);
  });
  it("#notifications et #profil ouvrent leur rubrique", () => {
    open("/parametres#notifications");
    expect(screen.getByTestId("bloc-notifications")).toBeTruthy();
    cleanup();
    open("/parametres#profil");
    expect(screen.getByTestId("bloc-profil")).toBeTruthy();
    expect(screen.getByRole("navigation").className).toBe("hidden md:block");
  });
  it("#donnees ouvre la rubrique des données", () => {
    open("/parametres#donnees");
    expect(screen.getByTestId("bloc-donnees")).toBeTruthy();
    expect(screen.queryByTestId("bloc-profil")).toBeNull();
  });
  it("adresse manquante : pastille dorée sur la rubrique", () => {
    todo.items = [{ kind: "shipFrom" }];
    open("/parametres");
    const link = screen.getAllByRole("link").find((a) => a.getAttribute("href") === "/parametres#adresse")!;
    expect(link.textContent).toContain("1");
    const other = screen.getAllByRole("link").find((a) => a.getAttribute("href") === "/parametres#notifications")!;
    expect(other.textContent).not.toContain("1");
  });
});
