export function isValidEmail(email: string): boolean {
  const value = email.trim();
  // Pragmatic RFC-5322 subset: enough for client-side UX, server re-validates.
  return /^[^\s@]{1,50}@[^\s@]{1,50}\.[^\s@]{2,}$/.test(value);
}

export function validatePassword(password: string): string | null {
  if (!password) return "Password is required.";
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (!/[A-Z]/.test(password))
    return "Password must contain an uppercase letter.";
  if (!/[a-z]/.test(password))
    return "Password must contain a lowercase letter.";
  if (!/\d/.test(password)) return "Password must contain a digit.";
  return null;
}

export function validateUsername(username: string): string | null {
  const value = username.trim();
  if (!value) return "Username is required.";
  if (value.length < 3) return "Username must be at least 3 characters.";
  if (value.length > 30) return "Username must be at most 30 characters.";
  if (!/^[a-zA-Z0-9._-]+$/.test(value))
    return "Username may only contain letters, numbers, dots, underscores and dashes.";
  return null;
}

export function validateLoginIdentifier(identifier: string): string | null {
  if (!identifier.trim()) return "Email or username is required.";
  return null;
}
