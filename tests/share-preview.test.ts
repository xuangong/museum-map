import { expect, it } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { load } from "cheerio"
import { Miniflare } from "miniflare"
import { createApp, type Env } from "~/index"

it("serves crawler-ready public previews and an anonymous JPEG", async () => {
  const mf = new Miniflare({
    modules: true,
    script: "export default { fetch() { return new Response('') } }",
    d1Databases: ["DB"],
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
    const app = createApp({ DB } as unknown as Env)
    const get = (path: string) => app.handle(new Request(new URL(path, "http://localhost")))
    const path = "/u/" + encodeURIComponent("马晓雨") + "/map"
    const response = await get(path + "?from=chat")
    expect(response.status).toBe(200)
    const source = await response.text()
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
  } finally {
    await mf.dispose()
  }
})
