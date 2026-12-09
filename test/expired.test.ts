import { describe, it, expect } from 'vitest'
import { $fetch, fetch } from '@nuxt/test-utils/e2e'

const header = 'x-csrf-token'

type Response = { token: string }

describe('Csrf token expiration', async () => {
  // A client session from the endpoint, already expired with `ttl: 1`
  const getExpiredSession = async () => {
    let cookie = ''
    const { token } = await $fetch<Response>('/_uncsrf', {
      onResponse: ({ response }) => {
        const cookies = response.headers.get('set-cookie')
        cookie = cookies!.split(';')[0]!
      },
    })
    await new Promise(resolve => setTimeout(resolve, 20))
    return { cookie, token }
  }

  it('Expired token is rejected, not renewed', async () => {
    const { cookie, token } = await getExpiredSession()

    const options = { method: 'POST', headers: { cookie, [header]: token } }
    const response = await fetch('/api/test', options)

    expect(response.status).toBe(403)
    expect(response.headers.get('set-cookie')).toBeNull()
  })

  it('Page visit replaces an expired token', async () => {
    const { cookie, token } = await getExpiredSession()
    const page = await fetch('/', { headers: { cookie } })
    expect(page.status).toBe(200)
    const next = page.headers.get('set-cookie')!.split(';')[0]!
    expect(next).not.toBe(cookie)

    // Expired items are removed, so the old token stays rejected
    const response = await fetch('/api/test', { method: 'POST', headers: { cookie, [header]: token } })
    expect(response.status).toBe(403)
  })

  it('Endpoint replaces an expired token', async () => {
    const expired = await getExpiredSession()

    const options = { headers: { cookie: expired.cookie } }
    const response = await fetch('/_uncsrf', options)

    const { token } = await response.json()
    expect(token).not.toBe(expired.token)

    const cookie = response.headers.get('set-cookie')
    const value = encodeURIComponent(token)
    expect(cookie).toContain(`x-csrf-token=${value}`)
  })
})
