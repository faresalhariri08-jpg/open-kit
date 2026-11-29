declare module 'unicode-name' {
  export function unicodeName(character: string | number): string | undefined
}

declare module '@ffmpeg/core' {
  export type Core = {
    FS: {
      writeFile(path: string, data: Uint8Array): void
      readFile(path: string): Uint8Array<ArrayBuffer>
      unlink(path: string): void
      readdir(path: string): string[]
    }
    exec(...args: string[]): number
    ffprobe(...args: string[]): number
    reset(): void
    setTimeout(milliseconds: number): void
    setLogger(logger: (line: { type: 'stdout' | 'stderr'; message: string }) => void): void
  }
  export default function createCore(options: { wasmBinary: Uint8Array }): Promise<Core>
}

declare module 'wawoff2' {
  export function compress(input: Uint8Array): Promise<Uint8Array>
  export function decompress(input: Uint8Array): Promise<Uint8Array>
}

declare module 'gifenc' {
  export function GIFEncoder(): {
    writeFrame(bits: Uint8Array, width: number, height: number, options: {
      palette: number[][]; transparent?: boolean; transparentIndex?: number; delay?: number; repeat?: number; dispose?: number
    }): void
    finish(): void
    bytes(): Uint8Array
  }
  export function quantize(data: Uint8Array, colors: number, options?: { format: 'rgba4444'; oneBitAlpha: boolean }): number[][]
  export function applyPalette(data: Uint8Array, palette: number[][], format?: 'rgba4444'): Uint8Array
  const module: { GIFEncoder: typeof GIFEncoder, quantize: typeof quantize, applyPalette: typeof applyPalette }
  export default module
}

declare module 'unicode-confusables' {
  export function confusables(value: string): { point: string; similarTo?: string }[]
  export function rectifyConfusion(value: string): string
}
