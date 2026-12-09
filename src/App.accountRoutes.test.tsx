import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import App from "./App";
import { readAuthDestination } from "@/lib/authRedirect";

const auth = vi.hoisted(() => ({ user: null as { id: string } | null, loading: false }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth, AuthProvider: ({ children }: any) => children }));
vi.mock("@/components/AuthModal", () => ({ default: () => null }));
vi.mock("@/components/Navbar", () => ({ default: () => null }));
vi.mock("@/components/MySpaceBottomBar", () => ({ default: () => null }));
vi.mock("@/components/VintageBackground", () => ({ default: () => null }));
vi.mock("@/components/BackButton", () => ({ default: () => null }));
vi.mock("@/components/ScrollToTop", () => ({ default: () => null }));
vi.mock("@/pages/Wallet", () => ({ default: () => <div data-testid="page-portefeuille" /> }));
vi.mock("@/pages/Favorites", () => ({ default: () => <div data-testid="page-favoris" /> }));
vi.mock("@/pages/Settings", () => ({ default: () => <div data-testid="page-parametres" /> }));

const PAGES = [["/portefeuille", "page-portefeuille"], ["/favoris", "page-favoris"], ["/parametres#adresse", "page-parametres"]] as const;
beforeEach(() => { localStorage.clear(); auth.user = null; auth.loading = false; });
afterEach(cleanup);

describe("pages du compte : accès protégé", () => {
  it.each(PAGES)("%s ne s'affiche pas sans connexion et garde la destination", (path, testId) => {
    window.history.pushState({}, "", path);
    render(<App />);
    expect(screen.queryByTestId(testId)).toBeNull();
    expect(readAuthDestination()).toBe(path);
  });
  it.each(PAGES)("%s s'affiche une fois connecté", async (path, testId) => {
    auth.user = { id: "u1" };
    window.history.pushState({}, "", path);
    render(<App />);
    expect(await screen.findByTestId(testId)).toBeTruthy();
  });
});
