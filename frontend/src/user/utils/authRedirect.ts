import { isAdmin, landingPage } from '../../shared/auth/roles';
import type { User } from '../types';

export function loginDestination(role: User['role'] | undefined, state: unknown): string {
  const from = state && typeof state === 'object' && 'from' in state ? state.from : undefined;
  if (
    typeof from !== 'string' ||
    !from.startsWith('/') ||
    from.startsWith('//') ||
    from.includes('\\') ||
    /^\/(login|register|forgot-password|reset-password)(?:[/?#]|$)/.test(from) ||
    (!isAdmin(role) && /^\/admin(?:[/?#]|$)/.test(from))
  ) {
    return landingPage(role);
  }
  return from;
}
