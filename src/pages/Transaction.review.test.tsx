import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import Transaction from "./Transaction";

const db = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));

vi.mock("@/integrations/supabase/client", () => {
  type Row = Record<string, unknown>;
  const from = (table: string) => {
    const filters: ((r: Row) => boolean)[] = [];
    const rows = () => (db.tables[table] ?? []).filter((r) => filters.every((f) => f(r)));
    const query = {
      select: () => query,
      eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), query),
      in: (c: string, v: unknown[]) => (filters.push((r) => v.includes(r[c])), query),
      maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: rows(), error: null }).then(resolve),
    };
    return query;
  };
  return { supabase: { from } };
});
vi.mock("@/hooks/useAuth", () => {
  const user = { id: "me" };
  return { useAuth: () => ({ user, loading: false }) };
});
vi.mock("@/hooks/useFeatureFlags", () => ({ useFeatureFlags: () => ({ labelFlowEnabled: false }) }));
vi.mock("react-i18next", async () => {
  const { frT } = await import("@/test/frT");
  return { useTranslation: () => ({ t: frT, i18n: { language: "fr" } }) };
});

afterEach(cleanup);

const Search = () => <p data-testid="search">{useLocation().search}</p>;

const visit = (openedHoursAgo: number, evaluations: Record<string, unknown>[] = []) => {
  db.tables = {
    reservations: [{
      id: "res-1", search_id: "s-1", buyr_id: "me", findr_id: "olga", proposal_id: "p-1", payment_status: "termine",
      dispute_status: null, dispute_open: false, object_price: 50,
      reviews_opened_at: new Date(Date.now() - openedHoursAgo * 3_600_000).toISOString(),
    }],
    proposals: [{ id: "p-1", title: "Sac vintage", proposed_price: 50 }],
    searches: [{ id: "s-1", title: "Sac" }],
    profiles: [{ user_id: "olga", full_name: "Olga Petrova" }],
    evaluations,
  };
  render(
    <TooltipProvider>
    <MemoryRouter initialEntries={["/transaction/res-1?avis=1"]}>
      <Routes>
        <Route path="/transaction/:reservationId" element={<><Transaction /><Search /></>} />
      </Routes>
    </MemoryRouter>
    </TooltipProvider>,
  );
};

describe("page transaction et avis", () => {
  it("le lien ?avis=1 ouvre la fenêtre puis retire le paramètre", async () => {
    visit(10);
    expect(await screen.findByRole("dialog")).toHaveTextContent("Donne ton avis sur Olga");
    await waitFor(() => expect(screen.getByTestId("search").textContent).toBe(""));
  });

  it("fenêtre écoulée : rien ne s'ouvre", async () => {
    visit(73);
    await waitFor(() => expect(screen.getByTestId("search").textContent).toBe(""));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByTestId("sale-review")).toBeNull();
  });

  it("avis déjà publié : la page le dit, sans ouvrir la fenêtre", async () => {
    visit(10, [{ id: "e-1", reservation_id: "res-1", from_user_id: "me", rating: 5, published_at: "2026-12-24T10:00:00Z" }]);
    expect(await screen.findByText("Ton avis a été publié.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
