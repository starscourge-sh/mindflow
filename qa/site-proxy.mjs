// A site out on the internet, answered on this Mac. The app is set to go out through a proxy, as a company's or a
// university's network has it, and that proxy is this server: so the walk also shows that what the app asks follows
// the Mac's proxy (src/main/outside.ts), and its guard still runs, the site's address being one on the internet.
// Only http:// sites: an https:// one would need its own certificate.
import { createServer } from 'node:http'

/**
 * `answer(url)` gives `{ status, type, body }`, or null for a site that does not answer at all. `hits()` is how many
 * times the site was asked. An ask for any other site gets no answer: a test never goes out.
 */
export async function siteBehindProxy(electron, site, answer) {
  let hits = 0
  const server = createServer(async (request, response) => {
    // Asked of a proxy, a request names the whole address.
    const url = URL.parse(request.url)
    const mine = url?.origin === site
    if (mine) hits += 1
    const got = mine ? await answer(url) : null
    if (!got) return request.socket.destroy()
    response.writeHead(got.status ?? 200, got.type ? { 'content-type': got.type } : {})
    response.end(got.body ?? '')
  })
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready))
  server.unref()
  await electron.evaluate(({ session }, port) => session.defaultSession.setProxy({ proxyRules: `http=127.0.0.1:${port}` }), server.address().port)
  return { hits: () => hits, close: () => (server.closeAllConnections(), server.close()) }
}
