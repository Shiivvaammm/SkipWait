"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getPublicOrgInfo, joinQueue, PublicQueue } from "@/lib/api";
import {
  callNextToken,
  createOrganization,
  getMyOrganizations,
  getQueueTokens,
  Organization,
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Onboarding form state
  const [bizName, setBizName] = useState("");
  const [bizSlug, setBizSlug] = useState("");
  const [bizPin, setBizPin] = useState("");

  // Manual walk-in state
  const [walkInName, setWalkInName] = useState("");

  const loadDashboard = useCallback(async (jwt: string) => {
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
      const list = await getQueueTokens(jwt, firstQueue.id);
      setTokens(list);
    }
    setLoading(false);
  }, []);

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

  // Live updates whenever tokens change
  useEffect(() => {
    if (!accessToken || !queue) return;
    const channel = supabase
      .channel(`staff-queue-${queue.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tokens" },
        () => {
          getQueueTokens(accessToken, queue.id).then(setTokens).catch(() => {});
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [accessToken, queue]);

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
    const list = await getQueueTokens(accessToken, queue.id);
    setTokens(list);
  }

  async function handleStatus(tokenId: string, status: TokenItem["status"]) {
    if (!accessToken || !queue) return;
    await updateTokenStatus(accessToken, tokenId, status);
    const list = await getQueueTokens(accessToken, queue.id);
    setTokens(list);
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
    const list = await getQueueTokens(accessToken, queue.id);
    setTokens(list);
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

  // 1-Step Onboarding if no organization exists yet
  if (!org) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="bg-white p-6 rounded-2xl shadow-sm border max-w-md w-full space-y-4">
          <h1 className="text-xl font-bold text-slate-900">Set Up Your Business</h1>
          <p className="text-sm text-slate-500">
            Create your clinic, salon, or service desk to generate your QR code.
          </p>
          <form onSubmit={handleCreateOrg} className="space-y-3">
            <input
              type="text"
              required
              placeholder="Business Name (e.g. Sharma Clinic)"
              value={bizName}
              onChange={(e) => {
                const val = e.target.value;
                setBizName(val);
                setBizSlug(val.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""));
              }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
            />
            <input
              type="text"
              required
              pattern="^[a-z0-9-]+$"
              placeholder="URL Slug (e.g. sharma-clinic)"
              value={bizSlug}
              onChange={(e) => setBizSlug(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
            />
            <input
              type="text"
              minLength={4}
              maxLength={6}
              placeholder="Optional 4-digit Reception PIN"
              value={bizPin}
              onChange={(e) => setBizPin(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
            />
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-indigo-600 text-white font-semibold text-sm hover:bg-indigo-700"
            >
              Create & Open Dashboard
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
    <main className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{org.name}</h1>
            <p className="text-xs text-slate-500">
              QR Link: <span className="font-mono">/q/{org.slug}</span>
              {org.daily_pin ? ` · PIN: ${org.daily_pin}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/dashboard/poster"
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100"
            >
              Print QR Poster
            </Link>
            <Link
              href={`/display/${org.slug}`}
              target="_blank"
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
            >
              TV Display ↗
            </Link>
            {queue && (
              <button
                onClick={handleToggleQueue}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border ${
                  queue.is_active
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                }`}
              >
                {queue.is_active ? "Queue Open" : "Queue Paused"}
              </button>
            )}
            <button
              onClick={handleSignOut}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Sign Out
            </button>
          </div>
        </header>

        {/* Now Serving + 1-Click Call Next */}
        <section className="grid md:grid-cols-2 gap-4">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-col justify-between space-y-4">
            <div>
              <p className="text-xs uppercase font-semibold tracking-wider text-slate-400">
                Now Serving
              </p>
              {nowServing ? (
                <div className="mt-2">
                  <p className="text-4xl font-extrabold text-indigo-600">
                    {nowServing.display_code}
                  </p>
                  <p className="text-sm text-slate-700 mt-1">{nowServing.customer_name}</p>
                </div>
              ) : (
                <p className="text-2xl font-bold text-slate-300 mt-2">Nobody called yet</p>
              )}
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleCallNext}
                className="flex-1 py-3 px-4 rounded-xl bg-indigo-600 text-white font-semibold text-sm hover:bg-indigo-700 transition"
              >
                Call Next ({waitingList.length} waiting)
              </button>
              {nowServing && (
                <button
                  onClick={() => handleStatus(nowServing.id, "skipped")}
                  className="py-3 px-4 rounded-xl bg-amber-50 text-amber-700 font-semibold text-sm border border-amber-200 hover:bg-amber-100"
                >
                  Skip
                </button>
              )}
            </div>
          </div>

          {/* Manual Walk-In Entry */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3">
            <h2 className="text-sm font-semibold text-slate-800">
              Manual Walk-In Entry (No Smartphone)
            </h2>
            <form onSubmit={handleWalkIn} className="flex gap-2">
              <input
                type="text"
                required
                placeholder="Customer name"
                value={walkInName}
                onChange={(e) => setWalkInName(e.target.value)}
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
              >
                Add
              </button>
            </form>
            <p className="text-xs text-slate-400">
              Issues the next token immediately into the live queue.
            </p>
          </div>
        </section>

        {/* Waiting Queue */}
        <section className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3">
          <h2 className="text-sm font-semibold text-slate-800">
            Waiting List ({waitingList.length})
          </h2>
          {waitingList.length === 0 ? (
            <p className="text-sm text-slate-400">No customers waiting right now.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {waitingList.map((t) => (
                <li key={t.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <span className="font-bold text-slate-900 mr-2">{t.display_code}</span>
                    <span className="text-sm text-slate-700">{t.customer_name}</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleStatus(t.id, "completed")}
                      className="text-xs px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    >
                      Complete
                    </button>
                    <button
                      onClick={() => handleStatus(t.id, "skipped")}
                      className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200"
                    >
                      Skip
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Skipped / Recall List */}
        {skippedList.length > 0 && (
          <section className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3">
            <h2 className="text-sm font-semibold text-slate-800">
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
                    className="text-xs px-3 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-medium hover:bg-indigo-100"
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