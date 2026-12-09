import { createError, defineHandler, getCookie, getRouteRules, useRuntimeConfig } from 'nuxt/server'
import { getEventContext } from 'nitro/h3'
import token from './utils/session'
import defu from 'defu'
import { equals } from './utils/compare'
import { getMethod } from './utils/get-method'

import type { ServerHandlerMethod } from 'nuxt/schema'

const methods: ServerHandlerMethod[] = ['GET', 'HEAD', 'OPTIONS']

export default defineHandler(async (event) => {
  // Requests made while rendering a page inherit its context, and the token issued for it
  const context = getEventContext(event)

  const { uncsrf } = getRouteRules(event)
  if (uncsrf === false || uncsrf?.enabled === false) return

  const runtime = useRuntimeConfig()
  const { cookie, header, endpoint } = runtime.public.uncsrf

  const { pathname } = event.url
  // Where clients get a token, it cannot require one
  if (pathname === endpoint) return

  // Apply to /api on default
  const api = pathname.startsWith('/api')
  if (!uncsrf && !api) return

  const method = getMethod(event)
  if (uncsrf?.methods?.length && !uncsrf.methods.includes(method)) return

  const error = uncsrf?.error ?? runtime.uncsrf.error
  const unsafe = !methods.includes(method)

  const { security } = context
  const value = security?.uncsrf?.token ?? getCookie(event, cookie.name)
  const session = await token.resolve(value, false)

  if (!session) {
    if (!api && !unsafe) return
    throw createError(error)
  }

  if (unsafe && !security?.uncsrf?.token) {
    const sent = event.req.headers.get(header)

    const token = session.item.uncsrf!.token
    if (!sent || !equals(sent, token)) throw createError(error)
  }

  context.security = defu(context.security, session.item)
})
