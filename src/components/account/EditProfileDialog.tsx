import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile: { full_name?: string | null; bio?: string | null; city?: string | null } | null;
  onSaved: () => Promise<void> | void;
}

/** Fenêtre de modification du profil (nom, ville, description). */
const EditProfileDialog = ({ open, onOpenChange, profile, onSaved }: Props) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { user } = useAuth();
  const [form, setForm] = useState({ full_name: "", bio: "", city: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({ full_name: profile?.full_name || "", bio: profile?.bio || "", city: profile?.city || "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const save = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: form.full_name.trim() || null,
          bio: form.bio.trim() || null,
          city: form.city.trim() || null,
        } as any)
        .eq("user_id", user.id);
      if (error) throw error;
      await onSaved();
      toast({ title: t("mySpace.profileUpdated") });
      onOpenChange(false);
    } catch (err: any) {
      toast({ title: t("common.error"), description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle style={{ color: "#070E42" }}>{t("mySpace.ui.editProfile")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2 max-h-[70vh] overflow-y-auto pr-1">
          <div className="space-y-1.5">
            <Label htmlFor="edit-name">{t("mySpace.ui.fullName")}</Label>
            <Input id="edit-name" value={form.full_name} onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))} placeholder={t("mySpace.ui.fullNamePlaceholder")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-city">{t("mySpace.ui.city")}</Label>
            <Input id="edit-city" value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} placeholder={t("mySpace.ui.cityPlaceholder")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-bio">{t("mySpace.ui.bio")}</Label>
            <Textarea id="edit-bio" value={form.bio} onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))} placeholder={t("mySpace.ui.bioPlaceholder")} rows={4} maxLength={500} />
            <p className="text-xs" style={{ color: "#9A8F84" }}>{form.bio.length}/500</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            {t("mySpace.payments.cancel")}
          </Button>
          <Button onClick={save} disabled={saving} style={{ backgroundColor: "#070E42", color: "#F5F0EA" }}>
            {saving ? t("mySpace.ui.saving") : t("mySpace.ui.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default EditProfileDialog;
