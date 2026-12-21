# 分享链接和预览

原来地图内的对象只写在 URL 的 `#` 后。抓取器发出的 HTTP 请求没有这部分，服务端只能返回首页或公开地图。当时 Layout 还固定使用同一张图及其尺寸。

现在地图使用 `?view=类型/标识`。旧的 `#/x/…`、`#/m/…`、`#/d/…`、`#/h/…` 仍能在浏览器打开，客户端会把它们改写成可复制的查询链接。旧地址原样交给无脚本抓取器时，仍只能获取底页预览。

| 入口 | 直达地址示例 | 预览来源 |
| --- | --- | --- |
| 首页、普通地图和时空视图 | `/` | 网站简介和默认图 |
| 循迹阅读、目录翻页、回放 | `/?view=x/xuanzang`、`/?view=x/xuanzang/p4`、`/?view=x/sushi/s3` | 刊名、路线、原简介或停站故事、该书原画的分享专用方图。p 和 s 从 1 计数，旧纯数字站号仍定位相应章节 |
| 馆详情、集章册馆印 | `/?view=m/guobo` | 馆名、地点和馆藏时期、首张符合站内图片路径的馆藏图 |
| 朝代抽屉、集章册朝代链接、朝代导出二维码 | `/?view=d/tang` | 朝代名和概述或年代 |
| 脚下千年、换地方 | `/?view=h/34.2600,108.9400` | 40 公里内最近城市及历代名称，范围外使用坐标。链接包含四位小数的公开位置 |
| 公开主页复制、旧分享跳转 | `/u/:handle`、`/u/:handle/share` | 公开昵称、印数及已访馆藏图，旧地址 301 到主页 |
| 公开地图、足迹二维码 | `/u/:handle/map` | 昵称、印数及已访馆藏图。同样支持上述四类 view。自己的足迹导出仅在已开启广场展示且有公开名时附个人地图链接 |
| 寄曲、寄行、寄印、寄卷和再次发送 | `/s/:id` | 封卷快照生成的标题、题跋和已访馆藏图。失效手卷为 404 |
| 同好广场 | `/plaza?sort=recent&page=2` | 排序、页码、公开同好数 |
| 管理员复制邀请 | `/?invite=…` | 邀请文案，预览和规范地址不嵌入邀请码 |

没有专属图片的对象使用默认图。站内搜索、私人行程、对话、认证回调、后台、JSON API 和静态资源没有单独的公开分享页。不会将登录参数、私人备注写入分享文案。地址栏和站内分享仅保留所需定位参数。

## 验证

- `bun test tests/share-preview.test.ts` 使用独立的内存 D1 和 KV，检查首段 HTML 中的标题、摘要、图片、规范地址、隐私和回退。全量测试包含改写本地数据的 seed，须在独立副本中运行。
- 浏览器从 `/#/x/xuanzang` 打开，翻至第 4 页，切到《东坡》，后退再前进，回放到第 3 站后重载。逐次对照地址栏、原生分享参数及禁用原生分享后的剪贴板内容。继续切换馆、朝代、位置和个人地图，关闭时确认恢复对应底页。
- 对得到的链接匿名 GET，无需运行脚本。核对首个 script 前的 title、description、og、twitter 以及 image_src，取回图片，再用浏览器重新打开同一地址核对落点。
- 未接入微信 SDK。微信可能缓存链接或自行裁切图片，网页响应与实际聊天卡片需分别验证。

## 循迹分享方图

每个分享链接使用 480 × 480 的独立 JPEG。以下为 180 和 64 像素的缩略预览。上排从左到右是《西行》《东坡》《凿空》《谪仙》，下排是《快诗》《丹心》《轻舟》《阳关》。

![8 本书的方形分享封面，玄奘的面部、经架和双手保留在画面内](book-share.jpg)

《轻舟》用图为 Liuxingy 摄影[《夔门》](https://commons.wikimedia.org/wiki/File:白帝城·瞿塘峡_夔门_02.jpg)，经方形裁剪，沿用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。其余原画属公有领域。原画信息见书籍数据。

安装 ImageMagick 后，运行 `bun scripts/book-share.ts <原图目录>` 即可从同名原图生成 `src/data/book-share.json`。脚本逐书指定取景框。服务端按原图路径匹配，并为方图生成独立缓存地址。如果更换了原画，更新取景框前会回退到新原画。阅读器继续使用原图。

## 首页分享图

[静态矢量源图](home-share.svg) · [1200 × 630 JPEG](home-share.jpg) · [中心方裁预览](home-share-square.jpg)

仅用于默认分享预览。更新时先用 librsvg 和 ImageMagick 生成 JPEG，再把 JPEG 的 Base64 写入 `src/data/share.ts`，以便 VM 单文件部署。测试会逐字节比对本地响应与仓库成品。

```sh
rsvg-convert -w 2400 -h 1260 docs/home-share.svg | magick png:- -resize 1200x630 -strip -sampling-factor 4:4:4 -quality 94 docs/home-share.jpg
magick docs/home-share.jpg -gravity center -crop 630x630+0+0 +repage -resize 180x180 -quality 94 docs/home-share-square.jpg
```
