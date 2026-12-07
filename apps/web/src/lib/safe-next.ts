/** Only same-site relative paths are accepted as post-login redirects (no open redirects). */
export const safeNext = (n: string | undefined | null, fallback = '/app') => (n && n.startsWith('/') && !n.startsWith('//') && !n.includes('\\') ? n : fallback);
