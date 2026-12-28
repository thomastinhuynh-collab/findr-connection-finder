import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import MakeProposal from "./MakeProposal";

const state = vi.hoisted(() => ({
  profile: {} as Record<string, unknown>,
  insertError: null as { message: string } | null,
  startOnboarding: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => {
  const rows: Record<string, unknown> = {
    searches: { id: "s1", title: "Veste", budget_min: 100, budget_max: 200, user_id: "buyr", condition: "good", description: null, brand: null },
    profiles: { full_name: "Test" },
  };
  const query = (table: string) => {
    const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: rows[table], error: null }) };
    return { ...chain, insert: async () => ({ error: state.insertError }) };
  };
  return {
    supabase: {
      from: query,
      rpc: async () => ({ data: state.profile, error: null }),
      storage: { from: () => ({ upload: async () => ({ data: {}, error: null }), getPublicUrl: () => ({ data: { publicUrl: "x.jpg" } }) }) },
    },
  };
});
vi.mock("@/hooks/useAuth", () => {
  const auth = { user: { id: "u1" }, loading: false };
  return { useAuth: () => auth };
});
vi.mock("@/hooks/useStripeConnect", () => ({ useStripeConnect: () => ({ startOnboarding: state.startOnboarding, loading: false }) }));
vi.mock("react-i18next", async () => {
  const { frT } = await import("@/test/frT");
  return { useTranslation: () => ({ t: frT, i18n: { language: "fr", resolvedLanguage: "fr" } }), initReactI18next: { type: "3rdParty", init: () => {} } };
});
vi.mock("@/lib/fileValidation", () => ({ compressAndValidate: async (files: File[]) => ({ valid: files, oversized: [] }), oversizedDescription: () => "" }));
vi.mock("@/components/Navbar", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
// Listes déroulantes remplacées par des boutons : seul le choix d'une valeur compte ici.
vi.mock("@/components/ParcelWeightField", () => ({
  default: ({ onChange }: { onChange: (v: string) => void }) => <button type="button" onClick={() => onChange("1")}>poids</button>,
}));
vi.mock("@/components/ui/select", () => ({
  Select: ({ onValueChange }: { onValueChange: (v: string) => void }) => <button type="button" onClick={() => onValueChange("bon")}>etat</button>,
  SelectContent: () => null, SelectItem: () => null, SelectTrigger: () => null, SelectValue: () => null,
}));

const SHIP_FROM = {
  ship_from_first_name: "A", ship_from_last_name: "B", ship_from_street: "1 rue", ship_from_postal_code: "75001",
  ship_from_city: "Paris", ship_from_phone: "0612345678", ship_from_email: "a@b.fr",
};
const open = (profile: Record<string, unknown>) => {
  state.profile = profile;
  return render(
    <MemoryRouter initialEntries={["/proposition/s1"]}>
      <Routes><Route path="/proposition/:id" element={<MakeProposal />} /></Routes>
    </MemoryRouter>,
  );
};
const stripeTitle = () => screen.queryByRole("heading", { name: "Configure tes paiements" });
const shipTitle = () => screen.queryByRole("heading", { name: "Ajoute tes coordonnées d'expédition" });

afterEach(() => { cleanup(); state.insertError = null; state.startOnboarding.mockClear(); });

describe("page de proposition : paiements Stripe", () => {
  it("bloque sans paiements configurés et lance la configuration", async () => {
    open({ ...SHIP_FROM, stripe_onboarding_complete: false });
    fireEvent.click(await screen.findByRole("button", { name: "Configurer mes paiements" }));
    expect(state.startOnboarding).toHaveBeenCalled();
    expect(stripeTitle()).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Envoyer/ })).toBeNull();
  });
  it("affiche le formulaire quand les paiements sont configurés", async () => {
    open({ ...SHIP_FROM, stripe_onboarding_complete: true });
    expect(await screen.findByLabelText(/Prix proposé|Ton prix|Prix/)).toBeTruthy();
    expect(stripeTitle()).toBeNull();
  });
  it("demande les paiements avant les coordonnées d'expédition", async () => {
    open({ stripe_onboarding_complete: false });
    await screen.findByRole("button", { name: "Configurer mes paiements" });
    expect(shipTitle()).toBeNull();
    cleanup();
    open({ stripe_onboarding_complete: true });
    await waitFor(() => expect(shipTitle()).toBeTruthy());
    expect(stripeTitle()).toBeNull();
  });
  it("réaffiche le blocage quand le serveur refuse avec stripe_onboarding_incomplete", async () => {
    state.insertError = { message: "stripe_onboarding_incomplete" };
    const { container } = open({ ...SHIP_FROM, stripe_onboarding_complete: true });
    await screen.findByLabelText(/Prix/);
    fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [new File(["x"], "a.jpg", { type: "image/jpeg" })] } });
    await screen.findByAltText("Photo ajoutée 1");
    fireEvent.change(container.querySelector("#price")!, { target: { value: "150" } });
    fireEvent.change(container.querySelector("#brand")!, { target: { value: "Kenzo" } });
    fireEvent.click(screen.getByText("etat"));
    fireEvent.click(screen.getByText("poids"));
    fireEvent.submit(container.querySelector("form")!);
    expect(await screen.findByRole("heading", { name: "Configure tes paiements" })).toBeTruthy();
  });
});
