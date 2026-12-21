# 四类寄卷专属分享插画（设计交付与开发接入说明）

基于首页默认分享图 `docs/home-share.svg`（基线 `283a408`）的青绿底色、鎏金器物、朱砂点睛与居中安全区规范，为 `/s/:id` 的四类寄卷提供统一系列的原创静态 SVG 插画、动态槽位模板及微信 64px/180px 方图预览。

> 本次交付仅位于 `docs/scroll-share/`，未修改站内任何代码、设计或数据库。

## 1. 方图对照预览

### 四类寄卷 × 首页默认图（上排 180×180，下排 64×64）
从左到右：首页默认（青铜鼎） · 寄此曲（`tune`） · 寄此行（`voyage`） · 寄此印（`seal`） · 寄一卷（`scroll`）

![四类寄卷与首页方图对照](square-compare.jpg)

### 寄此曲：全部 15 种乐器独立图形对照（上排 180×180，下排 64×64）
第一行：`gudi` 骨笛 · `qing` 石磬 · `nao` 铙 · `zhong` 编钟 · `zhu` 筑  
第二行：`se` 瑟 · `tonggu` 铜鼓 · `qin` 古琴 · `paixiao` 排箫 · `tongqing` 编磬  
第三行：`pipa` 琵琶（唐） · `di` 笛 · `huqin` 胡琴 · `guan` 管子 · `ks` 你的琴弦

![15 种乐器方图对照](instruments-compare.jpg)

### 寄此印：默认无字回纹印 · 二字印面 · 三字印面（上排 180×180，下排 64×64）

![三种印面排版方图对照](seals-compare.jpg)

也可直接用浏览器打开 [preview.html](preview.html) 查看 1200×630 横图、180px 及 64px 微信卡片模拟效果。

---

## 2. 交付文件清单

| 类型 | 静态 SVG 源图 | 1200×630 预览 | 180px / 64px 方图预览 |
| --- | --- | --- | --- |
| 寄此曲（默认编钟） | `docs/scroll-share/tune.svg` | `docs/scroll-share/tune.jpg` | `previews/tune-180.jpg` · `previews/tune-64.jpg` |
| 寄此曲（唐琵琶示例） | `docs/scroll-share/tune-pipa.svg` | `docs/scroll-share/tune-pipa.jpg` | `previews/tune-pipa-180.jpg` · `previews/tune-pipa-64.jpg` |
| 寄此行（时空足迹） | `docs/scroll-share/voyage.svg` | `docs/scroll-share/voyage.jpg` | `previews/voyage-180.jpg` · `previews/voyage-64.jpg` |
| 寄此印（默认无字印） | `docs/scroll-share/seal.svg` | `docs/scroll-share/seal.jpg` | `previews/seal-180.jpg` · `previews/seal-64.jpg` |
| 寄此印（二字示例「石窟」） | `docs/scroll-share/seal-2char-demo.svg` | `docs/scroll-share/seal-2char-demo.jpg` | `previews/seal-2char-demo-180.jpg` · `previews/seal-2char-demo-64.jpg` |
| 寄此印（三字示例「万里三」） | `docs/scroll-share/seal-3char-demo.svg` | `docs/scroll-share/seal-3char-demo.jpg` | `previews/seal-3char-demo-180.jpg` · `previews/seal-3char-demo-64.jpg` |
| 寄一卷（个人收藏手卷） | `docs/scroll-share/scroll.svg` | `docs/scroll-share/scroll.jpg` | `previews/scroll-180.jpg` · `previews/scroll-64.jpg` |
| 15 种独立乐器模块 | `docs/scroll-share/instruments/<voice>.svg` | — | `previews/inst-<voice>-180.jpg` · `previews/inst-<voice>-64.jpg` |
| 二字 / 三字印面模板 | `docs/scroll-share/seals/seal-2char.svg` · `seals/seal-3char.svg` | — | 见 `seals-compare.jpg` |

---

## 3. 构图与安全区规范

- 画布尺寸：`viewBox="0 0 1200 630"`，与 `docs/home-share.svg` 完全一致。
- 中心方裁安全区：`x ∈ [285, 915]`、`y ∈ [0, 630]`（即中心 `630×630`）；主体实心轮廓严格约束在中心 `480×480` 内，确保微信 64×64 缩略图无裁切、轮廓醒目。
- 统一色板：青绿径向底 `#1E4A47 → #10292C → #081417`，鎏金主色 `#FFF3CE → #E7C072 → #9B6B28`，青绿器身 `#3E8A7E → #1A4443`，朱砂点睛 `#F56342 → #BD321C`。
- 不堆文字：仅在 `寄此印` 启用动态成就印面时显示 1–3 个印文大字，其余场景均为纯图形。

---

## 4. 动态内容可替换槽位说明（开发接入）

### 4.1 寄此曲（`kind === "tune"`）

- 底图：`docs/scroll-share/tune.svg`
- 乐器主槽位：`<g id="slot-instrument" data-slot="instrument" data-voice="zhong" transform="translate(285 0)">`
- 声波氛围槽位：`<g id="slot-era-motif" data-slot="soundwave">`（可选，按朝代调微调声波振幅或节点数）
- 接入方式：
  1. 根据 `payload.era` 查 `ERA_VOICES[era]?.voice`（见 `src/data/era-voices.ts`）；若未指定单朝代，可取用户已访最高层朝代对应乐器，或回退至 `zhong` / `ks`。
  2. 读取 `docs/scroll-share/instruments/<voice>.svg` 内的 `<g id="instrument-<voice>">...</g>`，直接替换 `tune.svg` 中 `#slot-instrument` 的子节点（二者共享相同 `<defs>` 渐变 ID：`gold`、`goldDeep`、`jade`、`sealRed`，且 `transform="translate(285 0)"` 已将 `630×630` 坐标精准居中至 `1200×630`）。

#### `ERA_VOICES` 全部 15 种乐器映射表

| `voice` | 乐器 | 对应朝代（`src/data/era-voices.ts`） | 独立 SVG 路径 |
| --- | --- | --- | --- |
| `gudi` | 骨笛 | `neolithic` | `instruments/gudi.svg` |
| `qing` | 石磬 | `xia` | `instruments/qing.svg` |
| `nao` | 铙 | `shang` | `instruments/nao.svg` |
| `zhong` | 编钟 | `western-zhou`, `eastern-zhou`, `qing` | `instruments/zhong.svg` |
| `zhu` | 筑 | `qin` | `instruments/zhu.svg` |
| `se` | 瑟 | `western-han` | `instruments/se.svg` |
| `tonggu` | 铜鼓 | `eastern-han` | `instruments/tonggu.svg` |
| `qin` | 古琴 | `three-kingdoms`, `jin`, `song` | `instruments/qin.svg` |
| `paixiao` | 排箫 | `nanbeichao` | `instruments/paixiao.svg` |
| `tongqing` | 编磬 | `sui` | `instruments/tongqing.svg` |
| `pipa` | 琵琶（唐曲项） | `tang` | `instruments/pipa.svg` |
| `di` | 笛 | `wudai` | `instruments/di.svg` |
| `huqin` | 胡琴 | `liao`, `jin-jurchen`, `yuan` | `instruments/huqin.svg` |
| `guan` | 管子 | `ming` | `instruments/guan.svg` |
| `ks` | 你的琴弦 | `src/ui/client/era-synth.ts` 通用/玩家回退音色 | `instruments/ks.svg` |

### 4.2 寄此行（`kind === "voyage"`）

- 底图：`docs/scroll-share/voyage.svg`
- 可替换槽位：
  - `#slot-strata` (`data-slot="strata-layers"`)：三叠时空地层，可根据用户走过的朝代层数点亮或调整描边高亮。
  - `#slot-route` (`data-slot="route"`)：金色足迹路径；可按用户 `visitedIds` 的经纬度或跨越层数生成简化贝塞尔曲线（建议 3–5 个关键拐点，线宽维持 `10–12px` 以保证 64px 可见）。
  - `#slot-stops` (`data-slot="stops"`)：沿途停站节点圆点。
  - `#slot-origin-pin` (`data-slot="current-pin"`)：终点朱砂定位针。

### 4.3 寄此印（`kind === "seal"`）

- 底图：`docs/scroll-share/seal.svg`
- 可替换槽位：
  - `#slot-seal-face` (`data-slot="achievement-seal"`)：印面容器，坐标为 `transform="rotate(-4 600 312) translate(468 180)"`，内部标准尺寸 `264×264`。
  - `#slot-seal-level` (`data-slot="level-badge"`)：右下角达成/圆满鎏金徽章（可按等级切换单星/双环）。
  - `#slot-companion-seals` (`data-slot="companion-seals"`)：左右浅金伴印。
- 印面排版模板（覆盖 `src/data/achievements.ts` 全部 38 项成就）：
  - 默认无字静态版：`seal.svg` 内置云雷回纹朱砂印（无字体依赖，适合纯静态兜底）。
  - 二字排版模板（35 项成就，如「石窟」「青铜」「古都」）：`seals/seal-2char.svg`，竖排两字，替换 `text[data-slot="char-1"]` 与 `text[data-slot="char-2"]`（`font-size="88"`）。
  - 三字排版模板（2 项成就：「万里二」「万里三」）：`seals/seal-3char.svg`，传统汉印“右二左一”布局，右列替换 `char-1` / `char-2`（`font-size="78"`），左列替换 `char-3`（`font-size="94"`）。
  - 一字成就（1 项：「瓷」）：沿用 `264×264` 框体，单字居中 `x="132" y="176" font-size="136"` 即可。
- 服务端渲染提示：若使用 `rsvg-convert` / `resvg` 在 Linux 服务器渲染文字印面，请显式加载仓库或系统中的宋体/衬线中文字体文件，或在构建期按 38 项成就预生成静态 JPEG/Base64。

### 4.4 寄一卷（`kind === "scroll"`）

- 底图：`docs/scroll-share/scroll.svg`
- 可替换槽位：
  - `#slot-painting` (`data-slot="scroll-heart"`)：画心内青绿山峦与居中青铜器徽记（`cx="600" cy="282" r="76"`）；有馆藏封面图时可用 `<clipPath>` 将首张代表馆藏图裁为圆形嵌入此徽记位。
  - `#slot-collection-seals` (`data-slot="collection-seals"`)：右上引首朱砂印 + 左侧三枚鉴藏小印，可按用户已集馆印数量/形状（方、圆、椭圆）动态着朱砂或留青绿空位。

---

## 5. 渲染与复用命令

与 `docs/share-previews.md` 保持一致的 2× 超采样管线：

```sh
rsvg-convert -w 2400 -h 1260 docs/scroll-share/tune.svg \
  | magick png:- -resize 1200x630 -strip -sampling-factor 4:4:4 -quality 94 docs/scroll-share/tune.jpg

magick docs/scroll-share/tune.jpg -gravity center -crop 630x630+0+0 +repage -resize 180x180 -quality 94 docs/scroll-share/previews/tune-180.jpg
magick docs/scroll-share/tune.jpg -gravity center -crop 630x630+0+0 +repage -resize 64x64 -quality 94 docs/scroll-share/previews/tune-64.jpg
```

## 6. 建议的站内接入点（供后续开发参考，本次未改代码）

- 当前 `/s/:id` 在 `src/ui/scroll-page.ts:236` 使用 `collectionCover(b.visitedIds, d.museums)` 作为分享图；无馆藏图或需要突出寄卷类型时，可按 `b.kind` 回退或优先输出对应四类寄卷静态/动态图。
- 若沿用 VM 单文件部署模式（参考 `src/data/share.ts` 与 `src/data/book-share.json`），可将四类默认图（或 15 种乐器 + 38 项印面预渲染方图）在构建期转为紧凑 JPEG Base64 映射，零运行时字体依赖。
