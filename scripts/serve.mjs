// 개발용 정적 서버. 배포할 때는 쓰지 않는다.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const port = Number(process.env.PORT) || 5173
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
}
const headers = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Permissions-Policy': 'microphone=(self)', 'Cache-Control': 'no-store',
  'Content-Security-Policy': "script-src 'self'; object-src 'none'; base-uri 'self'",
}

createServer(async (req, res) => {
  const fail = (code, text) => { res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(text) }
  if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405, '허용하지 않는 요청이에요.')
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    let file = resolve(root, '.' + path)
    // 폴더 밖의 파일과 숨김 파일(.git 등)은 내보내지 않는다.
    if ((file !== root && !file.startsWith(root + sep)) || path.includes('\0') || path.split(/[\\/]/).some(p => p.startsWith('.'))) return fail(403, '열 수 없는 주소예요.')
    if ((await stat(file)).isDirectory()) file = resolve(file, 'index.html')
    const body = await readFile(file)
    res.writeHead(200, { ...headers, 'Content-Type': types[extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': body.length })
    res.end(req.method === 'HEAD' ? undefined : body)
  } catch (e) {
    fail(e instanceof URIError ? 400 : 404, '파일을 찾을 수 없어요.')
  }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`))
