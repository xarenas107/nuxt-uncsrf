import { createError } from 'nuxt/server'

import type { NuxtError } from 'nuxt/server'

function catchError<T>(callback: () => T, onerror: (error: NuxtError) => NuxtError): string
function catchError<T>(callback: () => T, onerror: (error: NuxtError) => undefined): string | undefined
function catchError<T>(callback: () => T, onerror: (error: NuxtError) => NuxtError | undefined) {
  try {
    return callback()
  }
  catch (error) {
    const create = <T>(error: T, emit: boolean) => {
      if (emit) throw error
      else console.error(error)
    }

    if (error instanceof Error) {
      const err = createError(error)
      const response = onerror(err)
      create(response, !!response)
    }

    create(error, true)
  }
}

export default catchError
