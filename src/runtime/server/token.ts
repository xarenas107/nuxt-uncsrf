import { defineHandler, getCookie, useRuntimeConfig } from 'nuxt/server'
import session from './utils/session'

import { getEventContext } from 'nitro/h3'

export default defineHandler(async (event) => {
  const runtime = useRuntimeConfig()
  const { uncsrf } = runtime.public

  const cookie = getCookie(event, uncsrf.cookie.name)
  // A forged or malformed cookie is replaced, not rejected
  const current = await session.resolve(cookie, false)

  // Also bootstraps clients that only visited prerendered or cached pages
  const context = getEventContext(event)
  if (!current) await session.issue(event)
  else context.security = current.item

  // The token is per client, never cache it
  event.res.headers.set('cache-control', 'no-store')

  const { security } = context
  const token = security?.uncsrf?.token ?? null
  return { token }
})
