import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, beforeEach } from "vitest";
import i18n from "@/i18n";
import PhotoLightbox from "./PhotoLightbox";

function Viewer() {
  const [index, setIndex] = useState(0);
  return <PhotoLightbox images={["/photo-one.jpg", "/photo-two.jpg"]} index={index} open alt="Proposition" onOpenChange={() => {}} onIndexChange={setIndex} />;
}

describe("photos de la proposition", () => {
  beforeEach(() => { i18n.changeLanguage("fr"); });
  it("ouvre chaque photo et réinitialise le zoom en changeant de photo", () => {
    render(<Viewer />);
    fireEvent.click(screen.getByRole("button", { name: /^Zoomer$/ }));
    expect(screen.getByRole("img", { name: "Proposition 1" })).toHaveStyle({ transform: "translate(0px, 0px) scale(1.5)" });
    fireEvent.click(screen.getByRole("button", { name: "Photo suivante" }));
    expect(screen.getByRole("img", { name: "Proposition 2" })).toHaveAttribute("src", "/photo-two.jpg");
    expect(screen.getByRole("img", { name: "Proposition 2" })).toHaveStyle({ transform: "translate(0px, 0px) scale(1)" });
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "ArrowLeft" });
    expect(screen.getByRole("img", { name: "Proposition 1" })).toBeVisible();
  });
  it("borne le zoom et permet de revenir à la photo entière", () => {
    render(<Viewer />);
    const plus = screen.getByRole("button", { name: /^Zoomer$/ });
    for (let i = 0; i < 8; i++) fireEvent.click(plus);
    expect(plus).toBeDisabled();
    expect(screen.getByRole("img")).toHaveStyle({ transform: "translate(0px, 0px) scale(4)" });
    fireEvent.click(screen.getByRole("button", { name: "Réinitialiser le zoom" }));
    expect(screen.getByRole("button", { name: "Dézoomer" })).toBeDisabled();
    fireEvent.doubleClick(screen.getByRole("img"));
    expect(screen.getByRole("img")).toHaveStyle({ transform: "translate(0px, 0px) scale(2)" });
    fireEvent.doubleClick(screen.getByRole("img"));
    expect(screen.getByRole("img")).toHaveStyle({ transform: "translate(0px, 0px) scale(1)" });
  });
});