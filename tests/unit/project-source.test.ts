import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('../../', import.meta.url))
const forbiddenSource =
  /\brpx\b|display\s*:\s*grid|v-html|@dcloudio\/uni-app|MP-WEIXIN|\bH5\b|dompurify|:deep\(|::after|\[disabled\]/i

function collectFiles(directory: string, extension: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'unpackage' || entry.name === 'coverage') {
      continue
    }
    const fullPath = join(directory, entry.name)
    if (entry.isDirectory()) {
      files.push(...collectFiles(fullPath, extension))
    } else if (entry.name.endsWith(extension)) {
      files.push(fullPath)
    }
  }
  return files
}

describe('迁移后源码约束', () => {
  it('页面和组件不包含小程序、H5 或旧富文本实现', () => {
    const files = [
      ...collectFiles(join(root, 'pages'), '.uvue'),
      ...collectFiles(join(root, 'components'), '.uvue'),
    ]
    expect(files.length).toBeGreaterThan(0)
    for (const file of files) {
      const source = readFileSync(file, 'utf8')
      expect(source, file).not.toMatch(forbiddenSource)
    }
  })

  it('manifest 与依赖保持 App/Web 蒸汽模式边界', () => {
    const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8')) as {
      'uni-app-x': { vapor: boolean; styleIsolationVersion: string }
      'mp-weixin'?: unknown
    }
    const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>
      devDependencies?: Record<string, string>
    }
    const pagesSource = readFileSync(join(root, 'pages.json'), 'utf8')

    expect(manifest['uni-app-x'].vapor).toBe(true)
    expect(manifest['uni-app-x'].styleIsolationVersion).toBe('2')
    expect(manifest['mp-weixin']).toBeUndefined()
    expect(pagesSource).not.toContain('pages/index/index')
    expect(JSON.stringify(packageJson)).not.toContain('dompurify')
    expect(JSON.stringify(packageJson)).not.toContain('@dcloudio')
  })
})
