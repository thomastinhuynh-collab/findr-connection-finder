import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ProfileIdentityCard from "./ProfileIdentityCard";

const auth = vi.hoisted(() => ({ user: { id: "viewer" } as { id: string } | null }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth }));
vi.mock("@/components/AuthModal", () => ({ default: () => <div role="dialog" aria-label="Connexion" /> }));

vi.mock("react-i18next", async () => {
  const { frT } = await import("@/test/frT");
  return { useTranslation: () => ({ t: frT, i18n: { language: "fr" } }) };
});

afterEach(cleanup);
beforeEach(() => { auth.user = { id: "viewer" }; });

const base = { full_name: "Olga Petrova", avatar_url: null, bio: "Chineuse de vinyles.", is_findr: true, created_at: "2026-03-10T10:00:00Z" };
type CardProps = Parameters<typeof ProfileIdentityCard>[0];

const renderCard = (props: Partial<CardProps> = {}) =>
  render(
    <MemoryRouter>
      <ProfileIdentityCard profile={base} userId="u-1" rating={{ average: 4.8, count: 23 }} searchesCount={3} isOwner={false} {...props} />
    </MemoryRouter>,
  );

describe("ProfileIdentityCard", () => {
  it("déconnecté : note et nombre publics, bouton de connexion sans lien vers le détail", () => {
    auth.user = null;
    renderCard();
    expect(screen.getByText("4,8")).toBeInTheDocument();
    expect(screen.getByText("4,8").parentElement).toHaveTextContent("4,8 · 23 avis");
    expect(screen.queryByRole("link", { name: "Consulter les avis" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Connecte-toi pour lire les avis" }));
    expect(screen.getByRole("dialog", { name: "Connexion" })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("findr_auth_destination") || "null").path).toBe("/profil/u-1/evaluations");
  });
  it("« Consulter les avis » pointe vers les avis quand il y en a", () => {
    renderCard();
    expect(screen.getByRole("link", { name: "Consulter les avis" })).toHaveAttribute("href", "/profil/u-1/evaluations");
  });

  it("sans avis : pas de bouton, seulement les étoiles vides et « Pas encore d'avis »", () => {
    renderCard({ rating: { average: null, count: 0 } });
    expect(screen.queryByRole("link", { name: "Consulter les avis" })).toBeNull();
    expect(screen.getAllByTestId("rating-star")).toHaveLength(5);
    expect(screen.getByText("Pas encore d'avis")).toBeInTheDocument();
  });

  it("visiteur : ni modification, ni email vérifié, ni ventes, ni tâches", () => {
    renderCard({ verified: true, salesCount: 4, onEdit: vi.fn(), todo: <p>tâches</p> });
    expect(screen.queryByText("Modifier mon profil")).toBeNull();
    expect(screen.queryByText(/Email vérifié/)).toBeNull();
    expect(screen.queryByTestId("profile-counter-sales")).toBeNull();
    expect(screen.queryByText("tâches")).toBeNull();
    expect(screen.getByTestId("profile-counter-searches")).toHaveTextContent("recherches3");
  });

  it("propriétaire : modification, email vérifié, ventes au singulier et tâches", () => {
    const onEdit = vi.fn();
    renderCard({ isOwner: true, verified: true, salesCount: 0, searchesCount: 1, onEdit, todo: <p>tâches</p> });
    fireEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(screen.getByText("✓ Email vérifié")).toBeInTheDocument();
    expect(screen.getByTestId("profile-counter-sales")).toHaveTextContent("vente0");
    expect(screen.getByTestId("profile-counter-searches")).toHaveTextContent("recherche1");
    expect(screen.getByText("tâches")).toBeInTheDocument();
  });

  it("« À propos » : absent pour un visiteur sans présentation, proposé au propriétaire", () => {
    renderCard({ profile: { ...base, bio: null } });
    expect(screen.queryByText("À propos")).toBeNull();
    expect(screen.queryByText("Ajouter ma bio")).toBeNull();
    cleanup();
    const onEdit = vi.fn();
    renderCard({ profile: { ...base, bio: null }, isOwner: true, onEdit });
    fireEvent.click(screen.getByRole("button", { name: "Ajouter ma bio" }));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it("présentation, pastille findr et date d'inscription affichées", () => {
    renderCard();
    expect(screen.getByText("À propos")).toBeInTheDocument();
    expect(screen.getByText("Chineuse de vinyles.")).toBeInTheDocument();
    expect(screen.getByTestId("profile-findr-pill")).toHaveTextContent("findr");
    expect(screen.getByText("Membre depuis mars 2026")).toBeInTheDocument();
  });
});
