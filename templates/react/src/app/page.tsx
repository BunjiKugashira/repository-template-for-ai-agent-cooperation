"use client";

import { useState } from "react";

import { healthResponseSchema } from "../lib/health-response";

/**
 * Renders the project starter page.
 *
 * @returns The home page.
 */
export default function Home() {
  const [message, setMessage] = useState("");
  const [checking, setChecking] = useState(false);

  async function checkDatabase() {
    setChecking(true);
    setMessage("");
    try {
      const response = await fetch("/api/health", { cache: "no-store" });
      if (!response.ok || !healthResponseSchema.safeParse(await response.json()).success) {
        setMessage("Database check failed.");
        return;
      }
      setMessage("Database is available.");
    } catch {
      setMessage("Database check failed.");
    } finally {
      setChecking(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 p-8">
      <h1 className="text-3xl font-bold">Project starter</h1>
      <p>Check that the application can reach its PostgreSQL database.</p>
      <button
        className="w-fit rounded bg-blue-700 px-4 py-2 text-white disabled:opacity-50"
        disabled={checking}
        onClick={checkDatabase}
        type="button"
      >
        {checking ? "Checking..." : "Check database"}
      </button>
      <p aria-live="polite">{message}</p>
    </main>
  );
}
