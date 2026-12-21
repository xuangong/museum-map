import type { MuseumListItem, DynastyFull } from "~/repo/types"
import type { Thread } from "~/data/threads"
import type { PlaceLineage } from "~/data/place-names"

export interface Cover { src: string; alt: string; w?: number; h?: number }
export interface Card { title: string; description: string; path: string; image?: Cover; type?: "article" | "website" }

export function collectionCover(ids: string[], museums: MuseumListItem[]): Cover | undefined {
  const byId = new Map(museums.map(m => [m.id, m]))
  for (const id of ids) {
    const m = byId.get(id)
    if (m?.coverSrc) return { src: m.coverSrc, alt: m.name + "馆藏" }
  }
}

// Also embedded in APP_SCRIPT. Keep this function self-contained and use only public data.
export function mapPreview(view: string, base: Card, museums: MuseumListItem[], dynasties: DynastyFull[], threads: Thread[], places: PlaceLineage[], books: Record<string, Cover>): Card {
  const path = base.path + "?view=" + view
  const [kind, id] = view.split("/")
  if (kind === "x" && /^x\/[a-z0-9-]+(?:\/[ps]?[1-9]\d{0,3})?$/.test(view)) {
    const t = threads.find(x => x.id === id)
    if (t) {
      const c = t.cover
      const position = view.split("/")[2]
      const stop = position?.startsWith("s") ? t.stops[Number(position.slice(1)) - 1] : undefined
      if (position?.startsWith("s") && !stop) return base
      return { path, type: "article", title: (t.mag ? "《" + t.mag + "》" : "") + t.title + (stop ? " · " + stop.name : " · 循迹"),
        description: stop?.story || t.intro || t.deck || t.title,
        image: books[t.id] || (c && { src: c.src, alt: c.work, w: c.w, h: c.h }) }
    }
  }
  if (/^[md]\/[^/]+$/.test(view) && id) {
    const canonical = base.path + "?view=" + kind + "/" + encodeURIComponent(id)
    if (kind === "m") {
      const m = museums.find(x => x.id === id)
      if (m) return { path: canonical, type: "article", title: m.name + " · 中国博物馆地图",
        description: [m.city, m.corePeriod, m.dynastyCoverage].filter(Boolean).join(" · ").slice(0, 150) || "探访" + m.name + "的馆藏与历史。", image: m.coverSrc ? { src: m.coverSrc, alt: m.name + "馆藏" } : undefined }
    } else {
      const d = dynasties.find(x => x.id === id)
      if (d) return { path: canonical, type: "article", title: d.name + " · 朝代地层",
        description: (d.overview || d.period || "探访" + d.name + "的相关博物馆。").slice(0, 150) }
    }
  }
  if (kind === "h" && id && /^h\/-?\d{1,3}(?:\.\d+)?,-?\d{1,3}(?:\.\d+)?$/.test(view)) {
    const [lat, lng] = id.split(",").map(Number) as [number, number]
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      const point = lat.toFixed(4) + "," + lng.toFixed(4)
      const r = Math.PI / 180
      let best = 40, city: PlaceLineage | undefined
      for (const p of places) {
        const a = Math.sin((p.lat - lat) * r / 2) ** 2 + Math.cos(lat * r) * Math.cos(p.lat * r) * Math.sin((p.lng - lng) * r / 2) ** 2
        const km = 12742 * Math.asin(Math.sqrt(a))
        if (km <= best) { best = km; city = p }
      }
      const names = city && [...new Set(city.names.map(n => n.name).filter(n => n !== city.name))].join("、")
      return { path: base.path + "?view=h/" + point, type: "article", title: (city?.name || point) + " · 脚下千年",
        description: (names ? "这里曾叫" + names + "。" : "") + "从" + (city?.name || "坐标 " + point) + "出发，看看附近发生过哪些大事、有哪些博物馆。" }
    }
  }
  return base
}
