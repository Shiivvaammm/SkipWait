"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { getPublicOrgInfo } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { Logo } from "@/components/Logo";

interface DisplayToken {
  id: string;
  display_code: string;
  customer_name: string;
  status: string;
  token_number: number;
}

function WaitingRoomDisplayContent() {
  const { slug } = useParams<{ slug: string }>();
  const [orgName, setOrgName] = useState("");
  const [queueId, setQueueId] = useState<string | null>(null);
  const [tokens, setTokens] = useState<DisplayToken[]>([]);

  const loadTokens = useCallback(async (qId: string) => {
    const { data } = await supabase
      .from("tokens")
      .select("id, display_code, customer_name, status, token_number")
      .eq("queue_id", qId)
      .in("status", ["called", "serving", "waiting"])
      .order("token_number", { ascending: true });
    if (data) setTokens(data);
  }, []);

  useEffect(() => {
    getPublicOrgInfo(slug).then((res) => {
      setOrgName(res.organization.name);
      const q = res.queues[0];
      if (q) {
        setQueueId(q.id);
        loadTokens(q.id);
      }
    });
  }, [slug, loadTokens]);

  useEffect(() => {
    if (!queueId) return;
    const channel = supabase
      .channel(`tv-display-${queueId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tokens" },
        () => loadTokens(queueId)
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queueId, loadTokens]);

  const serving = tokens.find((t) => t.status === "called" || t.status === "serving");
  const upNext = tokens.filter((t) => t.status === "waiting").slice(0, 4);

  return (
    <main className="min-h-screen bg-slate-950 text-white p-8 flex flex-col justify-between">
      <header className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-4">
          <Logo dark size="md" />
          <span className="text-slate-600">|</span>
          <h1 className="text-2xl font-bold tracking-tight text-slate-200">
            {orgName || "Waiting Room"}
          </h1>
        </div>
        <span className="text-xs uppercase tracking-widest text-emerald-400 font-semibold">
          ● Live Queue
        </span>
      </header>

      <section className="grid md:grid-cols-2 gap-8 my-auto py-8 items-center">
        <div className="bg-indigo-600/20 border-2 border-indigo-500 rounded-3xl p-10 text-center">
          <p className="text-sm uppercase tracking-widest text-indigo-300 font-semibold">
            Now Serving
          </p>
          <p className="text-7xl md:text-8xl font-black mt-4 text-white">
            {serving ? serving.display_code : "—"}
          </p>
          {serving && (
            <p className="text-2xl text-indigo-200 mt-4">{serving.customer_name}</p>
          )}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 space-y-4">
          <p className="text-sm uppercase tracking-widest text-slate-400 font-semibold">
            Up Next
          </p>
          {upNext.length === 0 ? (
            <p className="text-slate-500 text-lg">No tokens waiting</p>
          ) : (
            <ul className="space-y-3">
              {upNext.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between bg-slate-800/70 px-5 py-4 rounded-2xl"
                >
                  <span className="text-3xl font-extrabold text-white">{t.display_code}</span>
                  <span className="text-lg text-slate-300">{t.customer_name}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <footer className="text-center text-xs text-slate-500">
        Powered by SkipWait
      </footer>
    </main>
  );
}

export default function WaitingRoomDisplayPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
          Loading display...
        </main>
      }
    >
      <WaitingRoomDisplayContent />
    </Suspense>
  );
}