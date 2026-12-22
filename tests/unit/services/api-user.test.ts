import { describe, expect, it, vi } from 'vitest'
import { userApi } from '@/services/api/user'

const request = vi.hoisted(() => vi.fn())
vi.mock('@/services/request', () => ({ request }))

describe('userApi', () => {
  it('发送开发登录、获取用户和退出请求', async () => {
    request
      .mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r', user: { id: 'u1' } })
      .mockResolvedValueOnce({ id: 'u1' })
      .mockResolvedValueOnce(null)

    await expect(userApi.fetchAuthDevLogin({ nickname: 'dev' })).resolves.toMatchObject({
      refreshToken: 'r',
    })
    await expect(userApi.fetchUserMe()).resolves.toEqual({ id: 'u1' })
    await expect(userApi.fetchAuthUserLogout('r')).resolves.toBeNull()

    expect(request).toHaveBeenNthCalledWith(1, {
      url: '/auth/dev/login',
      method: 'POST',
      data: { nickname: 'dev' },
    })
    expect(request).toHaveBeenNthCalledWith(2, { url: '/user/me', method: 'GET' })
    expect(request).toHaveBeenNthCalledWith(3, {
      url: '/auth/user/logout',
      method: 'POST',
      data: { refreshToken: 'r' },
    })
  })

  it('拒绝缺少关键字段的登录和用户响应', async () => {
    request.mockResolvedValue({ accessToken: 'a', refreshToken: 'r', user: {} })
    await expect(userApi.fetchAuthDevLogin()).rejects.toThrow('登录失败')

    request.mockResolvedValue({})
    await expect(userApi.fetchUserMe()).rejects.toThrow('用户信息获取失败')
  })
})
