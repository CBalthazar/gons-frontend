export type Role = "buyer" | "seller" | "moderator" | "admin";

export interface User {
  id: string;
  email: string;
  username: string;
  roles: Role[];
  avatarUrl?: string;
  createdAt: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
}

export interface LoginPayload {
  identifier: string; // email or username
  password: string;
}

export interface RegisterPayload {
  email: string;
  username: string;
  password: string;
}

export const ALL_ROLES: Role[] = ["buyer", "seller", "moderator", "admin"];

