import { useFetch, useRequestEvent, useRuntimeConfig, useState } from '#app'

type Response = { token: string | null }

export function useCsrf() {
  const runtime = useRuntimeConfig()
  const { endpoint } = runtime.public.uncsrf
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

  if (import.meta.client && !token.value) refresh()
  return { token, refresh }
}
