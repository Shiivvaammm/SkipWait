"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function HomePage() {
  const router = useRouter();
  const [slug, setSlug] = useState("");

  function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = slug.trim().toLowerCase();
    if (cleaned) router.push(`/q/${cleaned}`);
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="max-w-5xl w-full mx-auto px-6 py-5 flex items-center justify-between">
        <span className="text-xl font-extrabold tracking-tight text-indigo-600">
          QueueZero
        </span>
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            Sign In
          </Link>
          <Link
            href="/dashboard"
            className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition"
          >
            Staff Dashboard
          </Link>
        </div>
      </header>

      <section className="max-w-3xl mx-auto px-6 pt-14 pb-12 text-center space-y-6">
        <span className="inline-block px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold border border-indigo-100">
          100% Free · No App Install Needed
        </span>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900">
          End waiting room guesswork with a single QR code.
        </h1>
        <p className="text-base md:text-lg text-slate-600 max-w-xl mx-auto">
          Clinics, salons, and service desks print one QR poster. Customers scan
          to get a live token, watch their turn update in real time, and get
          emailed when they are 2 turns away.
        </p>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href="/login"
            className="px-6 py-3 rounded-xl bg-indigo-600 text-white font-semibold text-sm hover:bg-indigo-700 transition"
          >
            Create Free Business Queue →
          </Link>
        </div>

        <form
          onSubmit={handleJoin}
          className="mt-8 max-w-md mx-auto flex gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm"
        >
          <input
            type="text"
            placeholder="Have a clinic slug? e.g. sharma-clinic"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="flex-1 px-3 py-2 text-sm focus:outline-none"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
          >
            Open Queue
          </button>
        </form>
      </section>

      <section className="max-w-5xl mx-auto px-6 py-10 grid md:grid-cols-3 gap-5">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-2">
          <p className="text-xs font-bold uppercase text-indigo-600">Step 1</p>
          <h2 className="font-bold text-slate-900">Print Reception QR</h2>
          <p className="text-sm text-slate-600">
            Sign up in 30 seconds and print your custom QR poster for the desk.
          </p>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-2">
          <p className="text-xs font-bold uppercase text-indigo-600">Step 2</p>
          <h2 className="font-bold text-slate-900">Customers Scan &amp; Wait Anywhere</h2>
          <p className="text-sm text-slate-600">
            Live &ldquo;3 people ahead · ~15 mins&rdquo; tracker plus free email
            alerts 2 turns before their turn.
          </p>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-2">
          <p className="text-xs font-bold uppercase text-indigo-600">Step 3</p>
          <h2 className="font-bold text-slate-900">1-Click Staff Control</h2>
          <p className="text-sm text-slate-600">
            Call Next, Skip, Recall, or open a full-screen TV waiting room display.
          </p>
        </div>
      </section>
    </main>
  );
}