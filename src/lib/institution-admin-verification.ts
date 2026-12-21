type InvitationAccount = {
  email?: string | undefined;
  email_confirmed_at?: string | undefined;
  identities?: { provider: string; identity_data?: Record<string, unknown> | undefined }[] | undefined;
};

/** An existing profile email alone is not proof of control of that mailbox. */
export function hasVerifiedInvitationEmail(user: InvitationAccount | null | undefined, email: string) {
  if (!user?.email_confirmed_at || user.email?.trim().toLowerCase() !== email.trim().toLowerCase()) {
    return false;
  }
  const microsoft = user.identities?.filter((identity) => identity.provider === "azure") ?? [];
  return microsoft.every((identity) => {
    const claims = identity.identity_data;
    return claims?.["email_verified"] === true || claims?.["xms_edov"] === true;
  });
}