// bun scripts/book-share.ts <directory of original cover JPEGs>   (requires ImageMagick)
// Coordinates refer to the original artwork, not the reader's CSS object-position.
import { THREADS } from "../src/data/threads"
import { join, basename } from "node:path"

const squares: Record<string, [number, number, number]> = {
  // left, top, side in pixels
  xuanzang: [24, 122, 488],
  sushi: [0, 0, 699],
  zhangqian: [25, 255, 880],
  libai: [0, 270, 469],
  "dufu-763": [0, 252, 815],
  wentianxiang: [140, 0, 660],
  "libai-baidi": [170, 0, 800],
  "wangwei-anxi": [180, 85, 900],
}

const dir = process.argv[2]
if (!dir) throw new Error("Expected original image directory")
const images: Record<string, { original: string; jpeg: string }> = {}
for (const { id, cover } of THREADS) {
  if (!cover || !squares[id]) continue
  const [x, y, size] = squares[id]
  if (size + x > cover.w || size + y > cover.h) throw new Error("Crop outside " + id)
  const source = join(dir, basename(cover.src))
  const result = Bun.spawnSync(["magick", source, "-crop", `${size}x${size}+${x}+${y}`,
    "+repage", "-resize", "480x480", "-strip", "-quality", "89", "jpeg:-"])
  if (result.exitCode) throw new Error(result.stderr.toString())
  images[id] = { original: cover.src, jpeg: result.stdout.toString("base64") }
}
await Bun.write("src/data/book-share.json", JSON.stringify(images, null, 2) + "\n")
