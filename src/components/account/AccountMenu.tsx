import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Heart, LogOut, Search, Settings, Wallet, type LucideIcon } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAccountMenu } from "@/hooks/useAccountMenu";
import type { AccountMenuBadge, AccountMenuKey } from "@/lib/accountMenu";

const NAVY = "#070E42";
const GOLD = "#D9BB87";

/** Dessin de chaque entrée du menu (décoratif : le libellé porte le sens). */
export const ACCOUNT_MENU_ICONS: Record<AccountMenuKey | "logout", LucideIcon> = {
  recherches: Search, favoris: Heart, gains: Wallet, parametres: Settings, logout: LogOut,
};

export const AccountMenuIcon = ({ name }: { name: AccountMenuKey | "logout" }) => {
  const Icon = ACCOUNT_MENU_ICONS[name];
  return <Icon aria-hidden="true" data-testid="account-menu-icon" size={20} color={NAVY} className="!h-5 !w-5 shrink-0" />;
};

/** Avatar rond : photo du profil, sinon l'initiale. */
export const AccountAvatar = ({ url, name, size, ring = false }: { url?: string | null; name: string; size: number; ring?: boolean }) => (
  <span
    aria-hidden="true"
    className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-background text-foreground ring-1 ${ring ? "ring-accent" : "ring-border"}`}
    style={{ width: size, height: size, fontSize: Math.round(size * 0.42), fontWeight: 600 }}
  >
    {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : (name.trim().charAt(0).toUpperCase() || "·")}
  </span>
);

/** Pastille dorée : « À terminer » ou un chiffre, avec son libellé pour les lecteurs d'écran. */
export const AccountBadge = ({ badge }: { badge: AccountMenuBadge }) => {
  const { t } = useTranslation();
  if (badge === null) return null;
  return (
    <span
      data-testid="account-badge"
      className="ml-auto inline-flex shrink-0 items-center justify-center rounded-full px-2"
      style={{ backgroundColor: GOLD, color: NAVY, fontSize: 12, fontWeight: 600, minWidth: 22, height: 22 }}
    >
      {badge === "todo" ? t("accountMenu.todo") : (
        <>
          <span aria-hidden="true">{badge}</span>
          <span className="sr-only">{t("accountMenu.pending", { count: badge })}</span>
        </>
      )}
    </span>
  );
};

const itemClass = "min-h-12 cursor-pointer gap-3 rounded-md px-3 text-sm font-medium";

/** Bouton avatar de la barre du haut et son menu déroulant (ordinateur). */
const AccountMenu = ({ defaultOpen }: { defaultOpen?: boolean }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, profile, entries, signOut } = useAccountMenu();
  if (!user) return null;
  const name = profile?.full_name || user.email?.split("@")[0] || "";

  return (
    <DropdownMenu defaultOpen={defaultOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t("accountMenu.open")}
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full hover:!transform-none hover:!filter-none active:!filter-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
          style={{ outlineColor: GOLD }}
        >
          <AccountAvatar url={profile?.avatar_url} name={name} size={44} ring />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-72 bg-white p-2" style={{ color: NAVY }}>
        <DropdownMenuItem asChild className={`${itemClass} py-2`}>
          <Link to={`/profil/${user.id}`}>
            <AccountAvatar url={profile?.avatar_url} name={name} size={40} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{name}</span>
              <span className="block text-xs font-normal underline underline-offset-2">{t("accountMenu.viewProfile")}</span>
            </span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {entries.map((e) => (
          <DropdownMenuItem key={e.key} asChild className={itemClass}>
            <Link to={e.href}>
              <AccountMenuIcon name={e.key} />
              <span className="min-w-0 truncate">{t(`accountMenu.${e.key}`)}</span>
              <AccountBadge badge={e.badge} />
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem className={itemClass} onSelect={async () => { await signOut(); navigate("/"); }}>
          <AccountMenuIcon name="logout" />
          {t("accountMenu.logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default AccountMenu;
