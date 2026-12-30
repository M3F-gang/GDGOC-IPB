import { Fragment, type ReactNode } from 'react'

function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g)
  return parts.filter(Boolean).map((part, index) => {
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index}>{part.slice(2, -2)}</strong>
    }
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={index} className="rounded bg-[#f1f5f9] px-1 py-0.5 font-mono text-[12px] text-[#0f172a]">
          {part.slice(1, -1)}
        </code>
      )
    }
    if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) {
      return <em key={index}>{part.slice(1, -1)}</em>
    }
    return <Fragment key={index}>{part}</Fragment>
  })
}

export default function MarkdownAnswer({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const blocks: ReactNode[] = []
  let list: { ordered: boolean; items: string[] } | null = null
  let code: string[] | null = null

  function flushList() {
    if (!list) return
    const items = list.items.map((item, index) => <li key={index}>{renderInline(item)}</li>)
    blocks.push(
      list.ordered ? (
        <ol key={`list-${blocks.length}`} className="m-0 grid list-decimal gap-1 pl-5">{items}</ol>
      ) : (
        <ul key={`list-${blocks.length}`} className="m-0 grid list-disc gap-1 pl-5">{items}</ul>
      ),
    )
    list = null
  }

  for (const raw of lines) {
    const line = raw.trimEnd()
    if (code) {
      if (line.trim().startsWith('```')) {
        blocks.push(
          <pre key={`code-${blocks.length}`} className="m-0 overflow-x-auto rounded-md bg-[#f1f5f9] p-3 font-mono text-[12px] text-[#0f172a]">
            {code.join('\n')}
          </pre>,
        )
        code = null
      } else {
        code.push(raw)
      }
      continue
    }
    if (line.trim().startsWith('```')) {
      flushList()
      code = []
      continue
    }
    const heading = line.match(/^\s*#{1,4}\s+(.*)$/)
    if (heading) {
      flushList()
      blocks.push(<p key={`heading-${blocks.length}`} className="m-0 font-bold text-[#0f172a]">{renderInline(heading[1])}</p>)
      continue
    }
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/)
    if (bullet) {
      if (list && list.ordered) flushList()
      if (!list) list = { ordered: false, items: [] }
      list.items.push(bullet[1])
      continue
    }
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/)
    if (numbered) {
      if (list && !list.ordered) flushList()
      if (!list) list = { ordered: true, items: [] }
      list.items.push(numbered[1])
      continue
    }
    if (line.trim() === '') {
      flushList()
      continue
    }
    flushList()
    blocks.push(<p key={`line-${blocks.length}`} className="m-0">{renderInline(line)}</p>)
  }
  if (list) flushList()
  if (code) {
    blocks.push(
      <pre key={`code-${blocks.length}`} className="m-0 overflow-x-auto rounded-md bg-[#f1f5f9] p-3 font-mono text-[12px] text-[#0f172a]">
        {code.join('\n')}
      </pre>,
    )
  }

  return <div className="grid gap-1.5 break-words text-[13.5px] leading-relaxed text-[#334155]">{blocks}</div>
}
