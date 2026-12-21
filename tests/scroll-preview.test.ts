import { expect, it } from "bun:test"
import { ACHIEVEMENTS } from "~/data/achievements"
import { ERA_VOICES } from "~/data/era-voices"
import { buildScroll } from "~/services/scroll-narration"
import images from "~/data/scroll-share.json"
import { scrollArtwork } from "~/ui/scroll-preview"

const payload = { name: "寄件人", line: "私语", visitedIds: ["other", "demo", "gone"], ganzhi: "丙午", term: "大雪" }
const museums = [{ id: "other", name: "无关馆" }, { id: "demo", name: "示例馆" }]
const dynasties = Object.keys(ERA_VOICES).map(id => ({
  id, name: id === "tang" ? "唐朝" : id,
  recommendedMuseums: id === "tang" ? [{ museumId: "demo" }] : [],
}))
const catalog = { museums, dynasties }

it("uses the stamped or focused instrument, preserving ensemble and missing-era covers", () => {
  const tune = (era?: string, visitedIds = payload.visitedIds) =>
    scrollArtwork(buildScroll({ kind: "tune", payload: { ...payload, era, visitedIds } }, catalog))
  expect(tune()).toEqual({ key: "tune-pipa", alt: "寄此曲 · 唐 · 琵琶" })
  expect(tune(undefined, []).key).toBe("tune")
  expect(tune("retired").key).toBe("tune")
  for (const [era, { inst, voice }] of Object.entries(ERA_VOICES)) {
    expect(tune(era).key).toBe("tune-" + voice)
    expect(tune(era).alt).toContain(inst)
  }
})

it("matches every achievement even without any matching museum pictures", () => {
  for (const { id, name, seal } of ACHIEVEMENTS) {
    const b = buildScroll({ kind: "seal", payload: { ...payload, achId: id } }, catalog)
    expect(scrollArtwork(b)).toEqual({ key: "seal-" + id, alt: `寄此印 · ${name}「${seal}」` })
  }
})

it("counts only surviving stamps and keeps personal fields out of image metadata", () => {
  for (const kind of ["voyage", "scroll"] as const) {
    const art = scrollArtwork(buildScroll({ kind, payload }, catalog))
    expect(art.key).toBe(kind + "-2")
    expect(art.alt).toContain("2")
    expect(art.alt).not.toMatch(/寄件人|私语|示例馆|无关馆/)
  }
})

it("ships one distinct JPEG per instrument, achievement and stamp-count variant", () => {
  const keys = [
    ...new Set(Object.values(ERA_VOICES).map(v => "tune-" + v.voice)),
    ...ACHIEVEMENTS.map(a => "seal-" + a.id),
    ...["voyage", "scroll"].flatMap(kind => [0, 1, 2, 3].map(n => kind + "-" + n)),
  ]
  const jpgs: Record<string, string> = images
  for (const key of [...keys, "seal", "tune"]) expect(jpgs[key]).toStartWith("/9j/")
  expect(new Set(keys.map(key => jpgs[key])).size).toBe(keys.length)
})
