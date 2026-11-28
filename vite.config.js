import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

function verifyClientKey(key, variable) {
  if (!key || ['your-anon-key', 'your-local-anon-key'].includes(key)) {
    throw new Error(`Set ${variable} to a public Supabase client key.`)
  }
  let role
  try {
    role = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role
  } catch {
    // Publishable keys are opaque values.
  }
  if (key.startsWith('sb_secret_') || role === 'service_role') {
    throw new Error(`${variable} must be a public Supabase client key.`)
  }
}

export default defineConfig(({ command, mode, isPreview }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const development = command === 'serve' && !isPreview
  if (development) {
    const { VITE_LOCAL_SUPABASE_URL: url, VITE_LOCAL_SUPABASE_ANON_KEY: key } = env
    let endpoint
    try {
      endpoint = new URL(url)
    } catch {
      throw new Error('Set VITE_LOCAL_SUPABASE_URL to a loopback Supabase endpoint.')
    }
    if (!['http:', 'https:'].includes(endpoint.protocol) ||
        !['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname) ||
        endpoint.username || endpoint.password) {
      throw new Error('The development server requires a loopback Supabase endpoint.')
    }
    verifyClientKey(key?.trim(), 'VITE_LOCAL_SUPABASE_ANON_KEY')
    return {
      envPrefix: 'VITE_LOCAL_',
      define: {
        'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(endpoint.href),
        'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(key.trim()),
      },
      plugins: [react()],
    }
  }

  if (isPreview) return { plugins: [react()] }

  let endpoint
  try {
    endpoint = new URL(env.VITE_SUPABASE_URL?.trim())
  } catch {
    throw new Error('Set VITE_SUPABASE_URL to the Supabase API endpoint before building.')
  }
  if (!['http:', 'https:'].includes(endpoint.protocol) ||
      endpoint.hostname === 'your-project.supabase.co' || endpoint.username || endpoint.password) {
    throw new Error('Set VITE_SUPABASE_URL to the Supabase API endpoint before building.')
  }
  const key = env.VITE_SUPABASE_ANON_KEY?.trim()
  verifyClientKey(key, 'VITE_SUPABASE_ANON_KEY')
  return {
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(endpoint.href),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(key),
    },
    plugins: [react()],
  }
})
