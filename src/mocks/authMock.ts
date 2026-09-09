/**
 * Mock auth backend (dev / no-backend mode).
 *
 * Implements the same contract the future real backend must follow:
 *   POST /auth/register, POST /auth/login, GET /auth/me, POST /auth/logout
 *
 * Storage: localStorage (fake user table + password hashes).
 * WARNING: password hashing here is NOT secure — mock only.
 * The real backend must use argon2/bcrypt server-side and httpOnly cookies.
 */
import type { AuthResponse, RegisterPayload, User } from "@/types/auth";

const USERS_KEY = "gons.mock.users";
const LATENCY_MS = 350;
const TOKEN_TTL_MS = 15 * 60 * 1000; // 15 min, mirrors future access-token TTL

interface MockUserRow extends User {
  passwordHash: string;
}

function delay(ms = LATENCY_MS): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Toy hash — mock only, do NOT reuse in production. */
function mockHash(input: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16) + (h1 >>> 0).toString(16);
}

function b64url(obj: unknown): string {
  return btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function makeMockToken(userId: string, ttlMs = TOKEN_TTL_MS): string {
  const payload = { sub: userId, exp: Date.now() + ttlMs, iss: "gons-mock" };
  return `${b64url({ alg: "none", typ: "JWT" })}.${b64url(payload)}.mock-signature`;
}

export function parseMockToken(token: string): { sub: string; exp: number } | null {
  try {
    const parts = token.split(".");
    const payload = parts[1];
    if (!payload) return null;
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const data = JSON.parse(json) as { sub: string; exp: number };
    if (!data.sub || !data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function readUsers(): MockUserRow[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (raw) return JSON.parse(raw) as MockUserRow[];
  } catch {
    // corrupted storage -> reseed below
  }
  return [];
}

function writeUsers(rows: MockUserRow[]): void {
  localStorage.setItem(USERS_KEY, JSON.stringify(rows));
}

function toPublic(row: MockUserRow): User {
  const { passwordHash: _omit, ...user } = row;
  return user;
}

function seedIfEmpty(): void {
  if (readUsers().length > 0) return;
  const now = new Date().toISOString();
  const seeds: Array<Omit<MockUserRow, "passwordHash"> & { password: string }> = [
    {
      id: "u-buyer",
      email: "buyer@gons.test",
      username: "buyer",
      roles: ["buyer"],
      createdAt: now,
      password: "Buyer1234",
    },
    {
      id: "u-seller",
      email: "seller@gons.test",
      username: "seller",
      roles: ["buyer", "seller"],
      createdAt: now,
      password: "Seller1234",
    },
    {
      id: "u-mod",
      email: "mod@gons.test",
      username: "moderator",
      roles: ["buyer", "moderator"],
      createdAt: now,
      password: "Mod12345",
    },
    {
      id: "u-admin",
      email: "admin@gons.test",
      username: "admin",
      roles: ["buyer", "seller", "moderator", "admin"],
      createdAt: now,
      password: "Admin1234",
    },
  ];
  writeUsers(
    seeds.map(({ password, ...u }) => ({ ...u, passwordHash: mockHash(password.toLowerCase() + "::" + password) })),
  );
}

export function resetMockUsers(): void {
  localStorage.removeItem(USERS_KEY);
  seedIfEmpty();
}

function hashPassword(password: string): string {
  return mockHash(password.toLowerCase() + "::" + password);
}

export interface MockAuthError extends Error {
  status: number;
}

function mockError(status: number, message: string): MockAuthError {
  const err = new Error(message) as MockAuthError;
  err.status = status;
  return err;
}

export async function mockRegister(payload: RegisterPayload): Promise<AuthResponse> {
  seedIfEmpty();
  await delay();
  const email = payload.email.trim().toLowerCase();
  const username = payload.username.trim();
  const rows = readUsers();

  if (rows.some((u) => u.email.toLowerCase() === email)) {
    throw mockError(409, "An account with this email already exists.");
  }
  if (rows.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
    throw mockError(409, "This username is already taken.");
  }

  const row: MockUserRow = {
    id: `u-${Date.now().toString(36)}`,
    email,
    username,
    roles: ["buyer"], // new accounts start as buyers; seller upgrade is a later flow
    createdAt: new Date().toISOString(),
    passwordHash: hashPassword(payload.password),
  };
  rows.push(row);
  writeUsers(rows);
  return { user: toPublic(row), accessToken: makeMockToken(row.id) };
}

export async function mockLogin(identifier: string, password: string): Promise<AuthResponse> {
  seedIfEmpty();
  await delay();
  const id = identifier.trim().toLowerCase();
  const rows = readUsers();
  const row = rows.find(
    (u) => u.email.toLowerCase() === id || u.username.toLowerCase() === id,
  );
  // Generic message on purpose: do not reveal whether the identifier exists.
  if (!row || row.passwordHash !== hashPassword(password)) {
    throw mockError(401, "Invalid credentials.");
  }
  return { user: toPublic(row), accessToken: makeMockToken(row.id) };
}

export async function mockMe(token: string): Promise<User> {
  seedIfEmpty();
  await delay(150);
  const parsed = parseMockToken(token);
  if (!parsed || parsed.exp < Date.now()) {
    throw mockError(401, "Session expired. Please log in again.");
  }
  const row = readUsers().find((u) => u.id === parsed.sub);
  if (!row) throw mockError(401, "Session invalid. Please log in again.");
  return toPublic(row);
}
