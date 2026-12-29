'use strict';
/* ==========================================================================
   神机 · SHENJI 博客 —— 静态站生成脚本（Node 版，零依赖）
   用法: node build.js
   读取 content\site.json、content\tools.json、content\posts\*.md，
   生成纯静态站点到 dist\ 目录。
   与原 PowerShell build.ps1 输出保持一致。
   ========================================================================== */
const fs = require('fs');
const path = require('path');

const root = __dirname;
const dist = path.join(root, 'dist');

function read(p) { return fs.readFileSync(p, 'utf8'); }
function write(p, t) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, t, 'utf8');
}
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function jsStr(s) {
  let t = String(s == null ? '' : s);
  t = t.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r/g, '').replace(/\n/g, ' ').replace(/<\//g, '<\\/');
  return '"' + t + '"';
}
function today() {
  const d = new Date(); const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
function pad2(n) { return n < 10 ? '0' + n : '' + n; }

// ---------------- GitHub 热榜：构建期快照 ----------------
// 构建时拉取一次 GitHub 搜索接口并烤进静态页面；拉取失败则回退到编辑精选，保证构建不中断。
const GH_FALLBACK = [
  { full_name: 'ollama/ollama', html_url: 'https://github.com/ollama/ollama', description: '在本地一键运行各类大语言模型的工具。', language: 'Go', stargazers_count: 0 },
  { full_name: 'langgenius/dify', html_url: 'https://github.com/langgenius/dify', description: '开源的大模型应用与智能体开发平台。', language: 'TypeScript', stargazers_count: 0 },
  { full_name: 'n8n-io/n8n', html_url: 'https://github.com/n8n-io/n8n', description: '可视化工作流自动化工具，支持大量应用集成。', language: 'TypeScript', stargazers_count: 0 },
  { full_name: 'open-webui/open-webui', html_url: 'https://github.com/open-webui/open-webui', description: '界面友好的自托管 AI 对话与知识库前端。', language: 'Svelte', stargazers_count: 0 },
  { full_name: 'microsoft/markitdown', html_url: 'https://github.com/microsoft/markitdown', description: '把各类文档转换为 Markdown 的 Python 工具。', language: 'Python', stargazers_count: 0 },
  { full_name: 'supabase/supabase', html_url: 'https://github.com/supabase/supabase', description: '基于 Postgres 的开源后端与数据库平台。', language: 'TypeScript', stargazers_count: 0 }
];
const GH_BLOCK = /(^|[^a-z])(nsfw|porn|porno|sex|sexual|xxx|hentai|onlyfans|escort|casino|gambling|betting|keygen)([^a-z]|$)/i;
function filterGhRepos(raw) {
  return (Array.isArray(raw) ? raw : [])
    .filter(r => {
      const text = String(r.full_name || '') + ' ' + String(r.description || '');
      if (!String(r.description || '').trim()) return false;
      return !GH_BLOCK.test(text.toLowerCase());
    })
    .slice(0, 12)
    .map(r => ({
      full_name: r.full_name, html_url: r.html_url, description: r.description,
      language: r.language, stargazers_count: r.stargazers_count
    }));
}
async function fetchGhSnapshot() {
  try {
    const d = new Date(Date.now() - 7 * 86400000);
    const since = d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
    const headers = { 'Accept': 'application/vnd.github+json', 'User-Agent': 'shenji-blog' };
    if (process.env.GITHUB_TOKEN) headers.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    const resp = await fetch('https://api.github.com/search/repositories?q=created:>' + since + '&sort=stars&order=desc&per_page=12', { headers, signal: ctrl.signal });
    clearTimeout(timer);
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const data = await resp.json();
    const items = filterGhRepos(data && Array.isArray(data.items) ? data.items : []);
    if (!items.length) throw new Error('empty');
    return { fallback: false, fetchedAt: today(), items };
  } catch (e) {
    return { fallback: true, fetchedAt: today(), items: GH_FALLBACK };
  }
}

// ---------------- 读取数据 ----------------
const site = JSON.parse(read(path.join(root, 'content', 'site.json')));
let tools = [];
const toolsPath = path.join(root, 'content', 'tools.json');
if (fs.existsSync(toolsPath)) {
  const tj = JSON.parse(read(toolsPath));
  tools = Array.isArray(tj.tools) ? tj.tools : [];
}
const cats = site.categories || [];
const contacts = site.contacts || [];
const promos = (site.promos || []).filter(p => p.on !== false);
const sites = site.sites || [];
const TODAY = today();

// 品牌图标路径（assets/img/brand/*.svg，Simple Icons，CC0）
const brandOrder = ['qq', 'email', 'threads', 'xhs', 'whatsapp', 'github'];
const brandPaths = {};
const brandDir = path.join(root, 'assets', 'img', 'brand');
if (fs.existsSync(brandDir)) {
  for (const f of fs.readdirSync(brandDir).filter(x => x.endsWith('.svg'))) {
    const t = read(path.join(brandDir, f));
    const m = t.match(/<path[^>]*\sd="([^"]+)"/);
    if (m) brandPaths[path.basename(f, '.svg')] = m[1];
  }
}

// ---------------- 文章：解析 frontmatter ----------------
function parseFM(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { data: {}, body: text };
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const mm = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (!mm) continue;
    let v = mm[2].trim();
    if (v.startsWith('[') && v.endsWith(']')) {
      try { data[mm[1]] = JSON.parse(v); } catch (e) { data[mm[1]] = v; }
    } else {
      data[mm[1]] = v.replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1');
    }
  }
  return { data, body: m[2].replace(/\s+$/, '') };
}

const postsDir = path.join(root, 'content', 'posts');
const posts = [];
for (const f of fs.readdirSync(postsDir).filter(x => x.endsWith('.md'))) {
  const slug = path.basename(f, '.md');
  const { data, body } = parseFM(read(path.join(postsDir, f)));
  posts.push(Object.assign({ slug }, data, { body }));
}
posts.sort((a, b) => String(b.date).localeCompare(String(a.date)));

function getCat(id) {
  for (const c of cats) if (c.id === id) return c;
  return cats[0];
}

// ---------------- 图标 ----------------
const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  menu: '<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/>',
  up: '<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  cpu: '<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
  external: '<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'
};
function icon(id) {
  return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[id] + '</svg>';
}

// ---------------- 品牌图标 / 联系链接 ----------------
function getBrandSprite() {
  let s = '<svg class="brand-sprite" aria-hidden="true" focusable="false" width="0" height="0"><defs>';
  for (const k of brandOrder) {
    if (brandPaths[k]) s += '<symbol id="bi-' + k + '" viewBox="0 0 24 24"><path d="' + brandPaths[k] + '"/></symbol>';
  }
  return s + '</defs></svg>';
}
function brandIcon(id) {
  const key = brandPaths[id] ? id : 'email';
  return '<svg class="ico bi" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><use href="#bi-' + key + '"></use></svg>';
}
function getLinkAttrs(c) { return String(c.href).startsWith('http') ? ' target="_blank" rel="noopener"' : ''; }
function getLinkHint(c) {
  if (c.hint) return String(c.hint);
  if (String(c.href).startsWith('http')) return '点击打开';
  if (String(c.href).startsWith('mailto:')) return '点击写邮件';
  return '点击打开';
}

// ---------------- 联系项 ----------------
function getContactCard(c) {
  const id = esc(c.id), label = esc(c.label), value = esc(c.value), hint = esc(getLinkHint(c));
  const attrs = getLinkAttrs(c);
  const tail = c.copy
    ? '<button type="button" class="cc-copy" data-copy="' + esc(c.copy) + '" title="复制 ' + label + '" aria-label="复制 ' + label + '：' + value + '">' + icon('copy') + '</button>'
    : '<span class="cc-go" aria-hidden="true">' + icon('external') + '</span>';
  return '<div class="contact-card b-' + id + '"><a class="cc-main" href="' + esc(c.href) + '"' + attrs + ' title="' + label + '：' + value + '（' + hint + '）"><span class="cc-ico">' + brandIcon(c.id) + '</span><span class="cc-text"><small>' + label + ' · ' + hint + '</small><b>' + value + '</b></span></a>' + tail + '</div>';
}
function getMiniContact(c) {
  const id = esc(c.id), label = esc(c.label), value = esc(c.value), hint = esc(getLinkHint(c));
  const attrs = getLinkAttrs(c);
  return '<a class="mini-contact b-' + id + '" href="' + esc(c.href) + '"' + attrs + ' title="' + label + '：' + value + '（' + hint + '）">' + brandIcon(c.id) + '<span>' + label + '</span></a>';
}

// ---------------- 推广位 ----------------
function getPromo(catId) {
  if (!promos.length) return null;
  if (!catId) return promos[0];
  for (const p of promos) if ((p.cats || []).includes(catId)) return p;
  return null;
}
function getPromoBand(p, rp) {
  if (!p) return '';
  const promoHost = new URL(String(p.href)).host;
  const tpl = [
'<aside class="promo-band reveal" aria-label="推广内容">',
'  <span class="promo-glyph" aria-hidden="true">{{CPU}}</span>',
'  <div class="promo-main">',
'    <div class="promo-meta">',
'      <span class="promo-badge">{{BADGE}}</span>',
'      <span class="promo-label">{{LABEL}}</span>',
'    </div>',
'    <h2 class="promo-name">{{NAME}}<span class="promo-sub">{{SUBTITLE}}</span></h2>',
'    <p class="promo-desc">{{DESC}}</p>',
'    <p class="promo-disclosure">{{DISCLOSURE}} · <a href="{{RP}}disclaimer.html#promo">查看推广披露</a></p>',
'  </div>',
'  <div class="promo-side">',
'    <div class="promo-offer">',
'      <span class="promo-offer-label">{{CODELABEL}}</span>',
'      <div class="promo-code-row">',
'        <code class="promo-code">{{CODE}}</code>',
'        <button type="button" class="promo-copy" data-copy="{{CODE}}" data-copy-msg="已复制优惠码：{{CODE}}" title="复制优惠码" aria-label="复制优惠码 {{CODE}}">{{COPY}}<span>复制</span></button>',
'      </div>',
'      <p class="promo-offer-text">{{OFFER}}，<b>{{SAVE}}</b></p>',
'    </div>',
'    <a class="btn btn-gold promo-cta" href="{{HREF}}" target="_blank" rel="sponsored noopener">{{CTA}} <span class="arr">→</span></a>',
'    <span class="promo-cta-note">新窗口打开 {{HOST}}</span>',
'  </div>',
'</aside>'
  ].join('\n');
  return tpl
    .replace(/{{CPU}}/g, icon('cpu')).replace(/{{BADGE}}/g, esc(p.badge)).replace(/{{LABEL}}/g, esc(p.label))
    .replace(/{{NAME}}/g, esc(p.name)).replace(/{{SUBTITLE}}/g, esc(p.subtitle)).replace(/{{DESC}}/g, esc(p.desc))
    .replace(/{{DISCLOSURE}}/g, esc(p.disclosure)).replace(/{{RP}}/g, rp).replace(/{{CODELABEL}}/g, esc(p.codeLabel))
    .replace(/{{CODE}}/g, esc(p.code)).replace(/{{COPY}}/g, icon('copy')).replace(/{{OFFER}}/g, esc(p.offer))
    .replace(/{{SAVE}}/g, esc(p.save)).replace(/{{HREF}}/g, esc(p.href)).replace(/{{CTA}}/g, esc(p.cta)).replace(/{{HOST}}/g, esc(promoHost));
}
function getPromoCard(p, rp) {
  if (!p) return '';
  const tpl = [
'<aside class="aside-box promo-card" aria-label="推广内容">',
'  <div class="promo-meta">',
'    <span class="promo-badge">{{BADGE}}</span>',
'    <span class="promo-label">{{LABEL}}</span>',
'  </div>',
'  <div class="promo-card-name">{{NAME}}</div>',
'  <p class="promo-card-sub">{{SUBTITLE}}</p>',
'  <p class="promo-card-desc">{{DESC}}</p>',
'  <button type="button" class="promo-code-btn" data-copy="{{CODE}}" data-copy-msg="已复制优惠码：{{CODE}}" title="复制优惠码" aria-label="复制优惠码 {{CODE}}">',
'    <span class="promo-code-btn-main"><small>{{CODELABEL}}</small><code>{{CODE}}</code></span>',
'    <span class="promo-code-btn-act">{{COPY}}<span>复制</span></span>',
'  </button>',
'  <p class="promo-card-offer">{{OFFER}}，<b>{{SAVE}}</b></p>',
'  <a class="btn btn-gold btn-block promo-cta" href="{{HREF}}" target="_blank" rel="sponsored noopener">{{CTA}} <span class="arr">→</span></a>',
'  <p class="promo-card-foot">{{DISCLOSURE}} · <a href="{{RP}}disclaimer.html#promo">披露</a></p>',
'</aside>'
  ].join('\n');
  return tpl
    .replace(/{{BADGE}}/g, esc(p.badge)).replace(/{{LABEL}}/g, esc(p.label)).replace(/{{NAME}}/g, esc(p.name))
    .replace(/{{SUBTITLE}}/g, esc(p.subtitle)).replace(/{{DESC}}/g, esc(p.desc)).replace(/{{CODE}}/g, esc(p.code))
    .replace(/{{CODELABEL}}/g, esc(p.codeLabel)).replace(/{{COPY}}/g, icon('copy')).replace(/{{OFFER}}/g, esc(p.offer))
    .replace(/{{SAVE}}/g, esc(p.save)).replace(/{{HREF}}/g, esc(p.href)).replace(/{{CTA}}/g, esc(p.cta))
    .replace(/{{DISCLOSURE}}/g, esc(p.disclosure)).replace(/{{RP}}/g, rp);
}

// ---------------- 头部 / 页脚 ----------------
function getHeader(active, rp) {
  const items = [
    { id: 'home', label: '首页', href: 'index.html' },
    { id: 'resources', label: '资源分享', href: 'category/resources.html' },
    { id: 'tools', label: '工具', href: 'category/tools.html' },
    { id: 'tutorials', label: '教程', href: 'category/tutorials.html' },
    { id: 'metaphysics', label: '玄学', href: 'category/metaphysics.html' },
    { id: 'github', label: 'GitHub热榜', href: 'category/github.html' },
    { id: 'about', label: '关于', href: 'about.html' }
  ];
  let nav = '';
  for (const it of items) {
    const cls = active === it.id ? ' class="active" aria-current="page"' : '';
    nav += '<a href="' + rp + it.href + '"' + cls + '>' + it.label + '</a>';
  }
  const ctaCls = active === 'contact' ? 'nav-cta active' : 'nav-cta';
  nav += '<a class="' + ctaCls + '" href="' + rp + 'contact.html">联系我</a>';
  const tpl = [
'<a class="skip-link" href="#main">跳到正文</a>',
'<header class="site-header" id="siteHeader">',
'  <div class="container header-inner">',
'    <a class="brand" href="{{ROOT}}index.html" aria-label="神机 SHENJI 博客 首页">',
'      <img class="brand-logo" src="{{ROOT}}assets/img/logo.png" alt="" width="40" height="40">',
'      <span class="brand-text"><b>神机<span class="brand-dot">▪</span>SHENJI</b><small>博客 · BLOG</small></span>',
'    </a>',
'    <nav class="nav" id="primaryNav" aria-label="主导航">{{NAV}}</nav>',
'    <div class="header-tools">',
'      <button type="button" class="icon-btn" id="searchOpen" aria-label="搜索文章" title="搜索文章 (/)">{{SEARCH}}</button>',
'      <button type="button" class="icon-btn nav-toggle" id="navToggle" aria-label="展开导航" aria-expanded="false" aria-controls="primaryNav">{{MENU}}</button>',
'    </div>',
'  </div>',
'</header>'
  ].join('\n');
  return tpl.replace(/{{ROOT}}/g, rp).replace(/{{NAV}}/g, nav).replace(/{{SEARCH}}/g, icon('search')).replace(/{{MENU}}/g, icon('menu'));
}
function getFooter(rp) {
  let catLinks = '';
  for (const c of cats) catLinks += '<li><a href="' + rp + 'category/' + c.id + '.html">' + esc(c.name) + '</a></li>';
  let contactHtml = '';
  for (const c of contacts) {
    const id = esc(c.id), label = esc(c.label), value = esc(c.value), hint = esc(getLinkHint(c));
    const attrs = getLinkAttrs(c);
    contactHtml += '<a class="foot-contact b-' + id + '" href="' + esc(c.href) + '"' + attrs + ' title="' + label + '：' + value + '（' + hint + '）">' + brandIcon(c.id) + '<span>' + label + '</span><b>' + value + '</b></a>';
  }
  const curYear = new Date().getFullYear();
  const yearText = curYear > Number(site.startYear) ? site.startYear + '–' + curYear : String(site.startYear);
  let footSites = '';
  if (sites.length) {
    let siteLinks = '';
    for (const s of sites) siteLinks += '<a class="foot-site" href="' + esc(s.href) + '" target="_blank" rel="noopener">' + esc(s.name) + '<span class="arr" aria-hidden="true">→</span></a>';
    footSites = '<div class="container footer-sites"><span class="footer-sites-label">更多站点</span><div class="footer-sites-links">' + siteLinks + '</div></div>';
  }
  const tpl = [
'<footer class="site-footer">',
'  <div class="container footer-grid">',
'    <div class="footer-col footer-brand">',
'      <a class="brand" href="{{ROOT}}index.html" aria-label="神机 SHENJI 博客 首页">',
'        <img class="brand-logo" src="{{ROOT}}assets/img/logo.png" alt="" width="40" height="40">',
'        <span class="brand-text"><b>神机<span class="brand-dot">▪</span>SHENJI</b><small>博客 · BLOG</small></span>',
'      </a>',
'      <p class="footer-slogan">{{TAGLINE}}</p>',
'      <p class="footer-desc">{{DESC}}</p>',
'    </div>',
'    <div class="footer-col">',
'      <h4>快速导航</h4>',
'      <ul class="footer-links">',
'        <li><a href="{{ROOT}}index.html">首页</a></li>',
'        <li><a href="{{ROOT}}archive.html">全部文章</a></li>',
'        <li><a href="{{ROOT}}about.html">关于本站</a></li>',
'        <li><a href="{{ROOT}}contact.html">联系方式</a></li>',
'        <li><a href="{{ROOT}}disclaimer.html">免责声明</a></li>',
'      </ul>',
'    </div>',
'    <div class="footer-col">',
'      <h4>内容板块</h4>',
'      <ul class="footer-links">{{CATLINKS}}</ul>',
'    </div>',
'    <div class="footer-col footer-contact">',
'      <h4>联系我</h4>',
'      <div class="foot-contacts">{{CONTACTS}}</div>',
'    </div>',
'  </div>',
'  {{FOOTSITES}}',
'  <div class="container footer-bottom">',
'    <span>© {{YEAR}} {{NAME}} · 保留所有权利</span>',
'    <span>原创整理，转载请注明出处 · <a href="{{ROOT}}disclaimer.html">免责声明与隐私说明</a></span>',
'  </div>',
'</footer>'
  ].join('\n');
  return tpl
    .replace(/{{ROOT}}/g, rp).replace(/{{TAGLINE}}/g, esc(site.tagline)).replace(/{{DESC}}/g, esc(site.description))
    .replace(/{{CATLINKS}}/g, catLinks).replace(/{{CONTACTS}}/g, contactHtml).replace(/{{FOOTSITES}}/g, footSites)
    .replace(/{{YEAR}}/g, yearText).replace(/{{NAME}}/g, esc(site.name));
}
function getSearchOverlay() {
  return [
'<div class="search-overlay" id="searchOverlay" hidden>',
'  <div class="search-dialog" role="dialog" aria-modal="true" aria-label="站内搜索">',
'    <div class="search-bar">',
'      <span class="search-ico">{{SEARCH}}</span>',
'      <input type="search" id="searchInput" placeholder="搜索文章、标签、分类…" autocomplete="off" aria-label="搜索关键词">',
'      <button type="button" class="search-close" id="searchClose">ESC</button>',
'    </div>',
'    <div class="search-results" id="searchResults"></div>',
'    <div class="search-foot">按 <kbd>/</kbd> 打开搜索 · <kbd>Esc</kbd> 关闭 · 共 <span id="searchTotal">0</span> 篇文章可检索</div>',
'  </div>',
'</div>'
  ].join('\n').replace(/{{SEARCH}}/g, icon('search'));
}
function getHead(title, desc, rp, canonicalPath, ogType, extraHead) {
  const base = site.url.replace(/\/$/, '');
  const canonical = canonicalPath === '' ? base + '/' : base + '/' + canonicalPath;
  const fullTitle = title ? esc(title) + ' · 神机 SHENJI 博客' : '神机 · SHENJI 博客 — 以神之眼，观万物之机';
  const tpl = [
'<!DOCTYPE html>',
'<html lang="zh-CN">',
'<head>',
'<meta charset="UTF-8">',
'<meta name="viewport" content="width=device-width, initial-scale=1.0">',
'<title>{{FULLTITLE}}</title>',
'<meta name="description" content="{{DESC}}">',
'<meta name="author" content="{{AUTHOR}}">',
'<meta name="theme-color" content="#080a0f">',
'<meta property="og:type" content="{{OGTYPE}}">',
'<meta property="og:site_name" content="神机 · SHENJI 博客">',
'<meta property="og:title" content="{{FULLTITLE}}">',
'<meta property="og:description" content="{{DESC}}">',
'<meta property="og:url" content="{{CANONICAL}}">',
'<meta property="og:image" content="{{OGIMAGE}}">',
'<meta property="og:image:width" content="1200">',
'<meta property="og:image:height" content="676">',
'<meta property="og:image:alt" content="神机 SHENJI 品牌主视觉：银发墨镜吉祥物与金色盘龙、青绿山水">',
'<meta name="twitter:card" content="summary_large_image">',
'<meta name="twitter:title" content="{{FULLTITLE}}">',
'<meta name="twitter:description" content="{{DESC}}">',
'<link rel="canonical" href="{{CANONICAL}}">',
'<link rel="icon" href="{{ROOT}}assets/img/favicon-32.png" sizes="32x32">',
'<link rel="icon" href="{{ROOT}}assets/img/favicon.ico" sizes="any">',
'<link rel="apple-touch-icon" href="{{ROOT}}assets/img/icon-192.png">',
'<link rel="stylesheet" href="{{ROOT}}assets/css/style.css">',
'<script>document.documentElement.classList.add(\'js\');</script>',
'{{EXTRA}}',
'</head>'
  ].join('\n');
  return tpl
    .replace(/{{FULLTITLE}}/g, fullTitle).replace(/{{DESC}}/g, esc(desc)).replace(/{{AUTHOR}}/g, esc(site.author))
    .replace(/{{OGTYPE}}/g, ogType).replace(/{{CANONICAL}}/g, esc(canonical))
    .replace(/{{OGIMAGE}}/g, esc(base + '/assets/img/og-cover.jpg')).replace(/{{ROOT}}/g, rp).replace(/{{EXTRA}}/g, extraHead || '');
}
function buildPage(title, desc, rp, canonicalPath, ogType, active, bodyClass, main, extraHead) {
  const head = getHead(title, desc, rp, canonicalPath, ogType, extraHead || '');
  const header = getHeader(active, rp);
  const footer = getFooter(rp);
  const search = getSearchOverlay();
  const backTop = '<button type="button" class="back-top" id="backTop" aria-label="回到顶部" title="回到顶部">' + icon('up') + '</button>';
  const footScripts = '<script src="' + rp + 'assets/js/posts-index.js"></script>\n' + '<script src="' + rp + 'assets/js/gh-trending.js"></script>\n' + '<script src="' + rp + 'assets/js/main.js"></script>';
  return head + '<body class="' + bodyClass + '" data-root="' + rp + '">\n' + getBrandSprite() + '\n' + header + '\n' + '<main id="main">' + '\n' + main + '\n' + '</main>' + '\n' + footer + '\n' + search + '\n' + backTop + '\n' + '<div class="toast" id="toast" role="status" aria-live="polite"></div>\n' + footScripts + '\n</body>\n</html>\n';
}

// ---------------- 文章卡片 / 分类卡片 ----------------
function getPostCard(post, rp, reveal) {
  const c = getCat(post.category);
  const url = rp + 'posts/' + post.slug + '.html';
  const cls = reveal === false ? 'post-card' : 'post-card reveal';
  let tags = '';
  for (const t of (post.tags || [])) tags += '<span>#' + esc(t) + '</span>';
  const tpl = [
'<article class="{{CLS}}" data-cat="{{CATID}}">',
'  <a class="card-cover cat-{{CATID}}" href="{{URL}}" tabindex="-1" aria-hidden="true">',
'    <img class="cover-img" src="{{COVER}}" alt="" loading="lazy">',
'    <span class="cover-glyph">{{GLYPH}}</span>',
'    <span class="cover-en">{{CATEN}}</span>',
'    <span class="cover-ico">{{ICON}}</span>',
'  </a>',
'  <div class="card-body">',
'    <div class="card-meta"><span class="chip chip-{{CATID}}">{{CATNAME}}</span><time datetime="{{DATE}}">{{DATE}}</time></div>',
'    <h3 class="card-title"><a href="{{URL}}">{{TITLE}}</a></h3>',
'    <p class="card-excerpt">{{EXCERPT}}</p>',
'    <div class="card-foot">',
'      <span class="readtime">{{CLOCK}} {{READ}}</span>',
'      <a class="card-more" href="{{URL}}">阅读全文 <span class="arr">→</span></a>',
'    </div>',
'    <div class="card-tags">{{TAGS}}</div>',
'  </div>',
'</article>'
  ].join('\n');
  const cover = rp + 'assets/img/covers/' + post.category + '.jpg';
  return tpl
    .replace(/{{CLS}}/g, cls).replace(/{{CATID}}/g, post.category).replace(/{{URL}}/g, url)
    .replace(/{{COVER}}/g, esc(cover))
    .replace(/{{GLYPH}}/g, esc(c.glyph)).replace(/{{CATEN}}/g, esc(c.en)).replace(/{{ICON}}/g, esc(c.icon))
    .replace(/{{CATNAME}}/g, esc(c.name)).replace(/{{DATE}}/g, post.date).replace(/{{TITLE}}/g, esc(post.title))
    .replace(/{{EXCERPT}}/g, esc(post.excerpt)).replace(/{{CLOCK}}/g, icon('clock')).replace(/{{READ}}/g, esc(post.read)).replace(/{{TAGS}}/g, tags);
}
function getPageHero(eyebrow, title, desc, glyph, crumb, rp, extra) {
  const crumbHtml = '<a href="' + rp + 'index.html">首页</a><span>/</span><span>' + esc(crumb) + '</span>';
  const tpl = [
'<section class="page-hero">',
'  <div class="container">',
'    <nav class="crumbs" aria-label="面包屑">{{CRUMB}}</nav>',
'    <div class="page-hero-inner">',
'      <span class="page-glyph" aria-hidden="true">{{GLYPH}}</span>',
'      <div class="page-hero-copy">',
'        <span class="sec-eyebrow">{{EYEBROW}}</span>',
'        <h1>{{TITLE}}</h1>',
'        <p>{{DESC}}</p>',
'        {{EXTRA}}',
'      </div>',
'    </div>',
'  </div>',
'</section>'
  ].join('\n');
  return tpl
    .replace(/{{CRUMB}}/g, crumbHtml).replace(/{{GLYPH}}/g, esc(glyph)).replace(/{{EYEBROW}}/g, esc(eyebrow))
    .replace(/{{TITLE}}/g, esc(title)).replace(/{{DESC}}/g, esc(desc)).replace(/{{EXTRA}}/g, extra || '');
}

// ---------------- 工具清单卡片（复用 site-card 样式） ----------------
function toolCardHtml(s) {
  return [
'<a class="site-card" href="{{HREF}}" target="_blank" rel="noopener">',
'  <span class="site-glyph" aria-hidden="true">{{GLYPH}}</span>',
'  <span class="site-body">',
'    <span class="site-meta"><span class="site-tag">{{TAG}}</span><span class="site-en">{{EN}}</span></span>',
'    <strong class="site-name">{{NAME}}</strong>',
'    <span class="site-desc">{{DESC}}</span>',
'    <span class="site-more">打开工具 <span class="arr">→</span></span>',
'  </span>',
'</a>'
  ].join('\n')
    .replace(/{{HREF}}/g, esc(s.href)).replace(/{{GLYPH}}/g, esc(s.glyph || '器'))
    .replace(/{{TAG}}/g, esc(s.tag || '工具')).replace(/{{EN}}/g, esc(s.en || ''))
    .replace(/{{NAME}}/g, esc(s.name)).replace(/{{DESC}}/g, esc(s.desc));
}
function getToolsSection(rp) {
  if (!tools.length) return '';
  const cards = tools.map(toolCardHtml).join('');
  return [
'<section class="section" id="tools">',
'  <div class="container">',
'    <div class="section-head">',
'      <div><span class="sec-eyebrow">TOOLBOX</span><h2>精选工具</h2></div>',
'      <p class="section-sub">我日常在用、值得一试的效率与在线工具</p>',
'    </div>',
'    <div class="site-grid">{{CARDS}}</div>',
'  </div>',
'</section>'
  ].join('\n').replace(/{{CARDS}}/g, cards);
}

// ---------------- 首页 ----------------
function getHome() {
  const latest = posts.slice(0, 6);
  let latestCards = '';
  for (const p of latest) latestCards += getPostCard(p, '');

  let catCards = '';
  for (const c of cats) {
    const n = posts.filter(p => p.category === c.id).length;
    const tpl = [
'<a class="cat-card cat-{{ID}} reveal" href="category/{{ID}}.html" aria-label="{{NAME}} 分类，共 {{COUNT}} 篇文章">',
'  <span class="cat-watermark" aria-hidden="true">{{GLYPH}}</span>',
'  <div class="cat-head"><span class="cat-ico">{{ICON}}</span><span class="cat-en">{{EN}}</span></div>',
'  <h3>{{NAME}}</h3>',
'  <p>{{DESC}}</p>',
'  <span class="cat-more">{{COUNT}} 篇文章 <span class="arr">→</span></span>',
'</a>'
    ].join('\n');
    catCards += tpl
      .replace(/{{ID}}/g, c.id).replace(/{{GLYPH}}/g, esc(c.glyph)).replace(/{{ICON}}/g, esc(c.icon))
      .replace(/{{EN}}/g, esc(c.en)).replace(/{{NAME}}/g, esc(c.name)).replace(/{{DESC}}/g, esc(c.desc)).replace(/{{COUNT}}/g, String(n));
  }

  let heroContacts = '';
  for (const c of contacts) {
    const id = esc(c.id), label = esc(c.label), value = esc(c.value), hint = esc(getLinkHint(c));
    const attrs = getLinkAttrs(c);
    heroContacts += '<a class="hero-contact b-' + id + '" href="' + esc(c.href) + '"' + attrs + ' title="' + label + '：' + value + '（' + hint + '）" aria-label="' + label + ' ' + value + '，' + hint + '">' + brandIcon(c.id) + '</a>';
  }
  let contactCards = '';
  for (const c of contacts) contactCards += getContactCard(c);

  const postCount = posts.length, catCount = cats.length, contactCount = contacts.length;

  let featuredHtml = '';
  for (const featuredSite of sites.filter(s => s.featured)) {
    const points = Array.isArray(featuredSite.points)
      ? featuredSite.points.map(x => '<li>' + esc(x) + '</li>').join('')
      : '';
    const tpl = [
'<a class="featured-site reveal" href="{{HREF}}" target="_blank" rel="noopener" data-site="{{SITEID}}" aria-label="主推站点：{{NAME}}">',
'  <div class="featured-site-media">',
'    <img src="{{COVER}}" alt="{{NAME}} 主视觉" loading="lazy">',
'    <span class="featured-badge">★ 主推站点 · FEATURED</span>',
'  </div>',
'  <div class="featured-site-body">',
'    <span class="featured-eyebrow">{{EN}}</span>',
'    <strong class="featured-name">{{NAME}}</strong>',
'    <span class="featured-domain">{{DOMAIN}}</span>',
'    <p class="featured-desc">{{LONGDESC}}</p>',
'    <ul class="featured-points">{{POINTS}}</ul>',
'    <span class="featured-cta">{{CTA}} <span class="arr">→</span></span>',
'    <span class="featured-note">站外链接 · 新窗口打开</span>',
'  </div>',
'</a>'
    ].join('\n');
    featuredHtml += tpl
      .replace(/{{HREF}}/g, esc(featuredSite.href)).replace(/{{SITEID}}/g, esc(featuredSite.id)).replace(/{{NAME}}/g, esc(featuredSite.name))
      .replace(/{{COVER}}/g, esc(featuredSite.cover || 'assets/img/og-cover.jpg'))
      .replace(/{{EN}}/g, esc(featuredSite.en || '')).replace(/{{DOMAIN}}/g, esc(featuredSite.domain || ''))
      .replace(/{{LONGDESC}}/g, esc(featuredSite.longDesc || featuredSite.desc))
      .replace(/{{POINTS}}/g, points).replace(/{{CTA}}/g, esc(featuredSite.cta || '访问站点'));
  }

  const smallSites = sites.filter(x => !x.featured);
  let siteCards = '';
  for (const s of smallSites) {
    const tpl = [
'<a class="site-card reveal" href="{{HREF}}" target="_blank" rel="noopener">',
'  <span class="site-glyph" aria-hidden="true">{{GLYPH}}</span>',
'  <span class="site-body">',
'    <span class="site-meta"><span class="site-tag">{{TAG}}</span><span class="site-en">{{EN}}</span></span>',
'    <strong class="site-name">{{NAME}}</strong>',
'    <span class="site-desc">{{DESC}}</span>',
'    <span class="site-more">访问站点 <span class="arr">→</span></span>',
'  </span>',
'</a>'
    ].join('\n');
    siteCards += tpl
      .replace(/{{HREF}}/g, esc(s.href)).replace(/{{GLYPH}}/g, esc(s.glyph)).replace(/{{TAG}}/g, esc(s.tag))
      .replace(/{{EN}}/g, esc(s.en)).replace(/{{NAME}}/g, esc(s.name)).replace(/{{DESC}}/g, esc(s.desc));
  }
  let sitesHtml = '';
  if (featuredHtml || siteCards) {
    const gridHtml = siteCards
      ? '<div class="site-grid cols-' + Math.min(3, smallSites.length) + '">' + siteCards + '</div>'
      : '';
    sitesHtml = [
'<section class="section" id="sites">',
'  <div class="container">',
'    <div class="section-head">',
'      <div><span class="sec-eyebrow">MORE SITES</span><h2>更多站点</h2></div>',
'      <p class="section-sub">除了本站，这些地方也有我整理的内容</p>',
'    </div>',
'    {{FEATURED}}',
'    {{GRID}}',
'  </div>',
'</section>',
''
    ].join('\n').replace(/{{FEATURED}}/g, featuredHtml).replace(/{{GRID}}/g, gridHtml);
  }

  let main = [
'<a class="progress-bar" id="readingProgress" aria-hidden="true"></a>',
'<section class="hero">',
'  <div class="hero-bg" aria-hidden="true"></div>',
'  <div class="hero-stage">',
'    <div class="hero-media">',
'      <img class="hero-visual" src="assets/img/hero-banner.jpg" alt="神机 SHENJI 品牌主视觉：银发墨镜、身着黑金纹袍的吉祥物「神机」立于青绿山石之上，金色盘龙在云海山峦间盘旋" width="2000" height="1126" fetchpriority="high">',
'      <span class="hero-motto">以神之眼 · 观万物之机</span>',
'      <div class="hero-tags">',
'        <span class="float-chip"><span class="dot"></span>持续更新中</span>',
'        <span class="float-chip"><span class="chip-ico">☯</span>原创 · 实用 · 有趣</span>',
'      </div>',
'    </div>',
'    <div class="container hero-inner">',
'      <div class="hero-copy">',
'        <div class="eyebrow"><span class="eyebrow-line"></span>SHENJI · BLOG · EST. {{SINCE}}</div>',
'        <h1 class="hero-title">神机<span class="hero-sep">▪</span><span class="hero-gold">SHENJI</span><span class="hero-cn">博客</span></h1>',
'        <p class="hero-tagline">{{TAGLINE}}</p>',
'        <p class="hero-desc">资源分享 · 效率工具 · 上手教程 · 玄学笔记 · GitHub 热榜。这里记录我亲手验证过的免费资源与实用方法，也收藏一点东方智慧的趣味。</p>',
'        <div class="hero-actions">',
'          <a class="btn btn-gold" href="#latest">浏览最新文章 <span class="arr">→</span></a>',
'          <a class="btn btn-ghost" href="contact.html">{{MAILICO}} 联系博主</a>',
'        </div>',
'        <div class="hero-contacts" aria-label="联系方式快捷入口">',
'          <span class="hero-contacts-label">找到我</span>',
'          {{HEROCONTACTS}}',
'        </div>',
'      </div>',
'    </div>',
'  </div>',
'  <div class="hero-fade" aria-hidden="true"></div>',
'</section>',
'',
'<section class="highlights">',
'  <div class="container highlights-grid">',
'    <div class="highlight"><b>{{POSTCOUNT}}</b><span>篇原创文章</span></div>',
'    <div class="highlight"><b>{{CATCOUNT}}</b><span>个内容板块</span></div>',
'    <div class="highlight"><b>0</b><span>弹窗广告</span></div>',
'    <div class="highlight"><b>{{CONTACTCOUNT}}</b><span>个联系渠道</span></div>',
'  </div>',
'</section>',
'',
'<section class="section" id="categories">',
'  <div class="container">',
'    <div class="section-head">',
'      <div><span class="sec-eyebrow">EXPLORE BY TOPIC</span><h2>内容板块</h2></div>',
'      <p class="section-sub">五个方向，慢慢更新</p>',
'    </div>',
'    <div class="cat-grid">{{CATCARDS}}</div>',
'  </div>',
'</section>',
'',
'{{PROMO}}',
'',
'<section class="section" id="latest">',
'  <div class="container">',
'    <div class="section-head">',
'      <div><span class="sec-eyebrow">LATEST POSTS</span><h2>最新文章</h2></div>',
'      <a class="more-link" href="archive.html">查看全部 {{POSTCOUNT}} 篇 <span class="arr">→</span></a>',
'    </div>',
'    <div class="post-grid">{{LATESTCARDS}}</div>',
'  </div>',
'</section>',
'',
'<section class="section section-alt" id="discover">',
'  <div class="container duo-grid">',
'    <div class="panel oracle-panel reveal">',
'      <div class="panel-head">',
'        <div><span class="sec-eyebrow">DAILY ORACLE</span><h2>今日一签</h2></div>',
'        <span class="panel-tag">按日期轮换</span>',
'      </div>',
'      <div class="oracle-body" id="oracleCard"><div class="oracle-loading">正在起卦…</div></div>',
'      <p class="panel-note">取自《易经》卦爻辞的每日提醒，仅供文化娱乐，不构成任何决策建议。</p>',
'    </div>',
'    <div class="panel gh-panel reveal">',
'      <div class="panel-head">',
'        <div><span class="sec-eyebrow">GITHUB TRENDING</span><h2>本周新星</h2></div>',
'        <button type="button" class="panel-refresh" data-gh-refresh aria-label="刷新 GitHub 热榜" title="刷新">↻ 刷新</button>',
'      </div>',
'      <ol class="gh-list" data-gh-board data-limit="5"><li class="gh-loading">正在获取 GitHub 本周新星…</li></ol>',
'      <div class="panel-foot">',
'        <span data-gh-note>构建时抓取 GitHub 近 7 天新建仓库按 Star 排序的快照</span>',
'        <a class="more-link" href="category/github.html">更多榜单解读 <span class="arr">→</span></a>',
'      </div>',
'    </div>',
'  </div>',
'</section>',
'',
'{{SITES}}',
'',
'<section class="section" id="contact">',
'  <div class="container">',
'    <div class="contact-band reveal">',
'      <div class="contact-band-copy">',
'        <span class="sec-eyebrow">GET IN TOUCH</span>',
'        <h2>有想法？来聊聊。</h2>',
'        <p>发现好用的资源想投稿、文章需要更正，或者只是想打个招呼，都可以从下面任意一个渠道找到我。</p>',
'        <a class="btn btn-gold" href="contact.html">查看完整联系方式 <span class="arr">→</span></a>',
'      </div>',
'      <div class="contact-grid">{{CONTACTCARDS}}</div>',
'    </div>',
'  </div>',
'</section>'
  ].join('\n');

  const homePromo = getPromo();
  const promoHtml = homePromo ? '<section class="section promo-section" id="promo" aria-label="推广推荐"><div class="container">' + getPromoBand(homePromo, '') + '</div></section>' : '';
  main = main
    .replace(/{{SINCE}}/g, String(site.startYear)).replace(/{{TAGLINE}}/g, esc(site.tagline)).replace(/{{MAILICO}}/g, icon('mail'))
    .replace(/{{HEROCONTACTS}}/g, heroContacts).replace(/{{POSTCOUNT}}/g, String(postCount)).replace(/{{CATCOUNT}}/g, String(catCount))
    .replace(/{{CONTACTCOUNT}}/g, String(contactCount)).replace(/{{PROMO}}/g, promoHtml).replace(/{{SITES}}/g, sitesHtml)
    .replace(/{{CATCARDS}}/g, catCards).replace(/{{LATESTCARDS}}/g, latestCards).replace(/{{CONTACTCARDS}}/g, contactCards);
  return buildPage('', site.description, '', '', 'website', 'home', 'page-home', main);
}

// ---------------- 全部文章 ----------------
function getArchive() {
  let allCards = '';
  for (const p of posts) allCards += getPostCard(p, '');
  let filters = '<button type="button" class="filter-btn active" data-filter="all">全部 <span>' + String(posts.length) + '</span></button>';
  for (const c of cats) {
    const n = posts.filter(p => p.category === c.id).length;
    filters += '<button type="button" class="filter-btn" data-filter="' + c.id + '">' + esc(c.name) + ' <span>' + String(n) + '</span></button>';
  }
  const hero = getPageHero('ALL ARTICLES', '全部文章', '这里收录了本站至今发布的全部原创内容，可以按板块筛选，或按 / 直接搜索关键词。', '文', '全部文章', '');
  let main = [
'{{HERO}}',
'<section class="section section-top">',
'  <div class="container">',
'    <div class="filter-bar reveal" id="archiveFilter" role="group" aria-label="按分类筛选文章">{{FILTERS}}</div>',
'    <p class="filter-status" id="filterStatus">共 {{COUNT}} 篇文章</p>',
'    <div class="post-grid" id="archiveGrid">{{CARDS}}</div>',
'    <div class="empty-state" id="archiveEmpty" hidden>这个分类下暂时还没有文章，换一个板块看看吧。</div>',
'  </div>',
'</section>'
  ].join('\n');
  main = main.replace(/{{HERO}}/g, hero).replace(/{{FILTERS}}/g, filters).replace(/{{COUNT}}/g, String(posts.length)).replace(/{{CARDS}}/g, allCards);
  return buildPage('全部文章', '神机 SHENJI 博客全部文章列表，按资源分享、工具、教程、玄学、GitHub 热榜分类浏览。', '', 'archive.html', 'website', 'archive', 'page-archive', main);
}

// ---------------- 分类页 ----------------
function getCategoryPage(cat) {
  const list = posts.filter(p => p.category === cat.id);
  let cards = '';
  for (const p of list) cards += getPostCard(p, '../');
  let ghBoard = '', listHead = '';
  if (cat.id === 'github') {
    listHead = '<div class="section-head"><div><span class="sec-eyebrow">TRENDING NOTES</span><h2>榜单解读</h2></div><a class="more-link" href="../archive.html">全部文章 <span class="arr">→</span></a></div>';
    ghBoard = [
'<section class="section section-top">',
'  <div class="container">',
'    <div class="panel gh-panel reveal">',
'      <div class="panel-head">',
'        <div><span class="sec-eyebrow">LIVE FROM GITHUB API</span><h2>本周新星榜</h2></div>',
'        <button type="button" class="panel-refresh" data-gh-refresh aria-label="刷新 GitHub 热榜" title="刷新">↻ 刷新</button>',
'      </div>',
'      <ol class="gh-list gh-list-wide" data-gh-board data-limit="10"><li class="gh-loading">正在获取 GitHub 本周新星…</li></ol>',
'      <div class="panel-foot">',
'        <span data-gh-note>构建时抓取 GitHub 近 7 天新建仓库按 Star 排序的快照</span>',
'        <span>构建时抓取快照，获取失败会自动切换为编辑精选</span>',
'      </div>',
'    </div>',
'  </div>',
'</section>'
    ].join('\n');
  }
  let idx = 0;
  for (let i = 0; i < cats.length; i++) if (cats[i].id === cat.id) { idx = i; break; }
  const prev = cats[(idx - 1 + cats.length) % cats.length];
  const next = cats[(idx + 1) % cats.length];
  const pager = [
'<nav class="cat-pager" aria-label="切换板块">',
'  <a class="cat-pager-link" href="{{RP}}category/{{PREVID}}.html"><small>上一个板块</small><b>← {{PREVNAME}}</b></a>',
'  <a class="cat-pager-link next" href="{{RP}}category/{{NEXTID}}.html"><small>下一个板块</small><b>{{NEXTNAME}} →</b></a>',
'</nav>'
  ].join('\n')
    .replace(/{{RP}}/g, '../').replace(/{{PREVID}}/g, prev.id).replace(/{{PREVNAME}}/g, esc(prev.name))
    .replace(/{{NEXTID}}/g, next.id).replace(/{{NEXTNAME}}/g, esc(next.name));
  const hero = getPageHero(cat.en, cat.name, cat.desc, cat.glyph, cat.name, '../', '<span class="page-count">共 ' + String(list.length) + ' 篇文章</span>');
  const gridHtml = cards ? '<div class="post-grid">' + cards + '</div>' : '<div class="empty-state">这个板块正在筹备中，敬请期待。</div>';
  const toolsSection = cat.id === 'tools' ? getToolsSection('../') : '';
  let main = [
'{{HERO}}',
'{{GHBOARD}}',
'{{TOOLS}}',
'<section class="section section-top">',
'  <div class="container">',
'    {{LISTHEAD}}',
'    {{GRID}}',
'    {{PAGER}}',
'    {{PROMO}}',
'  </div>',
'</section>'
  ].join('\n');
  const catPromo = getPromo(cat.id);
  const promoBlock = catPromo ? '<div class="promo-category">' + getPromoBand(catPromo, '../') + '</div>' : '';
  main = main
    .replace(/{{HERO}}/g, hero).replace(/{{GHBOARD}}/g, ghBoard).replace(/{{TOOLS}}/g, toolsSection)
    .replace(/{{LISTHEAD}}/g, listHead).replace(/{{GRID}}/g, gridHtml).replace(/{{PAGER}}/g, pager).replace(/{{PROMO}}/g, promoBlock);
  const desc = '神机 SHENJI 博客「' + cat.name + '」板块：' + cat.desc;
  return buildPage(cat.name, desc, '../', 'category/' + cat.id + '.html', 'website', cat.id, 'page-category', main);
}

// ---------------- 相关文章：同分类 + 标签重合打分 ----------------
function relatedPosts(post, n) {
  const myTags = new Set(post.tags || []);
  const scored = posts
    .filter(p => p.slug !== post.slug)
    .map(p => {
      let score = 0;
      if (p.category === post.category) score += 2;
      let overlap = 0;
      for (const t of (p.tags || [])) if (myTags.has(t)) overlap++;
      score += overlap;
      return { p, score };
    })
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score || String(b.p.date).localeCompare(String(a.p.date)));
  return scored.slice(0, n).map(x => x.p);
}

// ---------------- 文章页 ----------------
function getPostPage(post) {
  let idx = 0;
  for (let i = 0; i < posts.length; i++) if (posts[i].slug === post.slug) { idx = i; break; }
  const cat = getCat(post.category);
  let tagHtml = '';
  for (const t of (post.tags || [])) tagHtml += '<span class="tag">#' + esc(t) + '</span>';

  let authorLinks = '';
  for (const c of contacts) authorLinks += getMiniContact(c);

  let pager = '<nav class="post-pager" aria-label="相邻文章">';
  if (idx > 0) {
    const pp = posts[idx - 1];
    pager += '<a class="pager-link" href="../posts/' + pp.slug + '.html"><small>← 上一篇</small><b>' + esc(pp.title) + '</b></a>';
  } else {
    pager += '<span class="pager-link placeholder"><small>← 上一篇</small><b>已经是第一篇了</b></span>';
  }
  if (idx < posts.length - 1) {
    const np = posts[idx + 1];
    pager += '<a class="pager-link next" href="../posts/' + np.slug + '.html"><small>下一篇 →</small><b>' + esc(np.title) + '</b></a>';
  } else {
    pager += '<span class="pager-link next placeholder"><small>下一篇 →</small><b>已经是最后一篇了</b></span>';
  }
  pager += '</nav>';

  const related = relatedPosts(post, 3);
  let relatedHtml = '';
  if (related.length) {
    let rcards = '';
    for (const rp of related) rcards += getPostCard(rp, '../');
    relatedHtml = '<section class="related"><div class="section-head"><div><span class="sec-eyebrow">KEEP READING</span><h2>相关阅读</h2></div><a class="more-link" href="../category/' + cat.id + '.html">更多' + esc(cat.name) + ' <span class="arr">→</span></a></div><div class="post-grid">' + rcards + '</div></section>';
  }

  const base = site.url.replace(/\/$/, '');
  const canonical = base + '/posts/' + post.slug + '.html';
  const ld = '{"@context":"https://schema.org","@type":"BlogPosting","mainEntityOfPage":{"@type":"WebPage","@id":' + jsStr(canonical) + '},"headline":' + jsStr(post.title) + ',"description":' + jsStr(post.excerpt) + ',"datePublished":' + jsStr(post.date) + ',"dateModified":' + jsStr(post.date) + ',"author":{"@type":"Person","name":"Junyi","url":"https://github.com/Junyi413"},"publisher":{"@type":"Organization","name":"神机 · SHENJI 博客","logo":{"@type":"ImageObject","url":' + jsStr(base + '/assets/img/logo.png') + '}},"image":' + jsStr(base + '/assets/img/og-cover.jpg') + ',"inLanguage":"zh-CN"}';
  const extraHead = '<script type="application/ld+json">' + ld + '</script>';

  let main = [
'<a class="progress-bar" id="readingProgress" aria-hidden="true"></a>',
'<article class="post">',
'  <header class="post-header">',
'    <div class="container narrow">',
'      <nav class="crumbs" aria-label="面包屑"><a href="../index.html">首页</a><span>/</span><a href="../category/{{CATID}}.html">{{CATNAME}}</a><span>/</span><span>正文</span></nav>',
'      <div class="post-meta-top"><span class="chip chip-{{CATID}}">{{CATICON}} {{CATNAME}}</span><time datetime="{{DATE}}">{{DATE}}</time><span class="meta-dot">·</span><span>{{READ}}阅读</span></div>',
'      <h1 class="post-title">{{TITLE}}</h1>',
'      <p class="post-excerpt">{{EXCERPT}}</p>',
'      <div class="post-byline">',
'        <img src="../assets/img/logo.png" alt="" width="34" height="34">',
'        <span class="byline-name">神机 · Junyi</span>',
'        <span class="meta-dot">·</span>',
'        <span>发布于 {{DATE}}</span>',
'      </div>',
'      <div class="post-tags">{{TAGS}}</div>',
'      <figure class="post-cover"><img src="../assets/img/covers/{{CATID}}.jpg" alt="{{CATNAME}} 配图" loading="lazy"></figure>',
'    </div>',
'  </header>',
'  <div class="container post-layout">',
'    <div class="post-main">',
'      <div class="prose" id="postContent">{{CONTENT}}</div>',
'      <footer class="post-footer">',
'        <div class="author-card">',
'          <img src="../assets/img/logo.png" alt="神机 SHENJI 标志" width="64" height="64">',
'          <div class="author-info">',
'            <b>神机 · Junyi</b>',
'            <p>独立折腾爱好者，在这里记录免费资源、效率工具、传统文化与开源观察。投稿、纠错或合作，欢迎通过下面任意方式联系我。</p>',
'            <div class="author-links">{{AUTHORLINKS}}</div>',
'          </div>',
'        </div>',
'        <div class="post-tip">',
'          <span>本文为原创整理，转载请注明出处并附上原文链接。</span>',
'          <a class="more-link" href="../contact.html">联系博主 <span class="arr">→</span></a>',
'        </div>',
'        {{MOBILEPROMO}}',
'      </footer>',
'    </div>',
'    <aside class="post-aside">',
'      {{ASIDEPROMO}}',
'      <div class="aside-box toc-box" id="tocBox">',
'        <div class="aside-title">本文目录</div>',
'        <nav class="toc" id="toc" aria-label="文章目录"></nav>',
'      </div>',
'      <div class="aside-box aside-cta">',
'        <div class="aside-title">联系博主</div>',
'        <p>发现好资源想投稿，或文章需要更正？直接找我。</p>',
'        <a class="btn btn-gold btn-block" href="../contact.html">全部联系方式 <span class="arr">→</span></a>',
'      </div>',
'    </aside>',
'  </div>',
'  <div class="container narrow">',
'    {{PAGER}}',
'    {{RELATED}}',
'  </div>',
'</article>'
  ].join('\n');

  const postPromo = getPromo();
  const asidePromo = postPromo ? getPromoCard(postPromo, '../') : '';
  const mobilePromo = postPromo ? '<div class="promo-mobile">' + getPromoCard(postPromo, '../') + '</div>' : '';
  main = main
    .replace(/{{CATID}}/g, post.category).replace(/{{CATNAME}}/g, esc(cat.name)).replace(/{{CATICON}}/g, esc(cat.icon))
    .replace(/{{DATE}}/g, post.date).replace(/{{READ}}/g, esc(post.read)).replace(/{{TITLE}}/g, esc(post.title))
    .replace(/{{EXCERPT}}/g, esc(post.excerpt)).replace(/{{TAGS}}/g, tagHtml).replace(/{{CONTENT}}/g, post.body)
    .replace(/{{AUTHORLINKS}}/g, authorLinks).replace(/{{ASIDEPROMO}}/g, asidePromo).replace(/{{MOBILEPROMO}}/g, mobilePromo)
    .replace(/{{PAGER}}/g, pager).replace(/{{RELATED}}/g, relatedHtml);
  return buildPage(post.title, post.excerpt, '../', 'posts/' + post.slug + '.html', 'article', post.category, 'page-post', main, extraHead);
}

// ---------------- 关于 / 联系 / 免责 / 404 ----------------
function getAbout() {
  const hero = getPageHero('ABOUT SHENJI', '关于本站', '一个关于免费资源、效率工具、传统文化与开源的个人自留地。', '神', '关于本站', '');
  let catList = '';
  for (const c of cats) catList += '<li><a href="category/' + c.id + '.html"><b>' + esc(c.name) + '</b></a>：' + esc(c.desc) + '</li>';
  let main = [
'{{HERO}}',
'<section class="about-plate">',
'  <div class="container">',
'    <figure class="brand-plate reveal">',
'      <img src="assets/img/brand-banner.jpg" alt="神机 SHENJI 品牌横幅：圆形鎏金头像里的吉祥物「神机」与金色书法站名，衬以青绿山水" width="1600" height="533">',
'    </figure>',
'  </div>',
'</section>',
'<section class="section section-top">',
'  <div class="container narrow">',
'    <div class="prose about-prose">',
'      <p class="lead">你好，欢迎来到<strong>神机 · SHENJI 博客</strong>。这里是我个人的内容分享空间，名字取「神机妙算」与「以神之眼，观万物之机」之意——希望用一点观察和整理，帮你在信息过载的时代少走弯路。</p>',
'',
'      <h2>这里写什么</h2>',
'      <ul>{{CATLIST}}</ul>',
'',
'      <h2>我的写作原则</h2>',
'      <ol>',
'        <li><strong>先自己用，再推荐。</strong>没有亲自验证过的工具和资源，不会轻易写进清单。</li>',
'        <li><strong>把限制说在前面。</strong>免费额度、隐藏条款、适用场景，能写清楚就不含糊。</li>',
'        <li><strong>尊重原创与版权。</strong>站内文章均为原创整理，引用会标注来源；如果发现内容有误或涉及你的权益，欢迎直接联系我更正。</li>',
'        <li><strong>轻松但不糊弄。</strong>玄学板块是传统文化与娱乐向内容，会明确标注仅供文化参考，绝不故弄玄虚。</li>',
'      </ol>',
'',
'      <h2>关于博主</h2>',
'      <div class="about-author">',
'        <div class="about-author-text">',
'          <p>你可以叫我 <strong>Junyi</strong>，一个喜欢折腾各种免费工具、研究传统文化、偶尔写点开源观察的普通互联网居民。如果你也对资源分享、效率方法或者传统文化感兴趣，欢迎在任意平台找我聊天。</p>',
'          <p>站里那个银发墨镜的小人「<strong>神机</strong>」是我的 IP 形象：一头银发、一副像素墨镜、一身黑金纹袍，胸前挂着青玉吊坠，身后跟着一条墨金盘龙，脚下是青绿山水。它替我出现在头像、文章署名和首页主视觉里，也藏着这个站想做的事——头脑清醒地看世界，再用一点东方的趣味把干货讲明白。</p>',
'        </div>',
'        <figure class="ip-figure">',
'          <img src="assets/img/ip-stand.jpg" alt="神机 SHENJI IP 形象全身立绘：银发墨镜、黑金纹袍的吉祥物「神机」，身后是墨金盘龙与青绿山水" width="1000" height="1500" loading="lazy">',
'          <figcaption>本站 IP 形象「神机」· 盘龙 · 青绿山水</figcaption>',
'        </figure>',
'      </div>',
'',
'      <div class="callout"><strong>联系我：</strong>QQ 744556604 · 邮箱 shenjiai134@gmail.com · Threads @JY131419 · 小红书 JY0000413 · WhatsApp +66 61 447 6541 · GitHub @Junyi413。也可以直接前往 <a href="contact.html">联系方式页面</a> 一键复制或跳转。</div>',
'',
'      <h2>本站技术栈</h2>',
'      <p>本站是一个纯静态网站，没有数据库、没有第三方广告脚本、不收集你的任何个人信息。如果站内出现推广合作，会在相应位置明确标注「推广 · 广告」并给出说明，详见 <a href="disclaimer.html#promo">推广与利益披露</a>。页面在本地生成后直接部署到静态托管平台，打开速度快，也方便长期保存。具体搭建与发布方法可以看这两篇教程：<a href="posts/cloudflare-pages-guide.html">Cloudflare Pages 部署指南</a>、<a href="posts/github-pages-blog.html">GitHub Pages 建站教程</a>。</p>',
'    </div>',
'  </div>',
'</section>'
  ].join('\n');
  main = main.replace(/{{HERO}}/g, hero).replace(/{{CATLIST}}/g, catList);
  return buildPage('关于本站', '关于神机 SHENJI 博客：站点定位、写作原则、博主介绍与联系方式。', '', 'about.html', 'website', 'about', 'page-about', main);
}

function getContactPage() {
  const hero = getPageHero('CONTACT', '联系方式', '投稿、纠错、合作或只是打个招呼，下面任意渠道都能找到我。', '联', '联系方式', '');
  let cards = '';
  for (const c of contacts) {
    const id = esc(c.id), label = esc(c.label), value = esc(c.value), note = esc(c.note);
    const cta = c.cta ? String(c.cta) : '打开 ' + String(c.label);
    const attrs = getLinkAttrs(c);
    let actions = '<a class="btn btn-brand" href="' + esc(c.href) + '"' + attrs + '>' + brandIcon(c.id) + ' ' + esc(cta) + '</a>';
    if (c.copy) {
      const copyLabel = /^[A-Za-z]/.test(label) ? '复制 ' + label : '复制' + label;
      actions += '<button type="button" class="btn btn-outline" data-copy="' + esc(c.copy) + '">' + icon('copy') + ' ' + esc(copyLabel) + '</button>';
    }
    const en = c.en ? String(c.en) : '';
    const tpl = [
'<article class="contact-full-card b-{{ID}} reveal">',
'  <div class="cfc-top">',
'    <span class="cfc-ico">{{ICON}}</span>',
'    <div><small>{{LABEL}} · {{EN}}</small><h3>{{VALUE}}</h3></div>',
'  </div>',
'  <p class="cfc-note">{{NOTE}}</p>',
'  <div class="cfc-actions">{{ACTIONS}}</div>',
'</article>'
    ].join('\n');
    cards += tpl
      .replace(/{{ID}}/g, id).replace(/{{ICON}}/g, brandIcon(c.id)).replace(/{{LABEL}}/g, label).replace(/{{EN}}/g, esc(en))
      .replace(/{{VALUE}}/g, value).replace(/{{NOTE}}/g, note).replace(/{{ACTIONS}}/g, actions);
  }
  let main = [
'{{HERO}}',
'<section class="section section-top">',
'  <div class="container">',
'    <div class="contact-full-grid">{{CARDS}}</div>',
'    <div class="contact-notes reveal">',
'      <div class="note-box">',
'        <h3>投稿与纠错</h3>',
'        <p>发现好用的免费资源、工具，或者文章里有失效链接、过时信息，欢迎通过邮箱或 QQ 告诉我，注明「投稿」或「纠错」即可，我会尽快处理。</p>',
'      </div>',
'      <div class="note-box">',
'        <h3>合作与版权</h3>',
'        <p>内容合作、转载授权或认为本站内容侵犯了你的权益，请优先发送邮件至 <a href="mailto:shenjiai134@gmail.com">shenjiai134@gmail.com</a>，并附上具体链接与说明，我会在核实后及时回复。</p>',
'      </div>',
'      <div class="note-box">',
'        <h3>回复时间</h3>',
'        <p>本站为个人维护，消息通常在 1–3 个工作日内回复。邮件是处理正式事务最可靠的渠道，社交平台私信可能遗漏。</p>',
'      </div>',
'    </div>',
'    <figure class="brand-plate brand-plate-sign reveal">',
'      <img src="assets/img/brand-banner.jpg" alt="神机 SHENJI 品牌横幅：圆形鎏金头像里的金色书法站名" width="1600" height="533" loading="lazy">',
'      <figcaption>神机 · SHENJI —— 这张名帖收好，随时来找我。</figcaption>',
'    </figure>',
'  </div>',
'</section>'
  ].join('\n');
  main = main.replace(/{{HERO}}/g, hero).replace(/{{CARDS}}/g, cards);
  return buildPage('联系方式', '联系神机 SHENJI 博客博主 Junyi：QQ 744556604、邮箱 shenjiai134@gmail.com、Threads @JY131419、小红书 JY0000413、WhatsApp、GitHub @Junyi413。', '', 'contact.html', 'website', 'contact', 'page-contact', main);
}

function getDisclaimer() {
  const hero = getPageHero('DISCLAIMER & PRIVACY', '免责声明与隐私说明', '使用本站前请阅读：内容性质、版权处理、外部链接、推广与利益披露及隐私说明。', '明', '免责声明', '');
  let main = [
'{{HERO}}',
'<section class="section section-top">',
'  <div class="container narrow">',
'    <div class="prose">',
'      <p class="lead">感谢访问神机 · SHENJI 博客。为清晰起见，将本站的内容性质、版权处理方式与隐私说明集中写在这里。继续浏览本站即表示你已阅读并理解以下内容。</p>',
'',
'      <h2>一、内容性质</h2>',
'      <p>本站内容为博主个人整理、原创撰写或经验分享，包括资源推荐、工具介绍、建站教程、传统文化笔记与开源项目观察。所有内容仅供参考与学习交流，不构成任何专业建议。</p>',
'      <ul>',
'        <li><strong>资源与工具：</strong>免费额度、服务条款与可用性由第三方平台决定并可能随时变化，本站不保证其长期有效，也不对使用第三方服务产生的后果负责。</li>',
'        <li><strong>教程内容：</strong>请结合自己的设备与环境谨慎操作，涉及系统修改、部署上线等步骤前建议先做好备份。</li>',
'        <li><strong>玄学板块：</strong>易经、五行等内容从传统文化与哲学角度进行科普，仅供文化兴趣与娱乐参考，<strong>不构成占卜预测、医疗、投资或任何人生决策建议</strong>，请理性看待。</li>',
'      </ul>',
'',
'      <h2>二、版权与转载</h2>',
'      <p>站内原创文章、页面设计与整理内容版权归本站作者所有。欢迎出于个人学习目的阅读与分享链接；如需转载或引用，请注明「作者：神机 · Junyi / 来源：神机 · SHENJI 博客」并附上原文链接，不得用于洗稿、批量采集或冒充原创。</p>',
'      <p>本站推荐的软件、素材、字体与开源项目，其版权与许可归各自作者或平台所有，使用前请自行核对对应许可证。若你认为本站内容或配图侵犯了你的合法权益，请通过邮箱 <a href="mailto:shenjiai134@gmail.com">shenjiai134@gmail.com</a> 联系我，提供权属证明与具体链接，我会在核实后第一时间修改或删除。</p>',
'',
'      <h2>三、外部链接</h2>',
'      <p>本站会包含指向第三方网站的链接，这些网站的内容、隐私政策与服务条款不受本站控制。请在访问前自行判断并注意保护个人信息。</p>',
'',
'      <h2>四、隐私说明</h2>',
'      <ul>',
'        <li><strong>不收集个人信息：</strong>本站为纯静态网站，没有注册登录、评论系统，也不会要求你填写任何个人信息。</li>',
'        <li><strong>本地存储：</strong>页面上的「复制」、搜索、筛选等功能全部在你的浏览器本地完成，不会向本站服务器发送数据。</li>',
'        <li><strong>第三方接口：</strong>GitHub 热榜在站点构建时由服务端抓取一次并生成静态快照，访客浏览器不会直接请求 GitHub；构建失败时回退到编辑精选。</li>',
'        <li><strong>托管日志：</strong>站点托管平台可能按行业惯例记录访问日志（如 IP、浏览器类型），本站不主动分析或出售这些数据。</li>',
'      </ul>',
'',
'      <h2 id="promo">五、推广与利益披露</h2>',
'      <p>本站偶尔会推荐自己实际使用或认可的工具、资源与自己的其他站点。其中部分链接属于推广合作链接（目前为 <a href="https://locmodel.com/?ref=SHENJI134" target="_blank" rel="sponsored noopener">LocModel</a>），相关位置都会明确标注「推广 · 广告」并写明优惠码，说明如下：</p>',
'      <ul>',
'        <li><strong>利益关系：</strong>通过推广链接访问、注册、下载或付费，或在开通会员时填写页面所示优惠码，本站可能获得佣金、返利或服务抵扣；这不会增加你的支出，符合条件的优惠通常会直接体现在你的订单中。</li>',
'        <li><strong>不影响推荐原则：</strong>推广合作仅用于补贴站点维护成本，不接受虚假宣传或夸大承诺；是否使用完全由你决定，价格、服务内容与活动规则以第三方官方页面为准。</li>',
'        <li><strong>第三方责任：</strong>推广内容由第三方提供服务与售后，本站不对其服务质量、价格变动或数据安全作出担保；因使用第三方服务产生的纠纷与损失，由你与第三方协商解决。</li>',
'        <li><strong>更多站点：</strong>本站「更多站点」栏目会列出博主整理推荐的其他站点（如雅思备考网、SHENJI-AI免费资源网、中小学智慧教育平台、观天象 · 见自身｜紫微法盘），其内容、服务与隐私政策由各站点自行负责，请按需访问。其中紫微斗数相关内容仅供传统文化与娱乐参考，不构成占卜预测、医疗、投资或人生决策建议。</li>',
'      </ul>',
'',
'      <h2>六、免责声明</h2>',
'      <p>本站已尽力保证内容的准确性与链接的有效性，但不对内容的完整性、及时性作任何明示或暗示的担保。因使用或无法使用本站内容而导致的任何直接或间接损失，本站不承担责任。</p>',
'      <p class="muted">最后更新：{{TODAY}}</p>',
'    </div>',
'  </div>',
'</section>'
  ].join('\n');
  main = main.replace(/{{HERO}}/g, hero).replace(/{{TODAY}}/g, TODAY);
  return buildPage('免责声明与隐私说明', '神机 SHENJI 博客免责声明、版权与转载说明、外部链接、推广与利益披露及隐私说明。', '', 'disclaimer.html', 'website', 'disclaimer', 'page-disclaimer', main);
}

function get404() {
  const main = [
'<section class="not-found">',
'  <div class="container narrow">',
'    <img class="nf-mascot" src="/assets/img/logo.png" alt="" width="116" height="116">',
'    <div class="nf-code" aria-hidden="true">404</div>',
'    <span class="sec-eyebrow">PAGE NOT FOUND</span>',
'    <h1>这一页云游去了</h1>',
'    <p>你访问的页面不存在、已被移动，或者链接写错了。可以回到首页，或者用搜索找找你想看的内容。</p>',
'    <div class="nf-actions">',
'      <a class="btn btn-gold" href="/index.html">返回首页 <span class="arr">→</span></a>',
'      <button type="button" class="btn btn-ghost" data-open-search>搜索文章</button>',
'      <a class="btn btn-ghost" href="/archive.html">全部文章</a>',
'    </div>',
'  </div>',
'</section>'
  ].join('\n');
  return buildPage('页面未找到', '页面不存在 - 神机 SHENJI 博客', '/', '404.html', 'website', '', 'page-404', main);
}

// ---------------- 生成 ----------------
function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name), d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

async function main() {
  const ghSnapshot = await fetchGhSnapshot();

  if (fs.existsSync(dist)) fs.rmSync(dist, { recursive: true, force: true });
  fs.mkdirSync(dist, { recursive: true });
  copyDir(path.join(root, 'assets'), path.join(dist, 'assets'));

write(path.join(dist, 'index.html'), getHome());
write(path.join(dist, 'archive.html'), getArchive());
for (const c of cats) write(path.join(dist, 'category', c.id + '.html'), getCategoryPage(c));
for (const p of posts) {
  const frag = path.join(postsDir, p.slug + '.md');
  if (!fs.existsSync(frag)) throw new Error('缺少文章正文文件: ' + frag);
  write(path.join(dist, 'posts', p.slug + '.html'), getPostPage(p));
}
write(path.join(dist, 'about.html'), getAbout());
write(path.join(dist, 'contact.html'), getContactPage());
write(path.join(dist, 'disclaimer.html'), getDisclaimer());
write(path.join(dist, '404.html'), get404());
write(path.join(dist, '.nojekyll'), '');

// 搜索索引
let idx = 'window.SITE_POSTS = [\n';
const items = [];
for (const p of posts) {
  const c = getCat(p.category);
  const tagsJs = (p.tags || []).map(jsStr).join(',');
  items.push('  { t: ' + jsStr(p.title) + ', u: ' + jsStr('posts/' + p.slug + '.html') + ', c: ' + jsStr(p.category) + ', cn: ' + jsStr(c.name) + ', e: ' + jsStr(p.excerpt) + ', d: ' + jsStr(p.date) + ', g: [' + tagsJs + '] }');
}
idx += items.join(',\n') + '\n];\n';
write(path.join(dist, 'assets', 'js', 'posts-index.js'), idx);

// GitHub 热榜快照（构建期生成，前端直接渲染，不再浏览器直连接口）
write(path.join(dist, 'assets', 'js', 'gh-trending.js'), 'window.SITE_GH = ' + JSON.stringify(ghSnapshot) + ';\n');

// robots.txt
write(path.join(dist, 'robots.txt'), 'User-agent: *\nAllow: /\n\nSitemap: ' + site.url.replace(/\/$/, '') + '/sitemap.xml\n');

// sitemap.xml
const base = site.url.replace(/\/$/, '');
const urls = [];
urls.push('  <url><loc>' + base + '/</loc><lastmod>' + TODAY + '</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>');
urls.push('  <url><loc>' + base + '/archive.html</loc><lastmod>' + TODAY + '</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>');
for (const c of cats) urls.push('  <url><loc>' + base + '/category/' + c.id + '.html</loc><lastmod>' + TODAY + '</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>');
for (const p of posts) urls.push('  <url><loc>' + base + '/posts/' + p.slug + '.html</loc><lastmod>' + p.date + '</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>');
for (const pg of ['about.html', 'contact.html', 'disclaimer.html']) urls.push('  <url><loc>' + base + '/' + pg + '</loc><lastmod>' + TODAY + '</lastmod><changefreq>monthly</changefreq><priority>0.4</priority></url>');
const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n' + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.join('\n') + '\n</urlset>\n';
write(path.join(dist, 'sitemap.xml'), sitemap);

// 后台目录（Decap CMS）
const adminSrc = path.join(root, 'admin');
if (fs.existsSync(adminSrc)) copyDir(adminSrc, path.join(dist, 'admin'));

// 统计
let fileCount = 0;
function countFiles(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.isDirectory()) countFiles(path.join(d, e.name)); else fileCount++; } }
countFiles(dist);
const htmlCount = posts.length + cats.length + 5;
console.log('生成完成: ' + dist);
console.log('页面文件: ' + htmlCount + ' 个, 总文件: ' + fileCount + ' 个');
}
main();
