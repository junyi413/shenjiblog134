/* ==========================================================================
   神机 · SHENJI 博客 — 交互脚本
   无外部依赖，所有功能在浏览器本地完成
   ========================================================================== */
(function () {
  'use strict';

  var doc = document;
  var root = (doc.body && doc.body.getAttribute('data-root')) || '';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(id) { return doc.getElementById(id); }
  function $all(sel, ctx) { return [].slice.call((ctx || doc).querySelectorAll(sel)); }

  /* ---------- 头部滚动状态 ---------- */
  var header = $('siteHeader');
  function updateHeader() {
    if (header) header.classList.toggle('is-scrolled', (window.scrollY || 0) > 6);
  }

  /* ---------- 移动端导航 ---------- */
  var nav = $('primaryNav');
  var navToggle = $('navToggle');
  function closeNav() {
    if (!nav) return;
    nav.classList.remove('open');
    if (navToggle) navToggle.setAttribute('aria-expanded', 'false');
  }
  if (nav && navToggle) {
    navToggle.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = nav.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    doc.addEventListener('click', function (e) {
      if (!nav.classList.contains('open')) return;
      if (!nav.contains(e.target) && !navToggle.contains(e.target)) closeNav();
    });
  }

  /* ---------- 提示条 & 复制 ---------- */
  var toastEl = $('toast');
  var toastTimer = null;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }
  function fallbackCopy(text, okMsg) {
    var ta = doc.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    doc.body.appendChild(ta);
    ta.select();
    try {
      doc.execCommand('copy');
      toast(okMsg || ('已复制：' + text));
    } catch (err) {
      toast('复制失败，请手动复制');
    }
    doc.body.removeChild(ta);
  }
  function copyText(text, okMsg) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(
        function () { toast(okMsg || ('已复制：' + text)); },
        function () { fallbackCopy(text, okMsg); }
      );
    } else {
      fallbackCopy(text, okMsg);
    }
  }
  doc.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-copy]') : null;
    if (!el) return;
    e.preventDefault();
    copyText(el.getAttribute('data-copy'), el.getAttribute('data-copy-msg') || undefined);
  });

  /* ---------- 站内搜索 ---------- */
  var posts = Array.isArray(window.SITE_POSTS) ? window.SITE_POSTS : [];
  var searchOverlay = $('searchOverlay');
  var searchInput = $('searchInput');
  var searchResults = $('searchResults');
  var searchOpenBtn = $('searchOpen');
  var searchCloseBtn = $('searchClose');
  var searchTotal = $('searchTotal');
  var activeIndex = -1;
  if (searchTotal) searchTotal.textContent = String(posts.length);

  function searchItemHtml(p) {
    return '<a class="sr-item" href="' + root + esc(p.u) + '">' +
      '<span class="sr-top"><span class="sr-cat">' + esc(p.cn) + '</span><span>' + esc(p.d) + '</span></span>' +
      '<span class="sr-title">' + esc(p.t) + '</span>' +
      '<span class="sr-excerpt">' + esc(p.e) + '</span></a>';
  }
  function renderSearch(q) {
    if (!searchResults) return;
    activeIndex = -1;
    q = String(q || '').trim().toLowerCase();
    if (!q) {
      var seen = {};
      var catHtml = '';
      posts.forEach(function (p) { if (!seen[p.c]) seen[p.c] = p.cn; });
      Object.keys(seen).forEach(function (id) {
        catHtml += '<a class="sr-item" href="' + root + 'category/' + esc(id) + '.html">' +
          '<span class="sr-top"><span class="sr-cat">板块</span></span>' +
          '<span class="sr-title">' + esc(seen[id]) + '</span></a>';
      });
      searchResults.innerHTML = '<div class="sr-group">内容板块</div>' + catHtml +
        '<div class="sr-group">最近更新</div>' + posts.slice(0, 4).map(searchItemHtml).join('');
      return;
    }
    var terms = q.split(/\s+/).filter(Boolean);
    var list = posts.filter(function (p) {
      var hay = [p.t, p.e, p.cn, (p.g || []).join(' ')].join(' ').toLowerCase();
      return terms.every(function (t) { return hay.indexOf(t) !== -1; });
    });
    if (!list.length) {
      searchResults.innerHTML = '<div class="sr-empty">没有找到与「<b>' + esc(q) + '</b>」相关的文章。<br>换个关键词试试，或者去 <a class="more-link" href="' + root + 'archive.html">全部文章</a> 里翻翻。</div>';
      return;
    }
    searchResults.innerHTML = '<div class="sr-group">找到 ' + list.length + ' 篇相关文章</div>' + list.map(searchItemHtml).join('');
  }
  function openSearch() {
    if (!searchOverlay) return;
    closeNav();
    searchOverlay.hidden = false;
    doc.documentElement.style.overflow = 'hidden';
    if (searchInput) {
      searchInput.value = '';
      renderSearch('');
      setTimeout(function () { searchInput.focus(); }, 30);
    }
  }
  function closeSearch() {
    if (!searchOverlay) return;
    searchOverlay.hidden = true;
    doc.documentElement.style.overflow = '';
  }
  if (searchOpenBtn) searchOpenBtn.addEventListener('click', openSearch);
  if (searchCloseBtn) searchCloseBtn.addEventListener('click', closeSearch);
  if (searchOverlay) {
    searchOverlay.addEventListener('click', function (e) {
      if (e.target === searchOverlay) closeSearch();
    });
  }
  if (searchInput) {
    searchInput.addEventListener('input', function () { renderSearch(searchInput.value); });
  }
  doc.addEventListener('click', function (e) {
    var opener = e.target.closest ? e.target.closest('[data-open-search]') : null;
    if (opener) { e.preventDefault(); openSearch(); }
  });

  /* ---------- 键盘：/ 打开搜索，Esc 关闭，上下选择结果 ---------- */
  doc.addEventListener('keydown', function (e) {
    var tag = ((e.target && e.target.tagName) || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea' || (e.target && e.target.isContentEditable);
    var isOpen = searchOverlay && !searchOverlay.hidden;
    if (e.key === 'Escape') {
      if (isOpen) { e.preventDefault(); closeSearch(); }
      closeNav();
      return;
    }
    if (!isOpen) {
      if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        openSearch();
      }
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      var items = $all('.sr-item', searchResults);
      if (!items.length) return;
      e.preventDefault();
      if (activeIndex < 0) activeIndex = e.key === 'ArrowDown' ? 0 : items.length - 1;
      else activeIndex = (activeIndex + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach(function (it, i) { it.classList.toggle('is-active', i === activeIndex); });
      items[activeIndex].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      var items2 = $all('.sr-item', searchResults);
      if (items2[activeIndex]) { e.preventDefault(); items2[activeIndex].click(); }
    }
  });

  /* ---------- 今日一签（按日期轮换） ---------- */
  var ORACLE = [
    { s: '☰', name: '乾', theme: '天行健', quote: '“潜龙勿用，见龙在田。”', text: '时机未到时先把根扎深，机会出现时再稳稳出手。今天适合学习与蓄力。' },
    { s: '☷', name: '坤', theme: '地势坤', quote: '“厚德载物。”', text: '先接住，再消化。对人对事多一点耐心，很多事会自己顺过来。' },
    { s: '☳', name: '震', theme: '雷动', quote: '“震来虩虩，笑言哑哑。”', text: '突发消息先别慌。看清再动，惊吓过后往往并无大碍。' },
    { s: '☴', name: '巽', theme: '风行', quote: '“随风巽，君子以申命行事。”', text: '像风一样绕开硬碰硬。今天适合沟通、协商与循序渐进。' },
    { s: '☵', name: '坎', theme: '水流', quote: '“习坎，有孚维心亨。”', text: '遇到反复别急着否定自己。守住节奏，一步一步过。' },
    { s: '☲', name: '离', theme: '火明', quote: '“明两作，离。”', text: '把光照在自己身上。今天适合展示成果、整理思路，把话说清楚。' },
    { s: '☶', name: '艮', theme: '山止', quote: '“艮其背，不获其身。”', text: '该停就停。少刷一会儿手机，给脑子留一点空白。' },
    { s: '☱', name: '兑', theme: '泽悦', quote: '“丽泽兑，君子以朋友讲习。”', text: '和朋友聊聊天。好点子常常是聊出来的，今天适合交流与分享。' }
  ];
  var oracleCard = $('oracleCard');
  if (oracleCard) {
    var now = new Date();
    var dayNum = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
    var o = ORACLE[((dayNum % ORACLE.length) + ORACLE.length) % ORACLE.length];
    var dateStr = now.getFullYear() + ' 年 ' + (now.getMonth() + 1) + ' 月 ' + now.getDate() + ' 日';
    oracleCard.innerHTML =
      '<div class="oracle-symbol" aria-hidden="true">' + o.s + '</div>' +
      '<div class="oracle-info">' +
        '<small>' + esc(o.name) + ' 卦 · 今日提醒</small>' +
        '<div class="oracle-name">' + esc(o.name) + '为' + ({ '乾': '天', '坤': '地', '震': '雷', '巽': '风', '坎': '水', '离': '火', '艮': '山', '兑': '泽' }[o.name] || '象') + ' · ' + esc(o.theme) + '</div>' +
        '<div class="oracle-quote">' + esc(o.quote) + '</div>' +
        '<p class="oracle-text">' + esc(o.text) + '</p>' +
        '<div class="oracle-date">' + dateStr + ' · 每日 0 点轮换</div>' +
      '</div>';
  }

  /* ---------- GitHub 本周新星 ---------- */
  var GH_FALLBACK = [
    { full_name: 'ollama/ollama', html_url: 'https://github.com/ollama/ollama', description: '在本地一键运行各类大语言模型的工具。', language: 'Go' },
    { full_name: 'langgenius/dify', html_url: 'https://github.com/langgenius/dify', description: '开源的大模型应用与智能体开发平台。', language: 'TypeScript' },
    { full_name: 'n8n-io/n8n', html_url: 'https://github.com/n8n-io/n8n', description: '可视化工作流自动化工具，支持大量应用集成。', language: 'TypeScript' },
    { full_name: 'open-webui/open-webui', html_url: 'https://github.com/open-webui/open-webui', description: '界面友好的自托管 AI 对话与知识库前端。', language: 'Svelte' },
    { full_name: 'microsoft/markitdown', html_url: 'https://github.com/microsoft/markitdown', description: '把各类文档转换为 Markdown 的 Python 工具。', language: 'Python' },
    { full_name: 'supabase/supabase', html_url: 'https://github.com/supabase/supabase', description: '基于 Postgres 的开源后端与数据库平台。', language: 'TypeScript' }
  ];
  var LANG_COLORS = {
    JavaScript: '#f1e05a', TypeScript: '#3178c6', Python: '#3572A5', Go: '#00ADD8', Rust: '#dea584',
    Java: '#b07219', 'C++': '#f34b7d', C: '#555555', 'C#': '#178600', Shell: '#89e051', HTML: '#e34c26',
    CSS: '#563d7c', Vue: '#41b883', Svelte: '#ff3e00', Ruby: '#701516', PHP: '#4F5D95', Kotlin: '#A97BFF',
    Swift: '#F05138', Dart: '#00B4AB', 'Jupyter Notebook': '#DA5B0B', MDX: '#fcb32c'
  };
  var GH_CACHE_KEY = 'shenji_gh_v1';
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function fmtStars(n) {
    n = Number(n) || 0;
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return String(n);
  }
  function ghItemHtml(repo, i) {
    var lang = repo.language || '其他';
    var color = LANG_COLORS[lang] || '#8b8b8b';
    var stars = (typeof repo.stargazers_count === 'number')
      ? '<span class="gh-stat">★ ' + fmtStars(repo.stargazers_count) + '</span>' : '';
    var desc = repo.description || '暂无简介';
    return '<li class="gh-item">' +
      '<span class="gh-rank">' + (i < 9 ? '0' : '') + (i + 1) + '</span>' +
      '<div class="gh-main">' +
        '<a class="gh-name" href="' + esc(repo.html_url) + '" target="_blank" rel="noopener">' + esc(repo.full_name) + '</a>' +
        '<p class="gh-desc">' + esc(desc) + '</p>' +
        '<div class="gh-meta">' +
          '<span class="gh-lang"><i style="--lang:' + color + '"></i>' + esc(lang) + '</span>' +
          stars +
        '</div>' +
      '</div></li>';
  }
  function renderGithub(items, isFallback) {
    $all('[data-gh-board]').forEach(function (board) {
      var limit = parseInt(board.getAttribute('data-limit') || '12', 10);
      var html = isFallback ? '<li class="gh-fallback-note">GitHub 接口暂时无法访问（可能触发频率限制或网络受限），以下为编辑精选的常用开源项目，点击可直达仓库。</li>' : '';
      html += items.slice(0, limit).map(ghItemHtml).join('');
      board.innerHTML = html;
    });
    $all('[data-gh-note]').forEach(function (n) {
      n.textContent = isFallback
        ? '实时接口暂不可用 · 当前显示编辑精选'
        : ('近 7 天新建仓库按 Star 排序 · 更新于 ' + new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }));
    });
    $all('[data-gh-refresh]').forEach(function (b) { b.classList.remove('is-loading'); });
  }
  function loadGithub(force) {
    var boards = $all('[data-gh-board]');
    if (!boards.length) return;
    if (!force) {
      try {
        var cached = JSON.parse(sessionStorage.getItem(GH_CACHE_KEY) || 'null');
        if (cached && cached.t && (Date.now() - cached.t) < 10 * 60 * 1000 && Array.isArray(cached.items) && cached.items.length) {
          renderGithub(cached.items, false);
          return;
        }
      } catch (err) { /* ignore */ }
    }
    boards.forEach(function (b) { b.innerHTML = '<li class="gh-loading">正在获取 GitHub 本周新星…</li>'; });
    $all('[data-gh-refresh]').forEach(function (b) { b.classList.add('is-loading'); });

    var d = new Date(Date.now() - 7 * 86400000);
    var since = d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
    var url = 'https://api.github.com/search/repositories?q=created:%3E' + since + '&sort=stars&order=desc&per_page=12';
    var ctrl = window.AbortController ? new AbortController() : null;
    var timedOut = false;
    var timer = setTimeout(function () { timedOut = true; if (ctrl) ctrl.abort(); }, 5000);

    fetch(url, { headers: { 'Accept': 'application/vnd.github+json' }, signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        clearTimeout(timer);
        var raw = (data && Array.isArray(data.items) ? data.items : []);
        // 简单的内容过滤：跳过描述为空或含明显不适宜词的仓库，保持榜单干净
        var BLOCK = /(^|[^a-z])(nsfw|porn|porno|sex|sexual|xxx|hentai|onlyfans|escort|casino|gambling|betting|keygen)([^a-z]|$)/i;
        var items = raw.filter(function (r) {
          var text = String(r.full_name || '') + ' ' + String(r.description || '');
          if (!String(r.description || '').trim()) return false;
          return !BLOCK.test(text.toLowerCase());
        }).slice(0, 12);
        if (!items.length) throw new Error('empty');
        try { sessionStorage.setItem(GH_CACHE_KEY, JSON.stringify({ t: Date.now(), items: items })); } catch (err) { /* ignore */ }
        renderGithub(items, false);
      })
      .catch(function () {
        clearTimeout(timer);
        renderGithub(GH_FALLBACK, true);
      });
  }
  doc.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-gh-refresh]') : null;
    if (btn) loadGithub(true);
  });
  loadGithub(false);

  /* ---------- 全部文章筛选 ---------- */
  var archiveFilter = $('archiveFilter');
  if (archiveFilter) {
    var filterBtns = $all('[data-filter]', archiveFilter);
    var archiveCards = $all('#archiveGrid .post-card');
    var filterStatus = $('filterStatus');
    var archiveEmpty = $('archiveEmpty');
    filterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var f = btn.getAttribute('data-filter');
        filterBtns.forEach(function (b) { b.classList.toggle('active', b === btn); });
        var shown = 0;
        archiveCards.forEach(function (card) {
          var ok = (f === 'all' || card.getAttribute('data-cat') === f);
          card.classList.toggle('is-hidden', !ok);
          if (ok) { card.classList.add('in'); shown++; }
        });
        if (filterStatus) filterStatus.textContent = (f === 'all') ? ('共 ' + archiveCards.length + ' 篇文章') : ('筛选结果：' + shown + ' 篇文章');
        if (archiveEmpty) archiveEmpty.hidden = shown !== 0;
      });
    });
  }

  /* ---------- 文章目录 TOC ---------- */
  var postContent = $('postContent');
  var toc = $('toc');
  var tocBox = $('tocBox');
  if (postContent && toc) {
    var heads = $all('h2, h3', postContent);
    if (!heads.length) {
      if (tocBox) tocBox.classList.add('is-empty');
    } else {
      var tocHtml = '';
      heads.forEach(function (h, i) {
        h.id = 'sec-' + (i + 1);
        tocHtml += '<a href="#' + h.id + '"' + (h.tagName === 'H3' ? ' class="toc-h3"' : '') + '>' + esc(h.textContent) + '</a>';
      });
      toc.innerHTML = tocHtml;
      var tocLinks = $all('a', toc);
      if ('IntersectionObserver' in window) {
        var spy = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) {
            if (!en.isIntersecting) return;
            tocLinks.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id); });
          });
        }, { rootMargin: '-90px 0px -68% 0px', threshold: 0 });
        heads.forEach(function (h) { spy.observe(h); });
      }
    }
  }

  /* ---------- 回到顶部 & 阅读进度 ---------- */
  var backTop = $('backTop');
  var progress = $('readingProgress');
  function onScroll() {
    var y = window.scrollY || doc.documentElement.scrollTop || 0;
    updateHeader();
    if (backTop) backTop.classList.toggle('show', y > 620);
    if (progress && postContent) {
      var rect = postContent.getBoundingClientRect();
      var startAbs = rect.top + y;
      var pct = (y + 150 - startAbs) / Math.max(1, rect.height);
      pct = Math.max(0, Math.min(1, pct));
      progress.style.width = (pct * 100).toFixed(2) + '%';
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();
  if (backTop) {
    backTop.addEventListener('click', function () {
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (err) { window.scrollTo(0, 0); }
    });
  }

  /* ---------- 滚动出现动画 ---------- */
  var reveals = $all('.reveal');
  if ('IntersectionObserver' in window && reveals.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('in');
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    reveals.forEach(function (el) { io.observe(el); });
    // 首屏元素立即显示，避免等待
    setTimeout(function () {
      reveals.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight * 0.95 && r.bottom > 0) el.classList.add('in');
      });
    }, 60);
  } else {
    reveals.forEach(function (el) { el.classList.add('in'); });
  }
})();
