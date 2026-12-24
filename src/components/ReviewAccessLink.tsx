import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/useAuth";
import AuthModal from "@/components/AuthModal";
import { rememberAuthDestination } from "@/lib/authRedirect";

/** Le détail reste réservé aux connectés, même quand les totaux sont publics. */
const ReviewAccessLink = ({ to, children, className, style }: {
  to: string;
  children?: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [authOpen, setAuthOpen] = useState(false);
  if (user) return <Link to={to} className={className} style={style}>{children ?? t("profileCard.seeReviews")}</Link>;
  return (
    <>
      <button type="button" className={className} style={style} onClick={(event) => {
        event.stopPropagation();
        rememberAuthDestination(to);
        setAuthOpen(true);
      }}>
        {t("profileCard.signInToReadReviews")}
      </button>
      {authOpen && <AuthModal isOpen onClose={() => setAuthOpen(false)} />}
    </>
  );
};

export default ReviewAccessLink;