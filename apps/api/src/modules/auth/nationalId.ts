import { createHmac } from 'node:crypto';

export function hashNationalId(nationalId: string, secret: string) {
  return createHmac('sha256', secret).update(`ruya:national-id:v1:${nationalId}`).digest('hex');
}

export function isDuplicateNationalIdError(error: unknown): boolean {
  if (
    typeof error !== 'object' ||
    error === null ||
    !('code' in error) ||
    error.code !== 11000 ||
    !('keyPattern' in error)
  ) {
    return false;
  }
  const keyPattern = error.keyPattern;
  return typeof keyPattern === 'object' && keyPattern !== null && 'nationalIdHash' in keyPattern;
}
