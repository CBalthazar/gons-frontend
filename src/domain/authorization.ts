import type { Role, User } from "@/types/auth";

type RoleHolder = Pick<User, "roles"> | null | undefined;

export function hasRole(user: RoleHolder, ...required: Role[]): boolean {
  if (!user) return false;
  return required.some((r) => user.roles.includes(r));
}

export function hasAllRoles(user: RoleHolder, ...required: Role[]): boolean {
  if (!user) return false;
  return required.every((r) => user.roles.includes(r));
}

/** Sellers (and admins) can upload models. */
export function canUpload(user: RoleHolder): boolean {
  return hasRole(user, "seller", "admin");
}

/** Moderators (and admins) can access moderation. */
export function canModerate(user: RoleHolder): boolean {
  return hasRole(user, "moderator", "admin");
}
