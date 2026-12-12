# Upgrade Guide

:::note[PHP only]

This guide is about the PHP package's releases. Laravel for Go has had no release to upgrade from yet.

:::

## Upgrading to 2.0 from 1.x

### Updating dependencies

Update `arthurydalgo/laravext` to `^2.0` in your `composer.json`, and `@laravext/react` or `@laravext/vue3` to their latest version in your `package.json`.

If you published the configuration file, you may add the new [`ssr.forwarded_headers`](./server-side-rendering.mdx#request-headers-and-failures) option to it. If it's missing, the default is used.

### Custom Response Factories

**Likelihood of impact: low.** Only applies if you set [`response_factory`](./configuration.mdx#response-factory) to your own class.

`ResponseFactory` no longer has a constructor, and no longer reads the request when it's created. If your subclass calls `parent::__construct()`, remove that call. If it reads these properties, update it:

- `$query_params` and `$route_params` now default to `[]` and only hold what was set with `withQueryParams()`/`withRouteParams()`. The request's values are merged in `page_data()`, so read them from there, or from `request()`.
- `$route_name`, `$url` and `$path` are `null` unless they were set. The request's values are used in `page_data()` when they're `null`.

The factory is now bound as a scoped instance instead of a singleton. With PHP-FPM this makes no difference. With Laravel Octane or queue workers, props and shared props no longer carry over from one request or job to the next.

### Route conventions are no longer stored in the cache

**Likelihood of impact: low.**

The conventions of each route used to be stored in the `router_cache_driver` cache under `laravext-uri:{uri}-cache` keys. They're now stored in the route itself, which means no cache writes per request, and they're kept by `php artisan route:cache` even after `php artisan cache:clear`.

If you read those cache keys directly, use `\Laravext\ResponseFactory::getUriCache($uri)` (or `\Laravext\Router::conventionsFor($route_or_uri)`) instead. `ResponseFactory::clearUriCache()` is deprecated and no longer affects which conventions are used. To make a response ignore the conventions of its route, chain `ignoreRouteConventions()`:

```php
return nexus('path/to/page.jsx')->ignoreRouteConventions()->render();
```

`merge_with_existing_route: false` keeps working as before.

If you called `LocalizedRouteProxy::cacheData()`, it was renamed to `registerConventions($conventions)`.

The routing tree cache key now includes the nexus directory, so the tree is parsed once again after you deploy.

### SSR request headers

**Likelihood of impact: low.**

The SSR server used to receive every header of the incoming request. It now only receives the ones listed in `ssr.forwarded_headers`, which defaults to `['cookie', 'accept-language', 'user-agent']`. If your SSR entry point reads another header, add it to that list.

If the SSR server responds with an error status, the page is now served without SSR instead of showing the error.

### Strands

**Likelihood of impact: very low.**

The arguments of `@strand` and `@startStrand` are now evaluated when the view is rendered instead of when it's compiled, so they can be any PHP expression and aren't "stuck" in cached views anymore. The `strand-data` attribute is now double quoted and HTML escaped. The `@laravext/react` and `@laravext/vue3` packages read it as before, so this only matters if you parse the rendered HTML yourself.

### The visit function

**Likelihood of impact: very low.**

A `visit` that's still loading is now aborted when another one starts, and a failed `visit` (error status or network failure) now falls back to a usual page visit instead of leaving the progress bar running. See [The visit function](./tools/visit.mdx).
