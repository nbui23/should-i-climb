/** The expiry time in a signing profile, which is a plist inside a binary signature. Null if there is none. */
export function profileExpiry(profile: Uint8Array): number | null {
  const text = Array.from(profile, (byte) => String.fromCharCode(byte)).join('');
  const date = text.match(/<key>ExpirationDate<\/key>\s*<date>([^<]+)<\/date>/)?.[1];
  return (date && Date.parse(date)) || null;
}
