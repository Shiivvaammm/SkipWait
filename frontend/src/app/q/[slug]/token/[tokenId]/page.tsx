"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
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
        <div className="bg-white p-6 rounded-2xl border shadow-sm max-w-sm w-full text-center">
          <p className="text-red-600 font-medium">{error}</p>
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

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 max-w-md w-full text-center space-y-6">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Live Updates On
          </span>
          <span>Now Serving: {data.now_serving ?? "—"}</span>
        </div>

        <div
          className={`p-6 rounded-2xl ${
            isCalled
              ? "bg-emerald-50 border-2 border-emerald-400"
              : "bg-indigo-50 border border-indigo-100"
          }`}
        >
          <p className="text-xs uppercase tracking-wider font-semibold text-slate-500">
            Your Token
          </p>
          <p className="text-5xl font-extrabold text-slate-900 mt-1">
            {data.display_code}
          </p>
          <p className="mt-3 text-sm font-semibold uppercase tracking-wide text-indigo-700">
            {isCalled
              ? "🎉 It's your turn! Please proceed to the desk."
              : data.status === "waiting"
              ? `${data.people_ahead} ${data.people_ahead === 1 ? "person" : "people"} ahead · ~${data.estimated_wait_mins} mins`
              : `Status: ${data.status}`}
          </p>
        </div>

        <p className="text-xs text-slate-400">
          Keep this tab open—it updates automatically without refreshing.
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