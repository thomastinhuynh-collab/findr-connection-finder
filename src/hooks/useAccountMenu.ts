import { useAuth } from "@/hooks/useAuth";
import { useMyProfile } from "@/hooks/useMyProfile";
import { useTodoItems, ACCOUNT_TODO_KINDS } from "@/components/TodoNowBlock";
import { accountMenuEntries } from "@/lib/accountMenu";

/** Données du menu du compte : profil et pastilles, aux mêmes conditions que Mon espace. */
export function useAccountMenu() {
  const { user, signOut } = useAuth();
  const { profile } = useMyProfile(user?.id);
  const { items } = useTodoItems(user?.id, profile);
  const accountItems = (items || []).filter((it) => ACCOUNT_TODO_KINDS.includes(it.kind));
  return { user, profile, entries: accountMenuEntries(accountItems), signOut };
}
