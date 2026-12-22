import { normalizeHttpUrl } from '@/shared/utils/url'

type TextNode = {
  type: 'text'
  value: string
}

type ElementNode = {
  type: 'element'
  tag: string
  attrs: string
  children: HtmlNode[]
}

type HtmlNode = TextNode | ElementNode

type StackFrame = {
  tag: string
  attrs: string
  children: HtmlNode[]
}

const BLOCKED_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'svg',
  'math',
  'template',
  'noscript',
])
const VOID_TAGS = new Set(['br', 'img'])
const HEADING_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'])
const INLINE_TAG_MAP: Readonly<Record<string, string>> = {
  b: 'strong',
  strong: 'strong',
  em: 'i',
  i: 'i',
  s: 'del',
  strike: 'del',
  del: 'del',
  u: 'u',
  big: 'big',
  small: 'small',
}
const ALIGN_VALUES = new Set(['left', 'center', 'right', 'justify'])
const BLOCK_QUOTE_CHILDREN = new Set([
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'table',
  'blockquote',
])
const BLOCK_CONTENT_TAGS = new Set(['ul', 'ol', 'table', 'blockquote'])
const TAG_PATTERN = /<!--[\s\S]*?-->|<(\/?)([A-Za-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'"<>])*)(\/?)>/g

function decodeAttribute(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
}

function parseAttributes(rawAttributes: string): Record<string, string> {
  const attributes: Record<string, string> = {}
  const attributePattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g
  const source = rawAttributes.replace(/\s*\/\s*$/, '')
  let match: RegExpExecArray | null

  while ((match = attributePattern.exec(source)) !== null) {
    const name = match[1]?.toLowerCase()
    if (!name) {
      continue
    }

    const rawValue = match[2] ?? match[3] ?? match[4] ?? ''
    attributes[name] = decodeAttribute(rawValue)
  }

  return attributes
}

function getTextAlignStyle(rawAttributes: string): string {
  const style = parseAttributes(rawAttributes).style
  if (!style) {
    return ''
  }

  for (const declaration of style.split(';')) {
    const separator = declaration.indexOf(':')
    if (separator < 0) {
      continue
    }

    const property = declaration.slice(0, separator).trim().toLowerCase()
    if (property !== 'text-align') {
      continue
    }

    const value = declaration
      .slice(separator + 1)
      .trim()
      .toLowerCase()
    if (ALIGN_VALUES.has(value)) {
      return ` style="text-align:${value}"`
    }
  }

  return ''
}

function escapeText(value: string): string {
  return value
    .replace(/&(?!#\d+|#x[0-9a-f]+|[a-z][a-z0-9]+;)/gi, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function appendText(children: HtmlNode[], value: string): void {
  if (value) {
    children.push({ type: 'text', value })
  }
}

function closeTag(stack: StackFrame[], tag: string): void {
  let index = -1
  for (let current = stack.length - 1; current > 0; current -= 1) {
    if (stack[current].tag === tag) {
      index = current
      break
    }
  }

  if (index < 1) {
    return
  }

  while (stack.length > index) {
    const frame = stack.pop()
    if (!frame) {
      break
    }

    const parent = stack[stack.length - 1]
    parent.children.push({
      type: 'element',
      tag: frame.tag,
      attrs: frame.attrs,
      children: frame.children,
    })
  }
}

function parseHtml(html: string): HtmlNode[] {
  const root: HtmlNode[] = []
  const stack: StackFrame[] = [{ tag: '', attrs: '', children: root }]
  const pattern = new RegExp(TAG_PATTERN.source, TAG_PATTERN.flags)
  let cursor = 0
  let match: RegExpExecArray | null

  while ((match = pattern.exec(html)) !== null) {
    if (match.index > cursor) {
      appendText(stack[stack.length - 1].children, html.slice(cursor, match.index))
    }

    cursor = match.index + match[0].length
    if (match[0].startsWith('<!--')) {
      continue
    }

    const closing = match[1] === '/'
    const tag = (match[2] ?? '').toLowerCase()
    const rawAttributes = match[3] ?? ''
    const selfClosing = match[4] === '/' || VOID_TAGS.has(tag)
    if (!tag) {
      continue
    }

    if (closing) {
      closeTag(stack, tag)
      continue
    }

    if (selfClosing) {
      stack[stack.length - 1].children.push({
        type: 'element',
        tag,
        attrs: rawAttributes,
        children: [],
      })
      continue
    }

    stack.push({ tag, attrs: rawAttributes, children: [] })
  }

  if (cursor < html.length) {
    appendText(stack[stack.length - 1].children, html.slice(cursor))
  }

  while (stack.length > 1) {
    const frame = stack.pop()
    if (!frame) {
      break
    }
    const parent = stack[stack.length - 1]
    parent.children.push({
      type: 'element',
      tag: frame.tag,
      attrs: frame.attrs,
      children: frame.children,
    })
  }

  return root
}

function renderContainer(children: readonly HtmlNode[]): string {
  return children.map((child) => renderNode(child)).join('')
}

function renderInlineContent(children: readonly HtmlNode[]): string {
  return children
    .map((child) => {
      if (child.type === 'text') {
        return escapeText(child.value)
      }
      if (BLOCKED_TAGS.has(child.tag)) {
        return ''
      }
      if (
        child.tag === 'ul' ||
        child.tag === 'ol' ||
        child.tag === 'table' ||
        child.tag === 'blockquote'
      ) {
        return ''
      }
      if (
        child.tag === 'br' ||
        child.tag === 'img' ||
        child.tag === 'a' ||
        child.tag === 'span' ||
        INLINE_TAG_MAP[child.tag]
      ) {
        return renderNode(child)
      }
      return renderInlineContent(child.children)
    })
    .join('')
}

function renderBlockContent(children: readonly HtmlNode[]): string {
  return children
    .map((child) => {
      if (child.type === 'text' || BLOCKED_TAGS.has(child.tag)) {
        return ''
      }
      if (BLOCK_CONTENT_TAGS.has(child.tag)) {
        return renderNode(child)
      }
      return renderBlockContent(child.children)
    })
    .join('')
}

function renderTextBlock(
  tag: 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6',
  node: ElementNode,
): string {
  const inline = renderInlineContent(node.children)
  const blocks = renderBlockContent(node.children)
  const style = getTextAlignStyle(node.attrs)
  const block = inline ? `<${tag}${style}>${inline}</${tag}>` : ''
  return `${block}${blocks}`
}

function renderImage(node: ElementNode): string {
  const attributes = parseAttributes(node.attrs)
  const src = normalizeHttpUrl(attributes.src)
  if (!src) {
    return ''
  }

  return `<img src="${escapeAttribute(src)}"/>`
}

function renderAnchor(node: ElementNode): string {
  const content = renderInlineContent(node.children)
  const href = normalizeHttpUrl(parseAttributes(node.attrs).href)
  if (!href) {
    return content
  }

  return `<a href="${escapeAttribute(href)}">${content}</a>`
}

function renderInlineElement(node: ElementNode, tag: string): string {
  return `<${tag}>${renderInlineContent(node.children)}</${tag}>`
}

function renderSpan(node: ElementNode): string {
  return `<span${getTextAlignStyle(node.attrs)}>${renderInlineContent(node.children)}</span>`
}

function renderListItem(node: ElementNode): string {
  const inline = renderInlineContent(node.children)
  const blocks = renderBlockContent(node.children)
  return `<li${getTextAlignStyle(node.attrs)}>${inline}${blocks}</li>`
}

function renderUnorderedList(node: ElementNode): string {
  const content = node.children
    .map((child) => {
      if (child.type === 'text') {
        return child.value.trim() ? escapeText(child.value) : ''
      }
      if (child.tag === 'li') {
        return renderListItem(child)
      }
      return renderNode(child)
    })
    .join('')

  return `<ul>${content}</ul>`
}

function getOrderedListStart(rawAttributes: string): number {
  const start = Number.parseInt(parseAttributes(rawAttributes).start ?? '', 10)
  return Number.isInteger(start) && start > 0 ? start : 1
}

function renderOrderedList(node: ElementNode): string {
  let index = getOrderedListStart(node.attrs)
  const parts: string[] = []

  for (const child of node.children) {
    if (child.type === 'text') {
      if (child.value.trim()) {
        parts.push(escapeText(child.value))
      }
      continue
    }

    if (child.tag !== 'li') {
      const rendered = renderNode(child)
      if (rendered) {
        parts.push(rendered)
      }
      continue
    }

    const current = index
    index += 1
    const inline = renderInlineContent(child.children)
    const blocks = renderBlockContent(child.children)
    parts.push(`${inline ? `<p>${current}. ${inline}</p>` : `<p>${current}.</p>`}${blocks}`)
  }

  return parts.join('')
}

function renderBlockquote(node: ElementNode): string {
  const parts: string[] = []
  let inlineBuffer = ''

  const flushInlineBuffer = (): void => {
    const inline = inlineBuffer.trim()
    if (inline) {
      parts.push(`<p>${inline}</p>`)
    }
    inlineBuffer = ''
  }

  for (const child of node.children) {
    if (child.type === 'element' && BLOCK_QUOTE_CHILDREN.has(child.tag)) {
      flushInlineBuffer()
      const block = renderNode(child)
      if (block) {
        parts.push(block)
      }
      continue
    }
    inlineBuffer += renderNode(child)
  }

  flushInlineBuffer()
  return parts.join('')
}
function collectTableRows(node: ElementNode): ElementNode[] {
  const rows: ElementNode[] = []

  for (const child of node.children) {
    if (child.type !== 'element' || child.tag === 'table') {
      continue
    }
    if (child.tag === 'tr') {
      rows.push(child)
      continue
    }
    rows.push(...collectTableRows(child))
  }

  return rows
}

function renderTable(node: ElementNode): string {
  const rows = collectTableRows(node)
  if (rows.length === 0) {
    return renderContainer(node.children)
  }

  return rows
    .map((row) => {
      const cells = row.children.filter(
        (child): child is ElementNode =>
          child.type === 'element' && (child.tag === 'td' || child.tag === 'th'),
      )
      if (cells.length === 0) {
        return ''
      }

      const content = cells.map((cell) => {
        const rendered = renderInlineContent(cell.children)
        if (!rendered) {
          return ''
        }
        return cell.tag === 'th' ? `<strong>${rendered}</strong>` : rendered
      })
      return `<p>${content.join(' | ')}</p>`
    })
    .join('')
}

function renderNode(node: HtmlNode): string {
  if (node.type === 'text') {
    return escapeText(node.value)
  }

  const { tag } = node
  if (BLOCKED_TAGS.has(tag)) {
    return ''
  }
  if (tag === 'br') {
    return '<br/>'
  }
  if (tag === 'img') {
    return renderImage(node)
  }
  if (tag === 'a') {
    return renderAnchor(node)
  }
  if (tag === 'span') {
    return renderSpan(node)
  }
  if (INLINE_TAG_MAP[tag]) {
    return renderInlineElement(node, INLINE_TAG_MAP[tag])
  }
  if (tag === 'p' || HEADING_TAGS.has(tag)) {
    return renderTextBlock(tag as 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6', node)
  }
  if (tag === 'ul') {
    return renderUnorderedList(node)
  }
  if (tag === 'ol') {
    return renderOrderedList(node)
  }
  if (tag === 'li') {
    return renderListItem(node)
  }
  if (tag === 'blockquote') {
    return renderBlockquote(node)
  }
  if (tag === 'table') {
    return renderTable(node)
  }

  return renderContainer(node.children)
}

/** 清洗文章 HTML 并转换为 rich-text 支持的标签与结构。 */
export function toRichTextHtml(html: string): string {
  if (typeof html !== 'string' || html.trim().length === 0) {
    return ''
  }

  const prepared = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
  return renderContainer(parseHtml(prepared)).trim()
}
