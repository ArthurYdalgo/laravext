# Plan: documenting the PHP and Go backends in one set of docs

Working notes for adding Laravel for Go (`laravext-go`) to the Laravext docs. Not a docs page: it sits outside `docs/docs`, so Docusaurus doesn't publish it.

## Context

- Repos:
  - `ArthurYdalgo/laravext`: client (`npm/react`, `npm/vue3`) and this Docusaurus site (`docs/`).
  - `ArthurYdalgo/laravext-packagist`: PHP package.
  - `ArthurYdalgo/laravext-go`: Go port for Laravel for Go (`go.laravel.com` v0.3.0, Go 1.27). Module path `github.com/arthurydalgo/laravext-go` (lowercase). Private repo. PR #1 holds the first port; nothing tagged yet.
  - `ArthurYdalgo/laravext-react-starter-kit`: PHP starter kit. A Go starter kit (`laravext-go-starter-kit`) is planned and will be built and tested locally before anything is published.
- Docs versions: `versions.json` is `["2.0", "1.0"]`. `current` (`docs/docs`) is labelled "Next (unreleased)" at path `next`. Version 2.0 is the PHP security/fixes release (packagist PR #3, laravext PR #4).
- Existing tabs (e.g. `docs/examples/page.mdx`) are React/Vue `<Tabs>` with no `groupId`.

## Decision

Use **tabs in one set of docs**, not a Docusaurus version for Go and not a separate `/go` section.

- A version means "the same thing at another time". PHP and Go are both current, so a version would mislabel Go and duplicate every page that doesn't depend on the backend, which is most of them.
- A separate section would duplicate the shared content (file conventions, client, `visit`, Link, Head, layouts, middleware, SSR concepts), and the two copies would drift.
- Tabs only fork the snippets that differ. One `groupId` keeps the reader's choice across the site.

## Steps

1. **Components.** Add `BackendTabs` in `src/components`: `<Tabs groupId="backend" queryString>` with `php`/`go` items. Do the same for the frontend tabs (`groupId="frontend"`, `react`/`vue`). Pages use these components and never set a groupId by hand. Keep the two groups independent, so there are no PHP×React combination tabs.
2. **Headings named after concepts, not syntax.** Anchors shouldn't depend on one backend. Grep for links to the old anchors when renaming.

   | Page | Now | Becomes |
   | --- | --- | --- |
   | `tools/routing.md` | `Route::laravext(...)`, `Route::nexus(...)` | "Registering the nexus", "Routes with their own handler" |
   | `tools/blade-directives.mdx` | `@nexus`, `@startNexus and @endNexus`, `@strand`, `@startStrand and @endStrand` | "Nexus section", "Custom skeleton", "Strands". Rename the page, e.g. "View directives" |
   | `tools/nexus-response.md` | `rootView($root_view)`, `withProps(...)`, `withHtmlSkeleton(...)`, … | "Root view", "Props", "Skeleton", … with a PHP chain and a Go option in tabs |
   | `configuration.md` | `Root view (root_view)`, … | Plain names. Table of env var and default, then `config/laravext.php` / `laravext.Config` in tabs |

3. **No empty tabs.** Mark features without a twin with `:::note PHP only` / `:::note Go only`.
   - PHP only: localization, `route_cache_driver`, `route_cacher_is_enabled`, `route_registration_method`, `response_factory`, macros, `strand_id_length`.
   - Go only: embedding the nexus with `//go:embed all:js/nexus` + `fs.Sub`, and the root view's template fields.
4. **Getting started: two full pages**, "Laravel (PHP)" and "Laravel for Go". Installation differs too much to share (composer + service provider vs `go get` + `Packages` + middleware + `Routes`). Everything after them is shared.
5. **Go docs only in `current`.** Leave the 1.0 and 2.0 snapshots PHP-only. Cut the next docs version when `laravext-go` gets its first tag (e.g. v0.1.0), so the docs never describe an uninstallable package.
6. **"Route priority" for Go gets a page of its own.** Laravel for Go's router fails at boot on duplicate URIs, so PHP's override pattern (register `Route::laravext`, then `Route::get` the same URI) is replaced by `Only`/`Except`/`Handle`. It's the one real conceptual difference, and it doesn't fit in a tab.

Steps 1–3 can be done now on the PHP side. Steps 4–6 wait until the Go starter kit has been tested.

Only convert inline code to tabbed code blocks where it differs by backend. Names like `page.jsx`, `loading.html` and `X-Laravext` stay inline.

## PHP → Go mapping (for writing the Go tabs)

| PHP | Go |
| --- | --- |
| `Route::laravext()` | `resources.Laravext.Routes(route)` |
| `Route::laravext(uri: '/admin', ...)` under a middleware group | `resources.Laravext.Routes(route.Middleware(...), laravext.Only("/admin"))` |
| Override a page with `Route::get` on the same URI | `laravext.Handle("/login", handler)`, or `laravext.Except(...)` + your own `route.Get` (conventions are still found by URI) |
| `nexus($props)->render()` | `laravext.Render(laravext.Props{...})` |
| `->rootView('admin')` | `laravext.WithRootView("admin")` |
| `->withRouteParams()` / `->withQueryParams()` | `laravext.WithRouteParams(...)` / `laravext.WithQueryParams(...)` |
| `->withHtmlSkeleton($html)` | `laravext.WithSkeleton(template.HTML(...))` |
| `->withViewSkeleton($view, $data)` | `laravext.WithViewSkeleton(name, data)` |
| page/layout/middleware/error overrides | `laravext.WithPage/WithLayout/WithMiddleware/WithError`, `laravext.WithoutConventions()` |
| Shared props (middleware `share`) | `laravext.Middleware{Share: func(r) (laravext.Props, error)}`, `laravext.Share(r, k, v)` |
| Data for the root view | `laravext.ViewData(r, k, v)` → `.Data` in the root view |
| `@nexus` | `{{.Nexus}}` |
| `@startNexus` / `@endNexus` | `{{.NexusStart}}` / `{{.NexusEnd}}` |
| `@laravextScripts` (page data script) | `{{.Scripts}}` |
| `@strand('Comp', [...])` | `{{strand "Comp" "key" .Value}}` (one value, or name/value pairs) |
| `@startStrand` / `@endStrand` | `{{startStrand "Comp" .Data}}` … `{{endStrand}}` |
| `->withHead(...)` | Laravel for Go `head` package (`{{.Head}}` in the root view) |
| SSR disabled for a request | `laravext.WithoutSSR(r)` |
| `config/laravext.php` | `LARAVEXT_*` env vars + `laravext.New(fsys, func(cfg *laravext.Config) {...})` |

Env var names don't match between the packages yet:

| Setting | PHP (`config/config.php`) | Go |
| --- | --- | --- |
| Root view | `LARAVEXT_ROOT_VIEW` | `LARAVEXT_ROOT_VIEW` |
| Version | `LARAVEXT_VERSION` (forced to `fixed-local-version` when `APP_ENV=local`) | `LARAVEXT_VERSION` (falls back to the Vite manifest hash) |
| Force page visit | `LARAVEXT_FORCE_PAGE_VISIT` | `LARAVEXT_FORCE_PAGE_VISIT` |
| Case sensitive | `LARAVEXT_ROUTER_IS_CASE_SENSITIVE` | `LARAVEXT_ROUTER_CASE_SENSITIVE` |
| Route naming | `LARAVEXT_ROUTER_ROUTE_NAMING_IS_ENABLED` | `LARAVEXT_ROUTER_ROUTE_NAMING` |
| URL intended | `LARAVEXT_ROUTER_URL_INTENDED_IS_ENABLED` | `LARAVEXT_URL_INTENDED` |
| SSR enabled | `LARAVEXT_JAVASCRIPT_SERVER_SIDE_RENDERING_ENABLED` | `LARAVEXT_SSR` |
| SSR URL | `LARAVEXT_JAVASCRIPT_SERVER_SIDE_RENDERING_URL` (`http://localhost:13714/render`) | `LARAVEXT_SSR_URL` (`http://127.0.0.1:13714/render`) |
| SSR forwarded headers | config key `ssr.forwarded_headers`, no env | `LARAVEXT_SSR_FORWARDED_HEADERS` |
| File extensions | config key `file_extensions`, no env | `LARAVEXT_FILE_EXTENSIONS` |
| Nexus directory | `LARAVEXT_NEXUS_DIRECTORY` | none (the `fs.FS` given to `laravext.New`) |
| Router cache | `LARAVEXT_ROUTER_CACHE_DRIVER`, `LARAVEXT_ROUTER_CACHE_IS_ENABLED` | none (no cache) |

Open decision, before tagging `laravext-go`: rename the Go env vars to the PHP names, so the configuration page can share one table and a `.env` carries over between backends. Until that's decided, the configuration page needs both names per setting.

The source of truth for the Go API is `laravext-go`'s `README.md` and package docs. Re-read them before writing: the API may change before the first tag.
