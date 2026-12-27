const UUID_BYTES = 16;
const VERSION_INDEX = 6;
const VARIANT_INDEX = 8;

/**
 * A random UUID v4. crypto.randomUUID only exists on secure origins, so the app also works when
 * opened over plain HTTP on a local network.
 */
export function newId(): string {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  const bytes = crypto.getRandomValues(new Uint8Array(UUID_BYTES));
  bytes[VERSION_INDEX] = (bytes[VERSION_INDEX] & 0x0f) | 0x40;
  bytes[VARIANT_INDEX] = (bytes[VARIANT_INDEX] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
