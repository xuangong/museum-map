import { THREADS } from "~/data/threads"
import { PLACE_LINEAGES } from "~/data/place-names"
import { collectionCover, mapPreview, type Card } from "./map-preview"
import type { MuseumListItem, DynastyFull } from "~/repo/types"
import { Layout } from "./layout"
import { Sidebar } from "./components/sidebar"
import { DynastyTimeline } from "./components/dynasty-timeline"
import { Drawer } from "./components/drawer"
import { ChatPanel } from "./components/chat-panel"
import { AchievementSheet, AchievementCeremony } from "./components/achievements"
import { JiPanel } from "./components/ji"
import { StampGate } from "./components/stamp-gate"
import { icon } from "./icons"
import { COORDS_SCRIPT } from "./client/coords"
import { TRIP_CORE_SCRIPT } from "./client/trip-core"
import { MAP_SCRIPT } from "./client/map"
import { CHAT_SCRIPT } from "./client/chat"
import { AUTH_SCRIPT } from "./client/auth"
import { APP_SCRIPT } from "./client/app"
import { ERA_SYNTH_SCRIPT } from "./client/era-synth"
import { BOOK_COVERS, STRATA_SRC, TERRITORY_SRC, PLACE_NAMES_SRC, THREADS_SRC } from "~/routes/assets"
import { HERE_CORE_SCRIPT } from "./client/here-core"
import { HerePanel } from "./components/here-panel"
import { THREAD_CORE_SCRIPT } from "./client/thread-core"
import { XunjiPanel } from "./components/xunji-panel"
import { GUQIN_RECORDINGS } from "~/data/guqin-recordings"
import { DYNASTY_GEO } from "~/data/dynasty-geo"
import { ERA_ACCENTS } from "~/data/era-accents"
import { computeCrossings } from "~/services/crossings"
import { AI_MODELS, DEFAULT_AI_MODEL, DEFAULT_AI_EFFORT } from "~/services/ai-models"
import { MUSEUM_ALIASES } from "~/data/museum-aliases"
import { ACHIEVEMENTS } from "~/data/achievements"
import { ACHIEVEMENT_LABELS } from "~/data/achievement-labels"
import { ACH_CORE_SCRIPT } from "./client/achievements-core"

export interface ViewingProfile {
  user: { handle: string | null; displayName: string | null }
  visits: Array<{ museumId: string; visitedAt: number; note: string | null }>
  review: { summary: string; count: number; generatedAt: number } | null
  dynastyReviews?: Array<{ dynastyId: string; summary: string; count: number; generatedAt: number }>
}

export interface HomeData {
  view?: string
  invitation?: boolean
  museums: MuseumListItem[]
  dynasties: DynastyFull[]
  googleEnabled?: boolean
  viewingProfile?: ViewingProfile | null
}

/** The site's line: museums you walk become strings, and the strata play them. */
export const SLOGAN = "用脚步，给历史谱曲。"
const PITCH = "每一座走过的博物馆，都会成为时空地层里的一根琴弦，和二十个朝代的乐器一起奏成你自己的曲子。"

export function HomePage(data: HomeData): string {
  const profile = data.viewingProfile
  const name = profile?.user.displayName?.trim() || profile?.user.handle
  const base: Card = {
    title: name ? `${name}的博物馆地图 · 中国博物馆地图` : "历史的音符 · 听得见的时空地图 | 中国博物馆地图",
    ...(profile && profile.user.handle ? {
      image: collectionCover(profile.visits.map(v => v.museumId), data.museums),
      path: `/u/${encodeURIComponent(profile.user.handle)}/map`,
      description: `${name}已收集 ${profile.visits.length} 枚馆印。沿着地图上的足迹，听博物馆与二十个朝代的乐器一起奏响。`,
    } : { path: "/", description: SLOGAN + PITCH }),
  }
  const { view, invitation, ...payload } = data
  const card = invitation && !view
    ? { path: "/", title: "邀请你加入中国博物馆地图", description: "打开邀请，创建自己的集章册，记下走过的博物馆。" }
    : mapPreview(view || "", base, data.museums, data.dynasties, THREADS, PLACE_LINEAGES, BOOK_COVERS)
  const bootstrap = JSON.stringify({
    ...payload, base, bookCovers: BOOK_COVERS,
    dynastyGeo: DYNASTY_GEO,
    crossings: computeCrossings(data.museums, data.dynasties),
    territoryUrl: TERRITORY_SRC,
    placeNamesUrl: PLACE_NAMES_SRC,
    threadsUrl: THREADS_SRC,
    recordings: GUQIN_RECORDINGS,
    eraAccents: ERA_ACCENTS,
    ai: { models: AI_MODELS, defaultModel: DEFAULT_AI_MODEL, defaultEffort: DEFAULT_AI_EFFORT },
    aliases: MUSEUM_ALIASES,
    achievements: ACHIEVEMENTS.map((a) => ({ ...a, label: ACHIEVEMENT_LABELS[a.id] })),
  })
    .replace(/</g, "\\u003c") // safe inline in <script>
    .replace(/-->/g, "--\\u003e")
  return Layout({
    title: card.title,
    preview: card,
    children: `
<div class="app-shell" x-data="museumApp()" :class="xunjiImmersive() ? 'xj-imm' : ''" x-effect="xunjiImmSync(xunjiImmersive())">
  <template x-if="isReadOnly && viewingProfile">
    <div class="readonly-bar">
      <span>正在翻阅 <strong x-text="(viewingProfile.user.displayName || ('@' + viewingProfile.user.handle))"></strong> 的集章册 · 只读</span>
      <a href="/">回到我的地图 →</a>
    </div>
  </template>
  <header class="topbar">
    <a class="brand" href="/" aria-label="中国博物馆地图">
      <span class="brand-seal">博</span>
      <span class="brand-text">
        <span class="brand-name">中国博物馆地图</span>
        <span class="brand-sub brand-motto">${SLOGAN}</span>
      </span>
    </a>
    <div class="topbar-stats">
      <span><b x-text="museums.length"></b>座博物馆</span>
      <span><b x-text="dynasties.length"></b>个朝代地层</span>
    </div>
    <nav class="topbar-actions">
      <a class="tb-btn" href="/plaza" title="同好广场">${icon("users", 16)}<span class="tb-label">广场</span></a>
      <button class="tb-btn tb-trip" :class="tripMode ? 'active' : ''" @click="toggleTripMode()" title="我的行程">
        ${icon("route", 16)}<span class="tb-label">行程</span><b class="tb-count" x-show="trip.picks.length" x-text="trip.picks.length" x-cloak></b>
      </button>
      <button class="tb-btn tb-stamp" :class="visits.footprintMode ? 'active' : ''" @click="toggleFootprint()" title="我的集章册">
        ${icon("seal", 16)}<span>集章</span><b x-text="visits.ids.length"></b>
      </button>
    </nav>
  </header>
  ${DynastyTimeline(data.dynasties)}
  <div class="stage" :class="tripMode ? 'is-trip' : ''">
    <div class="toc-overlay" :class="tocOpen ? 'open' : ''" @click="tocOpen = false" x-cloak></div>
    <div class="toc-wrap" :class="(tocOpen ? 'open' : '') + (tripMode && tripSheetMini ? ' mini' : '')">
      <button type="button" class="trip-grabber" x-show="tripMode" x-cloak @click="sheetTap('trip')"
        @touchstart.passive="tripDragStart($event)" @touchmove="tripDragMove($event)" @touchend="tripDragEnd()" @touchcancel="tripDragEnd()" :aria-label="tripSheetMini ? '展开行程' : '收起行程'">
        <span class="sheet-mini-title" x-show="tripSheetMini" x-text="tripTitle()"></span>
      </button>
      ${Sidebar({ googleEnabled: !!data.googleEnabled })}
    </div>
    <div class="toc-resize" id="toc-resize" role="separator" aria-orientation="vertical" aria-label="拖动调整索引宽度" title="拖动调整索引宽度"></div>
    <div class="canvas" :class="'is-' + view + (drawer.open ? ' has-drawer' : '')">
      <div id="strata" class="strata-wrap" aria-label="时空地层"></div>
      <div id="map" class="map-wrap"></div>
      <div class="map-vignette" x-show="view === 'map'"></div>
      <div class="view-switch" role="tablist" aria-label="视图">
        <button role="tab" :class="view === 'strata' ? 'active' : ''" :aria-selected="view === 'strata'" @click="setView('strata')">${icon("layers", 15)}<span>时空</span></button>
        <button role="tab" :class="view === 'map' ? 'active' : ''" :aria-selected="view === 'map'" @click="setView('map')">${icon("pin", 15)}<span>地图</span></button>
        <button role="tab" :class="view === 'xunji' ? 'active' : ''" :aria-selected="view === 'xunji'" @click="setView('xunji')">${icon("route", 15)}<span>循迹</span></button>
      </div>
      <button class="locate-btn" x-show="view === 'map'" x-cloak @click="locateMe()" :disabled="geo.locating" :class="geo.lat != null ? 'on' : ''" title="看看我附近的博物馆">
        ${icon("locate", 16)}<span x-text="geo.locating ? '定位中…' : (geo.lat != null ? '已定位' : '附近')"></span>
      </button>
      <button class="locate-btn here-btn" x-show="view === 'map'" x-cloak @click="hereAtMe()" :disabled="geo.locating" title="看看你脚下这片土地的千年">
        ${icon("layers", 16)}<span>脚下千年</span>
      </button>
      <div class="map-legend" x-show="view === 'map'" x-cloak>
        <template x-if="tripMode">
          <div style="display:contents">
            <div class="row"><span class="dot g"></span><span x-text="trip.mode === 'drive' ? '路线与沿途' : '城市与周边'"></span></div>
            <div class="row"><span class="dot c"></span><span>推荐 · 点开可加入</span></div>
          </div>
        </template>
        <template x-if="!tripMode && visits.footprintMode">
          <div class="row"><span class="dot r"></span><span>已集章</span></div>
        </template>
        <template x-if="!tripMode && visits.footprintMode && ledgerOpt.tab === 'near' && !isReadOnly">
          <div class="row"><span class="dot c"></span><span x-text="'附近可补 · ' + ledgerRadiusLabel()"></span></div>
        </template>
        <template x-if="!tripMode && !visits.footprintMode && currentDynastyId">
          <div class="row"><span class="dot g"></span><span>本朝相关</span></div>
        </template>
        <template x-if="!tripMode && !visits.footprintMode">
          <div class="row"><span class="dot r"></span><span>已集章</span></div>
        </template>
        <template x-if="!tripMode && !visits.footprintMode && !currentDynastyId">
          <div class="row"><span class="dot k"></span><span>未到访</span></div>
        </template>
        <div class="row era-chip" x-show="currentDynastyId && !tripMode && !visits.footprintMode" x-cloak>
          <span class="dot g era-dot"></span>
          <span class="era-chip-txt era-long" x-text="eraOverlay && eraCap ? (String(eraCap.name).replace(/（.*$/, '') + ' · ' + eraCap.text) : '当时的疆域与都城'"></span>
          <span class="era-chip-txt era-short" x-text="eraOverlay && eraCap ? eraCap.short : '疆域与都城'"></span>
          <span class="sep">·</span><button type="button" @click="toggleEraOverlay()" x-text="eraOverlay ? '隐藏' : '显示'"></button>
        </div>
        <div class="row" x-show="currentDynastyId && !tripMode" x-cloak><span class="dot e"></span><span>历史事件</span></div>
        <div class="row mention-chip" x-show="mentions.ids.length" x-cloak>
          <span class="dot m"></span><span x-text="'讲解员提到的 ' + mentions.ids.length + ' 座馆'"></span><span class="sep">·</span><button type="button" @click="clearMentions()">清除</button>
        </div>
      </div>
      <div class="map-caption" :class="captionShown ? 'show' : ''" x-cloak>
        <div class="cap-kicker">ENTERING</div>
        <div class="cap-name" x-text="dynastyTitle()"></div>
        <div class="cap-period" x-text="(currentDynasty() || {}).period || ''"></div>
      </div>
    </div>
    ${Drawer()}
    ${ChatPanel()}
    ${HerePanel()}
    ${XunjiPanel()}
    ${AchievementSheet()}${AchievementCeremony()}${JiPanel()}${StampGate({ googleEnabled: !!data.googleEnabled })}
  </div>
  <div class="ji-sheet" x-show="strataHelp" x-cloak @click.self="strataHelp = false" @keydown.escape.window="strataHelp = false">
    <section class="ji-card strata-help" role="dialog" aria-modal="true" aria-labelledby="strata-help-title">
      <div class="ji-kicker">时空地层</div>
      <h3 id="strata-help-title">3D 视图暂时打不开</h3>
      <p x-show="mobileWechat">点微信右上角的「…」，查找用浏览器打开的选项。</p>
      <p><span x-show="mobileWechat">找不到时，</span>可复制当前链接，粘贴到系统默认浏览器的地址栏打开，再点「时空」试试。</p>
      <p role="status" x-show="strataCopy === 'done'">已复制，请粘贴到浏览器地址栏。</p>
      <label x-show="strataCopy === 'manual'">未能自动复制，请长按下方链接复制
        <input x-ref="strataLink" readonly :value="strataUrl" @click="$el.select()">
      </label>
      <div class="ji-actions">
        <button class="btn btn-primary" @click="copyStrataUrl()" :disabled="strataCopy === 'pending'">复制当前链接</button>
        <button class="btn btn-ghost" @click="strataHelp = false; setView('map')">继续看二维地图</button>
      </div>
    </section>
  </div>
  <div class="wechat-guide" x-show="wechatGuide" x-cloak role="status"
       @click.stop="wechatGuide = false" @touchmove.prevent.stop>
    <svg viewBox="0 0 130 99" aria-hidden="true" fill="currentColor">
      <path d="M3 95C55 88 107 66 111 7C112 4 115 5 115 9C111 68 53 93 3 95Z"/>
      <path d="M89 34Q101 13 112 4Q115 2 116 6Q119 21 127 33Q117 25 113 9Q102 19 89 34Z"/>
      <path d="M45 88Q80 77 98 54Q83 76 45 88Z"/>
    </svg>
    <div>点击右上角<span>『···』</span></div>
    <div>把这段历史分享给朋友</div>
  </div>
  <div class="toast" x-show="toast" x-text="toast" x-transition.opacity x-cloak></div>
</div>
<!-- Hidden poster (off-screen) used for footprint long-screenshot export -->
<div id="footprint-poster" aria-hidden="true" style="position:absolute;left:-99999px;top:0;width:760px;background:#fefcf6;color:#2a2520;font-family:'Source Serif 4','Noto Serif SC',serif;padding:56px 48px;box-sizing:border-box;"></div>
<div id="dynasty-poster" aria-hidden="true" style="position:absolute;left:-99999px;top:0;width:760px;background:#fefcf6;color:#2a2520;font-family:'Source Serif 4','Noto Serif SC',serif;padding:56px 48px;box-sizing:border-box;"></div>
<script id="bootstrap-data" type="application/json">${bootstrap}</script>
<script src="/cdn/html2canvas.js"></script>
<script src="/cdn/leaflet-image.js"></script>
<script src="/cdn/qrcode.js"></script>
<script>${COORDS_SCRIPT}</script>
<script>${TRIP_CORE_SCRIPT}</script>
<script>${HERE_CORE_SCRIPT}</script>
<script>${THREAD_CORE_SCRIPT}</script>
<script>${ACH_CORE_SCRIPT}</script>
<script>${MAP_SCRIPT}</script>
<script>${CHAT_SCRIPT}</script>
<script>${AUTH_SCRIPT}</script>
<script>${APP_SCRIPT}</script>
<script>${ERA_SYNTH_SCRIPT}</script>
<script type="module" src="${STRATA_SRC}"></script>
`,
  })
}

export function ErrorPage(message: string): string {
  return Layout({
    title: "数据未就绪",
    children: `<div style="padding:120px 32px;text-align:center;max-width:560px;margin:0 auto;">
      <div class="eyebrow" style="color:var(--seal);">Error · 503</div>
      <h1 class="display-zh" style="font-size:44px;margin:16px 0 10px;">数据未就绪</h1>
      <p style="color:var(--text-2);font-size:15px;line-height:1.8;">${message.replace(/</g, "&lt;")}</p>
      <pre style="background:var(--surface);border:1px solid var(--line-strong);border-radius:12px;padding:14px 22px;display:inline-block;margin-top:24px;font-family:var(--mono);color:var(--gilt);">bun run seed</pre>
    </div>`,
  })
}
