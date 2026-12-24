import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ReviewDialog, { type ReviewDialogProps } from "./ReviewDialog";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), toast: vi.fn(), publishedAt: null as string | null }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: mocks.rpc,
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { published_at: mocks.publishedAt } }) }) }) }),
  },
}));
vi.mock("@/hooks/use-toast", () => ({ toast: mocks.toast }));
vi.mock("react-i18next", async () => {
  const { frT } = await import("@/test/frT");
  return { useTranslation: () => ({ t: frT, i18n: { language: "fr" } }) };
});

beforeEach(() => {
  mocks.publishedAt = null;
  mocks.rpc.mockResolvedValue({ data: "eval-1", error: null });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const open = (extra: Partial<ReviewDialogProps> = {}) => {
  const onDone = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <ReviewDialog
      reservationId="res-1"
      role="findr"
      otherName="Olga"
      itemTitle="Sac vintage"
      facts={{ ship_days: 1 }}
      deadline={new Date(Date.now() + 70 * 3_600_000)}
      open
      onOpenChange={onOpenChange}
      onDone={onDone}
      {...extra}
    />,
  );
  return { onDone, onOpenChange };
};
const overall = () => screen.getByRole("radiogroup", { name: "Note générale" });
const rate = (n: number) => fireEvent.click(within(overall()).getAllByRole("radio")[n - 1]);
const checked = (name: string) =>
  within(screen.getByRole("radiogroup", { name })).getAllByRole("radio").findIndex((s) => s.getAttribute("aria-checked") === "true") + 1;
const publish = () => screen.getByRole("button", { name: "Publier mon avis" });

describe("ReviewDialog", () => {
  it("aucune étoile présélectionnée et bouton désactivé sans note", () => {
    open();
    expect(screen.getByRole("heading", { name: "Donne ton avis sur Olga" })).toBeInTheDocument();
    expect(screen.getByTestId("review-role-pill")).toHaveTextContent("Tu notes le findr");
    expect(screen.getByText("Expédiée en 1 j")).toBeInTheDocument();
    expect(checked("Note générale")).toBe(0);
    expect(publish()).toBeDisabled();
  });

  it("à 3 étoiles ou moins, le motif est obligatoire", () => {
    open();
    rate(3);
    expect(screen.getByText("Qu'est-ce qui s'est mal passé ? (obligatoire)")).toBeInTheDocument();
    expect(publish()).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Envoi trop lent" }));
    expect(publish()).toBeEnabled();
    rate(4);
    expect(screen.queryByRole("button", { name: "Envoi trop lent" })).toBeNull();
  });

  it("préremplit les trois critères puis envoie les bons paramètres", async () => {
    const { onDone, onOpenChange } = open();
    rate(5);
    expect([checked("Objet conforme à la description"), checked("Emballage et soin"), checked("Communication")]).toEqual([5, 5, 5]);
    fireEvent.click(within(screen.getByRole("radiogroup", { name: "Emballage et soin" })).getAllByRole("radio")[3]);
    fireEvent.change(screen.getByLabelText("Commentaire (facultatif)"), { target: { value: "  Parfait, merci  " } });
    fireEvent.click(publish());
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(mocks.rpc).toHaveBeenCalledWith("submit_evaluation", {
      p_reservation_id: "res-1",
      p_rating: 5,
      p_criteria: { conformity: 5, packaging: 4, communication: 5 },
      p_low_reason: null,
      p_comment: "Parfait, merci",
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(mocks.toast).toHaveBeenCalledWith({ title: "Merci, ton avis est enregistré. Il sera visible dès que l'autre personne aura donné le sien." });
  });

  it("au clavier, les flèches changent la note ; annonce la publication des deux avis", async () => {
    mocks.publishedAt = "2026-12-24T12:00:00Z";
    open({ role: "buyr" });
    const stars = within(overall()).getAllByRole("radio");
    fireEvent.keyDown(stars[0], { key: "ArrowRight" });
    expect(checked("Note générale")).toBe(2);
    fireEvent.keyDown(stars[1], { key: "ArrowRight" });
    fireEvent.keyDown(stars[2], { key: "ArrowRight" });
    expect(checked("Réactivité")).toBe(4);
    fireEvent.click(publish());
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith({ title: "Merci, ton avis est publié." }));
  });

  it("un avis non publié est prérempli et se modifie", () => {
    open({ existing: { id: "eval-1", rating: 2, low_reason: "other", criteria: { conformity: 3 }, comment: "Déçu", published_at: null } });
    expect(checked("Note générale")).toBe(2);
    expect(checked("Objet conforme à la description")).toBe(3);
    expect(screen.getByLabelText("Commentaire (facultatif)")).toHaveValue("Déçu");
    expect(screen.getByRole("button", { name: "Modifier mon avis" })).toBeEnabled();
  });

  it.each([
    ["review_window_closed", "La période pour donner ton avis est terminée."],
    ["review_already_published", "Tu as déjà donné ton avis."],
    ["duplicate key value violates unique constraint", "Ton avis n'a pas pu être enregistré. Réessaie dans un instant."],
  ])("traduit l'erreur %s et garde la fenêtre ouverte", async (message, text) => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message } });
    const { onDone, onOpenChange } = open();
    rate(5);
    fireEvent.click(publish());
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith({ title: text, variant: "destructive" }));
    expect(onDone).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
