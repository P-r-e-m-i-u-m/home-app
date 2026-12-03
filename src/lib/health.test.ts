import { describe, expect, it } from "vitest";
import { getHealth } from "./health";
import { GET } from "@/app/api/health/route";

describe("health", () => {
  it("uses APP_VERSION when set", () => {
    expect(getHealth({ APP_VERSION: "abc" })).toEqual({ status: "ok", version: "abc" });
  });

  it("falls back to dev", () => {
    expect(getHealth({}).version).toBe("dev");
  });

  it("GET returns json", async () => {
    const res = GET();
    expect(res.status).toBe(200);
    expect((await res.json()).status).toBe("ok");
  });
});
