import { describe, it, expect } from "vitest";
import { validateShipFrom, hasShipFrom, shouldShowShipFromActionBadge, normalizeShipFromPhone } from "./shipFrom";
import { isShipFromComplete, shipFromSnapshot } from "../../supabase/functions/_shared/shipFrom";

const ok = { first_name: "Marie-José", last_name: "de l'Étoile", street: "12 rue de la Paix", postal_code: "75002", city: "Paris", phone: "06 12 34 56 78", email: "marie@example.fr" };

describe("ship-from address", () => {
  it("accepts a valid French address", () => {
    expect(validateShipFrom(ok)).toEqual({});
  });
  it("requires a 5-digit postal code", () => {
    expect(validateShipFrom({ ...ok, postal_code: "7500" }).postal_code).toBe(true);
    expect(validateShipFrom({ ...ok, postal_code: "75A02" }).postal_code).toBe(true);
  });
  it("requires street of 3 to 120 characters", () => {
    expect(validateShipFrom({ ...ok, street: "ab" }).street).toBe(true);
    expect(validateShipFrom({ ...ok, street: "a".repeat(121) }).street).toBe(true);
    expect(validateShipFrom({ ...ok, street: "a".repeat(120) }).street).toBeUndefined();
  });
  it("requires city of 2 to 80 characters", () => {
    expect(validateShipFrom({ ...ok, city: "P" }).city).toBe(true);
    expect(validateShipFrom({ ...ok, city: "a".repeat(81) }).city).toBe(true);
  });
  it("rejects names with digits or a single letter", () => {
    expect(validateShipFrom({ ...ok, first_name: "J" }).first_name).toBe(true);
    expect(validateShipFrom({ ...ok, last_name: "Doe2" }).last_name).toBe(true);
  });
  it("shows the badge only without address and after a proposal", () => {
    expect(shouldShowShipFromActionBadge({}, false)).toBe(false);
    expect(shouldShowShipFromActionBadge({}, true)).toBe(true);
    const address = { ship_from_street: "1 rue", ship_from_postal_code: "75001", ship_from_city: "Paris" };
    expect(shouldShowShipFromActionBadge({ ...address, ship_from_phone: "0612345678", ship_from_email: "a@b.fr" }, true)).toBe(false);
    expect(hasShipFrom(null)).toBe(false);
  });
  it("requires a French phone number and an email", () => {
    expect(validateShipFrom({ ...ok, phone: "+33 6 12 34 56 78" })).toEqual({});
    expect(normalizeShipFromPhone("+33 6.12-34 56 78")).toBe("0612345678");
    expect(validateShipFrom({ ...ok, phone: "" }).phone).toBe(true);
    expect(validateShipFrom({ ...ok, phone: "06 12 34 56" }).phone).toBe(true);
    expect(validateShipFrom({ ...ok, phone: "0012345678" }).phone).toBe(true);
    expect(validateShipFrom({ ...ok, email: "" }).email).toBe(true);
    expect(validateShipFrom({ ...ok, email: "marie@example" }).email).toBe(true);
    expect(validateShipFrom({ ...ok, email: "marie example@x.fr" }).email).toBe(true);
  });
  it("an address without phone or email is not complete, for the findr and for the copy sent to the buyr", () => {
    const address = { ship_from_street: "1 rue", ship_from_postal_code: "75001", ship_from_city: "Paris" };
    expect(hasShipFrom(address)).toBe(false);
    expect(hasShipFrom({ ...address, ship_from_phone: "0612345678" })).toBe(false);
    expect(hasShipFrom({ ...address, ship_from_phone: "0612345678", ship_from_email: "a@b.fr" })).toBe(true);
    expect(shipFromSnapshot(address)).toBeNull();
    expect(shipFromSnapshot({ ...address, ship_from_first_name: "Marc", ship_from_phone: "0612345678", ship_from_email: "a@b.fr" }))
      .toEqual({ first_name: "Marc", last_name: "", street: "1 rue", postal_code: "75001", city: "Paris", country: "FR", phone: "0612345678", email: "a@b.fr" });
    expect(isShipFromComplete({ street: "1 rue", postal_code: "75001", city: "Paris" })).toBe(false);
  });
});
