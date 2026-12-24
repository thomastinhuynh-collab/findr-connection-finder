import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import TodoNowBlock, { loadTodos } from "./TodoNowBlock";

const db = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
const navigate = vi.hoisted(() => vi.fn());

vi.mock("@/integrations/supabase/client", () => {
  type Row = Record<string, unknown>;
  const from = (table: string) => {
    const filters: ((r: Row) => boolean)[] = [];
    const query = {
      select: () => query,
      limit: () => query,
      eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), query),
      in: (c: string, v: unknown[]) => (filters.push((r) => v.includes(r[c])), query),
      is: (c: string, v: unknown) => (filters.push((r) => (r[c] ?? null) === v), query),
      gt: (c: string, v: string) => (filters.push((r) => typeof r[c] === "string" && (r[c] as string) > v), query),
      or: (expression: string) => {
        const parts = expression.split(",").map((p) => p.split(".eq."));
        filters.push((r) => parts.some(([c, v]) => r[c] === v));
        return query;
      },
      then: (resolve: (value: unknown) => unknown) => {
        const data = (db.tables[table] ?? []).filter((r) => filters.every((f) => f(r)));
        return Promise.resolve({ data, count: data.length, error: null }).then(resolve);
      },
    };
    return query;
  };
  return { supabase: { from } };
});
vi.mock("react-router-dom", async (original) => ({
  ...(await original<typeof import("react-router-dom")>()),
  useNavigate: () => navigate,
}));
vi.mock("react-i18next", async () => {
  const { frT } = await import("@/test/frT");
  return { useTranslation: () => ({ t: frT, i18n: { language: "fr" } }) };
});

afterEach(() => { cleanup(); navigate.mockReset(); });

const H = 3_600_000;
const ago = (hours: number) => new Date(Date.now() - hours * H).toISOString();
const sale = (id: string, extra: Record<string, unknown> = {}) => ({
  id, buyr_id: "me", findr_id: "olga", proposal_id: `p-${id}`, payment_status: "termine",
  dispute_status: null, dispute_open: false, reviews_opened_at: ago(10), ...extra,
});
const setup = () => {
  db.tables = {
    reservations: [
      sale("open"),
      sale("seller", { buyr_id: "marc", findr_id: "me" }),
      sale("given"),
      sale("late", { reviews_opened_at: ago(73) }),
      sale("dispute", { dispute_status: "ouvert" }),
      sale("closed", { reviews_opened_at: null }),
      sale("other", { buyr_id: "a", findr_id: "b" }),
    ],
    proposals: [{ id: "p-open", title: "Sac vintage" }, { id: "p-seller", title: "Montre" }],
    profiles: [{ user_id: "olga", full_name: "Olga Petrova" }, { user_id: "marc", full_name: "Marc Durand" }],
    evaluations: [{ reservation_id: "given", from_user_id: "me" }],
  };
};
const rateTasks = async () => (await loadTodos("me", {})).filter((t) => t.kind === "rate");

describe("tâche « Laisser un avis »", () => {
  it("une tâche par vente encore notable, côté buyr comme côté findr", async () => {
    setup();
    const tasks = await rateTasks();
    expect(tasks.map((t) => [t.key, t.name, t.objectTitle, t.href])).toEqual([
      ["rate-open", "Olga", "Sac vintage", "/transaction/open?avis=1"],
      ["rate-seller", "Marc", "Montre", "/transaction/seller?avis=1"],
    ]);
    const opened = db.tables.reservations[0].reviews_opened_at as string;
    expect(tasks[0].deadline).toBe(new Date(opened).getTime() + 72 * H);
  });

  it.each(["default", "card"] as const)("variante %s : titre, contexte et lien vers l'avis", async (variant) => {
    setup();
    const tasks = await rateTasks();
    render(
      <MemoryRouter>
        <TodoNowBlock items={[tasks[0]]} variant={variant} onStripe={vi.fn()} onShipFrom={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByText("Donne ton avis sur Olga")).toBeInTheDocument();
    expect(screen.getByText("Sac vintage · il te reste 3 jours")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Laisser un avis/ }));
    expect(navigate).toHaveBeenCalledWith("/transaction/open?avis=1");
  });
});
