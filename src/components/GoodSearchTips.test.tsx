import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import GoodSearchTips from "./GoodSearchTips";

const state = vi.hoisted(() => ({ count: 0 as number | null }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: async () => ({ count: state.count, error: null }),
      }),
    }),
  },
}));

vi.mock("react-i18next", async () => {
  const { frT } = await import("@/test/frT");
  return {
    useTranslation: () => ({ t: frT, i18n: { language: "fr", resolvedLanguage: "fr" } }),
    initReactI18next: { type: "3rdParty", init: () => {} },
  };
});

const renderTips = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <GoodSearchTips userId="u1" />
    </QueryClientProvider>,
  );

afterEach(cleanup);

describe("bloc « Une bonne recherche »", () => {
  it("affiche les trois conseils avant la première publication", async () => {
    state.count = 0;
    renderTips();

    await waitFor(() => expect(screen.getByText("Une bonne recherche")).toBeInTheDocument());
    expect(screen.getByText(/état que tu acceptes/)).toBeInTheDocument();
    expect(screen.getByText(/budget réaliste/)).toBeInTheDocument();
    expect(screen.getByText(/critères indispensables/)).toBeInTheDocument();
  });

  it("garde l'exemple replié jusqu'au clic", async () => {
    state.count = 0;
    renderTips();

    await waitFor(() => expect(screen.getByText("Une bonne recherche")).toBeInTheDocument());
    expect(screen.queryByText(/Veste en cuir oversize/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Voir un exemple rédigé" }));

    expect(await screen.findByText(/Veste en cuir oversize/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Masquer l’exemple" })).toBeInTheDocument();
  });

  it("ne s'affiche pas après une première recherche publiée", async () => {
    state.count = 1;
    const { container } = renderTips();

    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it("ne s'affiche pas tant que le nombre de recherches est inconnu", async () => {
    state.count = null;
    const { container } = renderTips();

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(container).toBeEmptyDOMElement();
  });
});
