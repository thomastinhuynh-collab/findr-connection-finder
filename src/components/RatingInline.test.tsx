import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import RatingInline, { UserRatingInline } from "./RatingInline";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@/components/AuthModal", () => ({ default: () => <div role="dialog" aria-label="Connexion" /> }));

vi.mock("react-i18next", async () => {
  const { frT } = await import("@/test/frT");
  return { useTranslation: () => ({ t: frT, i18n: { language: "fr" } }) };
});
vi.mock("@/hooks/useRatingSummary", () => ({ useRatingSummary: () => ({ data: { average: 4.8, count: 23 } }) }));

afterEach(cleanup);

const show = (average: number | null, count: number) =>
  render(<MemoryRouter><RatingInline average={average} count={count} newLabel="Nouveau" to="/profil/u/evaluations" /></MemoryRouter>);

describe("RatingInline", () => {
  it("déconnecté : étoiles, moyenne, N avis et connexion, sans accès au détail", () => {
    render(<MemoryRouter><UserRatingInline userId="u" newLabel="Nouveau" /></MemoryRouter>);
    expect(screen.getByTestId("rating-inline")).toHaveTextContent("4,823 avis");
    expect(screen.getAllByTestId("rating-star")).toHaveLength(5);
    expect(screen.queryByRole("link")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Connecte-toi pour lire les avis" }));
    expect(screen.getByRole("dialog", { name: "Connexion" })).toBeInTheDocument();
  });
  it("sans avis : étoiles vides et « Nouveau », jamais « 0,0 »", () => {
    show(null, 0);
    expect(screen.getByTestId("rating-inline")).toHaveTextContent("Nouveau");
    expect(screen.queryByText("0,0")).toBeNull();
    expect(screen.getAllByTestId("rating-star").every((s) => s.getAttribute("data-state") === "empty")).toBe(true);
  });

  it("avec avis : moyenne, nombre entre parenthèses et lien vers les avis", () => {
    show(4.8, 23);
    expect(screen.getByTestId("rating-inline")).toHaveTextContent("4,8(23)");
    expect(screen.getByRole("link")).toHaveAttribute("href", "/profil/u/evaluations");
    expect(screen.queryByText("Nouveau")).toBeNull();
  });
});
