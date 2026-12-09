import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useStripeConnect } from "@/hooks/useStripeConnect";

export type StripeSyncStatus = { complete: boolean; details_submitted: boolean; payouts_enabled: boolean; transfers: string | null };

interface Options {
  userId: string | undefined;
  profile: { stripe_account_id?: string | null; stripe_onboarding_complete?: boolean | null } | null;
  refetchProfile: () => Promise<void> | void;
  /** Adresse de la page, remise sans ?stripe=… après le retour de Stripe. */
  path: string;
}

/** État de l'inscription Stripe : retour ?stripe=success|refresh, vérification, bandeau et fenêtre d'information. */
export function useStripeOnboarding({ userId, profile, refetchProfile, path }: Options) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { startOnboarding, loading } = useStripeConnect();
  const [verifying, setVerifying] = useState(false);
  const [status, setStatus] = useState<StripeSyncStatus | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [banner, setBanner] = useState(
    () => typeof window !== "undefined" && sessionStorage.getItem("findr_stripe_banner") === "show"
  );
  const returnHandled = useRef(false);
  const autoSynced = useRef(false);
  const cancelled = useRef(false);

  // Synchronise l'état de l'inscription Stripe depuis Stripe
  const sync = async (): Promise<StripeSyncStatus | null> => {
    try {
      const { data } = await supabase.functions.invoke("sync-stripe-account");
      if (!data || typeof data.complete !== "boolean") return null;
      setStatus(data);
      return data;
    } catch {
      return null;
    }
  };

  const showBanner = () => {
    sessionStorage.setItem("findr_stripe_banner", "show");
    setBanner(true);
  };
  const dismissBanner = () => {
    sessionStorage.setItem("findr_stripe_banner", "dismissed");
    setBanner(false);
  };

  // Vérification : synchro immédiate puis toutes les 3 s pendant 30 s au plus
  const runVerification = async (poll = true) => {
    cancelled.current = false;
    setVerifying(true);
    const start = Date.now();
    let s = await sync();
    while (poll && !s?.complete && !cancelled.current && Date.now() - start < 30000) {
      await new Promise((r) => setTimeout(r, 3000));
      if (cancelled.current) return;
      s = await sync();
    }
    if (cancelled.current) return;
    await refetchProfile();
    setVerifying(false);
    if (s?.complete) showBanner();
  };

  // Retour depuis l'onboarding Stripe (attend que l'utilisateur soit chargé)
  useEffect(() => {
    if (!userId) return;
    const param = new URLSearchParams(window.location.search).get("stripe");
    if (!param) return;
    window.history.replaceState({}, "", path);
    if (param === "success") {
      returnHandled.current = true;
      runVerification();
      return () => { cancelled.current = true; setVerifying(false); };
    }
    if (param === "refresh") {
      toast({ title: t("mySpace.setupIncomplete"), description: t("mySpace.setupResume"), variant: "destructive" });
    }
    refetchProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // Compte Stripe existant mais incomplet à l'ouverture : une synchronisation
  useEffect(() => {
    if (!userId || !profile || returnHandled.current || autoSynced.current) return;
    if (profile.stripe_account_id && profile.stripe_onboarding_complete !== true) {
      autoSynced.current = true;
      sync().then((s) => { if (s?.complete) refetchProfile(); });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, profile?.stripe_account_id, profile?.stripe_onboarding_complete]);

  return {
    verifying, status, banner, dismissBanner, runVerification,
    modalOpen, setModalOpen, openModal: () => setModalOpen(true),
    startOnboarding, loading,
  };
}

export type StripeOnboarding = ReturnType<typeof useStripeOnboarding>;
