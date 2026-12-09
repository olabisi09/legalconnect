/**
 * The firm requires two-factor and this person hasn't set it up. Login and invitation acceptance
 * then return a setup token (15 minutes, setup calls only) instead of a sign-in; it goes in the
 * session cookie in its place, and the person is sent to /mfa?required=1.
 */
export async function startMfaEnrollmentSession(enrollmentToken: string) {
  await fetch("/api/auth/session", { method: "DELETE", credentials: "include" });
  const setup = await fetch("/api/auth/session", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accessToken: enrollmentToken }),
  });
  if (!setup.ok) {
    throw new Error("Unable to start two-factor setup");
  }
}
