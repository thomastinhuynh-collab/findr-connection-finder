import { proposalSentUrl } from "@/lib/exchangeCard";
import { isProposalPriceInRange, proposalPriceRangeLabel } from "@/lib/proposalPriceRange";
import { FINDR_RATE, parsePrice, hasTooManyDecimals, formatPrice } from "@/lib/fees";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useState, useEffect } from "react";
import ParcelWeightField from "@/components/ParcelWeightField";
import { normalizeSearchBrand } from "@/lib/searchBrand";
import { getSearchConditionLabelKey } from "@/lib/searchCondition";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ArrowLeft, Upload, Euro, Tag, Sparkles, Send, ImagePlus, Loader2, Shield, CheckCircle2, Crown, Link as LinkIcon, X, CreditCard } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { compressAndValidate, oversizedDescription } from "@/lib/fileValidation";
import { useTranslation } from "react-i18next";
import { hasShipFrom } from "@/lib/shipFrom";
import { needsStripeOnboarding } from "@/lib/stripeOnboarding";
import { useStripeConnect } from "@/hooks/useStripeConnect";
import { SHIP_FROM_SETTINGS_PATH } from "@/lib/mySpaceSections";

interface SearchData {
  brand: string | null;
  condition: string | null;
  description: string | null;
  id: string;
  title: string;
  budget_min: number | null;
  budget_max: number | null;
  user_id: string;
  profiles: {
    full_name: string | null;
  } | null;
}

interface UserProfile {
  is_premium: boolean | null;
  xp_points: number | null;
}

const conditions = [
  { value: "neuf", label: "Neuf avec étiquette", key: "newWithTags" },
  { value: "comme-neuf", label: "Comme neuf", key: "likeNew" },
  { value: "tres-bon", label: "Très bon état", key: "veryGood" },
  { value: "bon", label: "Bon état", key: "good" },
  { value: "correct", label: "État correct", key: "fair" },
];

const MakeProposal = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { i18n, t } = useTranslation();
  
  const [images, setImages] = useState<File[]>([]);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [price, setPrice] = useState("");
  const [brand, setBrand] = useState("");
  const [condition, setCondition] = useState("");
  const [description, setDescription] = useState("");
  const [productLink, setProductLink] = useState("");
  const [parcelWeight, setParcelWeight] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [search, setSearch] = useState<SearchData | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  /** null tant que le profil n'est pas lu ; false = coordonnées d'expédition incomplètes. */
  const [shipFromReady, setShipFromReady] = useState<boolean | null>(null);
  /** null tant que le profil n'est pas lu ; false = paiements Stripe non configurés. */
  const [stripeReady, setStripeReady] = useState<boolean | null>(null);
  const { startOnboarding, loading: stripeLoading } = useStripeConnect();

  const requestedBrand = normalizeSearchBrand(search?.brand);
  const requestedConditionKey = search ? getSearchConditionLabelKey(search) : null;
  const isPremium = userProfile?.is_premium || false;
  const parsedPrice = parsePrice(price);
  const priceNum = Number.isNaN(parsedPrice) ? 0 : parsedPrice;
  const priceDecimalsError = hasTooManyDecimals(price);
  // Fourchette de 20 % autour du budget du buyr ; un prix déjà enregistré et inchangé reste modifiable.
  const priceRangeLabel = search ? proposalPriceRangeLabel(search.budget_min, search.budget_max, (n) => formatPrice(n, i18n.language)) : null;
  const priceChecked = !Number.isNaN(parsedPrice) && price.trim() !== "" && (true);
  const priceRangeError = !!search && priceChecked && !isProposalPriceInRange(parsedPrice, search.budget_min, search.budget_max);
  const findrFee = Math.round(priceNum * FINDR_RATE * 100) / 100;
  const finalAmount = Math.round((priceNum - findrFee) * 100) / 100;

  useEffect(() => {
    if (!authLoading && !user) {
      toast({
        title: "Connexion requise",
        description: "Tu dois être connecté pour faire une proposition.",
        variant: "destructive",
      });
      navigate("/");
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (id && user) {
      fetchSearch();
      fetchUserProfile();
    }
  }, [id, user]);

  const fetchSearch = async () => {
    const { data: searchData, error: searchError } = await supabase
      .from("searches")
      .select("id, title, budget_min, budget_max, user_id, condition, description, brand")
      .eq("id", id)
      .maybeSingle();

    if (searchError || !searchData) {
      console.error("Error fetching search:", searchError);
      setLoading(false);
      return;
    }

    const { data: profileData } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("user_id", searchData.user_id)
      .maybeSingle();

    setSearch({
      ...searchData,
      profiles: profileData
    });
    setLoading(false);
  };

  const fetchUserProfile = async () => {
    if (!user) return;
    
    // Profil privé : les coordonnées d'expédition ne sont lisibles que par `get_my_profile()`.
    // La même lecture dit si les paiements Stripe sont configurés.
    const { data } = await supabase.rpc("get_my_profile");
    setUserProfile(data as any);
    setShipFromReady(hasShipFrom(data as any));
    setStripeReady(!needsStripeOnboarding((data ?? {}) as any));
  };

  const formatBudget = (min: number | null, max: number | null) => {
    if (min && max) return `${min}-${max}€`;
    if (max) return `< ${max}€`;
    if (min) return `> ${min}€`;
    return t("common.notDefined");
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      const { valid, oversized } = await compressAndValidate(Array.from(files));
      if (oversized.length > 0) {
        toast({
          title: "Image trop lourde",
          description: oversizedDescription(oversized),
          variant: "destructive",
        });
      }
      const newFiles = valid.slice(0, 4 - images.length);
      setImages((prev) => [...prev, ...newFiles]);
      
      // Create preview URLs
      newFiles.forEach((file) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === "string") {
            setImageUrls((prev) => [...prev, reader.result as string]);
          }
        };
        reader.readAsDataURL(file);
      });
    }
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
    setImageUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const uploadImages = async (): Promise<string[]> => {
    const uploadedUrls: string[] = [];
    
    for (const file of images) {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user?.id}/${id}/${Date.now()}-${Math.random().toString(36).substr(2, 9)}.${fileExt}`;
      
      const { data, error } = await supabase.storage
        .from('search-images')
        .upload(fileName, file);
      
      if (error) {
        console.error("Error uploading image:", error);
        continue;
      }
      
      const { data: urlData } = supabase.storage
        .from('search-images')
        .getPublicUrl(fileName);
      
      uploadedUrls.push(urlData.publicUrl);
    }
    
    return uploadedUrls;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (images.length === 0) {
      toast({
        title: "Photo requise",
        description: "Ajoute au moins une photo de ta trouvaille.",
        variant: "destructive",
      });
      return;
    }

    if (Number.isNaN(parsedPrice) || parsedPrice < 1 || !brand || !condition || !parcelWeight) {
      toast({
        title: "Champs requis",
        description: "Remplis tous les champs obligatoires.",
        variant: "destructive",
      });
      return;
    }

    if (priceRangeError) {
      toast({
        title: t("proposalForm.priceRangeErrorTitle"),
        description: priceRangeLabel ? t(`proposalForm.${priceRangeLabel.key}Error`, priceRangeLabel.params) : undefined,
        variant: "destructive",
      });
      return;
    }

    if (!user || !search) return;

    setIsSubmitting(true);
    
    try {
      // Upload images first
      const uploadedImageUrls = await uploadImages();
      
      // Create proposal
      const { error } = await supabase
        .from("proposals")
        .insert({
          search_id: id,
          findr_id: user.id,
          title: `${brand} - ${conditions.find(c => c.value === condition)?.label}`,
          description: description || null,
          proposed_price: parsedPrice,
          image_urls: uploadedImageUrls,
          product_link: productLink || null,
          status: 'pending'
          ,parcel_weight_kg: Number(parcelWeight)
          ,source_lang: i18n.resolvedLanguage?.startsWith("en") ? "en" : "fr"
        } as any);
      
      if (error) throw error;

      // Fetch current user profile to get name
      const { data: findrProfile } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("user_id", user.id)
        .maybeSingle();

      // Create notification for the search owner
      await supabase
        .rpc("create_notification", {
          _user_id: search.user_id,
          _type: "new_proposal",
          _title: "Nouvelle proposition reçue !",
          _message: `${findrProfile?.full_name || "Un findr"} a fait une proposition de ${formatPrice(parsedPrice, "fr")} pour "${search.title}"`,
          _link: `/recherche/${id}`
        });

      // Email au buyr — un échec d'envoi ne bloque pas la proposition.
      supabase.functions
        .invoke("send-transactional-email", {
          body: {
            type: "new_proposal",
            userId: search.user_id,
            data: {
              searchTitle: search.title,
              searchId: id,
              findrName: findrProfile?.full_name ?? "Un findr",
              proposalTitle: `${brand} - ${conditions.find(c => c.value === condition)?.label}`,
              price: parsedPrice,
              imageUrl: uploadedImageUrls?.[0] ?? null,
            },
          },
        })
        .catch((e) => console.error("new_proposal email failed:", e));


      
      // La conversation s'ouvre sur l'échange, avec le bandeau « Proposition envoyée ».
      navigate(proposalSentUrl(id!, search.user_id), { replace: true });
    } catch (error) {
      console.error("Error submitting proposal:", error);
      if (String((error as any)?.message ?? "").includes("ship_from_incomplete")) {
        setShipFromReady(false);
        return;
      }
      if (String((error as any)?.message ?? "").includes("stripe_onboarding_incomplete")) {
        setStripeReady(false);
        return;
      }
      toast({
        title: "Erreur",
        description: "Impossible d'envoyer la proposition. Réessaie.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (authLoading || loading || (search && (shipFromReady === null || stripeReady === null))) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <main className="pt-24 pb-16 flex items-center justify-center">
          <Loader2 className="w-12 h-12 animate-spin text-primary" />
        </main>
        <Footer />
      </div>
    );
  }

  // Stripe d'abord, puis les coordonnées d'expédition.
  if (search && stripeReady === false) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <main className="pt-24 pb-16">
          <div className="container mx-auto max-w-md px-4 text-center">
            <h1 className="text-2xl font-serif font-bold text-primary mb-3">{t("searchDetail.paymentsSetup")}</h1>
            <p className="text-sm text-muted-foreground mb-6">{t("searchDetail.paymentsSetupText")}</p>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Button className="min-h-11" onClick={startOnboarding} disabled={stripeLoading} style={{ backgroundColor: "#070E42", color: "#F5F0EA" }}>
                {stripeLoading ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t("common.redirecting")}</>
                ) : (
                  t("proposalForm.stripeGateCta")
                )}
              </Button>
              <Button className="min-h-11" variant="outline" onClick={() => navigate(`/recherche/${id}`)}>
                {t("searchDetail.later")}
              </Button>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (search && shipFromReady === false) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <main className="pt-24 pb-16">
          <div className="container mx-auto max-w-md px-4 text-center">
            <h1 className="text-2xl font-serif font-bold text-primary mb-3">{t("shipFrom.gateTitle")}</h1>
            <p className="text-sm text-muted-foreground mb-6">{t("shipFrom.gateText")}</p>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Button className="min-h-11" onClick={() => navigate(SHIP_FROM_SETTINGS_PATH)} style={{ backgroundColor: "#070E42", color: "#F5F0EA" }}>
                {t("shipFrom.gateCta")}
              </Button>
              <Button className="min-h-11" variant="outline" onClick={() => navigate(`/recherche/${id}`)}>
                {t("searchDetail.later")}
              </Button>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!search) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <main className="pt-24 pb-16">
          <div className="container mx-auto px-4 text-center">
            <h1 className="text-2xl font-serif font-bold text-primary mb-4">
               {t("proposalForm.searchNotFound")}
            </h1>
            <Button onClick={() => navigate("/recherches")}>
               {t("proposalForm.backToSearches")}
            </Button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <main className="pt-24 pb-16">
        <div className="container mx-auto px-4 max-w-2xl">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="mb-8"
          >
            <button
              onClick={() => {
                const idx = (window.history.state as any)?.idx;
                if (typeof idx === "number" && idx > 0) navigate(-1);
                else navigate(`/recherche/${id}`);
              }}
              className="flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors mb-6"
            >
              <ArrowLeft className="w-5 h-5" />
               {t("common.back")}
            </button>

            <h1 className="text-2xl md:text-4xl font-serif font-bold text-primary mb-2">
               {t("proposalForm.makeTitle")}
            </h1>
            <p className="text-muted-foreground">
               {t("proposalForm.for")} <span className="text-foreground font-medium">{search.title}</span>
            </p>
            <p className="text-sm text-muted-foreground mt-1">
               {t("proposalForm.buyrBudget")} <span className="text-accent font-medium">{formatBudget(search.budget_min, search.budget_max)}</span>
            </p>
          </motion.div>

          {/* Form */}
          <motion.form
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            onSubmit={handleSubmit}
            className="space-y-6"
          >
            {/* Photo Upload */}
            <div className="bg-card border border-border rounded-2xl p-6">
              <Label className="text-lg font-semibold text-primary flex items-center gap-2 mb-4">
                <ImagePlus className="w-5 h-5 text-accent" />
                 {t("proposalForm.photos")} *
              </Label>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                {imageUrls.map((img, index) => (
                  <div key={index} className="relative aspect-square rounded-xl overflow-hidden border border-border">
                    <img src={img} alt={t("photos.alt.upload", { index: index + 1 })} className="w-full h-full object-cover" loading="lazy" />
                    <button
                      type="button"
                      onClick={() => removeImage(index)}
                      className="absolute top-2 right-2 w-6 h-6 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center hover:scale-110 transition-transform" aria-label="Supprimer la photo"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                
                {images.length < 4 && (
                  <label className="aspect-square rounded-xl border-2 border-dashed border-border hover:border-accent transition-colors cursor-pointer flex flex-col items-center justify-center gap-2 text-muted-foreground hover:text-accent">
                    <Upload className="w-8 h-8" />
                     <span className="text-xs text-center px-2">{t("proposalForm.addPhoto")}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                      multiple
                    />
                  </label>
                )}
              </div>
              
              <p className="text-xs text-muted-foreground">
                 {t("proposalForm.photosHint")}
              </p>
              <p className="text-xs text-muted-foreground mt-1">{t("photos.fullHint")}</p>
            </div>

            {/* Price */}
            <div className="bg-card border border-border rounded-2xl p-6">
              <Label htmlFor="price" className="text-lg font-semibold text-primary flex items-center gap-2 mb-4">
                <Euro className="w-5 h-5 text-accent" />
                 {t("proposalForm.price")} *
              </Label>
              <div className="relative">
                <Input
                  id="price"
                  type="text"
                  inputMode="decimal"
                  placeholder="Ex: 120"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="pr-8 text-lg"
                  aria-invalid={priceDecimalsError || priceRangeError}
                  aria-describedby={priceDecimalsError ? "price-decimals-error" : priceRangeError ? "price-range-error" : priceRangeLabel ? "price-range-hint" : undefined}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">€</span>
              </div>
              {priceDecimalsError && (
                <p id="price-decimals-error" className="text-xs text-destructive mt-2">{t("proposalForm.priceDecimalsError")}</p>
              )}
              <p className="text-xs text-muted-foreground mt-2">
                 {t("proposalForm.budgetIs", { budget: formatBudget(search.budget_min, search.budget_max) })}
              </p>
              {priceRangeLabel && (priceRangeError ? (
                <p id="price-range-error" role="alert" className="text-xs text-destructive mt-1">{t(`proposalForm.${priceRangeLabel.key}Error`, priceRangeLabel.params)}</p>
              ) : (
                <p id="price-range-hint" className="text-xs text-muted-foreground mt-1">{t(`proposalForm.${priceRangeLabel.key}`, priceRangeLabel.params)}</p>
              ))}
            </div>

            {/* Brand */}
            <div className="bg-card border border-border rounded-2xl p-6">
              <Label htmlFor="brand" className="text-lg font-semibold text-primary flex items-center gap-2 mb-4">
                <Tag className="w-5 h-5 text-accent" />
                 {t("proposalForm.brand")} *
              </Label>
              <Input
                id="brand"
                type="text"
                 placeholder={t("proposalForm.brandPlaceholder")}
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
              />
              {requestedBrand && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {t("proposalForm.requestedBrand", { brand: requestedBrand })}
                </p>
              )}
            </div>

            {/* Condition */}
            <div className="bg-card border border-border rounded-2xl p-6">
              <Label className="text-lg font-semibold text-primary flex items-center gap-2 mb-4">
                <Sparkles className="w-5 h-5 text-accent" />
                 {t("proposalForm.condition")} *
              </Label>
              <Select value={condition} onValueChange={setCondition}>
                <SelectTrigger className="w-full">
                   <SelectValue placeholder={t("proposalForm.selectCondition")} />
                </SelectTrigger>
                <SelectContent>
                  {conditions.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                       {t(`proposalForm.conditions.${c.key}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {requestedConditionKey && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {t("proposalForm.requestedCondition", { condition: t(requestedConditionKey) })}
                </p>
              )}
            </div>


            <ParcelWeightField value={parcelWeight} onChange={setParcelWeight} />

            {/* Description (optional) */}
            <div className="bg-card border border-border rounded-2xl p-6">
              <Label htmlFor="description" className="text-lg font-semibold text-primary mb-4 block">
                 {t("proposalForm.description")}
              </Label>
              <Textarea
                id="description"
                 placeholder={t("proposalForm.descriptionPlaceholder")}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                className="resize-none"
              />
            </div>

            {/* Commission Summary */}
            <div className="bg-gradient-to-br from-primary/5 to-accent/5 border border-border rounded-2xl p-6 space-y-4">
              <h3 className="text-lg font-semibold text-primary flex items-center gap-2">
                <Euro className="w-5 h-5 text-accent" />
                 {t("proposalForm.earnings")}
                {isPremium && (
                  <span className="ml-auto text-xs bg-accent text-accent-foreground px-2 py-1 rounded-full flex items-center gap-1">
                    <Crown className="w-3 h-3" />
                    Premium
                  </span>
                )}
              </h3>

              {/* Fee Breakdown */}
              <div className="bg-card rounded-xl p-4 space-y-3">
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                     <span className="text-muted-foreground">{t("proposalForm.price")}</span>
                    <span className="font-medium">{formatPrice(priceNum, i18n.language)}</span>
                  </div>
                  <div className="flex justify-between">
                     <span className="text-muted-foreground">{t("proposalForm.commission")}</span>
                    <span className="font-medium text-destructive">-{formatPrice(findrFee, i18n.language)}</span>
                  </div>
                  <div className="border-t border-border pt-2 flex justify-between">
                     <span className="font-semibold text-primary">{t("proposalForm.youReceive")}</span>
                    <span className="font-bold text-lg text-accent">{formatPrice(finalAmount, i18n.language)}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{t("proposalForm.feeNote")}</p>
                </div>
              </div>

              {/* Payment Info */}
              <div className="bg-card rounded-xl p-4 border border-border">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#635BFF] to-[#A259FF] flex items-center justify-center">
                    <CreditCard className="w-5 h-5 text-white" />
                  </div>
                  <div>
                     <p className="font-medium text-sm">{t("proposalForm.securePayment")}</p>
                     <p className="text-xs text-muted-foreground">{t("proposalForm.stripePayment")}</p>
                  </div>
                </div>
                
                <div className="bg-secondary/50 rounded-lg p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-success" />
                     <span className="text-xs">{t("proposalForm.fundsSecured")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-success" />
                     <span className="text-xs">{t("proposalForm.authenticationIncluded")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-success" />
                     <span className="text-xs">{t("proposalForm.protection")}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
            >
              <Button
                type="submit"
                size="lg"
                className="w-full gap-2 bg-accent hover:bg-accent/90 text-accent-foreground text-lg py-6"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                     {t("proposalForm.sending")}
                  </>
                ) : (
                  <>
                    <Send className="w-5 h-5" />
                     {t("proposalForm.send")}
                  </>
                )}
              </Button>
            </motion.div>

            {/* Trust message */}
            <p className="text-center text-xs text-muted-foreground">
               {t("proposalForm.terms")}
              <br />
               {t("proposalForm.paymentPromise")}
            </p>
          </motion.form>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default MakeProposal;