/** Mirrors the server-side rules so users get instant feedback; the API validates again. */
export const AuthConstraints = {
  fullNameMaxLength: 100,
  emailMaxLength: 256,
  passwordMinLength: 8,
  passwordMaxLength: 128,
} as const;
