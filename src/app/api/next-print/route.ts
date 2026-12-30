import { emailReady, sendEmail } from "@/lib/order-email";
import { createLimiter } from "@/lib/rate-limit";

const tooMany = createLimiter({ tries: 5, everyone: 60, minutes: 60 });

/** Someone wants to hear about the next print. Their address goes to the shop's inbox and nowhere else. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  if (email.length > 254 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) {
    return Response.json({ error: "Check the email address and try again." }, { status: 400 });
  }
  const shop = process.env.ORDER_ALERT_TO?.trim();
  if (!shop || !emailReady()) return Response.json({ error: "Sign-ups are closed just now." }, { status: 503 });
  if (tooMany(request)) return Response.json({ error: "Too many tries. Come back in an hour." }, { status: 429 });
  try {
    await sendEmail(
      {
        to: shop,
        subject: "Next print: someone wants to know",
        text: `${email} asked for one email when the next print is out.\n\nThat is all they agreed to, so don’t send anything else.`,
      },
      `next-${email.toLowerCase()}`,
    );
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Next-print sign-up failed", (error as Error).message);
    return Response.json({ error: "That didn’t go through. Try again in a minute." }, { status: 502 });
  }
}
