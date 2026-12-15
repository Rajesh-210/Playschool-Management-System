export const PASSWORD_REQUIREMENTS_TEXT =
  "Password must be at least 8 characters and include at least one alphabet (A-Z/a-z), one digit (0-9), and one special character (e.g. @, #, $, %, &).";

export interface PasswordChecks {
  minLength: boolean;
  hasLetter: boolean;
  hasDigit: boolean;
  hasSpecial: boolean;
}

export function getPasswordChecks(password: string): PasswordChecks {
  return {
    minLength: password.length >= 8,
    hasLetter: /[A-Za-z]/.test(password),
    hasDigit: /[0-9]/.test(password),
    hasSpecial: /[^A-Za-z0-9\s]/.test(password),
  };
}

export function validatePassword(password: string): string | null {
  const c = getPasswordChecks(password);
  if (!c.minLength || !c.hasLetter || !c.hasDigit || !c.hasSpecial) {
    return PASSWORD_REQUIREMENTS_TEXT;
  }
  return null;
}

export function validateAlphaPickup(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || !/^[A-Za-z ]+$/.test(trimmed)) {
    return "Authorized Pickup must contain only alphabetic characters (e.g. Mother, Father, Brother, Sister).";
  }
  return null;
}

export function validateTenDigitPhone(value: string): string | null {
  if (!/^\d{10}$/.test(value.trim())) {
    return "Phone number must contain exactly 10 digits (numbers only).";
  }
  return null;
}

export function validateAlphaName(value: string, label = "Contact Name"): string | null {
  const trimmed = value.trim();
  if (trimmed.length < 2 || !/^[A-Za-z .]+$/.test(trimmed)) {
    return `${label} must contain only alphabetic characters (no digits or symbols).`;
  }
  return null;
}
