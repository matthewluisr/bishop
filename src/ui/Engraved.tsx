import { useState } from 'react'
import { calm } from '../lib/calm'

/** Words that get engraved: fine lines that swell until the letters are full. Once they are, it's plain text. See `.engraved` in `index.css`. */
export function Engraved({ children: text }: { children: string }) {
  const [done, setDone] = useState(calm)
  return done ? text : <span className="engraved" onAnimationEnd={() => setDone(true)}>{text}</span>
}
