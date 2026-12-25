import { claimMic, getShout, getCooldown, startCooldown, countOnline, removeOnline, COOLDOWN, SECONDS } from "@/lib/store";

export const dynamic = "force-dynamic";

const view = (s) =>
  s ? { text: s.text, country: s.country, remaining: Math.max(0, s.expiresAt - Date.now()) } : null;

export async function GET(request) {
  try {
    const id = new URL(request.url).searchParams.get("id")?.slice(0, 20) || "anon";
    return Response.json({ shout: view(await getShout()), online: await countOnline(id) });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "The mic is offline." }, { status: 500 });
  }
}

export async function POST(request) {
  const leaving = new URL(request.url).searchParams.get("leave");
  if (leaving) {
    await removeOnline(leaving.slice(0, 20));
    return new Response(null, { status: 204 });
  }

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
    // Vercel sets this header to the visitor's IP address.
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
    const cooldown = await getCooldown(ip);
    if (cooldown > 0) {
      return Response.json({ cooldown, shout: view(await getShout()) }, { status: 429 });
    }
    if (await claimMic(shout)) {
      await startCooldown(ip);
      return Response.json({ shout: view(shout), cooldown: COOLDOWN * 1000 });
    }
    return Response.json(
      { error: "Someone got there first. Try again when the timer ends.", shout: view(await getShout()) },
      { status: 409 }
    );
  } catch (e) {
    console.error(e);
    return Response.json({ error: "The mic is offline." }, { status: 500 });
  }
}
