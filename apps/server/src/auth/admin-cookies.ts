export const TRANSACTION_COOKIE = 'everdash_oauth';
export const ADMIN_COOKIE = 'everdash_admin';
export const TABLET_COOKIE = 'everdash_tablet';
export const TABLET_SESSION_HEADER = 'x-everdash-device';

// Cookie-safe token characters. Tablet sessions are dot-separated (deviceId.nonce.signature).
const OPAQUE = /^[A-Za-z0-9._-]+$/;
// 400 days (RFC 6265bis upper bound). Refreshed on launch so active tablets never expire.
export const TABLET_COOKIE_MAX_AGE = 34_560_000;
const UNIX_EPOCH_UTC = 'Thu, 01 Jan 1970 00:00:00 GMT';

function cookie(
  name: string,
  value: string,
  path: string,
  sameSite: 'Strict' | 'Lax' | null,
  secure: boolean,
  maxAge?: number,
  expires?: string,
): string {
  if (value && !OPAQUE.test(value)) {
    throw new Error('Invalid cookie value');
  }
  let result = `${name}=${value}; Path=${path}; HttpOnly`;
  if (sameSite) {
    result += `; SameSite=${sameSite}`;
  }
  if (maxAge !== undefined) {
    result += `; Max-Age=${maxAge}`;
  }
  if (expires !== undefined) {
    result += `; Expires=${expires}`;
  }
  if (secure) {
    result += '; Secure';
  }
  return result;
}

export function transactionCookie(value: string, secure: boolean): string {
  if (!value) {
    throw new Error('Invalid cookie value');
  }
  return cookie(TRANSACTION_COOKIE, value, '/api/manage/auth', 'Lax', secure, 600);
}

export function clearTransactionCookie(secure: boolean): string {
  return cookie(TRANSACTION_COOKIE, '', '/api/manage/auth', 'Lax', secure, 0);
}

export function adminCookie(value: string, secure: boolean): string {
  if (!value) {
    throw new Error('Invalid cookie value');
  }
  return cookie(ADMIN_COOKIE, value, '/api/manage', 'Strict', secure);
}

export function clearAdminCookie(secure: boolean): string {
  return cookie(ADMIN_COOKIE, '', '/api/manage', 'Strict', secure, 0);
}

/**
 * iOS 12 and macOS 10.14 Safari 12 ship WebKit SameSite bugs that can drop SameSite
 * cookies in standalone PWAs and XHR requests, so omit SameSite for those clients.
 * Modern browsers use Lax so Home Screen PWA launches keep the cookie while
 * cross-site mutations remain blocked by `requireMutationOrigin`.
 */
export function tabletSameSite(userAgent: string | undefined): 'Lax' | null {
  if (
    userAgent &&
    (/\bCPU (?:iPhone )?OS 12(?:_|\b)/i.test(userAgent) ||
      /\bMacintosh; Intel Mac OS X 10_14(?:_|\b).*\bVersion\/12\./i.test(userAgent))
  ) {
    return null;
  }
  return 'Lax';
}

export function tabletCookie(
  value: string,
  secure: boolean,
  sameSite: 'Lax' | null = 'Lax',
  now = Date.now(),
): string {
  if (!value) {
    throw new Error('Invalid cookie value');
  }
  const expires = new Date(now + TABLET_COOKIE_MAX_AGE * 1000).toUTCString();
  return cookie(TABLET_COOKIE, value, '/api', sameSite, secure, TABLET_COOKIE_MAX_AGE, expires);
}

export function clearTabletCookie(secure: boolean, sameSite: 'Lax' | null = 'Lax'): string {
  return cookie(TABLET_COOKIE, '', '/api', sameSite, secure, 0, UNIX_EPOCH_UTC);
}

export function readTabletSessionHeader(header: string | string[] | undefined): string | null {
  if (typeof header !== 'string') {
    return null;
  }
  const trimmed = header.trim();
  if (!trimmed || !OPAQUE.test(trimmed)) {
    return null;
  }
  return trimmed;
}

export function readCookie(header: string | undefined, name: string): string | null {
  if (!header) {
    return null;
  }
  let found: string | null = null;
  let seen = false;
  for (const part of header.split(';')) {
    const item = part.trim();
    const separator = item.indexOf('=');
    const key = separator === -1 ? item : item.slice(0, separator).trim();
    if (key !== name) {
      continue;
    }
    if (seen) {
      return null;
    }
    seen = true;
    const value = separator === -1 ? '' : item.slice(separator + 1);
    if (!OPAQUE.test(value)) {
      return null;
    }
    found = value;
  }
  return found;
}

export function resolveTabletSession(
  headers: {
    cookie?: string;
    [TABLET_SESSION_HEADER]?: string | string[];
  },
  isAuthorized: (session: string) => boolean,
): { session: string; fromCookie: boolean } | null {
  const cookieSession = readCookie(headers.cookie, TABLET_COOKIE);
  if (cookieSession && isAuthorized(cookieSession)) {
    return { session: cookieSession, fromCookie: true };
  }
  const headerSession = readTabletSessionHeader(headers[TABLET_SESSION_HEADER]);
  if (headerSession && isAuthorized(headerSession)) {
    return { session: headerSession, fromCookie: false };
  }
  return null;
}
