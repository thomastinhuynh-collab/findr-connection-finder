import { normalizeSearchBrand } from "@/lib/searchBrand";
import { SHOW_SEARCH_DEADLINE } from "@/lib/featureFlags";
import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { activateOnKeyDown } from "@/lib/keyboardActivate";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Euro, Clock, MapPin, ArrowRight, ArrowLeft, Image as ImageIcon, X, Loader2, Check, Mail } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { compressAndValidate, oversizedDescription } from "@/lib/fileValidation";
import { CATEGORIES, OTHER_CATEGORY } from "@/lib/categories";
import SubcategorySelect from "@/components/SubcategorySelect";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { useTranslation } from "react-i18next";
import { SEARCH_CONDITIONS } from "@/lib/searchCondition";
import GoodSearchTips from "@/components/GoodSearchTips";

const categories = [...CATEGORIES, { name: OTHER_CATEGORY, slug: OTHER_CATEGORY, status: "active" as const, subcategories: [] }];

const conditionOptions = SEARCH_CONDITIONS;
const stepLabels = ["essentials", "details", "conditions"] as const;

const PostSearch = () => {
  const { toast } = useToast();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { i18n, t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { subcategoriesPostEnabled } = useFeatureFlags();
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deadlineOpen, setDeadlineOpen] = useState(false);
  const [images, setImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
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
    location: "",
  });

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

  const uploadImages = async (): Promise<string | null> => {
    if (images.length === 0 || !user) return null;
    const file = images[0];
    const fileExt = file.name.split(".").pop();
    const fileName = `${user.id}/${Date.now()}.${fileExt}`;
    const { data, error } = await supabase.storage
      .from("search-images")
      .upload(fileName, file);
    if (error) {
      console.error("Upload error:", error);
      return null;
    }
    const { data: publicUrl } = supabase.storage
      .from("search-images")
      .getPublicUrl(data.path);
    return publicUrl.publicUrl;
  };

  // Validation per step
  const isStep1Valid = formData.title.trim() !== "" && formData.category !== "" && formData.condition !== "";
  const budgetMinNum = formData.budgetMin !== "" ? parseInt(formData.budgetMin) : null;
  const budgetMaxNum = formData.budgetMax !== "" ? parseInt(formData.budgetMax) : null;
  const budgetMissing = budgetMinNum === null || budgetMaxNum === null || Number.isNaN(budgetMinNum) || Number.isNaN(budgetMaxNum);
  const budgetError = !budgetMissing && (budgetMinNum! < 0 || budgetMinNum! > budgetMaxNum!);
  const [budgetBlurred, setBudgetBlurred] = useState(false);
  const showBudgetError = budgetError || (budgetMissing && budgetBlurred);

  const goNext = () => setCurrentStep((s) => Math.min(3, s + 1));
  const goPrev = () => setCurrentStep((s) => Math.max(1, s - 1));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast({
        title: "Connexion requise",
        description: "Tu dois être connecté pour poster une recherche.",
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
      const { error } = await supabase.from("searches").insert({
        user_id: user.id,
        title: formData.title,
        brand: normalizeSearchBrand(formData.brand),
        description: formData.description.trim() || null,
        condition: formData.condition || null,
        category: formData.category,
        budget_min: budgetMinNum,
        budget_max: budgetMaxNum,
        ...(SHOW_SEARCH_DEADLINE ? { urgency: formData.deadline || "no-rush" } : {}),
        image_url: imageUrl,
        status: "active",
        source_lang: i18n.resolvedLanguage?.startsWith("en") ? "en" : "fr",
        ...(subcategoriesPostEnabled ? { subcategory: formData.subcategory || null } : {}),
      });

      if (error) throw error;

      toast({
        title: t("postSearch.publishedTitle"),
        description: "Les findrs vont se mettre en quête de ta pépite.",
      });

      navigate("/mon-espace");
    } catch (error) {
      console.error("Error:", error);
      toast({
        title: "Erreur",
        description: "Une erreur est survenue lors de la publication.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <main className="pt-24 pb-16">
        <div className="container mx-auto px-4 max-w-2xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-center mb-8"
          >
            <h1 className="text-3xl md:text-4xl font-serif font-bold text-primary mb-4">
               {t("postSearch.title")}
            </h1>
            <p className="text-muted-foreground">
               {t("postSearch.subtitle")}
            </p>
          </motion.div>

          {/* Step indicator */}
          <div className="mb-8">
            <div className="flex items-start justify-between max-w-md mx-auto">
              {stepLabels.map((label, idx) => {
                const stepNum = idx + 1;
                const isCompleted = stepNum < currentStep;
                const isActive = stepNum === currentStep;
                return (
                  <div key={label} className="flex items-center flex-1 last:flex-none">
                    <div className="flex flex-col items-center" style={{ minWidth: "70px" }}>
                      <div
                        className="flex items-center justify-center rounded-full transition-all"
                        style={{
                          width: "36px",
                          height: "36px",
                          backgroundColor: isCompleted ? "#C9A84C" : isActive ? "#1B2A4A" : "transparent",
                          border: `2px solid ${isCompleted ? "#C9A84C" : isActive ? "#1B2A4A" : "#D4CCBC"}`,
                          color: isCompleted ? "#1B2A4A" : isActive ? "#FFFFFF" : "#9A8F84",
                          fontSize: "14px",
                          fontWeight: 600,
                        }}
                      >
                        {isCompleted ? <Check className="w-4 h-4" strokeWidth={3} /> : stepNum}
                      </div>
                      <span
                        className="mt-2 text-center"
                        style={{ fontSize: "11px", color: "#6B6259", whiteSpace: "nowrap" }}
                      >
                         {t(`postSearch.steps.${label}`)}
                      </span>
                    </div>
                    {idx < stepLabels.length - 1 && (
                      <div
                        className="flex-1 mx-1 mt-[17px] self-start"
                        style={{
                          height: "2px",
                          backgroundColor: stepNum < currentStep ? "#C9A84C" : "#D4CCBC",
                        }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <motion.form
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            onSubmit={handleSubmit}
            className="post-search-form"
          >
            <AnimatePresence mode="wait">
              {/* STEP 1 */}
              {currentStep === 1 && (
                <motion.div
                  key="step1"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-6"
                >
                  <div className="space-y-2">
                     <Label htmlFor="title">{t("postSearch.objectLabel")} <span className="required-mark">*</span></Label>
                    <Input
                      id="title"
                       placeholder={t("postSearch.objectPlaceholder")}
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      className="h-12"
                      required
                    />
                    <p style={{ fontSize: "11px", color: "#9A8F84", marginTop: "4px" }}>
                       {t("postSearch.objectHint")}
                    </p>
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

                  <div className="space-y-2">
                     <Label>{t("postSearch.category")} <span className="required-mark">*</span></Label>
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

                  <div className="space-y-2">
                     <Label>{t("postSearch.condition")} <span className="required-mark">*</span></Label>
                    <div className="grid grid-cols-2 gap-3">
                      {conditionOptions.map((opt) => {
                        const selected = formData.condition === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setFormData({ ...formData, condition: opt.value })}
                            className="text-left transition-all"
                            style={{
                              backgroundColor: selected ? "#1B2A4A" : "#FFFFFF",
                              border: `1.5px solid ${selected ? "#1B2A4A" : "#E8E2D9"}`,
                              color: selected ? "#FFFFFF" : "#1B2A4A",
                              borderRadius: "8px",
                              padding: "10px 14px",
                              fontSize: "13px",
                              fontWeight: 500,
                              cursor: "pointer",
                            }}
                          >
                             {t(`postSearch.conditions.${opt.key}`)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <Button
                    type="button"
                    onClick={goNext}
                    disabled={!isStep1Valid}
                    className="w-full text-white"
                    style={{
                      backgroundColor: "#1B2A4A",
                      height: "50px",
                      borderRadius: "10px",
                      opacity: isStep1Valid ? 1 : 0.4,
                    }}
                  >
                     {t("common.continue")}
                    <ArrowRight className="w-5 h-5 ml-2" />
                  </Button>
                </motion.div>
              )}

              {/* STEP 2 */}
              {currentStep === 2 && (
                <motion.div
                  key="step2"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-6"
                >
                  {user && <GoodSearchTips userId={user.id} />}

                  <div className="space-y-2">
                     <Label htmlFor="description">{t("postSearch.description")}</Label>
                    <div className="relative">
                      <Textarea
                        id="description"
                         placeholder={t("postSearch.descriptionPlaceholder")}
                        value={formData.description}
                        onChange={(e) => {
                          if (e.target.value.length <= 500) {
                            setFormData({ ...formData, description: e.target.value });
                          }
                        }}
                        className="min-h-[120px] resize-none"
                        maxLength={500}
                      />
                      <div
                        className="absolute bottom-2 right-3 pointer-events-none"
                        style={{ fontSize: "11px", color: "#9A8F84" }}
                      >
                        {formData.description.length} / 500
                      </div>
                    </div>
                  </div>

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

                    {imagePreviews.length > 0 ? (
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
                            className="aspect-square rounded-lg flex items-center justify-center cursor-pointer transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9BB87]"
                            style={{
                              border: "2px dashed #C9A84C",
                              backgroundColor: "#FDFAF5",
                            }}
                          >
                            <ImageIcon className="w-6 h-6" style={{ color: "#C9A84C" }} />
                          </div>
                        )}
                      </div>
                    ) : (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => fileInputRef.current?.click()}
                        onKeyDown={activateOnKeyDown(() => fileInputRef.current?.click())}
                        className="rounded-xl p-8 text-center cursor-pointer transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9BB87]"
                        style={{
                          border: "2px dashed #C9A84C",
                          backgroundColor: "#FDFAF5",
                        }}
                      >
                        <div
                          className="w-14 h-14 rounded-full mx-auto mb-4 flex items-center justify-center"
                          style={{ backgroundColor: "#FFFFFF" }}
                        >
                          <ImageIcon className="w-7 h-7" style={{ color: "#C9A84C" }} />
                        </div>
                        <p style={{ fontSize: "14px", fontWeight: 500, color: "#1B2A4A", marginBottom: "4px" }}>
                           {t("postSearch.addPhotos")}
                        </p>
                        <p style={{ fontSize: "12px", color: "#9A8F84", marginBottom: "8px" }}>
                           {t("postSearch.photosHint")}
                        </p>
                        <p style={{ fontSize: "11px", color: "#B0A898" }}>
                          PNG, JPG jusqu'à 5MB · Max 5 images
                        </p>
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground">{t("photos.fullHint")}</p>
                  </div>

                  <div className="flex justify-between gap-3 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={goPrev}
                      style={{
                        borderColor: "#1B2A4A",
                        color: "#1B2A4A",
                        height: "50px",
                        borderRadius: "10px",
                      }}
                    >
                      <ArrowLeft className="w-4 h-4 mr-2" />
                       {t("common.back")}
                    </Button>
                    <Button
                      type="button"
                      onClick={goNext}
                      className="text-white"
                      style={{
                        backgroundColor: "#1B2A4A",
                        height: "50px",
                        borderRadius: "10px",
                      }}
                    >
                       {t("common.continue")}
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                </motion.div>
              )}

              {/* STEP 3 */}
              {currentStep === 3 && (
                <motion.div
                  key="step3"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-6"
                >
                  <div className="space-y-2">
                     <Label>{t("postSearch.budget")} <span className="required-mark">*</span></Label>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="relative input-with-icon">
                        <Euro className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 z-10" style={{ color: "#C9A84C" }} />
                        <Input
                          type="number"
                          placeholder="50€"
                          value={formData.budgetMin}
                          onChange={(e) => setFormData({ ...formData, budgetMin: e.target.value })}
                          onBlur={() => setBudgetBlurred(true)}
                          min={0}
                          required
                          aria-invalid={budgetBlurred && (budgetMissing || budgetError)}
                        />
                      </div>
                      <div className="relative input-with-icon">
                        <Euro className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 z-10" style={{ color: "#C9A84C" }} />
                        <Input
                          type="number"
                          placeholder="200€"
                          value={formData.budgetMax}
                          onChange={(e) => setFormData({ ...formData, budgetMax: e.target.value })}
                          onBlur={() => setBudgetBlurred(true)}
                          min={0}
                          required
                          aria-invalid={budgetBlurred && (budgetMissing || budgetError)}
                        />
                      </div>
                    </div>
                    {showBudgetError && budgetMissing && (
                      <p role="alert" style={{ color: "#DC2626", fontSize: "12px" }}>
                         {t("postSearch.budgetRequired")}
                      </p>
                    )}
                    {budgetError && (
                      <p style={{ color: "#DC2626", fontSize: "12px" }}>
                         {t("postSearch.budgetError")}
                      </p>
                    )}
                    {!showBudgetError && (
                      <p className="text-xs text-muted-foreground mt-1">
                        {t("postSearch.budgetHint")}
                      </p>
                    )}
                  </div>

                  {SHOW_SEARCH_DEADLINE && (
                  <div className="space-y-2">
                     <Label>{t("postSearch.deadline")}</Label>
                    {!deadlineOpen ? (
                      <div className="space-y-2">
                        <div
                          className="flex items-center gap-3"
                          style={{
                            backgroundColor: "#FDFAF5",
                            border: "1.5px solid #E8E2D9",
                            borderRadius: "8px",
                            padding: "12px 14px",
                          }}
                        >
                          <Clock className="w-4 h-4" style={{ color: "#C9A84C" }} />
                          <span style={{ fontSize: "14px", color: "#1B2A4A" }}>
                             {t("postSearch.noDeadline")}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDeadlineOpen(true)}
                          style={{
                            fontSize: "13px",
                            color: "#1B2A4A",
                            textDecoration: "underline",
                            textUnderlineOffset: "2px",
                            background: "none",
                            border: "none",
                            padding: 0,
                            cursor: "pointer",
                          }}
                        >
                           {t("postSearch.addDeadline")}
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="relative input-with-icon">
                          <Clock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 z-10" style={{ color: "#C9A84C" }} />
                          <Select
                            value={formData.deadline}
                            onValueChange={(value) => {
                              if (value === "no-rush") {
                                setDeadlineOpen(false);
                              }
                              setFormData({ ...formData, deadline: value });
                            }}
                          >
                            <SelectTrigger>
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
                          style={{
                            fontSize: "13px",
                            color: "#9A8F84",
                            background: "none",
                            border: "none",
                            padding: 0,
                            cursor: "pointer",
                          }}
                        >
                           {t("common.collapse")}
                        </button>
                      </div>
                    )}
                  </div>
                  )}

                  <div className="space-y-2">
                     <Label>{t("postSearch.location")}</Label>
                    <div className="relative input-with-icon">
                      <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 z-10" style={{ color: "#C9A84C" }} />
                      <Input
                         placeholder={t("postSearch.city")}
                        value={formData.location}
                        onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                      />
                    </div>
                  </div>

                  {/* Reassurance block */}
                  <div
                    className="flex items-start gap-3"
                    style={{
                      backgroundColor: "#F0F4FF",
                      border: "1px solid #C7D5F0",
                      borderRadius: "8px",
                      padding: "12px 16px",
                    }}
                  >
                    <Mail className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: "#1B2A4A" }} />
                    <p style={{ fontSize: "13px", color: "#1B2A4A", lineHeight: 1.6 }}>
                       {t("postSearch.reassurance")}
                    </p>
                  </div>

                  <div className="flex justify-between gap-3 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={goPrev}
                      disabled={isSubmitting}
                      style={{
                        borderColor: "#1B2A4A",
                        color: "#1B2A4A",
                        height: "52px",
                        borderRadius: "10px",
                      }}
                    >
                      <ArrowLeft className="w-4 h-4 mr-2" />
                       {t("common.back")}
                    </Button>
                    <Button
                      type="submit"
                      disabled={isSubmitting || budgetError || budgetMissing}
                      className="text-white"
                      style={{
                        backgroundColor: "#1B2A4A",
                        height: "52px",
                        padding: "0 28px",
                        borderRadius: "10px",
                        fontWeight: 700,
                      }}
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                           {t("postSearch.publishing")}
                        </>
                      ) : (
                        <>
                           {t("postSearch.publish")}
                          <ArrowRight className="w-5 h-5 ml-2" />
                        </>
                      )}
                    </Button>
                  </div>

                  <p className="text-xs text-center text-muted-foreground">
                     {t("postSearch.legal")}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.form>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default PostSearch;
