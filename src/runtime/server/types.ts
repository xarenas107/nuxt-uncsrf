import type { CookieOptions } from 'nuxt/app'
import type { NuxtErrorDetails } from 'nuxt/server'
import type { KVMount } from 'nitro/types'
import type { EncryptAlgorithm } from './utils/uncsrf'

export type { UncsrfRule } from '../types/augments'

type Cookie = CookieOptions & {
  name?: string
  path?: string
}

export type Storage = KVMount | string

export interface SecurityContext {
  id: string
  uncsrf?: {
    token: string
    updatedAt?: number
  }
  [key: string]: unknown
}

export interface ModuleOptions {
  enabled: boolean
  debug: boolean
  ttl?: number
  endpoint?: string | false
  header?: string
  cookie?: Cookie
  secret: string
  encrypt: {
    algorithm: EncryptAlgorithm
  }
  storage?: Storage
  error?: NuxtErrorDetails
}

export interface ModuleRuntimeConfig {
  uncsrf: Omit<ModuleOptions, 'cookie' | 'endpoint' | 'header'>
}

export interface ModulePublicRuntimeConfig {
  uncsrf: {
    debug: boolean
    cookie: Cookie
    endpoint: string | false
    header: string
  }
}
