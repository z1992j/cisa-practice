import { describe, expect, it } from 'vitest'
import { routerBasename } from './basename.ts'

describe('routerBasename', () => {
  it('maps the GitHub Pages project base onto a router basename', () => {
    expect(routerBasename('/cisa-practice/')).toBe('/cisa-practice')
  })

  it('keeps a root dev server unprefixed', () => {
    expect(routerBasename('/')).toBeUndefined()
    expect(routerBasename('')).toBeUndefined()
  })
})
