import { requestPublic } from '@/services/request'

/** 首页展示的公开文章卡片。 */
export interface ArticlePublicCard {
  id: string
  title: string
  coverUrl: string
}

/** 公开文章列表的分页参数。 */
export interface ArticlePublicListQuery {
  page: number
  pageSize: number
}

/** 公开文章列表的分页结果。 */
export interface ArticlePublicPage {
  items: ArticlePublicCard[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  hasNextPage: boolean
  hasPreviousPage: boolean
}

/** 公开文章的正文与标题信息。 */
export interface ArticlePublicDetail {
  id: string
  title: string
  summary: string | null
  bodyHtml: string
}

/** 供访客和已登录用户使用的公开文章接口。 */
export const articleApi = Object.freeze({
  fetchArticlePublicList({ page, pageSize }: ArticlePublicListQuery): Promise<ArticlePublicPage> {
    return requestPublic<ArticlePublicPage>({
      url: '/article/public/list',
      method: 'GET',
      data: { page, pageSize },
    })
  },

  fetchArticlePublicDetail(id: string): Promise<ArticlePublicDetail> {
    return requestPublic<ArticlePublicDetail>({
      url: '/article/public/detail',
      method: 'GET',
      data: { id },
    })
  },
})
