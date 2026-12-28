import type { ReactNode } from 'react'

/** What's being checked, mounted on the lines that `Picture` draws. Its size comes from `--u` in `index.css`. */
export const Half = ({ side, children }: { side: 'l' | 'r'; children?: ReactNode }) => <div className={`half ${side}`}>{children}</div>
