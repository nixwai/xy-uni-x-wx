import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const uniCss = readFileSync(new URL('../../../uni.css', import.meta.url), 'utf8')

describe('uni.css 全局样式约束', () => {
  it('在 page 上声明主题变量并避免 5.39 不支持的特性', () => {
    expect(uniCss).not.toContain(':root')
    expect(uniCss).toMatch(/page\s*\{[\s\S]*--app-background-color/)
    expect(uniCss).not.toMatch(/\brpx\b/)
    expect(uniCss).not.toContain('radial-gradient')
  })
})
