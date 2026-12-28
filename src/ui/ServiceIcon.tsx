import { useId } from 'react'
import { AudioLines, BookOpen, ChartNoAxesColumn, Crop, Database, EyeOff, FileDigit, FileSignature, Gauge, Glasses, Globe, Inbox, KeyRound, Layers2, ListChecks, MessageCircleQuestionMark, MicVocal, PenLine, ScanSearch, ScrollText, Signature, SlidersHorizontal, Speech, UserRoundCheck, UserRoundSearch, UsersRound, VenetianMask, WandSparkles, createLucideIcon, type LucideIcon } from 'lucide-react'
import type { Place } from '../data/services'

/** A person in a camera's frame. Like every picture here, it has no eyes and no mouth. */
export const ScanHead = createLucideIcon('ScanHead', [...['M3 7V5a2 2 0 0 1 2-2h2', 'M17 3h2a2 2 0 0 1 2 2v2', 'M21 17v2a2 2 0 0 1-2 2h-2', 'M7 21H5a2 2 0 0 1-2-2v-2', 'M7 17.2a5.1 5.1 0 0 1 10 0'].map(d => ['path', { d, key: d }] as ['path', { d: string; key: string }]), ['circle', { cx: '12', cy: '9.6', r: '3.2', key: 'head' }]])
const icons: Partial<Record<Place['id'], LucideIcon>> = {
  'full-check': UserRoundCheck,
  'face-matching': UsersRound, 'face-search-inhouse': UserRoundSearch, 'face-search-external': Globe, 'face-detection': ScanHead, 'face-attributes': Glasses, 'spoof-detection': VenetianMask, 'face-liveness': SlidersHorizontal,
  'voice-liveness': AudioLines, 'voice-biometrics': Speech, 'voice-identification': MicVocal,
  'signature-extraction': FileSignature, 'signature-biometrics': Signature, 'signature-simulation': PenLine,
  'nudity-detection': EyeOff, 'sensitive-crop': ScanSearch, 'deepfake-detection': Layers2,
  'image-enhancer': WandSparkles, 'image-cropper': Crop, 'image-quality-check': Gauge, 'encoding-converter': FileDigit,
  'decision-model': MessageCircleQuestionMark, 'model-registry': Database,
}
const pages: Record<string, LucideIcon> = { '/users': UsersRound, '/users/review': ListChecks, '/roles': KeyRound, '/requests': Inbox, '/activity': ScrollText, '/activity/usage': ChartNoAxesColumn, '/docs': BookOpen }

/** An icon in two fine lines, as an engraver would draw it: one broad line with its middle taken out. The inks run through it from left to right, and `Inks` has them. */
function Fine({ of: Icon, className }: { of?: LucideIcon; className: string }) {
  const id = useId()
  return Icon && <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={`icon ${className}`}>
    <mask id={id} maskUnits="userSpaceOnUse" x="-2" y="-2" width="28" height="28"><rect x="-2" y="-2" width="28" height="28" fill="#fff" /><Icon size={24} color="#000" strokeWidth={1} /></mask>
    <g mask={`url(#${id})`}><Icon size={24} color="url(#inks)" strokeWidth={2.7} /></g>
  </svg>
}
/** The colors of the icons and of the assistant's bishop. They're on the page once. */
export const Inks = () => {
  const stops = [['0', 'left'], ['.38', 'middle'], ['.68', 'turn'], ['1', 'right']].map(([at, ink]) => <stop key={at} offset={at} stopColor={`var(--ink-${ink})`} />)
  return <svg width="0" height="0" aria-hidden="true" className="absolute"><defs><linearGradient id="inks" gradientUnits="userSpaceOnUse" x1="1" x2="23" y1="0" y2="0">{stops}</linearGradient><linearGradient id="mesh">{stops}</linearGradient></defs></svg>
}
/** These are decoration: the name always stands next to them. */
export const ServiceIcon = ({ id, className = 'size-[1.9rem]' }: { id: Place['id']; className?: string }) => <Fine of={icons[id]} className={className} />
export const PageIcon = ({ to, className = 'size-[1.9rem]' }: { to: string; className?: string }) => <Fine of={pages[to]} className={className} />
