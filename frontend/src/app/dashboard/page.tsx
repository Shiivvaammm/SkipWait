"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";
import { supabase } from "@/lib/supabase";
import { getPublicOrgInfo, joinQueue, PublicQueue } from "@/lib/api";
import {
  callNextToken,
  createOrganization,
  getMyOrganizations,
  getQueueStats,
  getQueueTokens,
  Organization,
  QueueStats,
  toggleQueueActive,
  TokenItem,
  updateTokenStatus,
} from "@/lib/staffApi";

export default function StaffDashboardPage() {
  const router = useRouter();
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [org, setOrg] = useState<Organization | null>(null);
  const [queue, setQueue] = useState<PublicQueue | null>(null);
  const [tokens, setTokens] = useState<TokenItem[]>([]);
  const [stats, setStats] = useState<QueueStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [bizName, setBizName] = useState("");
  const [bizSlug, setBizSlug] = useState("");
  const [bizPin, setBizPin] = useState("");
  const [walkInName, setWalkInName] = useState("");

  const refreshQueueData = useCallback(async (jwt: string, queueId: string) => {
    const [list, queueStats] = await Promise.all([
      getQueueTokens(jwt, queueId),
      getQueueStats(jwt, queueId).catch(() => null),
    ]);
    setTokens(list);
    if (queueStats) setStats(queueStats);
  }, []);

  const loadDashboard = useCallback(
    async (jwt: string) => {
      setError(null);
      const orgs = await getMyOrganizations(jwt);
      if (orgs.length === 0) {
        setOrg(null);
        setLoading(false);
        return;
      }
      const activeOrg = orgs[0];
      setOrg(activeOrg);

      const pub = await getPublicOrgInfo(activeOrg.slug);
      const firstQueue = pub.queues[0] || null;
      setQueue(firstQueue);

      if (firstQueue) {
        await refreshQueueData(jwt, firstQueue.id);
      }
      setLoading(false);
    },
    [refreshQueueData]
  );

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) {
        router.push("/login");
        return;
      }
      setAccessToken(data.session.access_token);
      loadDashboard(data.session.access_token).catch((err) => {
        setError(err.message);
        setLoading(false);
      });
    });
  }, [router, loadDashboard]);

  useEffect(() => {
    if (!accessToken || !queue) return;
    const channel = supabase
      .channel(`staff-queue-${queue.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tokens" },
        () => {
          refreshQueueData(accessToken, queue.id).catch(() => {});
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [accessToken, queue, refreshQueueData]);

  async function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken) return;
    setError(null);
    try {
      await createOrganization(accessToken, {
        name: bizName,
        slug: bizSlug,
        daily_pin: bizPin.trim() || null,
      });
      await loadDashboard(accessToken);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create business");
    }
  }

  async function handleCallNext() {
    if (!accessToken || !queue) return;
    await callNextToken(accessToken, queue.id);
    await refreshQueueData(accessToken, queue.id);
  }

  async function handleStatus(tokenId: string, status: TokenItem["status"]) {
    if (!accessToken || !queue) return;
    await updateTokenStatus(accessToken, tokenId, status);
    await refreshQueueData(accessToken, queue.id);
  }

  async function handleToggleQueue() {
    if (!accessToken || !queue) return;
    const updated = await toggleQueueActive(accessToken, queue.id);
    setQueue({ ...queue, is_active: updated.is_active });
  }

  async function handleWalkIn(e: React.FormEvent) {
    e.preventDefault();
    if (!org || !queue || !walkInName.trim() || !accessToken) return;
    await joinQueue(org.slug, {
      customer_name: walkInName.trim(),
      pin: org.daily_pin || undefined,
      queue_id: queue.id,
    });
    setWalkInName("");
    await refreshQueueData(accessToken, queue.id);
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-slate-500">Loading dashboard...</p>
      </main>
    );
  }

  if (!org) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-indigo-50/40 p-4">
        <div className="bg-white p-7 rounded-3xl shadow-sm border border-slate-200 max-w-md w-full space-y-5">
          <Logo size="sm" />
          <div>
            <h1 className="text-xl font-bold text-slate-900">Set Up Your Business</h1>
            <p className="text-sm text-slate-500 mt-1">
              Create your clinic, salon, or service desk to generate your QR code.
            </p>
          </div>
          <form onSubmit={handleCreateOrg} className="space-y-3">
            <input
              type="text"
              required
              placeholder="Business Name (e.g. Sharma Clinic)"
              value={bizName}
              onChange={(e) => {
                const val = e.target.value;
                setBizName(val);
                setBizSlug(
                  val
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/(^-|-$)/g, "")
                );
              }}
              className="w-full rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 px-3.5 py-2.5 text-sm"
            />
            <input
              type="text"
              required
              pattern="^[a-z0-9\-]+$"
              placeholder="URL Slug (e.g. sharma-clinic)"
              value={bizSlug}
              onChange={(e) => setBizSlug(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 px-3.5 py-2.5 text-sm"
            />
            <input
              type="text"
              minLength={4}
              maxLength={6}
              placeholder="Optional 4-digit Reception PIN"
              value={bizPin}
              onChange={(e) => setBizPin(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 px-3.5 py-2.5 text-sm"
            />
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-indigo-600 text-white font-semibold text-sm hover:bg-indigo-700 transition"
            >
              Create &amp; Open Dashboard
            </button>
          </form>
        </div>
      </main>
    );
  }

  const nowServing = tokens.find((t) => t.status === "called" || t.status === "serving");
  const waitingList = tokens.filter((t) => t.status === "waiting");
  const skippedList = tokens.filter((t) => t.status === "skipped");

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8 text-slate-900">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-4">
            <Link href="/">
              <Logo size="sm" />
            </Link>
            <div className="h-6 w-px bg-slate-200 hidden sm:block" />
            <div>
              <h1 className="text-lg font-bold text-slate-900">{org.name}</h1>
              <p className="text-xs text-slate-500">
                QR Link: <span className="font-mono text-indigo-600">/q/{org.slug}</span>
                {org.daily_pin ? ` · PIN: ${org.daily_pin}` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/dashboard/poster"
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition"
            >
              Print QR Poster
            </Link>
            <Link
              href={`/display/${org.slug}`}
              target="_blank"
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition"
            >
              TV Display ↗
            </Link>
            {queue && (
              <button
                onClick={handleToggleQueue}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                  queue.is_active
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                }`}
              >
                {queue.is_active ? "● Queue Open" : "⏸ Queue Paused"}
              </button>
            )}
            <button
              onClick={handleSignOut}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-900"
            >
              Sign Out
            </button>
          </div>
        </header>

        {/* Live Stats Strip */}
        {stats && (
          <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-xs font-medium text-slate-500">Waiting Now</p>
              <p className="text-2xl font-extrabold text-indigo-600 mt-1">{stats.waiting_count}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-xs font-medium text-slate-500">Served Today</p>
              <p className="text-2xl font-extrabold text-emerald-600 mt-1">{stats.served_count}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-xs font-medium text-slate-500">Skipped</p>
              <p className="text-2xl font-extrabold text-amber-600 mt-1">{stats.skipped_count}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-xs font-medium text-slate-500">Avg Service Time</p>
              <p className="text-2xl font-extrabold text-slate-900 mt-1">
                {stats.avg_service_mins}m
              </p>
            </div>
          </section>
        )}

        {/* Now Serving + Walk-In */}
        <section className="grid md:grid-cols-2 gap-4">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-5">
            <div>
              <p className="text-xs uppercase font-bold tracking-wider text-slate-400">
                Now Serving
              </p>
              {nowServing ? (
                <div className="mt-2">
                  <p className="text-5xl font-black text-indigo-600">
                    {nowServing.display_code}
                  </p>
                  <p className="text-base font-medium text-slate-700 mt-1">
                    {nowServing.customer_name}
                  </p>
                </div>
              ) : (
                <p className="text-2xl font-bold text-slate-300 mt-3">Nobody called yet</p>
              )}
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleCallNext}
                className="flex-1 py-3.5 px-4 rounded-xl bg-indigo-600 text-white font-semibold text-sm hover:bg-indigo-700 shadow-sm transition"
              >
                Call Next ({waitingList.length} waiting)
              </button>
              {nowServing && (
                <button
                  onClick={() => handleStatus(nowServing.id, "skipped")}
                  className="py-3.5 px-4 rounded-xl bg-amber-50 text-amber-700 font-semibold text-sm border border-amber-200 hover:bg-amber-100 transition"
                >
                  Skip
                </button>
              )}
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Manual Walk-In Entry
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                For elderly or walk-in visitors without a smartphone.
              </p>
            </div>
            <form onSubmit={handleWalkIn} className="flex gap-2">
              <input
                type="text"
                required
                placeholder="Customer name"
                value={walkInName}
                onChange={(e) => setWalkInName(e.target.value)}
                className="flex-1 rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition"
              >
                Add
              </button>
            </form>
          </div>
        </section>

        {/* Waiting List */}
        <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <h2 className="text-sm font-bold text-slate-900">
            Waiting List ({waitingList.length})
          </h2>
          {waitingList.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center">
              No customers waiting right now.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {waitingList.map((t) => (
                <li key={t.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-sm">
                      {t.display_code}
                    </span>
                    <span className="text-sm font-medium text-slate-800">{t.customer_name}</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleStatus(t.id, "completed")}
                      className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition"
                    >
                      Complete
                    </button>
                    <button
                      onClick={() => handleStatus(t.id, "skipped")}
                      className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 transition"
                    >
                      Skip
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Skipped List */}
        {skippedList.length > 0 && (
          <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              Skipped ({skippedList.length})
            </h2>
            <ul className="divide-y divide-slate-100">
              {skippedList.map((t) => (
                <li key={t.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-700 mr-2">{t.display_code}</span>
                    <span className="text-sm text-slate-600">{t.customer_name}</span>
                  </div>
                  <button
                    onClick={() => handleStatus(t.id, "waiting")}
                    className="text-xs px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 font-semibold hover:bg-indigo-100 transition"
                  >
                    Recall to Queue
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}