import { Buffer } from "node:buffer"
import scrollImages from "~/data/scroll-share.json"
import bookImages from "~/data/book-share.json"
import type { Cover } from "~/ui/map-preview"
import { COVER_BASE64 } from "~/data/share"
import { Elysia } from "elysia"
import { STRATA_MODULE } from "~/ui/client/strata"
import { DYNASTY_TERRITORY_JSON } from "~/data/dynasty-territory"
import { PLACE_LINEAGES } from "~/data/place-names"
import { THREADS } from "~/data/threads"

function shortHash(s: string): string {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(36)
}

// Content-hashed URLs so assets can be cached forever and still update on deploy.
export const STRATA_SRC = `/assets/strata.js?v=${shortHash(STRATA_MODULE)}`
/** Approximate dynasty territories — shared by the 3D strata and the 2D map. */
export const TERRITORY_SRC = `/assets/territories.json?v=${shortHash(DYNASTY_TERRITORY_JSON)}`
const PLACE_NAMES_JSON = JSON.stringify(PLACE_LINEAGES)
/** City-level era names for 脚下千年, fetched the first time the panel opens. */
export const PLACE_NAMES_SRC = `/assets/place-names.json?v=${shortHash(PLACE_NAMES_JSON)}`
const THREADS_JSON = JSON.stringify(THREADS)
/** 循迹 threads, fetched when the tab or a back-link first needs them. */
export const THREADS_SRC = `/assets/threads.json?v=${shortHash(THREADS_JSON)}`

const IMMUTABLE = "public, max-age=31536000, immutable"

export const COVER_SRC = `/assets/cover-${shortHash(COVER_BASE64)}.jpg`
const cover = Buffer.from(COVER_BASE64, "base64")

// Only the small URL manifest goes into the map. Never replace the reader's originals.
export const BOOK_COVERS: Record<string, Cover> = {}
const squares = new Map<string, { bytes: Buffer<ArrayBuffer>; link?: string }>()
for (const [id, { original, jpeg }] of Object.entries(bookImages)) {
  const cover = THREADS.find(t => t.id === id)?.cover
  if (!cover || cover.src !== original) continue
  const key = id + "-" + shortHash(jpeg) + ".jpg"
  const attributed = cover.license === "CC BY-SA 4.0"
  const alt = attributed ? cover.work + " · " + cover.by + " · 方形裁剪 · " + cover.license : cover.work
  const link = attributed && cover.commons
    ? `<${encodeURI(cover.commons)}>; rel="original", <https://creativecommons.org/licenses/by-sa/4.0/>; rel="license"`
    : undefined
  BOOK_COVERS[id] = { src: "/assets/books/" + key, w: 480, h: 480, alt }
  squares.set(key, { bytes: Buffer.from(jpeg, "base64"), link })
}

const scrollURLs = new Map<string, string>()
const scrollJPEGs = new Map<string, string>()
for (const [id, jpeg] of Object.entries(scrollImages)) {
  const key = id + "-" + shortHash(jpeg) + ".jpg"
  scrollURLs.set(id, "/assets/scrolls/" + key)
  scrollJPEGs.set(key, jpeg)
}

export function scrollCover({ key, alt }: { key: string; alt: string }): Cover {
  // New instruments and achievements may precede the next artwork export.
  const kind = key.split("-")[0]!
  const fallback = kind === "scroll" || kind === "voyage" ? kind + "-0" : kind
  const src = scrollURLs.get(key) ?? scrollURLs.get(fallback)!
  return { src, alt, w: 360, h: 360 }
}

export const assetsRoute = new Elysia()
  .get("/assets/scrolls/:key", ({ params }) => {
    const jpeg = scrollJPEGs.get(params.key)
    if (!jpeg) return new Response("Not found", { status: 404 })
    return new Response(Buffer.from(jpeg, "base64"), { headers: { "Content-Type": "image/jpeg", "Cache-Control": IMMUTABLE } })
  })
  .get("/assets/books/:key", ({ params }) => {
    const square = squares.get(params.key)
    if (!square) return new Response("Not found", { status: 404 })
    const headers = new Headers({ "Content-Type": "image/jpeg", "Cache-Control": IMMUTABLE })
    if (square.link) headers.set("Link", square.link)
    return new Response(square.bytes, { headers })
  })
  .get(COVER_SRC, () => new Response(cover, {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": IMMUTABLE },
  }))
  .get(
    "/assets/strata.js",
    () =>
      new Response(STRATA_MODULE, {
        headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": IMMUTABLE },
      }),
  )
  .get(
    "/assets/territories.json",
    () =>
      new Response(DYNASTY_TERRITORY_JSON, {
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": IMMUTABLE },
      }),
  )
  .get(
    "/assets/place-names.json",
    () =>
      new Response(PLACE_NAMES_JSON, {
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": IMMUTABLE },
      }),
  )
  .get(
    "/assets/threads.json",
    () =>
      new Response(THREADS_JSON, {
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": IMMUTABLE },
      }),
  )
