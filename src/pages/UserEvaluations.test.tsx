import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import UserEvaluations from "./UserEvaluations";

const OLGA = "11111111-1111-1111-1111-111111111111";
const MARIE = "22222222-2222-2222-2222-222222222222";
const PAUL = "33333333-3333-3333-3333-333333333333";

type Row = Record<string, unknown>;
const state = vi.hoisted(() => ({
  viewer: null as string | null,
  tables: {} as Record<string, Record<string, unknown>[]>,
  summary: { average: null as number | null, total: 0, as_findr: 0, as_buyr: 0 },
  rpc: [] as { name: string; args: unknown }[],
}));

vi.mock("react-i18next", async () => {
  const { frT } = await import("@/test/frT");
  return { useTranslation: () => ({ t: frT, i18n: { language: "fr" } }) };
});
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: state.viewer ? { id: state.viewer } : null, loading: false }) }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/components/Navbar", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/AuthModal", () => ({ default: () => null }));
vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    let rows = [...(state.tables[table] ?? [])];
    let range: [number, number] | null = null;
    const builder = {
      select: () => builder,
      order: () => builder,
      eq: (column: string, value: unknown) => { rows = rows.filter((r) => r[column] === value); return builder; },
      in: (column: string, values: unknown[]) => { rows = rows.filter((r) => values.includes(r[column])); return builder; },
      // Seul filtre « or » utilisé : publié ou ancien avis.
      or: () => { rows = rows.filter((r) => r.published_at || !r.reservation_id); return builder; },
      range: (a: number, b: number) => { range = [a, b]; return builder; },
      maybeSingle: () => Promise.resolve({ data: rows[0] ?? null, error: null }),
      then: (resolve: (value: unknown) => unknown) =>
        Promise.resolve({ data: range ? rows.slice(range[0], range[1] + 1) : rows, count: rows.length, error: null }).then(resolve),
    };
    return builder;
  };
  return {
    supabase: {
      from,
      rpc: (name: string, args: unknown) => {
        state.rpc.push({ name, args });
        return Promise.resolve({ data: name === "get_rating_summary" ? [state.summary] : null, error: null });
      },
    },
  };
});

const review = (over: Row): Row => ({
  id: "r1", rating: 5, comment: "Objet superbe.", created_at: "2026-12-01T10:00:00Z",
  from_user_id: MARIE, to_user_id: OLGA, reservation_id: "sale-1", recipient_role: "findr",
  criteria: { conformity: 5 }, facts: { ship_days: 2, on_time: true }, item_title: "Veste Kenzo",
  is_automatic: false, reply_text: null, replied_at: null, published_at: "2026-12-02T10:00:00Z", ...over,
});

const setReviews = (rows: Row[]) => {
  state.tables.evaluations = rows;
  const received = rows.filter((r) => r.to_user_id === OLGA && (r.published_at || !r.reservation_id));
  state.summary = {
    average: received.length ? received.reduce((n, r) => n + (r.rating as number), 0) / received.length : null,
    total: received.length,
    as_findr: received.filter((r) => r.recipient_role === "findr").length,
    as_buyr: received.filter((r) => r.recipient_role === "buyr").length,
  };
};

const open = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/profil/${OLGA}/evaluations`]}>
        <Routes><Route path="/profil/:userId/evaluations" element={<UserEvaluations />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const cards = () => screen.queryAllByTestId("review-card");

beforeEach(() => {
  state.viewer = PAUL;
  state.rpc = [];
  state.tables = {
    profiles: [
      { user_id: OLGA, full_name: "Olga Petrova", avatar_url: null, is_findr: true },
      { user_id: MARIE, full_name: "Marie Dupont", avatar_url: null },
      { user_id: PAUL, full_name: "Paul Roy", avatar_url: null },
    ],
    reservations: [{ id: "sale-9", reviews_opened_at: "2026-12-20T12:00:00Z" }],
  };
  setReviews([]);
});
afterEach(cleanup);

describe("page « Les avis »", () => {
  it("sans avis : message, pas de barres ni de filtres", async () => {
    open();
    expect(await screen.findByText("Pas encore d'avis")).toBeInTheDocument();
    expect(screen.getByText("Les avis apparaissent après une première transaction terminée.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Les avis d’Olga" })).toBeInTheDocument();
    expect(screen.queryByTestId("review-bar-5")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Tous/ })).toBeNull();
  });

  it("avec avis : synthèse, faits, et filtre par rôle", async () => {
    setReviews([
      review({ id: "r1" }),
      review({ id: "r2", rating: 4, recipient_role: "buyr", comment: "Paiement rapide.", facts: { ship_days: 9 } }),
    ]);
    open();
    await waitFor(() => expect(cards()).toHaveLength(2));
    expect(screen.getByTestId("review-average")).toHaveTextContent("4,5");
    expect(screen.getByTestId("review-asFindr")).toHaveTextContent("1");
    // Seuls les avis reçus en tant que findr comptent dans le délai d'expédition.
    expect(screen.getByText("Expédie en moyenne en 2 j")).toBeInTheDocument();
    expect(screen.getByTestId("review-bar-4")).toHaveAttribute("aria-label", "4 sur 5 : 1 avis");
    fireEvent.click(screen.getByRole("button", { name: "En tant que buyr (1)" }));
    await waitFor(() => expect(cards()).toHaveLength(1));
    expect(screen.getByText("Paiement rapide.")).toBeInTheDocument();
    expect(screen.queryByText("Objet superbe.")).toBeNull();
  });

  it("contour doré pour un findr, bleu pour un buyr, neutre et sans pastille pour un ancien avis", async () => {
    setReviews([
      review({ id: "r1" }),
      review({ id: "r2", recipient_role: "buyr" }),
      review({ id: "r3", recipient_role: null, reservation_id: null, published_at: null }),
    ]);
    open();
    await waitFor(() => expect(cards()).toHaveLength(3));
    const [findr, buyr, legacy] = cards();
    expect(findr.style.border).toBe("1.5px solid #d9bb87");
    expect(buyr.style.border).toBe("1.5px solid #3b507d");
    expect(legacy.style.border).toBe("1.5px solid #e8e0d4");
    expect(within(findr).getByTestId("review-role")).toHaveTextContent("findr");
    expect(within(legacy).queryByTestId("review-role")).toBeNull();
    // Sans vente rattachée, l'avis n'est pas présenté comme vérifié.
    expect(within(findr).getByText("✓ Avis vérifié")).toBeInTheDocument();
    expect(within(legacy).queryByText("✓ Avis vérifié")).toBeNull();
  });

  it("avis automatique : une ligne compacte, sans commentaire, critères ni actions", async () => {
    state.viewer = OLGA;
    setReviews([review({ is_automatic: true })]);
    open();
    await waitFor(() => expect(cards()).toHaveLength(1));
    const card = cards()[0];
    expect(card).toHaveAttribute("data-automatic", "true");
    expect(within(card).getByText("Avis automatique, transaction sans incident")).toBeInTheDocument();
    expect(within(card).queryByText("Objet superbe.")).toBeNull();
    expect(within(card).queryByText("Objet conforme")).toBeNull();
    expect(within(card).queryByRole("button")).toBeNull();
  });

  it("onglets réservés à moi-même ; « Donnés » montre mes avis en attente", async () => {
    setReviews([review({ id: "r1" })]);
    open();
    await waitFor(() => expect(cards()).toHaveLength(1));
    expect(screen.queryByRole("tab")).toBeNull();
    cleanup();

    state.viewer = OLGA;
    setReviews([
      review({ id: "r1" }),
      review({ id: "r9", from_user_id: OLGA, to_user_id: PAUL, reservation_id: "sale-9", recipient_role: "buyr", published_at: null, comment: "En attente." }),
    ]);
    open();
    await waitFor(() => expect(cards()).toHaveLength(1));
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Donnés" }));
    expect(await screen.findByText("En attente de publication jusqu'au 23 décembre")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Pour Paul" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Signaler" })).toBeNull();
  });

  it("le destinataire peut répondre, l'auteur ne peut ni répondre ni signaler", async () => {
    state.viewer = OLGA;
    setReviews([review({})]);
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Répondre" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Ta réponse" }), { target: { value: "  Merci Marie  " } });
    fireEvent.click(screen.getByRole("button", { name: "Publier ma réponse" }));
    await waitFor(() => expect(state.rpc).toContainEqual({ name: "reply_to_evaluation", args: { p_evaluation_id: "r1", p_text: "Merci Marie" } }));
    cleanup();

    state.viewer = MARIE;
    open();
    await waitFor(() => expect(cards()).toHaveLength(1));
    expect(screen.queryByRole("button", { name: "Répondre" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Signaler" })).toBeNull();
  });

  it("un tiers peut signaler mais pas répondre ; le bouton disparaît après le signalement", async () => {
    setReviews([review({ reply_text: "Avec plaisir." })]);
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Signaler" }));
    expect(screen.queryByRole("button", { name: "Répondre" })).toBeNull();
    fireEvent.change(screen.getByRole("textbox", { name: "Pourquoi signales-tu cet avis ?" }), { target: { value: "Propos injurieux" } });
    fireEvent.click(screen.getByRole("button", { name: "Envoyer le signalement" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Signaler" })).toBeNull());
    expect(state.rpc).toContainEqual({ name: "report_evaluation", args: { p_evaluation_id: "r1", p_reason: "Propos injurieux" } });
    expect(screen.getByTestId("review-reply")).toHaveTextContent("Réponse d’Olga");
  });

  it("par pages de 20 avec « Voir plus »", async () => {
    setReviews(Array.from({ length: 23 }, (_, i) => review({ id: `r${i}` })));
    open();
    await waitFor(() => expect(cards()).toHaveLength(20));
    fireEvent.click(screen.getByRole("button", { name: "Voir plus" }));
    await waitFor(() => expect(cards()).toHaveLength(23));
    expect(screen.queryByRole("button", { name: "Voir plus" })).toBeNull();
  });

  it("visiteur non connecté : invitation à se connecter, jamais « Pas encore d'avis »", async () => {
    state.viewer = null;
    setReviews([review({})]);
    open();
    expect(await screen.findByRole("button", { name: "Se connecter" })).toBeInTheDocument();
    expect(screen.queryByText("Pas encore d'avis")).toBeNull();
    expect(screen.queryByText("Objet superbe.")).toBeNull();
    expect(cards()).toHaveLength(0);
    expect(state.rpc).toHaveLength(0);
  });
});
