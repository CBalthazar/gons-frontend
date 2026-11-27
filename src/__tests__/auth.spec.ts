import { beforeEach, describe, expect, it } from "vitest";
import {
  canModerate,
  canUpload,
  hasAllRoles,
  hasRole,
} from "@/domain/authorization";
import type { User } from "@/types/auth";
import {
  isValidEmail,
  validateLoginIdentifier,
  validatePassword,
  validateUsername,
} from "@/utils/validators";
import {
  mockLogin,
  mockMe,
  mockRegister,
  resetMockUsers,
} from "@/mocks/authMock";

function buyerUser(): User {
  return {
    id: "u1",
    email: "a@b.co",
    username: "buyer1",
    roles: ["buyer"],
    createdAt: new Date().toISOString(),
  };
}

describe("roles (cumulable)", () => {
  it("grants access on ANY matching role", () => {
    const admin: User = {
      ...buyerUser(),
      roles: ["buyer", "artist", "moderator", "admin"],
    };
    expect(hasRole(admin, "artist", "admin")).toBe(true);
    expect(hasAllRoles(admin, "artist", "moderator", "admin")).toBe(true);
    expect(hasRole(buyerUser(), "artist", "admin")).toBe(false);
  });

  it("derives upload / moderation capabilities", () => {
    expect(canUpload(buyerUser())).toBe(false);
    expect(canUpload({ ...buyerUser(), roles: ["buyer", "artist"] })).toBe(
      true,
    );
    expect(canUpload({ ...buyerUser(), roles: ["admin"] })).toBe(true);
    expect(canModerate(buyerUser())).toBe(false);
    expect(canModerate({ ...buyerUser(), roles: ["moderator"] })).toBe(true);
    expect(canModerate({ ...buyerUser(), roles: ["admin"] })).toBe(true);
  });

  it("handles null user safely", () => {
    expect(hasRole(null, "buyer")).toBe(false);
    expect(canUpload(undefined)).toBe(false);
    expect(canModerate(undefined)).toBe(false);
  });
});

describe("validators", () => {
  it("validates emails", () => {
    expect(isValidEmail("you@example.com")).toBe(true);
    expect(isValidEmail("not-an-email")).toBe(false);
    expect(isValidEmail("a@b")).toBe(false);
  });

  it("validates passwords", () => {
    expect(validatePassword("")).toBe("Password is required.");
    expect(validatePassword("short1A")).toContain("at least 8");
    expect(validatePassword("Longbutnodigit")).toContain("digit");
    expect(validatePassword("Valid1234")).toBeNull();
  });

  it("validates usernames", () => {
    expect(validateUsername("")).toBe("Username is required.");
    expect(validateUsername("ab")).toContain("at least 3");
    expect(validateUsername("bad name!")).toContain("may only contain");
    expect(validateUsername("model_hunter.99")).toBeNull();
  });

  it("validates login identifier", () => {
    expect(validateLoginIdentifier("   ")).toBe(
      "Email or username is required.",
    );
    expect(validateLoginIdentifier("buyer")).toBeNull();
  });
});

describe("mock auth backend", () => {
  beforeEach(() => {
    localStorage.clear();
    resetMockUsers();
  });

  it("registers a new buyer and returns a usable token", async () => {
    const res = await mockRegister({
      email: "new@example.com",
      username: "newbie",
      password: "Valid1234",
    });
    expect(res.user.roles).toEqual(["buyer"]);
    const me = await mockMe(res.accessToken);
    expect(me.email).toBe("new@example.com");
  });

  it("rejects duplicate email / username", async () => {
    await expect(
      mockRegister({
        email: "buyer@gons.test",
        username: "unique-name",
        password: "Valid1234",
      }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      mockRegister({
        email: "unique@example.com",
        username: "buyer",
        password: "Valid1234",
      }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("logs in seeded users and rejects bad credentials generically", async () => {
    const res = await mockLogin("artist@gons.test", "Artist1234");
    expect(res.user.roles).toContain("artist");
    await expect(mockLogin("artist@gons.test", "wrong")).rejects.toMatchObject({
      status: 401,
    });
  });

  it("rejects expired tokens", async () => {
    const { makeMockToken } = await import("@/mocks/authMock");
    const expired = makeMockToken("u-buyer", -1000);
    await expect(mockMe(expired)).rejects.toMatchObject({ status: 401 });
  });
});
