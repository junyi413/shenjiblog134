---
title: "不绑卡也能上线：Cloudflare Pages 部署静态站完整指南"
category: "tutorials"
date: "2026-12-28"
read: "8 分钟"
tags: ["Cloudflare","静态网站","免费部署"]
excerpt: "不绑卡、不买服务器，把写好的静态网站免费放到全球节点上。从上传文件夹到绑定自己的域名，一篇讲清 Cloudflare Pages 的完整流程与常见坑。"
---

<p class="lead">想做一个自己的网站，最劝退的往往不是写页面，而是「服务器、域名、备案、续费」这一串事。其实对于资源分享、教程博客这类以图文为主的内容站，静态托管就足够了，而且可以不花一分钱。</p>

<h2>为什么选静态托管</h2>
<p>静态网站就是一堆 HTML、CSS、JavaScript 和图片文件，不需要数据库，也不需要服务器一直开着。访问时由 CDN 节点直接把文件送到浏览器，速度快、出故障的概率低。Cloudflare Pages 的免费计划对个人博客来说相当够用：</p>
<ul>
  <li>直接上传文件夹，或连接 GitHub 仓库自动部署；</li>
  <li>免费提供 <code>*.pages.dev</code> 子域名和 HTTPS 证书；</li>
  <li>全球边缘网络加速，静态请求与带宽不限量（以官方最新说明为准）；</li>
  <li>注册只需要邮箱，<strong>不要求绑定信用卡</strong>。</li>
</ul>

<h2>开始之前准备什么</h2>
<ol>
  <li>一个 Cloudflare 账号（邮箱注册即可）；</li>
  <li>把网站文件整理成一个文件夹，入口文件必须叫 <code>index.html</code>；</li>
  <li>如果已经有自己的域名，把域名的 DNS 托管到 Cloudflare 会更省事；没有也可以先用免费子域名。</li>
</ol>

<h2>方法一：直接上传文件夹</h2>
<p>这是最简单的方式，适合纯静态站点：</p>
<ol>
  <li>登录 Cloudflare 控制台，在左侧进入 <strong>Workers &amp; Pages</strong>（新版界面可能叫 <strong>Compute (Workers)</strong>）；</li>
  <li>选择 <strong>Create</strong> → <strong>Pages</strong> → <strong>Upload assets</strong>（直接上传资源）；</li>
  <li>给项目起个名字，例如 <code>shenji-blog</code>，这个名字会出现在默认域名里；</li>
  <li>把整个站点文件夹拖进去（或选中文件夹上传），确认文件数量后点击部署；</li>
  <li>几十秒后得到一个 <code>https://项目名.pages.dev</code> 的地址，打开检查首页、文章页和图片是否正常。</li>
</ol>
<div class="callout"><strong>小提示：</strong>以后每次更新，进入项目的 Deployments 再新建一次上传即可。旧版本会保留在历史记录里，随时可以回滚。</div>

<h2>方法二：连接 GitHub 自动部署</h2>
<p>如果你习惯用 Git 管理内容，推荐把仓库连到 Pages：</p>
<ol>
  <li>在 GitHub 新建仓库并推上站点文件；</li>
  <li>Cloudflare Pages 里选择 <strong>Connect to Git</strong>，授权并选中仓库；</li>
  <li>纯静态站不需要构建命令，<strong>Build command</strong> 留空，<strong>Build output directory</strong> 填站点文件夹（如果文件在仓库根目录，填 <code>/</code> 或 <code>.</code>）；</li>
  <li>保存后每次 <code>git push</code>，Cloudflare 都会自动生成一份新部署，还能为每个分支生成预览地址。</li>
</ol>

<h2>绑定自己的域名</h2>
<p>在项目的 <strong>Custom domains</strong> 里添加域名。如果域名已经托管在 Cloudflare，系统会自动创建解析记录并签发证书；如果域名在其他服务商，按提示添加一条 CNAME 记录指向 <code>项目名.pages.dev</code>，等待生效即可。证书通常几分钟内自动签好，记得把访问方式设为 <strong>Always Use HTTPS</strong>。</p>

<h2>几个容易踩的坑</h2>
<ul>
  <li><strong>入口文件名不对：</strong>首页必须叫 <code>index.html</code>，而且全小写；</li>
  <li><strong>链接用了绝对路径：</strong>如果以后可能部署到子目录，站内链接最好统一用相对路径或由模板生成；</li>
  <li><strong>文件大小写不一致：</strong>本地 Windows 不区分大小写，云端区分，<code>Logo.PNG</code> 和 <code>logo.png</code> 是两个文件；</li>
  <li><strong>以为免费等于永久：</strong>免费套餐条款随时可能调整，重要内容记得在本地和 GitHub 各留一份。</li>
</ul>

<h2>最后一步：让搜索引擎找到你</h2>
<p>上线后在站点根目录放一个 <code>robots.txt</code> 允许抓取，再准备一份 <code>sitemap.xml</code> 提交到搜索引擎站长平台。内容站真正值钱的是持续更新和原创，工具只是帮你把门槛降下来。</p>
