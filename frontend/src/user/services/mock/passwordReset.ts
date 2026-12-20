import type { ForgotPasswordResponse } from '../../types';

const RESETS_KEY = 'circlo_mock_password_resets_v1';
const PASSWORDS_KEY = 'circlo_mock_passwords_v1';
const LIFETIME = 15 * 60 * 1000;

interface ResetRecord {
  token: string;
  userId: string;
  expiresAt: number;
  used: boolean;
}
interface PasswordRecord {
  userId: string;
  salt: string;
  digest: string;
}
export type ResetPasswordState =
  'valid' | 'missing' | 'invalid' | 'expired' | 'used' | 'unavailable';

function readRecords<T>(key: string, valid: (record: T) => boolean): T[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(value) ? value.filter(record => record && valid(record)) : [];
  } catch {
    return [];
  }
}
const resets = () =>
  readRecords<ResetRecord>(
    RESETS_KEY,
    record =>
      typeof record.token === 'string' &&
      typeof record.userId === 'string' &&
      typeof record.expiresAt === 'number' &&
      typeof record.used === 'boolean'
  );
const passwords = () =>
  readRecords<PasswordRecord>(
    PASSWORDS_KEY,
    record =>
      typeof record.userId === 'string' &&
      typeof record.salt === 'string' &&
      typeof record.digest === 'string'
  );
const randomValue = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(24)), byte =>
    byte.toString(16).padStart(2, '0')
  ).join('');

function saveRecords(key: string, records: unknown[]) {
  try {
    localStorage.setItem(key, JSON.stringify(records));
  } catch {
    throw {
      status: 400,
      message: 'Could not save this demo action. Allow browser storage and try again.',
    };
  }
}

async function digestPassword(password: string, salt: string) {
  if (!crypto.subtle)
    throw { status: 400, message: 'Open the app on localhost or HTTPS to update your password.' };
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`${salt}:${password}`)
  );
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function matchesMockPassword(userId: string, password: string) {
  const record = passwords().find(item => item.userId === userId);
  // Preserve the existing prototype login until an account changes its password.
  return !record || record.digest === (await digestPassword(password, record.salt));
}

export function createMockReset(userId?: string): ForgotPasswordResponse {
  const message = 'If this account exists, password reset instructions are available.';
  if (!userId) return { message };
  const record: ResetRecord = {
    token: randomValue(),
    userId,
    expiresAt: Date.now() + LIFETIME,
    used: false,
  };
  saveRecords(RESETS_KEY, [
    ...resets().filter(item => item.userId !== userId && item.expiresAt > Date.now()),
    record,
  ]);
  return { message, resetToken: record.token, expiresAt: record.expiresAt };
}

export function mockResetState(token: string): { state: ResetPasswordState; expiresAt?: number } {
  if (!token) return { state: 'missing' };
  const record = resets().find(item => item.token === token);
  if (!record) return { state: 'invalid' };
  if (record.used) return { state: 'used' };
  if (record.expiresAt <= Date.now()) return { state: 'expired' };
  return { state: 'valid', expiresAt: record.expiresAt };
}

export async function resetMockPassword(token: string, password: string) {
  if (password.length < 6)
    throw { status: 400, message: 'Use a password with at least 6 characters.' };
  if (mockResetState(token).state !== 'valid')
    throw {
      status: 400,
      message: 'This reset link has expired or was already used. Request a new link.',
    };
  const record = resets().find(item => item.token === token)!;
  const salt = randomValue();
  const digest = await digestPassword(password, salt);
  // Recheck after hashing so a newer request or another submission invalidates this link.
  if (mockResetState(token).state !== 'valid')
    throw { status: 400, message: 'This reset link is no longer available. Request a new link.' };
  const previous = localStorage.getItem(PASSWORDS_KEY);
  saveRecords(PASSWORDS_KEY, [
    ...passwords().filter(item => item.userId !== record.userId),
    { userId: record.userId, salt, digest },
  ]);
  try {
    saveRecords(
      RESETS_KEY,
      resets().map(item => (item.token === token ? { ...item, used: true } : item))
    );
  } catch (error) {
    if (previous === null) localStorage.removeItem(PASSWORDS_KEY);
    else localStorage.setItem(PASSWORDS_KEY, previous);
    throw error;
  }
  return { message: 'Your password has been updated.' };
}
