import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import AccountDataSection from "./AccountDataSection";

const invoke = vi.hoisted(() => vi.fn());
const signOut = vi.hoisted(() => vi.fn());

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: (...args: unknown[]) => invoke(...args) } },
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ signOut }) }));
vi.mock("react-i18next", async () => {
  const { frT } = await import("@/test/frT");
  return { useTranslation: () => ({ t: frT }) };
});

afterEach(() => {
  cleanup();
  invoke.mockReset();
  signOut.mockReset();
});

describe("rubrique « Mes données »", () => {
  it("télécharge la copie demandée", async () => {
    const createObjectURL = vi.fn(() => "blob:findr");
    const revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    vi.stubGlobal("URL", { ...URL, createObjectURL, revokeObjectURL });
    invoke.mockResolvedValue({ data: { profile: { full_name: "Thomas" } }, error: null });

    render(<AccountDataSection />);
    fireEvent.click(screen.getByRole("button", { name: "Télécharger mes données" }));

    await waitFor(() => expect(invoke).toHaveBeenCalledWith("export-my-data", { body: {} }));
    await waitFor(() => expect(createObjectURL).toHaveBeenCalledTimes(1));
    expect(click).toHaveBeenCalledTimes(1);
    click.mockRestore();
    vi.unstubAllGlobals();
  });

  it("refuse un second téléchargement dans les 24 h sans produire de fichier", async () => {
    const createObjectURL = vi.fn(() => "blob:findr");
    vi.stubGlobal("URL", { ...URL, createObjectURL });
    invoke.mockResolvedValue({ data: null, error: { context: new Response(JSON.stringify({ error: "export_rate_limited" }), { status: 429 }) } });

    render(<AccountDataSection />);
    fireEvent.click(screen.getByRole("button", { name: "Télécharger mes données" }));

    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("24 h"));
    expect(createObjectURL).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("la suppression attend la saisie du mot « supprimer »", async () => {
    invoke.mockResolvedValue({ data: { ok: true }, error: null });
    render(<AccountDataSection />);

    fireEvent.click(screen.getByRole("button", { name: "Supprimer mon compte" }));
    const confirm = screen.getByRole("button", { name: "Supprimer définitivement" });
    expect(confirm.hasAttribute("disabled")).toBe(true);

    fireEvent.change(screen.getByLabelText(/supprimer/), { target: { value: "Supprimer" } });
    await waitFor(() => expect(confirm.hasAttribute("disabled")).toBe(false));
    fireEvent.click(confirm);

    await waitFor(() => expect(invoke).toHaveBeenCalledWith("delete-my-account", { body: { confirmation: "Supprimer" } }));
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
  });

  it("une vente en cours empêche la suppression et garde la personne connectée", async () => {
    invoke.mockResolvedValue({ data: null, error: { context: new Response(JSON.stringify({ error: "sale_in_progress" }), { status: 409 }) } });
    render(<AccountDataSection />);

    fireEvent.click(screen.getByRole("button", { name: "Supprimer mon compte" }));
    fireEvent.change(screen.getByLabelText(/supprimer/), { target: { value: "supprimer" } });
    fireEvent.click(screen.getByRole("button", { name: "Supprimer définitivement" }));

    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("vente en cours"));
    expect(signOut).not.toHaveBeenCalled();
  });

  it("une mise en paiement encore ouverte empêche la suppression", async () => {
    invoke.mockResolvedValue({ data: null, error: { context: new Response(JSON.stringify({ error: "checkout_in_progress" }), { status: 409 }) } });
    render(<AccountDataSection />);

    fireEvent.click(screen.getByRole("button", { name: "Supprimer mon compte" }));
    fireEvent.change(screen.getByLabelText(/supprimer/), { target: { value: "supprimer" } });
    fireEvent.click(screen.getByRole("button", { name: "Supprimer définitivement" }));

    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("mise en paiement"));
    expect(signOut).not.toHaveBeenCalled();
  });
});
