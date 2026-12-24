import { describe, expect, it } from "vitest";
import {
  REVIEW_REMINDER_HOURS,
  REVIEW_WINDOW_HOURS,
  canReview,
  formatFacts,
  revealDelay,
  reviewCriteria,
  reviewDeadline,
  reviewErrorKey,
  saleFacts,
} from "./reviews";
import * as server from "../../supabase/functions/_shared/reviews";

const H = 3_600_000;
const NOW = Date.parse("2026-12-24T12:00:00Z");
const ago = (hours: number) => new Date(NOW - hours * H).toISOString();
const sale = { reviews_opened_at: ago(10), dispute_status: null };

describe("canReview", () => {
  it("garde les durées du serveur : 72 h, relance à 48 h", () => {
    expect([REVIEW_WINDOW_HOURS, REVIEW_REMINDER_HOURS]).toEqual([72, 48]);
    expect([server.REVIEW_WINDOW_HOURS, server.REVIEW_REMINDER_HOURS]).toEqual([72, 48]);
    expect(reviewDeadline(sale)?.getTime()).toBe(NOW + 62 * H);
    expect(reviewDeadline({ reviews_opened_at: null })).toBeNull();
  });

  it("rien avant l'ouverture, ni une fois la fenêtre écoulée", () => {
    expect(canReview({ reviews_opened_at: null }, null, NOW)).toBe(false);
    expect(canReview({ reviews_opened_at: ago(71) }, null, NOW)).toBe(true);
    expect(canReview({ reviews_opened_at: ago(72) }, null, NOW)).toBe(false);
  });

  it("rien en cas de litige", () => {
    expect(canReview({ ...sale, dispute_status: "ouvert" }, null, NOW)).toBe(false);
    expect(canReview({ ...sale, dispute_status: "resolu_findr" }, null, NOW)).toBe(false);
    expect(canReview({ ...sale, dispute_open: true }, null, NOW)).toBe(false);
  });

  it("un avis non publié reste modifiable, un avis publié non", () => {
    expect(canReview(sale, { published_at: null }, NOW)).toBe(true);
    expect(canReview(sale, { published_at: ago(1) }, NOW)).toBe(false);
    expect(canReview(sale, undefined, NOW)).toBe(false);
  });
});

describe("critères, faits et textes", () => {
  it("les trois critères dépendent de la personne notée", () => {
    expect(reviewCriteria("findr")).toEqual(["conformity", "packaging", "communication"]);
    expect(reviewCriteria("buyr")).toEqual(["communication", "reactivity", "clarity"]);
  });

  it("une clé de fait absente ne produit rien", () => {
    expect(formatFacts({})).toEqual([]);
    expect(formatFacts(null)).toEqual([]);
    expect(formatFacts({ ship_days: 1 })).toEqual([{ key: "shipped", days: 1 }]);
    expect(formatFacts({ ship_days: 1, on_time: false, label_days: 0, receipt_days: 2 })).toEqual([
      { key: "shipped", days: 1 },
      { key: "late" },
      { key: "labelSameDay" },
      { key: "receipt", days: 2 },
    ]);
  });

  it("calcule les faits comme la base, en jours entiers", () => {
    expect(
      saleFacts({
        accepted_at: ago(120),
        label_provided_at: ago(96),
        shipped_at: ago(70),
        delivered_at: ago(40),
        reviews_opened_at: ago(10),
      }),
    ).toEqual({ label_days: 1, ship_days: 1, on_time: true, receipt_days: 1 });
    expect(saleFacts({ accepted_at: ago(120) })).toEqual({});
  });

  it("annonce « demain » puis « dans quelques heures » sous 48 h et 24 h", () => {
    expect(revealDelay(new Date(NOW + 62 * H), NOW)).toEqual({ key: "days", days: 3 });
    expect(revealDelay(new Date(NOW + 30 * H), NOW)).toEqual({ key: "tomorrow" });
    expect(revealDelay(new Date(NOW + 23 * H), NOW)).toEqual({ key: "hours" });
  });

  it("ne montre jamais le message brut du serveur", () => {
    expect(reviewErrorKey("review_window_closed")).toBe("review.errors.windowClosed");
    expect(reviewErrorKey("review_already_published")).toBe("review.errors.alreadyGiven");
    expect(reviewErrorKey("permission denied for table evaluations")).toBe("review.errors.generic");
  });
});
