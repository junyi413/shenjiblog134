---
title: "开源许可证速查：MIT、Apache-2.0、GPL 到底怎么选"
category: "github"
date: "2026-12-20"
read: "7 分钟"
tags: ["开源协议","版权","GitHub"]
excerpt: "MIT、Apache-2.0、BSD、GPL、AGPL、MPL……名字都认识，用起来却拿不准。用一张速查表加四句话，帮你搞懂常用开源许可证的边界。"
---

<p class="lead">经常有人问：GitHub 上的项目能不能拿来放到自己网站里？能不能改一改商用？答案基本都写在仓库根目录那个叫 <code>LICENSE</code> 的文件里。下面用尽量短的话，把最常见的几种许可证梳理清楚。</p>

<h2>一张速查表</h2>
<table>
  <thead><tr><th>许可证</th><th>一句话理解</th><th>能闭源商用吗</th></tr></thead>
  <tbody>
    <tr><td>MIT</td><td>保留版权声明和许可声明，其余随便用</td><td>可以</td></tr>
    <tr><td>BSD-3-Clause</td><td>和 MIT 类似，多一条「不能用作者名义背书」</td><td>可以</td></tr>
    <tr><td>Apache-2.0</td><td>宽松协议，额外写明专利授权和修改说明</td><td>可以</td></tr>
    <tr><td>MPL-2.0</td><td>文件级左版权：改到的文件要开源，其余可闭源</td><td>可以，需遵守文件级义务</td></tr>
    <tr><td>LGPL</td><td>库可以闭源调用，但对库本身的修改要开源</td><td>可以，动态链接更稳妥</td></tr>
    <tr><td>GPL</td><td>传染式：分发衍生作品时整体都要以 GPL 开源</td><td>代码须开源，可收费</td></tr>
    <tr><td>AGPL</td><td>在 GPL 基础上，提供网络服务也算分发</td><td>网络服务也须开源</td></tr>
    <tr><td>Unlicense / CC0</td><td>放弃版权，进入公有领域</td><td>可以</td></tr>
  </tbody>
</table>
<p>以上只是帮助理解的简化说法，具体义务以许可证原文为准。</p>

<h2>选许可证前先问自己四个问题</h2>
<ol>
  <li><strong>我希望别人能商用吗？</strong>想越多人用越好，选 MIT 或 Apache-2.0；不想被大公司白嫖，考虑 GPL 或 AGPL。</li>
  <li><strong>我在意专利吗？</strong>涉及专利的项目，Apache-2.0 的专利条款更清晰。</li>
  <li><strong>我是做库还是做完整应用？</strong>库用 MIT / Apache-2.0 对使用者最友好；完整应用想保证衍生品继续开源，可以用 GPL。</li>
  <li><strong>这是网络服务吗？</strong>不希望别人拿你的代码部署服务还不开源，AGPL 是为此设计的。</li>
</ol>

<h2>三个常见误区</h2>
<ul>
  <li><strong>仓库里没写 LICENSE ≠ 可以随便用。</strong>没有许可证意味着默认保留所有权利，严格来说连复制都不被允许。</li>
  <li><strong>「开源」不等于「放弃版权」。</strong>几乎所有开源许可证都要求保留原作者的版权声明，不能把别人的代码说成自己从零写的。</li>
  <li><strong>改了一点就不算衍生作品？</strong>是否构成衍生作品看的是表达上的实质性相似，不是改了多少行。拿不准就老老实实遵守原协议，或者换一个许可更宽松的替代品。</li>
</ul>

<h2>给内容站作者的一点提醒</h2>
<p>除了代码，GitHub 上的 README、图片、教程文字同样受版权保护。搬运到自己的博客之前，先看仓库是否给了明确授权；没有授权就只做介绍和链接，引用少量内容并注明出处。更稳妥的做法永远是自己重新写一遍。</p>
<div class="callout"><strong>免责声明：</strong>本文是科普整理，不构成法律意见。涉及商业发行或侵权纠纷，请咨询专业律师。</div>
