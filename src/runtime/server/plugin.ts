import { getCookie, getRouteRules, useRuntimeConfig } from 'nuxt/server'
import { createCookie } from './utils/uncsrf'
import { getEventContext } from 'nitro/h3'
import { definePlugin } from 'nitro'
import session from './utils/session'

export default definePlugin(({ hooks }) => {
  hooks.hook('render:route', async (_, { event }) => {
    // Cached pages are shared between clients
    const rules = getRouteRules(event)
    if (import.meta.prerender || rules.cache || rules.isr) return

    const runtime = useRuntimeConfig()
    const { uncsrf } = runtime.public
    const cookie = getCookie(event, uncsrf.cookie.name)
    const current = await session.resolve(cookie, false)
    if (!current || current.expired) return session.issue(event, current)

    const context = getEventContext(event)
    context.security = current.item

    if (runtime.uncsrf.debug) {
      const message = `Csrf security token:`
      console.info(message, current?.item.uncsrf?.token)
    }

    await createCookie(event, cookie!)
  })
})
