import { expect, it } from "bun:test"
import { ERA_VOICES } from "~/data/era-voices"
import { APP_SCRIPT } from "~/ui/client/app"
import { ERA_SYNTH_SCRIPT } from "~/ui/client/era-synth"
import { STRATA_MODULE } from "~/ui/client/strata"

// Run the score generator from the shipped module without constructing the WebGL scene.
function compose(links: number[][] = []) {
  const win: any = {}
  new Function("window", ERA_SYNTH_SCRIPT)(win)
  const score = STRATA_MODULE.slice(STRATA_MODULE.indexOf("let BEAT ="), STRATA_MODULE.indexOf("async function renderTune"))
  return new Function("synth", "ERA", "links", `
    const { VOICES, MAX_DEG, degFreq } = synth
    const layers = Object.keys(ERA).map(id => ({ id })), N = layers.length
    const museums = links.map(links => ({ links })), strings = links.map((_, m) => ({ m, note: m }))
    ${score}
    return (focus, options) => balance(compose(focus, options))
  `)(win.EraSynth, ERA_VOICES, links)
}

it("an unstamped 百代合奏 plays the full stack on both sides, with no invented stamps", () => {
  const eras = Object.keys(ERA_VOICES).map((_, i) => i)
  const score = compose()(-1, { seed: 0 })
  expect(score).toEqual(compose()(-1, { seed: 0, eras }))
  expect(score.lay.at(-1).act).toEqual(eras)
  expect(new Set(score.ev.map((e: any) => e.voice)).size).toBeGreaterThan(5)
  expect(score.ev.every((e: any) => !e.st)).toBe(true)
})

it("a stamped ensemble keeps its collected layers and a focused era stays solo", () => {
  const play = compose([[0, 1], [1, 2]])
  expect(play(-1, { seed: 42 }).lay.at(-1).act).toEqual([0, 1, 2])
  const solo = play(1, { seed: 42 })
  expect(solo.lay).toHaveLength(1)
  expect(solo.lay[0].act).toEqual([1])
})

it("封卷 sends the played visits even when the current passport changes", async () => {
  let send: any, body: any
  const win = { addEventListener() {}, MuseumStrata: {
    init(_el: any, _data: any, cb: any) { send = cb.onSend; return true },
    setActive() {}, update() {},
  } }
  const doc = { addEventListener() {}, getElementById: () => ({}) }
  const app = new Function("window", "document", "fetch", "setTimeout",
    APP_SCRIPT + "\nreturn window.museumApp()")(win, doc, (_url: string, init: any) => {
      body = JSON.parse(init.body)
      return Response.json({ url: "/s/abcdefgh" })
    }, () => {})
  app.flashToast = () => {}
  app.initStrata()
  const tune = { kind: "tune", seed: 0, era: null, visitedIds: ["beilin", "banpo"] }
  send(tune)
  app.visits.ids = ["hebei"]
  await app.jiSeal()
  expect(body).toMatchObject(tune)
})
