// Fenêtre « Donner un avis » ; les règles d'écriture et de publication restent dans la fonction SQL submit_evaluation.
import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Clock, Loader2 } from "lucide-react";
import { Dialog, DialogOverlay, DialogPortal } from "@/components/ui/dialog";
import { STAR_PATH } from "@/components/RatingStars";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import type { ReviewRole } from "@/lib/reviewDisplay";
import {
  REVIEW_COMMENT_MAX,
  REVIEW_LOW_RATING,
  formatFacts,
  lowReasons,
  ratingLabel,
  revealDelay,
  reviewCriteria,
  reviewErrorKey,
  type MyReview,
} from "@/lib/reviews";

export interface ReviewDialogProps {
  reservationId: string;
  /** Rôle de la personne notée. */
  role: ReviewRole;
  otherName: string;
  itemTitle: string;
  facts: unknown;
  deadline: Date | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
  /** Mon avis déjà enregistré, pas encore publié : la fenêtre s'ouvre pré-remplie. */
  existing?: MyReview | null;
}

const INK = "#0A1628";
const MUTED = "#6E6451";
const GOLD = "#D9BB87";
const NAVY = "#070E42";
const BUYR_BLUE = "#3B507D";
const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#070E42]";
const sectionLabel: CSSProperties = { fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.1em", color: MUTED };

/** Cinq étoiles cliquables : groupe de boutons radio, flèches pour changer, Entrée pour choisir. */
const StarPicker = ({ value, onChange, size, gap, label, starLabel, className = "" }: {
  value: number;
  onChange: (value: number) => void;
  size: number;
  gap: number;
  label: string;
  starLabel: (value: number) => string;
  className?: string;
}) => {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKeyDown = (event: KeyboardEvent, star: number) => {
    const step = event.key === "ArrowRight" || event.key === "ArrowUp" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowDown" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = ((star - 1 + step + 5) % 5) + 1;
    onChange(next);
    refs.current[next - 1]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className={`flex ${className}`} style={{ gap }}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          ref={(el) => { refs.current[star - 1] = el; }}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={starLabel(star)}
          tabIndex={star === (value || 1) ? 0 : -1}
          onClick={() => onChange(star)}
          onKeyDown={(e) => onKeyDown(e, star)}
          className={`relative inline-flex shrink-0 items-center justify-center rounded-sm after:absolute after:-inset-x-[3px] after:-inset-y-[7px] ${focusRing}`}
        >
          <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            {star <= value
              ? <path d={STAR_PATH} fill={GOLD} stroke="#C9A84C" strokeWidth={1.2} strokeLinejoin="round" />
              : <path d={STAR_PATH} fill="none" stroke="#D8CFC4" strokeWidth={1.4} strokeLinejoin="round" />}
          </svg>
        </button>
      ))}
    </div>
  );
};

const initialCriteria = (role: ReviewRole, saved: unknown): Record<string, number> => {
  const values = saved && typeof saved === "object" ? (saved as Record<string, unknown>) : {};
  return Object.fromEntries(
    reviewCriteria(role).filter((key) => typeof values[key] === "number").map((key) => [key, values[key] as number]),
  );
};

/** Monté à chaque ouverture : l'état repart de l'avis enregistré. */
const ReviewForm = ({ reservationId, role, otherName, itemTitle, facts, deadline, onOpenChange, onDone, existing }: ReviewDialogProps) => {
  const { t } = useTranslation();
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [reason, setReason] = useState<string | null>(existing?.low_reason ?? null);
  const [criteria, setCriteria] = useState(() => initialCriteria(role, existing?.criteria));
  const [comment, setComment] = useState(existing?.comment ?? "");
  const [sending, setSending] = useState(false);

  const isFindr = role === "findr";
  const low = rating > 0 && rating <= REVIEW_LOW_RATING;
  const ready = rating > 0 && (!low || !!reason);
  const factList = formatFacts(facts);
  const reveal = deadline ? revealDelay(deadline) : null;
  const starLabel = (value: number) => t("review.starAria", { value, label: t(ratingLabel(value)) });

  const chooseRating = (value: number) => {
    setRating(value);
    setCriteria(Object.fromEntries(reviewCriteria(role).map((key) => [key, value])));
  };

  const submit = async () => {
    if (!ready || sending) return;
    setSending(true);
    const text = comment.trim();
    const { data, error } = await supabase.rpc("submit_evaluation", {
      p_reservation_id: reservationId,
      p_rating: rating,
      p_criteria: Object.keys(criteria).length ? criteria : null,
      p_low_reason: low ? reason : null,
      p_comment: text || null,
    });
    if (error) {
      setSending(false);
      toast({ title: t(reviewErrorKey(error.message)), variant: "destructive" });
      return;
    }
    // La fonction renvoie l'identifiant de l'avis : on relit s'il vient d'être publié avec celui de l'autre.
    const { data: saved } = await supabase.from("evaluations").select("published_at").eq("id", data as string).maybeSingle();
    setSending(false);
    onOpenChange(false);
    toast({ title: t(saved?.published_at ? "review.published" : "review.saved") });
    onDone();
  };

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-4 pt-6">
        <div className="flex items-start justify-between gap-3">
          <span
            data-testid="review-role-pill"
            className="inline-flex items-center gap-1.5 rounded-full border px-[10px] py-[4px] uppercase"
            style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: "0.12em", color: INK, background: isFindr ? "#F5F1E8" : "#FFFFFF", borderColor: isFindr ? GOLD : BUYR_BLUE }}
          >
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ background: isFindr ? GOLD : BUYR_BLUE }} />
            {/* « findr » et « buyr » restent en minuscules dans la pastille en majuscules. */}
            <span>{t("review.rolePill")} <span className="normal-case">{role}</span></span>
          </span>
          <DialogPrimitive.Close
            aria-label={t("review.close")}
            className={`-mr-3 -mt-3 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[22px] leading-none ${focusRing}`}
            style={{ color: MUTED }}
          >
            ×
          </DialogPrimitive.Close>
        </div>

        <DialogPrimitive.Title className="mt-2 break-words font-display" style={{ fontWeight: 500, fontSize: 22, lineHeight: "28px", color: "#1A1A1A" }}>
          {t("review.title", { name: otherName })}
        </DialogPrimitive.Title>

        <div className="mt-4" style={{ background: "#F5F1E8", borderRadius: 10, padding: "12px 14px" }}>
          <p className="break-words" style={{ fontSize: 13, fontWeight: 500, color: INK }}>{itemTitle}</p>
          {factList.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {factList.map((fact) => (
                <li key={fact.key} className="rounded-full bg-white px-2.5 py-1" style={{ fontSize: 11.5, color: MUTED }}>
                  {t(`review.facts.${fact.key}`, { days: fact.days })}
                </li>
              ))}
            </ul>
          )}
        </div>

        <StarPicker value={rating} onChange={chooseRating} size={38} gap={6} label={t("review.overall")} starLabel={starLabel} className="mt-5 justify-center" />
        <p aria-live="polite" className="mt-2 min-h-5 text-center" style={{ fontSize: 14, fontWeight: 600, color: INK }}>
          {rating > 0 ? t(ratingLabel(rating)) : ""}
        </p>

        {low && (
          <fieldset className="mt-4">
            <legend style={sectionLabel}>{t("review.reasonLabel")}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {lowReasons.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  aria-pressed={reason === r.value}
                  onClick={() => setReason(r.value)}
                  className={`min-h-9 rounded-full border px-3 py-1.5 ${focusRing}`}
                  style={{ fontSize: 12.5, color: INK, background: reason === r.value ? "#F5F1E8" : "#FFFFFF", borderColor: reason === r.value ? GOLD : "#E8E0D4" }}
                >
                  {t(r.labelKey)}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <div className="mt-5">
          <p style={sectionLabel}>{t("review.detail")}</p>
          <ul className="mt-1">
            {reviewCriteria(role).map((key, i) => (
              <li key={key} className={`flex items-center justify-between gap-3 py-2 ${i ? "border-t" : ""}`} style={{ borderColor: "#EFE8DC" }}>
                <span className="min-w-0" style={{ fontSize: 13.5, color: INK }}>{t(`review.criteria.${key}`)}</span>
                <StarPicker
                  value={criteria[key] ?? 0}
                  onChange={(value) => setCriteria((c) => ({ ...c, [key]: value }))}
                  size={18}
                  gap={6}
                  label={t(`review.criteria.${key}`)}
                  starLabel={starLabel}
                  className="shrink-0"
                />
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-4">
          <label htmlFor="review-comment" style={sectionLabel}>{t("review.commentLabel")}</label>
          <textarea
            id="review-comment"
            value={comment}
            maxLength={REVIEW_COMMENT_MAX}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t(low ? "review.commentPlaceholderLow" : `review.commentPlaceholder.${role}`)}
            className={`mt-1.5 block w-full resize-y border bg-white px-3 py-2 ${focusRing}`}
            style={{ minHeight: 74, borderColor: "#E8E0D4", borderRadius: 8, fontSize: 13, color: INK }}
          />
          <p className="mt-1 text-right" style={{ fontSize: 11.5, color: MUTED }}>{comment.length} / {REVIEW_COMMENT_MAX}</p>
        </div>

        {reveal && (
          <p className="mt-2 flex items-start gap-2" style={{ fontSize: 12, lineHeight: "18px", color: "#4A4F63" }}>
            <Clock aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
            <span>{t(`review.reveal.${reveal.key}`, { days: reveal.days })}</span>
          </p>
        )}
      </div>

      <div className="shrink-0 px-6 pt-2" style={{ paddingBottom: "max(24px, env(safe-area-inset-bottom))" }}>
        <button
          type="button"
          onClick={submit}
          disabled={!ready || sending}
          aria-busy={sending}
          className={`flex w-full items-center justify-center gap-2 rounded-full disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
          style={{ height: 46, background: GOLD, color: NAVY, fontSize: 14, fontWeight: 600 }}
        >
          {sending && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}
          {t(sending ? "review.sending" : existing ? "review.update" : "review.submit")}
        </button>
      </div>
    </>
  );
};

const ReviewDialog = (props: ReviewDialogProps) => (
  <Dialog open={props.open} onOpenChange={props.onOpenChange}>
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        aria-describedby={undefined}
        className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-white font-sans min-[480px]:inset-auto min-[480px]:left-1/2 min-[480px]:top-1/2 min-[480px]:max-h-[90vh] min-[480px]:w-[calc(100%-2rem)] min-[480px]:max-w-[380px] min-[480px]:-translate-x-1/2 min-[480px]:-translate-y-1/2 min-[480px]:rounded-[14px]"
        style={{ borderTop: `4px solid ${props.role === "findr" ? GOLD : BUYR_BLUE}`, boxShadow: "0 8px 28px rgba(10,22,40,0.12)" }}
      >
        <ReviewForm {...props} />
      </DialogPrimitive.Content>
    </DialogPortal>
  </Dialog>
);

export default ReviewDialog;
