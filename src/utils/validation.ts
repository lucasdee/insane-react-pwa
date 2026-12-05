// Client-side checks that mirror the API's validation rules, so most mistakes are
// caught before a request. The API still validates everything; its 422 messages
// are shown the same way (see fieldErrors in api/errors.ts).

/** Field name to message, for the invalid fields only. */
export type FieldErrors<K extends string = string> = Partial<Record<K, string>>;

/** bcrypt, which the API hashes passwords with, only uses the first 72 bytes. */
export const MAX_PASSWORD_BYTES = 72;

/** The API's email pattern. */
const EMAIL_PATTERN = /^(.+)@(.+)\.(.+)$/;

const byteLength = (value: string) => new TextEncoder().encode(value).length;

/**
 * The API stores usernames in Unicode NFC and checks the length of that form, which can
 * differ from what was typed: 'e' plus a combining accent becomes one 'é'.
 */
export const validateUsername = (username: string): string | undefined => {
  const { length } = username.normalize('NFC');
  if (length < 3) return 'Please provide a username that is at least 3 characters long';
  if (length > 64) return 'Please provide a username that is at most 64 characters long';
};

export const validatePassword = (password: string): string | undefined => {
  if (password.length < 6) return 'Please provide a password that is at least 6 characters long';
  if (password.length > 72) return 'Please provide a password that is at most 72 characters long';
  if (byteLength(password) > MAX_PASSWORD_BYTES) {
    return 'Please provide a shorter password. It can be at most 72 bytes, and characters such as accented letters or emoji take more than one byte';
  }
};

/**
 * The API stores email addresses lowercased in Unicode NFC and checks the length of that
 * form, which can be longer than what was typed: 'İ' lowercases to 'i' plus a combining dot.
 */
export const validateEmail = (email: string): string | undefined => {
  if (!EMAIL_PATTERN.test(email)) return 'Please provide a valid email address';
  if (email.normalize('NFC').toLowerCase().length > 128) {
    return 'Please provide an email address that is at most 128 characters long';
  }
};

export const validateDisplayName = (displayName: string): string | undefined => {
  if (displayName.length > 64) {
    return 'Please provide a display name that is at most 64 characters long';
  }
};

/** Drops the fields without an error. */
const compact = <K extends string>(errors: Record<K, string | undefined>): FieldErrors<K> =>
  Object.fromEntries(Object.entries(errors).filter(([, message]) => message)) as FieldErrors<K>;

export const hasErrors = (errors: object) => Object.keys(errors).length > 0;

export type LoginValues = { username: string; password: string };

/** Login only needs both fields filled in; the API decides whether they are right. */
export const validateLogin = ({ username, password }: LoginValues) =>
  compact<keyof LoginValues>({
    username: username ? undefined : 'Please enter your username',
    password: password ? undefined : 'Please enter your password',
  });

export type RegisterValues = {
  username: string;
  email: string;
  displayName: string;
  password: string;
  confirmPassword: string;
};

export const validateRegister = (values: RegisterValues) =>
  compact<keyof RegisterValues>({
    username: validateUsername(values.username),
    email: validateEmail(values.email),
    displayName: validateDisplayName(values.displayName),
    password: validatePassword(values.password),
    confirmPassword:
      values.confirmPassword === values.password ? undefined : 'The passwords do not match',
  });

/** The API's limits on item titles and content, in UTF-16 code units (JavaScript string length). */
export const MAX_TITLE_LENGTH = 128;
export const MAX_CONTENT_LENGTH = 10000;

// Titles and content are saved trimmed, so the trimmed text is what has to fit the limits.

export const validateTitle = (title: string): string | undefined => {
  const { length } = title.trim();
  if (length < 3) return 'Please provide a title that is at least 3 characters long';
  if (length > MAX_TITLE_LENGTH) {
    return `Please provide a title that is at most ${MAX_TITLE_LENGTH} characters long`;
  }
};

export const validateContent = (content: string): string | undefined => {
  const { length } = content.trim();
  if (length < 3) return 'Please provide content that is at least 3 characters long';
  if (length > MAX_CONTENT_LENGTH) {
    return `Please provide content that is at most ${MAX_CONTENT_LENGTH} characters long`;
  }
};

export type ItemValues = { title: string; content: string };

export const validateItem = (values: ItemValues) =>
  compact<keyof ItemValues>({
    title: validateTitle(values.title),
    content: validateContent(values.content),
  });
