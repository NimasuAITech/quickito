/** Sends through Resend's HTTP API. A failed email never fails the signup. */
async function send(to: string, subject: string, text: string) {
  const key = process.env["RESEND_API_KEY"];
  if (!key) return;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env["RESEND_FROM_EMAIL"] || "Quickito <onboarding@resend.dev>", to, subject, text }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error("Resend rejected email", res.status, await res.text());
  } catch (err) {
    console.error("Resend request failed", err);
  }
}

export async function sendSignupEmails(s: { email: string; companyName: string; loginUrl: string; minutes: number }) {
  await send(s.email, "Your Quickito trial", `Thanks for signing up ${s.companyName}. Your workspace opens once approved, or automatically after ${s.minutes} minutes.\n\nSign in: ${s.loginUrl}`);
  const admin = process.env["PLATFORM_ALERT_EMAIL"];
  if (admin) await send(admin, `New trial: ${s.companyName}`, `${s.companyName} (${s.email}) signed up. Approve it in the platform admin, or it is auto-approved in ${s.minutes} minutes.`);
}
