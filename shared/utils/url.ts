const HTTP_URL_PATTERN = /^https?:\/\/[^/\s?#]+(?:[/?#][^\s]*)?$/i

/** 校验并返回仅包含 http 或 https 协议的绝对 URL。 */
export function normalizeHttpUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined
  }

  const normalized = value.trim()
  return HTTP_URL_PATTERN.test(normalized) ? normalized : undefined
}

/** 合并 API 基础地址和接口路径，并去除重复斜杠。 */
export function joinUrl(baseUrl: string, path: string): string {
  const normalizedBaseUrl = baseUrl.replace(/\/+$/, '')
  const normalizedPath = path.replace(/^\/+/, '')
  return normalizedPath ? `${normalizedBaseUrl}/${normalizedPath}` : normalizedBaseUrl
}
