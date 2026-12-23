import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import RatingStars, { starFills } from "./RatingStars";

vi.mock("react-i18next", async () => {
  const { frT } = await import("@/test/frT");
  return { useTranslation: () => ({ t: frT, i18n: { language: "fr" } }) };
});

afterEach(cleanup);

const states = () => screen.getAllByTestId("rating-star").map((s) => s.getAttribute("data-state"));

describe("RatingStars", () => {
  it("4,8 : quatre étoiles pleines et une remplie à 80 %", () => {
    expect(starFills(4.8, 23)).toEqual([1, 1, 1, 1, 0.8]);
    const { container } = render(<RatingStars average={4.8} count={23} showText />);
    expect(states()).toEqual(["full", "full", "full", "full", "partial"]);
    const clips = container.querySelectorAll("clipPath rect");
    expect(clips).toHaveLength(1);
    expect(Number(clips[0].getAttribute("width"))).toBeCloseTo(0.8 * 24, 5);
    expect(screen.getByText("4,8")).toBeInTheDocument();
    expect(screen.getByText(/· 23 avis/)).toBeInTheDocument();
    expect(screen.getByRole("img")).toHaveAttribute("aria-label", "Note : 4,8 sur 5, 23 avis");
  });

  it("sans avis : cinq étoiles vides et « Pas encore d'avis », jamais « 0,0 »", () => {
    const { container } = render(<RatingStars average={null} count={0} showText />);
    expect(states()).toEqual(["empty", "empty", "empty", "empty", "empty"]);
    expect(screen.getByText("Pas encore d'avis")).toBeInTheDocument();
    expect(screen.getByRole("img")).toHaveAttribute("aria-label", "Pas encore d'avis");
    expect(container.textContent).not.toMatch(/0,0|N\/A/);
  });

  it("un seul avis reste au singulier", () => {
    render(<RatingStars average={5} count={1} showText />);
    expect(states()).toEqual(["full", "full", "full", "full", "full"]);
    expect(screen.getByText(/· 1 avis/)).toBeInTheDocument();
  });
});
