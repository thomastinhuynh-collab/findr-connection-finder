import { describe, expect, it } from "vitest";
import {
  alertDigestDay,
  alertDigestKey,
  alertDigestRows,
  parseAlertDigestEnabled,
} from "../../supabase/functions/_shared/alertDigest";
import type { SearchCandidate } from "../../supabase/functions/_shared/alertMatching";

const search = (id: string, title: string, category = "Mode & Maroquinerie"): SearchCandidate => ({
  id,
  title,
  description: null,
  category,
  subcategory: null,
  user_id: "other",
});

describe("parseAlertDigestEnabled", () => {
  it("n'active l'envoi que sur true", () => {
    expect(parseAlertDigestEnabled(true)).toBe(true);
    expect(parseAlertDigestEnabled(false)).toBe(false);
    expect(parseAlertDigestEnabled(null)).toBe(false);
    expect(parseAlertDigestEnabled("true")).toBe(false);
  });
});

describe("alertDigestRows", () => {
  it("garde les 5 premières et compte le reste", () => {
    const { rows, otherCount } = alertDigestRows([search("a", "A"), search("b", "B"), search("c", "C"), search("d", "D"), search("e", "E"), search("f", "F")]);
    expect(rows.map((r) => r.id)).toEqual(["a", "b", "c", "d", "e"]);
    expect(otherCount).toBe(1);
  });

  it("ne compte aucun reste en dessous de la limite", () => {
    const { rows, otherCount } = alertDigestRows([search("a", "A")]);
    expect(rows).toEqual([{ id: "a", title: "A", category: "Mode & Maroquinerie" }]);
    expect(otherCount).toBe(0);
  });
});

describe("alertDigestDay", () => {
  it("donne le jour UTC", () => {
    expect(alertDigestDay(new Date("2026-12-29T16:41:00Z"))).toBe("2026-12-29");
  });
});

describe("alertDigestKey", () => {
  it("renvoie la même clé pour le même membre et le même jour", async () => {
    const first = await alertDigestKey("u1", "2026-12-29");
    const second = await alertDigestKey("u1", "2026-12-29");
    expect(first).toBe(second);
    expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });

  it("change de clé selon le membre ou le jour", async () => {
    const base = await alertDigestKey("u1", "2026-12-29");
    expect(await alertDigestKey("u2", "2026-12-29")).not.toBe(base);
    expect(await alertDigestKey("u1", "2026-12-30")).not.toBe(base);
  });
});
