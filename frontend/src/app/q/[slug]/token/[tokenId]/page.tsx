"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Logo } from "@/components/Logo";
import { getTokenStatus, TokenStatusView } from "@/lib/api";
import { supabase } from "@/lib/supabase";

function playTurnAlertSound() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  } catch {
    // Ignore if browser blocks audio before user interaction
  }
}

function LiveTokenTrackerContent() {
  const { tokenId } = useParams<{ slug: string; tokenId: string }>();
  const [data, setData] = useState<TokenStatusView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const prevStatusRef = useRef<string | null>(null);

  const refreshStatus = useCallback(async () => {
    try {
      const latest = await getTokenStatus(tokenId);
      if (
        prevStatusRef.current &&
        prevStatusRef.current !== "called" &&
        latest.status === "called"
      ) {
        playTurnAlertSound();
      }
      prevStatusRef.current = latest.status;
      setData(latest);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load token");
    }
  }, [tokenId]);

  useEffect(() => {
    refreshStatus();

    const channel = supabase
      .channel(`token-tracker-${tokenId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tokens" },
        () => {
          refreshStatus();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tokenId, refreshStatus]);

  if (error) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm max-w-sm w-full text-center">
          <p className="text-red-600 font-semibold">{error}</p>
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <p className="text-slate-500">Loading your live token...</p>
      </main>
    );
  }

  const isCalled = data.status === "called" || data.status === "serving";
  const isAlmostTurn = data.status === "waiting" && data.people_ahead <= 2;

  return (
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-b from-slate-50 to-indigo-50/40 p-4 text-slate-900">
      <div className="bg-white p-7 rounded-3xl shadow-sm border border-slate-200 max-w-md w-full text-center space-y-6">
        <div className="flex items-center justify-between">
          <Logo size="sm" />
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Live
          </span>
        </div>

        <div
          className={`p-7 rounded-2xl transition ${
            isCalled
              ? "bg-emerald-50 border-2 border-emerald-400"
              : isAlmostTurn
              ? "bg-amber-50 border-2 border-amber-300"
              : "bg-indigo-50/70 border border-indigo-100"
          }`}
        >
          <p className="text-xs uppercase tracking-wider font-bold text-slate-500">
            Your Token
          </p>
          <p className="text-6xl font-black text-slate-900 mt-1">
            {data.display_code}
          </p>
          <p
            className={`mt-4 text-sm font-bold ${
              isCalled
                ? "text-emerald-700"
                : isAlmostTurn
                ? "text-amber-800"
                : "text-indigo-700"
            }`}
          >
            {isCalled
              ? "🎉 It's your turn! Please proceed to the desk."
              : data.status === "waiting"
              ? `${data.people_ahead} ${data.people_ahead === 1 ? "person" : "people"} ahead · ~${data.estimated_wait_mins} mins`
              : `Status: ${data.status}`}
          </p>
        </div>

        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 flex items-center justify-between text-sm">
          <span className="text-slate-500 font-medium">Currently Serving</span>
          <span className="font-extrabold text-slate-900 text-base">
            {data.now_serving ?? "—"}
          </span>
        </div>

        <p className="text-xs text-slate-400">
          Keep this tab open—your position updates automatically.
        </p>
      </div>
    </main>
  );
}

export default function LiveTokenTrackerPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center bg-slate-50">
          Loading token...
        </main>
      }
    >
      <LiveTokenTrackerContent />
    </Suspense>
  );
}