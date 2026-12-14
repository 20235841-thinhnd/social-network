export function isAdmin(role?: string) {
  return role?.toLowerCase() === 'admin';
}

export function landingPage(role?: string) {
  return isAdmin(role) ? '/admin' : '/';
}
