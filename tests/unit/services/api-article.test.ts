import { afterEach, describe, expect, it, vi } from 'vitest'
import { articleApi } from '@/services/api/article'

vi.mock('@/config', () => ({
  appConfig: { apiBaseUrl: 'https://test-api.example.com/api', requestTimeoutMs: 10000 },
}))

function mockRequest(statusCode: number, data: unknown) {
  const getStorageSync = vi.fn(() => 'saved-token')
  const removeStorageSync = vi.fn()
  const request = vi.fn((options: { success: (result: unknown) => void }) => {
    options.success({ statusCode, data, header: {} })
  })
  vi.stubGlobal('uni', { request, getStorageSync, removeStorageSync })
  return { request, getStorageSync, removeStorageSync }
}

afterEach(() => vi.unstubAllGlobals())

describe('公开文章 API 请求链路', () => {
  it('使用配置的 API 地址、查询参数和 GET，并解包分页和详情', async () => {
    const detail = { id: '1', title: '标题', summary: '', bodyHtml: '<p>正文</p>' }
    const page = {
      items: [{ id: '1', title: '标题', coverUrl: 'https://img.test/cover.png' }],
      total: 21,
      page: 2,
      pageSize: 20,
      totalPages: 2,
      hasNextPage: false,
      hasPreviousPage: true,
    }
    const list = mockRequest(200, { code: 0, data: page })
    await expect(articleApi.fetchArticlePublicList({ page: 2, pageSize: 20 })).resolves.toEqual(
      page,
    )
    expect(list.request).toHaveBeenCalledWith(
      expect.objectContaining({
        url: expect.stringMatching(/\/api\/article\/public\/list$/),
        method: 'GET',
        data: { page: 2, pageSize: 20 },
        header: {},
      }),
    )
    const one = mockRequest(200, { code: 0, data: detail })
    await expect(articleApi.fetchArticlePublicDetail('1')).resolves.toEqual(detail)
    expect(one.request).toHaveBeenCalledWith(
      expect.objectContaining({
        url: expect.stringMatching(/\/api\/article\/public\/detail$/),
        method: 'GET',
        data: { id: '1' },
        header: {},
      }),
    )
    expect(list.getStorageSync).not.toHaveBeenCalled()
    expect(one.getStorageSync).not.toHaveBeenCalled()
  })

  it.each([
    [401, {}],
    [200, { code: 40100 }],
  ])('公开接口未授权（HTTP %i）不触发登录态逻辑', async (status, body) => {
    const platform = mockRequest(status, body)
    await expect(articleApi.fetchArticlePublicDetail('1')).rejects.toMatchObject({
      name: 'RequestError',
    })
    expect(platform.request).toHaveBeenCalledTimes(1)
    expect(platform.request).toHaveBeenCalledWith(expect.objectContaining({ header: {} }))
    expect(platform.getStorageSync).not.toHaveBeenCalled()
    expect(platform.removeStorageSync).not.toHaveBeenCalled()
  })
})
