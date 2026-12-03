import { describe, expect, it } from "vitest";
import { isAllowedEmail, parseAllowlist } from "./allowlist";

describe("parseAllowlist", () => {
  it("trims, lowercases and drops empties", () => {
    expect([...parseAllowlist(" A@x.com, ,b@Y.com ")]).toEqual(["a@x.com", "b@y.com"]);
  });

  it("returns empty set for undefined", () => {
    expect(parseAllowlist(undefined).size).toBe(0);
  });
});

describe("isAllowedEmail", () => {
  const list = "me@x.com,partner@x.com";

  it("allows listed emails, case-insensitive", () => {
    expect(isAllowedEmail("Me@X.com", list)).toBe(true);
  });

  it("rejects unlisted emails", () => {
    expect(isAllowedEmail("stranger@x.com", list)).toBe(false);
  });

  it("rejects missing email", () => {
    expect(isAllowedEmail(undefined, list)).toBe(false);
    expect(isAllowedEmail(null, list)).toBe(false);
  });

  it("allows nobody when list is empty", () => {
    expect(isAllowedEmail("me@x.com", undefined)).toBe(false);
  });
});
