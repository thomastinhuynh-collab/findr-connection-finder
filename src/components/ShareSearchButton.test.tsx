import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ShareSearchButton, { searchShareUrl } from "./ShareSearchButton";

const notifications = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast: notifications }));
vi.mock("react-i18next", async () => {
  const { frT } = await import("@/test/frT");
  return { useTranslation: () => ({ t: frT }) };
});
const id = "11111111-1111-4111-8111-111111111111";
const url = `https://findr-connection-finder.lovable.app/recherche/${id}`;
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe("Partager une recherche", () => {
  it("uses native sharing with a functional direct link while HTML hosting is blocked", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { share });
    render(<ShareSearchButton searchId={id} title="Sac vintage" />);
    fireEvent.click(screen.getByRole("button", { name: "Partager" }));
    await waitFor(() => expect(share).toHaveBeenCalledWith({ title: "Sac vintage — findr", url }));
  });
  it("copies the direct URL without native sharing", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    render(<ShareSearchButton searchId={id} title="Sac" />);
    fireEvent.click(screen.getByRole("button", { name: "Partager" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(url));
    await waitFor(() => expect(notifications.success).toHaveBeenCalledWith("Lien de partage copié."));
  });
  it("keeps the function link prepared but not enabled on the text/plain host", () => {
    expect(searchShareUrl(id)).toBe(url);
    expect(searchShareUrl(id, true)).toBe(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/share-search?id=${id}`);
  });
});