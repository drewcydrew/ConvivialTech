import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import type { Connect, Plugin } from 'vite'

const root = import.meta.dirname
const partial = (name: string) => readFileSync(resolve(root, 'src/partials', `${name}.html`), 'utf8')

/**
 * Builds each page from shared pieces. `<!--name-->` in a page is replaced by src/partials/name.html, `{{year}}` by
 * the build year, and the nav link matching the page's `<html data-page>` is marked as current.
 */
function sharedPartials(): Plugin {
  return {
    name: 'shared-partials',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        let out = html.replace('<!--contact-->', partial('contact')).replace(/<!--(head|header|contact|form|footer)-->/g, (_match, name: string) => partial(name))
        const page = /<html[^>]*\sdata-page="([a-z0-9-]+)"/.exec(out)?.[1]
        if (page) out = out.replace(`data-nav="${page}"`, `data-nav="${page}" aria-current="page"`)
        return out.replaceAll('{{year}}', String(new Date().getFullYear()))
      },
    },
  }
}

/** The redirect rules in render.yaml, so the local preview answers old addresses the way the deployed site does. */
function renderRedirects(): Map<string, string> {
  const rules = readFileSync(resolve(root, 'render.yaml'), 'utf8').matchAll(/type:\s*redirect,\s*source:\s*(\S+?),\s*destination:\s*(\S+)\s*\}/g)
  return new Map([...rules].map(rule => [rule[1], rule[2]]))
}

function redirects(): Connect.NextHandleFunction {
  const rules = renderRedirects()
  return (req, res, next) => {
    const destination = rules.get((req.url ?? '').split('?')[0])
    if (!destination) return next()
    res.statusCode = 301
    res.setHeader('Location', destination)
    res.end()
  }
}

/**
 * Serve /team from team/index.html without a redirect, the way the Render static host does. `dir` is where the
 * pages live: the project root in development, the build output in preview.
 */
function directoryIndex(dir: string, notFoundPage = false): Connect.NextHandleFunction {
  return (req, res, next) => {
    const [path, query] = (req.url ?? '').split('?')
    if (path.startsWith('/') && !path.endsWith('/') && !/\.[a-z0-9]+$/i.test(path)) {
      let relative = ''
      try { relative = decodeURIComponent(path.slice(1)) } catch { /* leave malformed URLs alone */ }
      if (relative && !relative.includes('..') && !relative.startsWith('@')) {
        if (existsSync(resolve(dir, relative, 'index.html'))) {
          req.url = `${path}/index.html${query ? `?${query}` : ''}`
        } else if (notFoundPage && existsSync(resolve(dir, '404.html'))) {
          // Unknown addresses get 404.html with a 404 status, as on the static host.
          res.statusCode = 404
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(readFileSync(resolve(dir, '404.html')))
          return
        }
      }
    }
    next()
  }
}

export default defineConfig({
  appType: 'mpa',
  build: {
    rollupOptions: {
      input: {
        home: resolve(root, 'index.html'),
        trydemo: resolve(root, 'trydemo/index.html'),
        team: resolve(root, 'team/index.html'),
        privacypolicy: resolve(root, 'privacypolicy/index.html'),
        gettingstarted: resolve(root, 'gettingstarted/index.html'),
        showcase: resolve(root, 'showcase/index.html'),
        notFound: resolve(root, '404.html'),
      },
    },
  },
  plugins: [
    sharedPartials(),
    {
      name: 'static-host-directory-index',
      configureServer(server) {
        server.middlewares.use(directoryIndex(server.config.root))
      },
      configurePreviewServer(server) {
        server.middlewares.use(redirects())
        server.middlewares.use(directoryIndex(resolve(server.config.root, server.config.build.outDir), true))
      },
    },
  ],
})
