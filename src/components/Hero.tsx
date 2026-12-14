import { useState, useEffect, useRef } from "react";
import CategoryGlyph from "@/components/CategoryGlyph";
import { Link, useNavigate } from "react-router-dom";
import AuthModal from "@/components/AuthModal";
import RoleRecapDialog, { type HeroRole } from "@/components/RoleRecapDialog";
import { useAuth } from "@/hooks/useAuth";
import HeaderActions from "@/components/HeaderActions";
import AccountMenu from "@/components/account/AccountMenu";
import Logo from "@/components/Logo";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useTranslation } from "react-i18next";
import { CATEGORIES } from "@/lib/categories";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const GOLD = "rgb(217, 187, 135)";
const DARK = "#070E42";

const navLinks = [
  { key: "howItWorks", to: "/comment-ca-marche" },
  { key: "becomeBuyr", to: "/je-deviens-buyr" },
  { key: "becomeFindr", to: "/je-deviens-findr" },
  { key: "blog", to: "/blog" },
];

const categories = CATEGORIES;

const Hero = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { user } = useAuth();
  const { subcategoriesBrowseEnabled } = useFeatureFlags();
  const [authOpen, setAuthOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<HeroRole | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isStuck, setIsStuck] = useState(false);
  const [searchCount, setSearchCount] = useState<number | null>(null);
  const [heroQuery, setHeroQuery] = useState("");

  useEffect(() => {
    const onScroll = () => setIsStuck(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const headerRef = useRef<HTMLDivElement>(null);
  const [headerHeight, setHeaderHeight] = useState(168);

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const measure = () => setHeaderHeight(el.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const { supabase } = await import("@/integrations/supabase/client");
        const { count, error } = await supabase
          .from("searches")
          .select("id", { count: "exact", head: true })
          .eq("status", "active");
        if (error) throw error;
        setSearchCount(typeof count === "number" ? count : null);
      } catch (err) {
        console.error("Failed to load active search count", err);
        setSearchCount(null);
      }
    })();
  }, []);

  const inter = { fontFamily: "'Inter', system-ui, sans-serif" };
  const playfair = { fontFamily: "'Playfair Display', Georgia, serif" };
  const borderLine = "0.5px solid rgba(217, 187, 135, 0.12)";


  return (
    <section
      style={{
        width: "100%",
        background: "linear-gradient(180deg, #070E42 0%, #0F1F3D 100%)",
      }}
    >
      <div
        ref={headerRef}
        style={{
          position: isStuck ? "fixed" : "relative",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 50,
          background: isStuck
            ? "linear-gradient(180deg, #070E42 0%, #0F1F3D 100%)"
            : "transparent",
          borderBottom: isStuck
            ? "0.5px solid rgba(217, 187, 135, 0.12)"
            : "0.5px solid transparent",
          boxShadow: isStuck ? "0 2px 20px rgba(0,0,0,0.25)" : "none",
          transition: "box-shadow 0.25s ease, background 0.25s ease",
        }}
      >
      <div
        style={{
          maxWidth: 1280,
          margin: "0 auto",
          position: "relative",
        }}
      >
        {/* ============ ZONE 1: NAV ============ */}
        <nav
          className="flex items-center gap-2 px-4 py-2.5 md:gap-10 md:px-8 md:py-5"
          style={{
            borderBottom: borderLine,
            justifyContent: "space-between",
          }}
        >
          {/* Logo */}
          <Link to="/" style={{ flexShrink: 0, textDecoration: "none" }}>
            <Logo size={34} />
          </Link>

          {/* Center links */}
          <div
            className="hidden md:flex"
            style={{ flex: 1, justifyContent: "center", gap: 32 }}
          >
            {navLinks.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                style={{
                  ...inter,
                  fontSize: 13,
                  fontWeight: 400,
                  color: "rgba(217, 187, 135, 0.75)",
                  textDecoration: "none",
                  transition: "opacity 0.2s",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = GOLD)}
                onMouseLeave={(e) =>
                  (e.currentTarget.style.color = "rgba(217, 187, 135, 0.75)")
                }
              >
                {t(`nav.${l.key}`)}
              </Link>
            ))}
          </div>

          {/* Right buttons */}
          <div
            className="hidden md:flex items-center"
            style={{ flexShrink: 0, gap: 12 }}
          >
            {user && <HeaderActions variant="gold" favorites />}
            <button
              onClick={() => navigate("/poster")}
              style={{
                ...inter,
                fontSize: 13,
                fontWeight: 400,
                color: GOLD,
                background: "transparent",
                border: "0.5px solid rgba(217, 187, 135, 0.4)",
                padding: "9px 20px",
                borderRadius: 24,
                cursor: "pointer",
              }}
            >
              {t("nav.postSearch")}
            </button>
            {user ? (
              <AccountMenu />
            ) : (
              <button
                onClick={() => setAuthOpen(true)}
                style={{
                  ...inter,
                  fontSize: 13,
                  fontWeight: 500,
                  color: DARK,
                  background: GOLD,
                  border: "none",
                  padding: "9px 22px",
                  borderRadius: 24,
                  cursor: "pointer",
                }}
              >
                {t("nav.mySpace")}
              </button>
            )}
            <LanguageSwitcher variant="gold" />
          </div>

          {/* Mobile actions + burger */}
          {user && (
            <div className="min-w-0 md:hidden" style={{ marginLeft: "auto", marginRight: 4 }}>
              <HeaderActions variant="gold" />
            </div>
          )}
          {user && (
            <div className="hidden min-[641px]:flex md:hidden">
              <AccountMenu />
            </div>
          )}
          <div className="min-w-0 md:hidden" style={{ marginRight: 6 }}>
            <LanguageSwitcher variant="gold" compactOnMobile />
          </div>
          <button
            className="shrink-0 md:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={t("nav.menu")}
            style={{
              background: "transparent",
              border: "none",
              color: GOLD,
              fontSize: 22,
              cursor: "pointer",
              padding: 4,
            }}
          >
            {mobileOpen ? "×" : "≡"}
          </button>
        </nav>

        {/* Mobile menu */}
        {mobileOpen && (
          <div
            className="md:hidden"
            style={{
              padding: "16px 32px",
              borderBottom: borderLine,
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            {navLinks.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                onClick={() => setMobileOpen(false)}
                style={{
                  ...inter,
                  fontSize: 14,
                  color: "rgba(217, 187, 135, 0.85)",
                  textDecoration: "none",
                }}
              >
                {t(`nav.${l.key}`)}
              </Link>
            ))}
            <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
              <button
                onClick={() => {
                  setMobileOpen(false);
                  navigate("/poster");
                }}
                style={{
                  ...inter,
                  fontSize: 13,
                  color: GOLD,
                  background: "transparent",
                  border: "0.5px solid rgba(217, 187, 135, 0.4)",
                  padding: "9px 18px",
                  borderRadius: 24,
                  flex: 1,
                }}
              >
                {t("nav.postSearchShort")}
              </button>
              <button
                onClick={() => {
                  setMobileOpen(false);
                  user ? navigate("/mon-espace") : setAuthOpen(true);
                }}
                style={{
                  ...inter,
                  fontSize: 13,
                  fontWeight: 500,
                  color: DARK,
                  background: GOLD,
                  border: "none",
                  padding: "9px 20px",
                  borderRadius: 24,
                  flex: 1,
                }}
              >
                {t("nav.mySpace")}
              </button>
            </div>
          </div>
        )}

        {/* ============ ZONE 2: CATEGORIES ============ */}
        <div
          className="hidden md:flex flex-wrap justify-center"
          style={{
            gap: "6px 32px",
            padding: "8px 32px",
            borderBottom: borderLine,
            alignItems: "center",
          }}
        >
          {categories.map((c, categoryIndex) => (
            <span
              key={c.slug}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                opacity: c.status === "coming_soon" ? 0.55 : 1,
              }}
            >
            <button
              onClick={() =>
                navigate(`/recherches?category=${encodeURIComponent(c.slug)}`)
              }
              style={{
                ...inter,
                fontSize: 12,
                color: "rgba(217, 187, 135, 0.65)",
                background: "transparent",
                border: "none",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                padding: 0,
                transition: "color 0.2s",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = GOLD)}
              onMouseLeave={(e) =>
                (e.currentTarget.style.color = "rgba(217, 187, 135, 0.65)")
              }
            >
              <CategoryGlyph slug={c.slug} size={14} />
              {t(`categoryNav.categories.c${categoryIndex + 1}.name`)}
            </button>
            {subcategoriesBrowseEnabled && c.subcategories.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label={`${t("subcategories.label")} — ${t(`categoryNav.categories.c${categoryIndex + 1}.name`)}`}
                  style={{
                    ...inter,
                    fontSize: 10,
                    color: "rgba(217, 187, 135, 0.65)",
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    padding: "2px 4px",
                  }}
                >
                  ▾
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="min-w-[200px]">
                  {c.subcategories.map((sc, subIndex) => (
                    <DropdownMenuItem
                      key={sc.name}
                      onSelect={() =>
                        navigate(
                          `/recherches?category=${encodeURIComponent(c.slug)}&subcategory=${encodeURIComponent(sc.name)}`,
                        )
                      }
                    >
                      {t(`categoryNav.categories.c${categoryIndex + 1}.subcategories.s${subIndex + 1}`)}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            </span>
          ))}
        </div>

        {/* ============ ZONE 2.5: SEARCH BAR (dedicated row) ============ */}
        <div
          className="px-4 py-2 md:px-8 md:py-3.5"
          style={{
            width: "100%",
            background: "rgba(255,255,255,0.02)",
            borderBottom: borderLine,
            display: "flex",
            justifyContent: "center",
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const q = heroQuery.trim();
              navigate(`/recherches${q ? `?q=${encodeURIComponent(q)}` : ""}`);
            }}
            className="gap-2 py-1 pr-1 pl-3.5 md:gap-2.5 md:py-[5px] md:pr-[5px] md:pl-[18px]"
            style={{
              width: "100%",
              maxWidth: 560,
              display: "flex",
              alignItems: "center",
              background: "#F5F1E8",
              border: "1px solid rgba(10,22,40,0.08)",
              borderRadius: 999,
              boxShadow: "0 2px 12px rgba(0,0,0,0.15)",
            }}
          >
            <span style={{ color: "rgba(10,22,40,0.55)", fontSize: 15, lineHeight: 1 }}>⌕</span>
            <input
              type="text"
              value={heroQuery}
              onChange={(e) => setHeroQuery(e.target.value)}
              placeholder={t("hero.searchPlaceholder")}
              className="py-1.5 md:py-2"
              style={{
                ...inter,
                flex: 1,
                background: "transparent",
                border: "none",
                outline: "none",
                color: "#070E42",
                fontSize: 13,
                minWidth: 0,
              }}
            />
            <button
              type="submit"
              className="px-3.5 py-2 text-xs md:px-[22px] md:py-[9px] md:text-[13px]"
              style={{
                ...inter,
                fontWeight: 600,
                color: GOLD,
                background: "#070E42",
                border: "none",
                borderRadius: 999,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              {t("hero.searchButton")}
            </button>
          </form>
        </div>
      </div>
      </div>

      {/* Spacer to compensate for fixed header (only when stuck) */}
      {isStuck && <div style={{ height: headerHeight }} />}

      <div style={{ maxWidth: 1280, margin: "0 auto", position: "relative" }}>

        {/* ============ ZONE 3: HERO CONTENT (compact) ============ */}
        <div
          className="px-4 pt-3.5 pb-4 md:px-8 md:pt-6 md:pb-5"
          style={{
            position: "relative",
            color: GOLD,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
          }}
        >
          {/* Live badge */}
          {searchCount !== null && searchCount >= 5000 && (
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                background: "rgba(217, 187, 135, 0.08)",
                border: "0.5px solid rgba(217, 187, 135, 0.2)",
                borderRadius: 20,
                padding: "6px 14px",
                marginBottom: "1rem",
              }}
            >
              <span
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: "50%",
                  background: GOLD,
                  display: "inline-block",
                  animation: "pulse 1.8s ease-in-out infinite",
                }}
              />
              <span
                style={{
                  ...inter,
                  fontSize: 11,
                  color: GOLD,
                  letterSpacing: "0.5px",
                }}
              >
                {t("hero.liveBadge", { count: searchCount })}
              </span>
            </div>
          )}

          {/* Title */}
          <h1
            className="hero-title mx-auto mb-1.5 text-[24px] leading-[1.14] md:mb-3 md:text-[clamp(30px,4.8vw,46px)] md:leading-[1.1]"
            style={{
              ...playfair,
              fontWeight: 400,
              letterSpacing: "-0.5px",
              color: GOLD,
              maxWidth: 1100,
            }}
          >
            {t("hero.titleLine1")}{" "}
            <span style={{ fontStyle: "italic", fontWeight: 500 }}>
              {t("hero.titleLine2")}
            </span>
          </h1>

          {/* Subtitle */}
          <p
            className="mx-auto mb-3.5 text-[13px] leading-[1.45] md:mb-6 md:text-[15px] md:leading-[1.6]"
            style={{
              ...inter,
              fontWeight: 300,
              color: "rgba(217, 187, 135, 0.75)",
              maxWidth: 560,
            }}
          >
            {t("hero.subtitle")}
          </p>

          {/* Simple CTA buttons */}
          <div
            className="flex flex-wrap justify-center gap-2 md:gap-3"
          >
            <button
              onClick={() => setSelectedRole("buyr")}
              className="min-h-[40px] whitespace-nowrap px-3.5 py-2 text-xs md:min-h-0 md:px-6 md:py-3 md:text-[13px]"
              style={{
                ...inter,
                fontWeight: 500,
                color: DARK,
                background: GOLD,
                border: "none",
                borderRadius: 24,
                cursor: "pointer",
              }}
            >
              {t("hero.ctaBuyr")}
            </button>
            <button
              onClick={() => setSelectedRole("findr")}
              className="min-h-[40px] whitespace-nowrap px-3.5 py-2 text-xs md:min-h-0 md:px-6 md:py-3 md:text-[13px]"
              style={{
                ...inter,
                fontWeight: 500,
                color: GOLD,
                background: "transparent",
                border: `1px solid ${GOLD}`,
                borderRadius: 24,
                cursor: "pointer",
              }}
            >
              {t("hero.ctaFindr")}
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.4; transform: scale(0.85); }
        }
        .hero-cta-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 14px;
        }
        @media (max-width: 768px) {
          .hero-cta-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      <RoleRecapDialog
        role={selectedRole}
        isSignedIn={Boolean(user)}
        onClose={() => setSelectedRole(null)}
        onCreateProfile={() => setAuthOpen(true)}
      />

      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        defaultMode="signup"
      />
    </section>
  );
};

export default Hero;
