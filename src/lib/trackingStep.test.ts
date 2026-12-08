import { describe, expect, it } from "vitest";
import { trackingStepKey, trackingStepPlace } from "./trackingStep";

describe("trackingStepKey", () => {
  it("ramène les statuts du transporteur à un statut simple", () => {
    expect(trackingStepKey("InfoReceived")).toBe("InfoReceived");
    expect(trackingStepKey("PickedUp")).toBe("PickedUp");
    expect(trackingStepKey("InTransit_PickedUp")).toBe("PickedUp");
    expect(trackingStepKey("InTransit_Other")).toBe("InTransit");
    expect(trackingStepKey("InTransit")).toBe("InTransit");
    expect(trackingStepKey("Delivered_Other")).toBe("Delivered");
    expect(trackingStepKey("Exception_Returning")).toBe("Returning");
    expect(trackingStepKey("Exception_Damage")).toBe("Exception");
  });
  it("retombe sur un statut générique quand le statut est inconnu ou absent", () => {
    expect(trackingStepKey("Whatever")).toBe("other");
    expect(trackingStepKey("")).toBe("other");
    expect(trackingStepKey(null)).toBe("other");
  });
});

describe("trackingStepPlace", () => {
  it("ne garde que le lieu, sans le commentaire du transporteur", () => {
    expect(trackingStepPlace("PARIS BERCY TOLBIAC CHRONOPOST, Sorted at departure location")).toBe("PARIS BERCY TOLBIAC CHRONOPOST");
    expect(trackingStepPlace("PARIS - FR - UN SAVON DE MARSEILLE A PARIS, Shipment handed over by shipper")).toBe("PARIS - FR - UN SAVON DE MARSEILLE A PARIS");
  });
  it("n'affiche aucun lieu quand il n'y en a pas", () => {
    expect(trackingStepPlace("Web Services, Shipment in preparation to be shipped")).toBeNull();
    expect(trackingStepPlace(null)).toBeNull();
    expect(trackingStepPlace("  ")).toBeNull();
  });
});
