import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import ProtectedRoute, { AuthCallback, AuthContinuation } from "./ProtectedRoute";
import { readAuthDestination } from "@/lib/authRedirect";

const auth = vi.hoisted(() => ({ user: null as { id: string; created_at?: string } | null, loading: false }));
const welcome = vi.hoisted(() => ({ needs: false, calls: 0 }));
vi.mock("@/lib/welcomeCheck", () => ({ needsWelcome: async () => { welcome.calls += 1; return welcome.needs; } }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth }));
vi.mock("@/components/AuthModal", () => ({ default: () => null }));

let requestedPath = "";
let mounts = 0;
function Destination() {
  const location = useLocation();
  requestedPath = `${location.pathname}${location.search}${location.hash}`;
  useState(() => { mounts += 1; });
  return null;
}
function Flow({ start }: { start: string }) {
  return <MemoryRouter initialEntries={[start]}><AuthContinuation /><Routes>
    <Route path="/transaction/:id" element={<ProtectedRoute><Destination /></ProtectedRoute>} />
    <Route path="/auth/callback" element={<AuthCallback />} />
    <Route path="/bienvenue" element={<Destination />} />
    <Route path="/" element={<Destination />} />
  </Routes></MemoryRouter>;
}
beforeEach(() => { localStorage.clear(); auth.user = null; auth.loading = false; mounts = 0; requestedPath = ""; welcome.needs = false; welcome.calls = 0; });
afterEach(cleanup);

describe("protected transaction authentication", () => {
  it("does not load transaction data without a session and resumes the exact requested path", async () => {
    const view = render(<Flow start="/transaction/123?source=email#suivi" />);
    expect(mounts).toBe(0);
    expect(readAuthDestination()).toBe("/transaction/123?source=email#suivi");
    auth.user = { id: "buyr" };
    view.rerender(<Flow start="/transaction/123?source=email#suivi" />);
    await waitFor(() => expect(requestedPath).toBe("/transaction/123?source=email#suivi"));
    expect(readAuthDestination()).toBeNull();
  });
  it("waits for session hydration without replacing a saved destination", () => {
    auth.loading = true;
    render(<Flow start="/transaction/123" />);
    expect(mounts).toBe(0);
    expect(readAuthDestination()).toBeNull();
  });
  it("resumes email confirmation or OAuth in a fresh browser from the callback URL", async () => {
    const view = render(<Flow start="/auth/callback?next=%2Ftransaction%2F456" />);
    expect(readAuthDestination()).toBe("/transaction/456");
    auth.user = { id: "buyr" };
    view.rerender(<Flow start="/auth/callback?next=%2Ftransaction%2F456" />);
    await waitFor(() => expect(requestedPath).toBe("/transaction/456"));
  });
});

describe("écran de bienvenue après la première connexion", () => {
  const fresh = () => new Date(Date.now() - 5 * 60_000).toISOString();
  const old = () => new Date(Date.now() - 30 * 24 * 3600_000).toISOString();
  const signIn = async (start: string, user: { id: string; created_at?: string }) => {
    const view = render(<Flow start={start} />);
    auth.user = user;
    view.rerender(<Flow start={start} />);
  };
  it("compte neuf sans objectif : /auth/callback mène à /bienvenue, destination mémorisée abandonnée", async () => {
    welcome.needs = true;
    await signIn("/auth/callback?next=%2Ftransaction%2F456", { id: "new", created_at: fresh() });
    await waitFor(() => expect(requestedPath).toBe("/bienvenue"));
    expect(readAuthDestination()).toBeNull();
  });
  it("compte neuf dont l'objectif est déjà rempli : reprise habituelle", async () => {
    welcome.needs = false;
    await signIn("/auth/callback?next=%2Ftransaction%2F456", { id: "new", created_at: fresh() });
    await waitFor(() => expect(requestedPath).toBe("/transaction/456"));
    expect(welcome.calls).toBe(1);
  });
  it("compte ancien : jamais redirigé, et le profil n'est même pas consulté", async () => {
    welcome.needs = true;
    await signIn("/auth/callback", { id: "old", created_at: old() });
    await waitFor(() => expect(requestedPath).toBe("/"));
    expect(welcome.calls).toBe(0);
  });
});
