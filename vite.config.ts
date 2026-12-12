import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // While developing, the admin asks its OWN address for /api/v1 and /uploads, and this server forwards them to the backend
  // named in VITE_API_BASE_URL (the same thing vercel.json does for the deployed admin). That keeps the sign-in cookie
  // first-party, so the session survives a refresh. Called straight, a backend on another site (https://…vercel.app)
  // sets a third-party cookie, which most browsers refuse, and the admin would fall back to the login screen on every refresh.
  const env = loadEnv(mode, process.cwd(), '')
  const raw = (env.VITE_API_BASE_URL ?? '').trim().replace(/\/api\/v1\/?$/i, '').replace(/\/+$/, '')
  const target = !raw ? 'http://localhost:5000' : /^https?:\/\//i.test(raw) ? raw : `https://${raw}`

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        // The admin's own way in while developing. On this computer the website (localhost:3000) and the admin share every
        // cookie, as a browser does not keep cookies apart by port, so signing in on the website used to sign the admin in
        // as that person too ("Access restricted"). Here the admin's sign-in cookie is kept under /admin-api instead.
        '/admin-api': {
          target,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/admin-api/, '/api'),
          cookiePathRewrite: { '/api/v1/auth': '/admin-api/v1/auth' },
        },
        '/api': { target, changeOrigin: true },
        '/uploads': { target, changeOrigin: true },
      },
    },
  }
})
