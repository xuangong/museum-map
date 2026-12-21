import { ERA_VOICES } from "~/data/era-voices"
import type { BuiltScroll } from "~/services/scroll-narration"

// Identify public artwork from the same frozen content as the scroll. Never key
// cached images by a sender, personal inscription, scroll ID or museum list.
export function scrollArtwork(b: BuiltScroll) {
  switch (b.kind) {
    case "seal":
      return b.seal
        ? { key: "seal-" + b.seal.id, alt: `寄此印 · ${b.seal.name}「${b.seal.seal}」` }
        : { key: "seal", alt: "寄此印 · 成就印章" }
    case "tune": {
      // An unfocused performance may still have just one stamped layer.
      const layer = b.notes.length === 1 ? b.notes[0] : undefined
      const instrument = layer && ERA_VOICES[layer.dynastyId]
      return layer && instrument
        ? { key: "tune-" + instrument.voice, alt: `寄此曲 · ${layer.title} · ${instrument.inst}` }
        : { key: "tune", alt: "寄此曲 · 历代乐器" }
    }
    case "voyage":
      return { key: "voyage-" + Math.min(3, b.seals.length), alt: `寄此行 · ${b.seals.length} 馆足迹` }
    case "scroll":
      return { key: "scroll-" + Math.min(3, b.seals.length), alt: `寄一卷 · ${b.seals.length} 枚馆印的收藏手卷` }
  }
}
