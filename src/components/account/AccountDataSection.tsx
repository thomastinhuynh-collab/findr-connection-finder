import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { ACCOUNT_CARD, ACCOUNT_CARD_STYLE, ACCOUNT_H2 } from "./ui";

/** Bordeaux discret : la suppression reste visible sans crier. */
const BORDEAUX = "#7B2D26";
const CONFIRMATION_WORD = "supprimer";

/** Fichier JSON remis à la personne, construit dans le navigateur. */
function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Code d'erreur renvoyé par la fonction serveur, dans le corps ou dans la réponse HTTP. */
async function errorCode(data: unknown, error: unknown): Promise<string | null> {
  const fromBody = (data as { error?: string } | null)?.error;
  if (fromBody) return fromBody;
  if (error && typeof error === "object" && "context" in error) {
    const response = (error as { context: Response }).context;
    return await response.json().then((b) => (b as { error?: string } | null)?.error ?? null).catch(() => null);
  }
  return null;
}

/** « Mes données » : télécharger une copie de ses données, ou supprimer son compte. */
const AccountDataSection = () => {
  const { t } = useTranslation();
  const { signOut } = useAuth();
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [word, setWord] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const confirmed = word.trim().toLowerCase() === CONFIRMATION_WORD;

  const exportData = async () => {
    setExporting(true);
    setExportError(null);
    const { data, error } = await supabase.functions.invoke("export-my-data", { body: {} });
    const code = await errorCode(data, error);
    setExporting(false);
    if (error || code) {
      setExportError(code === "export_rate_limited" ? t("accountData.exportRateLimited") : t("accountData.exportError"));
      return;
    }
    downloadJson(data, `findr-donnees-${new Date().toISOString().slice(0, 10)}.json`);
  };

  const deleteAccount = async () => {
    if (!confirmed) return;
    setDeleting(true);
    setDeleteError(null);
    const { data, error } = await supabase.functions.invoke("delete-my-account", { body: { confirmation: word.trim() } });
    const code = await errorCode(data, error);
    if (error || code) {
      setDeleting(false);
      setDeleteError(
        code === "sale_in_progress" ? t("accountData.saleInProgress")
          : code === "dispute_open" ? t("accountData.disputeOpen")
            : code === "checkout_in_progress" ? t("accountData.checkoutInProgress")
              : t("accountData.deleteError"),
      );
      return;
    }
    if ((data as { stripe_account_to_close?: boolean } | null)?.stripe_account_to_close) {
      setDeleteError(t("accountData.stripeReminder"));
    }
    await signOut();
  };

  return (
    <section aria-labelledby="account-data-heading" className={ACCOUNT_CARD} style={ACCOUNT_CARD_STYLE}>
      <h2 id="account-data-heading" className="mb-2" style={ACCOUNT_H2}>{t("accountData.title")}</h2>
      <p className="text-sm leading-relaxed" style={{ color: "#4B5563" }}>{t("accountData.intro")}</p>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button type="button" variant="outline" onClick={exportData} disabled={exporting} className="min-h-11">
          {t("accountData.export")}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setDialogOpen(true)} className="min-h-11" style={{ color: BORDEAUX }}>
          {t("accountData.delete")}
        </Button>
      </div>

      {exporting && <p role="status" className="mt-2 text-xs text-muted-foreground">{t("accountData.exporting")}</p>}
      {exportError && <p role="alert" className="mt-2 text-xs" style={{ color: BORDEAUX }}>{exportError}</p>}

      <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) { setWord(""); setDeleteError(null); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("accountData.deleteTitle")}</DialogTitle>
            <DialogDescription>
              <span className="block">{t("accountData.deleteDescription1")}</span>
              <span className="mt-2 block">{t("accountData.deleteDescription2")}</span>
              <span className="mt-2 block">{t("accountData.deleteDescription3")}</span>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="delete-confirmation" className="text-sm">{t("accountData.deleteWordLabel")}</Label>
            <Input
              id="delete-confirmation"
              value={word}
              onChange={(e) => setWord(e.target.value)}
              autoComplete="off"
              aria-invalid={!confirmed}
            />
          </div>
          {deleteError && <p role="alert" className="text-xs" style={{ color: BORDEAUX }}>{deleteError}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} disabled={deleting}>
              {t("accountData.cancel")}
            </Button>
            <Button type="button" onClick={deleteAccount} disabled={!confirmed || deleting} className="min-h-11" style={{ backgroundColor: BORDEAUX, color: "#F5F0EA" }}>
              {deleting ? t("accountData.deleting") : t("accountData.deleteConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
};

export default AccountDataSection;
