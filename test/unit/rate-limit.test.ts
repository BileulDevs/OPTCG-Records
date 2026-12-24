import { describe, expect, it } from 'vitest'
import {
  createRateLimiter,
  forwardedClientIp,
} from '../../server/utils/rate-limit'

describe('forwardedClientIp', () => {
  it('takes the address the proxy appended, not the one the client sent', () => {
    // The client wrote 6.6.6.6 itself; the proxy appended the real address.
    expect(forwardedClientIp('6.6.6.6, 203.0.113.7')).toBe('203.0.113.7')
    expect(forwardedClientIp('203.0.113.7')).toBe('203.0.113.7')
  })

  it('gives nothing without a usable header', () => {
    expect(forwardedClientIp(undefined)).toBeUndefined()
    expect(forwardedClientIp('')).toBeUndefined()
    expect(forwardedClientIp('6.6.6.6, ')).toBeUndefined()
  })
})

describe('createRateLimiter', () => {
  it('allows the limit per window, then blocks until it resets', () => {
    let time = 0
    const limiter = createRateLimiter(() => time)
    const hit = () => limiter.hit('1.2.3.4', 2, 60_000)

    expect(hit()).toEqual({
      allowed: true,
      justBlocked: false,
      limit: 2,
      remaining: 1,
      resetSeconds: 60,
    })
    expect(hit()).toMatchObject({ allowed: true, remaining: 0 })
    time = 45_500
    expect(hit()).toMatchObject({
      allowed: false,
      justBlocked: true,
      remaining: 0,
      resetSeconds: 15,
    })
    expect(hit()).toMatchObject({ allowed: false, justBlocked: false })
    time = 60_000
    expect(hit()).toMatchObject({ allowed: true, remaining: 1 })
  })

  it('counts each key apart and forgets finished windows', () => {
    let time = 0
    const limiter = createRateLimiter(() => time)
    limiter.hit('a', 1, 1000)
    expect(limiter.hit('b', 1, 1000).allowed).toBe(true)
    expect(limiter.size()).toBe(2)
    time = 5000
    limiter.hit('c', 1, 1000)
    expect(limiter.size()).toBe(1)
  })
})
