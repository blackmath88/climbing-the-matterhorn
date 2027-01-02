import { createHash } from 'node:crypto';

/**
 * Derive a deterministic, opaque 8-character hex file ID from an internal case key.
 * Neither the filename nor any PDF metadata exposes the condition, pair, or pass/fail label.
 */
export function makeOpaqueId(internalKey) {
  return createHash('sha256')
    .update('pdf-tests-fresh-v1::' + internalKey)
    .digest('hex')
    .slice(0, 8);
}

export function sha256Hex(buf) {
  return createHash('sha256').update(buf).digest('hex');
}
