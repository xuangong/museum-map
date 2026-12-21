import { expect, it, mock } from "bun:test"
import { SCROLL_GUIDE_SCRIPT } from "~/ui/components/wechat-guide"
import { APP_SCRIPT } from "~/ui/client/app"

const origin = "https://example.test"
const card = { title: "夏朝", description: "夏朝的足迹", path: "/?view=d%2Fxia" }
const url = origin + card.path

function setup(share?: () => Promise<void>, accept = false, denied = false, userAgent = "", href = url) {
  const confirm = mock(() => accept)
  const prompt = mock(() => null)
  const writeText = mock(async () => {
    if (denied) throw new DOMException("Denied", "NotAllowedError")
  })
  const assign = mock(() => {})
  const storage = new Map<string, string>()
  const session = { getItem: storage.get.bind(storage), setItem: storage.set.bind(storage), removeItem: storage.delete.bind(storage) }
  const seal = mock(async () => Response.json({ ...card, url: "/s/abcdefgh" }))
  const win = { location: { origin, href, assign }, addEventListener() {}, confirm, prompt }
  const doc = { addEventListener() {}, getElementById: () => ({}) }
  const app = new Function("window", "document", "navigator", "location", "confirm", "prompt", "setTimeout", "sessionStorage", "fetch", "localStorage",
    APP_SCRIPT + "\nreturn window.museumApp()")(win, doc, { userAgent, share, clipboard: { writeText } }, win.location, confirm, prompt, () => {}, session, seal, {})
  const toast = app.flashToast = mock(() => {})
  function visit(href: string, ua = userAgent) {
    const guide = { hidden: true, focus() {}, addEventListener() {} }
    const document = { querySelector: (s: string) => s === ".wechat-guide" ? guide : {} }
    new Function("window", "document", "navigator", "location", "sessionStorage", SCROLL_GUIDE_SCRIPT)(
      win, document, { userAgent: ua }, { href }, session)
    return !guide.hidden
  }
  return { app, confirm, prompt, writeText, toast, scroll: { assign, session, seal, visit } }
}

async function send(share?: () => Promise<void>, accept = false, denied = false) {
  const { app, scroll, ...effects } = setup(share, accept, denied)
  await app.sendCard(card)
  return effects
}

it("guides mobile WeChat on the current page without calling share or copying", async () => {
  for (const ua of ["iPhone MicroMessenger", "Android MicroMessenger"]) {
    const share = mock(async () => {})
    const { app, scroll, ...effects } = setup(share, false, false, ua)
    await app.sendCard(card)
    expect(app.wechatGuide).toBe(true)
    for (const effect of [share, ...Object.values(effects)]) expect(effect).not.toHaveBeenCalled()
  }
})

it("copies a different map target without suggesting the current page", async () => {
  const { app, writeText } = setup(undefined, false, false, "iPhone MicroMessenger", origin + "/?view=d/shang")
  await app.sendCard(card)
  expect(writeText).toHaveBeenCalledWith(url)
  expect(app.wechatGuide).toBe(false)
})

const scrollUrl = origin + "/s/abcdefgh"
it("opens each new scroll once and consumes the mobile WeChat hint on arrival", async () => {
  for (const kind of ["scroll", "seal", "tune", "voyage"]) {
    const share = mock(async () => {})
    const { app, scroll, ...effects } = setup(share, false, false, "iPhone MicroMessenger")
    app.jiOpen(kind)
    await Promise.all([app.jiSeal(), app.jiSeal()])
    await app.jiSeal()
    expect(scroll.seal).toHaveBeenCalledTimes(1)
    expect(scroll.assign).toHaveBeenCalledTimes(1)
    expect(scroll.assign).toHaveBeenCalledWith(scrollUrl)
    for (const effect of [share, ...Object.values(effects)]) expect(effect).not.toHaveBeenCalled()
    expect(scroll.visit(scrollUrl)).toBe(true)
    expect(scroll.visit(scrollUrl)).toBe(false)
    expect(setup(share, false, false, "iPhone MicroMessenger").scroll.visit(scrollUrl)).toBe(false)
  }
})

it("discards the hint on a different scroll or browser", async () => {
  for (const [href, ua] of [[origin + "/s/22222222", "Android MicroMessenger"], [scrollUrl, "Android Chrome"]] as const) {
    const { app, scroll } = setup(undefined, false, false, "Android MicroMessenger")
    app.jiOpen("scroll")
    await app.jiSeal()
    expect(scroll.visit(href, ua)).toBe(false)
    expect(scroll.visit(scrollUrl)).toBe(false)
  }
})

it("ignores invalid or abandoned seal responses", async () => {
  for (const closed of [false, true]) {
    const { app, scroll } = setup(undefined, false, false, "Android MicroMessenger")
    if (!closed) scroll.seal.mockResolvedValueOnce(Response.json({ url: "/s/abcdefgh?sender=1" }))
    app.jiOpen("scroll")
    const pending = app.jiSeal()
    if (closed) app.jiClose()
    await pending
    expect(scroll.assign).not.toHaveBeenCalled()
    expect(scroll.visit(scrollUrl)).toBe(false)
  }
})

it("retains the sealed URL for manual sharing when session storage fails", async () => {
  const { app, scroll, prompt, writeText } = setup(undefined, false, false, "iPhone MicroMessenger")
  scroll.session.setItem = () => { throw new Error("disabled") }
  app.jiOpen("scroll")
  await app.jiSeal()
  expect(prompt).toHaveBeenCalledWith(expect.any(String), scrollUrl)
  expect(app.ji.url).toBe(scrollUrl)
  expect(app.ji.busy).toBe(false)
  expect(writeText).not.toHaveBeenCalled()
  expect(scroll.assign).not.toHaveBeenCalled()
})

it("shares a sealed scroll directly outside WeChat without copying on cancellation", async () => {
  const share = mock(async () => { throw new DOMException("Cancelled", "AbortError") })
  const { app, scroll, writeText, confirm } = setup(share, false, false, "iPhone EdgiOS")
  app.jiOpen("scroll")
  await app.jiSeal()
  expect(share).toHaveBeenCalledWith({ title: card.title, text: card.description, url: scrollUrl })
  expect(scroll.assign).not.toHaveBeenCalled()
  expect(writeText).not.toHaveBeenCalled()
  expect(confirm).not.toHaveBeenCalled()
})

it("keeps direct sharing for other browsers and desktop WeChat", async () => {
  for (const ua of ["iPhone EdgiOS", "Android Chrome", "Windows MicroMessenger"]) {
    const share = mock(async () => {})
    const { app } = setup(share, false, false, ua)
    await app.sendCard(card)
    expect(share).toHaveBeenCalledWith({ title: card.title, text: card.description, url })
    expect(app.wechatGuide).toBe(false)
  }
})

it("sends the original card and stays silent on success or cancellation", async () => {
  for (const error of [null, new DOMException("Cancelled", "AbortError")]) {
    const share = mock(async () => { if (error) throw error })
    const effects = await send(share)
    expect(share).toHaveBeenCalledWith({ title: card.title, text: card.description, url })
    for (const effect of Object.values(effects)) expect(effect).not.toHaveBeenCalled()
  }
})

const fail = async () => { throw new DOMException("Denied", "NotAllowedError") }

it("offers copying after share failure and respects refusal", async () => {
  const { confirm, prompt, writeText, toast } = await send(fail)
  expect(confirm).toHaveBeenCalledWith("分享未完成，要复制链接吗？")
  for (const effect of [prompt, writeText, toast]) expect(effect).not.toHaveBeenCalled()
})

it("copies after opt-in or when sharing is unavailable", async () => {
  for (const share of [fail, undefined]) {
    const { confirm, prompt, writeText, toast } = await send(share, !!share)
    expect(confirm).toHaveBeenCalledTimes(share ? 1 : 0)
    expect(writeText).toHaveBeenCalledWith(url)
    expect(toast).toHaveBeenCalledWith("链接已复制")
    expect(prompt).not.toHaveBeenCalled()
  }
})

it("offers manual copying without claiming success when clipboard access fails", async () => {
  for (const share of [fail, undefined]) {
    const { prompt, toast } = await send(share, !!share, true)
    expect(prompt).toHaveBeenCalledWith("复制下面的地址寄给友人：", url)
    expect(toast).not.toHaveBeenCalled()
  }
})
