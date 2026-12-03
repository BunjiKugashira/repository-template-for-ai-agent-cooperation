// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import Home from "./page";

describe("database health check", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows success after the user checks a healthy database", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: "ok" }), { status: 200 }),
    ));
    render(<Home />);

    fireEvent.click(screen.getByRole("button", { name: "Check database" }));

    expect(await screen.findByText("Database is available.")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/health", { cache: "no-store" });
  });

  it("shows a failure when the server rejects the check", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
    render(<Home />);

    fireEvent.click(screen.getByRole("button", { name: "Check database" }));

    expect(await screen.findByText("Database check failed.")).toBeTruthy();
  });

  it("rejects malformed success responses and network errors", async () => {
    const request = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: "invalid" }), { status: 200 }))
      .mockRejectedValueOnce(new Error("network error"));
    vi.stubGlobal("fetch", request);
    render(<Home />);

    fireEvent.click(screen.getByRole("button", { name: "Check database" }));
    expect(await screen.findByText("Database check failed.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Check database" }));
    expect(await screen.findByText("Database check failed.")).toBeTruthy();
    expect(request).toHaveBeenCalledTimes(2);
  });
});
