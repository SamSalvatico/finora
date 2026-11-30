import { sha256 as digest } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
export const sha256 = (text: string): string => bytesToHex(digest(utf8ToBytes(text)));
let uuidSource = () => globalThis.crypto.randomUUID() as string;
/** Expo supplies its native secure UUID generator at application startup. */
export function configureRandomUUID(source: () => string) { uuidSource = source; }
export function randomUUID(): string { return uuidSource(); }
