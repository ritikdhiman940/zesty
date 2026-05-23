/**
 * Origins allowed for Express CORS and Socket.IO (keep in sync).
 * Set `CORS_ORIGINS=https://your-app.com,https://preview.vercel.app` in production.
 */
export function getAllowedOrigins() {
  const extra = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const defaults = [
    'http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175', 'http://localhost:5176',
    'http://localhost:3000', 'http://localhost:4173', 'http://localhost:3001',
    'http://127.0.0.1:5173', 'http://127.0.0.1:5174', 'http://127.0.0.1:5175', 'http://127.0.0.1:5176',
    'http://127.0.0.1:4173',
  ];
  return [...new Set([...defaults, ...extra])];
}
