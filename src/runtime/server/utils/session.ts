import { randomUUID } from 'node:crypto'
import { useRuntimeConfig } from 'nuxt/server'
import { useKV } from 'nitro/kv'
import { getEventContext } from 'nitro/h3'
import { createCookie, decrypt, encrypt } from './uncsrf'
import defu from 'defu'

import type { RequestEvent } from 'nuxt/server'
import type { SecurityContext } from '../types'

interface Session {
  id: string
  item: SecurityContext
  expired: boolean
}

function useStorage() {
  const { uncsrf } = useRuntimeConfig()
  return useKV<SecurityContext>(uncsrf.storage)
}

async function resolve(token?: string, emit = true) {
  if (!token) return null

  // A token that cannot be decrypted is forged or malformed, not an error
  const id = await decrypt(token, emit)
  if (!id) return null

  const storage = useStorage()
  const item = await storage.getItem<SecurityContext>(id)
  if (item?.uncsrf?.token !== token) return null

  const runtime = useRuntimeConfig()
  const { ttl, debug } = runtime.uncsrf

  const { updatedAt = 0 } = item.uncsrf
  const expired = !!ttl && updatedAt + ttl <= Date.now()

  if (debug) console.log(`Csrf token detected with id: ${id}`)

  return { id, item, expired }
}

async function issue(event: RequestEvent, session: Session | null) {
  const context = getEventContext(event)

  const storage = useStorage()
  if (session) await storage.removeItem(session.id)

  const id = randomUUID()
  const token = encrypt(id)

  const updatedAt = Date.now()
  const uncsrf = { token, updatedAt }

  const record: SecurityContext = defu({ uncsrf, id }, session?.item)

  await storage.setItem(id, record)
  await createCookie(event, token)

  context.security = record
}

export default { issue, resolve }
