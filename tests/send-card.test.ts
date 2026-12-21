import { expect, it, mock } from "bun:test"
import { APP_SCRIPT } from "~/ui/client/app"

const origin = "https://example.test"
const card = { title: "夏朝", description: "夏朝的足迹", path: "/?view=d%2Fxia" }
const url = origin + card.path

async function send(share?: () => Promise<void>, accept = false, denied = false, test?: { mode: number, attempt: number, result: string }) {
  const confirm = mock(() => accept)
  const prompt = mock(() => null)
  const writeText = mock(async () => {
    if (denied) throw new DOMException("Denied", "NotAllowedError")
  })
  const win = { location: { origin, href: origin + "/" }, addEventListener() {}, confirm, prompt }
  const doc = { addEventListener() {}, getElementById: () => ({}) }
  const app = new Function("window", "document", "navigator", "location", "confirm", "prompt", "setTimeout",
    APP_SCRIPT + "\nreturn window.museumApp()")(win, doc, { share, clipboard: { writeText } }, win.location, confirm, prompt, () => {})
  const toast = app.flashToast = mock(() => {})
  if (test) {
    app.shareTest = test
    app.drawer = { open: true, kind: "dynasty", dynastyId: "xia" }
    app.cardFor = () => card
    await app.shareCurrent()
  } else await app.sendCard(card)
  return { confirm, prompt, writeText, toast }
}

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

it("keeps the Xia title and URL in each diagnostic mode without copying or claiming delivery", async () => {
  for (const mode of [1, 2, 3]) {
    const test = { mode, attempt: 0, result: "" }
    const share = mock(async () => {
      if (mode === 1) throw new DOMException("Cancelled", "AbortError")
      if (mode === 3) return fail()
    })
    const pending = send(share, false, false, test)
    const text = mode === 1 ? card.description : "看看夏朝的相关博物馆"
    expect(share).toHaveBeenCalledTimes(1)
    expect(share).toHaveBeenCalledWith(mode === 3 ? { title: card.title, url } : { title: card.title, text, url })
    const effects = await pending
    expect(test.result).toContain(["AbortError", "resolved", "NotAllowedError"][mode - 1]!)
    for (const effect of Object.values(effects)) expect(effect).not.toHaveBeenCalled()
  }
})
