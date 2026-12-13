# Nuxt Unscrf

[![npm version][npm-version-src]][npm-version-href]
[![npm downloads][npm-downloads-src]][npm-downloads-href]
[![License][license-src]][license-href]
[![Nuxt][nuxt-src]][nuxt-href]

- [✨ &nbsp;Release Notes](/CHANGELOG.md)
<!-- - [🏀 Online playground](https://stackblitz.com/github/your-org/my-module?file=playground%2Fapp.vue) -->
<!-- - [📖 &nbsp;Documentation](https://example.com) -->
## 🚀 Features

- ⛰ **Nuxt 4.7+ and Nitro 3 ready**
- 👌 **Zero config**: Configuration for common use cases
- ⚡ **Nitro ready**: Customizable nitro storage.
- ⚙️ **Auto import**: Provide auto import functions.
- 🦾 **Type strong**: Written in typescript

## 📦 Install

```bash
npm i @xarenas107/nuxt-uncsrf -D 
```

## 🦄 Usage

> Add `@xarenas107/nuxt-uncsrf` to the `modules` section of `nuxt.config.ts`.

```js
export default defineNuxtConfig({
  modules: [
    '@xarenas107/nuxt-uncsrf'
  ]
})
```

By default csrf protection is applied only for routes `/api`. All methods are protected, including `GET`, `HEAD` and `OPTIONS`. If you need more control, use nitro route rules.

Each browser gets a random identifier, stored encrypted in the `x-csrf-token` cookie when a page is rendered. Requests without a valid token are rejected with a `403`. Set `NUXT_UNCSRF_SECRET` or `uncsrf.secret` to your own secret.

Unsafe methods (`POST`, `PUT`, `PATCH`, `DELETE`) must also send the token in the `x-csrf-token` header. Another site can make the browser send the cookie, but it cannot read the token to set the header. `$fetch` and `useFetch` add it for you on same-origin requests. With other clients, read it from `useCsrf()`:

```js
const { token } = useCsrf()
await fetch('/api/form', { method: 'POST', headers: { 'x-csrf-token': token.value } })
```

To build your own client, pass `options` to `$fetch.create`. Hooks are replaced, not merged, so call ours from yours:

```js
const { options } = useCsrf()
const api = $fetch.create({
  ...options,
  async onRequest(ctx) {
    await options.onRequest(ctx)
    // your logic
  },
})
```

Change the header name with `uncsrf.header`.

> Use false to disable protection

```js
routeRules:{
  '/locale/**': {
    uncsrf: false,
  }
}
```

> Protect other routes, or only some methods

```js
routeRules:{
  '/form': {
    uncsrf: {},
  },
  '/api/**': {
    uncsrf: { methods: ['POST', 'PUT', 'PATCH', 'DELETE'] },
  }
}
```

> You can customize storage

```js
// define storage on `nuxt.config.ts`
export default defineNuxtConfig({
  uncsrf:{
    storage:{
      driver:'memory'
    }
  }
})
```

> Or use a previously defined storage'

```js
export default defineNuxtConfig({
  nitro:{
    kv:{
      'security':{
        driver:'memory',
      }
    }
  },
  uncsrf:{
    storage:'security'
  } 
})
```

That's it! You can now use `@xarenas107/nuxt-uncsrf` in your Nuxt app ✨

### Limitations

- Safe methods (`GET`, `HEAD`, `OPTIONS`) are only checked against the cookie, so they rely on `SameSite=Strict`. They should not change data.
- Prerendered and cached pages (`cache`, `swr`, `isr`) do not issue tokens. `useCsrf()` gets one from the `/_uncsrf` endpoint on the client, so with `endpoint: false` a dynamic page has to be visited first.
- CORS preflight requests carry no cookies, so `OPTIONS` is rejected unless excluded with `methods`.
- An expired token is rejected and a new one is issued on the next page visit or `/_uncsrf` request. `$fetch` and `useFetch` fetch it and retry once. Other clients get a `403` and must fetch a new token.
- Sessions are removed from storage after `ttl` when the driver supports it (`memory`, `redis`). With other drivers they are only removed when an expired token is used.

## ⬆️ Migrating from v2

- **Nuxt 4.7+ and Nitro 3 are required.** Nuxt 3 is no longer supported.
- **Tokens are issued per client, not per IP.** Tokens issued by v2 are no longer valid, so clients get a new one on their next visit.
- **Only `/api` routes are protected by default.** v2 protected every route except `/_nuxt` and `/__nuxt` for `GET`. Use `routeRules` with `uncsrf: {}` to protect other routes.
- **Unsafe methods must send the token in the `x-csrf-token` header.** `$fetch` and `useFetch` do it automatically. Other clients (native `fetch`, `axios`, forms) must add it.
- **The cookie is `httpOnly`.** It can no longer be read from client code, use `useCsrf()` instead.
- **`useCsrf()` returns `{ token, refresh }`** instead of `{ csrf }`. `token` is a ref, and `refresh()` fetches the token from the `/_uncsrf` endpoint.

```diff
- const { csrf } = useCsrf()
+ const { token } = useCsrf()
```

- **A previously defined storage is declared in `nitro.kv`**, not in `nitro.storage`.

<!-- Badges -->
[npm-version-src]: https://img.shields.io/npm/v/@xarenas107/nuxt-uncsrf/latest.svg?style=flat&colorA=18181B&colorB=28CF8D
[npm-version-href]: https://npmjs.com/package/@xarenas107/nuxt-uncsrf

[npm-downloads-src]: https://img.shields.io/npm/dm/@xarenas107/nuxt-uncsrf.svg?style=flat&colorA=18181B&colorB=28CF8D
[npm-downloads-href]: https://npmjs.com/package/@xarenas107/nuxt-uncsrf

[license-src]: https://img.shields.io/npm/l/@xarenas107/nuxt-uncsrf.svg?style=flat&colorA=18181B&colorB=28CF8D
[license-href]: https://npmjs.com/package/@xarenas107/nuxt-uncsrf

[nuxt-src]: https://img.shields.io/badge/Nuxt-18181B?logo=nuxt.js
[nuxt-href]: https://nuxt.com
