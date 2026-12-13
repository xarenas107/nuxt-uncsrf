import { defineNuxtPlugin } from '#app'
import { useCsrf } from '../composables/use-csrf'

export default defineNuxtPlugin(() => {
  const { options } = useCsrf()

  if ('$fetch' in globalThis) {
    globalThis.$fetch = globalThis.$fetch.create(options)
  }
})
