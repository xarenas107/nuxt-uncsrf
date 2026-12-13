import { useFetch, useRequestEvent, useRuntimeConfig, useState } from '#app'

import type { FetchOptions } from 'ofetch'

type Response = { token: string | null }

const methods = ['GET', 'HEAD', 'OPTIONS']

const sameOrigin = (request: RequestInfo | URL) => {
  const url = typeof request === 'string' || request instanceof URL ? request : request.url
  const next = new URL(url, location.href)
  return next.origin === location.origin
}

export function useCsrf() {
  const runtime = useRuntimeConfig()
  const { endpoint, header } = runtime.public.uncsrf
  const token = useState<string | null>('uncsrf:token', () => null)

  // Server side: the token issued for this request, transferred to the client in the payload
  if (import.meta.server) {
    const event = useRequestEvent()
    token.value ??= event?.context.security?.uncsrf?.token ?? null
  }

  // `defer` makes concurrent calls share one request, each request without a valid cookie issues a new session
  const credentials = 'same-origin'
  const { execute, data } = useFetch<Response>(endpoint || '', {
    key: 'uncsrf:endpoint',
    credentials,
    immediate: false,
    dedupe: 'defer',
  })

  // Client side: the cookie is httpOnly, ask the server for it
  const refresh = async () => {
    if (!endpoint) return token.value

    await execute()
    return token.value = data.value?.token ?? null
  }

  // Hooks for `$fetch.create(options)`: ofetch replaces hooks instead of merging them, chain your own after these
  const options = {
    async onRequest({ request, options }) {
      if (import.meta.server || !sameOrigin(request)) return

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
      if (import.meta.server || response.status !== 403 || !sameOrigin(request) || !options.retry) return

      const previous = token.value
      await refresh()
      if (token.value === previous) options.retry = 0
    },
  } satisfies FetchOptions

  if (import.meta.client && !token.value) refresh()
  return { token, refresh, options }
}
