# 神机 · SHENJI 博客

> 以神之眼，观万物之机。

纯静态个人博客：**Node 脚本生成静态文件到 `dist/`**，内容通过 **Decap CMS 后台**（`/admin/`）维护，保存后提交到 GitHub，由 Netlify 自动构建部署。无数据库、无后端、无第三方广告脚本。

---

## 一、目录结构

```
神机SHENJI博客/
├─ build.js                  生成脚本（Node 18+，零依赖）
├─ package.json              构建脚本（npm run build）
├─ admin/                    Decap CMS 后台（index.html + config.yml）
├─ content/
│  ├─ site.json              站点信息、板块分类、联系方式、推广广告位、更多站点
│  ├─ tools.json             独立工具清单（后台维护）
│  └─ posts/<slug>.md        每篇文章：frontmatter 元数据 + HTML 正文片段
├─ assets/                   css / js / img（前端样式、交互脚本、品牌素材）
├─ .tools/                   本地工具：预览服务、链接校验、迁移脚本（不参与线上）
├─ 原画/                     IP 原始留档（不参与构建）
└─ dist/                     构建产物（已 gitignore，由 build.js 生成）
```

## 二、本地构建与预览

要求 Node 18+，无 npm 依赖。

```powershell
# 生成静态站到 dist/
node build.js

# 本地预览（默认 http://localhost:4599/）
node .tools/preview.js
```

校验站内链接与资源完整性：

```powershell
node .tools/check-links.js
```

## 三、内容结构

### 1. 文章 `content/posts/<slug>.md`

每篇一个 `.md` 文件，顶部 YAML frontmatter，下面是正文片段（只写正文，不写 `html/head/body` 外壳）：

```markdown
---
slug: "my-new-post"
title: "文章标题"
category: "tutorials"
date: "2026-12-29"
read: "6 分钟"
tags: ["标签一", "标签二"]
excerpt: "列表页与文章页展示的摘要。"
---

<p class="lead">导语一段。</p>

<h2>小节标题</h2>
<p>正文段落，可用 <code>代码</code>、<strong>加粗</strong>、<ul>/<ol>、<div class="callout">提示框</div>。</p>
```

- `category` 取值：`resources`（资源分享）/ `tools`（工具）/ `tutorials`（教程）/ `metaphysics`（玄学）/ `github`（GitHub热榜）。
- 文章按 `date` 倒序排列，上下篇、相关阅读、搜索索引、sitemap 都自动生成。
- 正文可用现成样式：`<p class="lead">`、`<h2>/<h3>`、`<p>`、`<ul>/<ol>`、`<a>`、`<code>`、`<strong>`、`<blockquote>`、`<pre><code>`、`<div class="callout">` / `<div class="callout warn">`。

### 2. 工具清单 `content/tools.json`

```json
{
  "tools": [
    {
      "id": "tool-name",
      "name": "工具名称",
      "en": "TOOL NAME",
      "glyph": "器",
      "tag": "在线工具",
      "desc": "一句话简介。",
      "href": "https://example.com/"
    }
  ]
}
```

清单为空时，工具板块自动隐藏；工具卡片展示在「工具」板块页。

### 3. 站点设置 `content/site.json`

- `name / shortName / en / tagline / description / author / url / startYear`：站点基础信息。
- `categories`：板块定义（id / 名称 / 英文 / 图标 / 单字 / 描述）。
- `contacts`：联系方式（id / 中文名 / 英文 / 展示值 / 链接 / 复制值 / 提示 / 按钮文字 / 说明）。
- `promos`：推广广告位（如 LocModel），`on: false` 即整站下线。
- `sites`：首页「更多站点」与页脚链接。任一条设 `"featured": true` 即在首页「更多站点」顶部渲染大卡片（左图右文，含域名、详细说明、亮点列表与按钮），支持多个主推卡片依次排列；可选字段 `domain`、`cover`（封面图路径）、`longDesc`、`points`、`cta`，同时需在后台 `admin/config.yml` 的 `sites` 字段中声明以便 CMS 保留。当前主推是 SHENJI-AI免费资源网与观天象 · 见自身｜紫微法盘。

## 四、后台（Decap CMS）

- 后台地址：`https://blog134.cc.cd/admin/`
- 认证：Netlify Identity + Git Gateway，可用 GitHub 账号登录（在 Netlify 后台开通并绑定 GitHub 外部提供方）。
- 后台集合：**文章**、**站点设置**（分类 / 联系方式 / 广告位 / 更多站点）、**工具清单**。
- 在后台编辑并保存后，内容提交到 GitHub `main` 分支，Netlify 监听提交自动重新构建部署。

## 五、部署（Netlify 连接仓库）

- 仓库：GitHub 公开仓库 `junyi413/shenjiblog134`（main 分支）。
- Netlify 构建命令：`npm run build`；发布目录：`dist`。
- 自定义域名 `blog134.cc.cd`，HTTPS 由 Netlify 自动签发。

## 六、功能说明

| 功能 | 位置 | 说明 |
| --- | --- | --- |
| 站内搜索 | 页头放大镜 / 按 `/` | 纯前端，索引来自构建生成的 `assets/js/posts-index.js` |
| 一键复制 | `[data-copy]` | Clipboard API，失败回退 execCommand |
| 今日一签 | 首页 / 侧栏 | 8 卦按本地日期轮换，离线可用 |
| GitHub 本周新星 | 首页 / GitHub热榜板块 | 请求 GitHub 公开接口，失败回退编辑精选 |
| 板块筛选 / 文章目录 / 阅读进度 / 返回顶部 / 滚动动画 / 响应式 | 全站 | 交互逻辑见 `assets/js/main.js` |

## 七、注意事项

- 玄学板块仅作传统文化与趣味分享，不构成任何决策建议；免责与隐私说明见 `disclaimer.html`。
- 推广合作位置均标注「推广 · 广告」并链接到披露页；优惠码与链接在 `site.json` 的 `promos` 维护。
- 品牌素材位于 `assets/img/`，更换时保持文件名与大致比例不变即可。
- 旧 PowerShell 生成脚本 `build.ps1` 仅作本地留档备份，线上以 `build.js` 为准。
