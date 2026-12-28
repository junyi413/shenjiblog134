---
title: "不装环境的静态站工具箱：写作、配色、压缩、调试"
category: "tools"
date: "2026-12-12"
read: "6 分钟"
tags: ["在线工具","建站","效率"]
excerpt: "不装 Node、不敲命令，也能把静态网站做出来。写作、配色、截图美化、压缩图片、在线调试，这几个浏览器里的小工具足够覆盖全流程。"
---

<p class="lead">做个人网站不一定非要装 Node、配环境、学命令行。很多环节在浏览器里就能完成：写内容、配颜色、压图片、调样式，最后上传就上线。下面是我做静态站时常用的一套轻量工具。</p>

<h2>写作与内容整理</h2>
<ul>
  <li><strong>Obsidian：</strong>本地 Markdown 笔记，适合先攒选题和草稿，再整理成网页内容。</li>
  <li><strong>VS Code：</strong>免费代码编辑器，装一个 Live Server 插件就能边改边刷新预览。</li>
  <li><strong>Markdown 表格生成器：</strong>在线粘贴 Excel 内容自动转表格，写教程时很省事。</li>
</ul>

<h2>配色与视觉</h2>
<ul>
  <li><strong>Coolors：</strong>按空格键随机生成配色，锁定喜欢的颜色继续微调，很快能定下网站主色。</li>
  <li><strong>Realtime Colors：</strong>在真实网页布局上实时预览配色效果，比单纯看色卡直观得多。</li>
  <li><strong>Excalidraw：</strong>手绘风白板，画站点结构图、教程示意图，支持导出 PNG 和 SVG。</li>
  <li><strong>Google Fonts / 字体对比工具：</strong>挑字体前先看中文和英文混排的实际效果，别只看单字。</li>
</ul>

<h2>图片处理</h2>
<ul>
  <li><strong>Squoosh：</strong>在线压缩图片，可调质量、尺寸和输出格式，支持 WebP / AVIF，压缩完直接下载。</li>
  <li><strong>TinyPNG：</strong>批量压缩 PNG、JPG，适合一次性处理封面图。</li>
  <li><strong>favicon 生成器：</strong>上传一张 512×512 图标，自动生成多尺寸 favicon 和 apple-touch-icon。</li>
  <li><strong>SVGOMG：</strong>清理 SVG 里多余属性，减小图标体积。</li>
</ul>

<h2>截图与代码美化</h2>
<ul>
  <li><strong>Carbon / Ray.so：</strong>把代码片段渲染成带背景的图片，写技术文章配图很好看。</li>
  <li><strong>系统截图工具：</strong>Windows 的 <code>Win + Shift + S</code> 和 macOS 的 <code>Cmd + Shift + 4</code> 已经很好用，配合 Snipaste 可以钉在屏幕上对照。</li>
</ul>

<h2>调试与检查</h2>
<ul>
  <li><strong>浏览器开发者工具：</strong>F12 打开，切换手机尺寸看响应式效果，Console 看报错，Network 看资源加载。</li>
  <li><strong>PageSpeed Insights：</strong>输入网址即可得到性能与可访问性评分，并告诉你哪张图太大。</li>
  <li><strong>IT-Tools：</strong>开源的在线工具箱，JSON 格式化、时间戳转换、哈希计算、编码解码都有。</li>
  <li><strong>W3C Validator：</strong>检查 HTML 结构错误，避免漏掉闭合标签导致布局错乱。</li>
</ul>

<h2>部署</h2>
<p>文件做完后，可以直接把文件夹拖到 <a href="cloudflare-pages-guide.html">Cloudflare Pages</a> 或 <a href="github-pages-blog.html">GitHub Pages</a>，两者都有免费方案且无需自己维护服务器。这一步用到的东西不多，真正决定网站好不好用的，还是内容本身和愿不愿意持续更新。</p>
