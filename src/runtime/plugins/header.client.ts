import { defineNuxtPlugin, useRuntimeConfig } from '#app'
import { methods, sameOrigin, useCsrf } from '../composables/use-csrf'

export default defineNuxtPlugin(() => {
  const { token, refresh } = useCsrf()

  const runtime = useRuntimeConfig()
  const { uncsrf } = runtime.public

  const native = globalThis.fetch.bind(globalThis)

  const send = (request: Request) => {
    if (token.value) request.headers.set(uncsrf.header, token.value)
    return native(request)
  }

  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init)
    if (!sameOrigin(request)) return native(request)
    if (methods.includes(request.method)) return send(request)

    if (!token.value) await refresh()
    const replay = request.clone()
    const previous = token.value
    const response = await send(request)

    // The token expired, or another tab replaced the shared cookie: retry once with the current one
    if (response.status !== 403) return response

    const next = await refresh()
    if (next === previous) return response

    return send(replay)
  }
})
