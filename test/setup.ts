import { fileURLToPath } from 'node:url'
import { setup } from '@nuxt/test-utils/e2e'

await setup({
  rootDir: fileURLToPath(new URL('./fixtures/basic', import.meta.url)),
  dev: true,
  nuxtConfig: {
    test: true,
    uncsrf: {
      storage: 'dedicated',
      ttl: 10,
    },
    compatibilityDate: 'latest',
    routeRules: {
      '/api/guarded': { uncsrf: { methods: ['GET'] } },
      '/api/open/**': { uncsrf: false },
      '/api/open/closed': { uncsrf: {} },
      '/form': { uncsrf: {} },
      '/api/custom': { uncsrf: { error: { status: 418 } } },
      // The endpoint must keep working even when a rule covers it
      '/_uncsrf': { uncsrf: {} },
    },
  },
})
