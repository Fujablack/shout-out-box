"use client";

import { useCallback, useEffect, useState } from "react";

const isDev = process.env.NODE_ENV === "development";
const TEST_COUNTRIES = ["NG", "US", "GB", "GH", "KE", "ZA", "IN", "BR", "JP", "DE", "FR", "CA"];

function countryName(code) {
  if (code === "XX") return "Unknown country";
  return new Intl.DisplayNames(["en"], { type: "region" }).of(code);
}

export default function Home() {
  const [shout, setShout] = useState(null); // { text, country, endsAt }
  const [now, setNow] = useState(0);
  const [online, setOnline] = useState(0);
  const [cooldownEnd, setCooldownEnd] = useState(0);
  const [text, setText] = useState("");
  const [testCountry, setTestCountry] = useState("NG");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const apply = useCallback((s) => {
    setNow(Date.now());
    setShout(s ? { text: s.text, country: s.country, endsAt: Date.now() + s.remaining } : null);
  }, []);

  // Check for new shouts every 3 seconds.
  useEffect(() => {
    let stopped = false;
    let timer;
    // The same tab keeps the same ID when reloaded.
    let id;
    try {
      id = sessionStorage.getItem("shout-id");
    } catch {}
    if (!id) {
      id = Math.random().toString(36).slice(2);
      try {
        sessionStorage.setItem("shout-id", id);
      } catch {}
    }
    const leave = () => navigator.sendBeacon(`/api/shout?leave=${id}`);
    window.addEventListener("pagehide", leave);
    async function poll() {
      {
        try {
          const res = await fetch(`/api/shout?id=${id}`, { cache: "no-store" });
          const data = await res.json();
          if (!stopped) {
            if (res.ok) {
              apply(data.shout);
              setOnline(data.online);
            } else setMessage(data.error);
          }
        } catch {
          if (!stopped) setMessage("Connection lost. Retrying.");
        }
      }
      if (!stopped) timer = setTimeout(poll, 3000);
    }
    poll();
    const tick = setInterval(() => setNow(Date.now()), 100);
    return () => {
      stopped = true;
      window.removeEventListener("pagehide", leave);
      clearTimeout(timer);
      clearInterval(tick);
    };
  }, [apply]);

  const left = shout ? Math.max(0, shout.endsAt - now) : 0;
  const busy = left > 0;
  const wait = Math.max(0, cooldownEnd - now);
  const cooling = wait > 0;

  async function send(e) {
    e.preventDefault();
    if (busy || cooling || sending || !text.trim()) return;
    setSending(true);
    setMessage("");
    try {
      const res = await fetch("/api/shout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, testCountry }),
      });
      const data = await res.json();
      if (data.shout) apply(data.shout);
      if (data.cooldown) {
        setNow(Date.now());
        setCooldownEnd(Date.now() + data.cooldown);
      }
      if (res.ok) setText("");
      else setMessage(data.error || "");
    } catch {
      setMessage("Not sent. Check your connection and try again.");
    }
    setSending(false);
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-center gap-6 px-4 py-8">
      <h1 className="text-4xl font-extrabold sm:text-6xl">Shout Out Box</h1>
      <p className="font-bold text-shout">{online} online</p>

      <section
        aria-live="polite"
        className="relative flex min-h-64 flex-col justify-between gap-6 overflow-hidden rounded-3xl rounded-bl-none bg-shout p-6 pb-10 text-ink sm:p-8 sm:pb-12"
      >
        {busy ? (
          <>
            <p className="text-3xl font-extrabold break-words sm:text-4xl">{shout.text}</p>
            <div className="flex items-center gap-3 font-bold">
              {shout.country !== "XX" && (
                <img
                  src={`https://flagcdn.com/${shout.country.toLowerCase()}.svg`}
                  alt=""
                  className="h-6 w-9 rounded-sm object-cover"
                />
              )}
              <span className="flex-1">{countryName(shout.country)}</span>
              <span className="text-3xl tabular-nums" aria-hidden="true">{Math.ceil(left / 1000)}s</span>
            </div>
            <div
              className="absolute bottom-0 left-0 h-3 bg-ink"
              style={{ width: `${Math.min(100, left / 200)}%` }}
            />
          </>
        ) : (
          <p className="m-auto text-center text-3xl font-extrabold">The mic is free. Shout something.</p>
        )}
      </section>

      <form onSubmit={send} className="flex flex-col gap-3">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={50}
          placeholder="Your shout out"
          aria-label="Your shout out"
          className="w-full rounded-xl bg-white p-4 text-lg text-ink outline-none focus:ring-4 focus:ring-shout"
        />
        <button
          disabled={busy || cooling || sending || !text.trim()}
          className="w-full rounded-xl bg-shout p-4 text-xl font-extrabold text-ink focus-visible:ring-4 focus-visible:ring-white disabled:opacity-50"
        >
          {cooling ? `You can shout again in ${Math.ceil(wait / 1000)}s` : busy ? `Mic free in ${Math.ceil(left / 1000)}s` : sending ? "Shouting…" : "Shout"}
        </button>
        <p role="status" className="min-h-6">{message}</p>
      </form>

      {isDev && (
        <label className="flex items-center gap-2 text-sm">
          Test country (local only)
          <select
            value={testCountry}
            onChange={(e) => setTestCountry(e.target.value)}
            className="rounded bg-white p-1 text-ink"
          >
            {TEST_COUNTRIES.map((c) => (
              <option key={c} value={c}>{countryName(c)}</option>
            ))}
          </select>
        </label>
      )}
    </main>
  );
}
