import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Package, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { hasShipFrom, normalizeShipFromPhone, validateShipFrom, type ShipFromFields } from "@/lib/shipFrom";

type Profile = {
  full_name?: string | null;
  ship_from_first_name?: string | null;
  ship_from_last_name?: string | null;
  ship_from_street?: string | null;
  ship_from_postal_code?: string | null;
  ship_from_city?: string | null;
  ship_from_phone?: string | null;
  ship_from_email?: string | null;
};

export const SHIP_FROM_ANCHOR = "adresse-expedition";

const fromProfile = (p: Profile, defaultEmail = ""): ShipFromFields => {
  const [first = "", ...rest] = (p.full_name ?? "").trim().split(/\s+/);
  return {
    first_name: p.ship_from_first_name ?? first,
    last_name: p.ship_from_last_name ?? rest.join(" "),
    street: p.ship_from_street ?? "",
    postal_code: p.ship_from_postal_code ?? "",
    city: p.ship_from_city ?? "",
    phone: p.ship_from_phone ?? "",
    email: p.ship_from_email ?? defaultEmail,
  };
};

const ShipFromCard = ({ profile, defaultEmail = "", onSaved }: { profile: Profile; defaultEmail?: string; onSaved: () => void }) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const saved = hasShipFrom(profile);
  const [editing, setEditing] = useState(!saved);
  const [fields, setFields] = useState<ShipFromFields>(() => fromProfile(profile, defaultEmail));
  const [touched, setTouched] = useState<Partial<Record<keyof ShipFromFields, boolean>>>({});
  const [saving, setSaving] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.location.hash === `#${SHIP_FROM_ANCHOR}`) {
      ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      setEditing(true);
    }
  }, []);

  const errors = validateShipFrom(fields);
  const valid = Object.keys(errors).length === 0;
  const hasSavedPart = !!(
    profile.ship_from_street ||
    profile.ship_from_postal_code ||
    profile.ship_from_city ||
    profile.ship_from_phone ||
    profile.ship_from_email
  );

  const save = async () => {
    setTouched({ first_name: true, last_name: true, street: true, postal_code: true, city: true, phone: true, email: true });
    if (!valid) return;
    setSaving(true);
    const { error } = await supabase.rpc("update_ship_from", {
      _first_name: fields.first_name,
      _last_name: fields.last_name,
      _street: fields.street,
      _postal_code: fields.postal_code,
      _city: fields.city,
      _phone: normalizeShipFromPhone(fields.phone),
      _email: fields.email.trim(),
      _country: "FR",
    });
    setSaving(false);
    if (error) {
      toast({ title: t("shipFrom.saveError"), variant: "destructive" });
      return;
    }
    toast({ title: t("shipFrom.saved") });
    setEditing(false);
    onSaved();
  };

  const field = (key: keyof ShipFromFields, extra: Partial<React.ComponentProps<typeof Input>> = {}) => {
    const showError = !!((touched[key] || (hasSavedPart && !fields[key].trim())) && errors[key]);
    return (
      <div className="space-y-1">
        <Label htmlFor={`ship-from-${key}`}>{t(`shipFrom.fields.${key}`)}</Label>
        <Input
          id={`ship-from-${key}`}
          value={fields[key]}
          onChange={(e) => setFields((f) => ({ ...f, [key]: e.target.value }))}
          onBlur={() => setTouched((s) => ({ ...s, [key]: true }))}
          aria-invalid={showError ? true : undefined}
          aria-describedby={showError ? `ship-from-${key}-error` : undefined}
          className={showError ? "border-destructive focus-visible:ring-destructive" : undefined}
          {...extra}
        />
        {showError && (
          <p id={`ship-from-${key}-error`} className="text-xs text-destructive">{t(`shipFrom.errors.${key}`)}</p>
        )}
      </div>
    );
  };

  return (
    <div id={SHIP_FROM_ANCHOR} ref={ref} className="mb-6 rounded-xl p-5 bg-white scroll-mt-24" style={{ border: "1px solid #E5E1D8" }}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: "#FBF3E2" }}>
            <Package className="w-5 h-5" style={{ color: "#8B6B1F" }} />
          </div>
          <div>
            <h3 className="font-semibold inline-flex items-center gap-1.5" style={{ color: "#070E42" }}>
              {t("shipFrom.title")}
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={t("shipFrom.info")}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-muted-foreground/50 text-[12px] font-semibold leading-none text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    ?
                  </button>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs text-xs leading-relaxed">{t("shipFrom.info")}</TooltipContent>
              </Tooltip>
            </h3>
            {saved && !editing ? (
              <>
                <p className="text-sm" style={{ color: "#4B5563" }}>
                  {profile.ship_from_first_name} {profile.ship_from_last_name?.toUpperCase()} — {profile.ship_from_street}, {profile.ship_from_postal_code} {profile.ship_from_city}
                </p>
                <p className="text-sm break-words" style={{ color: "#4B5563" }}>
                  {profile.ship_from_phone} — {profile.ship_from_email}
                </p>
                <p className="text-xs mt-1" style={{ color: "#6B7280" }}>{t("shipFrom.privacy")}</p>
              </>
            ) : (
              <>
                {!saved && <span className="inline-block mt-1 rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ backgroundColor: "#FBF3E2", color: "#6B4F12", border: "1px solid #D9BB87" }}>{t("mySpace.account.shipToFill")}</span>}
                <p className="text-sm mt-1" style={{ color: "#4B5563" }}>{t("shipFrom.info")}</p>
              </>
            )}
          </div>
        </div>
        {saved && !editing && (
          <Button variant="outline" className="min-h-11" onClick={() => { setFields(fromProfile(profile, defaultEmail)); setEditing(true); }}>
            {t("shipFrom.edit")}
          </Button>
        )}
      </div>

      {editing && (
        <form
          className="mt-4 grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => { e.preventDefault(); save(); }}
          noValidate
        >
          {field("first_name", { autoComplete: "given-name", maxLength: 60 })}
          {field("last_name", { autoComplete: "family-name", maxLength: 60 })}
          <div className="sm:col-span-2">{field("street", { autoComplete: "street-address", maxLength: 120 })}</div>
          {field("postal_code", { autoComplete: "postal-code", inputMode: "numeric", maxLength: 5 })}
          {field("city", { autoComplete: "address-level2", maxLength: 80 })}
          {field("phone", { type: "tel", autoComplete: "tel", inputMode: "tel", maxLength: 20 })}
          {field("email", { type: "email", autoComplete: "email", inputMode: "email", maxLength: 254 })}
          <p className="text-xs sm:col-span-2 rounded-lg px-3 py-2" style={{ color: "#070E42", backgroundColor: "#F5F0EA" }}>{t("shipFrom.privacy")}</p>
          <p className="text-xs sm:col-span-2" style={{ color: "#6B7280" }}>{t("shipFrom.countryFr")}</p>
          <div className="sm:col-span-2 flex gap-2 justify-end">
            {saved && (
              <Button type="button" variant="ghost" onClick={() => setEditing(false)}>{t("shipFrom.cancel")}</Button>
            )}
            <Button type="submit" disabled={saving || !valid} style={{ backgroundColor: "#070E42", color: "#F5F0EA" }}>
              {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              {t("mySpace.account.shipSave")}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
};

export default ShipFromCard;
