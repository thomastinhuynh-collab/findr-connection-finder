import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { frT } from "@/test/frT";
import AdminKpis from "./AdminKpis";

const mocks = vi.hoisted(() => ({ isAdmin: false, rpc: vi.fn() }));

vi.mock("react-i18next", () => ({ useTranslation: () => ({ i18n: { language: "fr" }, t: frT }) }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" }, loading: false }) }));
vi.mock("@/hooks/useIsAdmin", () => ({ useIsAdmin: () => ({ isAdmin: mocks.isAdmin, loading: false }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc } }));

const show = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter><AdminKpis /></MemoryRouter>
  </QueryClientProvider>,
);

afterEach(() => { cleanup(); mocks.isAdmin = false; mocks.rpc.mockReset(); });

describe("page Indicateurs", () => {
  it("ne demande aucun total à un membre qui n'est pas admin", () => {
    show();
    expect(screen.getByRole("heading", { name: frT("adminShipping.accessTitle") })).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("affiche les tableaux à un admin", async () => {
    mocks.isAdmin = true;
    mocks.rpc.mockResolvedValue({
      error: null,
      data: {
        members_total: 8, members_new_7d: 1, members_unconfirmed: 4, searches_total: 10, searches_open: 6,
        proposals_total: 5, searches_72h_eligible: 4, searches_72h_answered: 1, first_proposal_median_hours: null,
        sales_by_status: { termine: 2 }, completed_total_paid: 157, completed_object_total: 150,
        reviews_total: 0, reviews_average: null, reviews_automatic: 0,
      },
    });
    show();
    expect(await screen.findAllByRole("table")).toHaveLength(4);
    expect(screen.getByText("25 %")).toBeInTheDocument();
    expect(mocks.rpc).toHaveBeenCalledWith("admin_kpis");
  });

  it("explique qu'il faut exécuter le fichier SQL tant que la fonction n'existe pas", async () => {
    mocks.isAdmin = true;
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "not found" } });
    show();
    expect(await screen.findByRole("alert")).toHaveTextContent("11_admin_kpis.sql");
    expect(screen.queryByRole("table")).toBeNull();
  });
});
