/* Local preview server — bun scripts/serve.ts
 *
 * Bun is the runtime Freebuff Desktop already ships; there are no packages
 * involved. Bind to loopback on purpose: this is a preview, not a host.
 */
const root = new URL('..', import.meta.url).pathname
const port = Number(process.argv[2] || process.env.CODEQUEST_PORT || 4321)

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
}

function resolve(pathname: string): string | null {
  const clean = decodeURIComponent(pathname.split('?')[0])
  if (clean.includes('..')) return null
  const relative = clean === '/' ? 'index.html' : clean.replace(/^\/+/, '')
  return `${root}${relative}`
}

const server = Bun.serve({
  hostname: '127.0.0.1',
  port,
  async fetch(request) {
    const url = new URL(request.url)
    let file = resolve(url.pathname)
    if (!file) return new Response('Not found', { status: 404 })

    let blob = Bun.file(file)
    if (!(await blob.exists())) {
      // Unknown paths fall back to the app shell, mirroring the native shells.
      file = `${root}index.html`
      blob = Bun.file(file)
      if (!(await blob.exists())) return new Response('Not found', { status: 404 })
    }

    const extension = file.slice(file.lastIndexOf('.'))
    return new Response(blob, {
      headers: {
        'Content-Type': types[extension] || 'application/octet-stream',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  },
})

console.log(`CodeQuest preview: http://127.0.0.1:${server.port}/`)
