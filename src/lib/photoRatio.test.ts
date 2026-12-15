import { describe, expect, it } from "vitest";
import { clampPhotoRatio } from "./photoRatio";

describe("clampPhotoRatio", () => {
  it("garde le ratio de la photo entre 3/4 et 4/3", () => {
    expect(clampPhotoRatio(1000, 1000)).toBe(1);
    expect(clampPhotoRatio(900, 1000)).toBeCloseTo(0.9);
  });
  it("limite les photos très verticales à 3/4", () => {
    expect(clampPhotoRatio(500, 2000)).toBe(3 / 4);
  });
  it("limite les photos très horizontales à 4/3", () => {
    expect(clampPhotoRatio(3000, 500)).toBe(4 / 3);
  });
  it("retombe sur 4/5 sans dimensions connues", () => {
    expect(clampPhotoRatio(0, 0)).toBe(4 / 5);
  });
});
