---
title: "免费后端与小服务盘点：数据库、存储与接口"
category: "resources"
date: "2026-12-28"
read: "7 分钟"
tags: ["免费额度","后端","开发者资源"]
excerpt: "个人项目和练手不需要一上来就买服务器。数据库、文件存储、轻量接口都有明确免费额度的小服务，整理常见选项和各自要注意的限制。"
---

<p class="lead">做个人项目时，前端页面可以纯静态，但一旦需要存数据、登录或传文件，就绕不开后端服务。好在多数平台对个人开发者都有免费额度，练手和小型站点足够。下面按用途整理常见选项，具体额度以各站点当前说明为准。</p>

<h2>一、数据库</h2>
<ul>
  <li><strong>Supabase：</strong>提供 Postgres 数据库、存储和登录认证，免费项目有容量与休眠策略。</li>
  <li><strong>Neon：</strong>Serverless Postgres，按存储和计算时间计费，分支功能适合做实验。</li>
  <li><strong>Cloudflare D1 / KV：</strong>轻量数据库与键值存储，配合 Workers 写小接口和短链接，有每日请求上限。</li>
</ul>

<h2>二、存储与托管</h2>
<ul>
  <li>静态站点可放在 Cloudflare Pages、Netlify、GitHub Pages，见 <a href="free-dev-resources.html">开发者免费资源清单</a>；</li>
  <li>文件存储按需选用平台提供的对象存储，免费额度通常有体积和请求次数限制；</li>
  <li>练手项目先别把唯一一份数据放在免费服务上，定期导出备份。</li>
</ul>

<h2>三、选型三个原则</h2>
<ol>
  <li><strong>先看条款：</strong>免费额度是否限非商用、是否限流量，商用前再核对授权；</li>
  <li><strong>数据留一手：</strong>免费服务可能休眠或调整策略，数据库和配置要能导出；</li>
  <li><strong>别囤服务：</strong>每个平台注册一堆结果全都吃灰，选两三个真正用起来的即可。</li>
</ol>
<div class="callout warn"><strong>提醒：</strong>免费额度会随时间调整，开通前看一眼官方定价页，并设置用量提醒；不要在免费服务上存放不可恢复的重要数据。</div>
