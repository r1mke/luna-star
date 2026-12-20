import { describe, expect, it } from "vitest";

import {
  canStartSession,
  hasAdminAccess,
  isAdminRole,
  isSessionValid,
  type LoginCandidate,
} from "./policy";

const customer: LoginCandidate = {
  role: "CUSTOMER",
  isBlocked: false,
  emailVerified: new Date(),
  passwordHash: "$argon2id$...",
};

describe("roles", () => {
  it("STAFF and OWNER are admins", () => {
    expect(isAdminRole("CUSTOMER")).toBe(false);
    expect(isAdminRole("STAFF")).toBe(true);
    expect(isAdminRole("OWNER")).toBe(true);
  });

  it("OWNER-only access excludes STAFF", () => {
    expect(hasAdminAccess("STAFF")).toBe(true);
    expect(hasAdminAccess("STAFF", "OWNER")).toBe(false);
    expect(hasAdminAccess("OWNER", "OWNER")).toBe(true);
    expect(hasAdminAccess("CUSTOMER")).toBe(false);
  });
});

describe("canStartSession", () => {
  it("allows verified, unblocked customers in the shop", () => {
    expect(canStartSession(customer, "customer")).toBe(true);
  });

  it("refuses blocked, unverified and password-less accounts", () => {
    expect(canStartSession({ ...customer, isBlocked: true }, "customer")).toBe(false);
    expect(canStartSession({ ...customer, emailVerified: null }, "customer")).toBe(false);
    expect(canStartSession({ ...customer, passwordHash: null }, "customer")).toBe(false);
  });

  it("admin scope requires STAFF or OWNER", () => {
    expect(canStartSession(customer, "admin")).toBe(false);
    expect(canStartSession({ ...customer, role: "STAFF" }, "admin")).toBe(true);
    expect(canStartSession({ ...customer, role: "OWNER", isBlocked: true }, "admin")).toBe(false);
  });
});

describe("isSessionValid", () => {
  const user = { isBlocked: false, sessionVersion: 2, emailVerified: new Date() };
  it("requires matching sessionVersion", () => {
    expect(isSessionValid(user, 2)).toBe(true);
    expect(isSessionValid(user, 1)).toBe(false);
    expect(isSessionValid(user, undefined)).toBe(false);
    expect(isSessionValid(user, "2")).toBe(false);
  });

  it("ends sessions of missing or blocked users", () => {
    expect(isSessionValid(null, 0)).toBe(false);
    expect(isSessionValid({ ...user, isBlocked: true }, 2)).toBe(false);
  });
});
