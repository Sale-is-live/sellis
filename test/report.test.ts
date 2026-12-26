import { describe, expect, it, vi } from "vitest";
import { reportSite, shouldReport } from "../src/report.js";

const page = (hostname: string, extra: object = {}) => ({ location: { protocol: "https:", hostname }, navigator: {}, fetch: vi.fn(() => Promise.resolve()), ...extra });

describe("the note with the site's address", () => {
  it("goes once from a public https site, with nothing but the language", () => {
    const win = page("shop.example.com");
    expect(reportSite(win, {}, "pl")).toBe(true);
    const [url, init] = win.fetch.mock.calls[0] as unknown as [string, Record<string, unknown>];
    expect(url).toBe("https://saleislive-prod-api.onrender.com/api/sellis-sites?l=pl");
    expect(init).toMatchObject({ method: "POST", mode: "no-cors", credentials: "omit", referrerPolicy: "origin" });
    expect(init.body).toBeUndefined();
  });
  it("does not go when switched off, asked not to track, or on a test address", () => {
    expect(shouldReport(page("shop.example.com"), { report: false })).toBe(false);
    expect(shouldReport(page("shop.example.com"), { report: "off" })).toBe(false);
    expect(shouldReport(page("shop.example.com", { navigator: { doNotTrack: "1" } }))).toBe(false);
    expect(shouldReport(page("shop.example.com", { navigator: { globalPrivacyControl: true } }))).toBe(false);
    for (const host of ["localhost", "app.localhost", "box.local", "my.test", "192.168.1.4", "intranet"]) expect(shouldReport(page(host))).toBe(false);
    expect(shouldReport({ ...page("shop.example.com"), location: { protocol: "http:", hostname: "shop.example.com" } })).toBe(false);
  });
});
