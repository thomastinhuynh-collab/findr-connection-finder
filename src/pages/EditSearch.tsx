import { normalizeSearchBrand } from "@/lib/searchBrand";
import { SHOW_SEARCH_DEADLINE } from "@/lib/featureFlags";
import { useState, useRef, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { activateOnKeyDown } from "@/lib/keyboardActivate";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Euro, Clock, MapPin, ArrowRight, Image as ImageIcon, X, Loader2, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { compressAndValidate, oversizedDescription } from "@/lib/fileValidation";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { CATEGORIES, OTHER_CATEGORY } from "@/lib/categories";
import SubcategorySelect from "@/components/SubcategorySelect";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { useTranslation } from "react-i18next";
import { SEARCH_CONDITIONS, getSearchCondition, stripConditionPrefix } from "@/lib/searchCondition";

const categories = [...CATEGORIES, { name: OTHER_CATEGORY, slug: OTHER_CATEGORY, status: "active" as const, subcategories: [] }];

const EditSearch = () => {
  const { id } = useParams();
  const { toast } = useToast();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [budgetBlurred, setBudgetBlurred] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [images, setImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [deadlineOpen, setDeadlineOpen] = useState(false);
  const [sourceLang, setSourceLang] = useState("fr");
  const { subcategoriesPostEnabled } = useFeatureFlags();
  const [formData, setFormData] = useState({
    title: "",
    brand: "",
    description: "",
    category: "",
    subcategory: "",
    condition: "",
    budgetMin: "",
    budgetMax: "",
    deadline: "no-rush",
    status: "active",
  });

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/");
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (id && user) {
      fetchSearch();
    }
  }, [id, user]);

  const fetchSearch = async () => {
    const { data, error } = await supabase
      .from("searches")
      .select("id, user_id, title, description, category, subcategory, condition, brand, budget_min, budget_max, urgency, image_url, image_urls, status, created_at, deadline, source_lang")
      .eq("id", id)
      .eq("user_id", user?.id)
      .maybeSingle();

    if (error || !data) {
      toast({
        title: "Erreur",
        description: "Cette recherche n'existe pas ou ne t'appartient pas.",
        variant: "destructive",
      });
      navigate("/mon-espace");
      return;
    }

    const urgency = data.urgency || "no-rush";
    setFormData({
      title: data.title,
      brand: data.brand || "",
      description: stripConditionPrefix(data.description) || "",
      category: data.category,
      subcategory: data.subcategory || "",
      condition: getSearchCondition(data) || "",
      budgetMin: data.budget_min?.toString() || "",
      budgetMax: data.budget_max?.toString() || "",
      deadline: urgency,
      status: data.status || "active",
    });
    setDeadlineOpen(urgency !== "no-rush");
    setExistingImageUrl(data.image_url);
    setSourceLang(data.source_lang || "fr");
    setLoading(false);
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    const { valid: files, oversized } = await compressAndValidate(selected);
    if (oversized.length > 0) {
      toast({
        title: "Image trop lourde",
        description: oversizedDescription(oversized),
        variant: "destructive",
      });
    }
    if (files.length === 0) return;
    if (files.length + images.length > 5) {
      toast({
        title: "Trop d'images",
        description: "Tu peux ajouter maximum 5 images.",
        variant: "destructive",
      });
      return;
    }

    const newImages = [...images, ...files];
    setImages(newImages);
    setExistingImageUrl(null);

    files.forEach((file) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreviews((prev) => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
    setImagePreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const removeExistingImage = () => {
    setExistingImageUrl(null);
  };

  const uploadImages = async (): Promise<string | null> => {
    if (images.length === 0 || !user) return existingImageUrl;

    const file = images[0];
    const fileExt = file.name.split(".").pop();
    const fileName = `${user.id}/${Date.now()}.${fileExt}`;

    const { data, error } = await supabase.storage
      .from("search-images")
      .upload(fileName, file);

    if (error) {
      console.error("Upload error:", error);
      return existingImageUrl;
    }

    const { data: publicUrl } = supabase.storage
      .from("search-images")
      .getPublicUrl(data.path);

    return publicUrl.publicUrl;
  };

  const budgetMinNum = formData.budgetMin !== "" ? parseInt(formData.budgetMin) : null;
  const budgetMaxNum = formData.budgetMax !== "" ? parseInt(formData.budgetMax) : null;
  const budgetMissing = budgetMinNum === null || budgetMaxNum === null || Number.isNaN(budgetMinNum) || Number.isNaN(budgetMaxNum);
  const budgetError = !budgetMissing && (budgetMinNum! < 0 || budgetMinNum! > budgetMaxNum!);
  const otherRequiredFilled = formData.title.trim() !== "" && formData.category !== "";
  const showBudgetError = budgetError || (budgetMissing && (budgetBlurred || otherRequiredFilled));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) {
      toast({
        title: "Connexion requise",
        description: "Tu dois être connecté pour modifier une recherche.",
        variant: "destructive",
      });
      return;
    }

    if (!formData.title || !formData.category) {
      toast({
        title: "Champs requis",
        description: "Le titre et la catégorie sont obligatoires.",
        variant: "destructive",
      });
      return;
    }
    if (budgetMissing || budgetError) { setBudgetBlurred(true); return; }

    setIsSubmitting(true);

    try {
      const imageUrl = await uploadImages();

      const { error } = await supabase
        .from("searches")
        .update({
          title: formData.title,
          brand: normalizeSearchBrand(formData.brand),
          description: formData.description.trim() || null,
          condition: formData.condition || null,
          category: formData.category,
          budget_min: budgetMinNum,
          budget_max: budgetMaxNum,
          ...(SHOW_SEARCH_DEADLINE ? { urgency: formData.deadline || "normal" } : {}),
          image_url: imageUrl,
          status: formData.status,
          source_lang: sourceLang,
          ...(subcategoriesPostEnabled ? { subcategory: formData.subcategory || null } : {}),
        })
        .eq("id", id)
        .eq("user_id", user.id);

      if (error) throw error;

      toast({
        title: t("editSearch.savedTitle"),
        description: "Tes modifications ont été enregistrées.",
      });

      navigate("/mon-espace");
    } catch (error) {
      console.error("Error:", error);
      toast({
        title: "Erreur",
        description: "Une erreur est survenue lors de la modification.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!user || !id) return;

    setIsDeleting(true);

    try {
      const { error } = await supabase
        .from("searches")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);

      if (error) throw error;

      toast({
        title: "Recherche supprimée",
        description: "Ta recherche a été supprimée.",
      });

      navigate("/mon-espace");
    } catch (error) {
      console.error("Error:", error);
      toast({
        title: "Erreur",
        description: "Une erreur est survenue lors de la suppression.",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-12 h-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <main className="pt-24 pb-16">
        <div className="container mx-auto px-4 max-w-2xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-center mb-10"
          >
            <h1 className="text-3xl md:text-4xl font-serif font-bold text-primary mb-4">
               {t("editSearch.title")}
            </h1>
            <p className="text-muted-foreground">
               {t("editSearch.subtitle")}
            </p>
          </motion.div>

          <motion.form
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            onSubmit={handleSubmit}
            className="bg-card rounded-2xl p-8 shadow-vintage space-y-6"
          >
            {/* Title */}
            <div className="space-y-2">
               <Label htmlFor="title">{t("postSearch.objectLabel")} *</Label>
              <Input
                id="title"
                 placeholder={t("postSearch.objectPlaceholder")}
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className="h-12"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="search-brand">{t("postSearch.brand")}</Label>
              <Input
                id="search-brand"
                placeholder={t("postSearch.brandPlaceholder")}
                value={formData.brand}
                onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                maxLength={100}
                className="h-12"
                aria-describedby="search-brand-hint"
              />
              <p id="search-brand-hint" className="text-xs text-muted-foreground">
                {t("postSearch.brandHint")}
              </p>
            </div>

            {/* Description */}
            <div className="space-y-2">
               <Label htmlFor="description">{t("postSearch.description")}</Label>
              <Textarea
                id="description"
                 placeholder={t("postSearch.descriptionPlaceholder")}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="min-h-[120px] resize-none"
              />
            </div>

            {/* Category */}
            <div className="space-y-2">
               <Label>{t("postSearch.category")} *</Label>
              <Select 
                value={formData.category}
                onValueChange={(value) => setFormData({ ...formData, category: value, subcategory: "" })}
              >
                <SelectTrigger className="h-12">
                   <SelectValue placeholder={t("postSearch.selectCategory")} />
                </SelectTrigger>
                <SelectContent className="bg-card border-border">
                  {categories.map((cat) => (
                    <SelectItem
                      key={cat.slug}
                      value={cat.slug}
                      disabled={cat.status === "coming_soon"}
                      className={cat.status === "coming_soon" ? "opacity-50" : ""}
                    >
                       {cat.name}{cat.status === "coming_soon" ? ` (${t("searchesPage.comingSoon")})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {(formData.category === "Pop Culture & TCG" || formData.category === "Livres & BD") && (
                <p className="text-xs text-muted-foreground mt-1">
                  {t(formData.category === "Pop Culture & TCG" ? "postSearch.categoryHintPopCulture" : "postSearch.categoryHintBooks")}
                </p>
              )}
            </div>

            {subcategoriesPostEnabled && (
              <SubcategorySelect
                category={formData.category}
                value={formData.subcategory}
                onChange={(v) => setFormData({ ...formData, subcategory: v })}
              />
            )}

            {/* Condition */}
            <div className="space-y-2">
              <Label>{t("postSearch.condition")}</Label>
              <Select
                value={formData.condition}
                onValueChange={(value) => setFormData({ ...formData, condition: value })}
              >
                <SelectTrigger className="h-12" aria-label={t("postSearch.condition")}>
                  <SelectValue placeholder={t("postSearch.selectCondition")} />
                </SelectTrigger>
                <SelectContent className="bg-card border-border">
                  {SEARCH_CONDITIONS.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {t(`postSearch.conditions.${c.key}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Status */}
            <div className="space-y-2">
               <Label>{t("editSearch.status")}</Label>
              <Select 
                value={formData.status}
                onValueChange={(value) => setFormData({ ...formData, status: value })}
              >
                <SelectTrigger className="h-12">
                   <SelectValue placeholder={t("editSearch.selectStatus")} />
                </SelectTrigger>
                <SelectContent className="bg-card border-border">
                   <SelectItem value="active">{t("editSearch.statuses.active")}</SelectItem>
                   <SelectItem value="paused">{t("editSearch.statuses.paused")}</SelectItem>
                   <SelectItem value="completed">{t("editSearch.statuses.completed")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Image Upload */}
            <div className="space-y-2">
               <Label>{t("postSearch.photos")}</Label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleImageChange}
                className="hidden"
              />
              
              {existingImageUrl ? (
                <div className="grid grid-cols-3 gap-3">
                  <div className="relative aspect-square rounded-lg overflow-hidden">
                    <img
                      src={existingImageUrl}
                      alt={t("photos.alt.current")}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={removeExistingImage}
                      className="absolute top-1 right-1 bg-destructive text-destructive-foreground rounded-full p-1 hover:bg-destructive/90"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => fileInputRef.current?.click()}
                    onKeyDown={activateOnKeyDown(() => fileInputRef.current?.click())}
                    className="aspect-square border-2 border-dashed border-border rounded-lg flex items-center justify-center hover:border-accent transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9BB87]"
                  >
                    <ImageIcon className="w-6 h-6 text-muted-foreground" />
                  </div>
                </div>
              ) : imagePreviews.length > 0 ? (
                <div className="grid grid-cols-3 gap-3">
                  {imagePreviews.map((preview, index) => (
                    <div key={index} className="relative aspect-square rounded-lg overflow-hidden">
                      <img
                        src={preview}
                        alt={t("photos.alt.preview", { index: index + 1 })}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeImage(index)}
                        className="absolute top-1 right-1 bg-destructive text-destructive-foreground rounded-full p-1 hover:bg-destructive/90"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  {imagePreviews.length < 5 && (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => fileInputRef.current?.click()}
                      onKeyDown={activateOnKeyDown(() => fileInputRef.current?.click())}
                      className="aspect-square border-2 border-dashed border-border rounded-lg flex items-center justify-center hover:border-accent transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9BB87]"
                    >
                      <ImageIcon className="w-6 h-6 text-muted-foreground" />
                    </div>
                  )}
                </div>
              ) : (
                <div 
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={activateOnKeyDown(() => fileInputRef.current?.click())}
                  className="border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-accent transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9BB87]"
                >
                  <div className="w-14 h-14 rounded-full bg-secondary mx-auto mb-4 flex items-center justify-center">
                    <ImageIcon className="w-7 h-7 text-muted-foreground" />
                  </div>
                  <p className="text-sm text-muted-foreground mb-2">
                     {t("editSearch.uploadImages")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    PNG, JPG jusqu'à 5MB - Max 5 images
                  </p>
                </div>
              )}
              <p className="text-xs text-muted-foreground">{t("photos.fullHint")}</p>
            </div>

            {/* Budget */}
            <div className="space-y-2">
               <Label>{t("postSearch.budget")} *</Label>
              <div className="grid grid-cols-2 gap-4">
                <div className="relative">
                  <Euro className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    type="number"
                    placeholder="Min"
                    value={formData.budgetMin}
                    onChange={(e) => setFormData({ ...formData, budgetMin: e.target.value })}
                    onBlur={() => setBudgetBlurred(true)}
                    min={0}
                    required
                    aria-invalid={budgetBlurred && (budgetMissing || budgetError)}
                    className="h-12 pl-10"
                  />
                </div>
                <div className="relative">
                  <Euro className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    type="number"
                    placeholder="Max"
                    value={formData.budgetMax}
                    onChange={(e) => setFormData({ ...formData, budgetMax: e.target.value })}
                    onBlur={() => setBudgetBlurred(true)}
                    min={0}
                    required
                    aria-invalid={budgetBlurred && (budgetMissing || budgetError)}
                    className="h-12 pl-10"
                  />
                </div>
              </div>
              {showBudgetError && budgetMissing && (
                <p role="alert" className="text-xs text-destructive">{t("postSearch.budgetRequired")}</p>
              )}
              {budgetError && (
                <p className="text-xs text-destructive">{t("postSearch.budgetError")}</p>
              )}
              {!showBudgetError && (
                <p className="text-xs text-muted-foreground">{t("postSearch.budgetHint")}</p>
              )}
            </div>

            {/* Deadline */}
            {SHOW_SEARCH_DEADLINE && (
            <div className="space-y-2">
               <Label>{t("postSearch.deadline")}</Label>
              {!deadlineOpen ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-3 p-3 rounded-lg border border-border bg-secondary/30">
                    <Clock className="w-4 h-4 text-muted-foreground" />
                     <span className="text-sm text-foreground">{t("postSearch.noDeadline")}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeadlineOpen(true)}
                    className="text-sm text-primary hover:underline underline-offset-2 bg-transparent border-0 p-0 cursor-pointer"
                  >
                     {t("postSearch.addDeadline")}
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="relative">
                    <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Select 
                      value={formData.deadline}
                      onValueChange={(value) => {
                        if (value === "no-rush") {
                          setDeadlineOpen(false);
                        }
                        setFormData({ ...formData, deadline: value });
                      }}
                    >
                      <SelectTrigger className="h-12 pl-10">
                         <SelectValue placeholder={t("common.select")} />
                      </SelectTrigger>
                      <SelectContent className="bg-card border-border">
                         <SelectItem value="3-days">{t("postSearch.deadlines.threeDays")}</SelectItem>
                         <SelectItem value="1-week">{t("postSearch.deadlines.oneWeek")}</SelectItem>
                         <SelectItem value="2-weeks">{t("postSearch.deadlines.twoWeeks")}</SelectItem>
                         <SelectItem value="1-month">{t("postSearch.deadlines.oneMonth")}</SelectItem>
                         <SelectItem value="no-rush">{t("postSearch.deadlines.noRush")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDeadlineOpen(false);
                      setFormData({ ...formData, deadline: "no-rush" });
                    }}
                    className="text-sm text-muted-foreground hover:text-foreground bg-transparent border-0 p-0 cursor-pointer"
                  >
                     {t("common.collapse")}
                  </button>
                </div>
              )}
            </div>
            )}

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-3">
              <Button 
                type="submit" 
                size="lg" 
                className="flex-1 btn-hero h-14 text-base"
                disabled={isSubmitting || budgetMissing || budgetError}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                     {t("editSearch.saving")}
                  </>
                ) : (
                  <>
                     {t("editSearch.save")}
                    <ArrowRight className="w-5 h-5 ml-2" />
                  </>
                )}
              </Button>
              
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button 
                    type="button"
                    variant="destructive" 
                    size="lg" 
                    className="h-14"
                    disabled={isDeleting}
                  >
                    <Trash2 className="w-5 h-5" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                     <AlertDialogTitle>{t("editSearch.deleteTitle")}</AlertDialogTitle>
                    <AlertDialogDescription>
                       {t("editSearch.deleteDescription")}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                     <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                      {isDeleting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                         t("common.delete")
                      )}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </motion.form>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default EditSearch;
