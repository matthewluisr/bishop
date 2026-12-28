import { AudioLines, BookOpen, ChartNoAxesColumn, Crop, Database, EyeOff, FileDigit, FileSignature, Gauge, Glasses, Globe, House, Inbox, Info, KeyRound, Layers2, ListChecks, MessageCircleQuestionMark, MicVocal, PenLine, ScanEye, ScanFace, ScrollText, Signature, SlidersHorizontal, Speech, UserRoundCheck, UserRoundSearch, UsersRound, VenetianMask, WandSparkles, type LucideIcon } from 'lucide-react'
import type { Place } from '../data/services'

/** An icon, and which of its strokes are brass. The others are green: what someone brings is green, and what's done with it is brass. */
type Duo = [LucideIcon, string]
const icons: Partial<Record<Place['id'], Duo>> = {
  'full-check': [UserRoundCheck, '3'],
  'face-matching': [UsersRound, '3'], 'face-search-inhouse': [UserRoundSearch, '3 4'], 'face-search-external': [Globe, '2 3'], 'face-detection': [ScanFace, '5 6 7'], 'face-attributes': [Glasses, '4 5'], 'spoof-detection': [VenetianMask, '1 3'], 'face-liveness': [SlidersHorizontal, '3 4 8'],
  'voice-liveness': [AudioLines, '4 5 6'], 'voice-biometrics': [Speech, '2 3'], 'voice-identification': [MicVocal, '2'],
  'signature-extraction': [FileSignature, '1 4'], 'signature-biometrics': [Signature, '2'], 'signature-simulation': [PenLine, '1'],
  'nudity-detection': [EyeOff, '4'], 'sensitive-crop': [ScanEye, '5 6'], 'deepfake-detection': [Layers2, '2'],
  'image-enhancer': [WandSparkles, '3 4 5 6 7 8'], 'image-cropper': [Crop, '2'], 'image-quality-check': [Gauge, '1'], 'encoding-converter': [FileDigit, '3 4 5'],
  'decision-model': [MessageCircleQuestionMark, '2 3'], 'model-registry': [Database, '3'],
}
const pages: Record<string, Duo> = { '/users': [UsersRound, '3'], '/users/review': [ListChecks, '1 2'], '/roles': [KeyRound, '3'], '/requests': [Inbox, '1'], '/activity': [ScrollText, '1 2'], '/activity/usage': [ChartNoAxesColumn, '2'], '/docs': [BookOpen, '1'], '/': [House, '1'], '/about': [Info, '2 3'] }
const Two = ({ of, className }: { of?: Duo; className: string }) => { if (!of) return null; const [Icon, warm] = of; return <Icon aria-hidden="true" strokeWidth={1.75} data-warm={warm} className={`duo shrink-0 ${className}`} /> }
/** These are decoration: the name always stands next to them. */
export const ServiceIcon = ({ id, className = 'size-[1.6rem]' }: { id: Place['id']; className?: string }) => <Two of={icons[id]} className={className} />
export const PageIcon = ({ to, className = 'size-[1.6rem]' }: { to: string; className?: string }) => <Two of={pages[to]} className={className} />
