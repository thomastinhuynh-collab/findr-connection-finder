export const SHARE_SITE = "https://findrapp.fr";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ShareSearch {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  image_urls: string[] | null;
  status: string | null;
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]!);
}

export function descriptionText(value: string | null): string {
  return Array.from((value ?? "")
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ").trim()).slice(0, 160).join("");
}

function imageUrl(search: ShareSearch): string {
  const candidate = search.image_urls?.[0] || search.image_url;
  if (candidate) {
    try {
      const url = new URL(candidate);
      if (url.protocol === "https:" && !url.username && !url.password) return url.href;
    } catch { /* An invalid photo must not break the preview. */ }
  }
  return `${SHARE_SITE}/social_share_1200x630.png`;
}

export function searchShareHtml(search: ShareSearch): string {
  const title = escapeHtml(`${search.title} — findr`);
  const description = escapeHtml(descriptionText(search.description));
  const destination = `${SHARE_SITE}/recherche/${search.id}`;
  const url = escapeHtml(destination);
  return `<!doctype html>
<html lang="fr"><head>
<meta charset="utf-8">
<title>${title}</title>
<meta name="description" content="${description}">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${escapeHtml(imageUrl(search))}">
<meta property="og:url" content="${url}">
<meta property="og:locale" content="fr_FR">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${url}">
<meta http-equiv="refresh" content="0;url=${url}">
<script>location.replace(${JSON.stringify(destination)});</script>
</head><body><a href="${url}">Voir la recherche sur findr</a></body></html>`;
}

/** Only the public listing's active rows may be returned, even with a privileged loader. */
export async function shareSearchResponse(
  request: Request,
  load: (id: string) => Promise<ShareSearch | null>,
  cors: Record<string, string> = {},
): Promise<Response> {
  const headers = { ...cors, "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405, headers: { ...headers, Allow: "GET, HEAD, OPTIONS" } });
  }
  const id = new URL(request.url).searchParams.get("id");
  const missing = () => new Response(request.method === "HEAD" ? null : "<!doctype html><html lang=\"fr\"><head><meta charset=\"utf-8\"><title>Recherche indisponible — findr</title></head><body>Recherche indisponible.</body></html>", { status: 404, headers });
  if (!id || !UUID.test(id)) return missing();
  try {
    const search = await load(id);
    if (!search || search.status !== "active" || search.id.toLowerCase() !== id.toLowerCase()) return missing();
    return new Response(request.method === "HEAD" ? null : searchShareHtml(search), { headers });
  } catch {
    return new Response(request.method === "HEAD" ? null : "Aperçu indisponible.", { status: 503, headers });
  }
}