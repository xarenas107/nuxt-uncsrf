import { describe, it, expect } from 'vitest'
import { $fetch, fetch } from '@nuxt/test-utils/e2e'

type Response = {
  token: string
}

// Module default: e2e tests run outside of Nuxt and cannot read its runtime config
const cookie = 'x-csrf-token'
const header = 'x-csrf-token'

describe('Csrf protection', async () => {
  it('Token received', async () => {
    const response = await fetch('/')
    expect(response.headers.get('set-cookie')).toContain(`${cookie}=`)
  })

  it('Malformed token is replaced', async () => {
    const token = 'abc:def'
    const response = await fetch('/', {
      headers: { cookie: `${cookie}=${token}` },
    })
    expect(response.status).toBe(200)
    const cookies = response.headers.get('set-cookie')

    const value = '[0-9a-f]{32}%3A[0-9a-f]{96}'
    const regex = new RegExp(`${cookie}=${value};`)
    expect(cookies).toMatch(regex)
  })

  // A client session, as the module gives it: the cookie and the token from the endpoint
  const getSession = async () => {
    let cookie = ''
    const { token } = await $fetch<Response>('/_uncsrf', {
      onResponse: ({ response }) => {
        const cookies = response.headers.get('set-cookie')
        cookie = cookies!.split(';')[0]!
      },
    })
    return { cookie, token }
  }

  it.each(['GET', 'HEAD', 'OPTIONS'])('%s api without token is rejected', async (method) => {
    const response = await fetch('/api/test', { method })
    expect(response.status).toBe(403)
  })

  const library = [
    ['POST', '/api/test'],
    ['PUT', '/api/test'],
    ['PATCH', '/api/test'],
    ['DELETE', '/api/test'],
    ['POST', '/api'],
    ['GET', '/api/guarded'],
    ['POST', '/api/open/closed'],
  ]

  it.each(library)('%s %s without token is rejected', async (method, path) => {
    const response = await fetch(path, { method })
    expect(response.status).toBe(403)
    expect(response.headers.get('set-cookie')).toBeNull()
  })

  const tokens = ['127.0.0.1', 'abc:def', 'invalid', `${'0'.repeat(32)}%3A${'0'.repeat(32)}`]
  it.each(tokens)('Api with forged token %s is rejected', async (token) => {
    // Ensure there is a stored record
    await getSession()
    const response = await fetch('/api/test', {
      method: 'POST',
      headers: { cookie: `${cookie}=${token}` },
    })
    expect(response.status).toBe(403)
  })

  it.each(library)('%s %s with a valid token is accepted', async (method, path) => {
    const { cookie, token } = await getSession()
    const response = await fetch(path, { method, headers: { cookie, [header]: token } })
    expect(response.status).toBe(200)
  })

  it.each(['GET', 'HEAD'])('%s api with only the cookie is accepted', async (method) => {
    const { cookie } = await getSession()
    const response = await fetch('/api/test', { method, headers: { cookie } })
    expect(response.status).toBe(200)
  })

  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])('%s api without the header is rejected', async (method) => {
    const { cookie } = await getSession()
    const response = await fetch('/api/test', { method, headers: { cookie } })
    expect(response.status).toBe(403)
  })

  it('Header with the token of another client is rejected', async () => {
    const other = await getSession()
    const { cookie } = await getSession()
    const response = await fetch('/api/test', { method: 'POST', headers: { cookie, [header]: other.token } })
    expect(response.status).toBe(403)
  })

  it('Each client keeps its own token', async () => {
    const first = await getSession()
    const second = await getSession()
    expect(first.token).not.toBe(second.token)

    for (const { cookie, token } of [first, second]) {
      const response = await fetch('/api/test', { method: 'POST', headers: { cookie, [header]: token } })
      expect(response.status).toBe(200)
    }
  })

  it('Valid token is kept by a page visit', async () => {
    const { cookie } = await getSession()
    const response = await fetch('/', { headers: { cookie } })
    expect(response.headers.get('set-cookie')).toContain(cookie)
  })

  it('Token is kept when the client ip changes', async () => {
    const { cookie, token } = await getSession()
    const response = await fetch('/api/test', {
      method: 'POST',
      headers: { cookie, [header]: token, 'x-forwarded-for': '10.0.0.1' },
    })
    expect(response.status).toBe(200)
    expect(response.headers.get('set-cookie')).toBeNull()
  })

  const endpoints = ['/%61pi/test', '//api/test', '/API/test', '/x/../api/test', '/api%2Ftest']
  it.each(endpoints)('%s does not reach the api without token', async (path) => {
    const response = await fetch(path, { method: 'POST' })
    // Either rejected, or not routed to the api at all (e.g. rendered as a page)
    expect(await response.text()).not.toBe('ok')
  })

  it('First visit can use the token while rendering', async () => {
    const html = await $fetch<string>('/')
    expect(html).toMatch(/id="csrf">[0-9a-f]{32}:[0-9a-f]{96}</)
    expect(html).toContain('id="data">ok<')
  })

  it('Endpoint returns the token of the cookie', async () => {
    const session = await getSession()
    const response = await fetch('/_uncsrf', { headers: { cookie: session.cookie } })
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(response.headers.get('set-cookie')).toBeNull()

    const { token } = await response.json()
    expect(token).toBe(session.token)
  })

  it.each(['', `${'0'.repeat(32)}%3A${'0'.repeat(32)}`])('Endpoint issues a token for cookie "%s"', async (token) => {
    const response = await fetch('/_uncsrf', { headers: { cookie: `${cookie}=${token}` } })
    const { token: issued } = await response.json()
    expect(issued).toMatch(/^[0-9a-f]{32}:[0-9a-f]{96}$/)
    expect(response.headers.get('set-cookie')).toContain(`${cookie}=${encodeURIComponent(issued)}`)

    const session = response.headers.get('set-cookie')!.split(';')[0]!
    const api = await fetch('/api/test', { method: 'POST', headers: { cookie: session, [header]: issued } })
    expect(api.status).toBe(200)
  })

  it('First visit to a protected page renders and issues a token', async () => {
    const response = await fetch('/form')
    expect(response.status).toBe(200)
    expect(response.headers.get('set-cookie')).toContain(`${cookie}=`)
  })

  it('POST to a protected page without token is rejected', async () => {
    const response = await fetch('/form', { method: 'POST' })
    expect(response.status).toBe(403)
  })

  it.each(['', 'abc:def', 'zz:zz'])('Route error is used for cookie "%s"', async (token) => {
    const response = await fetch('/api/custom', { method: 'POST', headers: { cookie: `${cookie}=${token}` } })
    expect(response.status).toBe(418)
  })

  it('Endpoint only answers GET', async () => {
    const response = await fetch('/_uncsrf', { method: 'POST' })
    expect(response.headers.get('content-type')).not.toContain('json')
  })
})
