import type { RequestEvent, ServerHandlerMethod } from 'nuxt/schema'

export const getMethod = (event: RequestEvent) => {
  return event.req.method as ServerHandlerMethod
}
