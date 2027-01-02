import { describe, expect, it } from "vitest";
import { validateAppOrigin } from "./payment-origin";
describe("checkout origins", () => {
  it("uses the actual nexus domain", () => expect(validateAppOrigin("https://nexus.unifiedinnovationsgroup.online")).toBe("https://nexus.unifiedinnovationsgroup.online"));
  it("rejects untrusted redirect hosts", () => expect(() => validateAppOrigin("https://attacker.example")).toThrow());
  it("rejects a path disguised as an origin", () => expect(() => validateAppOrigin("https://nexus.unifiedinnovationsgroup.online/elsewhere")).toThrow());
});