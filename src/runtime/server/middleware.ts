import { createError, defineHandler, getCookie, getRouteRules, useRuntimeConfig } from 'nuxt/server'
import { getEventContext } from 'nitro/h3'
import token from './utils/session'

import type { ServerHandlerMethod } from 'nuxt/schema'
import defu from 'defu'

export default defineHandler(async (event) => {
  // Requests made while rendering a page inherit its context, and the token issued for it
  const context = getEventContext(event)
  const { security } = context

  const { uncsrf } = getRouteRules(event)
  if (uncsrf === false || uncsrf?.enabled === false) return

  const { pathname } = event.url

  // Apply to /api on default
  const api = pathname.startsWith('/api')
  if (!uncsrf && !api) return

  const method = event.req.method as ServerHandlerMethod
  if (uncsrf?.methods?.length && !uncsrf.methods.includes(method)) return

  const runtime = useRuntimeConfig()
  const { cookie } = runtime.public.uncsrf

  const value = security?.uncsrf?.token ?? getCookie(event, cookie.name)
  const session = await token.resolve(value)

  if (!session) {
    const error = uncsrf?.error ?? runtime.uncsrf.error
    throw createError(error)
  }

  // A cookie set on an inherited request would not reach the browser
  if (session.expired && !security?.uncsrf?.token) {
    return await token.issue(event, session)
  }

  context.security = defu(context.security, session.item)
})
