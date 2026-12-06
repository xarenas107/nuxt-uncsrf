import { createError } from 'nuxt/server'

import type { NuxtError } from 'nuxt/server'

// `onerror` returns the error to throw, or `undefined` to log it and return `undefined`
function catchError<T>(callback: () => T, onerror: (error: NuxtError) => NuxtError): T
function catchError<T>(callback: () => T, onerror: (error: NuxtError) => NuxtError | undefined): T | undefined
function catchError<T>(callback: () => T, onerror: (error: NuxtError) => NuxtError | undefined) {
  try {
    return callback()
  }
  catch (error) {
    if (!(error instanceof Error)) throw error

    const response = onerror(createError(error))
    if (response) throw response
    console.error(error)
  }
}

export default catchError
