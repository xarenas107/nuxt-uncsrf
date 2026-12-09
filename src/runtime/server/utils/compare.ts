import { timingSafeEqual } from 'node:crypto'

// Constant-time comparison, `timingSafeEqual` only takes buffers and throws on different lengths
export const equals = (a: string, b: string) => {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}
