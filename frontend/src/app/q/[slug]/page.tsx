"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";
import { getPublicOrgInfo, joinQueue, PublicOrgResponse } from "@/lib/api";

function CustomerCheckInContent() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();

  const [orgData, setOrgData] = useState<PublicOrgResponse | null>(null);
  const [selectedQueueId, setSelectedQueueId] = useState<string>("");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [pin, setPin] = useState("");
  const [savedTokenId, setSavedTokenId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const existing = localStorage.getItem(`queuezero_token_${slug}`);
    if (existing) setSavedTokenId(existing);

    getPublicOrgInfo(slug)
      .then((data) => {
        setOrgData(data);
        const firstActive = data.queues.find((q) => q.is_active);
        if (firstActive) setSelectedQueueId(firstActive.id);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [slug]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const token = await joinQueue(slug, {
        customer_name: customerName,
        customer_email: customerEmail.trim() || undefined,
        pin: pin.trim() || undefined,
        queue_id: selectedQueueId || undefined,
      });
      localStorage.setItem(`queuezero_token_${slug}`, token.id);
      router.push(`/q/${slug}/token/${token.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to join queue");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <p className="text-slate-600">Loading queue...</p>
      </main>
    );
  }

  if (!orgData) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200 max-w-sm w-full text-center space-y-2">
          <h1 className="text-lg font-bold text-red-600">Queue Not Found</h1>
          <p className="text-sm text-slate-600">{error}</p>
        </div>
      </main>
    );
  }

  const activeQueues = orgData.queues.filter((q) => q.is_active);

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-slate-50 to-indigo-50/40 p-4 text-slate-900">
      <div className="bg-white p-7 rounded-3xl shadow-sm border border-slate-200 max-w-md w-full space-y-5">
        <div className="flex items-center justify-between">
          <Logo size="sm" />
          <span className="text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            No App Needed
          </span>
        </div>

        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {orgData.organization.name}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Grab a live token and wait anywhere comfortably.
          </p>
        </div>

        {savedTokenId && (
          <button
            type="button"
            onClick={() => router.push(`/q/${slug}/token/${savedTokenId}`)}
            className="w-full py-2.5 px-4 rounded-xl bg-indigo-50 text-indigo-700 font-semibold text-sm border border-indigo-200 hover:bg-indigo-100 transition"
          >
            View My Existing Token →
          </button>
        )}

        {activeQueues.length === 0 ? (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
            Check-ins are currently paused. Please check with the reception desk.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {activeQueues.length > 1 && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Select Service / Counter
                </label>
                <select
                  value={selectedQueueId}
                  onChange={(e) => setSelectedQueueId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white text-slate-900 px-3.5 py-2.5 text-sm"
                >
                  {activeQueues.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Your Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Aarav Sharma"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Email (optional, for 2-turns-away alert)
              </label>
              <input
                type="email"
                placeholder="you@example.com"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {orgData.organization.requires_pin && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Reception PIN *
                </label>
                <input
                  type="text"
                  required
                  placeholder="4-digit PIN shown at desk"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            )}

            {error && (
              <p className="text-sm text-red-700 bg-red-50 border border-red-200 p-3 rounded-xl">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-4 rounded-xl bg-indigo-600 text-white font-semibold text-sm hover:bg-indigo-700 disabled:opacity-50 shadow-sm transition"
            >
              {submitting ? "Getting your token..." : "Get Live Token"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

export default function CustomerCheckInPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center bg-slate-50">
          Loading...
        </main>
      }
    >
      <CustomerCheckInContent />
    </Suspense>
  );
}