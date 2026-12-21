// bun scripts/scroll-share.ts  (requires librsvg, ImageMagick and Songti SC or Noto Serif CJK SC)
// Rasterize the approved artwork offline. No per-request rendering or user data.
import { ERA_VOICES } from "../src/data/era-voices"
import { ACHIEVEMENTS } from "../src/data/achievements"
import { load } from "cheerio"
import { readFileSync } from "node:fs"

const images: Record<string, string> = {}
const source = (name: string) => readFileSync("docs/scroll-share/" + name + ".svg", "utf8")
function render(key: string, svg: string) {
  const png = Bun.spawnSync(["rsvg-convert"], { stdin: Buffer.from(svg) })
  if (png.exitCode) throw new Error(png.stderr.toString())
  const jpg = Bun.spawnSync(["magick", "png:-", "-gravity", "center", "-crop", "630x630+0+0",
    "+repage", "-resize", "360x360", "-strip", "-quality", "86", "jpeg:-"], { stdin: png.stdout })
  if (jpg.exitCode) throw new Error(jpg.stderr.toString())
  images[key] = jpg.stdout.toString("base64")
}

for (const kind of ["voyage", "scroll"]) {
  const svg = source(kind)
  for (let count = 0; count <= 3; count++) {
    const $ = load(svg, { xml: true })
    // Preserve the fixed corner mark on the scroll. Only the trailing three
    // collector marks and the three waypoints reflect the saved stamp count.
    const marks = kind === "voyage" ? $("#slot-stops").children() : $("#slot-collection-seals").children().slice(2)
    if (marks.length !== 3) throw new Error("Unexpected marks on " + kind)
    marks.slice(count).remove()
    render(kind + "-" + count, $.xml())
  }
}

render("seal", source("seal"))
for (const voice of new Set(["ks", ...Object.values(ERA_VOICES).map(v => v.voice)])) {
  const $ = load(source("tune"), { xml: true })
  const part = load(source("instruments/" + voice), { xml: true })
  const instrument = part("#instrument-" + voice)
  if (instrument.length !== 1 || $("#slot-instrument").length !== 1) throw new Error("Missing instrument " + voice)
  $("#slot-instrument").attr("data-voice", voice).html(part.xml(instrument))
  render(voice === "ks" ? "tune" : "tune-" + voice, $.xml())
}

for (const { id, seal } of ACHIEVEMENTS) {
  const chars = Array.from(seal)
  const $ = load(source("seal-" + Math.max(2, chars.length) + "char-demo"), { xml: true })
  const slots = $("#slot-seal-face text")
  if (slots.length !== Math.max(2, chars.length)) throw new Error("Unexpected seal layout for " + id)
  // Single-character layout specified in docs/scroll-share/README.md.
  if (chars.length === 1) {
    slots.first().attr({ x: "132", y: "176", "font-size": "136" }).text(seal)
    slots.last().remove()
  } else {
    slots.each((i, el) => { $(el).text(chars[i]!) })
  }
  render("seal-" + id, $.xml())
}

await Bun.write("src/data/scroll-share.json", JSON.stringify(images, null, 2) + "\n")
