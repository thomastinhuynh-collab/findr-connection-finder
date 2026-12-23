import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import TodoNowBlock from "./TodoNowBlock";
import type { TodoItem, TodoKind } from "@/lib/todoActions";

const navigate = vi.hoisted(() => vi.fn());

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("react-router-dom", async (original) => ({
  ...(await original<typeof import("react-router-dom")>()),
  useNavigate: () => navigate,
}));
vi.mock("react-i18next", async () => {
  const { frT } = await import("@/test/frT");
  return { useTranslation: () => ({ t: frT, i18n: { language: "fr" } }) };
});

afterEach(() => { cleanup(); navigate.mockReset(); });

const KINDS: TodoKind[] = ["label", "receipt", "pay", "review", "dropoff", "message", "shipFrom", "stripe"];
const item = (kind: TodoKind, i: number): TodoItem => ({
  key: `${kind}-${i}`, kind, deadline: null, objectTitle: `Objet ${i}`, name: "Olga", count: 2,
  href: kind === "stripe" || kind === "shipFrom" ? undefined : `/cible/${kind}`,
});
const all = KINDS.map(item);

const renderBlock = (items: TodoItem[] | null, variant?: "default" | "card", extra: Record<string, unknown> = {}) => {
  const onStripe = vi.fn();
  const onShipFrom = vi.fn();
  render(
    <MemoryRouter>
      <TodoNowBlock items={items} variant={variant} onStripe={onStripe} onShipFrom={onShipFrom} {...extra} />
    </MemoryRouter>,
  );
  return { onStripe, onShipFrom };
};
const rows = () => screen.queryAllByTestId(/^todo-row-/);

describe("TodoNowBlock variant card", () => {
  it("sans tâche : seule la ligne « Tout est à jour. » est rendue", () => {
    const { container } = render(<MemoryRouter><TodoNowBlock items={[]} variant="card" onStripe={vi.fn()} onShipFrom={vi.fn()} /></MemoryRouter>);
    expect(container.children).toHaveLength(1);
    expect(container.firstElementChild).toHaveTextContent(/^Tout est à jour\.$/);
    expect(screen.queryByTestId("todo-card")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("4 lignes visibles au maximum, puis le lien pour déplier", () => {
    renderBlock(all, "card");
    expect(rows()).toHaveLength(4);
    expect(screen.getByTestId("todo-card-count")).toHaveTextContent("8");
    expect(screen.getByText("À faire maintenant")).toBeInTheDocument();
    expect(screen.queryByText("Poster une recherche")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Voir mes 4 autres actions →" }));
    expect(rows()).toHaveLength(8);
  });

  it("les huit types s'affichent et un clic sur la ligne déclenche leur action", () => {
    for (const kind of KINDS) {
      const { onStripe, onShipFrom } = renderBlock([item(kind, 0)], "card");
      const row = screen.getByTestId(`todo-row-${kind}`);
      expect(row.getAttribute("aria-label")).toMatch(/.+, .+/);
      expect(row.getAttribute("aria-label")).not.toContain("todoNow.");
      expect(row.textContent).not.toContain("todoNow.");
      fireEvent.click(row);
      if (kind === "stripe") {
        expect(onStripe).toHaveBeenCalledTimes(1);
        expect(navigate).not.toHaveBeenCalled();
      } else if (kind === "shipFrom") {
        expect(onShipFrom).toHaveBeenCalledTimes(1);
        expect(navigate).not.toHaveBeenCalled();
      } else {
        expect(navigate).toHaveBeenCalledWith(`/cible/${kind}`);
        expect(onStripe).not.toHaveBeenCalled();
        expect(onShipFrom).not.toHaveBeenCalled();
      }
      cleanup();
      navigate.mockReset();
    }
  });

  it("le texte du bouton reste dans l'intitulé de la ligne, pas à l'écran", () => {
    renderBlock([item("review", 0)], "card");
    const row = screen.getByRole("button", { name: "Nouvelle proposition à examiner, Voir la proposition" });
    expect(row).toHaveTextContent("Nouvelle proposition à examiner");
    expect(row).toHaveTextContent("Objet 0");
    expect(row).not.toHaveTextContent("Voir la proposition");
  });

  it("erreur de chargement : message et bouton « Réessayer » dans la carte", () => {
    const onRetry = vi.fn();
    renderBlock(null, "card", { error: true, onRetry });
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe("TodoNowBlock par défaut (inchangé)", () => {
  it("garde le compteur, le bouton de publication et un bouton par action", () => {
    renderBlock(all);
    expect(screen.getByText("8 choses t'attendent.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Poster une recherche" })).toHaveAttribute("href", "/poster");
    expect(rows()).toHaveLength(0);
    expect(screen.queryByTestId("todo-card")).toBeNull();
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: "Voir la proposition" }));
    expect(navigate).toHaveBeenCalledWith("/cible/review");
  });

  it("sans tâche : « Tout est à jour. » dans son cadre habituel", () => {
    renderBlock([]);
    expect(screen.getByRole("heading", { name: "Tout est à jour." })).toBeInTheDocument();
    expect(screen.queryByTestId("todo-card-empty")).toBeNull();
  });
});
