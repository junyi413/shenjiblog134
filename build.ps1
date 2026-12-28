#requires -Version 5.1
<#
  神机 · SHENJI 博客 —— 静态站生成脚本
  用法:  powershell -ExecutionPolicy Bypass -File build.ps1
  说明:  读取 content\site.json、content\posts.json 与 content\posts\*.html，
         生成纯静态站点到 dist\ 目录，可直接上传到 Cloudflare Pages / GitHub Pages。
#>

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$dist = Join-Path $root 'dist'
$utf8 = New-Object System.Text.UTF8Encoding($false)

function Read-Utf8([string]$path) { return [IO.File]::ReadAllText($path, [Text.Encoding]::UTF8) }
function Write-Utf8([string]$path, [string]$text) {
  $dir = Split-Path -Parent $path
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
  [IO.File]::WriteAllText($path, $text, $utf8)
}
function Esc([string]$s) {
  if ($null -eq $s) { return '' }
  return ([string]$s).Replace('&', '&amp;').Replace('<', '&lt;').Replace('>', '&gt;').Replace('"', '&quot;')
}
function JsStr([string]$s) {
  if ($null -eq $s) { return '""' }
  $t = ([string]$s).Replace('\', '\\').Replace('"', '\"').Replace("`r", '').Replace("`n", ' ').Replace('</', '<\/')
  return '"' + $t + '"'
}

# ---------------- 读取数据 ----------------
$site = (Read-Utf8 (Join-Path $root 'content\site.json')) | ConvertFrom-Json
$posts = @(((Read-Utf8 (Join-Path $root 'content\posts.json')) | ConvertFrom-Json) | Sort-Object date -Descending)
$cats = @($site.categories)
$contacts = @($site.contacts)
$promos = @()
if ($site.PSObject.Properties.Name -contains 'promos' -and $site.promos) { $promos = @($site.promos | Where-Object { $_.on -ne $false }) }
$sites = @()
if ($site.PSObject.Properties.Name -contains 'sites' -and $site.sites) { $sites = @($site.sites) }
$today = Get-Date -Format 'yyyy-MM-dd'

# 品牌图标路径（来自 assets\img\brand\*.svg，Simple Icons，CC0）
$brandOrder = @('qq', 'email', 'threads', 'xhs', 'whatsapp', 'github')
$brandPaths = @{}
$brandDir = Join-Path $root 'assets\img\brand'
if (Test-Path $brandDir) {
  foreach ($bf in Get-ChildItem $brandDir -Filter '*.svg') {
    $bt = Read-Utf8 $bf.FullName
    $bm = [regex]::Match($bt, '<path[^>]*\sd="([^"]+)"')
    if ($bm.Success) { $brandPaths[$bf.BaseName] = $bm.Groups[1].Value }
  }
}

function Get-Cat([string]$id) {
  foreach ($c in $cats) { if ($c.id -eq $id) { return $c } }
  return $cats[0]
}

# ---------------- 图标 ----------------
function Icon([string]$id) {
  $p = @{
    'search'   = '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>'
    'arrow'    = '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>'
    'menu'     = '<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/>'
    'up'       = '<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>'
    'mail'     = '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>'
    'clock'    = '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
    'copy'     = '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'
    'cpu'      = '<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>'
    'external' = '<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'
  }
  return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + $p[$id] + '</svg>'
}

# ---------------- 品牌图标 / 联系链接 ----------------
# 每页只内联一次 SVG 符号表，页面里通过 <use href="#bi-xxx"> 引用，避免重复嵌入长路径
function Get-BrandSprite {
  $s = '<svg class="brand-sprite" aria-hidden="true" focusable="false" width="0" height="0"><defs>'
  foreach ($k in $brandOrder) {
    if ($brandPaths.ContainsKey($k)) { $s += '<symbol id="bi-' + $k + '" viewBox="0 0 24 24"><path d="' + $brandPaths[$k] + '"/></symbol>' }
  }
  return $s + '</defs></svg>'
}
function BrandIcon([string]$id) {
  $key = if ($brandPaths.ContainsKey($id)) { $id } else { 'email' }
  return '<svg class="ico bi" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><use href="#bi-' + $key + '"></use></svg>'
}
# 外部链接新窗口打开；协议链接（tencent://、mailto:）当前窗口处理
function Get-LinkAttrs([object]$c) {
  if (([string]$c.href).StartsWith('http')) { return ' target="_blank" rel="noopener"' }
  return ''
}
function Get-LinkHint([object]$c) {
  if ($c.hint) { return [string]$c.hint }
  if (([string]$c.href).StartsWith('http')) { return '点击打开' }
  if (([string]$c.href).StartsWith('mailto:')) { return '点击写邮件' }
  return '点击打开'
}

# ---------------- 联系项 ----------------
# 首页联系横幅卡片：整卡是链接，点击直达；右侧保留复制小按钮（配置了 copy 时），否则显示外链箭头
function Get-ContactCard([object]$c) {
  $id = Esc $c.id
  $label = Esc $c.label
  $value = Esc $c.value
  $hint = Esc (Get-LinkHint $c)
  $attrs = Get-LinkAttrs $c
  $tail = ''
  if ($c.copy) {
    $tail = '<button type="button" class="cc-copy" data-copy="' + (Esc $c.copy) + '" title="复制 ' + $label + '" aria-label="复制 ' + $label + '：' + $value + '">' + (Icon 'copy') + '</button>'
  } else {
    $tail = '<span class="cc-go" aria-hidden="true">' + (Icon 'external') + '</span>'
  }
  return '<div class="contact-card b-' + $id + '"><a class="cc-main" href="' + (Esc $c.href) + '"' + $attrs + ' title="' + $label + '：' + $value + '（' + $hint + '）"><span class="cc-ico">' + (BrandIcon $c.id) + '</span><span class="cc-text"><small>' + $label + ' · ' + $hint + '</small><b>' + $value + '</b></span></a>' + $tail + '</div>'
}

# 文章作者卡里的小胶囊链接
function Get-MiniContact([object]$c) {
  $id = Esc $c.id
  $label = Esc $c.label
  $value = Esc $c.value
  $hint = Esc (Get-LinkHint $c)
  $attrs = Get-LinkAttrs $c
  return '<a class="mini-contact b-' + $id + '" href="' + (Esc $c.href) + '"' + $attrs + ' title="' + $label + '：' + $value + '（' + $hint + '）">' + (BrandIcon $c.id) + '<span>' + $label + '</span></a>'
}

# ---------------- 推广位 ----------------
# 数据来自 content\site.json 的 promos 数组；把某条的 on 改为 false 即可整站下线。
# 不传 $catId 取第一条启用的推广（用于首页 / 文章页）；传 $catId 只返回 cats 里包含该板块的推广（用于分类页）。
function Get-Promo([string]$catId = '') {
  if ($promos.Count -eq 0) { return $null }
  if (-not $catId) { return $promos[0] }
  foreach ($p in $promos) { if (@($p.cats) -contains $catId) { return $p } }
  return $null
}

# 横幅版推广：首页区块、分类页底部
function Get-PromoBand([object]$p, [string]$rp) {
  if ($null -eq $p) { return '' }
  $tpl = @'
<aside class="promo-band reveal" aria-label="推广内容">
  <span class="promo-glyph" aria-hidden="true">{{CPU}}</span>
  <div class="promo-main">
    <div class="promo-meta">
      <span class="promo-badge">{{BADGE}}</span>
      <span class="promo-label">{{LABEL}}</span>
    </div>
    <h2 class="promo-name">{{NAME}}<span class="promo-sub">{{SUBTITLE}}</span></h2>
    <p class="promo-desc">{{DESC}}</p>
    <p class="promo-disclosure">{{DISCLOSURE}} · <a href="{{RP}}disclaimer.html#promo">查看推广披露</a></p>
  </div>
  <div class="promo-side">
    <div class="promo-offer">
      <span class="promo-offer-label">{{CODELABEL}}</span>
      <div class="promo-code-row">
        <code class="promo-code">{{CODE}}</code>
        <button type="button" class="promo-copy" data-copy="{{CODE}}" data-copy-msg="已复制优惠码：{{CODE}}" title="复制优惠码" aria-label="复制优惠码 {{CODE}}">{{COPY}}<span>复制</span></button>
      </div>
      <p class="promo-offer-text">{{OFFER}}，<b>{{SAVE}}</b></p>
    </div>
    <a class="btn btn-gold promo-cta" href="{{HREF}}" target="_blank" rel="sponsored noopener">{{CTA}} <span class="arr">→</span></a>
    <span class="promo-cta-note">新窗口打开 {{HOST}}</span>
  </div>
</aside>
'@
  $promoHost = ([Uri][string]$p.href).Host
  return $tpl.Replace('{{CPU}}', (Icon 'cpu')).Replace('{{BADGE}}', (Esc $p.badge)).Replace('{{LABEL}}', (Esc $p.label)).Replace('{{NAME}}', (Esc $p.name)).Replace('{{SUBTITLE}}', (Esc $p.subtitle)).Replace('{{DESC}}', (Esc $p.desc)).Replace('{{DISCLOSURE}}', (Esc $p.disclosure)).Replace('{{RP}}', $rp).Replace('{{CODELABEL}}', (Esc $p.codeLabel)).Replace('{{CODE}}', (Esc $p.code)).Replace('{{COPY}}', (Icon 'copy')).Replace('{{OFFER}}', (Esc $p.offer)).Replace('{{SAVE}}', (Esc $p.save)).Replace('{{HREF}}', (Esc $p.href)).Replace('{{CTA}}', (Esc $p.cta)).Replace('{{HOST}}', (Esc $promoHost))
}

# 卡片版推广：文章页侧栏 + 窄屏文章页内嵌
function Get-PromoCard([object]$p, [string]$rp) {
  if ($null -eq $p) { return '' }
  $tpl = @'
<aside class="aside-box promo-card" aria-label="推广内容">
  <div class="promo-meta">
    <span class="promo-badge">{{BADGE}}</span>
    <span class="promo-label">{{LABEL}}</span>
  </div>
  <div class="promo-card-name">{{NAME}}</div>
  <p class="promo-card-sub">{{SUBTITLE}}</p>
  <p class="promo-card-desc">{{DESC}}</p>
  <button type="button" class="promo-code-btn" data-copy="{{CODE}}" data-copy-msg="已复制优惠码：{{CODE}}" title="复制优惠码" aria-label="复制优惠码 {{CODE}}">
    <span class="promo-code-btn-main"><small>{{CODELABEL}}</small><code>{{CODE}}</code></span>
    <span class="promo-code-btn-act">{{COPY}}<span>复制</span></span>
  </button>
  <p class="promo-card-offer">{{OFFER}}，<b>{{SAVE}}</b></p>
  <a class="btn btn-gold btn-block promo-cta" href="{{HREF}}" target="_blank" rel="sponsored noopener">{{CTA}} <span class="arr">→</span></a>
  <p class="promo-card-foot">{{DISCLOSURE}} · <a href="{{RP}}disclaimer.html#promo">披露</a></p>
</aside>
'@
  return $tpl.Replace('{{BADGE}}', (Esc $p.badge)).Replace('{{LABEL}}', (Esc $p.label)).Replace('{{NAME}}', (Esc $p.name)).Replace('{{SUBTITLE}}', (Esc $p.subtitle)).Replace('{{DESC}}', (Esc $p.desc)).Replace('{{CODE}}', (Esc $p.code)).Replace('{{CODELABEL}}', (Esc $p.codeLabel)).Replace('{{COPY}}', (Icon 'copy')).Replace('{{OFFER}}', (Esc $p.offer)).Replace('{{SAVE}}', (Esc $p.save)).Replace('{{HREF}}', (Esc $p.href)).Replace('{{CTA}}', (Esc $p.cta)).Replace('{{DISCLOSURE}}', (Esc $p.disclosure)).Replace('{{RP}}', $rp)
}

function Get-Header([string]$active, [string]$rp) {
  $items = @(
    @{ id = 'home';        label = '首页';      href = 'index.html' },
    @{ id = 'resources';   label = '资源分享';  href = 'category/resources.html' },
    @{ id = 'tools';       label = '工具';      href = 'category/tools.html' },
    @{ id = 'tutorials';   label = '教程';      href = 'category/tutorials.html' },
    @{ id = 'metaphysics'; label = '玄学';      href = 'category/metaphysics.html' },
    @{ id = 'github';      label = 'GitHub热榜'; href = 'category/github.html' },
    @{ id = 'about';       label = '关于';      href = 'about.html' }
  )
  $nav = ''
  foreach ($it in $items) {
    $cls = if ($active -eq $it.id) { ' class="active" aria-current="page"' } else { '' }
    $nav += '<a href="' + $rp + $it.href + '"' + $cls + '>' + $it.label + '</a>'
  }
  $ctaCls = if ($active -eq 'contact') { 'nav-cta active' } else { 'nav-cta' }
  $nav += '<a class="' + $ctaCls + '" href="' + $rp + 'contact.html">联系我</a>'

  $tpl = @'
<a class="skip-link" href="#main">跳到正文</a>
<header class="site-header" id="siteHeader">
  <div class="container header-inner">
    <a class="brand" href="{{ROOT}}index.html" aria-label="神机 SHENJI 博客 首页">
      <img class="brand-logo" src="{{ROOT}}assets/img/logo.png" alt="" width="40" height="40">
      <span class="brand-text"><b>神机<span class="brand-dot">▪</span>SHENJI</b><small>博客 · BLOG</small></span>
    </a>
    <nav class="nav" id="primaryNav" aria-label="主导航">{{NAV}}</nav>
    <div class="header-tools">
      <button type="button" class="icon-btn" id="searchOpen" aria-label="搜索文章" title="搜索文章 (/)">{{SEARCH}}</button>
      <button type="button" class="icon-btn nav-toggle" id="navToggle" aria-label="展开导航" aria-expanded="false" aria-controls="primaryNav">{{MENU}}</button>
    </div>
  </div>
</header>
'@
  return $tpl.Replace('{{ROOT}}', $rp).Replace('{{NAV}}', $nav).Replace('{{SEARCH}}', (Icon 'search')).Replace('{{MENU}}', (Icon 'menu'))
}

function Get-Footer([string]$rp) {
  $catLinks = ''
  foreach ($c in $cats) {
    $catLinks += '<li><a href="' + $rp + 'category/' + $c.id + '.html">' + (Esc $c.name) + '</a></li>'
  }
  $contactHtml = ''
  foreach ($c in $contacts) {
    $id = Esc $c.id
    $label = Esc $c.label
    $value = Esc $c.value
    $hint = Esc (Get-LinkHint $c)
    $attrs = Get-LinkAttrs $c
    $contactHtml += '<a class="foot-contact b-' + $id + '" href="' + (Esc $c.href) + '"' + $attrs + ' title="' + $label + '：' + $value + '（' + $hint + '）">' + (BrandIcon $c.id) + '<span>' + $label + '</span><b>' + $value + '</b></a>'
  }
  $curYear = (Get-Date).Year
  $yearText = if ($curYear -gt [int]$site.startYear) { [string]$site.startYear + '–' + [string]$curYear } else { [string]$site.startYear }

  $footSites = ''
  if ($sites.Count -gt 0) {
    $siteLinks = ''
    foreach ($s in $sites) {
      $siteLinks += '<a class="foot-site" href="' + (Esc $s.href) + '" target="_blank" rel="noopener">' + (Esc $s.name) + '<span class="arr" aria-hidden="true">→</span></a>'
    }
    $footSites = '<div class="container footer-sites"><span class="footer-sites-label">更多站点</span><div class="footer-sites-links">' + $siteLinks + '</div></div>'
  }

  $tpl = @'
<footer class="site-footer">
  <div class="container footer-grid">
    <div class="footer-col footer-brand">
      <a class="brand" href="{{ROOT}}index.html" aria-label="神机 SHENJI 博客 首页">
        <img class="brand-logo" src="{{ROOT}}assets/img/logo.png" alt="" width="40" height="40">
        <span class="brand-text"><b>神机<span class="brand-dot">▪</span>SHENJI</b><small>博客 · BLOG</small></span>
      </a>
      <p class="footer-slogan">{{TAGLINE}}</p>
      <p class="footer-desc">{{DESC}}</p>
    </div>
    <div class="footer-col">
      <h4>快速导航</h4>
      <ul class="footer-links">
        <li><a href="{{ROOT}}index.html">首页</a></li>
        <li><a href="{{ROOT}}archive.html">全部文章</a></li>
        <li><a href="{{ROOT}}about.html">关于本站</a></li>
        <li><a href="{{ROOT}}contact.html">联系方式</a></li>
        <li><a href="{{ROOT}}disclaimer.html">免责声明</a></li>
      </ul>
    </div>
    <div class="footer-col">
      <h4>内容板块</h4>
      <ul class="footer-links">{{CATLINKS}}</ul>
    </div>
    <div class="footer-col footer-contact">
      <h4>联系我</h4>
      <div class="foot-contacts">{{CONTACTS}}</div>
    </div>
  </div>
  {{FOOTSITES}}
  <div class="container footer-bottom">
    <span>© {{YEAR}} {{NAME}} · 保留所有权利</span>
    <span>原创整理，转载请注明出处 · <a href="{{ROOT}}disclaimer.html">免责声明与隐私说明</a></span>
  </div>
</footer>
'@
  return $tpl.Replace('{{ROOT}}', $rp).Replace('{{TAGLINE}}', (Esc $site.tagline)).Replace('{{DESC}}', (Esc $site.description)).Replace('{{CATLINKS}}', $catLinks).Replace('{{CONTACTS}}', $contactHtml).Replace('{{FOOTSITES}}', $footSites).Replace('{{YEAR}}', $yearText).Replace('{{NAME}}', (Esc $site.name))
}

function Get-SearchOverlay {
  $tpl = @'
<div class="search-overlay" id="searchOverlay" hidden>
  <div class="search-dialog" role="dialog" aria-modal="true" aria-label="站内搜索">
    <div class="search-bar">
      <span class="search-ico">{{SEARCH}}</span>
      <input type="search" id="searchInput" placeholder="搜索文章、标签、分类…" autocomplete="off" aria-label="搜索关键词">
      <button type="button" class="search-close" id="searchClose">ESC</button>
    </div>
    <div class="search-results" id="searchResults"></div>
    <div class="search-foot">按 <kbd>/</kbd> 打开搜索 · <kbd>Esc</kbd> 关闭 · 共 <span id="searchTotal">0</span> 篇文章可检索</div>
  </div>
</div>
'@
  return $tpl.Replace('{{SEARCH}}', (Icon 'search'))
}

function Get-Head([string]$title, [string]$desc, [string]$rp, [string]$canonicalPath, [string]$ogType, [string]$extraHead) {
  $base = $site.url.TrimEnd('/')
  if ($canonicalPath -eq '') { $canonical = $base + '/' } else { $canonical = $base + '/' + $canonicalPath }
  if ($title) { $fullTitle = (Esc $title) + ' · 神机 SHENJI 博客' } else { $fullTitle = '神机 · SHENJI 博客 — 以神之眼，观万物之机' }
  $tpl = @'
<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{{FULLTITLE}}</title>
<meta name="description" content="{{DESC}}">
<meta name="author" content="{{AUTHOR}}">
<meta name="theme-color" content="#080a0f">
<meta property="og:type" content="{{OGTYPE}}">
<meta property="og:site_name" content="神机 · SHENJI 博客">
<meta property="og:title" content="{{FULLTITLE}}">
<meta property="og:description" content="{{DESC}}">
<meta property="og:url" content="{{CANONICAL}}">
<meta property="og:image" content="{{OGIMAGE}}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="676">
<meta property="og:image:alt" content="神机 SHENJI 品牌主视觉：银发墨镜吉祥物与金色盘龙、青绿山水">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{{FULLTITLE}}">
<meta name="twitter:description" content="{{DESC}}">
<link rel="canonical" href="{{CANONICAL}}">
<link rel="icon" href="{{ROOT}}assets/img/favicon-32.png" sizes="32x32">
<link rel="icon" href="{{ROOT}}assets/img/favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="{{ROOT}}assets/img/icon-192.png">
<link rel="stylesheet" href="{{ROOT}}assets/css/style.css">
<script>document.documentElement.classList.add('js');</script>
{{EXTRA}}
</head>
'@
  return $tpl.Replace('{{FULLTITLE}}', $fullTitle).Replace('{{DESC}}', (Esc $desc)).Replace('{{AUTHOR}}', (Esc $site.author)).Replace('{{OGTYPE}}', $ogType).Replace('{{CANONICAL}}', (Esc $canonical)).Replace('{{OGIMAGE}}', (Esc ($base + '/assets/img/og-cover.jpg'))).Replace('{{ROOT}}', $rp).Replace('{{EXTRA}}', $extraHead)
}

function Build-Page([string]$title, [string]$desc, [string]$rp, [string]$canonicalPath, [string]$ogType, [string]$active, [string]$bodyClass, [string]$main, [string]$extraHead = '') {
  $head = Get-Head -title $title -desc $desc -rp $rp -canonicalPath $canonicalPath -ogType $ogType -extraHead $extraHead
  $header = Get-Header -active $active -rp $rp
  $footer = Get-Footer -rp $rp
  $search = Get-SearchOverlay
  $backTop = '<button type="button" class="back-top" id="backTop" aria-label="回到顶部" title="回到顶部">' + (Icon 'up') + '</button>'
  $footScripts = '<script src="' + $rp + 'assets/js/posts-index.js"></script>' + "`n" + '<script src="' + $rp + 'assets/js/main.js"></script>'
  return $head + "<body class=`"$bodyClass`" data-root=`"$rp`">" + "`n" + (Get-BrandSprite) + "`n" + $header + "`n" + '<main id="main">' + "`n" + $main + "`n" + '</main>' + "`n" + $footer + "`n" + $search + "`n" + $backTop + "`n" + '<div class="toast" id="toast" role="status" aria-live="polite"></div>' + "`n" + $footScripts + "`n</body>`n</html>`n"
}

# ---------------- 文章卡片 / 分类卡片 ----------------
function Get-PostCard([object]$post, [string]$rp, [bool]$reveal = $true) {
  $c = Get-Cat $post.category
  $url = $rp + 'posts/' + $post.slug + '.html'
  $cls = if ($reveal) { 'post-card reveal' } else { 'post-card' }
  $tags = ''
  foreach ($t in @($post.tags)) { $tags += '<span>#' + (Esc $t) + '</span>' }
  $tpl = @'
<article class="{{CLS}}" data-cat="{{CATID}}">
  <a class="card-cover cat-{{CATID}}" href="{{URL}}" tabindex="-1" aria-hidden="true">
    <span class="cover-glyph">{{GLYPH}}</span>
    <span class="cover-en">{{CATEN}}</span>
    <span class="cover-ico">{{ICON}}</span>
  </a>
  <div class="card-body">
    <div class="card-meta"><span class="chip chip-{{CATID}}">{{CATNAME}}</span><time datetime="{{DATE}}">{{DATE}}</time></div>
    <h3 class="card-title"><a href="{{URL}}">{{TITLE}}</a></h3>
    <p class="card-excerpt">{{EXCERPT}}</p>
    <div class="card-foot">
      <span class="readtime">{{CLOCK}} {{READ}}</span>
      <a class="card-more" href="{{URL}}">阅读全文 <span class="arr">→</span></a>
    </div>
    <div class="card-tags">{{TAGS}}</div>
  </div>
</article>
'@
  return $tpl.Replace('{{CLS}}', $cls).Replace('{{CATID}}', $post.category).Replace('{{URL}}', $url).Replace('{{GLYPH}}', (Esc $c.glyph)).Replace('{{CATEN}}', (Esc $c.en)).Replace('{{ICON}}', (Esc $c.icon)).Replace('{{CATNAME}}', (Esc $c.name)).Replace('{{DATE}}', $post.date).Replace('{{TITLE}}', (Esc $post.title)).Replace('{{EXCERPT}}', (Esc $post.excerpt)).Replace('{{CLOCK}}', (Icon 'clock')).Replace('{{READ}}', (Esc $post.read)).Replace('{{TAGS}}', $tags)
}

function Get-PageHero([string]$eyebrow, [string]$title, [string]$desc, [string]$glyph, [string]$crumb, [string]$rp, [string]$extra = '') {
  $crumbHtml = '<a href="' + $rp + 'index.html">首页</a><span>/</span><span>' + (Esc $crumb) + '</span>'
  $tpl = @'
<section class="page-hero">
  <div class="container">
    <nav class="crumbs" aria-label="面包屑">{{CRUMB}}</nav>
    <div class="page-hero-inner">
      <span class="page-glyph" aria-hidden="true">{{GLYPH}}</span>
      <div class="page-hero-copy">
        <span class="sec-eyebrow">{{EYEBROW}}</span>
        <h1>{{TITLE}}</h1>
        <p>{{DESC}}</p>
        {{EXTRA}}
      </div>
    </div>
  </div>
</section>
'@
  return $tpl.Replace('{{CRUMB}}', $crumbHtml).Replace('{{GLYPH}}', (Esc $glyph)).Replace('{{EYEBROW}}', (Esc $eyebrow)).Replace('{{TITLE}}', (Esc $title)).Replace('{{DESC}}', (Esc $desc)).Replace('{{EXTRA}}', $extra)
}

# ---------------- 首页 ----------------
function Get-Home {
  $latest = @($posts | Select-Object -First 6)
  $latestCards = ''
  foreach ($p in $latest) { $latestCards += Get-PostCard -post $p -rp '' }

  $catCards = ''
  foreach ($c in $cats) {
    $n = @($posts | Where-Object { $_.category -eq $c.id }).Count
    $tpl = @'
<a class="cat-card cat-{{ID}} reveal" href="category/{{ID}}.html" aria-label="{{NAME}} 分类，共 {{COUNT}} 篇文章">
  <span class="cat-watermark" aria-hidden="true">{{GLYPH}}</span>
  <div class="cat-head"><span class="cat-ico">{{ICON}}</span><span class="cat-en">{{EN}}</span></div>
  <h3>{{NAME}}</h3>
  <p>{{DESC}}</p>
  <span class="cat-more">{{COUNT}} 篇文章 <span class="arr">→</span></span>
</a>
'@
    $catCards += $tpl.Replace('{{ID}}', $c.id).Replace('{{GLYPH}}', (Esc $c.glyph)).Replace('{{ICON}}', (Esc $c.icon)).Replace('{{EN}}', (Esc $c.en)).Replace('{{NAME}}', (Esc $c.name)).Replace('{{DESC}}', (Esc $c.desc)).Replace('{{COUNT}}', [string]$n)
  }

  $heroContacts = ''
  foreach ($c in $contacts) {
    $id = Esc $c.id
    $label = Esc $c.label
    $value = Esc $c.value
    $hint = Esc (Get-LinkHint $c)
    $attrs = Get-LinkAttrs $c
    $heroContacts += '<a class="hero-contact b-' + $id + '" href="' + (Esc $c.href) + '"' + $attrs + ' title="' + $label + '：' + $value + '（' + $hint + '）" aria-label="' + $label + ' ' + $value + '，' + $hint + '">' + (BrandIcon $c.id) + '</a>'
  }

  $contactCards = ''
  foreach ($c in $contacts) { $contactCards += Get-ContactCard $c }

  $postCount = $posts.Count
  $catCount = $cats.Count
  $contactCount = $contacts.Count

  $siteCards = ''
  foreach ($s in $sites) {
    $sTpl = @'
<a class="site-card reveal" href="{{HREF}}" target="_blank" rel="noopener">
  <span class="site-glyph" aria-hidden="true">{{GLYPH}}</span>
  <span class="site-body">
    <span class="site-meta"><span class="site-tag">{{TAG}}</span><span class="site-en">{{EN}}</span></span>
    <strong class="site-name">{{NAME}}</strong>
    <span class="site-desc">{{DESC}}</span>
    <span class="site-more">访问站点 <span class="arr">→</span></span>
  </span>
</a>
'@
    $siteCards += $sTpl.Replace('{{HREF}}', (Esc $s.href)).Replace('{{GLYPH}}', (Esc $s.glyph)).Replace('{{TAG}}', (Esc $s.tag)).Replace('{{EN}}', (Esc $s.en)).Replace('{{NAME}}', (Esc $s.name)).Replace('{{DESC}}', (Esc $s.desc))
  }
  $sitesHtml = ''
  if ($siteCards) {
    $sitesTpl = @'
<section class="section" id="sites">
  <div class="container">
    <div class="section-head">
      <div><span class="sec-eyebrow">MORE SITES</span><h2>更多站点</h2></div>
      <p class="section-sub">除了本站，这些地方也有我整理的内容</p>
    </div>
    <div class="site-grid">{{SITECARDS}}</div>
  </div>
</section>

'@
    $sitesHtml = $sitesTpl.Replace('{{SITECARDS}}', $siteCards)
  }

  $main = @'
<a class="progress-bar" id="readingProgress" aria-hidden="true"></a>
<section class="hero">
  <div class="hero-bg" aria-hidden="true"></div>
  <div class="hero-stage">
    <div class="hero-media">
      <img class="hero-visual" src="assets/img/hero-banner.jpg" alt="神机 SHENJI 品牌主视觉：银发墨镜、身着黑金纹袍的吉祥物「神机」立于青绿山石之上，金色盘龙在云海山峦间盘旋" width="2000" height="1126" fetchpriority="high">
      <span class="hero-motto">以神之眼 · 观万物之机</span>
      <div class="hero-tags">
        <span class="float-chip"><span class="dot"></span>持续更新中</span>
        <span class="float-chip"><span class="chip-ico">☯</span>原创 · 实用 · 有趣</span>
      </div>
    </div>
    <div class="container hero-inner">
      <div class="hero-copy">
        <div class="eyebrow"><span class="eyebrow-line"></span>SHENJI · BLOG · EST. {{SINCE}}</div>
        <h1 class="hero-title">神机<span class="hero-sep">▪</span><span class="hero-gold">SHENJI</span><span class="hero-cn">博客</span></h1>
        <p class="hero-tagline">{{TAGLINE}}</p>
        <p class="hero-desc">资源分享 · 效率工具 · 上手教程 · 玄学笔记 · GitHub 热榜。这里记录我亲手验证过的免费资源与实用方法，也收藏一点东方智慧的趣味。</p>
        <div class="hero-actions">
          <a class="btn btn-gold" href="#latest">浏览最新文章 <span class="arr">→</span></a>
          <a class="btn btn-ghost" href="contact.html">{{MAILICO}} 联系博主</a>
        </div>
        <div class="hero-contacts" aria-label="联系方式快捷入口">
          <span class="hero-contacts-label">找到我</span>
          {{HEROCONTACTS}}
        </div>
      </div>
    </div>
  </div>
  <div class="hero-fade" aria-hidden="true"></div>
</section>

<section class="highlights">
  <div class="container highlights-grid">
    <div class="highlight"><b>{{POSTCOUNT}}</b><span>篇原创文章</span></div>
    <div class="highlight"><b>{{CATCOUNT}}</b><span>个内容板块</span></div>
    <div class="highlight"><b>0</b><span>弹窗广告</span></div>
    <div class="highlight"><b>{{CONTACTCOUNT}}</b><span>个联系渠道</span></div>
  </div>
</section>

<section class="section" id="categories">
  <div class="container">
    <div class="section-head">
      <div><span class="sec-eyebrow">EXPLORE BY TOPIC</span><h2>内容板块</h2></div>
      <p class="section-sub">五个方向，慢慢更新</p>
    </div>
    <div class="cat-grid">{{CATCARDS}}</div>
  </div>
</section>

{{PROMO}}

<section class="section" id="latest">
  <div class="container">
    <div class="section-head">
      <div><span class="sec-eyebrow">LATEST POSTS</span><h2>最新文章</h2></div>
      <a class="more-link" href="archive.html">查看全部 {{POSTCOUNT}} 篇 <span class="arr">→</span></a>
    </div>
    <div class="post-grid">{{LATESTCARDS}}</div>
  </div>
</section>

<section class="section section-alt" id="discover">
  <div class="container duo-grid">
    <div class="panel oracle-panel reveal">
      <div class="panel-head">
        <div><span class="sec-eyebrow">DAILY ORACLE</span><h2>今日一签</h2></div>
        <span class="panel-tag">按日期轮换</span>
      </div>
      <div class="oracle-body" id="oracleCard"><div class="oracle-loading">正在起卦…</div></div>
      <p class="panel-note">取自《易经》卦爻辞的每日提醒，仅供文化娱乐，不构成任何决策建议。</p>
    </div>
    <div class="panel gh-panel reveal">
      <div class="panel-head">
        <div><span class="sec-eyebrow">GITHUB TRENDING</span><h2>本周新星</h2></div>
        <button type="button" class="panel-refresh" data-gh-refresh aria-label="刷新 GitHub 热榜" title="刷新">↻ 刷新</button>
      </div>
      <ol class="gh-list" data-gh-board data-limit="5"><li class="gh-loading">正在获取 GitHub 本周新星…</li></ol>
      <div class="panel-foot">
        <span data-gh-note>数据来自 GitHub 公开接口 · 近 7 天新建仓库按 Star 排序</span>
        <a class="more-link" href="category/github.html">更多榜单解读 <span class="arr">→</span></a>
      </div>
    </div>
  </div>
</section>

{{SITES}}

<section class="section" id="contact">
  <div class="container">
    <div class="contact-band reveal">
      <div class="contact-band-copy">
        <span class="sec-eyebrow">GET IN TOUCH</span>
        <h2>有想法？来聊聊。</h2>
        <p>发现好用的资源想投稿、文章需要更正，或者只是想打个招呼，都可以从下面任意一个渠道找到我。</p>
        <a class="btn btn-gold" href="contact.html">查看完整联系方式 <span class="arr">→</span></a>
      </div>
      <div class="contact-grid">{{CONTACTCARDS}}</div>
    </div>
  </div>
</section>
'@
  $promoHtml = ''
  $homePromo = Get-Promo
  if ($null -ne $homePromo) {
    $promoHtml = '<section class="section promo-section" id="promo" aria-label="推广推荐"><div class="container">' + (Get-PromoBand $homePromo '') + '</div></section>'
  }
  $main = $main.Replace('{{SINCE}}', [string]$site.startYear).Replace('{{TAGLINE}}', (Esc $site.tagline)).Replace('{{MAILICO}}', (Icon 'mail')).Replace('{{HEROCONTACTS}}', $heroContacts).Replace('{{POSTCOUNT}}', [string]$postCount).Replace('{{CATCOUNT}}', [string]$catCount).Replace('{{CONTACTCOUNT}}', [string]$contactCount).Replace('{{PROMO}}', $promoHtml).Replace('{{SITES}}', $sitesHtml).Replace('{{CATCARDS}}', $catCards).Replace('{{LATESTCARDS}}', $latestCards).Replace('{{CONTACTCARDS}}', $contactCards)
  return Build-Page -title '' -desc $site.description -rp '' -canonicalPath '' -ogType 'website' -active 'home' -bodyClass 'page-home' -main $main
}

# ---------------- 全部文章 ----------------
function Get-Archive {
  $allCards = ''
  foreach ($p in $posts) { $allCards += Get-PostCard -post $p -rp '' }
  $filters = '<button type="button" class="filter-btn active" data-filter="all">全部 <span>' + [string]$posts.Count + '</span></button>'
  foreach ($c in $cats) {
    $n = @($posts | Where-Object { $_.category -eq $c.id }).Count
    $filters += '<button type="button" class="filter-btn" data-filter="' + $c.id + '">' + (Esc $c.name) + ' <span>' + [string]$n + '</span></button>'
  }
  $hero = Get-PageHero -eyebrow 'ALL ARTICLES' -title '全部文章' -desc '这里收录了本站至今发布的全部原创内容，可以按板块筛选，或按 / 直接搜索关键词。' -glyph '文' -crumb '全部文章' -rp ''
  $main = @'
{{HERO}}
<section class="section section-top">
  <div class="container">
    <div class="filter-bar reveal" id="archiveFilter" role="group" aria-label="按分类筛选文章">{{FILTERS}}</div>
    <p class="filter-status" id="filterStatus">共 {{COUNT}} 篇文章</p>
    <div class="post-grid" id="archiveGrid">{{CARDS}}</div>
    <div class="empty-state" id="archiveEmpty" hidden>这个分类下暂时还没有文章，换一个板块看看吧。</div>
  </div>
</section>
'@
  $main = $main.Replace('{{HERO}}', $hero).Replace('{{FILTERS}}', $filters).Replace('{{COUNT}}', [string]$posts.Count).Replace('{{CARDS}}', $allCards)
  return Build-Page -title '全部文章' -desc '神机 SHENJI 博客全部文章列表，按资源分享、工具、教程、玄学、GitHub 热榜分类浏览。' -rp '' -canonicalPath 'archive.html' -ogType 'website' -active 'archive' -bodyClass 'page-archive' -main $main
}

# ---------------- 分类页 ----------------
function Get-CategoryPage([object]$cat) {
  $list = @($posts | Where-Object { $_.category -eq $cat.id })
  $cards = ''
  foreach ($p in $list) { $cards += Get-PostCard -post $p -rp '../' }
  $ghBoard = ''
  $listHead = ''
  if ($cat.id -eq 'github') {
    $listHead = '<div class="section-head"><div><span class="sec-eyebrow">TRENDING NOTES</span><h2>榜单解读</h2></div><a class="more-link" href="../archive.html">全部文章 <span class="arr">→</span></a></div>'
    $ghBoard = @'
<section class="section section-top">
  <div class="container">
    <div class="panel gh-panel reveal">
      <div class="panel-head">
        <div><span class="sec-eyebrow">LIVE FROM GITHUB API</span><h2>本周新星榜</h2></div>
        <button type="button" class="panel-refresh" data-gh-refresh aria-label="刷新 GitHub 热榜" title="刷新">↻ 刷新</button>
      </div>
      <ol class="gh-list gh-list-wide" data-gh-board data-limit="10"><li class="gh-loading">正在获取 GitHub 本周新星…</li></ol>
      <div class="panel-foot">
        <span data-gh-note>数据来自 GitHub 公开接口 · 近 7 天新建仓库按 Star 排序</span>
        <span>未登录接口有频率限制，加载失败会自动切换为编辑精选</span>
      </div>
    </div>
  </div>
</section>
'@
  }
  $idx = 0
  for ($i = 0; $i -lt $cats.Count; $i++) { if ($cats[$i].id -eq $cat.id) { $idx = $i; break } }
  $prev = $cats[($idx - 1 + $cats.Count) % $cats.Count]
  $next = $cats[($idx + 1) % $cats.Count]
  $pager = @'
<nav class="cat-pager" aria-label="切换板块">
  <a class="cat-pager-link" href="{{RP}}category/{{PREVID}}.html"><small>上一个板块</small><b>← {{PREVNAME}}</b></a>
  <a class="cat-pager-link next" href="{{RP}}category/{{NEXTID}}.html"><small>下一个板块</small><b>{{NEXTNAME}} →</b></a>
</nav>
'@
  $pager = $pager.Replace('{{RP}}', '../').Replace('{{PREVID}}', $prev.id).Replace('{{PREVNAME}}', (Esc $prev.name)).Replace('{{NEXTID}}', $next.id).Replace('{{NEXTNAME}}', (Esc $next.name))
  $hero = Get-PageHero -eyebrow $cat.en -title $cat.name -desc $cat.desc -glyph $cat.glyph -crumb $cat.name -rp '../' -extra ('<span class="page-count">共 ' + [string]$list.Count + ' 篇文章</span>')
  $gridHtml = if ($cards) { '<div class="post-grid">' + $cards + '</div>' } else { '<div class="empty-state">这个板块正在筹备中，敬请期待。</div>' }
  $main = @'
{{HERO}}
{{GHBOARD}}
<section class="section section-top">
  <div class="container">
    {{LISTHEAD}}
    {{GRID}}
    {{PAGER}}
    {{PROMO}}
  </div>
</section>
'@
  $catPromo = Get-Promo $cat.id
  $promoBlock = ''
  if ($null -ne $catPromo) { $promoBlock = '<div class="promo-category">' + (Get-PromoBand $catPromo '../') + '</div>' }
  $main = $main.Replace('{{HERO}}', $hero).Replace('{{GHBOARD}}', $ghBoard).Replace('{{LISTHEAD}}', $listHead).Replace('{{GRID}}', $gridHtml).Replace('{{PAGER}}', $pager).Replace('{{PROMO}}', $promoBlock)
  $desc = '神机 SHENJI 博客「' + $cat.name + '」板块：' + $cat.desc
  return Build-Page -title $cat.name -desc $desc -rp '../' -canonicalPath ('category/' + $cat.id + '.html') -ogType 'website' -active $cat.id -bodyClass 'page-category' -main $main
}

# ---------------- 文章页 ----------------
function Get-PostPage([object]$post) {
  $idx = 0
  for ($i = 0; $i -lt $posts.Count; $i++) { if ($posts[$i].slug -eq $post.slug) { $idx = $i; break } }
  $cat = Get-Cat $post.category
  $content = Read-Utf8 (Join-Path $root ('content\posts\' + $post.slug + '.html'))
  $tagHtml = ''
  foreach ($t in @($post.tags)) { $tagHtml += '<span class="tag">#' + (Esc $t) + '</span>' }

  $authorLinks = ''
  foreach ($c in $contacts) { $authorLinks += Get-MiniContact $c }

  # 上一篇 / 下一篇
  $pager = '<nav class="post-pager" aria-label="相邻文章">'
  if ($idx -gt 0) {
    $pp = $posts[$idx - 1]
    $pager += '<a class="pager-link" href="../posts/' + $pp.slug + '.html"><small>← 上一篇</small><b>' + (Esc $pp.title) + '</b></a>'
  } else { $pager += '<span class="pager-link placeholder"><small>← 上一篇</small><b>已经是第一篇了</b></span>' }
  if ($idx -lt ($posts.Count - 1)) {
    $np = $posts[$idx + 1]
    $pager += '<a class="pager-link next" href="../posts/' + $np.slug + '.html"><small>下一篇 →</small><b>' + (Esc $np.title) + '</b></a>'
  } else { $pager += '<span class="pager-link next placeholder"><small>下一篇 →</small><b>已经是最后一篇了</b></span>' }
  $pager += '</nav>'

  # 相关文章
  $related = @($posts | Where-Object { $_.category -eq $post.category -and $_.slug -ne $post.slug } | Select-Object -First 3)
  $relatedHtml = ''
  if ($related.Count -gt 0) {
    $rcards = ''
    foreach ($rp2 in $related) { $rcards += Get-PostCard -post $rp2 -rp '../' }
    $relatedHtml = '<section class="related"><div class="section-head"><div><span class="sec-eyebrow">KEEP READING</span><h2>相关阅读</h2></div><a class="more-link" href="../category/' + $cat.id + '.html">更多' + (Esc $cat.name) + ' <span class="arr">→</span></a></div><div class="post-grid">' + $rcards + '</div></section>'
  }

  $base = $site.url.TrimEnd('/')
  $canonical = $base + '/posts/' + $post.slug + '.html'
  $ld = '{"@context":"https://schema.org","@type":"BlogPosting","mainEntityOfPage":{"@type":"WebPage","@id":' + (JsStr $canonical) + '},"headline":' + (JsStr $post.title) + ',"description":' + (JsStr $post.excerpt) + ',"datePublished":' + (JsStr $post.date) + ',"dateModified":' + (JsStr $post.date) + ',"author":{"@type":"Person","name":"Junyi","url":"https://github.com/Junyi413"},"publisher":{"@type":"Organization","name":"神机 · SHENJI 博客","logo":{"@type":"ImageObject","url":' + (JsStr ($base + '/assets/img/logo.png')) + '}},"image":' + (JsStr ($base + '/assets/img/og-cover.jpg')) + ',"inLanguage":"zh-CN"}'
  $extraHead = '<script type="application/ld+json">' + $ld + '</script>'

  $main = @'
<a class="progress-bar" id="readingProgress" aria-hidden="true"></a>
<article class="post">
  <header class="post-header">
    <div class="container narrow">
      <nav class="crumbs" aria-label="面包屑"><a href="../index.html">首页</a><span>/</span><a href="../category/{{CATID}}.html">{{CATNAME}}</a><span>/</span><span>正文</span></nav>
      <div class="post-meta-top"><span class="chip chip-{{CATID}}">{{CATICON}} {{CATNAME}}</span><time datetime="{{DATE}}">{{DATE}}</time><span class="meta-dot">·</span><span>{{READ}}阅读</span></div>
      <h1 class="post-title">{{TITLE}}</h1>
      <p class="post-excerpt">{{EXCERPT}}</p>
      <div class="post-byline">
        <img src="../assets/img/logo.png" alt="" width="34" height="34">
        <span class="byline-name">神机 · Junyi</span>
        <span class="meta-dot">·</span>
        <span>发布于 {{DATE}}</span>
      </div>
      <div class="post-tags">{{TAGS}}</div>
    </div>
  </header>
  <div class="container post-layout">
    <div class="post-main">
      <div class="prose" id="postContent">{{CONTENT}}</div>
      <footer class="post-footer">
        <div class="author-card">
          <img src="../assets/img/logo.png" alt="神机 SHENJI 标志" width="64" height="64">
          <div class="author-info">
            <b>神机 · Junyi</b>
            <p>独立折腾爱好者，在这里记录免费资源、效率工具、传统文化与开源观察。投稿、纠错或合作，欢迎通过下面任意方式联系我。</p>
            <div class="author-links">{{AUTHORLINKS}}</div>
          </div>
        </div>
        <div class="post-tip">
          <span>本文为原创整理，转载请注明出处并附上原文链接。</span>
          <a class="more-link" href="../contact.html">联系博主 <span class="arr">→</span></a>
        </div>
      </footer>
      {{MOBILEPROMO}}
    </div>
    <aside class="post-aside">
      {{ASIDEPROMO}}
      <div class="aside-box toc-box" id="tocBox">
        <div class="aside-title">本文目录</div>
        <nav class="toc" id="toc" aria-label="文章目录"></nav>
      </div>
      <div class="aside-box aside-cta">
        <div class="aside-title">联系博主</div>
        <p>发现好资源想投稿，或文章需要更正？直接找我。</p>
        <a class="btn btn-gold btn-block" href="../contact.html">全部联系方式 <span class="arr">→</span></a>
      </div>
    </aside>
  </div>
  <div class="container narrow">
    {{PAGER}}
    {{RELATED}}
  </div>
</article>
'@
  $asidePromo = ''
  $mobilePromo = ''
  $postPromo = Get-Promo
  if ($null -ne $postPromo) {
    $asidePromo = Get-PromoCard $postPromo '../'
    $mobilePromo = '<div class="promo-mobile">' + (Get-PromoCard $postPromo '../') + '</div>'
  }
  $main = $main.Replace('{{CATID}}', $post.category).Replace('{{CATNAME}}', (Esc $cat.name)).Replace('{{CATICON}}', (Esc $cat.icon)).Replace('{{DATE}}', $post.date).Replace('{{READ}}', (Esc $post.read)).Replace('{{TITLE}}', (Esc $post.title)).Replace('{{EXCERPT}}', (Esc $post.excerpt)).Replace('{{TAGS}}', $tagHtml).Replace('{{CONTENT}}', $content).Replace('{{AUTHORLINKS}}', $authorLinks).Replace('{{ASIDEPROMO}}', $asidePromo).Replace('{{MOBILEPROMO}}', $mobilePromo).Replace('{{PAGER}}', $pager).Replace('{{RELATED}}', $relatedHtml)
  $desc = $post.excerpt
  return Build-Page -title $post.title -desc $desc -rp '../' -canonicalPath ('posts/' + $post.slug + '.html') -ogType 'article' -active $post.category -bodyClass 'page-post' -main $main -extraHead $extraHead
}

# ---------------- 关于 / 联系 / 免责声明 / 404 ----------------
function Get-About {
  $hero = Get-PageHero -eyebrow 'ABOUT SHENJI' -title '关于本站' -desc '一个关于免费资源、效率工具、传统文化与开源的个人自留地。' -glyph '神' -crumb '关于本站' -rp ''
  $catList = ''
  foreach ($c in $cats) {
    $catList += '<li><a href="category/' + $c.id + '.html"><b>' + (Esc $c.name) + '</b></a>：' + (Esc $c.desc) + '</li>'
  }
  $main = @'
{{HERO}}
<section class="about-plate">
  <div class="container">
    <figure class="brand-plate reveal">
      <img src="assets/img/brand-banner.jpg" alt="神机 SHENJI 品牌横幅：圆形鎏金头像里的吉祥物「神机」与金色书法站名，衬以青绿山水" width="1600" height="533">
    </figure>
  </div>
</section>
<section class="section section-top">
  <div class="container narrow">
    <div class="prose about-prose">
      <p class="lead">你好，欢迎来到<strong>神机 · SHENJI 博客</strong>。这里是我个人的内容分享空间，名字取「神机妙算」与「以神之眼，观万物之机」之意——希望用一点观察和整理，帮你在信息过载的时代少走弯路。</p>

      <h2>这里写什么</h2>
      <ul>{{CATLIST}}</ul>

      <h2>我的写作原则</h2>
      <ol>
        <li><strong>先自己用，再推荐。</strong>没有亲自验证过的工具和资源，不会轻易写进清单。</li>
        <li><strong>把限制说在前面。</strong>免费额度、隐藏条款、适用场景，能写清楚就不含糊。</li>
        <li><strong>尊重原创与版权。</strong>站内文章均为原创整理，引用会标注来源；如果发现内容有误或涉及你的权益，欢迎直接联系我更正。</li>
        <li><strong>轻松但不糊弄。</strong>玄学板块是传统文化与娱乐向内容，会明确标注仅供文化参考，绝不故弄玄虚。</li>
      </ol>

      <h2>关于博主</h2>
      <div class="about-author">
        <div class="about-author-text">
          <p>你可以叫我 <strong>Junyi</strong>，一个喜欢折腾各种免费工具、研究传统文化、偶尔写点开源观察的普通互联网居民。如果你也对资源分享、效率方法或者传统文化感兴趣，欢迎在任意平台找我聊天。</p>
          <p>站里那个银发墨镜的小人「<strong>神机</strong>」是我的 IP 形象：一头银发、一副像素墨镜、一身黑金纹袍，胸前挂着青玉吊坠，身后跟着一条墨金盘龙，脚下是青绿山水。它替我出现在头像、文章署名和首页主视觉里，也藏着这个站想做的事——头脑清醒地看世界，再用一点东方的趣味把干货讲明白。</p>
        </div>
        <figure class="ip-figure">
          <img src="assets/img/ip-stand.jpg" alt="神机 SHENJI IP 形象全身立绘：银发墨镜、黑金纹袍的吉祥物「神机」，身后是墨金盘龙与青绿山水" width="1000" height="1500" loading="lazy">
          <figcaption>本站 IP 形象「神机」· 盘龙 · 青绿山水</figcaption>
        </figure>
      </div>

      <div class="callout"><strong>联系我：</strong>QQ 744556604 · 邮箱 shenjiai134@gmail.com · Threads @JY131419 · 小红书 JY0000413 · WhatsApp +66 61 447 6541 · GitHub @Junyi413。也可以直接前往 <a href="contact.html">联系方式页面</a> 一键复制或跳转。</div>

      <h2>本站技术栈</h2>
      <p>本站是一个纯静态网站，没有数据库、没有第三方广告脚本、不收集你的任何个人信息。如果站内出现推广合作，会在相应位置明确标注「推广 · 广告」并给出说明，详见 <a href="disclaimer.html#promo">推广与利益披露</a>。页面在本地生成后直接部署到静态托管平台，打开速度快，也方便长期保存。具体搭建与发布方法可以看这两篇教程：<a href="posts/cloudflare-pages-guide.html">Cloudflare Pages 部署指南</a>、<a href="posts/github-pages-blog.html">GitHub Pages 建站教程</a>。</p>
    </div>
  </div>
</section>
'@
  $main = $main.Replace('{{HERO}}', $hero).Replace('{{CATLIST}}', $catList)
  return Build-Page -title '关于本站' -desc '关于神机 SHENJI 博客：站点定位、写作原则、博主介绍与联系方式。' -rp '' -canonicalPath 'about.html' -ogType 'website' -active 'about' -bodyClass 'page-about' -main $main
}

function Get-ContactPage {
  $hero = Get-PageHero -eyebrow 'CONTACT' -title '联系方式' -desc '投稿、纠错、合作或只是打个招呼，下面任意渠道都能找到我。' -glyph '联' -crumb '联系方式' -rp ''
  $cards = ''
  foreach ($c in $contacts) {
    $id = Esc $c.id
    $label = Esc $c.label
    $value = Esc $c.value
    $note = Esc $c.note
    $cta = if ($c.cta) { [string]$c.cta } else { '打开 ' + [string]$c.label }
    $attrs = Get-LinkAttrs $c
    $actions = '<a class="btn btn-brand" href="' + (Esc $c.href) + '"' + $attrs + '>' + (BrandIcon $c.id) + ' ' + (Esc $cta) + '</a>'
    if ($c.copy) {
      $copyLabel = if ($label -match '^[A-Za-z]') { '复制 ' + $label } else { '复制' + $label }
      $actions += '<button type="button" class="btn btn-outline" data-copy="' + (Esc $c.copy) + '">' + (Icon 'copy') + ' ' + $copyLabel + '</button>'
    }
    $tpl = @'
<article class="contact-full-card b-{{ID}} reveal">
  <div class="cfc-top">
    <span class="cfc-ico">{{ICON}}</span>
    <div><small>{{LABEL}} · {{EN}}</small><h3>{{VALUE}}</h3></div>
  </div>
  <p class="cfc-note">{{NOTE}}</p>
  <div class="cfc-actions">{{ACTIONS}}</div>
</article>
'@
    $en = if ($c.en) { [string]$c.en } else { '' }
    $cards += $tpl.Replace('{{ID}}', $id).Replace('{{ICON}}', (BrandIcon $c.id)).Replace('{{LABEL}}', $label).Replace('{{EN}}', (Esc $en)).Replace('{{VALUE}}', $value).Replace('{{NOTE}}', $note).Replace('{{ACTIONS}}', $actions)
  }
  $main = @'
{{HERO}}
<section class="section section-top">
  <div class="container">
    <div class="contact-full-grid">{{CARDS}}</div>
    <div class="contact-notes reveal">
      <div class="note-box">
        <h3>投稿与纠错</h3>
        <p>发现好用的免费资源、工具，或者文章里有失效链接、过时信息，欢迎通过邮箱或 QQ 告诉我，注明「投稿」或「纠错」即可，我会尽快处理。</p>
      </div>
      <div class="note-box">
        <h3>合作与版权</h3>
        <p>内容合作、转载授权或认为本站内容侵犯了你的权益，请优先发送邮件至 <a href="mailto:shenjiai134@gmail.com">shenjiai134@gmail.com</a>，并附上具体链接与说明，我会在核实后及时回复。</p>
      </div>
      <div class="note-box">
        <h3>回复时间</h3>
        <p>本站为个人维护，消息通常在 1–3 个工作日内回复。邮件是处理正式事务最可靠的渠道，社交平台私信可能遗漏。</p>
      </div>
    </div>
    <figure class="brand-plate brand-plate-sign reveal">
      <img src="assets/img/brand-banner.jpg" alt="神机 SHENJI 品牌横幅：圆形鎏金头像里的吉祥物「神机」与金色书法站名" width="1600" height="533" loading="lazy">
      <figcaption>神机 · SHENJI —— 这张名帖收好，随时来找我。</figcaption>
    </figure>
  </div>
</section>
'@
  $main = $main.Replace('{{HERO}}', $hero).Replace('{{CARDS}}', $cards)
  return Build-Page -title '联系方式' -desc '联系神机 SHENJI 博客博主 Junyi：QQ 744556604、邮箱 shenjiai134@gmail.com、Threads @JY131419、小红书 JY0000413、WhatsApp、GitHub @Junyi413。' -rp '' -canonicalPath 'contact.html' -ogType 'website' -active 'contact' -bodyClass 'page-contact' -main $main
}

function Get-Disclaimer {
  $hero = Get-PageHero -eyebrow 'DISCLAIMER & PRIVACY' -title '免责声明与隐私说明' -desc '使用本站前请阅读：内容性质、版权处理、外部链接、推广与利益披露及隐私说明。' -glyph '明' -crumb '免责声明' -rp ''
  $main = @'
{{HERO}}
<section class="section section-top">
  <div class="container narrow">
    <div class="prose">
      <p class="lead">感谢访问神机 · SHENJI 博客。为清晰起见，将本站的内容性质、版权处理方式与隐私说明集中写在这里。继续浏览本站即表示你已阅读并理解以下内容。</p>

      <h2>一、内容性质</h2>
      <p>本站内容为博主个人整理、原创撰写或经验分享，包括资源推荐、工具介绍、建站教程、传统文化笔记与开源项目观察。所有内容仅供参考与学习交流，不构成任何专业建议。</p>
      <ul>
        <li><strong>资源与工具：</strong>免费额度、服务条款与可用性由第三方平台决定并可能随时变化，本站不保证其长期有效，也不对使用第三方服务产生的后果负责。</li>
        <li><strong>教程内容：</strong>请结合自己的设备与环境谨慎操作，涉及系统修改、部署上线等步骤前建议先做好备份。</li>
        <li><strong>玄学板块：</strong>易经、五行等内容从传统文化与哲学角度进行科普，仅供文化兴趣与娱乐参考，<strong>不构成占卜预测、医疗、投资或任何人生决策建议</strong>，请理性看待。</li>
      </ul>

      <h2>二、版权与转载</h2>
      <p>站内原创文章、页面设计与整理内容版权归本站作者所有。欢迎出于个人学习目的阅读与分享链接；如需转载或引用，请注明「作者：神机 · Junyi / 来源：神机 · SHENJI 博客」并附上原文链接，不得用于洗稿、批量采集或冒充原创。</p>
      <p>本站推荐的软件、素材、字体与开源项目，其版权与许可归各自作者或平台所有，使用前请自行核对对应许可证。若你认为本站内容或配图侵犯了你的合法权益，请通过邮箱 <a href="mailto:shenjiai134@gmail.com">shenjiai134@gmail.com</a> 联系我，提供权属证明与具体链接，我会在核实后第一时间修改或删除。</p>

      <h2>三、外部链接</h2>
      <p>本站会包含指向第三方网站的链接，这些网站的内容、隐私政策与服务条款不受本站控制。请在访问前自行判断并注意保护个人信息。</p>

      <h2>四、隐私说明</h2>
      <ul>
        <li><strong>不收集个人信息：</strong>本站为纯静态网站，没有注册登录、评论系统，也不会要求你填写任何个人信息。</li>
        <li><strong>本地存储：</strong>页面上的「复制」、搜索、筛选等功能全部在你的浏览器本地完成，不会向本站服务器发送数据。</li>
        <li><strong>第三方接口：</strong>首页与 GitHub 热榜板块会直接请求 GitHub 公开接口获取数据，该请求由你的浏览器发出并受 GitHub 隐私政策约束。</li>
        <li><strong>托管日志：</strong>站点托管平台可能按行业惯例记录访问日志（如 IP、浏览器类型），本站不主动分析或出售这些数据。</li>
      </ul>

      <h2 id="promo">五、推广与利益披露</h2>
      <p>本站偶尔会推荐自己实际使用或认可的工具、资源与自己的其他站点。其中部分链接属于推广合作链接（目前为 <a href="https://locmodel.com/?ref=SHENJI134" target="_blank" rel="sponsored noopener">LocModel</a>），相关位置都会明确标注「推广 · 广告」并写明优惠码，说明如下：</p>
      <ul>
        <li><strong>利益关系：</strong>通过推广链接访问、注册、下载或付费，或在开通会员时填写页面所示优惠码，本站可能获得佣金、返利或服务抵扣；这不会增加你的支出，符合条件的优惠通常会直接体现在你的订单中。</li>
        <li><strong>不影响推荐原则：</strong>推广合作仅用于补贴站点维护成本，不接受虚假宣传或夸大承诺；是否使用完全由你决定，价格、服务内容与活动规则以第三方官方页面为准。</li>
        <li><strong>第三方责任：</strong>推广内容由第三方提供服务与售后，本站不对其服务质量、价格变动或数据安全作出担保；因使用第三方服务产生的纠纷与损失，由你与第三方协商解决。</li>
        <li><strong>更多站点：</strong>本站「更多站点」栏目会列出博主整理推荐的其他站点（如雅思备考网、SHENJI-AI免费资源网、中小学智慧教育平台、观天象 · 见自身｜紫微法盘），其内容、服务与隐私政策由各站点自行负责，请按需访问。其中紫微斗数相关内容仅供传统文化与娱乐参考，不构成占卜预测、医疗、投资或人生决策建议。</li>
      </ul>

      <h2>六、免责声明</h2>
      <p>本站已尽力保证内容的准确性与链接的有效性，但不对内容的完整性、及时性作任何明示或暗示的担保。因使用或无法使用本站内容而导致的任何直接或间接损失，本站不承担责任。</p>
      <p class="muted">最后更新：{{TODAY}}</p>
    </div>
  </div>
</section>
'@
  $main = $main.Replace('{{HERO}}', $hero).Replace('{{TODAY}}', $today)
  return Build-Page -title '免责声明与隐私说明' -desc '神机 SHENJI 博客免责声明、版权与转载说明、外部链接、推广与利益披露及隐私说明。' -rp '' -canonicalPath 'disclaimer.html' -ogType 'website' -active 'disclaimer' -bodyClass 'page-disclaimer' -main $main
}

function Get-404 {
  $main = @'
<section class="not-found">
  <div class="container narrow">
    <img class="nf-mascot" src="/assets/img/logo.png" alt="" width="116" height="116">
    <div class="nf-code" aria-hidden="true">404</div>
    <span class="sec-eyebrow">PAGE NOT FOUND</span>
    <h1>这一页云游去了</h1>
    <p>你访问的页面不存在、已被移动，或者链接写错了。可以回到首页，或者用搜索找找你想看的内容。</p>
    <div class="nf-actions">
      <a class="btn btn-gold" href="/index.html">返回首页 <span class="arr">→</span></a>
      <button type="button" class="btn btn-ghost" data-open-search>搜索文章</button>
      <a class="btn btn-ghost" href="/archive.html">全部文章</a>
    </div>
  </div>
</section>
'@
  return Build-Page -title '页面未找到' -desc '页面不存在 - 神机 SHENJI 博客' -rp '/' -canonicalPath '404.html' -ogType 'website' -active '' -bodyClass 'page-404' -main $main
}

# ---------------- 生成 ----------------
if (Test-Path $dist) { Remove-Item -Recurse -Force $dist }
New-Item -ItemType Directory -Path $dist | Out-Null
Copy-Item -Path (Join-Path $root 'assets') -Destination (Join-Path $dist 'assets') -Recurse -Force

Write-Utf8 (Join-Path $dist 'index.html') (Get-Home)
Write-Utf8 (Join-Path $dist 'archive.html') (Get-Archive)
foreach ($c in $cats) {
  Write-Utf8 (Join-Path $dist ('category\' + $c.id + '.html')) (Get-CategoryPage $c)
}
foreach ($p in $posts) {
  $frag = Join-Path $root ('content\posts\' + $p.slug + '.html')
  if (-not (Test-Path $frag)) { throw ('缺少文章正文文件: ' + $frag) }
  Write-Utf8 (Join-Path $dist ('posts\' + $p.slug + '.html')) (Get-PostPage $p)
}
Write-Utf8 (Join-Path $dist 'about.html') (Get-About)
Write-Utf8 (Join-Path $dist 'contact.html') (Get-ContactPage)
Write-Utf8 (Join-Path $dist 'disclaimer.html') (Get-Disclaimer)
Write-Utf8 (Join-Path $dist '404.html') (Get-404)
Write-Utf8 (Join-Path $dist '.nojekyll') ''

# 搜索索引
$idx = 'window.SITE_POSTS = [' + "`n"
$items = @()
foreach ($p in $posts) {
  $c = Get-Cat $p.category
  $tagsJs = (@($p.tags) | ForEach-Object { JsStr $_ }) -join ','
  $items += '  { t: ' + (JsStr $p.title) + ', u: ' + (JsStr ('posts/' + $p.slug + '.html')) + ', c: ' + (JsStr $p.category) + ', cn: ' + (JsStr $c.name) + ', e: ' + (JsStr $p.excerpt) + ', d: ' + (JsStr $p.date) + ', g: [' + $tagsJs + '] }'
}
$idx += ($items -join ",`n") + "`n];`n"
Write-Utf8 (Join-Path $dist 'assets\js\posts-index.js') $idx

# robots.txt
$robots = "User-agent: *`nAllow: /`n`nSitemap: " + $site.url.TrimEnd('/') + "/sitemap.xml`n"
Write-Utf8 (Join-Path $dist 'robots.txt') $robots

# sitemap.xml
$base = $site.url.TrimEnd('/')
$urls = @()
$urls += '  <url><loc>' + $base + '/</loc><lastmod>' + $today + '</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>'
$urls += '  <url><loc>' + $base + '/archive.html</loc><lastmod>' + $today + '</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>'
foreach ($c in $cats) { $urls += '  <url><loc>' + $base + '/category/' + $c.id + '.html</loc><lastmod>' + $today + '</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>' }
foreach ($p in $posts) { $urls += '  <url><loc>' + $base + '/posts/' + $p.slug + '.html</loc><lastmod>' + $p.date + '</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>' }
foreach ($pg in @('about.html', 'contact.html', 'disclaimer.html')) { $urls += '  <url><loc>' + $base + '/' + $pg + '</loc><lastmod>' + $today + '</lastmod><changefreq>monthly</changefreq><priority>0.4</priority></url>' }
$sitemap = '<?xml version="1.0" encoding="UTF-8"?>' + "`n" + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + "`n" + ($urls -join "`n") + "`n</urlset>`n"
Write-Utf8 (Join-Path $dist 'sitemap.xml') $sitemap

$files = @(Get-ChildItem -Path $dist -Recurse -File)
Write-Host ('生成完成: ' + $dist)
Write-Host ('页面文件: ' + @($files | Where-Object { $_.Extension -eq '.html' }).Count + ' 个, 总文件: ' + $files.Count + ' 个')
