import { afterEach, describe, expect, it } from "vitest";
import { loadServerEnv } from "../../src/server/env.js";

const KEYS = ["NODE_ENV", "SESSION_SECRET", "AUTH_SECRET", "CRON_SECRET", "PUBLIC_APP_URL", "PERSISTENCE_DRIVER", "DATABASE_URL"];
const saved = Object.fromEntries(KEYS.map((key) => [key, process.env[key]]));

afterEach(() => {
  for (const key of KEYS) {
    const value = saved[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

function clear(): void {
  for (const key of KEYS) delete process.env[key];
}

describe("production environment", () => {
  it("refuses to start on the built-in test secrets", () => {
    clear();
    process.env.NODE_ENV = "production";
    expect(() => loadServerEnv()).toThrow(/SESSION_SECRET, CRON_SECRET, PUBLIC_APP_URL, PERSISTENCE_DRIVER=postgres/);
  });

  it("asks for DATABASE_URL when postgres is chosen without it", () => {
    clear();
    process.env.NODE_ENV = "production";
    process.env.SESSION_SECRET = "s";
    process.env.CRON_SECRET = "c";
    process.env.PUBLIC_APP_URL = "https://example.com";
    process.env.PERSISTENCE_DRIVER = "postgres";
    expect(() => loadServerEnv()).toThrow(/DATABASE_URL/);
  });

  it("starts when everything is set, and tests keep their defaults", () => {
    clear();
    process.env.NODE_ENV = "production";
    process.env.AUTH_SECRET = "s";
    process.env.CRON_SECRET = "c";
    process.env.PUBLIC_APP_URL = "https://example.com";
    process.env.PERSISTENCE_DRIVER = "postgres";
    process.env.DATABASE_URL = "postgres://u:p@h/db";
    expect(loadServerEnv().SESSION_SECRET).toBe("s");
    process.env.NODE_ENV = "test";
    delete process.env.AUTH_SECRET;
    expect(loadServerEnv().SESSION_SECRET).toBe("test-session-secret");
  });
});
