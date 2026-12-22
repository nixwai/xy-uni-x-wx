import { readonly, ref, shallowRef } from 'vue'
import { articleApi } from '@/services/api'
import type { ArticlePublicDetail } from '@/services/api/article'
import { RequestError } from '@/services/request'

type DetailStatus = 'loading' | 'ready' | 'unavailable' | 'error'

/** 查询独立文章详情，并区分内容不可用和可重试的请求失败。 */
export function useArticleDetail(fetchDetail = articleApi.fetchArticlePublicDetail) {
  const status = ref<DetailStatus>('loading')
  const article = shallowRef<ArticlePublicDetail | null>(null)
  let id = ''

  async function load(routeId: unknown): Promise<void> {
    id = typeof routeId === 'string' ? routeId.trim() : ''
    article.value = null
    if (!id) {
      status.value = 'unavailable'
      return
    }

    status.value = 'loading'
    try {
      article.value = await fetchDetail(id)
      status.value = 'ready'
    } catch (error) {
      const unavailable =
        error instanceof RequestError && (error.statusCode === 404 || error.code === 40400)
      status.value = unavailable ? 'unavailable' : 'error'
    }
  }

  return { status: readonly(status), article: readonly(article), load, retry: () => load(id) }
}
