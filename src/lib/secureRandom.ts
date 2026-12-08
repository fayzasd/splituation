import { getRandomBytes } from 'expo-crypto';

/** Cryptographically secure random bytes from the OS. */
export const secureRandomBytes = (count: number): Uint8Array => getRandomBytes(count);

/** Secure replacement for Math.random(): a number in [0, 1). */
export function secureRandom(): number {
  const b = getRandomBytes(4);
  return (b[0] * 2 ** 24 + b[1] * 2 ** 16 + b[2] * 2 ** 8 + b[3]) / 2 ** 32;
}
