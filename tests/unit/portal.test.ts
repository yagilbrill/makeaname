import { describe, expect, it } from "vitest";
import { isWrongPortal, parsePortal, portalCookieName } from "@/lib/portal";

describe("single-portal mode", () => {
  it("accepts only known portals", () => {
    expect(parsePortal("coach")).toBe("coach");
    expect(parsePortal("player")).toBe("player");
    expect(parsePortal("admin")).toBeNull();
    expect(parsePortal(undefined)).toBeNull();
  });
  it("gives each portal its own cookie, and leaves the default name alone", () => {
    expect(portalCookieName("locale", "coach")).not.toBe(portalCookieName("locale", "player"));
    expect(portalCookieName("locale", null)).toBe("locale");
  });
  it("rejects the other role only when a portal is set", () => {
    expect(isWrongPortal("player", "coach")).toBe(true);
    expect(isWrongPortal("coach", "coach")).toBe(false);
    expect(isWrongPortal("player", null)).toBe(false);
  });
});
