import { createServer } from 'node:http'
import { once } from 'node:events'
import { strict as assert } from 'node:assert'
import { clockHash, gameHTML, hash, read } from './base.mjs'
import B from '../../docs/invasion.bot.js'
import { installScenario } from './scenario.mjs'

// Serve the pinned bytes, even from a checkout where #24 has advanced.
export async function server(html = gameHTML()) {
  const page = Buffer.from(html)
  const http = createServer((req, res) => {
    if (req.url !== '/') return res.writeHead(404).end()
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': page.length })
    res.end(page)
  })
  http.listen(0, '127.0.0.1')
  await once(http, 'listening')
  return { url: 'http://127.0.0.1:' + http.address().port + '/', close: () => http.close() }
}

export const launch = B.launch
export async function withPage(browser, url, test) {
  assert.equal(hash(read('../../docs/invasion.bot.js')), clockHash)
  const before = new Set(browser.contexts())
  try {
    const page = await B.open(browser, url)
    await page.evaluate(installScenario)
    const value = await test(page)
    assert.deepEqual(page.logs.filter(t => t.startsWith('pageerror:')), [])
    return value
  } finally {
    // One browser per lane, one independent context per job (also after goto errors).
    for (const ctx of browser.contexts()) if (!before.has(ctx)) await ctx.close()
  }
}
