import { useNavigate, Link, useSearchParams } from "react-router-dom";
import ExchangeCard from "@/components/ExchangeCard";
import type { ExchangeCardState } from "@/lib/exchangeCard";
import DeleteExchangeMenu from "@/components/DeleteExchangeMenu";
import { PROPOSAL_SENT_PARAM, PROPOSAL_SENT_VALUE } from "@/lib/exchangeCard";
import { motion } from "framer-motion";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Send, Loader2, CheckCheck, Check, Paperclip, X, Plus, ChevronLeft, ChevronRight } from "lucide-react";
import { unreadIdsFromPartner } from "@/lib/messageRead";
import { conversationScrollTop } from "@/lib/conversationScroll";
import { conversationViewport } from "@/lib/conversationViewport";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";
import { compressAndValidate, oversizedDescription } from "@/lib/fileValidation";
import ContainedPhoto from "@/components/ContainedPhoto";
import ReportMessageDialog from "@/components/ReportMessageDialog";
import { detectOffPlatformContact } from "@/lib/messageGuard";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

interface SearchData {
  id: string;
  title: string;
  user_id: string;
  image_url?: string | null;
  image_urls?: string[] | null;
  profiles: {
    full_name: string | null;
    avatar_url: string | null;
  } | null;
}

interface Message {
  id: string;
  content: string;
  sender_id: string;
  receiver_id: string;
  is_read: boolean;
  created_at: string;
  images?: string[];
  hidden_at?: string | null;
}

const MAX_CHARS = 240;
const MAX_PHOTOS = 5;
const PAGE_SIZE = 50;

interface ConversationViewProps {
  searchId: string;
  withUserId: string | null;
  /** Affichée dans le volet droit de la Messagerie (ordinateur) : sans retour ni pied de page. */
  embedded?: boolean;
  /** Fourni par la liste (ordinateur) : appelé après suppression de la conversation. */
  onDeleted?: (searchId: string, partnerId: string) => void;
}

/** Contenu d'une conversation : messages, pagination, suggestions, photos, saisie. */
const ConversationView = ({ searchId, withUserId, embedded = false, onDeleted }: ConversationViewProps) => {
  const id = searchId;
  const [cardState, setCardState] = useState<ExchangeCardState | null>(null);
  // Bandeau « Proposition envoyée » : lu une fois dans l'adresse puis retiré.
  const [urlParams, setUrlParams] = useSearchParams();
  const [justSent] = useState(() => urlParams.get(PROPOSAL_SENT_PARAM) === PROPOSAL_SENT_VALUE);
  const [sentBannerOpen, setSentBannerOpen] = useState(justSent);
  useEffect(() => {
    if (!justSent) return;
    const next = new URLSearchParams(urlParams);
    next.delete(PROPOSAL_SENT_PARAM);
    setUrlParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [partnerId, setPartnerId] = useState<string | null>(null);
  const partnerIdRef = useRef<string | null>(null);
  partnerIdRef.current = partnerId;
  const [partnerProfile, setPartnerProfile] = useState<{ full_name: string | null; avatar_url: string | null } | null>(null);
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const { t } = useTranslation();
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [search, setSearch] = useState<SearchData | null>(null);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [lightbox, setLightbox] = useState<{ images: string[]; index: number } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [reportTarget, setReportTarget] = useState<{ id: string; content: string } | null>(null);
  const reportTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [guardOpen, setGuardOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const chatRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState(() => conversationViewport(window.innerHeight, window.visualViewport?.height ?? window.innerHeight, window.visualViewport?.offsetTop ?? 0));
  useLayoutEffect(() => {
    const keyboard = (navigator as Navigator & { virtualKeyboard?: EventTarget & { boundingRect: DOMRect; overlaysContent: boolean } }).virtualKeyboard;
    // Android Chrome otherwise shrinks only the visual viewport, leaving fixed
    // content under the keyboard. Request layout resizing for this screen only.
    const viewportMeta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    const previousContent = viewportMeta?.getAttribute("content") ?? null;
    const previousOverlay = keyboard?.overlaysContent;
    if (!embedded) {
      if (viewportMeta) {
        const settings = (previousContent ?? "width=device-width, initial-scale=1.0").split(",").filter((setting) => !setting.trim().startsWith("interactive-widget"));
        viewportMeta.setAttribute("content", `${settings.join(",")}, interactive-widget=resizes-content`);
      }
      if (keyboard) keyboard.overlaysContent = false;
    }
    const update = () => {
      const next = conversationViewport(window.innerHeight, window.visualViewport?.height ?? window.innerHeight, window.visualViewport?.offsetTop ?? 0, keyboard?.boundingRect.top);
      setViewport((previous) => previous.height === next.height && previous.top === next.top && previous.keyboardOpen === next.keyboardOpen ? previous : next);
    };
    // Some mobile browsers report their final keyboard geometry after focus,
    // without another resize event. Re-measure throughout that transition.
    let timers: ReturnType<typeof setTimeout>[] = [];
    let measurement: ReturnType<typeof setInterval> | undefined;
    const afterFocus = (event: FocusEvent) => {
      timers.forEach(clearTimeout);
      clearInterval(measurement);
      update();
      timers = [50, 150, 300, 500, 800].map((delay) => setTimeout(update, delay));
      // Keyboard animations/suggestion bars can change height after 800 ms.
      if (event.type === "focusin" && event.target === textareaRef.current) measurement = setInterval(update, 100);
    };
    update();
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    document.addEventListener("focusin", afterFocus);
    document.addEventListener("focusout", afterFocus);
    keyboard?.addEventListener("geometrychange", update);
    return () => {
      timers.forEach(clearTimeout);
      clearInterval(measurement);
      if (!embedded && viewportMeta) {
        if (previousContent === null) viewportMeta.removeAttribute("content");
        else viewportMeta.setAttribute("content", previousContent);
      }
      if (!embedded && keyboard && previousOverlay !== undefined) keyboard.overlaysContent = previousOverlay;
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      document.removeEventListener("focusin", afterFocus);
      document.removeEventListener("focusout", afterFocus);
      keyboard?.removeEventListener("geometrychange", update);
    };
  }, [embedded]);
  // Position de défilement à restaurer après l'ajout de messages plus anciens en tête de liste.
  const prependScrollRef = useRef<{ height: number; top: number } | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      toast({
        title: "Connexion requise",
        description: "Tu dois être connecté pour accéder à la messagerie.",
        variant: "destructive",
      });
      navigate("/");
    }
  }, [user, authLoading, navigate, toast]);

  useEffect(() => {
    if (id && user) {
      fetchSearch();
      fetchMessages();
    }
  }, [id, user]);

  // Real-time subscription
  useEffect(() => {
    if (!id || !user) return;

    const channel = supabase
      .channel(`messages-${id}-${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `search_id=eq.${id}`
        },
        (payload) => {
          const newMessage = payload.new as Message;
          setMessages((prev) => {
            if (prev.some(m => m.id === newMessage.id)) return prev;
            return [...prev, newMessage];
          });
          
          if (newMessage.receiver_id === user.id && newMessage.sender_id === partnerIdRef.current) {
            markAsRead(newMessage.id);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, user]);

  useLayoutEffect(() => {
    const container = messagesContainerRef.current;
    const pending = prependScrollRef.current;
    if (pending && container) {
      // Messages anciens ajoutés en haut : on garde le même point de lecture.
      container.scrollTop = container.scrollHeight - pending.height + pending.top;
      prependScrollRef.current = null;
      return;
    }
    if (container) container.scrollTop = conversationScrollTop(container.scrollHeight, container.clientHeight, null);
  }, [messages, loading, partnerId]);

  useLayoutEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => {
      container.scrollTop = conversationScrollTop(container.scrollHeight, container.clientHeight, null);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [loading]);

  // Lightbox keyboard navigation
  useEffect(() => {
    if (!lightbox) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
      if (e.key === "ArrowLeft") setLightbox((lb) => lb ? { ...lb, index: (lb.index - 1 + lb.images.length) % lb.images.length } : null);
      if (e.key === "ArrowRight") setLightbox((lb) => lb ? { ...lb, index: (lb.index + 1) % lb.images.length } : null);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [lightbox]);

  const fetchSearch = async () => {
    const { data: searchData, error: searchError } = await supabase
      .from("searches")
      .select("id, title, user_id, image_url, image_urls")
      .eq("id", id)
      .maybeSingle();

    if (searchError || !searchData) {
      console.error("Error fetching search:", searchError);
      toast({
        title: "Erreur",
        description: "Impossible de charger la conversation.",
        variant: "destructive",
      });
      setLoading(false);
      return;
    }

    // Determine the actual conversation partner
    let resolvedPartnerId: string | null = withUserId;

    if (!resolvedPartnerId) {
      if (user && user.id === searchData.user_id) {
        // Buyr side: fall back to the findr of the most recent proposal
        const { data: prop } = await supabase
          .from("proposals")
          .select("findr_id, created_at")
          .eq("search_id", searchData.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        resolvedPartnerId = prop?.findr_id ?? null;
      } else {
        resolvedPartnerId = searchData.user_id;
      }
    }

    setPartnerId(resolvedPartnerId);

    const { data: profileData } = await supabase
      .from("profiles")
      .select("full_name, avatar_url")
      .eq("user_id", resolvedPartnerId ?? searchData.user_id)
      .maybeSingle();

    setPartnerProfile(profileData ?? null);
    setSearch({
      ...searchData,
      profiles: profileData
    });
    setLoading(false);
  };

  // Marque comme lus uniquement les messages de l'interlocuteur affiché, une fois
  // celui-ci connu (évite d'effacer les non lus d'un autre interlocuteur).
  useEffect(() => {
    if (!partnerId) return;
    markBatchAsRead(messages);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partnerId, messages]);

  const markBatchAsRead = async (batch: Message[]) => {
    if (!user || !partnerIdRef.current) return;
    const unreadIds = unreadIdsFromPartner(batch, user.id, partnerIdRef.current);
    if (unreadIds.length > 0) {
      const { error } = await supabase.from("messages").update({ is_read: true }).in("id", unreadIds);
      if (!error) {
        const ids = new Set(unreadIds);
        setMessages((prev) => prev.map((m) => (ids.has(m.id) ? { ...m, is_read: true } : m)));
      }
    }
  };

  const fetchMessages = async () => {
    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .eq("search_id", id)
      .order("created_at", { ascending: false })
      .range(0, PAGE_SIZE - 1);

    if (error) {
      console.error("Error fetching messages:", error);
      return;
    }

    const batch = (data || []).slice().reverse();
    setMessages(batch);
    setHasMoreMessages((data || []).length === PAGE_SIZE);
  };

  const loadOlderMessages = async () => {
    if (loadingOlder) return;
    const oldest = messages[0];
    if (!oldest) return;
    setLoadingOlder(true);

    // Pagination par curseur (date du plus ancien message affiché) : insensible aux
    // nouveaux messages reçus en temps réel, contrairement à un offset.
    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .eq("search_id", id)
      .lt("created_at", oldest.created_at)
      .order("created_at", { ascending: false })
      .limit(PAGE_SIZE);

    if (error) {
      console.error("Error fetching older messages:", error);
      setLoadingOlder(false);
      return;
    }

    const older = (data || []).slice().reverse();
    const container = messagesContainerRef.current;
    if (container) {
      prependScrollRef.current = { height: container.scrollHeight, top: container.scrollTop };
    }
    setMessages((prev) => {
      const existing = new Set(prev.map((m) => m.id));
      return [...older.filter((m) => !existing.has(m.id)), ...prev];
    });
    setHasMoreMessages((data || []).length === PAGE_SIZE);
    setLoadingOlder(false);
  };

  const markAsRead = async (messageId: string) => {
    await supabase
      .from("messages")
      .update({ is_read: true })
      .eq("id", messageId);
  };

  const handleSend = async (force = false) => {
    if ((!message.trim() && photoFiles.length === 0) || !user || !search) return;
    // Local check only: nothing about this detection is stored or sent.
    if (!force && detectOffPlatformContact(message)) {
      setGuardOpen(true);
      return;
    }
    setGuardOpen(false);

    const actualReceiverId = partnerId && partnerId !== user.id ? partnerId : search.user_id;
    if (!actualReceiverId || actualReceiverId === user.id) {
      toast({
        title: "Interlocuteur introuvable",
        description: "Impossible d'identifier la personne à contacter.",
        variant: "destructive",
      });
      return;
    }

    setSending(true);
    const filesSnapshot = [...photoFiles];
    const contentToSend = message.trim() || (filesSnapshot.length > 0 ? t("messaging.photos") : "");

    // Upload attached photos to storage first
    const uploadedUrls: string[] = [];
    for (const file of filesSnapshot) {
      const ext = file.name.split(".").pop() || "jpg";
      const path = `${user.id}/messages/${id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("search-images")
        .upload(path, file, { contentType: file.type || "image/jpeg" });

      if (uploadError) {
        console.error("Error uploading message image:", uploadError);
        toast({
          title: "Erreur",
          description: "Impossible d'envoyer les photos.",
          variant: "destructive",
        });
        setSending(false);
        return;
      }

      const { data: publicUrl } = supabase.storage.from("search-images").getPublicUrl(path);
      uploadedUrls.push(publicUrl.publicUrl);
    }

    const { error } = await supabase
      .from("messages")
      .insert({
        search_id: id,
        sender_id: user.id,
        receiver_id: actualReceiverId,
        content: contentToSend,
        images: uploadedUrls,
      })
      .select()
      .single();

    if (error) {
      console.error("Error sending message:", error);
      toast({
        title: "Erreur",
        description: "Impossible d'envoyer le message.",
        variant: "destructive",
      });
    } else {
      // The AFTER INSERT trigger creates the notification atomically.
      setMessage("");
      photos.forEach((url) => URL.revokeObjectURL(url));
      setPhotos([]);
      setPhotoFiles([]);
      if (fileInputRef.current) fileInputRef.current.value = "";
      fetchMessages();
    }

    setSending(false);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSuggestion = (text: string) => {
    setMessage(text);
    textareaRef.current?.focus();
  };

  useLayoutEffect(() => {
    const input = textareaRef.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, 120)}px`;
  }, [message, loading]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    const { valid: files, oversized } = await compressAndValidate(selected);
    if (oversized.length > 0) {
      toast({
        title: "Image trop lourde",
        description: oversizedDescription(oversized),
        variant: "destructive",
      });
    }
    if (files.length === 0) {
      if (e.target) e.target.value = "";
      return;
    }

    const remainingSlots = MAX_PHOTOS - photos.length;
    const filesToAdd = files.slice(0, remainingSlots);

    if (files.length > remainingSlots) {
      toast({
        title: "Limite atteinte",
        description: `Maximum ${MAX_PHOTOS} photos par message.`,
      });
    }

    const newPreviews = filesToAdd.map((f) => URL.createObjectURL(f));
    setPhotos((prev) => [...prev, ...newPreviews]);
    setPhotoFiles((prev) => [...prev, ...filesToAdd]);
    if (e.target) e.target.value = "";
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => {
      const url = prev[index];
      if (url) URL.revokeObjectURL(url);
      return prev.filter((_, i) => i !== index);
    });
    setPhotoFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return "Aujourd'hui";
    } else if (date.toDateString() === yesterday.toDateString()) {
      return "Hier";
    } else {
      return date.toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
    }
  };

  const visibleMessages = partnerId
    ? messages.filter(
        (m) => m.sender_id === partnerId || m.receiver_id === partnerId
      )
    : messages;

  const groupedMessages = visibleMessages.reduce((groups, msg) => {
    const date = new Date(msg.created_at).toDateString();
    if (!groups[date]) {
      groups[date] = [];
    }
    groups[date].push(msg);
    return groups;
  }, {} as Record<string, Message[]>);

  const remainingChars = MAX_CHARS - message.length;
  const firstName = search?.profiles?.full_name?.split(" ")[0] || "l'utilisateur";
  const findrWithProposal = !!user && !!search && user.id !== search.user_id && cardState?.kind === "proposition";

  if (authLoading || loading) {
    return (
      <div className={embedded ? "h-full" : "min-h-screen"} style={{ backgroundColor: "#F5F0E8" }}>
        <main className={`${embedded ? "py-16" : "pt-24 pb-16"} flex items-center justify-center`}>
          <Loader2 className="w-12 h-12 animate-spin" style={{ color: "#4A5878" }} />
        </main>
        {!embedded && <Footer />}
      </div>
    );
  }

  if (!search) {
    return (
      <div className={embedded ? "h-full" : "min-h-screen"} style={{ backgroundColor: "#F5F0E8" }}>
        <main className={embedded ? "py-16" : "pt-24 pb-16"}>
          <div className="container mx-auto px-4 text-center">
            <h1 className="text-2xl font-serif font-bold mb-4" style={{ color: "#070E42" }}>
              Conversation non trouvée
            </h1>
            <Button className="min-h-[44px]" onClick={() => navigate("/recherches")}>
              Retour aux recherches
            </Button>
          </div>
        </main>
        {!embedded && <Footer />}
      </div>
    );
  }

  return (
    <div className={`conversation-view ${embedded ? "conversation-embedded" : "conversation-fullscreen"} ${!embedded && viewport.keyboardOpen ? "conversation-keyboard-open" : ""} min-h-0 min-w-0 flex flex-col bg-background`}
      style={embedded ? undefined : { height: viewport.height, top: viewport.top }}>
        

      <main className={`min-h-0 min-w-0 flex flex-col flex-1 ${embedded ? "p-2" : viewport.keyboardOpen ? "pt-0" : "pt-[88px]"}`}>
        <div className={embedded ? "flex-1 min-h-0 min-w-0 flex flex-col" : "mx-auto w-full sm:px-2 flex-1 min-h-0 min-w-0 flex flex-col max-w-3xl"}>
          {!embedded && (
            <div className="shrink-0">
              <Link to="/messagerie"
                className="inline-flex min-h-[44px] items-center px-3 text-sm font-medium text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
                {t("messagingList.backToList")}
              </Link>
            </div>
          )}

          {/* Main chat card */}
          <motion.div
            ref={chatRef}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="conversation-chat min-h-0 min-w-0 flex-1 sm:rounded-lg overflow-hidden flex flex-col"
          >
            {/* Conversation Header */}
            <div className="conversation-header shrink-0 flex items-center gap-3 border-b border-border/50 bg-account-surface px-4 py-3">
              <Link to={`/recherche/${id}`} aria-label={t("messaging.viewSearch")}
                className="relative mr-1 h-14 w-14 shrink-0 rounded-lg bg-background focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                {(search.image_urls?.[0] ?? search.image_url) && (
                  <ContainedPhoto src={search.image_urls?.[0] ?? search.image_url ?? ""} alt={search.title} className="h-full w-full overflow-hidden rounded-lg" />
                )}
                <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center overflow-hidden rounded-full border-2 border-account-surface bg-secondary text-xs font-semibold text-secondary-foreground">
                  {search.profiles?.avatar_url ? (
                    <img src={search.profiles.avatar_url} alt="" className="h-full w-full object-cover" />
                  ) : search.profiles?.full_name?.charAt(0) || "U"}
                </span>
              </Link>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">{search.profiles?.full_name || t("messaging.user")}</p>
                <Link to={`/recherche/${id}`} className="mt-1 block truncate text-xs text-muted-foreground underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">{search.title}</Link>
              </div>
              {user && partnerId && (
                <DeleteExchangeMenu searchId={search.id} partnerId={partnerId} partnerFirstName={firstName}
                  canDelete={!cardState?.saleOpen}
                  onDeleted={() => {
                    if (onDeleted) { onDeleted(search.id, partnerId); return; }
                    toast({ title: t("messagingList.deleteExchange.done") });
                    navigate("/messagerie", { replace: true });
                  }} />
              )}
            </div>

            <div className="conversation-context shrink-0">
            {user && partnerId && (
              <ExchangeCard
                searchId={search.id}
                searchTitle={search.title}
                searchImage={search.image_urls?.[0] ?? search.image_url ?? null}
                buyrId={search.user_id}
                findrId={user.id === search.user_id ? partnerId : user.id}
                iAmBuyr={user.id === search.user_id}
                partnerFirstName={firstName}
                onState={setCardState}
                compact={!embedded}
              />
            )}
            {sentBannerOpen && (
              <div role="status" className="flex items-center gap-3 border-b px-4 py-3 text-sm" style={{ borderColor: "#BFDCC8", backgroundColor: "#E6F4EA", color: "#14532D" }}>
                <span className="flex-1">{t("exchangeCard.sentBanner", { name: firstName })}</span>
                <button type="button" onClick={() => setSentBannerOpen(false)} aria-label={t("exchangeCard.closeBanner")}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2" style={{ outlineColor: "#14532D" }}>×</button>
              </div>
            )}
            </div>

            {/* Messages Area */}
            <div
              ref={messagesContainerRef}
              data-conversation-messages
              className="min-h-0 min-w-0 flex-1 bg-background/50 px-4 py-4 overflow-y-auto overscroll-contain"
            >
              {messages.length === 0 ? (
                <div className="flex min-h-full flex-col items-center justify-center py-5 text-center">
                  <p className="text-base font-semibold text-foreground">{t("messaging.startConversation")}</p>
                  <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">{t("messaging.startHint", { name: firstName })}</p>
                  <div className="mt-5 flex w-full max-w-sm flex-col gap-2">
                    {(findrWithProposal ? [t("exchangeCard.suggestAvailable"), t("exchangeCard.suggestPhotos")] : [t("messaging.suggestFound"), t("messaging.suggestBudget"), t("messaging.suggestPhotos")]).map((suggestion) => (
                      <Button key={suggestion} variant="outline" onClick={() => handleSuggestion(suggestion)}
                        className="h-auto min-h-11 whitespace-normal rounded-lg border-border/60 bg-account-surface px-3 py-2.5 text-xs font-normal text-muted-foreground shadow-none">
                        {suggestion}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {hasMoreMessages && (
                    <div className="flex justify-center">
                      <button
                        type="button"
                        onClick={loadOlderMessages}
                        disabled={loadingOlder}
                        className="min-h-[44px] text-xs px-4 py-2 rounded-full bg-white border transition-colors disabled:opacity-60"
                        style={{ borderColor: "#ECE6DA", color: "#4A5878" }}
                      >
                        {loadingOlder ? "Chargement..." : "Charger les messages plus anciens"}
                      </button>
                    </div>
                  )}
                  {Object.entries(groupedMessages).map(([date, dayMessages]) => (
                    <div key={date}>
                      <div className="flex items-center justify-center mb-4">
                        <span
                          className="px-3 py-1 rounded-full text-xs"
                          style={{ backgroundColor: "#FFFFFF", color: "#6B6458", border: "1px solid #ECE6DA" }}
                        >
                          {formatDate(dayMessages[0].created_at)}
                        </span>
                      </div>

                      <div className="space-y-3">
                        {dayMessages.map((msg) => {
                          const isMine = msg.sender_id === user?.id;
                          const msgImages = msg.images || [];
                          const hasImages = msgImages.length > 0;
                          // Preserve image-only rendering for older photo messages and either locale.
                          const photoLabels = ["\u{1F4F7} Photo(s)", t("messaging.photos", { lng: "fr" }), t("messaging.photos", { lng: "en" })];
                          const isHidden = Boolean(msg.hidden_at);
                          const hasText = !isHidden && Boolean(msg.content && !(hasImages && photoLabels.includes(msg.content)));
                          const count = msgImages.length;
                          const openLightbox = (idx: number) => setLightbox({ images: msgImages, index: idx });

                          const renderImages = () => {
                            if (count === 0) return null;

                            // 1 photo: full format, natural ratio, contain
                            if (count === 1) {
                              return (
                                <div className={`${hasText ? "p-1.5 pb-0" : "p-1.5"}`}>
                                  <button
                                    type="button"
                                    onClick={() => openLightbox(0)}
                                    className="block w-full rounded-[12px] overflow-hidden bg-photo-backdrop"
                                  >
                                    <img
                                      src={msgImages[0]}
                                      alt="photo"
                                      className="w-full object-contain max-h-[260px]"
                                      loading="lazy"
                                    />
                                  </button>
                                </div>
                              );
                            }

                            // 2 photos: side by side, equal height
                            if (count === 2) {
                              return (
                                <div className={`grid grid-cols-2 gap-1 ${hasText ? "p-1.5 pb-0" : "p-1.5"}`}>
                                  {msgImages.map((src, i) => (
                                    <button
                                      key={i}
                                      type="button"
                                      onClick={() => openLightbox(i)}
                                      className="rounded-[12px] overflow-hidden"
                                    >
                                      <ContainedPhoto src={src} alt={`photo-${i}`} className="h-40" />
                                    </button>
                                  ))}
                                </div>
                              );
                            }

                            // 3 photos: large left + 2 small right
                            if (count === 3) {
                              return (
                                <div className={`grid grid-cols-2 gap-1 ${hasText ? "p-1.5 pb-0" : "p-1.5"}`} style={{ gridTemplateRows: "repeat(2, 1fr)" }}>
                                  <button
                                    type="button"
                                    onClick={() => openLightbox(0)}
                                    className="row-span-2 rounded-[12px] overflow-hidden"
                                  >
                                    <ContainedPhoto src={msgImages[0]} alt="photo-0" className="min-h-[200px]" />
                                  </button>
                                  <button type="button" onClick={() => openLightbox(1)} className="rounded-[12px] overflow-hidden">
                                    <ContainedPhoto src={msgImages[1]} alt="photo-1" className="h-[98px]" />
                                  </button>
                                  <button type="button" onClick={() => openLightbox(2)} className="rounded-[12px] overflow-hidden">
                                    <ContainedPhoto src={msgImages[2]} alt="photo-2" className="h-[98px]" />
                                  </button>
                                </div>
                              );
                            }

                            // 4 photos: 2x2
                            if (count === 4) {
                              return (
                                <div className={`grid grid-cols-2 gap-1 ${hasText ? "p-1.5 pb-0" : "p-1.5"}`}>
                                  {msgImages.map((src, i) => (
                                    <button
                                      key={i}
                                      type="button"
                                      onClick={() => openLightbox(i)}
                                      className="rounded-[12px] overflow-hidden"
                                    >
                                      <ContainedPhoto src={src} alt={`photo-${i}`} className="h-32" />
                                    </button>
                                  ))}
                                </div>
                              );
                            }

                            // 5+ photos: 3 columns, "+N" overlay on last visible (5th)
                            const visible = msgImages.slice(0, 5);
                            const remaining = msgImages.length - 5;
                            return (
                              <div className={`grid grid-cols-3 gap-1 ${hasText ? "p-1.5 pb-0" : "p-1.5"}`}>
                                {visible.map((src, i) => {
                                  const isLast = i === 4 && remaining > 0;
                                  return (
                                    <button
                                      key={i}
                                      type="button"
                                      onClick={() => openLightbox(i)}
                                      className="relative rounded-[12px] overflow-hidden"
                                    >
                                      <ContainedPhoto src={src} alt={`photo-${i}`} className="h-24" />
                                      {isLast && (
                                        <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
                                          <span className="text-white font-semibold text-lg">+{remaining}</span>
                                        </div>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            );
                          };

                          return (
                            <motion.div
                              key={msg.id}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                            >
                              <div
                                className="max-w-[72%] overflow-hidden"
                                style={{
                                  borderRadius: "18px",
                                  backgroundColor: isMine ? "#4A5878" : "#FFFFFF",
                                  color: isMine ? "#FFFFFF" : "#1F2937",
                                  border: isMine ? "none" : "1px solid #ECE6DA",
                                  boxShadow: isMine
                                    ? "0 1px 3px rgba(107,123,158,0.25)"
                                    : "0 1px 3px rgba(0,0,0,0.04)",
                                }}
                              >
                                {hasImages && !isHidden && renderImages()}
                                <div className="px-4 py-2.5">
                                  {isHidden && (
                                    <p className="text-sm italic" style={{ color: isMine ? "#FFFFFF" : "#4B5563" }}>
                                      {t("messageReport.hidden")}
                                    </p>
                                  )}
                                  {hasText && (
                                    <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">
                                      {msg.content}
                                    </p>
                                  )}
                                  <div
                                    className={`flex items-center gap-1 ${hasText || !hasImages ? "mt-1" : ""} ${
                                      isMine ? "justify-end" : "justify-start"
                                    }`}
                                  >
                                    <span
                                      className="text-xs"
                                      style={{
                                        color: isMine ? "rgba(255,255,255,0.9)" : "#6B7280",
                                      }}
                                    >
                                      {formatTime(msg.created_at)}
                                    </span>
                                    {!isMine && !isHidden && (
                                      <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                          <button type="button" aria-label={t("messageReport.moreActions")} onFocus={(e) => { reportTriggerRef.current = e.currentTarget; }}
                                            className="-my-3 -mr-2 inline-flex h-11 w-11 items-center justify-center rounded-full text-base leading-none hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                            style={{ color: "#4B5563" }}>
                                            <span aria-hidden="true">⋯</span>
                                          </button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="start">
                                          <DropdownMenuItem className="min-h-[44px]" onSelect={() => setReportTarget({ id: msg.id, content: msg.content })}>
                                            {t("messageReport.reportAction")}
                                          </DropdownMenuItem>
                                        </DropdownMenuContent>
                                      </DropdownMenu>
                                    )}
                                    {isMine &&
                                      (msg.is_read ? (
                                        <CheckCheck className="w-3.5 h-3.5" style={{ color: "rgba(255,255,255,0.85)" }} />
                                      ) : (
                                        <Check className="w-3.5 h-3.5" style={{ color: "rgba(255,255,255,0.6)" }} />
                                      ))}
                                  </div>
                                </div>
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Input Area */}
            <div
              data-conversation-composer
              className="conversation-composer shrink-0 min-w-0 border-t border-border/50 px-3 py-3"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={handleFileSelect}
              />

              {photos.length > 0 && (
                <div className="conversation-photos flex items-center gap-2 mb-2 overflow-x-auto py-2">
                  {photos.map((src, i) => (
                     <div key={i} className="relative h-12 w-12 shrink-0">
                      <img
                        src={src}
                        alt={`preview-${i}`}
                        className="w-12 h-12 object-cover rounded-lg border"
                        loading="lazy"
                        style={{ borderColor: "#D9D2C2" }}
                      />
                      <button
                        type="button"
                        onClick={() => removePhoto(i)}
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-white border flex items-center justify-center shadow-sm hover:scale-110 transition-transform"
                        style={{ borderColor: "#D9D2C2" }}
                        aria-label="Supprimer la photo"
                      >
                        <X className="w-3 h-3" style={{ color: "#070E42" }} />
                      </button>
                    </div>
                  ))}
                  {photos.length < MAX_PHOTOS && (
                    <button
                      type="button"
                      onClick={triggerFileInput}
                      className="w-12 h-12 shrink-0 rounded-lg border-2 border-dashed flex items-center justify-center transition-colors hover:bg-[#F5F0E8]"
                      style={{ borderColor: "#D9D2C2", color: "#4A5878" }}
                      aria-label="Ajouter une photo"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  )}
                </div>
              )}

              {guardOpen && (
                <div role="alert" className="conversation-guard mb-2 rounded-lg border px-2 py-2" style={{ backgroundColor: "#FEF3C7", borderColor: "#F59E0B" }}>
                  <p className="text-sm font-semibold" style={{ color: "#78350F" }}>{t("messageReport.guardTitle")}</p>
                  <p className="mt-1 text-sm" style={{ color: "#78350F" }}>{t("messageReport.guardText")}</p>
                  <div className="mt-2 flex gap-2">
                    <Button type="button" variant="outline" className="min-h-[44px]" onClick={() => { setGuardOpen(false); textareaRef.current?.focus(); }}>
                      {t("messageReport.guardEdit")}
                    </Button>
                    <Button type="button" className="min-h-[44px]" onClick={() => handleSend(true)} disabled={sending}>
                      {t("messageReport.guardSendAnyway")}
                    </Button>
                  </div>
                </div>
              )}

              <div className="flex items-end gap-2">
                <div className="flex min-w-0 flex-1 items-end rounded-lg border border-input bg-background/40 focus-within:ring-1 focus-within:ring-ring">
                  <Button type="button" variant="ghost" size="icon" onClick={triggerFileInput} disabled={photos.length >= MAX_PHOTOS}
                    className="h-11 w-11 shrink-0 rounded-lg text-muted-foreground" title={t("messaging.attachPhoto")} aria-label={t("messaging.attachPhoto")}>
                    <Paperclip className="h-5 w-5" />
                  </Button>
                  <Textarea ref={textareaRef} value={message}
                    onChange={(e) => {
                      if (guardOpen) setGuardOpen(false);
                      if (e.target.value.length <= MAX_CHARS) setMessage(e.target.value);
                    }}
                    onKeyDown={handleKeyPress}
                    placeholder={findrWithProposal ? t("exchangeCard.placeholder", { name: firstName }) : t("messaging.placeholder")}
                    aria-label={t("messaging.placeholder")}
                    className="min-h-11 max-h-[120px] min-w-0 flex-1 resize-none rounded-none border-0 bg-transparent px-1 py-3 text-base leading-5 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
                    rows={1} />
                </div>
                <Button onClick={() => handleSend()} disabled={(!message.trim() && photos.length === 0) || sending}
                  size="icon" className="h-11 w-11 shrink-0 rounded-lg" aria-label={t("messaging.send")}>
                  {sending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
                </Button>
              </div>
              {remainingChars <= 40 && <p className={`mt-1 pr-14 text-right text-xs tabular-nums ${remainingChars <= 20 ? "text-destructive" : "text-muted-foreground"}`}>{remainingChars} / {MAX_CHARS}</p>}
            </div>
          </motion.div>
        </div>
      </main>

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 backdrop-blur-sm animate-in fade-in"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setLightbox(null); }}
            className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
            aria-label="Fermer"
          >
            <X className="w-6 h-6 text-white" />
          </button>

          {lightbox.images.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((lb) => lb ? { ...lb, index: (lb.index - 1 + lb.images.length) % lb.images.length } : null);
                }}
                className="absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
                aria-label="Précédent"
              >
                <ChevronLeft className="w-6 h-6 text-white" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((lb) => lb ? { ...lb, index: (lb.index + 1) % lb.images.length } : null);
                }}
                className="absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
                aria-label="Suivant"
              >
                <ChevronRight className="w-6 h-6 text-white" />
              </button>
            </>
          )}

          <img
            src={lightbox.images[lightbox.index]}
            alt={`photo-${lightbox.index}`}
            className="max-w-[92vw] max-h-[88vh] object-contain rounded-lg shadow-2xl"
            loading="lazy"
            onClick={(e) => e.stopPropagation()}
          />

          {lightbox.images.length > 1 && (
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-white/15 text-white text-sm font-medium tabular-nums">
              {lightbox.index + 1} / {lightbox.images.length}
            </div>
          )}
        </div>
      )}
      <ReportMessageDialog message={reportTarget} onClose={() => setReportTarget(null)} returnFocusRef={reportTriggerRef} />
    </div>
  );
};

export default ConversationView;
