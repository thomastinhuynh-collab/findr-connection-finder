import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import fr from "@/i18n/locales/fr.json";
import PurchasePanel from "./PurchasePanel";
import { purchaseProgress, type PurchasePayment } from "@/lib/purchaseProgress";

const navigate = vi.hoisted(() => vi.fn());

vi.mock("react-router-dom", async (original) => ({
  ...(await original<typeof import("react-router-dom")>()),
  useNavigate: () => navigate,
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    i18n: { language: "fr" },
    t: (key: string, vars?: Record<string, unknown>) => {
      const value = key.split(".").reduce<unknown>(
        (node, part) => (node && typeof node === "object" ? (node as Record<string, unknown>)[part] : undefined),
        fr,
      );
      return typeof value === "string"
        ? value.replace(/\{\{(\w+)\}\}/g, (_, name) => String(vars?.[name] ?? ""))
        : key;
    },
  }),
}));

const proposal = { status: "accepted_pending", proposed_price: 100, findr_profile: { full_name: "Olga Petrova" } };
const shipFrom = {
  first_name: "Olga", last_name: "Petrova", street: "1 rue de Paris", postal_code: "75001", city: "Paris",
  phone: "0612345678", email: "olga@example.com",
};

const renderPanel = (payment: Partial<PurchasePayment>, onConfirmReceipt = vi.fn()) => {
  const full = { id: "res-1", total_buyr_amount: 120, ...payment } as PurchasePayment;
  render(
    <MemoryRouter>
      <PurchasePanel proposal={proposal} payment={full} progress={purchaseProgress(proposal, full)} onConfirmReceipt={onConfirmReceipt} />
    </MemoryRouter>,
  );
  return onConfirmReceipt;
};
const state = (key: string) => screen.getByTestId(`purchase-step-${key}`).getAttribute("data-state");
const states = () => ["paid", "label", "transit", "received"].map(state);

afterEach(() => { cleanup(); navigate.mockReset(); });

describe("PurchasePanel", () => {
  it("étape 2 sur 4 : étiquette à fournir", () => {
    renderPanel({ payment_status: "paye_attente_etiquette", ship_from: shipFrom });
    expect(screen.getByTestId("purchase-pill")).toHaveTextContent("Étape 2 sur 4");
    expect(states()).toEqual(["done", "current", "upcoming", "upcoming"]);
    expect(screen.getByText("Olga P.")).toBeInTheDocument();
    expect(screen.getByTestId("purchase-amount").textContent).toBe("120\u202f€");
    expect(screen.getByText("Ton paiement est confirmé.")).toBeInTheDocument();
    expect(screen.getByText("Olga a besoin de ton étiquette pour envoyer l'objet.")).toBeInTheDocument();
    expect(within(screen.getByTestId("purchase-step-transit")).queryByText(/./, { selector: "p + p" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Fournir l'étiquette" }));
    expect(navigate).toHaveBeenCalledWith("/transaction/res-1");
  });

  it("étape 2 sur 4 : aucune action tant que le findr n'a pas renseigné ses coordonnées", () => {
    renderPanel({ payment_status: "paye_attente_etiquette", ship_from: null });
    expect(screen.getByText(/Olga doit d'abord renseigner son adresse d'expédition/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Fournir l'étiquette" })).toBeNull();
    expect(screen.getByRole("button", { name: "Voir le suivi de la transaction" })).toBeInTheDocument();
  });

  it("étape 3 sur 4 : colis en route", () => {
    renderPanel({ payment_status: "expedie", label_provided_at: "2026-12-20T10:00:00Z" });
    expect(screen.getByTestId("purchase-pill")).toHaveTextContent("Étape 3 sur 4");
    expect(states()).toEqual(["done", "done", "current", "upcoming"]);
    expect(screen.getByText("Étiquette reçue.")).toBeInTheDocument();
    expect(screen.getByText("Ton colis est en route.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Suivre le colis" }));
    expect(navigate).toHaveBeenCalledWith("/transaction/res-1");
  });

  it("étape 4 sur 4 : confirmer la réception ouvre la confirmation existante", () => {
    const onConfirm = renderPanel({ payment_status: "livre" });
    expect(screen.getByTestId("purchase-pill")).toHaveTextContent("Étape 4 sur 4");
    expect(states()).toEqual(["done", "done", "done", "current"]);
    expect(screen.getByText("Confirme la réception pour terminer.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Confirmer la réception" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  it("terminé : les 4 étapes cochées, sans action", () => {
    renderPanel({ payment_status: "termine" });
    expect(screen.getByTestId("purchase-pill")).toHaveTextContent("Terminé");
    expect(states()).toEqual(["done", "done", "done", "done"]);
    expect(screen.getByText("Échange terminé.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirmer la réception" })).toBeNull();
  });

  it("litige ouvert : pastille dédiée et aucun bouton d'action", () => {
    renderPanel({ payment_status: "livre", dispute_status: "ouvert" });
    expect(screen.getByTestId("purchase-pill")).toHaveTextContent("Litige en cours");
    expect(screen.queryByRole("button", { name: "Confirmer la réception" })).toBeNull();
  });

  it("fenêtre d'avis ouverte : « Laisser un avis » remplace le bouton de fin d'étape", () => {
    const payment = { id: "res-1", total_buyr_amount: 120, payment_status: "livre" } as PurchasePayment;
    const onOpen = vi.fn();
    render(
      <PurchasePanel
        proposal={proposal}
        payment={payment}
        progress={purchaseProgress(proposal, payment)}
        onConfirmReceipt={vi.fn()}
        review={{ labelKey: "review.leave", onOpen }}
      />,
    );
    expect(screen.queryByRole("button", { name: "Confirmer la réception" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Laisser un avis" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
