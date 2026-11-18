import { describe, expect, it, vi } from 'vitest'
import { computed } from 'vue'

const state = vi.hoisted(() => ({ query: {} as Record<string, unknown>, replace: vi.fn() }))
vi.mock('vue-router', () => ({
  useRoute: () => ({ query: state.query }),
  useRouter: () => ({ replace: state.replace }),
}))
vi.stubGlobal('computed', computed)

const { useUrlState } = await import('../use-url-state')

describe('useUrlState', () => {
  it('reads the query value when it is allowed', () => {
    state.query = { period: '7' }
    expect(useUrlState('period', '30', ['7', '30', '90']).value).toBe('7')
  })

  it('falls back when the value is missing, empty or not allowed', () => {
    state.query = {}
    expect(useUrlState('period', '30', ['7', '30', '90']).value).toBe('30')
    state.query = { period: '' }
    expect(useUrlState('period', '30', ['7', '30', '90']).value).toBe('30')
    state.query = { period: '15' }
    expect(useUrlState('period', '30', ['7', '30', '90']).value).toBe('30')
  })

  it('takes the first value of a repeated parameter', () => {
    state.query = { sort: ['created_at:asc', 'x'] }
    expect(useUrlState('sort', 'created_at:desc').value).toBe('created_at:asc')
  })

  it('writes the value to the query, and omits the default', () => {
    state.query = { country: 'CM', page: '2' }
    state.replace.mockClear()
    const country = useUrlState('country', '')
    country.value = 'SN'
    expect(state.replace).toHaveBeenLastCalledWith({ query: { country: 'SN', page: '2' } })
    country.value = ''
    expect(state.replace).toHaveBeenLastCalledWith({ query: { country: undefined, page: '2' } })
  })
})
