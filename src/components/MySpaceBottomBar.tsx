import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useUnreadExchanges } from "@/hooks/useUnreadExchanges";
import { isAccountAreaPath } from "@/lib/accountMenu";

/** Barre principale du téléphone, présente sur tout le site (640 px et moins). */
export type BottomBarItem = "accueil" | "poster" | "messagerie" | "compte";
export const BOTTOM_BAR_ITEMS: BottomBarItem[] = ["accueil", "poster", "messagerie", "compte"];
const HREF: Record<BottomBarItem, string> = { accueil: "/", poster: "/poster", messagerie: "/messagerie", compte: "/mon-compte" };
export const bottomBarHref = (k: BottomBarItem) => HREF[k];

/** Onglet actif selon l'adresse ; null quand aucun ne correspond. */
export function bottomBarActive(pathname: string): BottomBarItem | null {
  if (pathname === "/") return "accueil";
  if (pathname === "/poster") return "poster";
  if (pathname.startsWith("/messagerie")) return "messagerie";
  if (isAccountAreaPath(pathname)) return "compte";
  return null;
}

/** La conversation plein écran garde tout l'espace pour la saisie. */
export const bottomBarHidden = (pathname: string) => /^\/messagerie\/[^/]+/.test(pathname);

const NAVY = "#070E42";
const GOLD = "#D9BB87";

const Icon = ({ k }: { k: BottomBarItem }) => {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" {...p}>
      {k === "accueil" && (<><path d="M4 10.5 12 4l8 6.5" /><path d="M6 9v10.5h12V9" /><path d="M10 19.5v-5h4v5" /></>)}
      {k === "poster" && (<><circle cx="12" cy="12" r="8.5" /><path d="M12 8v8M8 12h8" /></>)}
      {k === "messagerie" && (<><rect x="3.5" y="5.5" width="17" height="13" rx="2" /><path d="m4 7 8 6 8-6" /></>)}
      {k === "compte" && (<><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c1.2-3.5 4-5 7-5s5.8 1.5 7 5" /></>)}
    </svg>
  );
};

const MySpaceBottomBar = () => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const unread = useUnreadExchanges();
  if (bottomBarHidden(pathname)) return null;
  const active = bottomBarActive(pathname);
  return (
    <div className="min-[641px]:hidden">
      <div aria-hidden="true" style={{ height: "calc(72px + env(safe-area-inset-bottom))" }} />
      <nav
        aria-label={t("bottomBar.nav")}
        className="fixed inset-x-0 bottom-0 z-40 bg-white"
        style={{ borderTop: "1px solid #E5E1D8", paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <ul className="grid h-[72px] grid-cols-4">
          {BOTTOM_BAR_ITEMS.map((key) => {
            const selected = active === key;
            const n = key === "messagerie" ? unread : 0;
            return (
              <li key={key} className="min-w-0">
                <Link
                  to={bottomBarHref(key)}
                  aria-current={selected ? "page" : undefined}
                  aria-label={key === "poster" ? t("bottomBar.postFull") : undefined}
                  className="relative flex h-full w-full flex-col items-center justify-center gap-1 px-1 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2"
                  style={{ color: NAVY, outlineColor: NAVY, borderTop: `2px solid ${selected ? GOLD : "transparent"}` }}
                >
                  <span className="relative">
                    <Icon k={key} />
                    {n > 0 && (
                      <span className="absolute -right-3 -top-2 inline-flex min-w-[20px] items-center justify-center rounded-full px-1"
                        style={{ backgroundColor: GOLD, color: NAVY, fontSize: 12, fontWeight: 600, height: 20 }}>
                        {n > 99 ? "99+" : n}
                      </span>
                    )}
                  </span>
                  <span className="w-full truncate text-center" style={{ fontSize: 12, fontWeight: selected ? 600 : 500 }}>
                    {t(`bottomBar.${key}`)}
                  </span>
                  {n > 0 && <span className="sr-only">{t("mySpace.sections.actionCount", { count: n })}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
};

export default MySpaceBottomBar;
