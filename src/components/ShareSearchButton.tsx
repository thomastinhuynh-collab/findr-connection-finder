import { useState } from "react";
import { Share2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SHARE_SEARCH_PREVIEW_ENABLED } from "@/lib/featureFlags";

export function searchShareUrl(id: string, previewEnabled = SHARE_SEARCH_PREVIEW_ENABLED): string {
  if (!previewEnabled) return `https://findr-connection-finder.lovable.app/recherche/${encodeURIComponent(id)}`;
  const url = new URL(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/share-search`);
  url.searchParams.set("id", id);
  return url.href;
}

export default function ShareSearchButton({ searchId, title }: { searchId: string; title: string }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const share = async () => {
    setBusy(true);
    try {
      const url = searchShareUrl(searchId);
      if (typeof navigator.share === "function") {
        await navigator.share({ title: `${title} — findr`, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success(t("searchShare.copied"));
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) toast.error(t("searchShare.error"));
    } finally { setBusy(false); }
  };
  return <Button type="button" variant="outline" disabled={busy} onClick={share} className="min-h-11 gap-2">
    <Share2 className="h-4 w-4" aria-hidden="true" />{t("searchShare.button")}
  </Button>;
}