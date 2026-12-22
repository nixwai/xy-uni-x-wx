import { readonly, ref, shallowRef } from 'vue'
import { articleApi } from '@/services/api'
import type { ArticlePublicCard } from '@/services/api/article'

const PAGE_SIZE = 20

type FeedStatus = 'loading' | 'ready' | 'empty' | 'error'

/** 管理首页文章的首屏、刷新及续页；页面返回时继续使用同一份列表。 */
export function useArticleFeed(fetchPage = articleApi.fetchArticlePublicList) {
  const status = ref<FeedStatus>('loading')
  const items = shallowRef<readonly ArticlePublicCard[]>([])
  const refreshing = ref(false)
  const refreshFailed = ref(false)
  const loadingMore = ref(false)
  const loadMoreFailed = ref(false)
  const hasNextPage = ref(false)
  let page = 0
  let generation = 0

  async function refresh(): Promise<void> {
    if (refreshing.value) return

    // 刷新以第一页为准，忽略此前尚未返回的续页响应。
    generation += 1
    refreshing.value = true
    refreshFailed.value = false
    loadingMore.value = false
    if (status.value === 'error') status.value = 'loading'

    try {
      const result = await fetchPage({ page: 1, pageSize: PAGE_SIZE })
      items.value = result.items
      page = result.page
      hasNextPage.value = result.hasNextPage
      loadMoreFailed.value = false
      status.value = result.items.length ? 'ready' : 'empty'
    } catch {
      if (status.value === 'ready' || status.value === 'empty') refreshFailed.value = true
      else status.value = 'error'
    } finally {
      refreshing.value = false
    }
  }

  async function loadMore(retry = false): Promise<void> {
    if (refreshing.value || loadingMore.value || !hasNextPage.value || status.value !== 'ready')
      return
    if (loadMoreFailed.value !== retry) return

    const requestedGeneration = generation
    loadMoreFailed.value = false
    loadingMore.value = true

    try {
      const result = await fetchPage({ page: page + 1, pageSize: PAGE_SIZE })
      if (generation !== requestedGeneration) return

      const existingIds = new Set(items.value.map((item) => item.id))
      items.value = [...items.value, ...result.items.filter((item) => !existingIds.has(item.id))]
      page = result.page
      hasNextPage.value = result.hasNextPage
    } catch {
      if (generation === requestedGeneration) loadMoreFailed.value = true
    } finally {
      if (generation === requestedGeneration) loadingMore.value = false
    }
  }

  return {
    status: readonly(status),
    items: readonly(items),
    hasNextPage: readonly(hasNextPage),
    loadingMore: readonly(loadingMore),
    loadMoreFailed: readonly(loadMoreFailed),
    refreshFailed: readonly(refreshFailed),
    refresh,
    loadMore: () => loadMore(),
    retryLoadMore: () => loadMore(true),
  }
}
