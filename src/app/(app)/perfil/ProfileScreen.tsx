// Perfil (T13, F7; contract 8): the person's name and email, and the items each Unit registered.
// Intent 261214, U4 (FR6.1, mockups.md "Perfil e tema"): the person in a card, the items in another
// one, with an arrow in the ones that open a screen, "Tema" in three parts, and "Sair" and "Excluir
// minha conta" as outlined buttons under the card. No action here is the main one, so nothing is in
// apricot (FR6.2). The items stay in the order of the registry.
import Link from "next/link";
import type { ProfileItemV1 } from "@/ui-kit/contracts/extension-points.v1";
import { Icon } from "@/ui-kit/Icon/Icon";
import { EXPORT_PROFILE_ITEM_ID } from "@/ui-kit/registrations/u5";
import {
  DELETE_ACCOUNT_PROFILE_ITEM_ID,
  SIGN_OUT_PROFILE_ITEM_ID,
  THEME_PROFILE_ITEM_ID,
} from "@/ui-kit/registrations/u7";
import { cn } from "@/lib/utils";
import { BackLink } from "../PanelLink";
import { ScreenHeader } from "../ScreenHeader";
import {
  DeleteAccountItem,
  type DeleteAccountItemProps,
  FeedbackItem,
  SignOutItem,
  type SignOutItemProps,
  ThemeItem,
} from "./AccountItems";
import { ExportDataForm } from "./ExportDataForm";
import { PROFILE_ROW } from "./profile-row";

export interface ProfileScreenProps {
  /** Null when the profile could not be read and the sign-in carries no name. */
  displayName: string | null;
  email: string;
  /** The registered items, without "Nome e email", which is the card on top. */
  items: readonly ProfileItemV1[];
  signOutAction: SignOutItemProps["signOutAction"];
  deleteAccountAction: DeleteAccountItemProps["deleteAccountAction"];
}

/** The items that leave the account, under the card instead of in the list. */
const LEAVING: readonly string[] = [SIGN_OUT_PROFILE_ITEM_ID, DELETE_ACCOUNT_PROFILE_ITEM_ID];

function ListItem({ item }: { item: ProfileItemV1 }) {
  // U5 (F5): a form that posts to the export, never a link (NFR14.6).
  if (item.id === EXPORT_PROFILE_ITEM_ID) {
    return <ExportDataForm label={item.label} action={item.href} />;
  }
  // U7 (F7.2): a radio group; the choice stays in this device only.
  if (item.id === THEME_PROFILE_ITEM_ID) return <ThemeItem />;
  return (
    <Link
      href={item.href}
      data-testid={`profile-item-${item.id}`}
      className={cn(PROFILE_ROW, item.destructive && "text-destructive")}
    >
      {item.label}
      <Icon name="forward" className="size-4 text-muted-foreground" />
    </Link>
  );
}

export function ProfileScreen({
  displayName,
  email,
  items,
  signOutAction,
  deleteAccountAction,
}: ProfileScreenProps) {
  const listed = items.filter((item) => !LEAVING.includes(item.id));
  const signOut = items.find((item) => item.id === SIGN_OUT_PROFILE_ITEM_ID);
  const deleteAccount = items.some((item) => item.id === DELETE_ACCOUNT_PROFILE_ITEM_ID);

  return (
    <>
      <BackLink href="/inicio" label="Voltar" testId="back-link" />
      <ScreenHeader title="Perfil" underBackLink />
      <main className="flex flex-col gap-4 pt-6">
        <dl className="rounded-card bg-card px-4 py-3" data-testid="profile-details">
          <dt className="sr-only">Nome</dt>
          <dd className="text-base font-bold break-words" data-testid="profile-name">
            {displayName}
          </dd>
          <dt className="sr-only">Email</dt>
          <dd
            className="type-caption break-words text-muted-foreground"
            data-testid="profile-email"
          >
            {email}
          </dd>
        </dl>

        <ul className="rounded-card bg-card px-4" data-testid="profile-items">
          {listed.map((item) => (
            <li key={item.id} className="border-b border-border">
              <ListItem item={item} />
            </li>
          ))}
          {/* Intent 261213 (FR6): "Enviar sugestão ou relatar problema", just before "Sair". */}
          <li>
            <FeedbackItem />
          </li>
        </ul>

        {signOut ? <SignOutItem signOutAction={signOutAction} label={signOut.label} /> : null}
        {deleteAccount ? <DeleteAccountItem deleteAccountAction={deleteAccountAction} /> : null}
      </main>
    </>
  );
}
