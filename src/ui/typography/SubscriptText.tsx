import type { ReactNode } from 'react'

const SUBSCRIPT_RE = /([A-Za-z])(\d+(?:,\d+)*)/g

/** План Б §5.5: ASCII-индексы из трейса (z1, W2) рендерятся как z<sub>1</sub>, W<sub>2</sub>.
 *  Группа индекса — цифры с запятыми МЕЖДУ цифрами целиком (план 4.1-14,
 *  блок 2.4: нотация узлов w1,1 → w<sub>1,1</sub>); хвостовая запятая (список
 *  «x1, x2») не съедается — остаётся в базовой строке. */
export function SubscriptText({ text }: { text: string }) {
  const parts: ReactNode[] = []
  let last = 0
  for (let m = SUBSCRIPT_RE.exec(text); m !== null; m = SUBSCRIPT_RE.exec(text)) {
    if (m.index > last) parts.push(text.slice(last, m.index))
    parts.push(m[1])
    parts.push(<sub key={m.index}>{m[2]}</sub>)
    last = m.index + m[0].length
  }
  if (last < text.length) parts.push(text.slice(last))
  return parts
}
