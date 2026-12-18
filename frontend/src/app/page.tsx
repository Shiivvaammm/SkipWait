"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";

export default function HomePage() {
  const router = useRouter();
  const [slug, setSlug] = useState("");

  function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = slug.trim().toLowerCase();
    if (cleaned) router.push(`/q/${cleaned}`);
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-white via-slate-50 to-indigo-50/40 text-slate-900 flex flex-col">
      <header className="max-w-6xl w-full mx-auto px-6 py-5 flex items-center justify-between">
        <Link href="/">
          <Logo />
        </Link>
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="px-3.5 py-2 text-sm font-semibold text-slate-600 hover:text-slate-900 transition"
          >
            Sign In
          </Link>
          <Link
            href="/dashboard"
            className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shadow-sm transition"
          >
            Staff Dashboard
          </Link>
        </div>
      </header>

      <section className="max-w-3xl mx-auto px-6 pt-12 pb-10 text-center space-y-6">
        <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold border border-indigo-100">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          100% Free · No App Install Needed
        </span>

        <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight text-slate-900 leading-tight">
          End waiting room guesswork with{" "}
          <span className="text-indigo-600">one QR code.</span>
        </h1>

        <p className="text-base md:text-lg text-slate-600 max-w-xl mx-auto">
          Built for local clinics, salons, and college admin offices. Customers
          scan at the desk, watch their live turn on their phone, and get
          emailed 2 turns before they&apos;re called.
        </p>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href="/login"
            className="px-6 py-3.5 rounded-xl bg-indigo-600 text-white font-semibold text-sm hover:bg-indigo-700 shadow-md shadow-indigo-200 transition"
          >
            Create Free Business Queue →
          </Link>
        </div>

        <form
          onSubmit={handleJoin}
          className="mt-6 max-w-md mx-auto flex gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm"
        >
          <input
            type="text"
            placeholder="Enter clinic code (e.g. demo-clinic)"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="flex-1 px-3 py-2 text-sm bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition"
          >
            Open Queue
          </button>
        </form>
      </section>

      <section className="max-w-5xl w-full mx-auto px-6 py-10 grid md:grid-cols-3 gap-5">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-2">
          <span className="inline-block px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold">
            01 · Print QR
          </span>
          <h2 className="font-bold text-slate-900 text-lg">30-Second Setup</h2>
          <p className="text-sm text-slate-600">
            Create your clinic or shop queue and print a ready-to-scan reception desk poster.
          </p>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-2">
          <span className="inline-block px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold">
            02 · Scan &amp; Track
          </span>
          <h2 className="font-bold text-slate-900 text-lg">Live Wait Updates</h2>
          <p className="text-sm text-slate-600">
            Customers see &ldquo;3 people ahead · ~15 mins&rdquo; live and get emailed 2 turns away.
          </p>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-2">
          <span className="inline-block px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 text-xs font-bold">
            03 · 1-Click Desk
          </span>
          <h2 className="font-bold text-slate-900 text-lg">Effortless Control</h2>
          <p className="text-sm text-slate-600">
            Call Next, Skip, Recall, add walk-ins, or mirror to a waiting room TV screen.
          </p>
        </div>
      </section>

      <footer className="mt-auto py-6 text-center text-xs text-slate-400">
        SkipWait · Live QR Queue &amp; Appointment Tracker
      </footer>
    </main>
  );
}