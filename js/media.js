/* =========================================================
   字卡传讯 · 一起看电视 & 一起听歌
   ========================================================= */
(function () {
  'use strict';

  const Z = window.ZMK;
  const $ = Z.$, $$ = Z.$$, esc = Z.esc;
  const S = function () { return Z.state; };

  function isScreenVisible(name) {
    const el = $('[data-screen="' + name + '"]');
    return !!(el && el.classList.contains('active'));
  }

  /* =====================================================
     一起看电视
     ===================================================== */
  const watchState = { key: '', timer: null, filter: 'all' };

  function W() {
    if (!S().watch || typeof S().watch !== 'object') S().watch = { items: [], current: -1, comments: [] };
    if (!Array.isArray(S().watch.items)) S().watch.items = [];
    if (!Array.isArray(S().watch.comments)) S().watch.comments = [];
    if (typeof S().watch.current !== 'number') S().watch.current = -1;
    return S().watch;
  }

  function groupKeyOf(item) {
    if (item.sid) return 'sid:' + item.sid;
    if (item.season) return 'ss:' + item.season;
    if (item.bvid) return 'bv:' + item.bvid;
    if (item.aid) return 'av:' + item.aid;
    if (item.ep) return 'ep:' + item.ep;
    return 'other';
  }

  function groupLabelOf(item, count) {
    if (item.sid) return '合集 · sid ' + item.sid;
    if (item.season) return '番剧 · ' + String(item.season).toUpperCase() + ' · ' + count + ' 集';
    if (item.bvid) return (count > 1 ? '合集 · ' : '视频 · ') + item.bvid + (count > 1 ? ' · ' + count + ' 集' : '');
    if (item.aid) return '视频 · av' + item.aid;
    if (item.ep) return '番剧 · ' + String(item.ep).toUpperCase();
    return '视频';
  }

  function dedupeKey(item) {
    return [item.bvid || '', item.aid || '', item.ep || '', item.season || '', item.page || 1].join('|');
  }

  function parseWatchLine(raw) {
    let line = String(raw || '').trim();
    if (!line) return null;

    // 支持 “链接 | 自定义标题”
    let title = '';
    const bar = line.match(/^(.*?)\s*[|｜]\s*(.+)$/);
    if (bar && bar[1]) {
      line = bar[1].trim();
      title = bar[2].trim();
    }

    // 短链接无法展开
    if (/^(https?:\/\/)?b23\.tv\//i.test(line)) {
      return { error: 'b23.tv 短链接无法直接解析，请先在浏览器中打开，再复制地址栏里的完整链接。' };
    }

    let url = null;
    try {
      if (/^BV[0-9A-Za-z]{10}$/.test(line)) {
        url = new URL('https://www.bilibili.com/video/' + line);
      } else if (/^av\d+$/i.test(line)) {
        url = new URL('https://www.bilibili.com/video/' + line);
      } else {
        if (!/^https?:\/\//i.test(line)) line = 'https://' + line;
        url = new URL(line);
      }
    } catch (e) {
      return { error: '这不像一个 B 站链接。' };
    }

    const host = url.hostname.replace(/^www\./, '').replace(/^m\./, '');
    if (!/bilibili\.com$/i.test(host) && host !== 'bilibili.com') {
      return { error: '只支持 bilibili.com 的链接。' };
    }

    const path = decodeURIComponent(url.pathname);
    const q = url.searchParams;
    const p = Math.max(1, parseInt(q.get('p') || '1', 10) || 1);
    const sid = q.get('sid') || '';
    const seasonId = q.get('season_id') || '';

    // 合集管理页：没有可直接播放的视频
    const col = path.match(/\/channel\/collectiondetail$/i) || path.match(/\/collectiondetail$/i);
    if (col) {
      const sid2 = sid || q.get('sid');
      return {
        error: sid2
          ? '已识别为合集（sid=' + sid2 + '）。请再把合集中的具体视频链接粘贴进来（可一次多条），会自动归到一个合集里。'
          : '这是合集管理页。请粘贴合集中具体视频的链接。'
      };
    }

    let bvid = '';
    let aid = '';
    let ep = '';
    let season = seasonId;
    let page = p;

    const bvMatch = path.match(/\/video\/(BV[0-9A-Za-z]+)/);
    const avMatch = path.match(/\/video\/av(\d+)/i);
    const epMatch = path.match(/\/bangumi\/play\/ep(\d+)/i);
    const ssMatch = path.match(/\/bangumi\/play\/ss(\d+)/i);

    if (bvMatch) bvid = bvMatch[1];
    else if (avMatch) aid = avMatch[1];
    else if (epMatch) ep = epMatch[1];
    else if (ssMatch) season = ssMatch[1];
    else {
      return { error: '没有从链接里认出视频。支持 BV / av / 番剧 ep / ss / 合集链接。' };
    }

    const item = {
      id: Z.uid('w'),
      bvid: bvid,
      aid: aid,
      ep: ep,
      season: season,
      sid: sid,
      page: page,
      title: title || '',
      group: groupKeyOf({ bvid: bvid, aid: aid, ep: ep, season: season, sid: sid }),
      addedAt: Date.now()
    };
    return { item: item };
  }

  function defaultTitle(item) {
    if (item.title) return item.title;
    if (item.ep) return '番剧 · ' + String(item.ep).toUpperCase();
    if (item.season) return '番剧 · ' + String(item.season).toUpperCase();
    if (item.page > 1) return '第 ' + item.page + ' 集';
    return item.bvid || ('av' + item.aid);
  }

  function pageLabel(item) {
    if (item.ep) return 'EP';
    if (item.season && !item.bvid) return 'SS';
    if (item.page > 1) return 'P' + item.page;
    return 'P1';
  }

  function playerSrc(item) {
    const base = 'https://player.bilibili.com/player.html?';
    const extra = '&autoplay=1&danmaku=0&high_quality=1&as_wide=1';
    if (item.bvid) return base + 'bvid=' + encodeURIComponent(item.bvid) + '&page=' + (item.page || 1) + extra;
    if (item.aid) return base + 'aid=' + encodeURIComponent(item.aid) + '&page=' + (item.page || 1) + extra;
    if (item.ep) return base + 'ep_id=' + encodeURIComponent(item.ep) + extra;
    if (item.season) return base + 'season_id=' + encodeURIComponent(item.season) + extra;
    return '';
  }

  function originLink(item) {
    if (item.bvid) return 'https://www.bilibili.com/video/' + item.bvid + '?p=' + (item.page || 1);
    if (item.aid) return 'https://www.bilibili.com/video/av' + item.aid + '?p=' + (item.page || 1);
    if (item.ep) return 'https://www.bilibili.com/bangumi/play/ep' + item.ep;
    if (item.season) return 'https://www.bilibili.com/bangumi/play/ss' + item.season;
    return 'https://www.bilibili.com/';
  }

  function isFileProtocol() {
    return location.protocol === 'file:';
  }

  function renderWatchFeed() {
    const host = $('#watchFeed');
    if (!host) return;
    const list = W().comments;
    if (!list.length) {
      host.innerHTML = '<div class="feed-empty">' + esc(S().profile.char) + ' 坐到你旁边了。按下播放，等 TA 的第一句弹幕。</div>';
      return;
    }
    host.innerHTML = list.slice(-30).map(function (c) {
      return '<div class="feed-item">' +
        Z.avatar(c.who === 'me' ? 'user' : 'char', 'avatar-sm') +
        '<div class="feed-bubble' + (c.who === 'me' ? ' mine' : '') + '">' + esc(c.text) + '</div></div>';
    }).join('');
    host.scrollTop = host.scrollHeight;
  }

  function renderWatchEpisodes() {
    const host = $('#watchEpisodes');
    const groupHost = $('#watchGroups');
    if (!host) return;
    const items = W().items;
    const countEl = $('#watchCount');
    if (countEl) countEl.textContent = items.length + ' 集';

    if (!items.length) {
      if (groupHost) groupHost.innerHTML = '';
      host.innerHTML = '<div class="watch-empty">片单还是空的。<br>粘贴一个 B 站链接，或一次粘贴整个合集里的多条链接，之后随时挑着看。</div>';
      return;
    }

    const groups = [];
    const map = {};
    items.forEach(function (item, index) {
      const key = item.group || groupKeyOf(item);
      if (!map[key]) {
        map[key] = { key: key, items: [], first: item };
        groups.push(map[key]);
      }
      map[key].items.push({ item: item, index: index });
    });

    if (watchState.filter !== 'all' && !groups.some(function (g) { return g.key === watchState.filter; })) {
      watchState.filter = 'all';
    }

    if (groupHost) {
      groupHost.innerHTML = '<button class="watch-group-chip' + (watchState.filter === 'all' ? ' active' : '') + '" type="button" data-watch-group="all">全部 · ' + items.length + ' 集</button>' +
        groups.map(function (g) {
          return '<button class="watch-group-chip' + (watchState.filter === g.key ? ' active' : '') + '" type="button" data-watch-group="' + esc(g.key) + '">' +
            esc(groupLabelOf(g.first, g.items.length)) + '</button>';
        }).join('');
    }

    const shown = watchState.filter === 'all' ? groups : groups.filter(function (g) { return g.key === watchState.filter; });
    host.innerHTML = shown.map(function (g) {
      const label = groupLabelOf(g.first, g.items.length);
      return '<div class="ep-group-label">' + esc(label) + (g.items.length > 1 ? ' · 点一集开始' : '') + '</div>' + g.items.map(function (row) {
        const active = row.index === W().current;
        const sub = row.item.bvid ? (row.item.bvid + ' · ' + (row.item.page > 1 ? 'P' + row.item.page : 'P1')) : (row.item.ep ? 'ep' + row.item.ep : '合集内容');
        return '<div class="ep-row' + (active ? ' active' : '') + '" data-watch-play="' + row.index + '" role="button" tabindex="0">' +
          '<span class="ep-index">' + esc(pageLabel(row.item)) + '</span>' +
          '<span class="ep-info"><b>' + esc(defaultTitle(row.item)) + '</b><small>' + esc(sub) + '</small></span>' +
          '<button class="ep-del" type="button" data-watch-del="' + row.index + '" aria-label="移除">✕</button>' +
          '</div>';
      }).join('');
    }).join('');
  }

  function setPlayer(item, force) {
    const frame = $('#watchPlayer');
    const empty = $('#watchEmpty');
    if (!frame) return;
    const key = item ? (playerSrc(item) + '#' + item.id) : '';
    if (!force && watchState.key === key) return;
    watchState.key = key;
    const old = frame.querySelector('iframe');
    if (old) old.remove();
    if (!item) {
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;
    const iframe = document.createElement('iframe');
    iframe.src = playerSrc(item);
    iframe.setAttribute('allowfullscreen', 'true');
    iframe.setAttribute('allow', 'autoplay; fullscreen; picture-in-picture');
    iframe.setAttribute('scrolling', 'no');
    iframe.setAttribute('frameborder', '0');
    iframe.title = defaultTitle(item);
    frame.appendChild(iframe);
  }

  function renderWatch(force) {
    const items = W().items;
    let cur = W().current;
    if (items.length && (cur < 0 || cur >= items.length)) {
      cur = 0;
      W().current = 0;
      Z.save();
    }
    const item = items[cur] || null;

    const titleEl = $('#watchTitle');
    const metaEl = $('#watchMeta');
    if (titleEl) titleEl.textContent = item ? defaultTitle(item) : '还没有播放内容';
    if (metaEl) {
      if (!item) {
        metaEl.textContent = '支持 BV / av / 番剧 ep / 合集 sid';
      } else {
        const bits = [];
        if (item.bvid) bits.push(item.bvid);
        if (item.aid) bits.push('av' + item.aid);
        if (item.ep) bits.push('ep' + item.ep);
        if (item.page > 1) bits.push('P' + item.page);
        if (item.sid) bits.push('合集 sid ' + item.sid);
        metaEl.textContent = bits.join(' · ') || '正在播放';
      }
    }
    const open = $('#watchOpenLink');
    if (open) open.href = item ? originLink(item) : '#';

    setPlayer(item, force);

    const sub = $('#watchSub');
    if (sub) sub.textContent = items.length ? '放映厅 · ' + items.length + ' 集' : '放映厅';

    const note = $('#watchNote');
    if (note) {
      if (isFileProtocol()) {
        note.hidden = false;
        note.innerHTML = '当前是用 file:// 打开的。B 站播放器可能因为来源限制显示空白，<b>建议双击 start.bat 用本地服务器打开</b>（或者直接点右上角“原网页”去 B 站看）。';
      } else {
        note.hidden = true;
      }
    }

    renderWatchEpisodes();
    renderWatchFeed();
  }

  function watchPlay(index, force) {
    const items = W().items;
    if (!items.length) { openWatchAdd(); return; }
    if (index < 0) { Z.toast('已经是第一集了'); return; }
    if (index >= items.length) { Z.toast('后面还没有加入清单'); return; }
    W().current = index;
    Z.save();
    renderWatch(!!force);
    scheduleWatchLine(true);
  }

  function watchNext(delta) {
    const items = W().items;
    if (!items.length) { openWatchAdd(); return; }
    const cur = W().current < 0 ? 0 : W().current;
    const next = cur + delta;
    if (next < 0 || next >= items.length) {
      Z.toast(delta > 0 ? '已经是最后一集了' : '已经是第一集了');
      return;
    }
    watchPlay(next, true);
  }

  function watchDelete(index) {
    const items = W().items;
    if (index < 0 || index >= items.length) return;
    items.splice(index, 1);
    if (!items.length) W().current = -1;
    else if (W().current === index) W().current = Math.min(index, items.length - 1);
    else if (W().current > index) W().current--;
    Z.save();
    renderWatch(true);
    Z.toast('已从追剧清单移除');
  }

  function addWatchComment(who, text) {
    const list = W().comments;
    list.push({ who: who, text: text, ts: Date.now() });
    if (list.length > 80) list.splice(0, list.length - 80);
    Z.save();
    renderWatchFeed();
  }

  function scheduleWatchLine(first) {
    clearTimeout(watchState.timer);
    if (!isScreenVisible('watch')) return;
    if (!W().items.length) return;
    if (!S().settings.watchAuto) return;
    const delay = first ? Z.rand(10000, 18000) : Z.rand(28000, 52000);
    watchState.timer = setTimeout(function () {
      if (!isScreenVisible('watch') || !W().items.length) return;
      const card = Z.pickCard('watch');
      addWatchComment('char', Z.renderVars(card.text));
      scheduleWatchLine(false);
    }, delay);
  }

  function openWatch() {
    renderWatch(false);
    if (W().items.length) scheduleWatchLine(true);
    const sc = $('.watch-scroll');
    if (sc) sc.scrollTop = 0;
  }

  function leaveWatch() {
    clearTimeout(watchState.timer);
    const frame = $('#watchPlayer');
    if (frame) {
      const iframe = frame.querySelector('iframe');
      if (iframe) iframe.remove();
    }
    watchState.key = '';
  }

  function watchSend() {
    const input = $('#watchInput');
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    addWatchComment('me', text);
    if (S().blocked) return;
    setTimeout(function () {
      if (!isScreenVisible('watch')) return;
      const card = Z.pickCard('watch');
      addWatchComment('char', Z.renderVars(card.text));
    }, Z.rand(1300, 2800));
  }

  function watchPreviewHTML(lines) {
    const items = W().items;
    const seen = {};
    items.forEach(function (it) { seen[dedupeKey(it)] = true; });
    const rows = [];
    lines.forEach(function (line) {
      const t = line.trim();
      if (!t) return;
      const parsed = parseWatchLine(t);
      if (!parsed) return;
      if (parsed.error) {
        rows.push('<div style="color:#c06060">✕ ' + esc(parsed.error) + '</div>');
        return;
      }
      const key = dedupeKey(parsed.item);
      if (seen[key]) {
        rows.push('<div style="color:#aaa">· 已在清单里，会跳过：' + esc(defaultTitle(parsed.item)) + '</div>');
        return;
      }
      seen[key] = true;
      rows.push('<div style="color:#3f8f62">✓ 第 ' + (parsed.item.page || 1) + ' 集 · ' + esc(defaultTitle(parsed.item)) + '</div>');
    });
    return rows.join('') || '<div style="color:#aaa">粘贴链接后这里会显示识别结果。</div>';
  }

  function openWatchAdd() {
    const modal = Z.openModal({
      title: '添加 B 站内容',
      body:
        '<div class="field"><label>粘贴视频链接（可一次粘贴多条）</label>' +
        '<textarea id="watchAddInput" placeholder="https://www.bilibili.com/video/BVxxxxxxxxxx?p=1&#10;https://www.bilibili.com/video/BVxxxxxxxxxx?p=2&#10;合集里的链接都粘贴进来，会自动去重归组" style="min-height:96px" data-autofocus></textarea>' +
        '<p class="field-hint">支持 BV / av / 番剧 ep·ss / 合集 sid。想自定义标题，可以写成“链接 | 标题”。</p></div>' +
        '<div class="field"><label>或者输入片名 / 关键词</label>' +
        '<div class="watch-search-row"><input type="text" id="watchTitleSearch" placeholder="比如：孤独摇滚 / 猫和老鼠" />' +
        '<button class="ghost-btn" type="button" id="watchSearchBtn">去 B 站搜</button></div>' +
        '<p class="field-hint">先在清单里找同名影片；没找到会在新标签页打开 B 站搜索，再把链接粘贴回来。</p></div>' +
        '<div class="api-status" id="watchAddPreview">粘贴链接后这里会显示识别结果。</div>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '加入清单', kind: 'primary',
          onClick: function (card, close) {
            const raw = ($('#watchAddInput', card).value || '').split(/\n+/);
            const incoming = [];
            const seen = {};
            W().items.forEach(function (it) { seen[dedupeKey(it)] = true; });
            let hadSidGuide = false;
            raw.forEach(function (line) {
              if (!line.trim()) return;
              const parsed = parseWatchLine(line);
              if (!parsed || parsed.error) {
                if (parsed && parsed.error && parsed.error.indexOf('合集（sid=') > -1) hadSidGuide = true;
                return;
              }
              const key = dedupeKey(parsed.item);
              if (seen[key]) return;
              seen[key] = true;
              incoming.push(parsed.item);
            });
            if (!incoming.length) {
              Z.toast(hadSidGuide ? '请再粘贴合集里的具体视频链接' : '没有识别到新的视频');
              return false;
            }
            const start = W().items.length;
            W().items = W().items.concat(incoming);
            if (W().current < 0) W().current = start;
            Z.save();
            renderWatch(true);
            scheduleWatchLine(true);
            Z.toast('已加入 ' + incoming.length + ' 集' + (hadSidGuide ? '；合集 sid 已记录，继续粘贴其它集即可' : ''));
            if (close) close();
            return false;
          }
        }
      ],
      onOpen: function (card) {
        const input = $('#watchAddInput', card);
        const preview = $('#watchAddPreview', card);
        const update = function () {
          preview.innerHTML = watchPreviewHTML((input.value || '').split(/\n+/));
        };
        input.addEventListener('input', Z.debounce(update, 160));
        update();

        const titleInput = $('#watchTitleSearch', card);
        const searchBtn = $('#watchSearchBtn', card);
        const doSearch = function () {
          const q = (titleInput.value || '').trim();
          if (!q) { titleInput.focus(); return; }
          const found = W().items.find(function (it) { return defaultTitle(it).indexOf(q) > -1; });
          if (found) {
            const idx = W().items.indexOf(found);
            watchPlay(idx, true);
            Z.toast('在清单里找到《' + defaultTitle(found) + '》');
            modal.close();
            return;
          }
          const url = 'https://search.bilibili.com/all?keyword=' + encodeURIComponent(q);
          window.open(url, '_blank', 'noopener');
          Z.toast('已打开 B 站搜索，把视频链接粘贴回来就能一起看');
        };
        if (searchBtn) searchBtn.addEventListener('click', doSearch);
        if (titleInput) {
          titleInput.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') { e.preventDefault(); doSearch(); }
          });
        }
      }
    });
    return modal;
  }

  /* =====================================================
     一起听歌
     ===================================================== */
  const audio = new Audio();
  audio.preload = 'metadata';
  let musicTimer = null;
  let quickKey = '';
  let playToken = 0;
  let audioBound = false;

  function M() {
    const m = S().music || (S().music = {});
    if (!Array.isArray(m.queue)) m.queue = [];
    if (!Array.isArray(m.feed)) m.feed = [];
    if (typeof m.current !== 'number') m.current = -1;
    if (typeof m.mode !== 'string') m.mode = 'quick';
    if (typeof m.apiBase !== 'string') m.apiBase = 'http://localhost:3000';
    return m;
  }

  function normalizeBase(base) {
    let b = String(base || '').trim();
    if (!b) return '';
    if (!/^https?:\/\//i.test(b)) b = 'http://' + b;
    return b.replace(/\/+$/, '');
  }

  async function api(path, params) {
    const base = normalizeBase(M().apiBase);
    if (!base) throw new Error('还没有填写 API 地址');
    let url;
    try {
      url = new URL(base + path);
    } catch (e) {
      throw new Error('API 地址格式不正确');
    }
    Object.keys(params || {}).forEach(function (k) {
      if (params[k] != null && params[k] !== '') url.searchParams.set(k, params[k]);
    });
    url.searchParams.set('timestamp', String(Date.now()));
    let res;
    try {
      res = await fetch(url.toString(), { method: 'GET' });
    } catch (e) {
      throw new Error('连不上 API。请确认 NeteaseCloudMusicApi 已启动，地址是 ' + base);
    }
    if (!res.ok) throw new Error('接口返回 HTTP ' + res.status);
    let json;
    try {
      json = await res.json();
    } catch (e) {
      throw new Error('接口返回的不是 JSON，地址可能填错了');
    }
    return json;
  }

  function errText(e) {
    return e && e.message ? e.message : '网络请求失败';
  }

  function ensureAudioBound() {
    if (audioBound) return;
    audioBound = true;
    audio.addEventListener('timeupdate', updateMusicProgressUI);
    audio.addEventListener('durationchange', updateMusicProgressUI);
    audio.addEventListener('loadedmetadata', updateMusicProgressUI);
    audio.addEventListener('play', function () {
      M().playing = true;
      Z.save();
      paintMusicState();
      scheduleMusicLine(true);
    });
    audio.addEventListener('pause', function () {
      if (M().playing) {
        M().playing = false;
        Z.save();
        paintMusicState();
        clearTimeout(musicTimer);
      }
    });
    audio.addEventListener('ended', function () {
      musicNext();
    });
    audio.addEventListener('error', function () {
      M().playing = false;
      Z.save();
      paintMusicState();
      if (audio.src) Z.toast('音频加载失败，可能是版权或链接过期');
    });
  }

  function currentItem() {
    const m = M();
    return m.queue[m.current] || null;
  }

  function fmtDuration(ms) {
    if (!ms) return '0:00';
    const total = Math.round(ms / 1000);
    return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
  }

  function paintMusicState() {
    const m = M();
    const item = currentItem();
    const icon = $('#musicPlayIcon');
    const playBtn = $('#musicPlayBtn');
    const rec = $('#musicRecord');
    if (rec) {
      rec.classList.toggle('playing', !!m.playing && !!item);
      rec.classList.toggle('silent', !item || !(item.cover || ''));
    }
    if (icon) {
      if (m.mode === 'quick') {
        icon.innerHTML = '<path d="M8 5.5v13l10-6.5-10-6.5Z" fill="currentColor" stroke="none"/>';
      } else if (m.playing) {
        icon.innerHTML = '<path d="M8 5h3v14H8zM13 5h3v14h-3z" fill="currentColor" stroke="none"/>';
      } else {
        icon.innerHTML = '<path d="M8 5.5v13l10-6.5-10-6.5Z" fill="currentColor" stroke="none"/>';
      }
    }
    if (playBtn) playBtn.setAttribute('aria-label', m.playing ? '暂停' : '播放');
    renderMusicMini();
  }

  function renderMusicMini() {
    const mini = $('#musicMini');
    if (!mini) return;
    const m = M();
    const item = currentItem();
    const onMusic = isScreenVisible('music');
    if (!item || !m.playing || onMusic) {
      mini.hidden = true;
      return;
    }
    mini.hidden = false;
    const title = $('#musicMiniTitle');
    const artist = $('#musicMiniArtist');
    const cover = $('#musicMiniCover');
    const toggle = $('#musicMiniToggle');
    if (title) title.textContent = item.name || '未命名歌曲';
    if (artist) artist.textContent = item.artist || (m.mode === 'quick' ? '网易云 · 快捷播放' : '一起听');
    if (cover) {
      const src = item.cover ? String(item.cover).replace(/^http:\/\//i, 'https://') : '';
      cover.style.display = src ? '' : 'none';
      if (src) cover.src = src;
      else cover.removeAttribute('src');
    }
    if (toggle) toggle.textContent = m.mode === 'quick' ? '⏹' : '⏸';
  }

  function updateMusicProgressUI() {
    const m = M();
    const item = currentItem();
    const fill = $('#musicBarFill');
    const cur = $('#musicCur');
    const dur = $('#musicDur');
    if (!fill) return;
    let position = 0;
    let duration = item ? (item.duration || 0) : 0;
    if (m.mode === 'api' && item) {
      position = audio.currentTime * 1000 || 0;
      if (audio.duration && isFinite(audio.duration)) duration = audio.duration * 1000;
    }
    const pct = duration ? Math.min(100, position / duration * 100) : 0;
    fill.style.width = pct + '%';
    if (cur) cur.textContent = Z.fmtClock(position);
    if (dur) dur.textContent = Z.fmtClock(duration);
  }

  function renderMusicQueue() {
    const host = $('#musicQueue');
    if (!host) return;
    const m = M();
    const count = $('#musicCount');
    if (count) count.textContent = m.queue.length + ' 首';
    if (!m.queue.length) {
      host.innerHTML = '<div class="queue-empty">还没有歌。<br>' +
        (m.mode === 'api' ? '登录网易云后，可以搜索歌曲或直接导入歌单。' : '粘贴网易云歌曲链接，或登录同步歌单。') + '</div>';
      return;
    }
    host.innerHTML = m.queue.map(function (item, i) {
      return '<div class="queue-row' + (i === m.current ? ' active' : '') + '" data-music-play="' + i + '">' +
        '<span class="queue-idx">' + String(i + 1).padStart(2, '0') + '</span>' +
        '<span class="queue-info"><b>' + esc(item.name || '未命名歌曲') + '</b>' +
        '<small>' + esc(item.artist || (item.kind === 'playlist' ? '歌单' : '网易云音乐')) + '</small></span>' +
        '<button class="queue-del" type="button" data-music-del="' + i + '">✕</button>' +
        '</div>';
    }).join('');
  }

  function renderMusicFeed() {
    const host = $('#musicFeed');
    if (!host) return;
    const list = M().feed || [];
    if (!list.length) {
      host.innerHTML = '<div class="feed-empty">耳机分你一半。选一首歌，TA 会陪你听完。</div>';
      return;
    }
    host.innerHTML = list.slice(-30).map(function (c) {
      return '<div class="feed-item">' +
        Z.avatar(c.who === 'me' ? 'user' : 'char', 'avatar-sm') +
        '<div class="feed-bubble' + (c.who === 'me' ? ' mine' : '') + '">' + esc(c.text) + '</div></div>';
    }).join('');
    host.scrollTop = host.scrollHeight;
  }

  function renderMusicEmbed(force) {
    const m = M();
    const host = $('#musicEmbed');
    const item = currentItem();
    const progress = $('.music-progress');
    const controls = $('.music-controls');

    if (m.mode !== 'quick') {
      if (host) { host.hidden = true; host.innerHTML = ''; }
      quickKey = '';
      if (progress) progress.hidden = false;
      if (controls) controls.hidden = false;
      return;
    }
    if (progress) progress.hidden = true;
    if (controls) controls.hidden = false;
    if (!host) return;
    host.hidden = false;
    if (!item || !item.neteaseId) {
      host.innerHTML = '<div class="music-note" style="display:block">快捷模式：添加歌曲后，这里会出现网易云官方播放器。</div>';
      quickKey = '';
      return;
    }
    const type = item.kind === 'playlist' ? 0 : 2;
    const key = type + ':' + item.neteaseId;
    if (!force && key === quickKey) return;
    quickKey = key;
    host.innerHTML = '<iframe class="netease-embed" title="网易云播放器" allow="autoplay" scrolling="no" frameborder="0" src="' +
      'https://music.163.com/outchain/player?type=' + type + '&id=' + encodeURIComponent(item.neteaseId) + '&auto=1&height=86"></iframe>';
  }

  function musicNoteText() {
    const m = M();
    if (m.mode === 'api' && !m.cookie) {
      return '还没有登录。点右上角「账号」扫码登录后，就能搜索歌曲、同步歌单，并用这里的大播放器控制。';
    }
    if (m.mode === 'api' && m.cookie) {
      return '已连接网易云。歌曲链接由本地 API 提供；如果提示版权/VIP，换一首即可。';
    }
    return '快捷模式使用网易云官方外链播放器，播放/暂停请用播放器上的按钮。想同步自己的歌单，点「账号」切到登录模式。';
  }

  function renderMusic(force) {
    const m = M();
    ensureAudioBound();
    const item = currentItem();
    const title = $('#musicTitle');
    const artist = $('#musicArtist');
    const cover = $('#musicCover');

    if (title) title.textContent = item ? (item.name || '未命名歌曲') : '还没有放歌';
    if (artist) {
      artist.textContent = item
        ? (item.artist || (item.kind === 'playlist' ? '网易云歌单' : '网易云音乐'))
        : (m.mode === 'api' ? '从网易云添加一首歌，或者直接登录' : '粘贴网易云链接，或登录同步歌单');
    }
    if (cover) {
      const src = item && item.cover ? String(item.cover).replace(/^http:\/\//i, 'https://') : '';
      cover.style.display = src ? '' : 'none';
      if (src) cover.src = src;
      else cover.removeAttribute('src');
    }

    const sub = $('#musicSub');
    if (sub) {
      sub.textContent = m.mode === 'quick'
        ? '网易云 · 快捷播放'
        : (m.user && m.user.nickname ? '网易云 · ' + m.user.nickname : '网易云 · 未登录');
    }

    const noteText = musicNoteText();
    const note = $('#musicNote');
    if (note) {
      note.hidden = false;
      note.textContent = noteText;
    }

    renderMusicEmbed(force);
    renderMusicQueue();
    renderMusicFeed();
    paintMusicState();
    updateMusicProgressUI();
  }

  function addFeed(who, text) {
    const m = M();
    m.feed.push({ who: who, text: text, ts: Date.now() });
    if (m.feed.length > 60) m.feed.splice(0, m.feed.length - 60);
    Z.save();
    renderMusicFeed();
  }

  function scheduleMusicLine(first) {
    clearTimeout(musicTimer);
    if (!isScreenVisible('music')) return;
    if (!S().settings.musicAuto) return;
    if (!M().playing) return;
    const delay = first ? Z.rand(9000, 15000) : Z.rand(32000, 54000);
    musicTimer = setTimeout(function () {
      if (!isScreenVisible('music') || !M().playing) return;
      const card = Z.pickCard('music');
      addFeed('char', Z.renderVars(card.text));
      scheduleMusicLine(false);
    }, delay);
  }

  async function playMusicIndex(index, force) {
    const m = M();
    if (!m.queue.length) { openMusicAdd(); return; }
    if (index < 0 || index >= m.queue.length) {
      Z.toast('没有下一首了');
      return;
    }
    m.current = index;
    const item = m.queue[index];
    Z.save();

    const token = ++playToken;
    if (m.mode === 'quick') {
      audio.pause();
      audio.removeAttribute('src');
      m.playing = true;
      Z.save();
      renderMusic(!!force || true);
      scheduleMusicLine(true);
      return;
    }

    // API 模式
    if (quickKey) {
      const host = $('#musicEmbed');
      if (host) { host.innerHTML = ''; host.hidden = true; }
      quickKey = '';
    }
    M().playing = false;
    renderMusic(!!force);
    let url = item.url && !item.isPlaylist ? item.url : '';
    try {
      if (!url) {
        if (!item.neteaseId) throw new Error('缺少歌曲 ID');
        const res = await api('/song/url/v1', {
          id: item.neteaseId, level: 'standard', cookie: M().cookie
        });
        if (token !== playToken) return;
        const data = res && res.data && res.data[0];
        url = data && data.url;
      }
      if (!url) {
        Z.toast('这首歌暂时没有可播放链接（可能是 VIP / 版权限制）');
        M().playing = false;
        Z.save();
        paintMusicState();
        return;
      }
      item.url = url;
      Z.save();
      audio.src = url;
      await audio.play();
      if (token !== playToken) return;
      M().playing = true;
      Z.save();
      paintMusicState();
      scheduleMusicLine(true);
    } catch (e) {
      if (token !== playToken) return;
      Z.toast(errText(e));
      M().playing = false;
      Z.save();
      paintMusicState();
    }
  }

  function musicTogglePlay() {
    const m = M();
    const item = currentItem();
    if (!item) {
      if (m.queue.length) playMusicIndex(0, true);
      else openMusicAdd();
      return;
    }
    if (m.mode === 'quick') {
      m.playing = true;
      Z.save();
      renderMusic(true);
      Z.toast('快捷模式：已重新载入播放器，暂停请用播放器内按钮', 2400);
      scheduleMusicLine(true);
      return;
    }
    if (audio.paused) {
      if (!audio.src && item) { playMusicIndex(m.current, true); return; }
      audio.play().then(function () {
        M().playing = true;
        Z.save();
        paintMusicState();
      }).catch(function () {
        playMusicIndex(m.current, true);
      });
    } else {
      audio.pause();
    }
  }

  function musicNext() {
    const m = M();
    if (!m.queue.length) { openMusicAdd(); return; }
    const next = m.current < 0 ? 0 : (m.current + 1) % m.queue.length;
    playMusicIndex(next, true);
  }

  function musicPrev() {
    const m = M();
    if (!m.queue.length) { openMusicAdd(); return; }
    const prev = m.current <= 0 ? m.queue.length - 1 : m.current - 1;
    playMusicIndex(prev, true);
  }

  function musicDelete(index) {
    const m = M();
    if (index < 0 || index >= m.queue.length) return;
    m.queue.splice(index, 1);
    if (!m.queue.length) { m.current = -1; m.playing = false; audio.pause(); audio.removeAttribute('src'); }
    else if (m.current === index) { m.current = Math.min(index, m.queue.length - 1); renderMusic(true); }
    else if (m.current > index) m.current--;
    Z.save();
    renderMusic(true);
  }

  function musicStop(silent) {
    const m = M();
    playToken++;
    m.playing = false;
    Z.save();
    try {
      audio.pause();
      audio.removeAttribute('src');
    } catch (e) { /* ignore */ }
    const host = $('#musicEmbed');
    if (host) { host.innerHTML = ''; host.hidden = true; }
    quickKey = '';
    clearTimeout(musicTimer);
    paintMusicState();
    renderMusicMini();
    if (!silent) Z.toast('已停止播放');
  }

  function musicMiniToggle() {
    const m = M();
    if (m.mode === 'quick') {
      if (m.playing) musicStop();
      else if (currentItem()) playMusicIndex(m.current < 0 ? 0 : m.current, true);
      else openMusicAdd();
      return;
    }
    const item = currentItem();
    if (!item) { openMusicAdd(); return; }
    if (audio.paused) {
      if (!audio.src) playMusicIndex(m.current < 0 ? 0 : m.current, true);
      else audio.play().then(function () {
        M().playing = true;
        Z.save();
        paintMusicState();
      }).catch(function () { playMusicIndex(m.current, true); });
    } else {
      audio.pause();
    }
  }

  function extractTitle(raw) {
    const book = raw.match(/《([^》]{1,60})》/);
    if (book) return book[1].trim();
    let cleaned = raw
      .replace(/https?:\/\/\S+/g, ' ')
      .replace(/分享(单曲|歌曲|歌单|专辑) ?/g, ' ')
      .replace(/网易云音乐|来自网易云音乐|分享自网易云音乐/g, ' ')
      .replace(/[?&#]id=\d+/g, ' ')
      .replace(/\b\d{5,}\b/g, ' ')
      .replace(/[|｜·:：\-–—]+$/g, ' ')
      .replace(/^[|｜·:：\-–—\s]+/g, ' ')
      .trim();
    cleaned = cleaned.replace(/\s+/g, ' ');
    if (cleaned && cleaned.length <= 60 && !/^BV/i.test(cleaned)) return cleaned;
    return '';
  }

  function parseMusicLine(raw) {
    const line = String(raw || '').trim();
    if (!line) return null;
    if (/163cn\.tv|y\.music\.163\.com\/m\//i.test(line) && !/[?&#]id=\d+/.test(line)) {
      return { error: '网易云短链接需要展开：请在浏览器打开后复制带 id= 的完整链接。' };
    }
    let id = '';
    let kind = 'song';
    const songId = line.match(/song\?id=(\d+)/i) || line.match(/song\/(\d+)/i) || line.match(/[?&#]id=(\d+)/i);
    const plId = line.match(/playlist[^\d]{0,40}(\d{5,})/i) ||
      line.match(/playlist\/(\d+)/i) ||
      (/playlist|歌单/i.test(line) ? line.match(/(\d{5,})/) : null);
    const albumId = line.match(/album\?id=(\d+)/i);
    if (plId) { id = plId[1]; kind = 'playlist'; }
    else if (songId) { id = songId[1]; kind = 'song'; }
    else if (/^\d{5,}$/.test(line)) { id = line; kind = 'song'; }
    else if (albumId) { id = ''; return { error: '暂时不支持专辑链接，请打开专辑里的单曲复制链接。' }; }
    else return { error: '没有识别出网易云歌曲或歌单 ID。' };

    const title = extractTitle(line);
    return {
      item: {
        id: Z.uid('m'),
        kind: kind,
        neteaseId: id,
        name: title || (kind === 'playlist' ? '网易云歌单 ' + id : '网易云歌曲 ' + id),
        artist: kind === 'playlist' ? '歌单' : '网易云音乐',
        cover: '',
        duration: 0,
        addedAt: Date.now()
      }
    };
  }

  async function enrichMusicItems(items) {
    const m = M();
    if (!items.length) return;
    const songs = items.filter(function (x) { return x.kind === 'song'; });
    if (songs.length) {
      try {
        const res = await api('/song/detail', { ids: songs.map(function (x) { return x.neteaseId; }).join(','), cookie: m.cookie });
        (res.songs || []).forEach(function (song) {
          const target = songs.find(function (x) { return String(x.neteaseId) === String(song.id); });
          if (!target) return;
          target.name = song.name || target.name;
          target.artist = (song.ar || song.artists || []).map(function (a) { return a.name; }).join(' / ') || target.artist;
          target.cover = (song.al && song.al.picUrl) || (song.album && song.album.picUrl) || target.cover;
          target.duration = song.dt || target.duration;
        });
      } catch (e) { /* 快捷模式或 API 未开启时保持默认 */ }
    }
    const pls = items.filter(function (x) { return x.kind === 'playlist'; });
    for (let i = 0; i < pls.length; i++) {
      try {
        const res = await api('/playlist/detail', { id: pls[i].neteaseId, cookie: m.cookie });
        if (res.playlist) {
          pls[i].name = res.playlist.name || pls[i].name;
          pls[i].cover = res.playlist.coverImgUrl || pls[i].cover;
          pls[i].trackCount = res.playlist.trackCount || 0;
        }
      } catch (e) { /* ignore */ }
    }
  }

  async function addMusicItems(items) {
    const m = M();
    if (!items.length) return 0;
    if (m.mode === 'api') await enrichMusicItems(items);
    let added = 0;
    items.forEach(function (item) {
      const dup = m.queue.some(function (x) {
        return x.kind === item.kind && String(x.neteaseId) === String(item.neteaseId);
      });
      if (!dup) { m.queue.push(item); added++; }
    });
    if (added && m.current < 0) m.current = 0;
    Z.save();
    renderMusic(true);
    if (added) {
      playMusicIndex(m.current < 0 ? 0 : m.current, true);
    }
    return added;
  }

  function openMusicAdd() {
    const m = M();
    const apiAvailable = m.mode === 'api';
    Z.openModal({
      title: '添加歌曲 / 歌单',
      body:
        '<div class="field"><label>粘贴网易云链接（可多条）</label>' +
        '<textarea id="musicAddInput" placeholder="https://music.163.com/#/song?id=347230&#10;也可以直接粘贴歌曲 ID，一行一首" style="min-height:92px" data-autofocus></textarea>' +
        '<p class="field-hint">支持单曲、歌单。看到“分享单曲《歌名》”也可以整段粘贴。</p></div>' +
        (apiAvailable ? '<div class="field"><label>在线搜索（需登录）</label>' +
          '<div class="field-row"><input type="text" id="musicSearchInput" placeholder="歌名 / 歌手" />' +
          '<button class="ghost-btn" type="button" id="musicSearchBtn" style="flex:0 0 auto">搜索</button></div>' +
          '<div class="search-results" id="musicSearchResults"></div></div>' : '') +
        '<div id="musicAddStatus" class="api-status" hidden></div>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '添加', kind: 'primary',
          onClick: function (card, close) {
            const lines = ($('#musicAddInput', card).value || '').split(/\n+/);
            const items = [];
            const errors = [];
            lines.forEach(function (line) {
              if (!line.trim()) return;
              const parsed = parseMusicLine(line);
              if (!parsed) return;
              if (parsed.error) errors.push(parsed.error);
              else items.push(parsed.item);
            });
            if (!items.length) {
              Z.toast(errors[0] || '没有识别到歌曲');
              return false;
            }
            addMusicItems(items).then(function (added) {
              if (added) {
                Z.toast('已加入 ' + added + ' 首');
                if (close) close();
              } else {
                Z.toast('这些歌已经都在列表里了');
              }
            });
            return false;
          }
        }
      ],
      onOpen: function (card) {
        const searchBtn = $('#musicSearchBtn', card);
        if (!searchBtn) return;
        const results = $('#musicSearchResults', card);
        const status = $('#musicAddStatus', card);
        async function doSearch() {
          const kw = ($('#musicSearchInput', card).value || '').trim();
          if (!kw) return;
          status.hidden = false;
          status.className = 'api-status';
          status.textContent = '搜索中…';
          results.innerHTML = '';
          try {
            const res = await api('/cloudsearch', { keywords: kw, limit: 20, cookie: M().cookie });
            const songs = (res.result && res.result.songs) || [];
            if (!songs.length) {
              status.textContent = '没有搜到。换个关键词试试。';
              return;
            }
            status.textContent = '点击结果可以直接加入并播放。';
            results.innerHTML = songs.map(function (song, i) {
              const artist = (song.ar || []).map(function (a) { return a.name; }).join(' / ');
              const cover = song.al && song.al.picUrl;
              return '<button class="search-song" type="button" data-song="' + i + '">' +
                '<img src="' + esc(String(cover || '').replace(/^http:\/\//i, 'https://')) + '" alt="">' +
                '<span><b>' + esc(song.name) + '</b><small>' + esc(artist) + '</small></span>' +
                '<em>' + esc(fmtDuration(song.dt || 0)) + '</em></button>';
            }).join('');
            Array.from(results.querySelectorAll('[data-song]')).forEach(function (btn) {
              btn.addEventListener('click', async function () {
                const song = songs[Number(btn.dataset.song)];
                const item = {
                  id: Z.uid('m'),
                  kind: 'song',
                  neteaseId: String(song.id),
                  name: song.name,
                  artist: (song.ar || []).map(function (a) { return a.name; }).join(' / '),
                  cover: (song.al && song.al.picUrl) || '',
                  duration: song.dt || 0
                };
                const added = await addMusicItems([item]);
                if (added) {
                  Z.toast('已加入并播放');
                  if (close) close();
                } else {
                  Z.toast('列表里已经有这首歌了');
                }
              });
            });
          } catch (e) {
            status.className = 'api-status err';
            status.textContent = errText(e) + '\n需要先在「账号」里扫码登录，并保持本地 API 开启。';
          }
        }
        searchBtn.addEventListener('click', doSearch);
        const inp = $('#musicSearchInput', card);
        if (inp) inp.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') { e.preventDefault(); doSearch(); }
        });
      }
    });
  }

  function openMusicAccount() {
    const m = M();
    const isApi = m.mode === 'api';
    const logged = !!(m.cookie && m.user);
    Z.openModal({
      title: '网易云账号',
      width: 340,
      body:
        '<div class="field"><label>播放模式</label>' +
        '<div class="mode-switch">' +
        '<button type="button" data-music-mode="quick" class="' + (!isApi ? 'active' : '') + '">快捷播放</button>' +
        '<button type="button" data-music-mode="api" class="' + (isApi ? 'active' : '') + '">登录同步</button>' +
        '</div><p class="field-hint">快捷播放无需配置；登录同步需要本地运行 NeteaseCloudMusicApi。</p></div>' +
        (isApi ? (
          '<div class="field"><label>API 地址</label>' +
          '<div class="field-row"><input type="text" id="musicApiBase" value="' + esc(m.apiBase || 'http://localhost:3000') + '" />' +
          '<button class="ghost-btn" type="button" id="musicApiTest" style="flex:0 0 auto">测试</button></div>' +
          '<div id="musicApiStatus" class="api-status" hidden></div></div>' +
          (logged
            ? '<div class="login-user"><img src="' + esc(String(m.user.avatar || '').replace(/^http:\/\//i, 'https://')) + '" alt="">' +
              '<div class="lu"><b>' + esc(m.user.nickname || '已登录') + '</b><small>UID ' + esc(m.user.userId || '') + ' · 已保存登录状态</small></div></div>' +
              '<p class="field-hint">登录状态保存在这台设备。Cookie 属于敏感信息，请不要分享备份文件给陌生人。</p>'
            : '<p class="field-hint">还没有登录。登录后可以搜索歌曲、读取你的歌单，并用完整播放器控制。</p>' +
              '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">' +
              '<button class="primary-btn" type="button" data-action="music-login-qr">二维码登录</button>' +
              '<button class="ghost-btn" type="button" data-action="music-login-cookie">用 Cookie 登录</button></div>' +
              '<p class="field-hint" style="margin-top:12px">本地 API 启动方式（需要 Node.js）：<br>npx NeteaseCloudMusicApi<br>默认地址 http://localhost:3000</p>'
          )
        ) : '<p class="field-hint">快捷模式使用官方外链播放器，复制网易云歌曲或歌单链接添加即可。想登录同步歌单，切到「登录同步」。</p>')
      ,
      actions: [
        { label: '关闭', kind: 'ghost' },
        ...(logged ? [{
          label: '退出登录', kind: 'danger',
          onClick: function () {
            m.cookie = '';
            m.user = null;
            m.playing = false;
            audio.pause();
            audio.removeAttribute('src');
            Z.save();
            renderMusic(true);
            Z.toast('已退出网易云登录');
          }
        }] : []),
        {
          label: '保存', kind: 'primary',
          onClick: function (card) {
            if (!isApi) return;
            const base = $('#musicApiBase', card);
            if (base) m.apiBase = normalizeBase(base.value);
            Z.save();
            renderMusic(true);
          }
        }
      ],
      onOpen: function (card, close) {
        Array.from(card.querySelectorAll('[data-music-mode]')).forEach(function (btn) {
          btn.addEventListener('click', function () {
            const mode = btn.dataset.musicMode;
            if (mode === m.mode) return;
            m.mode = mode;
            m.playing = false;
            audio.pause();
            audio.removeAttribute('src');
            quickKey = '';
            Z.save();
            renderMusic(true);
            close();
            Z.toast(mode === 'api' ? '已切到登录同步模式' : '已切到快捷播放模式');
          });
        });
        const test = $('#musicApiTest', card);
        if (test) {
          test.addEventListener('click', async function () {
            const baseEl = $('#musicApiBase', card);
            m.apiBase = normalizeBase(baseEl ? baseEl.value : m.apiBase);
            Z.save();
            const st = $('#musicApiStatus', card);
            if (!st) return;
            st.hidden = false;
            st.className = 'api-status';
            st.textContent = '正在连接 ' + normalizeBase(m.apiBase) + ' …';
            try {
              const res = await api('/login/status');
              st.className = 'api-status ok';
              st.textContent = '连接成功。' + ((res.data && res.data.profile) ? ('当前已登录：' + res.data.profile.nickname) : '还没有登录，可以扫码登录。');
            } catch (e) {
              st.className = 'api-status err';
              st.textContent = errText(e);
            }
          });
        }
      }
    });
  }

  function openQrLogin() {
    let poll = null;
    let closed = false;
    let seconds = 0;
    let key = '';
    const modal = Z.openModal({
      title: '扫码登录网易云',
      body:
        '<div class="qr-box" id="qrBox">' +
        '<p>正在生成二维码…</p>' +
        '</div>' +
        '<p class="field-hint" style="text-align:center">用网易云音乐 App 扫码。二维码只用于本次登录。</p>' +
        '<div class="api-status" id="qrStatus">准备中…</div>',
      actions: [
        { label: '关闭', kind: 'ghost' },
        { label: '刷新二维码', kind: 'primary', onClick: function () { startQr(); return false; } }
      ],
      onClose: function () {
        closed = true;
        clearInterval(poll);
      }
    });
    if (!modal) return;
    const box = $('#qrBox', modal.card);
    const status = $('#qrStatus', modal.card);

    async function fetchAccount() {
      try {
        const res = await api('/user/account', { cookie: M().cookie });
        if (res.account && res.profile) {
          M().user = {
            userId: res.account.id || res.profile.userId,
            nickname: res.profile.nickname,
            avatar: res.profile.avatarUrl
          };
          Z.save();
          return true;
        }
      } catch (e) { /* ignore */ }
      return false;
    }

    async function startQr() {
      if (closed) return;
      clearInterval(poll);
      seconds = 0;
      box.innerHTML = '<p>正在生成二维码…</p>';
      status.className = 'api-status';
      status.textContent = '正在连接 API…';
      try {
        const keyRes = await api('/login/qr/key');
        if (closed) return;
        key = keyRes.data && keyRes.data.unikey;
        if (!key) throw new Error('没有拿到二维码 key');
        const create = await api('/login/qr/create', { key: key, qrimg: true });
        if (closed) return;
        const img = create.data && create.data.qrimg;
        if (!img) throw new Error('二维码生成失败');
        box.innerHTML = '<img src="' + img + '" alt="登录二维码"><p>请用网易云音乐 App 扫码</p>';
        status.className = 'api-status ok';
        status.textContent = '等待扫码…';

        poll = setInterval(async function () {
          if (closed) { clearInterval(poll); return; }
          seconds += 2;
          if (seconds > 150) {
            clearInterval(poll);
            status.className = 'api-status err';
            status.textContent = '二维码已过期，点“刷新二维码”重试。';
            return;
          }
          try {
            const check = await api('/login/qr/check', { key: key });
            if (closed) return;
            if (check.code === 800) {
              clearInterval(poll);
              status.className = 'api-status err';
              status.textContent = '二维码已过期，点“刷新二维码”重试。';
            } else if (check.code === 801) {
              status.textContent = '等待扫码…';
            } else if (check.code === 802) {
              status.className = 'api-status ok';
              status.textContent = '已扫码，请在手机上确认登录。';
            } else if (check.code === 803) {
              clearInterval(poll);
              status.className = 'api-status ok';
              status.textContent = '登录成功，正在读取账号…';
              M().cookie = check.cookie || '';
              const ok = await fetchAccount();
              Z.save();
              if (closed) return;
              modal.close();
              renderMusic(true);
              Z.toast(ok ? ('已登录：' + (M().user.nickname || '')) : '登录成功');
            }
          } catch (e) {
            clearInterval(poll);
            status.className = 'api-status err';
            status.textContent = errText(e);
          }
        }, 2200);
      } catch (e) {
        status.className = 'api-status err';
        status.textContent = errText(e) + '\n请先确认本地 NeteaseCloudMusicApi 已启动，并在上一页填对地址。';
      }
    }
    startQr();
  }

  function openCookieLogin() {
    Z.openModal({
      title: '用 Cookie 登录',
      body:
        '<div class="field"><label>Cookie</label>' +
        '<textarea id="musicCookieInput" placeholder="MUSIC_U=...; __csrf=..." style="min-height:100px">' + esc(M().cookie || '') + '</textarea>' +
        '<p class="field-hint">在浏览器登录 music.163.com 后，从开发者工具复制 Cookie。只保存在本机。</p></div>' +
        '<div class="api-status" id="cookieStatus" hidden></div>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '验证并登录', kind: 'primary',
          onClick: async function (card, close) {
            const cookie = ($('#musicCookieInput', card).value || '').trim();
            const status = $('#cookieStatus', card);
            if (!cookie) { Z.toast('请填写 Cookie'); return false; }
            status.hidden = false;
            status.className = 'api-status';
            status.textContent = '正在验证…';
            try {
              const res = await api('/user/account', { cookie: cookie });
              if (!res.account || !res.profile) throw new Error('Cookie 无效或已过期');
              M().cookie = cookie;
              M().user = {
                userId: res.account.id || res.profile.userId,
                nickname: res.profile.nickname,
                avatar: res.profile.avatarUrl
              };
              Z.save();
              renderMusic(true);
              if (close) close();
              Z.toast('已登录：' + (M().user.nickname || '网易云用户'));
            } catch (e) {
              status.className = 'api-status err';
              status.textContent = errText(e);
            }
            return false;
          }
        }
      ]
    });
  }

  async function openPlaylists() {
    const m = M();
    if (m.mode !== 'api' || !m.cookie || !m.user) {
      if (m.mode === 'quick') { openMusicAdd(); return; }
      Z.toast('先登录网易云账号');
      openMusicAccount();
      return;
    }
    Z.openModal({
      title: '我的歌单',
      width: 340,
      body: '<div class="pl-list" id="plList"><div class="api-status">正在读取歌单…</div></div>',
      actions: [{ label: '关闭', kind: 'ghost' }],
      onOpen: async function (card) {
        const host = $('#plList', card);
        try {
          const res = await api('/user/playlist', { uid: m.user.userId, cookie: m.cookie, limit: 100 });
          const lists = (res.playlist || []).filter(function (p) { return p; });
          if (!lists.length) {
            host.innerHTML = '<div class="api-status">这个账号还没有歌单。</div>';
            return;
          }
          host.innerHTML = lists.map(function (p, i) {
            return '<button class="pl-row" type="button" data-pl="' + i + '">' +
              '<img src="' + esc(String(p.coverImgUrl || '').replace(/^http:\/\//i, 'https://')) + '" alt="">' +
              '<span><b>' + esc(p.name) + '</b><small>' + (p.trackCount || 0) + ' 首 · ' + (p.creator && p.creator.nickname ? esc(p.creator.nickname) : '') + '</small></span></button>';
          }).join('');
          Array.from(host.querySelectorAll('[data-pl]')).forEach(function (btn) {
            btn.addEventListener('click', async function () {
              const p = lists[Number(btn.dataset.pl)];
              btn.style.opacity = '.5';
              try {
                const detail = await api('/playlist/detail', { id: p.id, cookie: m.cookie });
                const tracks = (detail.playlist && detail.playlist.tracks) || [];
                if (!tracks.length) { Z.toast('这个歌单是空的'); return; }
                const items = tracks.slice(0, 300).map(function (song) {
                  return {
                    id: Z.uid('m'),
                    kind: 'song',
                    neteaseId: String(song.id),
                    name: song.name,
                    artist: (song.ar || []).map(function (a) { return a.name; }).join(' / '),
                    cover: (song.al && song.al.picUrl) || '',
                    duration: song.dt || 0
                  };
                });
                m.queue = items;
                m.current = 0;
                m.playing = false;
                Z.save();
                renderMusic(true);
                await playMusicIndex(0, true);
                Z.toast('已载入歌单：' + p.name + '（' + items.length + ' 首）');
                Z.closeModal();
              } catch (e) {
                btn.style.opacity = '';
                Z.toast(errText(e));
              }
            });
          });
        } catch (e) {
          host.innerHTML = '<div class="api-status err">' + esc(errText(e)) + '</div>';
        }
      }
    });
  }

  function musicSend() {
    const input = $('#musicInput');
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    addFeed('me', text);
    if (S().blocked) return;
    setTimeout(function () {
      if (!isScreenVisible('music')) return;
      const card = Z.pickCard('music');
      addFeed('char', Z.renderVars(card.text));
    }, Z.rand(1300, 2800));
  }

  function openMusic() {
    ensureAudioBound();
    renderMusic(false);
    renderMusicMini();
    if (M().playing) scheduleMusicLine(true);
  }

  function leaveMusic() {
    clearTimeout(musicTimer);
    // 保留播放，收成右下角小窗，继续陪你逛别的页面
    renderMusicMini();
  }

  /* =====================================================
     绑定
     ===================================================== */
  document.addEventListener('click', function (e) {
    const act = e.target.closest('[data-action]');
    if (act) {
      const a = act.dataset.action;
      if (a === 'watch-add') openWatchAdd();
      else if (a === 'watch-prev') watchNext(-1);
      else if (a === 'watch-next') watchNext(1);
      else if (a === 'music-add') openMusicAdd();
      else if (a === 'music-account') openMusicAccount();
      else if (a === 'music-mode') openMusicAccount();
      else if (a === 'music-playlist') openPlaylists();
      else if (a === 'music-prev') musicPrev();
      else if (a === 'music-next') musicNext();
      else if (a === 'music-open') Z.go('music');
      else if (a === 'music-mini-toggle') musicMiniToggle();
      else if (a === 'music-mini-prev') musicPrev();
      else if (a === 'music-mini-next') musicNext();
      else if (a === 'music-login-qr') openQrLogin();
      else if (a === 'music-login-cookie') openCookieLogin();
      return;
    }

    const ep = e.target.closest('[data-watch-del]');
    if (ep) { watchDelete(Number(ep.dataset.watchDel)); return; }
    const epPlay = e.target.closest('[data-watch-play]');
    if (epPlay) { watchPlay(Number(epPlay.dataset.watchPlay), true); return; }
    const groupChip = e.target.closest('[data-watch-group]');
    if (groupChip) {
      watchState.filter = groupChip.dataset.watchGroup;
      renderWatchEpisodes();
      return;
    }
    const qDel = e.target.closest('[data-music-del]');
    if (qDel) { musicDelete(Number(qDel.dataset.musicDel)); return; }
    const qPlay = e.target.closest('[data-music-play]');
    if (qPlay) { playMusicIndex(Number(qPlay.dataset.musicPlay), true); return; }
  });

  const playBtn = $('#musicPlayBtn');
  if (playBtn) playBtn.addEventListener('click', musicTogglePlay);

  const bar = $('#musicBar');
  if (bar) bar.addEventListener('click', function (e) {
    if (M().mode !== 'api' || !audio.duration) return;
    const rect = bar.getBoundingClientRect();
    const p = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    try { audio.currentTime = p * audio.duration; } catch (err) { /* ignore */ }
    updateMusicProgressUI();
  });

  const watchSendBtn = $('#watchSend');
  if (watchSendBtn) watchSendBtn.addEventListener('click', watchSend);
  const watchInput = $('#watchInput');
  if (watchInput) watchInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); watchSend(); }
  });

  const musicSendBtn = $('#musicSend');
  if (musicSendBtn) musicSendBtn.addEventListener('click', musicSend);
  const musicInput = $('#musicInput');
  if (musicInput) musicInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); musicSend(); }
  });

  const musicEmbed = $('#musicEmbed');
  if (musicEmbed) musicEmbed.addEventListener('click', function (e) { e.stopPropagation(); });

  Z.on('reset', function () {
    clearTimeout(watchState.timer);
    clearTimeout(musicTimer);
    watchState.key = '';
    quickKey = '';
    playToken++;
    try {
      audio.pause();
      audio.removeAttribute('src');
    } catch (e) { /* ignore */ }
    renderWatch(true);
    renderMusic(true);
  });

  window.ZMK.watch = {
    open: openWatch,
    leave: leaveWatch,
    render: renderWatch,
    add: openWatchAdd
  };
  window.ZMK.music = {
    open: openMusic,
    leave: leaveMusic,
    render: renderMusic,
    add: openMusicAdd,
    account: openMusicAccount,
    refreshMini: renderMusicMini,
    stop: musicStop
  };

  renderWatch(true);
  renderMusic(true);
})();
