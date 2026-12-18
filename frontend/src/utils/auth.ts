export const DEMO_OPERATOR_PASSCODE = 'aegis-sim-2026';

export async function digestCredential(secret: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const bytes = new TextEncoder().encode(secret);
      const hashBuffer = await crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback below when subtle crypto is unavailable in non-secure contexts
  }
  return `plain:${secret}`;
}

export async function verifyCredential(
  secret: string,
  storedDigest?: string
): Promise<boolean> {
  if (!storedDigest) {
    return secret === DEMO_OPERATOR_PASSCODE;
  }
  const computed = await digestCredential(secret);
  return computed === storedDigest || storedDigest === `plain:${secret}`;
}
