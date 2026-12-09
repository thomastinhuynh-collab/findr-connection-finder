import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Footer from "@/components/Footer";

interface Props {
  title: string;
  children: ReactNode;
  /** Sur téléphone, remplace le retour « Mon espace » (rubrique des Paramètres ouverte en pleine page). */
  mobileBack?: { to: string; label: string };
  /** Largeur maximale du contenu, centré : 768 px ou 960 px. */
  width?: AccountPageWidth;
}

export type AccountPageWidth = "narrow" | "wide";
export const ACCOUNT_PAGE_WIDTH: Record<AccountPageWidth, string> = { narrow: "max-w-[768px]", wide: "max-w-[960px]" };

const backClass = "min-h-11 items-center text-sm font-medium underline-offset-4 hover:underline rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

/** Cadre des pages du compte : lien de retour « Mon espace », titre, contenu. */
const AccountPageShell = ({ title, children, mobileBack, width = "wide" }: Props) => {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen" style={{ backgroundColor: "#F5F1E8" }}>
      <main className="pt-24 pb-16">
        <div className={`px-6 md:px-12 lg:px-16 mx-auto box-content ${ACCOUNT_PAGE_WIDTH[width]}`} data-testid="account-page-content">
          <Link to="/mon-espace" className={`${mobileBack ? "hidden md:inline-flex" : "inline-flex"} ${backClass}`} style={{ color: "#070E42", outlineColor: "#070E42" }}>
            ← {t("accountPages.back")}
          </Link>
          {mobileBack && (
            <Link to={mobileBack.to} className={`inline-flex md:hidden ${backClass}`} style={{ color: "#070E42", outlineColor: "#070E42" }}>
              ← {mobileBack.label}
            </Link>
          )}
          <h1 className="font-display text-2xl md:text-3xl font-bold mt-2 mb-8" style={{ color: "#070E42" }}>{title}</h1>
          {children}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default AccountPageShell;
