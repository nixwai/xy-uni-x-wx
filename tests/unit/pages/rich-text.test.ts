import { describe, expect, it } from 'vitest'
import { toRichTextHtml } from '@/pages/article-detail/utils/rich-text'

describe('rich-text 文章转换', () => {
  it('保留受支持结构、映射语义标签并清理危险属性', () => {
    const input =
      '<div class="image" style="text-align:center"><img src="https://img.test/1.png" onerror="alert(1)"><p class="article-image-caption">图注</p></div>' +
      '<h2 style="text-align:center;color:red">标题</h2>' +
      '<p style="text-align:left;position:fixed"><b>粗体</b><em>斜体</em><s>删除</s><a href="https://example.test/a?x=1&amp;y=2" target="_blank">链接</a></p>'

    expect(toRichTextHtml(input)).toBe(
      '<img src="https://img.test/1.png"/><p>图注</p>' +
        '<h2 style="text-align:center">标题</h2>' +
        '<p style="text-align:left"><strong>粗体</strong><i>斜体</i><del>删除</del><a href="https://example.test/a?x=1&amp;y=2">链接</a></p>',
    )
  })

  it('丢弃危险标签和媒体协议，保留无效链接的可读文字', () => {
    const input =
      '<script>alert(1)</script><style>p{color:red}</style><iframe src="https://evil.test"></iframe>' +
      '<svg><text>svg</text></svg><!--comment--><p onclick="evil()">正文' +
      '<a href="javascript:alert(1)">坏链接</a><a href="mailto:a@example.test">邮箱</a>' +
      '<img src="data:image/png;base64,abc"></p>'

    expect(toRichTextHtml(input)).toBe('<p>正文坏链接邮箱</p>')
  })

  it('将引用、有序列表和表格转换为受支持段落', () => {
    const input =
      '<blockquote><p>引用一</p><p>引用二</p></blockquote><blockquote>纯文本引用</blockquote>' +
      '<blockquote>前置<p>段落</p>后置</blockquote>' +
      '<ol start="3"><li>第一<strong>项</strong></li><li><p>第二项</p><ul><li>子项</li></ul></li></ol>' +
      '<table><thead><tr><th>列1</th><th>列2</th></tr></thead><tbody><tr><td>A</td><td>B</td></tr></tbody></table>'

    expect(toRichTextHtml(input)).toBe(
      '<p>引用一</p><p>引用二</p><p>纯文本引用</p><p>前置</p><p>段落</p><p>后置</p>' +
        '<p>3. 第一<strong>项</strong></p><p>4. 第二项</p><ul><li>子项</li></ul>' +
        '<p><strong>列1</strong> | <strong>列2</strong></p><p>A | B</p>',
    )
  })

  it('保留合法实体并处理带引号的属性与换行', () => {
    const input =
      '<p title="x > y">A &lt; B &amp; C & raw</p><br/><span style="text-align:right">文本</span>'

    expect(toRichTextHtml(input)).toBe(
      '<p>A &lt; B &amp; C &amp; raw</p><br/><span style="text-align:right">文本</span>',
    )
  })

  it('自动闭合错位标签并展开未知容器', () => {
    const input = '<section><p>正文<strong>未闭合</p></section><custom><h3>标题</h3></custom>'

    expect(toRichTextHtml(input)).toBe('<p>正文<strong>未闭合</strong></p><h3>标题</h3>')
  })

  it('忽略无效样式、空表格行和无效结束标签', () => {
    const input =
      '<p style="text-align:invalid">文本</p><table><tr></tr></table><p>结束</p></td>' +
      '<ol start="bad"><span>杂项</span><li><p>项</p></li></ol><ul>  <li>列表</li></ul>'

    expect(toRichTextHtml(input)).toBe(
      '<p>文本</p><p>结束</p><span>杂项</span><p>1. 项</p><ul><li>列表</li></ul>',
    )
  })

  it('空内容返回空字符串', () => {
    expect(toRichTextHtml('')).toBe('')
    expect(toRichTextHtml('   ')).toBe('')
    expect(toRichTextHtml(null as unknown as string)).toBe('')
  })
})
