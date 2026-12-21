import { expect, it } from "bun:test"
import { APP_SCRIPT } from "~/ui/client/app"
import { themeCss } from "~/ui/theme"

const href = "https://example.test/?view=m%2Fanhui&from=share#details"

function client(init: () => boolean, navigator = {}) {
  const win = { location: { href }, addEventListener() {}, MuseumStrata: { init, setActive() {}, update() {} } }
  const doc = { addEventListener() {}, getElementById: () => ({}) }
  const app = new Function("window", "document", "navigator", "setTimeout",
    APP_SCRIPT + "\nreturn window.museumApp()")(win, doc, navigator, () => {})
  app.dynasties = Array.from({ length: 20 }, (_, id) => ({ id }))
  return app
}

it("keeps Leaflet tiles positioned even if the separate stylesheet fails", () => {
  expect(themeCss).toMatch(/\.leaflet-tile\s*,[^{}]*\{\s*position: absolute;/)
})

it("falls back silently on startup and offers help only on an explicit 时空 tap", () => {
  const app = client(() => false)
  app.initStrata()
  expect(app.view).toBe("map")
  expect(app.strataHelp).toBe(false)
  app.setView("strata")
  expect(app.view).toBe("map")
  expect(app.strataHelp).toBe(true)
})

it("waits for slow 3D initialization and cancels the request when the user changes tabs", () => {
  const app = client(() => { throw Error("renderer unavailable") })
  app.setView("strata")
  expect(app.strataHelp).toBe(false)
  app.setView("map")
  app.initStrata()
  expect(app.view).toBe("map")
  expect(app.strataHelp).toBe(false)
})

it("activates 3D after a pending tap if the renderer works", () => {
  const app = client(() => true)
  app.view = "map"
  app.setView("strata")
  app.initStrata()
  expect(app.view).toBe("strata")
  expect(app.strataHelp).toBe(false)
})

it("keeps a book open on failure and confirms copying the complete URL only after success", async () => {
  let copied = ""
  const app = client(() => false, { clipboard: { async writeText(url: string) { copied = url } } })
  app.view = "xunji"
  app.setView("strata")
  app.initStrata()
  expect(app.view).toBe("xunji")
  expect(app.strataHelp).toBe(true)
  const pending = app.copyStrataUrl()
  expect(app.strataCopy).toBe("pending")
  await pending
  expect(app.strataCopy).toBe("done")
  expect(copied).toBe(href)
})

it("exposes the full link for manual copying when permission is denied", async () => {
  const app = client(() => false, { clipboard: { async writeText() { throw Error("denied") } } })
  let selected = false
  app.$refs = { strataLink: { select() { selected = true } } }
  app.$nextTick = (cb: () => void) => cb()
  await app.copyStrataUrl()
  expect(app.strataCopy).toBe("manual")
  expect(app.strataUrl).toBe(href)
  expect(selected).toBe(true)
})

it("only shows WeChat menu instructions in mobile WeChat", () => {
  for (const userAgent of ["iPhone MicroMessenger", "Android MicroMessenger", "Windows MicroMessenger", "HuaweiBrowser HarmonyOS", "iPhone EdgiOS"]) {
    expect(client(() => false, { userAgent }).mobileWechat).toBe(/^(iPhone|Android) MicroMessenger/.test(userAgent))
  }
})
