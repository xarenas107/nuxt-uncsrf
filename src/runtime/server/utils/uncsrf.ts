import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'node:crypto'
import { createError, setCookie, useRuntimeConfig } from 'nuxt/server'
import catchError from './catch-error'

import type { CipherCCMTypes, CipherOCBTypes, CipherGCMTypes } from 'node:crypto'
import type { RequestEvent } from 'nuxt/server'

export type EncryptAlgorithm = CipherCCMTypes | CipherOCBTypes | CipherGCMTypes | string
type Create = (event: RequestEvent, secret: string) => Promise<string | null>
type Decrypt = (token: string, emit?: boolean) => Promise<string | undefined>

const encoding: BufferEncoding = 'hex'
const input: BufferEncoding = 'utf8'

export const createCookie: Create = async (event, token) => {
  const runtime = useRuntimeConfig()
  const { cookie } = runtime.public.uncsrf

  setCookie(event, cookie.name, token, {
    secure: !import.meta.dev,
    ...cookie,
  })
  return token
}

export const encrypt = (id: string) => {
  const { uncsrf } = useRuntimeConfig()

  return catchError(() => {
    const secret = useHash(uncsrf.secret)
    const iv = randomBytes(16)
    const cipher = createCipheriv(uncsrf.encrypt.algorithm, secret, iv)
    const encrypted = cipher.update(id, input, encoding) + cipher.final(encoding)
    const token = `${iv.toString(encoding)}:${encrypted}`
    return token
  }, (error) => {
    error.message = 'Failed to create Uncsrf token'
    error.status = 403
    return error
  })
}

export const decrypt: Decrypt = async (token, emit = true) => {
  const { uncsrf } = useRuntimeConfig()

  const execute = () => {
    const [iv = '', encrypted = ''] = token.split(':')
    const secret = useHash(uncsrf.secret)
    const decipher = createDecipheriv(uncsrf.encrypt.algorithm, secret, Buffer.from(iv, encoding))
    return decipher.update(encrypted, encoding, input) + decipher.final(input)
  }

  return catchError(execute, () => emit ? createError(uncsrf.error) : undefined)
}

const useHash = (key: string) => {
  return createHash('sha256').update(key).digest('hex').substring(0, 32)
}
