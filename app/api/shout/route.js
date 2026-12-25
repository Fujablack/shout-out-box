import { claimMic, getShout, SECONDS } from "@/lib/store";

export const dynamic = "force-dynamic";

const view = (s) =>
  s ? { text: s.text, country: s.country, remaining: Math.max(0, s.expiresAt - Date.now()) } : null;

export async function GET() {
  try {
    return Response.json({ shout: view(await getShout()) });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "The mic is offline." }, { status: 500 });
  }
}

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text || text.length > 50) {
    return Response.json({ error: "Write 1 to 50 characters." }, { status: 400 });
  }

  // Vercel adds this header from the visitor's IP address.
  let country = request.headers.get("x-vercel-ip-country");
  // Test override, ignored on the live site.
  if (process.env.NODE_ENV === "development" && !process.env.VERCEL) {
    country = body.testCountry;
  }
  if (!/^[A-Z]{2}$/.test(country || "")) country = "XX";

  try {
    const shout = { text, country, expiresAt: Date.now() + SECONDS * 1000 };
    if (await claimMic(shout)) return Response.json({ shout: view(shout) });
    return Response.json(
      { error: "Someone got there first. Try again when the timer ends.", shout: view(await getShout()) },
      { status: 409 }
    );
  } catch (e) {
    console.error(e);
    return Response.json({ error: "The mic is offline." }, { status: 500 });
  }
}
