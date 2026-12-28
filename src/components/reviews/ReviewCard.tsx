import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import RatingStars from "@/components/RatingStars";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import type { Review } from "@/hooks/useReviews";
import {
  REVIEW_REPLY_MAX, REVIEW_REPORT_MAX, criteriaEntries, elidedKey, firstName, formatFacts,
  isPublishedReview, relativeDate, reviewColor, reviewRole,
} from "@/lib/reviewDisplay";

const INK = "#0A1628";
const MUTED = "#6E6451";
const LINK = "#3B507D";
const actionClass =
  "relative rounded-sm text-[12.5px] underline underline-offset-[3px] after:absolute after:-inset-x-2 after:-inset-y-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

interface Props {
  review: Review;
  viewerId: string;
  /** « given » : la personne affichée est le destinataire, et non l'auteur. */
  direction: "received" | "given";
  /** Prénom de la personne notée, pour « Réponse de … ». */
  recipientName: string;
}

const ReviewCard = ({ review, viewerId, direction, recipientName }: Props) => {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [replyOpen, setReplyOpen] = useState(false);
  const [reply, setReply] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [reported, setReported] = useState(false);
  const [sending, setSending] = useState(false);

  const role = reviewRole(review.recipient_role);
  const color = reviewColor(review.recipient_role);
  const published = isPublishedReview(review);
  const fullName = review.person?.full_name;
  const name = firstName(fullName) || t("reviewsPage.anonymous");
  const canReply = published && !review.is_automatic && !review.reply_text && review.to_user_id === viewerId;
  const canReport = published && !review.is_automatic && review.from_user_id !== viewerId && !reported;
  const criteria = criteriaEntries(review.criteria);
  const facts = formatFacts(review.facts, review.recipient_role);

  const sendReply = async () => {
    setSending(true);
    const { error } = await supabase.rpc("reply_to_evaluation", { p_evaluation_id: review.id, p_text: reply.trim() });
    setSending(false);
    if (error) {
      toast({ title: t("reviewsPage.replyError"), variant: "destructive" });
      return;
    }
    setReplyOpen(false);
    toast({ title: t("reviewsPage.replySent") });
    queryClient.invalidateQueries({ queryKey: ["reviews"] });
  };

  const sendReport = async () => {
    setSending(true);
    const { error } = await supabase.rpc("report_evaluation", { p_evaluation_id: review.id, p_reason: reason.trim() });
    setSending(false);
    const already = !!error?.message?.includes("already_reported");
    if (error && !already) {
      toast({ title: t("reviewsPage.reportError"), variant: "destructive" });
      return;
    }
    setReported(true);
    setReportOpen(false);
    setReason("");
    toast({ title: t(already ? "reviewsPage.reportAlready" : "reviewsPage.reportThanks") });
  };

  const avatar = (
    <Avatar className="h-9 w-9 shrink-0 bg-[#F5F1E8]">
      <AvatarImage loading="lazy" decoding="async" width={36} height={36} src={review.person?.avatar_url || undefined} alt="" className="object-cover" />
      <AvatarFallback className="bg-[#F5F1E8] font-display text-[15px]" style={{ color: INK }}>
        {name.charAt(0).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );

  const personName = (
    <span className="min-w-0 break-words text-[14px]" style={{ fontWeight: 500, color: INK }}>
      {review.person ? (
        <Link to={`/profil/${review.person.user_id}`} className="rounded-sm hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
          {direction === "given" ? t("reviewsPage.forName", { name }) : name}
        </Link>
      ) : name}
    </span>
  );

  const stars = <RatingStars average={review.rating} count={1} size={16} align="start" />;

  const pending = !published && (
    <p className="text-[12px]" style={{ color: MUTED }}>
      {review.pendingUntil
        ? t("reviewsPage.pending", {
            date: review.pendingUntil.toLocaleDateString(i18n.language?.startsWith("en") ? "en-GB" : "fr-FR", { day: "numeric", month: "long" }),
          })
        : t("reviewsPage.pendingNoDate")}
    </p>
  );

  const cardStyle = { border: `1.5px solid ${color}`, boxShadow: "0 2px 8px rgba(0,0,0,0.05)" };

  if (review.is_automatic) {
    return (
      <article data-testid="review-card" data-automatic="true" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-white px-5 py-[14px]" style={cardStyle}>
        {avatar}
        {personName}
        {stars}
        <span className="rounded-full bg-[#F5F1E8] px-2.5 py-1 text-[11.5px] sm:ml-auto" style={{ color: MUTED }}>
          {t("reviewsPage.automatic")}
        </span>
      </article>
    );
  }

  return (
    <article data-testid="review-card" className="rounded-xl bg-white px-5 py-[18px]" style={cardStyle}>
      <div className="flex items-center gap-3">
        {avatar}
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
          {personName}
          <span className="text-[12px]" style={{ color: MUTED }}>{relativeDate(review.created_at, i18n.language || "fr")}</span>
        </div>
        {role && (
          <span data-testid="review-role" className="inline-flex shrink-0 items-center gap-1.5 rounded-full border bg-[#F5F1E8] px-[10px] py-[3px] text-[10.5px]" style={{ borderColor: color, fontWeight: 600, letterSpacing: "0.08em", color: INK }}>
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
            {role}
          </span>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
        {stars}
        {review.reservation_id && (
          <span className="text-[11px]" style={{ color: LINK }}>{t("reviewsPage.verified")}</span>
        )}
      </div>

      {pending}

      {review.item_title && <p className="mt-2 break-words text-[12px]" style={{ color: MUTED }}>{review.item_title}</p>}
      {review.comment && <p className="mt-1.5 whitespace-pre-line break-words text-[14px] leading-[22px]" style={{ color: "#1A1A1A" }}>{review.comment}</p>}

      {criteria.length > 0 && (
        <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[12px]" style={{ color: MUTED }}>
          {criteria.map((c) => (
            <li key={c.key}>
              {t(`reviewsPage.criteria.${c.key}`)} <span style={{ fontWeight: 600, color: INK }}>{c.value}/5</span>
            </li>
          ))}
        </ul>
      )}

      {facts.length > 0 && (
        <ul className="mt-2.5 flex flex-wrap gap-2">
          {facts.map((fact) => (
            <li key={fact.key} className="rounded-full bg-[#F5F1E8] px-2.5 py-1 text-[11.5px]" style={{ color: MUTED }}>
              {t(`reviewsPage.facts.${fact.key}`, { days: fact.days })}
            </li>
          ))}
        </ul>
      )}

      {review.reply_text && (
        <div data-testid="review-reply" className="mt-3 pl-3" style={{ borderLeft: `2px solid ${color}` }}>
          <p className="text-[12px]" style={{ fontWeight: 600, color: INK }}>
            {t(elidedKey("reviewsPage.replyFrom", recipientName), { name: recipientName })}
          </p>
          <p className="mt-0.5 whitespace-pre-line break-words text-[13px] leading-5" style={{ color: "#4A4F63" }}>{review.reply_text}</p>
        </div>
      )}

      {(canReply || canReport) && !replyOpen && (
        <div className="mt-3 flex flex-wrap gap-5">
          {canReply && (
            <button type="button" className={actionClass} style={{ color: LINK }} onClick={() => setReplyOpen(true)}>
              {t("reviewsPage.reply")}
            </button>
          )}
          {canReport && (
            <button type="button" className={actionClass} style={{ color: LINK }} onClick={() => setReportOpen(true)}>
              {t("reviewsPage.report")}
            </button>
          )}
        </div>
      )}

      {canReply && replyOpen && (
        <div className="mt-3">
          <Textarea aria-label={t("reviewsPage.replyLabel")} placeholder={t("reviewsPage.replyLabel")} value={reply} maxLength={REVIEW_REPLY_MAX} onChange={(e) => setReply(e.target.value)} />
          <p className="mt-1 text-right text-[11.5px]" style={{ color: MUTED }}>{reply.length}/{REVIEW_REPLY_MAX}</p>
          <div className="mt-1 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" className="min-h-11" onClick={() => setReplyOpen(false)}>{t("common.cancel")}</Button>
            <Button type="button" className="min-h-11" disabled={sending || !reply.trim()} onClick={sendReply}>{t("reviewsPage.replySubmit")}</Button>
          </div>
        </div>
      )}

      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent className="max-w-md" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle style={{ color: INK }}>{t("reviewsPage.reportTitle")}</DialogTitle>
          </DialogHeader>
          <label htmlFor={`report-${review.id}`} className="text-sm" style={{ color: INK }}>{t("reviewsPage.reportLabel")}</label>
          <Textarea id={`report-${review.id}`} value={reason} maxLength={REVIEW_REPORT_MAX} onChange={(e) => setReason(e.target.value)} />
          <p className="-mt-2 text-right text-[11.5px]" style={{ color: MUTED }}>{reason.length}/{REVIEW_REPORT_MAX}</p>
          <Button type="button" className="min-h-11" disabled={sending || !reason.trim()} onClick={sendReport}>{t("reviewsPage.reportSubmit")}</Button>
        </DialogContent>
      </Dialog>
    </article>
  );
};

export default ReviewCard;
