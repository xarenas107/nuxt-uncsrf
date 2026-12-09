import { defineNuxtPlugin, useRuntimeConfig } from '#app'
import { useCsrf } from '../composables/use-csrf'

import type { FetchOptions } from 'ofetch'

const methods = ['GET', 'HEAD', 'OPTIONS']

const sameOrigin = (request: RequestInfo | URL) => {
  const url = typeof request === 'string' || request instanceof URL ? request : request.url
  const next = new URL(url, location.href)
  return next.origin === location.origin
}

export default defineNuxtPlugin(() => {
  const runtime = useRuntimeConfig()
  const { header } = runtime.public.uncsrf

  const { token, refresh } = useCsrf()

  const options: FetchOptions = {
    async onRequest({ request, options }) {
      if (!sameOrigin(request)) return

      const method = (options.method ?? 'GET').toUpperCase()
      const unsafe = !methods.includes(method)
      if (!token.value && unsafe) await refresh()
      if (!token.value) return

      options.headers = new Headers(options.headers)
      options.headers.set(header, token.value)

      // Allow one retry with a fresh token, the retry passes `retry: 0` so it cannot loop
      if (unsafe && options.retry === undefined) {
        options.retry = 1
        options.retryStatusCodes = [403]
      }
    },
    // The token expired, or another tab replaced the shared cookie: get the current one
    async onResponseError({ request, response, options }) {
      if (response.status !== 403 || !sameOrigin(request) || !options.retry) return

      const previous = token.value
      await refresh()
      if (token.value === previous) options.retry = 0
    },
  }

  if ('$fetch' in globalThis) {
    globalThis.$fetch = globalThis.$fetch.create(options)
  }
})
