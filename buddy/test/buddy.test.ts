import { request, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startBuddy, tell } from "../buddy.mjs";

let server: Server;
let port: number;
const call = (path: string, { method = "GET", headers = {} as Record<string, string> } = {}) =>
  new Promise<number>((done, fail) => {
    const req = request({ host: "127.0.0.1", port, path, method, headers }, (res) => {
      done(res.statusCode!);
      res.destroy();
    });
    req.on("error", fail);
    req.end();
  });

beforeAll(async () => {
  server = startBuddy({ port: 0, log: () => undefined });
  await new Promise((r) => server.once("listening", r));
  port = (server.address() as AddressInfo).port;
});
afterAll(() => void server.close());

describe("SELLIS buddy", () => {
  it("passes a message to the open window", async () => {
    const got = new Promise<string>((done) => {
      const req = request({ host: "127.0.0.1", port, path: "/events" }, (res) => {
        res.setEncoding("utf8");
        res.on("data", (chunk: string) => {
          if (chunk.startsWith("data:")) {
            done(chunk);
            req.destroy();
          } else void tell("say", "Tests passed", { port });
        });
      });
      req.end();
    });
    expect(await got).toContain('{"kind":"say","text":"Tests passed"}');
  });
  it("refuses a web page", async () => {
    expect(await call("/done", { method: "POST" })).toBe(403);
    expect(await call("/done", { method: "POST", headers: { "x-sellis-buddy": "1", origin: "https://somebody.example" } })).toBe(403);
    expect(await call("/", { headers: { host: "somebody.example" } })).toBe(403);
  });
  it("serves only the page and the SELLIS files", async () => {
    expect(await call("/")).toBe(200);
    expect(await call("/sellis/sellis.js")).toBe(200);
    expect(await call("/sellis/%2e%2e/package.json")).toBe(404);
    expect(await call("/sellis/..%2fpackage.json")).toBe(404);
    expect(await call("/package.json")).toBe(404);
  });
  it("does not fail when nobody listens", async () => {
    expect(await tell("done", "", { port: 1 })).toBeNull();
  });
});
