import { beforeEach, describe, expect, it } from 'vitest'

const mem = {}
globalThis.localStorage = {
  getItem: (key) => (key in mem ? mem[key] : null),
  setItem: (key, value) => {
    mem[key] = String(value)
  },
  removeItem: (key) => {
    delete mem[key]
  },
}

const theme = await import('./theme.js')

describe('theme 순수 함수', () => {
  it('normalizeThemePreference는 허용되지 않은 값을 system으로 정규화한다', () => {
    expect(theme.normalizeThemePreference('light')).toBe('light')
    expect(theme.normalizeThemePreference('dark')).toBe('dark')
    expect(theme.normalizeThemePreference('system')).toBe('system')
    expect(theme.normalizeThemePreference('sepia')).toBe('system')
    expect(theme.normalizeThemePreference(null)).toBe('system')
    expect(theme.normalizeThemePreference(undefined)).toBe('system')
  })

  it('resolveTheme는 system 설정일 때 OS 다크 여부를 따른다', () => {
    expect(theme.resolveTheme('light', true)).toBe('light')
    expect(theme.resolveTheme('dark', false)).toBe('dark')
    expect(theme.resolveTheme('system', true)).toBe('dark')
    expect(theme.resolveTheme('system', false)).toBe('light')
    expect(theme.resolveTheme('unknown', true)).toBe('dark')
  })

  it('nextThemePreference는 system -> dark -> light -> system 순으로 순환한다', () => {
    expect(theme.nextThemePreference('system')).toBe('dark')
    expect(theme.nextThemePreference('dark')).toBe('light')
    expect(theme.nextThemePreference('light')).toBe('system')
    expect(theme.nextThemePreference('invalid')).toBe('dark')
  })
})

describe('theme 상태 및 구독', () => {
  beforeEach(() => {
    for (const key of Object.keys(mem)) delete mem[key]
    theme.setThemePreference('system')
  })

  it('setThemePreference는 localStorage를 갱신하고 system일 때는 키를 삭제한다', () => {
    expect(theme.getThemePreference()).toBe('system')
    expect(mem[theme.THEME_KEY]).toBeUndefined()

    theme.setThemePreference('dark')
    expect(theme.getThemePreference()).toBe('dark')
    expect(mem[theme.THEME_KEY]).toBe('dark')
    expect(theme.getResolvedTheme()).toBe('dark')

    theme.setThemePreference('light')
    expect(theme.getThemePreference()).toBe('light')
    expect(mem[theme.THEME_KEY]).toBe('light')
    expect(theme.getResolvedTheme()).toBe('light')

    theme.setThemePreference('invalid')
    expect(theme.getThemePreference()).toBe('system')
    expect(mem[theme.THEME_KEY]).toBeUndefined()
  })

  it('cycleTheme과 subscribeTheme가 순서대로 동작하며 리스너에 알린다', () => {
    let notified = 0
    const unsubscribe = theme.subscribeTheme(() => {
      notified += 1
    })

    expect(theme.cycleTheme()).toBe('dark')
    expect(theme.cycleTheme()).toBe('light')
    expect(theme.cycleTheme()).toBe('system')
    expect(notified).toBe(3)

    unsubscribe()
    theme.cycleTheme()
    expect(notified).toBe(3)
  })
})
