"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { supabase } from "@/lib/supabase";
import { getMyOrganizations, Organization } from "@/lib/staffApi";

export default function QRPosterPage() {
  const router = useRouter();
  const [org, setOrg] = useState<Organization | null>(null);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) {
        router.push("/login");
        return;
      }
      const orgs = await getMyOrganizations(data.session.access_token);
      if (orgs[0]) setOrg(orgs[0]);
    });
  }, [router]);

  if (!org) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-slate-500">Loading QR poster...</p>
      </main>
    );
  }

  const checkInUrl = `${origin}/q/${org.slug}`;

  return (
    <main className="min-h-screen bg-slate-100 p-6 flex flex-col items-center justify-center space-y-6">
      <div className="print:hidden flex gap-3">
        <Link
          href="/dashboard"
          className="px-4 py-2 rounded-xl bg-white border text-sm font-medium text-slate-700"
        >
          ← Back to Dashboard
        </Link>
        <button
          onClick={() => window.print()}
          className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
        >
          Print Poster
        </button>
      </div>

      <div className="bg-white p-10 rounded-3xl shadow-md border border-slate-200 max-w-md w-full text-center space-y-6 print:shadow-none print:border-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            QueueZero · No App Needed
          </p>
          <h1 className="text-3xl font-extrabold text-slate-900 mt-2">{org.name}</h1>
          <p className="text-slate-500 mt-1 text-sm">
            Scan to join the queue &amp; track your live turn
          </p>
        </div>

        <div className="flex justify-center p-4 bg-white rounded-2xl border border-slate-100">
          <QRCodeSVG value={checkInUrl} size={220} level="H" />
        </div>

        {org.daily_pin && (
          <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-3">
            <p className="text-xs text-indigo-700 font-medium">Reception PIN</p>
            <p className="text-2xl font-extrabold tracking-widest text-indigo-900">
              {org.daily_pin}
            </p>
          </div>
        )}

        <p className="text-xs text-slate-400 font-mono break-all">{checkInUrl}</p>
      </div>
    </main>
  );
}