import { describe, expect, it, vi } from 'vitest'
import { useArticleDetail } from '@/pages/article-detail/hooks/use-article-detail'
import { RequestError } from '@/services/request'

const example = { id: 'article-1', title: '标题', summary: '', bodyHtml: '<p>正文</p>' }

describe('公开文章详情', () => {
  it.each([
    new RequestError('下架', { kind: 'business', code: 40400 }),
    new RequestError('不存在', { kind: 'http', statusCode: 404 }),
  ])('下架或不存在时不保留正文', async (error) => {
    const fetchDetail = vi.fn().mockResolvedValueOnce(example).mockRejectedValueOnce(error)
    const detail = useArticleDetail(fetchDetail)
    await detail.load('article-1')
    expect(detail.article.value).toEqual(example)
    await detail.load('article-2')
    expect(fetchDetail).toHaveBeenLastCalledWith('article-2')
    expect(detail.status.value).toBe('unavailable')
    expect(detail.article.value).toBeNull()
  })

  it('无效地址不发请求，网络失败可用原 ID 重试', async () => {
    const fetchDetail = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(example)
    const detail = useArticleDetail(fetchDetail)
    await detail.load(undefined)
    await detail.load('  ')
    expect(detail.status.value).toBe('unavailable')
    expect(fetchDetail).not.toHaveBeenCalled()
    const pending = detail.load(example.id)
    expect(detail.status.value).toBe('loading')
    await pending
    expect(detail.status.value).toBe('error')
    await detail.retry()
    expect(detail.status.value).toBe('ready')
    expect(detail.article.value).toEqual(example)
    expect(fetchDetail.mock.calls).toEqual([[example.id], [example.id]])
  })
})
