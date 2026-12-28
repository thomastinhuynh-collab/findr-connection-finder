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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ArrowLeft, Upload, Euro, Tag, Sparkles, Save, ImagePlus, Loader2, Crown, X } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { compressAndValidate, oversizedDescription } from "@/lib/fileValidation";
import { useTranslation } from "react-i18next";

interface ProposalData {
  id: string;
  title: string;
  description: string | null;
  proposed_price: number;
  image_urls: string[];
  product_link: string | null;
  status: string;
  search_id: string;
  findr_id: string;
}

interface SearchData {
  brand: string | null;
  condition: string | null;
  description: string | null;
  id: string;
  title: string;
  budget_min: number | null;
  budget_max: number | null;
  user_id: string;
}

interface UserProfile {
  is_premium: boolean | null;
}

const conditions = [
  { value: "neuf", label: "Neuf avec étiquette", key: "newWithTags" },
  { value: "comme-neuf", label: "Comme neuf", key: "likeNew" },
  { value: "tres-bon", label: "Très bon état", key: "veryGood" },
  { value: "bon", label: "Bon état", key: "good" },
  { value: "correct", label: "État correct", key: "fair" },
];

const EditProposal = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { t, i18n } = useTranslation();
  
  const [newImages, setNewImages] = useState<File[]>([]);
  const [existingImageUrls, setExistingImageUrls] = useState<string[]>([]);
  const [newImagePreviews, setNewImagePreviews] = useState<string[]>([]);
  const [price, setPrice] = useState("");
  const [brand, setBrand] = useState("");
  const [condition, setCondition] = useState("");
  const [description, setDescription] = useState("");
  const [parcelWeight, setParcelWeight] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [proposal, setProposal] = useState<ProposalData | null>(null);
  const [search, setSearch] = useState<SearchData | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const requestedBrand = normalizeSearchBrand(search?.brand);
  const requestedConditionKey = search ? getSearchConditionLabelKey(search) : null;
  const isPremium = userProfile?.is_premium || false;
  const parsedPrice = parsePrice(price);
  const priceNum = Number.isNaN(parsedPrice) ? 0 : parsedPrice;
  const priceDecimalsError = hasTooManyDecimals(price);
  // Fourchette de 20 % autour du budget du buyr ; un prix déjà enregistré et inchangé reste modifiable.
  const priceRangeLabel = search ? proposalPriceRangeLabel(search.budget_min, search.budget_max, (n) => formatPrice(n, i18n.language)) : null;
  const priceChecked = !Number.isNaN(parsedPrice) && price.trim() !== "" && (!proposal || parsedPrice !== Number(proposal.proposed_price));
  const priceRangeError = !!search && priceChecked && !isProposalPriceInRange(parsedPrice, search.budget_min, search.budget_max);
  const findrFee = Math.round(priceNum * FINDR_RATE * 100) / 100;
  const finalAmount = Math.round((priceNum - findrFee) * 100) / 100;

  useEffect(() => {
    if (!authLoading && !user) {
      toast({
        title: "Connexion requise",
        description: "Tu dois être connecté pour modifier une proposition.",
        variant: "destructive",
      });
      navigate("/");
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (id && user) {
      fetchProposal();
      fetchUserProfile();
    }
  }, [id, user]);

  const fetchProposal = async () => {
    const { data: proposalData, error: proposalError } = await supabase
      .from("proposals")
      .select("id, search_id, findr_id, title, description, proposed_price, image_urls, product_link, status, created_at, updated_at, source_lang, object_size, parcel_weight_kg")
      .eq("id", id)
      .maybeSingle();

    if (proposalError || !proposalData) {
      console.error("Error fetching proposal:", proposalError);
      setLoading(false);
      return;
    }

    // Check if user is the owner
    if (proposalData.findr_id !== user?.id) {
      toast({
        title: "Accès refusé",
        description: "Tu ne peux modifier que tes propres propositions.",
        variant: "destructive",
      });
      navigate("/messagerie");
      return;
    }

    // Check if proposal is still pending
    if (proposalData.status !== "pending") {
      toast({
        title: "Modification impossible",
        description: "Cette proposition ne peut plus être modifiée.",
        variant: "destructive",
      });
      navigate("/messagerie");
      return;
    }

    setProposal(proposalData);
    setExistingImageUrls(proposalData.image_urls || []);
    setPrice(proposalData.proposed_price.toString());
    setDescription(proposalData.description || "");
    setParcelWeight((proposalData as any).parcel_weight_kg != null ? String(Number((proposalData as any).parcel_weight_kg)) : "");
    
    // Parse brand and condition from title if possible
    const titleParts = proposalData.title.split(" - ");
    if (titleParts.length >= 2) {
      setBrand(titleParts[0]);
      const conditionLabel = titleParts[1];
      const matchedCondition = conditions.find(c => c.label === conditionLabel);
      if (matchedCondition) {
        setCondition(matchedCondition.value);
      }
    }

    // Fetch search data
    const { data: searchData } = await supabase
      .from("searches")
      .select("id, title, budget_min, budget_max, user_id, condition, description, brand")
      .eq("id", proposalData.search_id)
      .maybeSingle();

    setSearch(searchData);
    setLoading(false);
  };

  const fetchUserProfile = async () => {
    if (!user) return;
    
    const { data } = await supabase
      .from("profiles")
      .select("is_premium")
      .eq("user_id", user.id)
      .maybeSingle();
    
    setUserProfile(data);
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
      const totalImages = existingImageUrls.length + newImages.length;
      const newFiles = valid.slice(0, 4 - totalImages);
      setNewImages((prev) => [...prev, ...newFiles]);
      
      // Create preview URLs
      newFiles.forEach((file) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === "string") {
            setNewImagePreviews((prev) => [...prev, reader.result as string]);
          }
        };
        reader.readAsDataURL(file);
      });
    }
  };

  const removeExistingImage = (index: number) => {
    setExistingImageUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const removeNewImage = (index: number) => {
    setNewImages((prev) => prev.filter((_, i) => i !== index));
    setNewImagePreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const uploadImages = async (): Promise<string[]> => {
    const uploadedUrls: string[] = [];
    
    for (const file of newImages) {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user?.id}/${proposal?.search_id}/${Date.now()}-${Math.random().toString(36).substr(2, 9)}.${fileExt}`;
      
      const { error } = await supabase.storage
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
    
    const totalImages = existingImageUrls.length + newImages.length;
    if (totalImages === 0) {
      toast({
        title: "Photo requise",
        description: "Garde ou ajoute au moins une photo.",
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

    if (!user || !proposal || !search) return;

    setIsSubmitting(true);
    
    try {
      // Upload new images
      const newUploadedUrls = await uploadImages();
      const allImageUrls = [...existingImageUrls, ...newUploadedUrls];
      
      // Update proposal
      const { error } = await supabase
        .from("proposals")
        .update({
          title: `${brand} - ${conditions.find(c => c.value === condition)?.label}`,
          description: description || null,
          proposed_price: parsedPrice,
          image_urls: allImageUrls,
          parcel_weight_kg: Number(parcelWeight),
        } as any)
        .eq("id", id);
      
      if (error) throw error;

      // Notify the search owner about the update
      await supabase
        .rpc("create_notification", {
          _user_id: search.user_id,
          _type: "proposal_updated",
          _title: "Proposition mise à jour",
          _message: `Un findr a mis à jour sa proposition pour "${search.title}"`,
          _link: `/recherche/${search.id}`
        });
      
      toast({
        title: t("proposalForm.updatedTitle"),
        description: "Tes modifications ont été enregistrées.",
      });
      
      navigate(`/recherche/${proposal.search_id}`);
    } catch (error) {
      console.error("Error updating proposal:", error);
      const immutable = (error as { message?: string } | null)?.message?.includes("proposal_immutable");
      toast({
        title: "Erreur",
        description: immutable
          ? "Cette proposition ne peut plus être modifiée : l'acheteur a commencé son paiement."
          : "Impossible de mettre à jour la proposition. Réessaie.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (authLoading || loading) {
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

  if (!proposal || !search) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <main className="pt-24 pb-16">
          <div className="container mx-auto px-4 text-center">
            <h1 className="text-2xl font-serif font-bold text-primary mb-4">
               {t("proposalForm.proposalNotFound")}
            </h1>
            <Button onClick={() => navigate("/messagerie")}>
               {t("proposalForm.backToMyProposals")}
            </Button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const totalImages = existingImageUrls.length + newImages.length;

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
                else navigate("/messagerie");
              }}
              className="flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors mb-6"
            >
              <ArrowLeft className="w-5 h-5" />
               {t("common.back")}
            </button>

            <h1 className="text-2xl md:text-4xl font-serif font-bold text-primary mb-2">
               {t("proposalForm.editTitle")}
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
                {/* Existing images */}
                {existingImageUrls.map((img, index) => (
                  <div key={`existing-${index}`} className="relative aspect-square rounded-xl overflow-hidden border border-border">
                    <img src={img} alt={t("photos.alt.photo", { index: index + 1 })} className="w-full h-full object-cover" loading="lazy" />
                    <button
                      type="button"
                      onClick={() => removeExistingImage(index)}
                      className="absolute top-2 right-2 w-6 h-6 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center hover:scale-110 transition-transform" aria-label="Supprimer la photo"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                
                {/* New images */}
                {newImagePreviews.map((img, index) => (
                  <div key={`new-${index}`} className="relative aspect-square rounded-xl overflow-hidden border border-accent">
                    <img src={img} alt={t("photos.alt.new", { index: index + 1 })} className="w-full h-full object-cover" loading="lazy" />
                    <div className="absolute top-2 left-2 text-xs bg-accent text-accent-foreground px-1.5 py-0.5 rounded">
                       {t("proposalForm.new")}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeNewImage(index)}
                      className="absolute top-2 right-2 w-6 h-6 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center hover:scale-110 transition-transform" aria-label="Supprimer la photo"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                
                {totalImages < 4 && (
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
                </div>

                <div className="border-t border-border pt-3">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-primary">{t("proposalForm.youReceive")}</span>
                    <span className="text-2xl font-bold text-success">{formatPrice(finalAmount, i18n.language)}</span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">{t("proposalForm.feeNote")}</p>
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <Button
              type="submit"
              size="lg"
              className="w-full gap-2 text-lg py-6"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                   {t("proposalForm.updating")}
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                   {t("proposalForm.update")}
                </>
              )}
            </Button>
          </motion.form>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default EditProposal;
