import { describe, expect, it, vi } from 'vitest'
import { useArticleFeed } from '@/pages/home/hooks/use-article-feed'
import type { ArticlePublicPage } from '@/services/api/article'

function page(number: number, ids: string[], hasNextPage: boolean): ArticlePublicPage {
  return {
    items: ids.map((id) => ({ id, title: id, coverUrl: 'https://img.test/cover.png' })),
    total: 21,
    page: number,
    pageSize: 20,
    totalPages: 2,
    hasNextPage,
    hasPreviousPage: number > 1,
  }
}

describe('公开文章列表', () => {
  it('首次请求每页 20 条，区分失败、空列表和成功，并可刷新', async () => {
    const fetchPage = vi
      .fn<(query: { page: number; pageSize: number }) => Promise<ArticlePublicPage>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(page(1, [], false))
      .mockResolvedValueOnce(page(1, ['A'], false))
    const feed = useArticleFeed(fetchPage)
    expect(feed.status.value).toBe('loading')
    await feed.refresh()
    expect(feed.status.value).toBe('error')
    await feed.refresh()
    expect(feed.status.value).toBe('empty')
    await feed.loadMore()
    expect(fetchPage).toHaveBeenCalledTimes(2)
    await feed.refresh()
    expect(feed.status.value).toBe('ready')
    expect(feed.items.value.map((item) => item.id)).toEqual(['A'])
    expect(fetchPage.mock.calls).toEqual(
      Array.from({ length: 3 }, () => [{ page: 1, pageSize: 20 }]),
    )
  })

  it('触底不并发，续页失败保留已有卡片，只在显式重试时重发同一页', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce(page(1, ['A'], true))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(page(2, ['B'], false))
    const feed = useArticleFeed(fetchPage)
    await feed.refresh()
    await Promise.all([feed.loadMore(), feed.loadMore()])
    expect(feed.items.value.map((item) => item.id)).toEqual(['A'])
    expect(feed.loadMoreFailed.value).toBe(true)
    await feed.loadMore()
    expect(fetchPage).toHaveBeenCalledTimes(2)
    await feed.retryLoadMore()
    expect(feed.items.value.map((item) => item.id)).toEqual(['A', 'B'])
    expect(feed.loadMoreFailed.value).toBe(false)
    await feed.loadMore()
    expect(fetchPage.mock.calls).toEqual([
      [{ page: 1, pageSize: 20 }],
      [{ page: 2, pageSize: 20 }],
      [{ page: 2, pageSize: 20 }],
    ])
  })

  it('下拉刷新替换数据并丢弃过时的续页响应，刷新失败保留当前列表', async () => {
    const olderPage = Promise.withResolvers<ArticlePublicPage>()
    const newPage = Promise.withResolvers<ArticlePublicPage>()
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce(page(1, ['A'], true))
      .mockReturnValueOnce(olderPage.promise)
      .mockReturnValueOnce(newPage.promise)
      .mockRejectedValueOnce(new Error('offline'))
    const feed = useArticleFeed(fetchPage)
    await feed.refresh()
    const loadingMore = feed.loadMore()
    expect(feed.loadingMore.value).toBe(true)
    const refreshing = feed.refresh()
    expect(feed.items.value.map((item) => item.id)).toEqual(['A'])
    await feed.loadMore()
    newPage.resolve(page(1, ['新文章'], false))
    await refreshing
    olderPage.resolve(page(2, ['旧文章'], false))
    await loadingMore
    expect(feed.loadingMore.value).toBe(false)
    await feed.refresh()
    expect(feed.items.value.map((item) => item.id)).toEqual(['新文章'])
    expect(feed.status.value).toBe('ready')
    expect(feed.refreshFailed.value).toBe(true)
  })
})
