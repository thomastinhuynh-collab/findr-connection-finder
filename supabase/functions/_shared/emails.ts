// Gabarit HTML partagé + contenu des 10 emails transactionnels findr.
// Aucun web font : le logo est une image PNG hébergée sur le site publié.

import { trackingUrl } from "./tracking.ts";
import type { DigestExchange } from "./messageDigest.ts";
import {
  buyrPaymentSubject,
  buyrPaymentText,
  findrAcceptedParagraphs,
  findrAcceptedSubject,
  type SaleContext,
  SHIP_FROM_PATH,
  shipFromNeededText,
  weightLabelFr,
} from "./saleMessages.ts";

export const SITE_URL = "https://findr-connection-finder.lovable.app";
export const LOGO_URL = `${SITE_URL}/logo-email.png`;
/** Nom de la pièce jointe inline : `<img src="cid:LOGO_CID">` (standard CID). */
export const LOGO_CID = "findr-logo.png";
export const CONTACT_EMAIL = "contact@findrapp.fr";
export const SENDER = { name: "findr", email: "notifications@findrapp.fr" };
/** Expéditeur utilisé pour les emails relationnels (liste d'attente / beta). */
export const CONTACT_SENDER = { name: "findr", email: "contact@findrapp.fr" };

const NAVY = "#070E42";
const HEADER_NAVY = "#070E42";
const CREAM = "#F5F1E8";
const GOLD_TEXT = "#9A7A3D";
const GOLD_PILL = "#D9BB87";

const esc = (v: unknown) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

interface Block {
  lang?: "fr" | "en";
  /** Discreet link shown above the standard footer (escaped). */
  footerLink?: { label: string; url: string };
  /** surtitre doré — omis pour les emails minimalistes */
  eyebrow?: string;
  /** titre serif — omis pour les emails minimalistes */
  title?: string;
  /** paragraphes de texte courant (déjà échappés par le builder) */
  paragraphs: string[];
  cta?: { label: string; url: string };
  /** encart d'information type "clé : valeur" */
  facts?: Array<{ label: string; value: string }>;
  imageUrl?: string | null;
  /** lien discret sous le CTA */
  secondary?: { label: string; url: string } | Array<{ label: string; url: string }>;
  /** phrase discrète affichée sous le CTA (texte brut, échappé) */
  footnote?: string;
  /** titre du document HTML quand aucun titre visible n'est affiché */
  documentTitle?: string;
}


/** Bouton principal « Suivre mon colis » (lien transporteur) quand un numéro est connu ; sinon « Voir la transaction ». */
// deno-lint-ignore no-explicit-any
function trackingButtons(data: any, transactionUrl: string): Pick<Block, "cta" | "secondary"> {
  const url = trackingUrl(data.carrier, data.trackingNumber);
  return url
    ? { cta: { label: "Suivre mon colis", url }, secondary: { label: "Voir la transaction", url: transactionUrl } }
    : { cta: { label: "Voir la transaction", url: transactionUrl } };
}

export function renderEmail(block: Block): string {
  const facts = block.facts?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM};border-radius:10px;margin:0 0 22px 0;">
        <tr><td style="padding:16px 18px;font-family:Arial,Helvetica,sans-serif;font-size:14px;color:${NAVY};">
        ${block.facts
          .map(
            (f) =>
              `<div style="margin:0 0 6px 0;"><span style="color:#6B7280;">${esc(
                f.label,
              )} :</span> <strong>${esc(f.value)}</strong></div>`,
          )
          .join("")}
        </td></tr></table>`
    : "";

  const image = block.imageUrl
    ? `<img src="${esc(block.imageUrl)}" alt="" width="472" style="width:100%;max-width:472px;border-radius:10px;display:block;margin:0 0 22px 0;" />`
    : "";

  const cta = block.cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:6px auto 8px auto;">
        <tr><td align="center" bgcolor="${GOLD_PILL}" style="border-radius:999px;">
          <a href="${esc(block.cta.url)}" style="display:inline-block;padding:14px 30px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:bold;color:${NAVY};text-decoration:none;border-radius:999px;">${esc(
            block.cta.label,
          )}</a>
        </td></tr></table>`
    : "";

  const secondaries = block.secondary ? (Array.isArray(block.secondary) ? block.secondary : [block.secondary]) : [];
  const secondary = secondaries
    .map(
      (link) =>
        `<p style="margin:8px 0 0 0;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:12px;"><a href="${esc(
          link.url,
        )}" style="color:#6B7280;text-decoration:underline;">${esc(link.label)}</a></p>`,
    )
    .join("");

  const eyebrow = block.eyebrow
    ? `<p style="margin:0 0 8px 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:${GOLD_TEXT};font-weight:bold;">${esc(
        block.eyebrow,
      )}</p>`
    : "";

  const heading = block.title
    ? `<h1 style="margin:0 0 16px 0;font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.3;color:${NAVY};font-weight:normal;">${esc(
        block.title,
      )}</h1>`
    : "";

  return `<!DOCTYPE html>
<html lang="${block.lang ?? "fr"}"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>${esc(
    block.title ?? block.documentTitle ?? "Findr",
  )}</title></head>
<body style="margin:0;padding:0;background:${CREAM};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM};padding:28px 12px;">
<tr><td align="center">
  <table role="presentation" width="520" cellpadding="0" cellspacing="0" style="width:100%;max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 2px 10px rgba(10,22,40,0.08);">
    <tr><td align="center" bgcolor="${HEADER_NAVY}" style="padding:26px 24px;">
      <img src="${LOGO_URL}" alt="findr" width="132" style="display:block;border:0;width:132px;height:auto;" />
    </td></tr>
    <tr><td style="padding:30px 24px 26px 24px;">
      ${eyebrow}
      ${heading}
      ${image}
      ${block.paragraphs
        .map(
          (p) =>
            `<p style="margin:0 0 14px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#374151;">${p}</p>`,
        )
        .join("")}
      ${facts}
      ${cta}
      ${secondary}
      ${block.footnote ? `<p style="margin:18px 0 0 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#6B7280;">${esc(block.footnote)}</p>` : ""}
    </td></tr>
    <tr><td bgcolor="${CREAM}" style="padding:20px 24px;text-align:center;">
      ${block.footerLink ? `<p style="margin:0 0 10px 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;"><a href="${esc(block.footerLink.url)}" style="color:#6B7280;text-decoration:underline;">${esc(block.footerLink.label)}</a></p>` : ""}
      <p style="margin:0 0 6px 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#6B7280;">${block.lang === "en" ? "findr — The item you're looking for exists somewhere." : "findr — L'objet que tu cherches existe quelque part."}</p>
      <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#9CA3AF;">
        <a href="mailto:${CONTACT_EMAIL}" style="color:#9CA3AF;text-decoration:underline;">${CONTACT_EMAIL}</a>
        &nbsp;·&nbsp;
        <a href="${SITE_URL}/mon-espace" style="color:#9CA3AF;text-decoration:underline;">${block.lang === "en" ? "My account" : "Mon espace"}</a>
      </p>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

export type EmailType =
  | "message_digest"
  | "alert_digest"
  | "message_report"
  | "welcome"
  | "new_proposal"
  | "proposal_accepted"
  | "payment_confirmed"
  | "ship_from_needed"
  | "parcel_in_transit"
  | "shipped"
  | "shipment_detected"
  | "tracking_review"
  | "label_ready"
  | "label_rejected"
  | "label_reminder"
  | "label_expired"
  | "scan_reminder"
  | "scan_expired"
  | "delivered"
  | "funds_released"
  | "auto_release"
  | "refund"
  | "dispute_opened"
  | "dispute_received"
  | "dispute_resolved_buyr"
  | "dispute_resolved_findr"
  | "chargeback_opened"
  | "review_invite"
  | "review_reminder"
  | "reservation_reminder"
  | "waitlist_signup"
  | "waitlist_welcome"
  | "waitlist_confirm"
  | "waitlist_invite"
  | "waitlist_account_invite";

// deno-lint-ignore no-explicit-any
type Data = Record<string, any>;

const money = (v: unknown) => `${Number(v ?? 0).toFixed(2).replace(".", ",")} €`;

/** Contexte de vente lu dans les données de l'email ; le prénom du destinataire vient de firstName. */
function saleContext(data: Data, audience: "findr" | "buyr"): SaleContext {
  return {
    labelFlow: data.labelFlow === true,
    findrFirstName: audience === "findr" ? data.firstName : data.findrFirstName,
    buyrFirstName: audience === "buyr" ? data.firstName : data.buyrFirstName,
    deadlineAt: data.deadlineAt ?? null,
    weightKg: data.weightKg ?? null,
    hasShipFrom: data.hasShipFrom === true,
    totalPaid: data.totalPaid ?? null,
  };
}

/** Construit sujet + HTML pour un type d'email donné. */
export function buildEmail(
  type: EmailType,
  data: Data,
): { subject: string; html: string } {
  const first = esc(data.firstName ?? data.name ?? "").trim();
  const hello = first ? `Salut ${first},` : "Salut,";
  const transactionUrl = data.reservationId
    ? `${SITE_URL}/transaction/${encodeURIComponent(String(data.reservationId))}`
    : `${SITE_URL}/mon-espace`;
  const shipFromUrl = `${SITE_URL}${SHIP_FROM_PATH}`;

  switch (type) {
    case "message_digest": {
      const en = data.locale === "en";
      const count = Math.max(0, Number(data.count) || 0);
      const subject = en
        ? `You have ${count} new message${count === 1 ? "" : "s"} on findr`
        : `Tu as ${count} nouveau${count === 1 ? "" : "x"} message${count === 1 ? "" : "s"} sur findr`;
      const exchanges = (Array.isArray(data.exchanges) ? data.exchanges : []) as DigestExchange[];
      const otherCount = Math.max(0, Number(data.otherCount) || 0) + Math.max(0, exchanges.length - 5);
      const hi = en ? (first ? `Hi ${first},` : "Hi,") : hello;
      const preview = (e: DigestExchange) => Array.from(String(e.preview ?? "")).slice(0, 80).join("");
      const nameOf = (e: DigestExchange) => String(e.name || (en ? "User" : "Utilisateur")).trim();
      const role = (e: DigestExchange) => (e.role === "buyr" ? "buyr" : "findr");
      const msgCount = (n: number) => `${n} message${n === 1 ? "" : "s"}`;
      const safety = en
        ? "For your safety, always reply through findr: do not reply to this email, and never pay outside the platform."
        : "Pour ta sécurité, réponds toujours depuis findr : ne réponds pas à cet email, et ne paie jamais en dehors de la plateforme.";
      const footerLink = {
        label: en ? "Manage my message emails" : "Gérer mes emails de messages",
        url: `${SITE_URL}/mon-espace?section=compte#notifications`,
      };
      const inboxUrl = `${SITE_URL}/messagerie`;
      if (exchanges.length === 1 && !otherCount) {
        const e = exchanges[0];
        const name = nameOf(e);
        const n = Math.max(1, Number(e.count) || 0);
        const threadUrl = `${inboxUrl}/${encodeURIComponent(String(e.searchId))}?with=${encodeURIComponent(String(e.partnerId))}`;
        return {
          subject,
          html: renderEmail({
            lang: en ? "en" : "fr",
            eyebrow: en ? "New message" : "Nouveau message",
            title: en ? `${name} wrote to you` : `${name} t'a écrit`,
            paragraphs: [
              hi,
              en
                ? `<strong>${esc(name)}</strong> sent you ${msgCount(n)} about “${esc(e.title)}”.`
                : `<strong>${esc(name)}</strong> t'a envoyé ${msgCount(n)} à propos de « ${esc(e.title)} ».`,
            ],
            facts: [
              { label: en ? "From" : "De", value: `${name} (${role(e)})` },
              { label: en ? "Item" : "Objet", value: String(e.title ?? "") },
              { label: en ? "Last message" : "Dernier message", value: en ? `“${preview(e)}”` : `« ${preview(e)} »` },
            ],
            cta: { label: en ? "Reply on findr" : "Répondre sur findr", url: threadUrl },
            secondary: { label: en ? "See all my messages" : "Voir toute ma messagerie", url: inboxUrl },
            footnote: safety,
            footerLink,
          }),
        };
      }
      const card = (e: DigestExchange) => {
        const n = Math.max(0, Number(e.count) || 0);
        const quoted = en ? `“${esc(preview(e))}”` : `« ${esc(preview(e))} »`;
        return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM};border-radius:10px;margin:0 0 10px 0;"><tr><td style="padding:14px 18px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:${NAVY};"><div><strong>${esc(nameOf(e))}</strong> · ${role(e)}</div><div style="color:#6B7280;">${esc(e.title)}</div><div style="margin:4px 0;">${quoted}</div><div style="font-size:12px;color:#6B7280;">${msgCount(n)}</div></td></tr></table>`;
      };
      return {
        subject,
        html: renderEmail({
          lang: en ? "en" : "fr",
          eyebrow: en ? "New messages" : "Nouveaux messages",
          title: en ? `You have ${count} new messages` : `Tu as ${count} nouveaux messages`,
          paragraphs: [
            hi,
            en ? "Here are the conversations waiting for you:" : "Voici les conversations qui t'attendent :",
            exchanges.slice(0, 5).map(card).join(""),
            ...(otherCount ? [en
              ? `and ${otherCount} more conversation${otherCount === 1 ? "" : "s"}`
              : otherCount === 1 ? "et 1 autre conversation" : `et ${otherCount} autres conversations`] : []),
          ],
          cta: { label: en ? "Open my messages" : "Ouvrir ma messagerie", url: inboxUrl },
          footnote: safety,
          footerLink,
        }),
      };
    }
    case "alert_digest": {
      const en = data.locale === "en";
      const count = Math.max(0, Number(data.count) || 0);
      const one = count === 1;
      const subject = en
        ? `${count} new search${one ? "" : "es"} match${one ? "es" : ""} your alerts`
        : `${count} nouvelle${one ? "" : "s"} recherche${one ? "" : "s"} ${one ? "correspond" : "correspondent"} à tes alertes`;
      const rows = (Array.isArray(data.searches) ? data.searches : []) as Array<{
        id: string;
        title: string;
        category: string | null;
      }>;
      const otherCount = Math.max(0, Number(data.otherCount) || 0);
      const hi = en ? (first ? `Hi ${first},` : "Hi,") : hello;
      const card = (s: { id: string; title: string; category: string | null }) =>
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM};border-radius:10px;margin:0 0 10px 0;"><tr><td style="padding:14px 18px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:${NAVY};"><a href="${SITE_URL}/recherche/${esc(
          s.id,
        )}" style="color:${NAVY};font-weight:bold;text-decoration:none;">${esc(s.title)}</a>${
          s.category ? `<div style="color:#6B7280;font-size:12px;">${esc(s.category)}</div>` : ""
        }</td></tr></table>`;
      return {
        subject,
        html: renderEmail({
          lang: en ? "en" : "fr",
          eyebrow: en ? "New searches" : "Nouvelles recherches",
          title: subject,
          paragraphs: [
            hi,
            en
              ? "Here are the searches published since yesterday that match your alerts:"
              : "Voici les recherches publiées depuis hier qui correspondent à tes alertes :",
            rows.map(card).join(""),
            ...(otherCount
              ? [
                  en
                    ? `and ${otherCount} more search${otherCount === 1 ? "" : "es"}`
                    : otherCount === 1
                      ? "et 1 autre recherche"
                      : `et ${otherCount} autres recherches`,
                ]
              : []),
          ],
          cta: { label: en ? "See all searches" : "Voir toutes les recherches", url: `${SITE_URL}/recherches` },
          footerLink: {
            label: en ? "Manage my alerts" : "Gérer mes alertes",
            url: `${SITE_URL}/favoris`,
          },
        }),
      };
    }
    case "welcome":
      return {
        subject: `Bienvenue sur Findr${first ? `, ${first}` : ""} !`,
        html: renderEmail({
          eyebrow: "Bienvenue",
          title: `Bienvenue sur Findr${first ? `, ${first}` : ""} !`,
          paragraphs: [
            `${hello} ravis de t'accueillir sur findr.`,
            "Ici, deux rôles cohabitent : en <strong>buyr</strong>, tu décris l'objet que tu cherches ; en <strong>findr</strong>, tu déniches des trouvailles pour les autres et tu es rémunéré pour ça.",
            "Le versement au findr intervient après la confirmation de réception de l'objet.",
          ],
          cta: { label: "Poster ma première recherche", url: `${SITE_URL}/poster` },
          secondary: { label: "Découvrir les recherches en cours", url: `${SITE_URL}/recherches` },
        }),
      };

    case "new_proposal":
      return {
        subject: `Tu as reçu une proposition pour « ${data.searchTitle ?? "ta recherche"} »`,
        html: renderEmail({
          eyebrow: "Nouvelle proposition",
          title: `Une proposition vient d'arriver`,
          imageUrl: data.imageUrl ?? null,
          paragraphs: [
            `${hello} <strong>${esc(data.findrName ?? "un findr")}</strong> a répondu à ta recherche « ${esc(
              data.searchTitle ?? "",
            )} ».`,
          ],
          facts: [
            { label: "Objet", value: data.proposalTitle ?? "—" },
            { label: "Prix proposé", value: money(data.price) },
            { label: "Findr", value: data.findrName ?? "—" },
          ],
          cta: {
            label: "Voir la proposition",
            url: `${SITE_URL}/recherche/${esc(data.searchId ?? "")}`,
          },
        }),
      };

    case "proposal_accepted": {
      const ctx = saleContext(data, "findr");
      const subject = findrAcceptedSubject(ctx);
      const needsAddress = ctx.labelFlow && !ctx.hasShipFrom;
      return {
        subject,
        html: renderEmail({
          eyebrow: "Proposition acceptée",
          title: subject,
          paragraphs: findrAcceptedParagraphs(ctx).map(esc),
          facts: [
            { label: "Objet", value: data.itemTitle ?? "—" },
            { label: "Montant net prévu pour le versement", value: money(data.payoutAmount) },
          ],
          cta: needsAddress
            ? { label: "Renseigner mon adresse", url: shipFromUrl }
            : { label: "Voir la transaction", url: transactionUrl },
          ...(needsAddress ? { secondary: { label: "Voir la transaction", url: transactionUrl } } : {}),
        }),
      };
    }

    case "payment_confirmed": {
      const ctx = saleContext(data, "buyr");
      const subject = buyrPaymentSubject(ctx);
      const weight = weightLabelFr(ctx.weightKg);
      return {
        subject,
        html: renderEmail({
          eyebrow: "Paiement confirmé",
          title: subject,
          paragraphs: [esc(buyrPaymentText(ctx))],
          facts: [
            { label: "Objet", value: data.itemTitle ?? "—" },
            { label: "Total payé", value: money(ctx.totalPaid) },
            ...(ctx.labelFlow && weight ? [{ label: "Poids annoncé", value: weight }] : []),
          ],
          cta: { label: ctx.labelFlow ? "Fournir l'étiquette" : "Choisir ma livraison", url: transactionUrl },
        }),
      };
    }

    case "ship_from_needed": {
      const ctx = saleContext(data, "findr");
      return {
        subject: "Renseigne ton adresse d'expédition",
        html: renderEmail({
          eyebrow: "Adresse d'expédition",
          title: "Renseigne ton adresse d'expédition",
          paragraphs: [esc(shipFromNeededText(ctx))],
          facts: data.itemTitle ? [{ label: "Objet", value: data.itemTitle }] : undefined,
          cta: { label: "Renseigner mon adresse", url: shipFromUrl },
          secondary: { label: "Voir la transaction", url: transactionUrl },
        }),
      };
    }

    case "parcel_in_transit":
      return {
        subject: "Ton colis est en route",
        html: renderEmail({
          eyebrow: "Expédition",
          title: "Ton colis est en route",
          paragraphs: ["Le transporteur a scanné ton colis."],
          facts: [
            ...(data.carrier ? [{ label: "Transporteur", value: String(data.carrier) }] : []),
            ...(data.trackingNumber ? [{ label: "Numéro de suivi", value: String(data.trackingNumber) }] : []),
          ],
          ...trackingButtons(data, transactionUrl),
        }),
      };

    case "shipment_detected":
      return {
        subject: "Colis expédié, en route",
        html: renderEmail({
          eyebrow: "Expédition",
          title: "Colis expédié, en route",
          paragraphs: [`${hello} le transporteur a scanné ton colis : il est en route vers ${esc(String(data.buyrFirstName ?? "").trim() || "le buyr")}.`],
          facts: [
            ...(data.trackingNumber ? [{ label: "Numéro de suivi", value: String(data.trackingNumber) }] : []),
            ...(data.carrier ? [{ label: "Transporteur", value: String(data.carrier) }] : []),
          ],
          cta: { label: "Voir la transaction", url: transactionUrl },
        }),
      };

    case "shipped": {
      const trackUrl = trackingUrl(data.carrier, data.trackingNumber);
      return {
        subject: "Ton objet est en route !",
        html: renderEmail({
          eyebrow: "Expédition",
          title: "Ton objet est en route !",
          paragraphs: [
            `${hello} le findr vient d'expédier ton objet.`,
            trackUrl
              ? `Suis l'avancée de ton colis directement chez le transporteur : <a href="${esc(
                  trackUrl,
                )}" style="color:${NAVY};font-weight:bold;">${esc(data.trackingNumber ?? "")}</a>`
              : "Le numéro de suivi te sera communiqué prochainement.",
          ],
          facts: [
            { label: "Numéro de suivi", value: data.trackingNumber ?? "—" },
            ...(data.carrier ? [{ label: "Transporteur", value: data.carrier }] : []),
            ...(data.itemTitle ? [{ label: "Objet", value: data.itemTitle }] : []),
          ],
          ...trackingButtons(data, transactionUrl),
        }),
      };
    }


    case "tracking_review":
      return {
        subject: "Suivi à vérifier — versement en revue",
        html: renderEmail({
          eyebrow: "Suivi à vérifier",
          title: "Le suivi de ton colis doit être vérifié",
          paragraphs: [
            data.role === "team" ? `La transaction ${esc(data.reservationId)} nécessite un examen du suivi.` : `${hello} le transporteur ne confirme pas encore le suivi de ce colis.`,
            data.reason === "old" ? "Ce numéro correspond à un envoi antérieur au paiement." : "Aucun événement de suivi fiable n'a été confirmé dans le délai prévu.",
            "Le versement est en revue : aucun versement automatique ne sera effectué avant l'examen par l'équipe findr.",
          ],
          cta: { label: "Voir la transaction", url: transactionUrl },
        }),
      };

    case "label_ready":
      if (data.audience === "findr") {
        const buyrName = String(data.buyrFirstName || "Le buyr");
        return {
          subject: `${data.buyrFirstName || "Le buyr"} t'a envoyé l'étiquette d'expédition`,
          html: renderEmail({
            eyebrow: "Étiquette d'expédition",
            title: `${buyrName} t'a envoyé l'étiquette d'expédition`,
            paragraphs: [
              "Étiquette fournie par l'acheteur : vérifie qu'elle porte bien le logo du transporteur avant de l'imprimer.",
              data.labelAttached
                ? "L'étiquette est jointe à cet email."
                : "Ton étiquette est disponible sur ta page de transaction.",
            ],
            facts: [
              ...(data.carrier ? [{ label: "Transporteur", value: String(data.carrier) }] : []),
              ...(data.trackingNumber ? [{ label: "Suivi", value: String(data.trackingNumber) }] : []),
            ],
            cta: { label: "Voir la transaction", url: transactionUrl },
          }),
        };
      }
      return {
        subject: "Tu peux créer l'étiquette d'envoi",
        html: renderEmail({
          eyebrow: "Étiquette d'envoi",
          title: "L'étiquette peut être créée",
          paragraphs: [
            `${hello} le findr a renseigné son adresse d'expédition.`,
            "Tu peux maintenant créer l'étiquette d'envoi <strong>dans les 3 jours</strong> et la fournir depuis la page de la transaction.",
          ],
          facts: data.itemTitle ? [{ label: "Objet", value: data.itemTitle }] : undefined,
          cta: { label: "Voir la transaction", url: transactionUrl },
        }),
      };

    case "label_rejected": {
      const findrName = esc(String(data.findrFirstName || "Le findr"));
      return {
        subject: `${String(data.findrFirstName || "Le findr")} n'a pas pu utiliser l'étiquette`,
        html: renderEmail({
          eyebrow: "Étiquette d'expédition",
          title: `${String(data.findrFirstName || "Le findr")} n'a pas pu utiliser l'étiquette`,
          paragraphs: [
            `${findrName} n'a pas pu utiliser l'étiquette. Envoie-en une nouvelle sous 48 h.`,
          ],
          facts: data.reason ? [{ label: "Motif", value: String(data.reason) }] : undefined,
          cta: { label: "Voir la transaction", url: transactionUrl },
        }),
      };
    }

    case "label_reminder":
      return {
        subject: `Il te reste ${String(data.remaining || "peu de temps")} pour fournir l'étiquette`,
        html: renderEmail({
          eyebrow: "Étiquette d'expédition",
          title: `Il te reste ${esc(String(data.remaining || "peu de temps"))} pour fournir l'étiquette`,
          paragraphs: [`${hello} sans étiquette avant l'échéance, la vente sera annulée et tu seras intégralement remboursé.`],
          cta: { label: "Voir la transaction", url: transactionUrl },
        }),
      };

    case "label_expired":
      return {
        subject: "Vente annulée : l'étiquette n'a pas été fournie à temps",
        html: renderEmail({
          eyebrow: "Annulation",
          title: "Vente annulée",
          paragraphs: [
            `${hello} vente annulée : l'étiquette n'a pas été fournie à temps. Tu n'as rien à faire côté envoi.`,
            ...(data.audience === "buyr" ? ["Tu as été intégralement remboursé, frais de service compris. Le remboursement apparaît généralement sous <strong>5 à 10 jours ouvrés</strong>."] : []),
          ],
          facts: data.audience === "buyr" ? [{ label: "Montant remboursé (frais inclus)", value: money(data.amount) }] : undefined,
          cta: { label: "Voir la transaction", url: transactionUrl },
        }),
      };

    case "scan_reminder":
      if (data.role === "team") {
        return {
          subject: "Colis non scanné depuis 5 jours",
          html: renderEmail({
            eyebrow: "Alerte interne",
            title: "Colis non scanné depuis 5 jours",
            paragraphs: [
              `La transaction ${esc(data.reservationId)} : l'étiquette a été fournie il y a 5 jours et le transporteur n'a encore scanné aucun colis.`,
              `Sans scan, la vente sera annulée automatiquement et le buyr intégralement remboursé dans ${esc(String(data.remaining || "peu de temps"))}.`,
            ],
            cta: { label: "Voir la transaction", url: transactionUrl },
          }),
        };
      }
      return {
        subject: `Pense à déposer ton colis : il te reste ${String(data.remaining || "peu de temps")} avant l'annulation de la vente`,
        html: renderEmail({
          eyebrow: "Dépôt du colis",
          title: `Pense à déposer ton colis : il te reste ${esc(String(data.remaining || "peu de temps"))} avant l'annulation de la vente`,
          paragraphs: [
            `${hello} le transporteur n'a encore scanné aucun colis pour cette vente. Dépose-le avant l'échéance : sans scan, la vente sera annulée et le buyr intégralement remboursé.`,
          ],
          cta: { label: "Voir la transaction", url: transactionUrl },
        }),
      };

    case "scan_expired":
      return {
        subject: data.audience === "buyr"
          ? "Vente annulée : le colis n'a pas été scanné dans le délai"
          : "Vente annulée : aucun scan du transporteur dans les 7 jours",
        html: renderEmail({
          eyebrow: "Annulation",
          title: "Vente annulée",
          paragraphs: data.audience === "buyr"
            ? [
              `${hello} vente annulée : le colis n'a pas été scanné par le transporteur dans le délai. Tu es intégralement remboursé.`,
              "Le remboursement, frais de service compris, apparaît généralement sous <strong>5 à 10 jours ouvrés</strong>.",
            ]
            : [`${hello} vente annulée : aucun scan du transporteur dans les 7 jours.`],
          facts: data.audience === "buyr" ? [{ label: "Montant remboursé (frais inclus)", value: money(data.amount) }] : undefined,
          cta: { label: "Voir la transaction", url: transactionUrl },
        }),
      };

    case "delivered":
      return {
        subject: "Ton colis est arrivé — confirme la réception",
        html: renderEmail({
          eyebrow: "Livraison",
          title: "Ton colis est arrivé",
          paragraphs: [
            `${hello} le transporteur a marqué ton colis comme livré.`,
            "Confirme la réception pour déclencher le versement au findr. <strong>Sans action de ta part, le versement sera déclenché automatiquement sous 48 h.</strong>",
          ],
          ...(trackingUrl(data.carrier, data.trackingNumber)
            ? {
                cta: { label: "Suivre mon colis", url: trackingUrl(data.carrier, data.trackingNumber)! },
                secondary: [
                  { label: "Voir la transaction", url: transactionUrl },
                  { label: "Signaler un problème", url: transactionUrl },
                ],
              }
            : {
                cta: { label: "Voir la transaction", url: transactionUrl },
                secondary: { label: "Signaler un problème", url: transactionUrl },
              }),
        }),
      };

    case "funds_released":
      return {
        subject: `Tu as reçu ton paiement : ${money(data.amount)}`,
        html: renderEmail({
          eyebrow: "Paiement",
          title: `Tu as reçu ${money(data.amount)}`,
          paragraphs: [
            `${hello} le paiement de ta trouvaille a été versé sur ton compte Stripe.`,
            "Selon ta banque, le virement peut prendre quelques jours ouvrés avant d'apparaître sur ton compte bancaire.",
          ],
          facts: [
            { label: "Montant net", value: money(data.amount) },
            ...(data.itemTitle ? [{ label: "Objet", value: data.itemTitle }] : []),
          ],
          cta: { label: "Voir la transaction", url: transactionUrl },
        }),
      };

    case "auto_release": {
      const isFindr = data.role === "findr";
      return {
        subject: isFindr
          ? "Ton versement a été déclenché automatiquement"
          : "Le versement a été déclenché automatiquement",
        html: renderEmail({
          eyebrow: "Versement automatique",
          title: isFindr
            ? "Ton versement a été déclenché automatiquement"
            : "Le versement a été déclenché automatiquement",
          paragraphs: [
            `${hello} 48 h se sont écoulées depuis la livraison sans confirmation ni signalement.`,
            isFindr
              ? "Conformément aux CGV, le versement a donc été déclenché automatiquement : il est effectué par Stripe."
              : "Conformément aux CGV, le versement au findr a donc été déclenché automatiquement.",
          ],
          facts: [
            ...(data.amount ? [{ label: "Montant", value: money(data.amount) }] : []),
            ...(data.itemTitle ? [{ label: "Objet", value: data.itemTitle }] : []),
          ],
          cta: { label: "Voir la transaction", url: transactionUrl },
        }),
      };
    }

    case "refund":
      return {
        subject: "Ta commande a été annulée — remboursement en cours",
        html: renderEmail({
          eyebrow: "Annulation",
          title: "Ta commande a été annulée",
          paragraphs: [
            `${hello} la transaction a été annulée${
              data.reason ? ` : ${esc(data.reason)}` : ""
            }.`,
            "Le remboursement a été demandé auprès de ta banque. Il apparaît généralement sous <strong>5 à 10 jours ouvrés</strong> selon ton établissement.",
          ],
          facts: [
            { label: "Montant remboursé (frais inclus)", value: money(data.amount) },
            ...(data.itemTitle ? [{ label: "Objet", value: data.itemTitle }] : []),
          ],
          cta: { label: "Voir la transaction", url: transactionUrl },
        }),
      };

    case "dispute_opened":
      return {
        subject: "Un problème a été signalé sur ta transaction",
        html: renderEmail({
          eyebrow: "Signalement",
          title: "Un problème a été signalé",
          paragraphs: [
            `${hello} le buyr a signalé un problème concernant ta transaction. Le versement est suspendu le temps de l'examen.`,
            "Tu peux répondre directement via la messagerie pour apporter tes éléments. L'équipe findr examine la situation et tranchera de manière impartiale.",
          ],
          facts: [
            ...(data.itemTitle ? [{ label: "Objet", value: data.itemTitle }] : []),
            { label: "Motif du signalement", value: data.reasonLabel ?? "Non précisé" },
          ],
          cta: {
            label: "Voir la transaction",
            url: transactionUrl,
          },
        }),
      };

    case "dispute_received":
      return {
        subject: "Ton signalement a bien été enregistré",
        html: renderEmail({
          eyebrow: "Signalement",
          title: "Nous avons reçu ton signalement",
          paragraphs: [
            `${hello} ton signalement a bien été enregistré. Le versement au findr est suspendu : aucune somme ne lui sera versée avant la fin de l'examen.`,
            "L'équipe findr examine ta réclamation et revient vers toi sous 48 heures ouvrées. Tu peux ajouter des éléments à tout moment via la messagerie.",
          ],
          facts: [
            ...(data.itemTitle ? [{ label: "Objet", value: data.itemTitle }] : []),
            { label: "Motif du signalement", value: data.reasonLabel ?? "Non précisé" },
          ],
          cta: {
            label: "Voir la transaction",
            url: transactionUrl,
          },
        }),
      };

    case "dispute_resolved_buyr": {
      const refunded = data.outcome === "rembourse_buyr";
      return {
        subject: refunded
          ? "Litige résolu — tu es remboursé"
          : "Litige résolu — décision de l'équipe findr",
        html: renderEmail({
          eyebrow: "Litige résolu",
          title: refunded ? "Ta réclamation a été acceptée" : "Décision sur ton signalement",
          paragraphs: [
            refunded
              ? `${hello} après examen des éléments, ta réclamation a été acceptée. La transaction est annulée et tu es intégralement remboursé, frais de service inclus.`
              : `${hello} après examen des éléments, l'équipe findr a estimé que la transaction devait être réglée au findr. Le paiement a donc été versé.`,
            refunded
              ? "Le remboursement apparaît généralement sous 5 à 10 jours ouvrés selon ta banque."
              : "Si tu penses que des éléments n'ont pas été pris en compte, réponds à cet email : nous réexaminerons le dossier.",
          ],
          facts: [
            ...(data.itemTitle ? [{ label: "Objet", value: data.itemTitle }] : []),
            ...(data.amount ? [{ label: refunded ? "Montant remboursé" : "Montant versé", value: money(data.amount) }] : []),
            ...(data.notes ? [{ label: "Motif de la décision", value: data.notes }] : []),
          ],
          cta: { label: "Voir la transaction", url: transactionUrl },
        }),
      };
    }

    case "dispute_resolved_findr": {
      const refunded = data.outcome === "rembourse_buyr";
      return {
        subject: refunded
          ? "Litige résolu — le buyr a été remboursé"
          : "Litige résolu — ton versement est déclenché",
        html: renderEmail({
          eyebrow: "Litige résolu",
          title: refunded ? "Le buyr a été remboursé" : "Ton versement est déclenché",
          paragraphs: [
            refunded
              ? `${hello} après examen des éléments, l'équipe findr a décidé de rembourser intégralement le buyr. La transaction est annulée.`
              : `${hello} après examen des éléments, l'équipe findr a tranché en ta faveur. Le versement te sera effectué par Stripe.`,
            refunded
              ? "Si tu souhaites apporter des éléments complémentaires, réponds à cet email."
              : "Le virement arrive généralement sous 1 à 3 jours ouvrés selon ta banque.",
          ],
          facts: [
            ...(data.itemTitle ? [{ label: "Objet", value: data.itemTitle }] : []),
            ...(data.amount && !refunded ? [{ label: "Montant versé", value: money(data.amount) }] : []),
            ...(data.notes ? [{ label: "Motif de la décision", value: data.notes }] : []),
          ],
          cta: { label: "Voir la transaction", url: transactionUrl },
        }),
      };
    }

    case "chargeback_opened":
      return {
        subject: "Contestation bancaire sur une transaction déjà réglée",
        html: renderEmail({
          eyebrow: "Contestation bancaire",
          title: "Une contestation bancaire a été ouverte",
          paragraphs: [
            `${hello} une contestation bancaire a été ouverte sur une transaction déjà réglée.`,
            `Conformément à l'article 12 de nos CGV, le montant de <strong>${money(
              data.amount,
            )}</strong> sera déduit de tes prochains versements. Aucune action n'est requise de ta part pour l'instant.`,
            "Si la contestation est finalement rejetée par la banque, ce montant sera automatiquement annulé.",
          ],
          facts: [
            ...(data.itemTitle ? [{ label: "Objet", value: data.itemTitle }] : []),
            { label: "Montant concerné", value: money(data.amount) },
          ],
          cta: { label: "Voir la transaction", url: transactionUrl },
        }),
      };


    case "review_invite": {
      const item = data.itemTitle ? ` « ${esc(String(data.itemTitle))} »` : "";
      return {
        subject: "Laisse ton avis",
        html: renderEmail({
          eyebrow: "Avis",
          title: "Laisse ton avis",
          paragraphs: [
            `${hello} ta vente${item} est terminée. Tu as <strong>3 jours</strong> pour laisser ton avis.`,
            "Ton avis reste invisible tant que vous n'avez pas tous les deux donné le vôtre, ou jusqu'à la fin des 3 jours.",
          ],
          cta: { label: "Laisser mon avis", url: `${transactionUrl}?avis=1` },
        }),
      };
    }

    case "review_reminder": {
      const item = data.itemTitle ? ` sur « ${esc(String(data.itemTitle))} »` : "";
      return {
        subject: "Il te reste 24 h pour donner ton avis",
        html: renderEmail({
          eyebrow: "Avis",
          title: "Il te reste 24 h pour donner ton avis",
          paragraphs: [
            `${hello} il te reste 24 h pour donner ton avis${item}.`,
            "Passé ce délai, une note automatique de 5 étoiles sera publiée à ta place.",
          ],
          cta: { label: "Laisser mon avis", url: `${transactionUrl}?avis=1` },
        }),
      };
    }

    case "reservation_reminder":
      return {
        subject: "Ta réservation expire dans 2 jours",
        html: renderEmail({
          eyebrow: "Réservation",
          title: "Ta réservation expire dans 2 jours",
          paragraphs: [
            `${hello} ta réservation exclusive sur « ${esc(
              data.searchTitle ?? "une recherche",
            )} » arrive à échéance dans 2 jours.`,
            "Passé ce délai, la recherche redevient ouverte à tous les findrs. Fais ta proposition ou demande un renouvellement dès maintenant.",
          ],
          cta: {
            label: "Faire ma proposition",
            url: `${SITE_URL}/proposition/${esc(data.searchId ?? "")}`,
          },
          secondary: { label: "Renouveler ma réservation", url: `${SITE_URL}/recherche/${esc(data.searchId ?? "")}` },
        }),
      };

    case "waitlist_welcome":
      return {
        subject: "Bienvenue chez les beta testeurs Findr",
        html: renderEmail({
          documentTitle: "Bienvenue chez les beta testeurs Findr",
          paragraphs: [
            `Merci${first ? ` ${first}` : ""}, c'est officiel : tu es beta testeur de Findr.`,
            "On te tient au courant de l'avancée du projet au fur et à mesure.",
            "L'équipe Findr",
          ],
        }),
      };



    case "waitlist_confirm":
      return {
        subject: "Confirme ton inscription à findr",
        html: renderEmail({
          documentTitle: "Confirme ton inscription à findr",
          paragraphs: [
            `${hello} merci de ton intérêt pour findr !`,
            "Pour rejoindre la liste d'attente, confirme ton adresse email en cliquant sur le bouton ci-dessous.",
            "Si tu n'es pas à l'origine de cette demande, ignore ce message : ton adresse sera supprimée.",
          ],
          cta: { label: "Confirmer mon inscription", url: String(data.confirmUrl ?? SITE_URL) },
        }),
      };

    case "waitlist_invite":
      return {
        subject: "Ton compte findr : veux-tu être prévenu(e) de l'ouverture ?",
        html: renderEmail({
          documentTitle: "Ton compte findr : veux-tu être prévenu(e) de l'ouverture ?",
          paragraphs: [
            `${hello} tu as créé un compte sur findr alors que l'application est encore en bêta fermée. Pour être prévenu(e) de l'ouverture, confirme ton adresse.`,
          ],
          cta: { label: "Confirmer mon inscription", url: String(data.confirmUrl ?? SITE_URL) },
          footnote:
            "Si tu ne fais rien, rien ne sera enregistré et ton adresse sera retirée de la liste sous 7 jours. Pour supprimer ton compte, réponds simplement à ce message.",
        }),
      };

    case "waitlist_account_invite":
      return {
        subject: `Nouveau compte : invitation envoyée à ${esc(data.email ?? "")}`,
        html: renderEmail({
          eyebrow: "Liste d'attente",
          title: "Nouveau compte : invitation envoyée",
          paragraphs: [`Nouveau compte : invitation envoyée à ${esc(data.email ?? "")}.`],
          facts: [{ label: "Email", value: data.email ?? "—" }],
        }),
      };

    case "message_report":
      return {
        subject: `Nouveau signalement de message : ${esc(data.reasonLabel ?? "")}`,
        html: renderEmail({
          eyebrow: "Modération",
          title: "Un message a été signalé",
          paragraphs: ["Un utilisateur vient de signaler un message reçu dans la Messagerie."],
          facts: [
            { label: "Motif", value: String(data.reasonLabel ?? "—") },
            { label: "Message", value: Array.from(String(data.content ?? "")).slice(0, 500).join("") || "—" },
            ...(data.comment ? [{ label: "Commentaire", value: String(data.comment) }] : []),
          ],
          cta: { label: "Ouvrir les signalements", url: `${SITE_URL}/admin/signalements` },
        }),
      };

    case "waitlist_signup":
      return {
        subject: `Nouvelle inscription à la liste d'attente : ${esc(data.email ?? "")}`,
        html: renderEmail({
          eyebrow: "Liste d'attente",
          title: "Nouvelle inscription à la liste d'attente",
          paragraphs: [
            "Une nouvelle personne vient de rejoindre la liste d'attente findr.",
          ],
          facts: [
            { label: "Email", value: data.email ?? "—" },
            ...(data.count ? [{ label: "Total sur la liste", value: String(data.count) }] : []),
          ],
        }),
      };
  }
}
