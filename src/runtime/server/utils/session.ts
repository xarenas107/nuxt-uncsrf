import { randomUUID } from 'node:crypto'
import { useRuntimeConfig } from 'nuxt/server'
import { useKV } from 'nitro/kv'
import { getEventContext } from 'nitro/h3'
import { createCookie, decrypt, encrypt } from './uncsrf'

import type { RequestEvent } from 'nuxt/server'
import type { SecurityContext } from '../types'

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

  // Drivers without `ttl` support keep expired items, they are rejected and removed here
  const { updatedAt = 0 } = item.uncsrf
  const expired = ttl && updatedAt + ttl <= Date.now()
  if (expired) {
    await storage.removeItem(id)
    return null
  }

  if (debug) console.log(`Csrf token detected with id: ${id}`)

  return { id, item }
}

async function issue(event: RequestEvent) {
  const context = getEventContext(event)
  const storage = useStorage()

  const id = randomUUID()
  const token = encrypt(id)

  const updatedAt = Date.now()
  const uncsrf = { token, updatedAt }

  const record: SecurityContext = { uncsrf, id }

  // Storage `ttl` is in seconds
  const runtime = useRuntimeConfig()
  const { ttl } = runtime.uncsrf
  const options = { ttl: ttl ? Math.ceil(ttl / 1000) : undefined }
  await storage.setItem(id, record, options)
  await createCookie(event, token)

  context.security = record

  if (runtime.uncsrf.debug) {
    const message = `Csrf security token generated with id: ${id}`
    console.info(message)
  }
}

export default { issue, resolve }
