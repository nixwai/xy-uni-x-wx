import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PAGE_PATHS, TAB_BAR_ITEMS, toPageUrl } from '@/router/routes'

const pagesConfig = JSON.parse(
  readFileSync(new URL('../../../pages.json', import.meta.url), 'utf8'),
) as {
  pages: Array<{ path: string; style?: Record<string, unknown> }>
  tabBar: { list: Array<Record<string, string>> }
}

describe('页面与路由配置', () => {
  it('页面配置与路由常量一致并覆盖全部页面', () => {
    expect(pagesConfig.pages.map((page) => page.path)).toEqual([
      PAGE_PATHS.home,
      PAGE_PATHS.profile,
      PAGE_PATHS.articleDetail,
      PAGE_PATHS.webView,
    ])
    expect(pagesConfig.tabBar.list).toEqual(TAB_BAR_ITEMS)
    expect(pagesConfig.tabBar.list.map((item) => item.pagePath)).not.toContain(PAGE_PATHS.webView)
    expect(pagesConfig.pages[0].style).toMatchObject({ enablePullDownRefresh: true })
  })

  it('将相对和绝对页面路径统一为单斜杠地址', () => {
    expect(toPageUrl(PAGE_PATHS.home)).toBe('/pages/home/index')
    expect(toPageUrl('/pages/profile/index')).toBe('/pages/profile/index')
  })
})
