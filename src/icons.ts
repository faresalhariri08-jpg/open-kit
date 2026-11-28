import { AudioLines, Binary, Braces, CaseSensitive, FileStack, Files, GraduationCap, Hash, Image, ImageDown, ImageOff, KeyRound, LayoutGrid, LockKeyhole, Network, Palette, QrCode, ReceiptText, Ruler, Scan, Scissors, Shapes, Text, Timer, type LucideIcon } from 'lucide-react'

const icons: Record<string, LucideIcon> = {
  pdf: FileStack, image: Image, media: AudioLines, privacy: LockKeyhole, developer: Braces, networking: Network,
  text: Text, business: ReceiptText, education: GraduationCap, design: Palette, general: Shapes,
  files: Files, 'image-down': ImageDown, qr: QrCode, braces: Braces, key: KeyRound, scissors: Scissors, scan: Scan,
  'image-off': ImageOff, audio: AudioLines, lock: LockKeyhole, binary: Binary, hash: Hash, network: Network,
  case: CaseSensitive, receipt: ReceiptText, cap: GraduationCap, timer: Timer, palette: Palette, ruler: Ruler,
}
export function icon(name: string) { return icons[name] ?? LayoutGrid }
