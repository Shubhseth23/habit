import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(projectRoot, 'dist')
const port = Number.parseInt(process.env.PORT ?? '4173', 10) || 4173
const host = process.env.HOST || '0.0.0.0'
const mime = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.webmanifest', 'application/manifest+json; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.png', 'image/png'],
  ['.ico', 'image/x-icon'],
  ['.woff2', 'font/woff2'],
])
const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Content-Security-Policy': "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'",
}

function isInsideRoot(filename) {
  return filename === root || filename.startsWith(`${root}${path.sep}`)
}

function cacheControl(filename) {
  if (filename.includes(`${path.sep}assets${path.sep}`)) return 'public, max-age=31536000, immutable'
  return 'no-cache'
}

const server = createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method ?? '')) {
    response.writeHead(405, { ...securityHeaders, Allow: 'GET, HEAD' }).end('Method not allowed')
    return
  }

  let pathname
  try {
    pathname = decodeURIComponent(new URL(request.url ?? '/', `http://${request.headers.host || 'localhost'}`).pathname)
  } catch {
    response.writeHead(400, { ...securityHeaders, 'Content-Type': 'text/plain; charset=utf-8' }).end('Bad request')
    return
  }

  const requestedFile = path.resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`)
  if (!isInsideRoot(requestedFile)) {
    response.writeHead(403, { ...securityHeaders, 'Content-Type': 'text/plain; charset=utf-8' }).end('Forbidden')
    return
  }

  let filename = requestedFile
  try {
    const info = await stat(filename)
    if (!info.isFile()) throw new Error('Not a file')
  } catch {
    const acceptsHtml = request.headers.accept?.includes('text/html')
    if (!acceptsHtml || pathname.includes('.')) {
      response.writeHead(404, { ...securityHeaders, 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found')
      return
    }
    filename = path.join(root, 'index.html')
  }

  try {
    const body = await readFile(filename)
    response.writeHead(200, {
      ...securityHeaders,
      'Content-Type': mime.get(path.extname(filename)) ?? 'application/octet-stream',
      'Content-Length': body.length,
      'Cache-Control': cacheControl(filename),
    })
    if (request.method === 'HEAD') response.end()
    else response.end(body)
  } catch {
    response.writeHead(500, { ...securityHeaders, 'Content-Type': 'text/plain; charset=utf-8' }).end('Unable to read the requested file')
  }
})

server.listen(port, host, () => {
  console.log(`Mosslight is ready at http://${host}:${port}`)
})
