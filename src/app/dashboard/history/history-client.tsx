"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ref, onValue, query, orderByChild, type Database } from "firebase/database";
import { onAuthStateChanged } from "firebase/auth";
import { getFirebaseDatabase, getFirebaseAuth } from "@/lib/firebase-client";

const FB_PATH_FALL_HISTORY = "monitorLansia/fallHistory";

type FallEvent = {
  id: string;
  occurredAt: number | null;
  bpm: number | null;
  spo2: number | null;
  activity: string | null;
};

const ACTIVITY_LABELS: Record<string, string> = {
  DIAM: "Diam / berdiri",
  JALAN: "Berjalan",
  LARI: "Berlari",
};

function formatDateTime(ms: number | null): string {
  if (!ms) return "Waktu tidak tercatat";
  const date = new Date(ms);
  return date.toLocaleString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function FallHistoryClient() {
  const [events, setEvents] = useState<FallEvent[]>([]);
  const [isLive, setIsLive] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let db: Database;
    let auth;
    try {
      db = getFirebaseDatabase();
      auth = getFirebaseAuth();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal menginisialisasi Firebase.";
      queueMicrotask(() => setLoadError(message));
      return;
    }

    let unsubscribeDb: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (!user) {
        setLoadError("Sesi Firebase belum siap. Coba muat ulang halaman ini.");
        return;
      }

      const historyRef = query(ref(db, FB_PATH_FALL_HISTORY), orderByChild("occurredAt"));
      unsubscribeDb = onValue(
        historyRef,
        (snapshot) => {
          const data = snapshot.val() as Record<string, Omit<FallEvent, "id">> | null;
          setIsLive(true);
          setLoadError(null);

          if (!data) {
            setEvents([]);
            return;
          }

          const list = Object.entries(data).map(([id, value]) => ({
            id,
            occurredAt: value.occurredAt ?? null,
            bpm: value.bpm ?? null,
            spo2: value.spo2 ?? null,
            activity: value.activity ?? null,
          }));

          // terbaru paling atas
          list.sort((a, b) => (b.occurredAt ?? 0) - (a.occurredAt ?? 0));
          setEvents(list);
        },
        (error) => {
          console.error("Firebase fallHistory error:", error);
          setIsLive(false);
          setLoadError("Gagal memuat riwayat jatuh. Periksa koneksi atau aturan akses Firebase.");
        }
      );
    });

    return () => {
      unsubscribeAuth();
      unsubscribeDb?.();
    };
  }, []);

  return (
    <div className="min-h-screen bg-white text-[#1A2E2B] flex flex-col">
      <header className="flex items-center justify-between px-6 py-5 border-b-2 border-[#D7E4E2] bg-white">
        <div className="flex items-baseline gap-3">
          <span className={`w-3.5 h-3.5 rounded-full -mt-0.5 ${isLive ? "bg-[#0F9B8E] animate-pulse" : "bg-[#D1271E]"}`} />
          <h1 className="font-serif text-2xl font-bold text-[#0E1A1C]">ElderSafe</h1>
        </div>
        <Link
          href="/dashboard"
          className="text-sm font-semibold text-[#0E1A1C] underline hover:text-[#0F9B8E]"
        >
          Kembali ke dashboard
        </Link>
      </header>

      <main className="flex-1 px-6 py-6 flex flex-col gap-5 max-w-3xl mx-auto w-full">
        <h2 className="font-serif text-3xl font-bold text-[#0E1A1C]">Riwayat Jatuh</h2>
        <p className="text-base text-[#5B6F6C] font-medium">
          Daftar ini hanya mencatat kejadian jatuh yang terjadi selagi dashboard ElderSafe
          sedang terbuka di browser caretaker.
        </p>

        {loadError && (
          <div className="bg-[#FCE4E2] border-2 border-[#D1271E] text-[#8A1810] text-base font-medium rounded-xl px-4 py-3.5">
            {loadError}
          </div>
        )}

        {events.length === 0 && !loadError && (
          <div className="bg-[#F2F8F7] border-2 border-[#D7E4E2] rounded-2xl px-5 py-8 text-center text-lg text-[#5B6F6C] font-medium">
            Belum ada riwayat jatuh tercatat.
          </div>
        )}

        <ul className="flex flex-col gap-4">
          {events.map((event) => (
            <li
              key={event.id}
              className="bg-[#F2F8F7] border-2 border-[#D7E4E2] rounded-2xl px-5 py-4"
            >
              <div className="font-serif text-xl font-bold text-[#0E1A1C] mb-2">
                {formatDateTime(event.occurredAt)}
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-base text-[#3D4F4C] font-medium">
                <span>
                  Denyut jantung: <strong>{event.bpm ?? "Tidak terbaca"}</strong>
                  {event.bpm ? " bpm" : ""}
                </span>
                <span>
                  SpO2: <strong>{event.spo2 ?? "Tidak terbaca"}</strong>
                  {event.spo2 ? "%" : ""}
                </span>
                <span>
                  Aktivitas saat itu:{" "}
                  <strong>
                    {event.activity ? ACTIVITY_LABELS[event.activity] || event.activity : "Tidak tercatat"}
                  </strong>
                </span>
              </div>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
