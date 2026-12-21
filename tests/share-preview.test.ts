import { THREADS } from "~/data/threads"
import { expect, it } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { load } from "cheerio"
import { Miniflare } from "miniflare"
import { createApp, type Env } from "~/index"

it("serves crawler-ready public previews and an anonymous JPEG", async () => {
  const mf = new Miniflare({
    modules: true,
    script: "export default { fetch() { return new Response('') } }",
    d1Databases: ["DB"], kvNamespaces: ["RATE"], r2Buckets: ["IMAGES"],
  })
  try {
    const DB = await mf.getD1Database("DB")
    for (const file of readdirSync("migrations").filter(f => f.endsWith(".sql")).sort()) {
      const sql = readFileSync("migrations/" + file, "utf8").replace(/--.*$/gm, "").replace(/\s+/g, " ")
      await DB.batch(sql.split(";").filter(s => s.trim()).map(s => DB.prepare(s)))
    }
    await DB.exec("INSERT INTO museums(id,name,lat,lng) VALUES('demo','示例馆',30,110)")
    await DB.exec("INSERT INTO users(id,email,email_normalized,created_at,handle) VALUES('a','private@test','private@test',0,'马晓雨')")
    await DB.exec("INSERT INTO visits VALUES('a','demo',1,'私密备注')")
    const RATE = await mf.getKVNamespace("RATE")
    const IMAGES = await mf.getR2Bucket("IMAGES")
    const app = createApp({ DB, RATE, IMAGES } as unknown as Env)
    const get = (path: string) => app.handle(new Request(new URL(path, "http://localhost")))
    const path = "/u/" + encodeURIComponent("马晓雨") + "/map"
    const response = await get(path + "?from=chat")
    expect(response.status).toBe(200)
    const source = await response.text()
    expect(source).not.toMatch(/private@test|私密备注/)
    const early = source.slice(0, source.indexOf("<script>"))
    expect(Buffer.byteLength(early)).toBeLessThan(4096)
    expect(early).not.toMatch(/private@test|私密备注/)
    const $ = load(early)
    expect($("title").text()).toContain("马晓雨的博物馆地图")
    expect($('[property="og:title"]').attr("content")).toBe($("title").text())
    expect($('[property="og:description"]').attr("content")).toContain("1 枚馆印")
    expect($('[property="og:url"]').attr("content")).toBe("https://museum.xianliao.de5.net" + path)
    const image = $('[property="og:image"]').attr("content")!
    expect(image).toMatch(/^https:\/\/museum\.xianliao\.de5\.net\/assets\/.+\.jpg$/)
    expect($('[name="twitter:image"]').attr("content")).toBe(image)
    const jpg = await get(image)
    expect(jpg.status).toBe(200)
    expect(jpg.headers.get("content-type")).toBe("image/jpeg")
    const bytes = Buffer.from(await jpg.arrayBuffer())
    expect(bytes.equals(readFileSync("docs/home-share.jpg"))).toBe(true)
    expect(bytes.readUInt16BE(0)).toBe(0xffd8)
    const sof = bytes.indexOf(Buffer.from([0xff, 0xc0]))
    expect(sof).toBeGreaterThan(0)
    expect(bytes.readUInt16BE(sof + 5)).toBe(630)
    expect(bytes.readUInt16BE(sof + 7)).toBe(1200)

    const name = '访客"&</title><i>'
    await DB.prepare("UPDATE users SET display_name = ?").bind(name).run()
    for (const url of [path, path.replace("/map", ""), "/", "/plaza"]) {
      const page = await get(url)
      expect(page.status).toBe(200)
      const head = load((await page.text()).split("<script>")[0]!)
      expect(head('[property="og:image"]').attr("content")).toBe(image)
      if (url.startsWith("/u/")) {
        expect(head("title").text()).toContain(name)
        expect(head('[property="og:description"]').attr("content")).toContain(name)
        expect(head("i").length).toBe(0)
      }
    }

    const origin = "https://museum.xianliao.de5.net"
    const preview = async (route: string, canonical = route) => {
      const response = await get(route)
      expect(response.status).toBe(200)
      const html = await response.text()
      if (route.startsWith("/s/")) expect(html).not.toMatch(/private@test|私密备注|SECRET|owner-uuid/)
      const head = load(html.split("<script>")[0]!)
      expect(head('[rel="canonical"]').attr("href")).toBe(origin + canonical)
      const og = (key: string) => head('[property="og:' + key + '"]').attr("content")
      expect(og("url")).toBe(origin + canonical)
      expect(head("title").text()).toBe(og("title")!)
      expect(head('[name="description"]').attr("content")).toBe(og("description")!)
      expect(head('[name="twitter:image"]').attr("content")).toBe(og("image")!)
      expect(head('[rel="image_src"]').attr("href")).toBe(og("image")!)
      return og
    }
    for (const book of THREADS) {
      const route = "/?view=x/" + book.id
      const og = await preview(route)
      expect(og("title")).toContain(book.mag!)
      expect(og("description")).toBe(book.intro)
      const src = og("image")!
      expect(src).toStartWith(origin + "/assets/books/" + book.id + "-")
      expect(og("image:alt")).toContain(book.cover!.work)
      expect(og("image:width")).toBe("480")
      expect(og("image:height")).toBe("480")
      const crop = await get(src)
      expect(crop.status).toBe(200)
      expect(crop.headers.get("content-type")).toBe("image/jpeg")
      if (book.id === "libai-baidi") expect(crop.headers.get("link")).toContain("by-sa/4.0")
      const jpg = Buffer.from(await crop.arrayBuffer())
      expect(jpg.readUInt16BE(0)).toBe(0xffd8)
      const marker = jpg.indexOf(Buffer.from([0xff, 0xc0]))
      expect(marker).toBeGreaterThan(0)
      expect(jpg.readUInt16BE(marker + 5)).toBe(480)
      expect(jpg.readUInt16BE(marker + 7)).toBe(480)
    }
    const invite = await preview("/?invite=SECRET", "/")
    expect(invite("title")).toContain("邀请")
    const page = path + "?view=x/xuanzang/p4"
    const west = await preview(page + "&invite=SECRET&from=chat", page)
    expect(west("description")).toStartWith("一个僧人")
    expect(west("image:alt")).toBe("《玄奘负笈图》")
    const stop = await preview("/?view=x/sushi/s3")
    expect(stop("title")).toContain("杭州")
    const here = await preview("/?view=h/34.2600,108.9400")
    expect(here("title")).toContain("西安")
    expect(here("description")).toContain("长安")
    for (const view of ["x/missing", "m/missing", "d/missing", "h/91,0", "x/sushi/s999"]) {
      expect((await preview("/?view=" + view, "/"))("image")).toBe(image)
    }
    await DB.exec("INSERT INTO dynasties(id,name,overview,order_index) VALUES('tang','唐朝','唐代概述',1)")
    expect((await preview("/?view=d/tang"))("description")).toBe("唐代概述")
    expect((await preview("/?view=m/demo"))("image")).toBe(image)
    await DB.exec("INSERT INTO museum_artifacts(museum_id,order_index,name,image_url) VALUES('demo',0,'藏品','/img/demo.jpg')")
    for (const route of ["/?view=m/demo", path, path.replace("/map", "")]) {
      const og = await preview(route)
      expect(og("image")).toBe(origin + "/img/demo.jpg")
      expect(og("image:width")).toBeUndefined()
    }
    expect((await preview("/plaza?sort=recent&page=2"))("title")).toContain("最近活跃")
    const readScroll = async (url: string, key: string) => {
      const og = await preview(url + "?invite=SECRET&from=friend", url)
      expect(og("type")).toBe("article")
      const src = og("image")!
      const prefix = origin + "/assets/scrolls/" + key + "-"
      expect(src).toStartWith(prefix)
      expect(src.slice(prefix.length)).toMatch(/^[a-z0-9]+\.jpg$/)
      expect(og("image:type")).toBe("image/jpeg")
      const response = await get(src)
      expect(response.status).toBe(200)
      expect(response.headers.get("content-type")).toBe("image/jpeg")
      expect(response.headers.get("cache-control")).toContain("immutable")
      const jpeg = Buffer.from(await response.arrayBuffer())
      expect(jpeg.readUInt16BE(0)).toBe(0xffd8)
      const frame = jpeg.indexOf(Buffer.from([0xff, 0xc0]))
      expect(frame).toBeGreaterThan(0)
      const side = jpeg.readUInt16BE(frame + 5)
      expect(side).toBeGreaterThanOrEqual(320)
      expect(jpeg.readUInt16BE(frame + 7)).toBe(side)
      expect(og("image:width")).toBe(String(side))
      expect(og("image:height")).toBe(String(side))
      return { og, jpeg }
    }
    const writeScroll = async (kind: string, key: string, visitedIds: string[], achId = "theme-shiku", era = "tang") => {
      const res = await app.handle(new Request("http://localhost/api/scrolls", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, seed: 42, achId, era, visitedIds, name: "小明", line: "卷内题字" }),
      }))
      expect(res.status).toBe(200)
      const j = await res.json() as { url: string; title: string; description: string }
      const counted = kind === "voyage" || kind === "scroll"
      const saved = await readScroll(j.url, counted ? key + "-" + Math.min(visitedIds.length, 3) : key)
      expect(saved.og("title")).toBe(j.title)
      expect(saved.og("description")).toBe(j.description)
      expect(saved.og("image:alt")).not.toMatch(/小明|卷内题字/)
      return saved
    }
    await DB.exec("INSERT INTO museums(id,name,lat,lng) VALUES('blank','无图馆',31,111)")
    await DB.exec("INSERT INTO dynasties(id,name,order_index) VALUES('song','宋朝',2)")
    const images = new Set<string>()
    for (const [kind, key] of Object.entries({ voyage: "voyage", tune: "tune-pipa", seal: "seal-theme-shiku", scroll: "scroll" })) {
      const saved = await writeScroll(kind, key, ["demo"])
      images.add(saved.jpeg.toString("base64"))
      const blank = await writeScroll(kind, key, ["blank"])
      expect(blank.og("image")).toBe(saved.og("image")!)
      const empty = await writeScroll(kind, key, [])
      if (kind === "voyage" || kind === "scroll") expect(empty.jpeg.equals(saved.jpeg)).toBe(false)
    }
    images.add((await writeScroll("tune", "tune-qin", ["demo"], undefined, "song")).jpeg.toString("base64"))
    const other = await writeScroll("seal", "seal-theme-gudu", ["demo"], "theme-gudu")
    expect(other.og("image:alt")).toContain("古都")
    images.add(other.jpeg.toString("base64"))
    expect(images.size).toBe(6)
    await DB.prepare("INSERT INTO share_scrolls(id,kind,payload,user_id,created_at) VALUES('abcdefgh','tune',?,'owner-uuid',1)")
      .bind(JSON.stringify({ name: "旧卷", visitedIds: ["retired"], seed: 42, ganzhi: "甲辰", term: "大雪" })).run()
    expect((await readScroll("/s/abcdefgh", "tune")).og("title")).toContain("旧卷")
    for (const path of ["/s/bad", "/s/zzzzzzzz"]) {
      const missing = await get(path)
      expect(missing.status).toBe(404)
      const lost = load(await missing.text())
      expect(lost("title").text()).toBe("此卷已佚")
      expect(lost('[property="og:image"]').length).toBe(0)
    }
    expect((await get("/assets/scrolls/unknown.jpg")).status).toBe(404)
  } finally {
    await mf.dispose()
  }
})
