---
title: "不花冤枉钱的开发者免费资源清单（2026 版）"
category: "resources"
date: "2026-12-27"
read: "7 分钟"
tags: ["免费额度","云服务","效率"]
excerpt: "托管、数据库、设计、文档、学习……整理一份我自己在用的免费资源清单，每一项都注明免费额度和容易忽略的限制。"
---

<p class="lead">做独立开发或者个人项目，最怕的不是不会写代码，而是账单突然出现。下面这份清单只收录<strong>有明确免费额度、个人使用足够</strong>的服务，并且把限制写在旁边，方便你按需选择。</p>

<h2>托管与部署</h2>
<table>
  <thead><tr><th>服务</th><th>免费能做什么</th><th>要注意什么</th></tr></thead>
  <tbody>
    <tr><td>Cloudflare Pages</td><td>静态站托管、HTTPS、自定义域名、Git 自动部署</td><td>不绑卡；高级功能与 Functions 调用额度另算</td></tr>
    <tr><td>GitHub Pages</td><td>每个仓库一个静态站，支持自定义域名</td><td>仓库公开；建议开启 HTTPS；有每月软性流量限制</td></tr>
    <tr><td>Vercel / Netlify</td><td>前端项目托管与预览部署</td><td>免费额度按账户计算，商用前看清条款</td></tr>
    <tr><td>Render</td><td>可跑简单后端服务</td><td>免费实例会休眠，首次访问需要等待唤醒</td></tr>
  </tbody>
</table>

<h2>后端与数据库</h2>
<ul>
  <li><strong>Supabase</strong>：提供 Postgres 数据库、存储、登录认证，免费项目有容量和休眠策略，适合练手和小型项目。</li>
  <li><strong>Neon</strong>：Serverless Postgres，免费额度按存储和计算时间计算，分支功能很适合做实验。</li>
  <li><strong>Cloudflare Workers / KV / D1</strong>：适合写轻量接口、定时任务和短链接，免费计划每天有请求次数上限。</li>
  <li><strong>GitHub</strong>：私有仓库、Issues、Actions 每月免费额度，用来存代码和自动构建都够用。</li>
</ul>
<div class="callout warn"><strong>提醒：</strong>所有「免费额度」都会变。开通前先看一眼官方的定价页，并设置用量提醒或预算上限，不要把唯一一份数据放在任何免费服务上。</div>

<h2>设计与素材</h2>
<ul>
  <li><strong>Figma</strong>：免费版可建 3 个协作设计文件，做网页原型、封面排版足够。</li>
  <li><strong>Excalidraw</strong>：手绘风白板，画架构图、流程图很快，支持离线使用。</li>
  <li><strong>Canva 免费版</strong>：模板多，适合快速出封面和社交配图；留意免费素材标记。</li>
  <li><strong>Iconify / Lucide</strong>：开源图标集合，网页里可直接按需引入。</li>
  <li><strong>Squoosh / TinyPNG</strong>：在线上压缩图片，减少页面体积。</li>
</ul>

<h2>笔记与知识管理</h2>
<ul>
  <li><strong>Obsidian</strong>：个人使用免费，本地 Markdown 文件，插件生态丰富；同步需自己解决。</li>
  <li><strong>Notion 免费版</strong>：个人计划不限页面数，上传文件有大小限制，适合做选题库。</li>
  <li><strong>Excalidraw + GitHub</strong>：把笔记直接写成 Markdown 放进仓库，换设备也不丢。</li>
</ul>

<h2>学习资源</h2>
<ul>
  <li><strong>MDN Web Docs</strong>：前端查文档的首选，权威且持续更新。</li>
  <li><strong>freeCodeCamp</strong>：免费编程课程与练习项目，完成后可拿证书。</li>
  <li><strong>CS50</strong>：哈佛公开课，讲计算机思维非常扎实，配有中文字幕。</li>
  <li><strong>菜鸟教程 / 廖雪峰教程</strong>：中文入门查阅方便，深入内容仍建议看官方文档。</li>
</ul>

<h2>使用免费资源的三个习惯</h2>
<ol>
  <li><strong>先看条款再看教程：</strong>很多「免费」只针对非商用或个人计划，商用要另选方案。</li>
  <li><strong>数据留一手：</strong>定期导出数据库、备份仓库，免费服务说停就停并不罕见。</li>
  <li><strong>别囤服务：</strong>每个平台注册一个账号结果全都吃灰，选两三个真正用起来的就够了。</li>
</ol>
