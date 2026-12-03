import { checkDatabaseHealth } from "../../../lib/database-health";

/**
 * Checks database connectivity.
 *
 * @returns A JSON response describing whether the database is available.
 */
export async function GET(): Promise<Response> {
  try {
    await checkDatabaseHealth();
    return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Database health check failed");
    return Response.json(
      { error: "Database unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
