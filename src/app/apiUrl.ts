export function apiBaseUrl(configured: string | undefined, development: boolean) {
  // The dev prefix belongs to Vite, not to Nest. Production's existing default is unchanged.
  const value = configured?.trim();
  if (value) return value.replace(/\/+$/, '');
  return development ? '/api' : 'http://localhost:3000';
}
