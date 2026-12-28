---
title: "零成本上线：用 GitHub Pages 搭一个自己的博客"
category: "tutorials"
date: "2026-12-18"
read: "8 分钟"
tags: ["GitHub Pages","博客","新手教程"]
excerpt: "只需要一个 GitHub 账号，就能免费托管自己的静态博客。从建仓库、传文件到开启 HTTPS，把每一步都拆开讲清楚。"
---

<p class="lead">如果说 Cloudflare Pages 适合「直接上传文件」，那 GitHub Pages 的优势在于：代码和网站放在同一个仓库里，改完推送就自动更新，还能顺手用 Git 记录每一次修改。整个流程完全免费，不需要绑定任何支付方式。</p>

<h2>第一步：注册并新建仓库</h2>
<p>登录 GitHub，点击右上角 <strong>+</strong> → <strong>New repository</strong>。仓库名有一个硬性要求：</p>
<ul>
  <li>如果你想用 <code>用户名.github.io</code> 作为域名，仓库名必须<strong>完全等于</strong> <code>用户名.github.io</code>；</li>
  <li>如果是普通项目仓库，名字随意，网址会变成 <code>用户名.github.io/仓库名/</code>。</li>
</ul>
<p>可见性选择 <strong>Public</strong>，勾选 <strong>Add a README file</strong>，然后创建。</p>

<h2>第二步：把网站文件传上去</h2>
<p>先在本地把网站做好，至少包含一个 <code>index.html</code>。上传有两种方式：</p>
<ol>
  <li><strong>网页上传：</strong>进入仓库，点 <strong>Add file</strong> → <strong>Upload files</strong>，把文件拖进去，在下方填写说明后点 <strong>Commit changes</strong>；</li>
  <li><strong>命令行推送：</strong>适合文件多、需要经常更新的情况。</li>
</ol>
<pre><code>git clone https://github.com/你的用户名/用户名.github.io.git
cd 用户名.github.io
# 把网站文件复制进来
git add .
git commit -m "first deploy"
git push</code></pre>
<div class="callout"><strong>注意：</strong>网页上传单个文件有大小限制，图片多的话建议压缩后再传，或者用 Git 客户端推送。</div>

<h2>第三步：开启 Pages</h2>
<ol>
  <li>进入仓库的 <strong>Settings</strong> → 左侧 <strong>Pages</strong>；</li>
  <li>在 <strong>Build and deployment</strong> 下，Source 选择 <strong>Deploy from a branch</strong>；</li>
  <li>Branch 选 <code>main</code>（或 <code>master</code>），目录选 <code>/ (root)</code>，点击 <strong>Save</strong>；</li>
  <li>等待一两分钟刷新页面，顶部会出现访问地址。首次发布可能需要几分钟到十几分钟。</li>
</ol>

<h2>第四步：绑定自己的域名（可选）</h2>
<ol>
  <li>在仓库根目录新建一个名为 <code>CNAME</code> 的文件，内容只写一行域名，例如 <code>blog.example.com</code>；</li>
  <li>到域名服务商处添加解析：<code>CNAME</code> 记录指向 <code>用户名.github.io</code>；根域名则按 GitHub 文档添加 A 记录；</li>
  <li>回到 Settings → Pages，填写 <strong>Custom domain</strong> 并保存，等证书签发后勾选 <strong>Enforce HTTPS</strong>。</li>
</ol>

<h2>第五步：以后怎么更新</h2>
<p>只需要修改文件并提交到发布分支，Pages 会自动重新构建。注意 Pages 使用的是<strong>已提交到仓库的内容</strong>，仅改本地文件不推送是不会生效的。建议每次大改之前先打一个标签或开分支，出问题方便回退。</p>

<h2>需要知道的限制</h2>
<ul>
  <li>只支持静态内容，不能跑 PHP、Python 之类的后端；需要动态功能可以配合 Cloudflare Workers 或第三方服务；</li>
  <li>站点与仓库有体积建议上限，图片建议压缩，大文件不要直接塞进仓库；</li>
  <li>公开仓库的 Pages 站点对所有人可见，不要上传密钥、隐私资料；</li>
  <li>具体配额与政策以 GitHub 官方文档为准。</li>
</ul>

<h2>小结</h2>
<p>GitHub Pages 最大的好处是省心：不用管服务器、不用续费，还能顺便学会 Git。如果你的内容主要以 HTML 或 Markdown 生成，它是一个很稳的起点；哪天访问量大了或者国内访问需要优化，再把同一份文件搬到 Cloudflare Pages 或自己的服务器上，几乎不用改代码。</p>
