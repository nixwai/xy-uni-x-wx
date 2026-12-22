import { RequestError } from './types'

/** 判断响应是否为包含数字业务码的统一包装结构。 */
export function isApiEnvelope(
  value: unknown,
): value is { code: number; data: unknown; message?: string } {
  return (
    typeof value === 'object' && value !== null && 'code' in value && typeof value.code === 'number'
  )
}

/** 判断统一响应是否表示业务失败。 */
export function isBusinessFailure(value: unknown): value is { code: number; message?: string } {
  return isApiEnvelope(value) && ![0, 200].includes(value.code)
}

/** 提取字符串类型的响应头字段。 */
export function normalizeHeaders(value: unknown): Record<string, string> {
  if (typeof value !== 'object' || value === null) {
    return {}
  }

  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  )
}

/** 判断平台请求失败是否由超时引起。 */
export function isTimeoutFailure(value: unknown): boolean {
  if (typeof value !== 'object' || value === null || !('errMsg' in value)) {
    return false
  }

  return typeof value.errMsg === 'string' && value.errMsg.toLowerCase().includes('timeout')
}

/** 判断请求错误是否为登录态失效：HTTP 401 或业务码 40100。 */
export function isUnauthorizedError(error: unknown): error is RequestError {
  if (!(error instanceof RequestError)) {
    return false
  }

  return (
    (error.kind === 'http' && error.statusCode === 401) ||
    (error.kind === 'business' && error.code === 40100)
  )
}
