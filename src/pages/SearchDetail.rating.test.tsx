import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import SearchDetail from "./SearchDetail";

const state = vi.hoisted(() => ({ summary: { average: null as number | null, total: 0 } }));

vi.mock("react-i18next", async () => {
  const { frT } = await import("@/test/frT");
  return { useTranslation: () => ({ t: frT, i18n: { language: "fr" } }), Trans: () => null };
});
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "findr-1" }, loading: false }) }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }), toast: vi.fn() }));
vi.mock("@/hooks/useStripeConnect", () => ({ useStripeConnect: () => ({ startOnboarding: vi.fn(), loading: false }) }));
vi.mock("@/hooks/useTranslatedContent", () => ({ useTranslatedContent: ({ title }: { title: string }) => ({ title, description: null }) }));
vi.mock("@/hooks/useFeatureFlags", () => ({ useFeatureFlags: () => ({}) }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: () => {} }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/FavoriteButton", () => ({ default: () => null }));
vi.mock("@/components/TranslationNotice", () => ({ default: () => null }));
vi.mock("@/integrations/supabase/client", () => {
  const search = { id: "s1", user_id: "buyr-1", title: "Veste", description: null, category: "mode", status: "active", created_at: "2026-12-01T10:00:00Z", image_urls: [], source_lang: "fr" };
  const from = (table: string) => {
    const one = table === "searches" ? search : table === "profiles" ? { full_name: "Marie Dupont" } : null;
    const builder: Record<string, unknown> = {
      single: () => Promise.resolve({ data: one, error: null }),
      maybeSingle: () => Promise.resolve({ data: one, error: null }),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(resolve),
    };
    for (const name of ["select", "eq", "neq", "or", "in", "order"]) builder[name] = () => builder;
    return builder;
  };
  return { supabase: { from, rpc: () => Promise.resolve({ data: [state.summary], error: null }) } };
});

afterEach(cleanup);

const open = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TooltipProvider>
        <MemoryRouter initialEntries={["/recherche/s1"]}>
          <Routes><Route path="/recherche/:id" element={<SearchDetail />} /></Routes>
        </MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );

describe("fiche d'une recherche : note du buyr", () => {
  it("sans avis : « Nouveau », avec un lien vers ses avis", async () => {
    state.summary = { average: null, total: 0 };
    open();
    const link = await screen.findAllByRole("link", { name: "Nouveau. Voir les avis" });
    expect(link[0]).toHaveAttribute("href", "/profil/buyr-1/evaluations");
  });

  it("avec avis : moyenne et nombre", async () => {
    state.summary = { average: 4.8, total: 23 };
    open();
    const links = await screen.findAllByRole("link", { name: "Note : 4,8 sur 5, 23 avis. Voir les avis" });
    expect(links[0]).toHaveTextContent("4,8(23)");
  });
});
