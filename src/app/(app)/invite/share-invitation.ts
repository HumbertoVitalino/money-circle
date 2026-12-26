// Sharing the link of an invitation (intent 261220; FR3.2, FR3.5). The share sheet of the phone
// comes first and has to be opened inside the tap; without it the text with the link is copied; and
// when not even that works, the screen shows the link to be copied by hand. Closing the share sheet
// is a choice, never a failure. The link is never logged (NFR2).

export type ShareOutcome =
  /** The share sheet opened, and the person sent it or closed it. */
  "shared" | "dismissed" | "copied" | "manual";

export interface SharedInvitation {
  shareUrl: string;
  shareText: string;
}

export async function shareInvitation(
  invitation: SharedInvitation,
  browser: Pick<Navigator, "clipboard"> & { share?: Navigator["share"] } = navigator,
): Promise<ShareOutcome> {
  const { shareText: text, shareUrl: url } = invitation;
  if (typeof browser.share === "function") {
    try {
      await browser.share({ text, url });
      return "shared";
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return "dismissed";
      // Refused by the browser (no permission, nothing to share with): copy it instead.
    }
  }
  try {
    await browser.clipboard.writeText(`${text} ${url}`);
    return "copied";
  } catch {
    // No clipboard (an insecure page, or the permission refused): the link shows on the screen.
    return "manual";
  }
}
