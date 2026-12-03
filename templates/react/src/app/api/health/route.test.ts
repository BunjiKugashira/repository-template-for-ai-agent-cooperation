import { beforeEach, describe, expect, it, vi } from "vitest";

import { checkDatabaseHealth } from "../../../lib/database-health";
import { GET } from "./route";

vi.mock("../../../lib/database-health", () => ({
  checkDatabaseHealth: vi.fn(),
}));

describe("GET /api/health", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("reports success when the database query succeeds", async () => {
    vi.mocked(checkDatabaseHealth).mockResolvedValue();

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
    expect(checkDatabaseHealth).toHaveBeenCalledOnce();
  });

  it("returns an explicit failure without exposing database errors", async () => {
    vi.mocked(checkDatabaseHealth).mockRejectedValue(new Error("internal details"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      const response = await GET();

      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({ error: "Database unavailable" });
      expect(log).toHaveBeenCalled();
      expect(JSON.stringify(log.mock.calls)).not.toContain("internal details");
    } finally {
      log.mockRestore();
    }
  });
});
