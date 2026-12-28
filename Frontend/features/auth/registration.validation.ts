interface RegistrationInput {
  email: string;
  password: string;
}

interface RegistrationPolicy {
  minPasswordLength?: number;
}

type RegistrationValidation =
  | { valid: true; input: RegistrationInput }
  | { valid: false; errors: Partial<Record<keyof RegistrationInput, string>> };

// Uses the same email syntax as an HTML email input.
const emailPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i;

export function validateRegistration(
  { email, password }: RegistrationInput,
  { minPasswordLength }: RegistrationPolicy = {},
): RegistrationValidation {
  const cleanEmail = email.trim();
  const errors: Partial<Record<keyof RegistrationInput, string>> = {};

  if (!cleanEmail) {
    errors.email = "ایمیل را وارد کنید.";
  } else if (!emailPattern.test(cleanEmail)) {
    errors.email = "نشانی ایمیل معتبر وارد کنید.";
  }

  if (!password) {
    errors.password = "گذرواژه را وارد کنید.";
  } else if (minPasswordLength !== undefined && Array.from(password).length < minPasswordLength) {
    errors.password = `گذرواژه باید دست‌کم ${minPasswordLength.toLocaleString("fa-IR")} نویسه داشته باشد.`;
  }

  if (errors.email || errors.password) return { valid: false, errors };
  return { valid: true, input: { email: cleanEmail, password } };
}
