/* =========================================================
   字卡传讯 · 应用外壳：导航、字卡库、设置、数据
   ========================================================= */
(function () {
  'use strict';

  const Z = window.ZMK;
  const $ = Z.$, $$ = Z.$$, esc = Z.esc;
  const S = function () { return Z.state; };

  let stack = ['chat'];
  let cardScene = 'chat';
  let pendingAvatar = '';
  let profileTimer = null;
  let pendingBg = '';

  /* ================= 导航 ================= */
  function screenEl(name) {
    return $('[data-screen="' + name + '"]');
  }

  function currentScreen() {
    const el = $('.screen.active');
    return el ? el.dataset.screen : '';
  }

  function leaveScreen(name) {
    if (!name) return;
    if (name === 'watch' && Z.watch) Z.watch.leave();
    if (name === 'music' && Z.music) Z.music.leave();
    if (name === 'chat' && Z.chat) Z.chat.hidePanels();
    if (name === 'settings') {
      // 把正在编辑的内容落盘
      Z.flushSave();
    }
  }

  function enterScreen(name) {
    if (name === 'chats') {
      if (Z.chat) Z.chat.renderList();
      if (Z.social) Z.social.updateBadge();
      updateHints();
    } else if (name === 'discover') {
      if (Z.social) Z.social.updateBadge();
      updateHints();
    } else if (name === 'me') {
      updateProfileTexts();
      updateHints();
    } else if (name === 'chat') {
      if (Z.chat) Z.chat.open();
    } else if (name === 'moments') {
      if (Z.social) Z.social.openMoments();
    } else if (name === 'watch') {
      if (Z.watch) Z.watch.open();
    } else if (name === 'music') {
      if (Z.music) Z.music.open();
    } else if (name === 'novel') {
      if (Z.writing) Z.writing.openNovel();
    } else if (name === 'reading') {
      if (Z.writing) Z.writing.openReading();
    } else if (name === 'cards') {
      renderCards();
    } else if (name === 'settings') {
      syncSettings();
    } else if (name === 'divination') {
      if (Z.extras) Z.extras.openDivination();
    } else if (name === 'letters') {
      if (Z.extras) Z.extras.openLetters();
    } else if (name === 'game') {
      if (Z.extras) Z.extras.openGame();
    } else if (name === 'period') {
      if (Z.more) Z.more.openPeriod();
    } else if (name === 'survey') {
      if (Z.more) Z.more.openSurvey();
    } else if (name === 'mood') {
      if (Z.more) Z.more.openMood();
    }
  }

  function switchTo(name) {
    const target = screenEl(name);
    if (!target) return false;
    const cur = currentScreen();
    if (cur === name) return true;
    if (cur) {
      leaveScreen(cur);
      const old = screenEl(cur);
      if (old) old.classList.remove('active');
    }
    target.classList.add('active');
    const sc = target.querySelector('.scroll');
    if (sc && name !== 'chat' && name !== 'moments') sc.scrollTop = 0;
    enterScreen(name);
    return true;
  }

  function go(name, opts) {
    const o = opts || {};
    if (!screenEl(name)) return;
    const cur = stack[stack.length - 1];
    if (name === cur && !o.tab) {
      enterScreen(name);
      return;
    }
    if (!switchTo(name)) return;
    if (o.tab) stack = [name];
    else stack.push(name);
  }

  function back() {
    if (stack.length <= 1) {
      const cur = currentScreen();
      if (cur && cur !== 'chats') {
        switchTo('chats');
        stack = ['chats'];
      }
      return;
    }
    stack.pop();
    switchTo(stack[stack.length - 1]);
  }

  Z.go = go;
  Z.back = back;

  function updateHints() {
    const total = S().cards.length;
    const el = $('#cardCountHint');
    if (el) el.textContent = total + ' 张字卡';
    const mood = $('#moodHint');
    if (mood) mood.textContent = paceLabel();
    const pace = $('#paceNote');
    if (pace) pace.textContent = '当前像是：' + paceLabel();
    updateProfileTexts();
  }

  /* ================= 个人资料 ================= */
  function paintAvatar(el, kind) {
    if (!el) return;
    const src = kind === 'char' ? S().profile.avatarChar : S().profile.avatarUser;
    const emoji = kind === 'char' ? (S().profile.charEmoji || '🌙') : (S().profile.userEmoji || '🌸');
    el.innerHTML = src ? '<img src="' + esc(src) + '" alt="">' : esc(emoji);
  }

  function updateProfileTexts() {
    const p = S().profile;
    const meName = $('#meName');
    if (meName) meName.textContent = p.user;
    const meSign = $('#meSign');
    if (meSign) meSign.textContent = p.userSign || '';
    const coverName = $('#coverName');
    if (coverName) coverName.textContent = p.user;
    const chatTitle = $('#chatTitle');
    if (chatTitle) chatTitle.textContent = (Z.activeContact && Z.activeContact()) ? p.char : '还没有梦角';
    const callName = $('#callName');
    if (callName) callName.textContent = (Z.activeContact && Z.activeContact()) ? p.char : 'TA';

    const charName = $('#inpCharName');
    if (charName && document.activeElement !== charName) charName.value = p.char;
    const charSign = $('#inpCharSign');
    if (charSign && document.activeElement !== charSign) charSign.value = p.charSign || '';
    const userName = $('#inpUserName');
    if (userName && document.activeElement !== userName) userName.value = p.user;
    const userSign = $('#inpUserSign');
    if (userSign && document.activeElement !== userSign) userSign.value = p.userSign || '';

    paintAvatar($('#meAvatar'), 'user');
    paintAvatar($('#coverAvatar'), 'user');
    paintAvatar($('#setCharAvatar'), 'char');
    paintAvatar($('#setUserAvatar'), 'user');
    paintAvatar($('#callAvatar'), 'char');
    paintAvatar($('#typingAvatar'), 'char');
    paintAvatar($('#quickAvatar'), 'user');
  }

  function refreshProfileEverywhere() {
    clearTimeout(profileTimer);
    profileTimer = setTimeout(function () {
      if (Z.chat) { Z.chat.renderList(); Z.chat.render(); }
      if (Z.social) Z.social.renderMoments();
      if (Z.writing) Z.writing.renderNovel();
    }, 220);
  }

  function syncContactFromProfile(field) {
    const c = Z.activeContact ? Z.activeContact() : null;
    if (!c) return;
    if (field === 'char') c.name = S().profile.char;
    else if (field === 'charSign') c.sign = S().profile.charSign || '';
  }

  function refreshAppearance() {
    const chat = $('#viewport');
    const bg = S().settings.chatBg || '';
    if (chat) {
      chat.classList.toggle('has-chat-bg', !!bg);
      chat.style.setProperty('--chat-bg', bg ? 'url("' + bg + '")' : 'none');
      const scroller = $('#chatScroll');
      if (scroller) scroller.style.backgroundImage = bg ? 'url("' + bg + '")' : '';
    }
    const cover = $('#momentsCover');
    const mBg = S().profile.momentsCover || '';
    if (cover) {
      cover.style.backgroundImage = mBg ? 'linear-gradient(180deg, rgba(20,12,30,.18), rgba(20,12,30,.55)), url("' + mBg + '")' : '';
      cover.classList.toggle('has-image', !!mBg);
    }
    if (Z.call && Z.call.applyBg) Z.call.applyBg();

    const chatHint = $('#chatBgHint');
    if (chatHint) chatHint.textContent = bg ? '已使用自定义图片' : '默认的浅灰';
    const momentHint = $('#momentBgHint');
    if (momentHint) momentHint.textContent = mBg ? '已使用自定义封面' : '默认的月亮封面';
    const callHint = $('#callBgHint');
    if (callHint) callHint.textContent = S().settings.callBg ? '已使用自定义图片' : '默认的夜色';
  }

  function chooseBg(kind) {
    pendingBg = kind;
    const map = { chat: '#chatBgFile', moment: '#momentBgFile', call: '#callBgFile' };
    const input = $(map[kind]);
    if (!input) return;
    input.value = '';
    input.click();
  }

  function bindBgInputs() {
    const defs = [
      { kind: 'chat', id: '#chatBgFile', apply: function (data) { S().settings.chatBg = data; } },
      { kind: 'moment', id: '#momentBgFile', apply: function (data) { S().profile.momentsCover = data; } },
      { kind: 'call', id: '#callBgFile', apply: function (data) { S().settings.callBg = data; } }
    ];
    defs.forEach(function (def) {
      const input = $(def.id);
      if (!input) return;
      input.addEventListener('change', function () {
        const file = input.files && input.files[0];
        input.value = '';
        if (!file) return;
        Z.compressImage(file, 1280, 0.8).then(function (data) {
          def.apply(data);
          Z.save();
          refreshAppearance();
          if (Z.social) Z.social.renderMoments();
          Z.toast('背景已更新');
        }).catch(function () {
          Z.toast('这张图片没能读取，换一张试试');
        });
      });
    });
  }

  function resetBg(kind) {
    if (kind === 'chat') S().settings.chatBg = '';
    else if (kind === 'moment') S().profile.momentsCover = '';
    else if (kind === 'call') S().settings.callBg = '';
    Z.save();
    refreshAppearance();
    if (Z.social) Z.social.renderMoments();
    Z.toast('已恢复默认背景');
  }

  /* ================= 回复节奏 ================= */
  function paceLabel() {
    const s = S().settings;
    const avg = (Number(s.readMin) + Number(s.readMax)) / 2;
    if (avg <= 1.2) return '几乎秒回';
    if (avg <= 2.6) return '自然回信';
    if (avg <= 5) return '慢热回信';
    return '高冷 · 很久才回';
  }

  function fmtNum(n) {
    const v = Math.round(Number(n) * 10) / 10;
    return String(v).replace(/\.0$/, '');
  }

  function syncSettings() {
    const p = S().profile;
    const s = S().settings;
    const set = function (id, value) {
      const el = $(id);
      if (el && document.activeElement !== el) el.value = value;
    };
    set('#inpCharName', p.char);
    set('#inpCharSign', p.charSign || '');
    set('#inpUserName', p.user);
    set('#inpUserSign', p.userSign || '');

    set('#inpReadMin', s.readMin);
    set('#inpReadMax', s.readMax);
    set('#inpGapMin', s.gapMin);
    set('#inpGapMax', s.gapMax);
    set('#inpStealChance', s.stealChance);
    set('#inpOfflineChance', s.offlineChance);
    set('#inpCallChance', s.callChance);
    set('#inpReadNoReplyChance', s.readNoReplyChance);

    const bools = [
      ['#swTyping', 'typing'],
      ['#swMoment', 'momentAuto'],
      ['#swWatch', 'watchAuto'],
      ['#swMusic', 'musicAuto'],
      ['#swVoice', 'voice'],
      ['#swSteal', 'steal'],
      ['#swProactive', 'proactive'],
      ['#swOffline', 'offlineMakeup'],
      ['#swAutoCall', 'autoCall'],
      ['#swReadReceipt', 'readReceipt'],
      ['#swReadNoReply', 'readNoReply'],
      ['#swEmojiMix', 'emojiMix'],
      ['#swVoiceClips', 'voiceClips']
    ];
    bools.forEach(function (pair) {
      const el = $(pair[0]);
      if (el) el.checked = S().settings[pair[1]] !== false;
    });
    const notifyEl = $('#swNotify');
    if (notifyEl) notifyEl.checked = !!s.notify;

    syncRangeOutputs();
    updateProfileTexts();
    refreshAppearance();
    renderCharManager();
    renderAvatarLibrary();
    renderSignPreview();
    renderVoiceClips();
    renderStatusLibrary();
    updateNotifyHint();
  }

  function syncRangeOutputs() {
    const s = S().settings;
    const pace = $('#paceNote');
    if (pace) pace.textContent = '当前像是：' + paceLabel();
    const mood = $('#moodHint');
    if (mood) mood.textContent = paceLabel();
  }

  function bindSettings() {
    const pairs = [
      ['#inpCharName', 'char'],
      ['#inpCharSign', 'charSign'],
      ['#inpUserName', 'user'],
      ['#inpUserSign', 'userSign']
    ];
    pairs.forEach(function (pair) {
      const el = $(pair[0]);
      if (!el) return;
      el.addEventListener('input', function () {
        S().profile[pair[1]] = el.value;
        syncContactFromProfile(pair[1]);
        Z.save();
        updateProfileTexts();
        refreshProfileEverywhere();
      });
      el.addEventListener('blur', function () {
        if (pair[1] === 'char' || pair[1] === 'user') {
          if (!el.value.trim()) {
            el.value = pair[1] === 'char' ? 'TA' : '我';
            S().profile[pair[1]] = el.value;
            syncContactFromProfile(pair[1]);
            Z.save();
            updateProfileTexts();
          }
        }
      });
    });

    bindReadInputs();
    bindGapInputs();
    bindNumberInput('#inpStealChance', 'stealChance', 0, 100);
    bindNumberInput('#inpOfflineChance', 'offlineChance', 0, 100);
    bindNumberInput('#inpCallChance', 'callChance', 0, 100);
    bindNumberInput('#inpReadNoReplyChance', 'readNoReplyChance', 0, 100);

    const switches = [
      ['#swTyping', 'typing'],
      ['#swMoment', 'momentAuto'],
      ['#swWatch', 'watchAuto'],
      ['#swMusic', 'musicAuto'],
      ['#swVoice', 'voice'],
      ['#swSteal', 'steal'],
      ['#swProactive', 'proactive'],
      ['#swOffline', 'offlineMakeup'],
      ['#swAutoCall', 'autoCall'],
      ['#swReadReceipt', 'readReceipt'],
      ['#swReadNoReply', 'readNoReply'],
      ['#swEmojiMix', 'emojiMix'],
      ['#swVoiceClips', 'voiceClips'],
      ['#swNotify', 'notify']
    ];
    switches.forEach(function (pair) {
      const el = $(pair[0]);
      if (!el) return;
      el.addEventListener('change', function () {
        S().settings[pair[1]] = el.checked;
        Z.save();
        if (pair[1] === 'notify' && el.checked) {
          Z.requestNotify().then(function (p) {
            if (p !== 'granted') { el.checked = false; S().settings.notify = false; Z.save(); }
            updateNotifyHint();
          });
        }
        if (pair[1] === 'autoCall' && Z.chat && Z.chat.rescheduleAutoCall) Z.chat.rescheduleAutoCall();
        if (pair[1] === 'proactive' && Z.chat && Z.chat.rescheduleProactive) Z.chat.rescheduleProactive();
      });
    });
  }

  function bindReadInputs() {
    const minEl = $('#inpReadMin');
    const maxEl = $('#inpReadMax');

    function clamp(v, fallback) {
      let n = Number(v);
      if (!isFinite(n) || n <= 0) n = fallback;
      return Math.round(Math.min(120, Math.max(0.5, n)) * 10) / 10;
    }

    function commit(which, force) {
      let min = clamp(minEl && minEl.value, S().settings.readMin || 0.8);
      let max = clamp(maxEl && maxEl.value, S().settings.readMax || 2.2);
      if (max < min) {
        if (which === 'min') max = min;
        else min = max;
      }
      S().settings.readMin = min;
      S().settings.readMax = max;
      if (minEl && (force || document.activeElement !== minEl)) minEl.value = min;
      if (maxEl && (force || document.activeElement !== maxEl)) maxEl.value = max;
      Z.save();
      syncRangeOutputs();
    }

    if (minEl) {
      minEl.addEventListener('input', function () { commit('min', false); });
      minEl.addEventListener('blur', function () { commit('min', true); });
    }
    if (maxEl) {
      maxEl.addEventListener('input', function () { commit('max', false); });
      maxEl.addEventListener('blur', function () { commit('max', true); });
    }
  }

  function bindNumberInput(selector, key, min, max) {
    const el = $(selector);
    if (!el) return;
    function clamp() {
      let n = Number(el.value);
      if (!isFinite(n)) n = Number(S().settings[key]) || min;
      n = Math.round(Math.min(max, Math.max(min, n)));
      S().settings[key] = n;
      el.value = n;
      Z.save();
      syncRangeOutputs();
    }
    el.addEventListener('input', function () {
      const n = Number(el.value);
      if (isFinite(n)) {
        S().settings[key] = Math.min(max, Math.max(min, n));
        Z.save();
      }
    });
    el.addEventListener('blur', clamp);
  }

  function bindGapInputs() {
    const minEl = $('#inpGapMin');
    const maxEl = $('#inpGapMax');
    function clampInt(v, fallback) {
      let n = Number(v);
      if (!isFinite(n) || n <= 0) n = fallback;
      return Math.round(Math.min(30, Math.max(5, n)));
    }
    function commit(which, force) {
      let min = clampInt(minEl && minEl.value, S().settings.gapMin || 5);
      let max = clampInt(maxEl && maxEl.value, S().settings.gapMax || 30);
      if (max < min) {
        if (which === 'min') max = min;
        else min = max;
      }
      S().settings.gapMin = min;
      S().settings.gapMax = max;
      if (minEl && (force || document.activeElement !== minEl)) minEl.value = min;
      if (maxEl && (force || document.activeElement !== maxEl)) maxEl.value = max;
      Z.save();
    }
    if (minEl) {
      minEl.addEventListener('input', function () { commit('min', false); });
      minEl.addEventListener('blur', function () { commit('min', true); });
    }
    if (maxEl) {
      maxEl.addEventListener('input', function () { commit('max', false); });
      maxEl.addEventListener('blur', function () { commit('max', true); });
    }
  }

  /* ================= 状态库 ================= */
  function renderStatusLibrary() {
    const host = $('#statusGroupList');
    if (!host) return;
    const groups = S().statusGroups || [];
    if (!groups.length) {
      host.innerHTML = '<div class="char-manager-empty">还没有状态分组。<br>点上面的「＋ 新建分组」添加一组状态。</div>';
      return;
    }
    host.innerHTML = groups.map(function (g, i) {
      return '<div class="status-group-item" data-status-group="' + esc(g.id) + '" ' + colorVars(groupColor(i)) + '>' +
        '<div class="status-group-head">' +
        '<span class="group-dot"></span><b>' + esc(g.name) + '</b>' +
        '<span class="status-weight-wrap">权重<input class="status-weight" type="number" min="1" max="99" value="' + (g.weight || 1) + '" /></span>' +
        '<button class="text-link danger" type="button" data-del-status-group="' + esc(g.id) + '">删除</button>' +
        '</div>' +
        '<textarea class="status-items" rows="' + Math.max(3, Math.min(9, (g.items || []).length)) + '" placeholder="一行一条状态">' + esc((g.items || []).join('\n')) + '</textarea>' +
        '</div>';
    }).join('');
  }

  function addStatusGroupModal() {
    Z.openModal({
      title: '新建状态分组',
      body:
        '<div class="field"><label>分组名称</label><input type="text" id="newStatusGroupName" maxlength="20" placeholder="比如：日常 / 工作 / 心情" data-autofocus /></div>' +
        '<div class="field"><label>权重（越大越常出现）</label><input type="number" id="newStatusGroupWeight" min="1" max="99" value="1" /></div>' +
        '<div class="field"><label>状态（一行一条）</label><textarea id="newStatusItems" style="min-height:100px" placeholder="在线&#10;刚睡醒&#10;在想你"></textarea></div>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '创建', kind: 'primary',
          onClick: function (card) {
            const name = ($('#newStatusGroupName', card).value || '').trim();
            if (!name) { Z.toast('先写个分组名'); return false; }
            const items = ($('#newStatusItems', card).value || '').split(/\r?\n/)
              .map(function (x) { return x.trim(); }).filter(Boolean);
            if (!items.length) { Z.toast('至少写一条状态'); return false; }
            if (!S().statusGroups) S().statusGroups = [];
            S().statusGroups.push({
              id: Z.uid('sg'), name: name,
              weight: Math.max(1, Math.min(99, Number($('#newStatusGroupWeight', card).value) || 1)),
              items: items
            });
            Z.save();
            renderStatusLibrary();
            Z.toast('状态分组已创建');
          }
        }
      ]
    });
  }

  function bindStatusLibrary() {
    const host = $('#statusGroupList');
    if (!host) return;
    host.addEventListener('change', function (e) {
      const item = e.target.closest('[data-status-group]');
      if (!item) return;
      const g = (S().statusGroups || []).find(function (x) { return x.id === item.dataset.statusGroup; });
      if (!g) return;
      if (e.target.classList.contains('status-weight')) {
        g.weight = Math.max(1, Math.min(99, Number(e.target.value) || 1));
        e.target.value = g.weight;
        Z.save();
      }
    });
    host.addEventListener('input', function (e) {
      if (!e.target.classList.contains('status-items')) return;
      const item = e.target.closest('[data-status-group]');
      if (!item) return;
      const g = (S().statusGroups || []).find(function (x) { return x.id === item.dataset.statusGroup; });
      if (!g) return;
      g.items = String(e.target.value || '').split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
      Z.save();
    });
    host.addEventListener('click', function (e) {
      const del = e.target.closest('[data-del-status-group]');
      if (!del) return;
      const g = (S().statusGroups || []).find(function (x) { return x.id === del.dataset.delStatusGroup; });
      if (!g) return;
      Z.confirm({
        title: '删除状态分组「' + g.name + '」？',
        text: '这一组里的状态会一起删除。',
        yes: '删除',
        onYes: function () {
          S().statusGroups = (S().statusGroups || []).filter(function (x) { return x.id !== g.id; });
          Z.save();
          renderStatusLibrary();
          Z.toast('已删除状态分组');
        }
      });
    });
  }

  /* ================= 梦角管理 ================= */
  function renderCharManager() {
    const host = $('#charManagerList');
    if (!host) return;
    const contacts = S().contacts || [];
    if (!contacts.length) {
      host.innerHTML = '<div class="char-manager-empty">还没有梦角。<br>点上面的「＋ 新增梦角」写一个只属于你的角色。</div>';
      return;
    }
    host.innerHTML = contacts.map(function (c) {
      const active = c.id === S().activeContact;
      const count = (S().messages || []).filter(function (m) { return (m.charId || '') === c.id; }).length;
      return '<div class="char-manager-item' + (active ? ' active' : '') + '" data-char-id="' + esc(c.id) + '">' +
        '<span class="avatar avatar-sm char">' + (c.avatar
          ? '<img src="' + esc(c.avatar) + '" alt="">'
          : esc(c.emoji || '🌙')) + '</span>' +
        '<span class="char-manager-main"><b>' + esc(c.name) +
        (active ? ' <em class="char-current">当前</em>' : '') + '</b>' +
        '<small>' + esc(c.sign || '还没有签名') + ' · ' + count + ' 条消息</small></span>' +
        '<span class="char-manager-actions">' +
        '<button class="card-tool" type="button" data-char-edit="' + esc(c.id) + '" aria-label="编辑">✎</button>' +
        '<button class="card-tool" type="button" data-char-del="' + esc(c.id) + '" aria-label="删除">✕</button>' +
        '</span></div>';
    }).join('');
  }

  function switchContact(id) {
    if (!id || id === S().activeContact) return;
    if (!Z.setActiveContact(id)) return;
    if (Z.refreshProfile) Z.refreshProfile();
    if (Z.chat) { Z.chat.renderList(); Z.chat.render(); }
    renderCharManager();
    renderAvatarLibrary();
    const c = (S().contacts || []).find(function (x) { return x.id === id; });
    Z.toast('已切换到 ' + (c ? c.name : '新梦角'));
  }

  function deleteContact(id) {
    const c = (S().contacts || []).find(function (x) { return x.id === id; });
    if (!c) return;
    if ((S().contacts || []).length <= 1) { Z.toast('至少要留一个梦角'); return; }
    Z.confirm({
      title: '删除 ' + c.name + '？',
      text: '与 TA 的聊天记录也会一起删除。字卡库和朋友圈不受影响。',
      yes: '删除',
      onYes: function () {
        S().contacts = S().contacts.filter(function (x) { return x.id !== id; });
        S().messages = S().messages.filter(function (m) { return (m.charId || id) !== id; });
        if (S().unreadChats) delete S().unreadChats[id];
        if (S().charStatuses) delete S().charStatuses[id];
        if (S().activeContact === id) {
          S().activeContact = S().contacts[0].id;
          Z.syncProfileFromContact(S());
        }
        Z.flushSave();
        if (Z.refreshProfile) Z.refreshProfile();
        if (Z.chat) { Z.chat.renderList(); Z.chat.render(); }
        renderCharManager();
        renderAvatarLibrary();
        Z.toast('已删除 ' + c.name);
      }
    });
  }

  function bindCharManager() {
    const host = $('#charManagerList');
    if (!host) return;
    host.addEventListener('click', function (e) {
      const del = e.target.closest('[data-char-del]');
      if (del) { deleteContact(del.dataset.charDel); return; }
      const edit = e.target.closest('[data-char-edit]');
      if (edit) { if (Z.contacts && Z.contacts.edit) Z.contacts.edit(edit.dataset.charEdit); return; }
      const row = e.target.closest('[data-char-id]');
      if (row) switchContact(row.dataset.charId);
    });
    Z.on('contact', function () {
      renderCharManager();
      renderAvatarLibrary();
    });
  }

  /* ================= 头像库 ================= */
  function renderAvatarLibrary() {
    ['user', 'char'].forEach(function (who) {
      const host = $(who === 'user' ? '#userAvatarLibrary' : '#charAvatarLibrary');
      if (!host) return;
      const list = (S().avatars || []).filter(function (a) { return a && a.who === who; });
      const active = who === 'user'
        ? S().profile.avatarUser
        : ((Z.activeContact && Z.activeContact()) || {}).avatar;
      if (!list.length) {
        host.innerHTML = '<span class="avatar-lib-empty">还没有上传过头像</span>';
        return;
      }
      host.innerHTML = list.map(function (a) {
        return '<span class="avatar-lib-item' + (a.data === active ? ' active' : '') + '" data-avatar-pick="' + esc(a.id) + '" role="button" tabindex="0">' +
          '<img src="' + esc(a.data) + '" alt="">' +
          '<button type="button" class="avatar-lib-del" data-avatar-del="' + esc(a.id) + '" aria-label="删除">✕</button></span>';
      }).join('');
    });
  }

  function pickAvatarFromLibrary(id) {
    const a = (S().avatars || []).find(function (x) { return x.id === id; });
    if (!a) return;
    if (a.who === 'char') {
      S().profile.avatarChar = a.data;
      const c = Z.activeContact ? Z.activeContact() : null;
      if (c) c.avatar = a.data;
    } else {
      S().profile.avatarUser = a.data;
    }
    Z.save();
    updateProfileTexts();
    if (Z.chat) { Z.chat.renderList(); Z.chat.render(); }
    if (Z.social) Z.social.renderMoments();
    renderAvatarLibrary();
    renderCharManager();
    Z.toast('头像已切换');
  }

  function deleteAvatarFromLibrary(id) {
    S().avatars = (S().avatars || []).filter(function (x) { return x.id !== id; });
    Z.save();
    renderAvatarLibrary();
    Z.toast('已从头像库移除');
  }

  function bindAvatarLibrary() {
    document.addEventListener('click', function (e) {
      const del = e.target.closest('[data-avatar-del]');
      if (del) { e.stopPropagation(); deleteAvatarFromLibrary(del.dataset.avatarDel); return; }
      const pick = e.target.closest('[data-avatar-pick]');
      if (pick) { pickAvatarFromLibrary(pick.dataset.avatarPick); return; }
    });
  }

  /* ================= 签名图片 ================= */
  function renderSignPreview() {
    const box = $('#userSignPreview');
    const hint = $('#userSignHint');
    const src = S().profile.userSignImg || '';
    if (box) {
      box.hidden = !src;
      box.innerHTML = src ? '<img src="' + esc(src) + '" alt="我的签名">' : '';
    }
    if (hint) hint.textContent = src ? '已上传 · TA 偶尔会引用' : '未上传 · TA 偶尔会引用';
  }

  function uploadUserSign() {
    const input = $('#userSignFile');
    if (!input) return;
    input.value = '';
    input.click();
  }

  function bindUserSign() {
    const input = $('#userSignFile');
    if (!input) return;
    input.addEventListener('change', function () {
      const file = input.files && input.files[0];
      input.value = '';
      if (!file) return;
      Z.compressImage(file, 1000, 0.8).then(function (data) {
        S().profile.userSignImg = data;
        Z.save();
        renderSignPreview();
        Z.toast('签名图片已保存');
      }).catch(function () {
        Z.toast('图片读取失败，换一张试试');
      });
    });
  }

  /* ================= 语音片段 ================= */
  function readAsDataURL(file) {
    return new Promise(function (resolve, reject) {
      const r = new FileReader();
      r.onload = function () { resolve(String(r.result || '')); };
      r.onerror = function () { reject(r.error || new Error('read failed')); };
      r.readAsDataURL(file);
    });
  }

  function renderVoiceClips() {
    const hint = $('#voiceClipHint');
    if (!hint) return;
    const n = (S().voiceClips || []).length;
    hint.textContent = n + ' 段 · 最多 8 段' + (n ? ' · 通话时会随机播放' : '');
  }

  function addVoiceClips() {
    const input = $('#voiceClipFile');
    if (!input) return;
    input.value = '';
    input.click();
  }

  function bindVoiceClips() {
    const input = $('#voiceClipFile');
    if (!input) return;
    input.addEventListener('change', async function () {
      const files = Array.from(input.files || []);
      input.value = '';
      if (!files.length) return;
      if (!S().voiceClips) S().voiceClips = [];
      let added = 0;
      for (let i = 0; i < files.length && S().voiceClips.length < 8; i++) {
        const f = files[i];
        if (f.size > 2.5 * 1024 * 1024) { Z.toast('「' + f.name + '」太大了，换一段短一点的'); continue; }
        try {
          const data = await readAsDataURL(f);
          S().voiceClips.push({ id: Z.uid('vc'), name: f.name || ('片段 ' + (S().voiceClips.length + 1)), data: data, ts: Date.now() });
          added++;
        } catch (e) { /* skip */ }
      }
      Z.flushSave();
      renderVoiceClips();
      if (added) Z.toast('已添加 ' + added + ' 段语音' + (files.length > added ? '（最多 8 段）' : ''));
      else Z.toast('没有可添加的音频');
    });
  }

  function manageVoiceClips() {
    const clips = S().voiceClips || [];
    Z.openModal({
      title: '我的语音片段',
      body: clips.length
        ? '<div class="voice-clip-list">' + clips.map(function (c) {
            return '<div class="voice-clip-item" data-clip-row="' + esc(c.id) + '">' +
              '<span class="voice-clip-name">🎙️ ' + esc(c.name || '语音片段') + '</span>' +
              '<span class="voice-clip-actions">' +
              '<button class="ghost-btn small" type="button" data-clip-play="' + esc(c.id) + '">试听</button>' +
              '<button class="card-tool" type="button" data-clip-del="' + esc(c.id) + '" aria-label="删除">✕</button>' +
              '</span></div>';
          }).join('') + '</div>' +
          '<p class="field-hint">通话朗读字卡时会优先随机播放这些片段；关掉「用上传的音频朗读字卡」就会改用系统语音。</p>'
        : '<p class="field-hint">还没有上传语音。点「上传音频」选一段你录的短音频吧。</p>',
      actions: [{ label: '关闭', kind: 'primary' }],
      onOpen: function (card) {
        card.addEventListener('click', function (e) {
          const play = e.target.closest('[data-clip-play]');
          if (play) {
            const c = clips.find(function (x) { return x.id === play.dataset.clipPlay; });
            if (c) {
              try {
                const a = new Audio(c.data);
                a.play().catch(function () { Z.toast('这段音频播放不了'); });
              } catch (err) { Z.toast('这段音频播放不了'); }
            }
            return;
          }
          const del = e.target.closest('[data-clip-del]');
          if (del) {
            S().voiceClips = (S().voiceClips || []).filter(function (x) { return x.id !== del.dataset.clipDel; });
            Z.flushSave();
            renderVoiceClips();
            const row = del.closest('[data-clip-row]');
            if (row) row.remove();
            Z.toast('已删除这段语音');
          }
        });
      }
    });
  }

  /* ================= 通知 ================= */
  function updateNotifyHint() {
    const hint = $('#notifyHint');
    if (!hint) return;
    let text = '未授权';
    if (typeof Notification === 'undefined') text = '这个浏览器不支持';
    else if (Notification.permission === 'granted') text = '已允许';
    else if (Notification.permission === 'denied') text = '已被拒绝 · 去浏览器设置里改';
    hint.textContent = text + (S().settings.notify ? ' · 已开启' : '');
  }

  function notifyRequest() {
    Z.requestNotify().then(function (p) {
      updateNotifyHint();
      if (p === 'granted') {
        S().settings.notify = true;
        Z.save();
        const el = $('#swNotify');
        if (el) el.checked = true;
        Z.toast('通知已开启');
      } else if (p === 'denied') {
        Z.toast('通知被拒绝了，可以在浏览器设置里重新允许');
      } else {
        Z.toast('还没有授权通知');
      }
    });
  }

  function notifyTest() {
    Z.toast('5 秒后发一条测试通知，可以先切到别的页面', 2400);
    setTimeout(function () {
      if (typeof Notification === 'undefined') { Z.toast('这个浏览器不支持通知'); return; }
      if (Notification.permission !== 'granted') { Z.toast('请先允许通知权限'); return; }
      const title = (S().profile.char || 'TA') + ' 想你了';
      const opts = {
        body: '这是一条 5 秒测试通知。',
        tag: 'zmk-test',
        icon: S().profile.avatarChar || S().profile.avatarUser || ''
      };
      try {
        if (navigator.serviceWorker && navigator.serviceWorker.ready) {
          navigator.serviceWorker.ready.then(function (reg) {
            try { reg.showNotification(title, opts); } catch (e) { new Notification(title, opts); }
          }).catch(function () { try { new Notification(title, opts); } catch (e) { /* ignore */ } });
        } else {
          new Notification(title, opts);
        }
      } catch (e) {
        try { new Notification(title, opts); } catch (e2) { /* ignore */ }
      }
    }, 5000);
  }

  /* ================= 头像 ================= */

  function chooseAvatar(kind) {
    const isChar = kind === 'char';
    Z.sheet([
      {
        label: '从相册选择图片',
        sub: '会压缩后保存在本地',
        onClick: function () {
          pendingAvatar = kind;
          const input = $('#hiddenFile');
          if (input) {
            input.accept = 'image/*';
            input.click();
          }
        }
      },
      {
        label: '恢复默认表情',
        sub: isChar ? (S().profile.charEmoji || '🌙') : (S().profile.userEmoji || '🌸'),
        onClick: function () {
          if (isChar) {
            S().profile.avatarChar = '';
            const c = Z.activeContact ? Z.activeContact() : null;
            if (c) c.avatar = '';
          } else {
            S().profile.avatarUser = '';
          }
          Z.save();
          updateProfileTexts();
          if (Z.chat) { Z.chat.renderList(); Z.chat.render(); }
          if (Z.social) Z.social.renderMoments();
          Z.toast('已恢复默认头像');
        }
      }
    ]);
  }

  function applyAvatarData(who, data, addToLibrary) {
    if (addToLibrary) {
      if (!S().avatars) S().avatars = [];
      S().avatars.push({ id: Z.uid('av'), who: who, data: data, ts: Date.now() });
      if (S().avatars.length > 40) S().avatars = S().avatars.slice(-40);
    }
    if (who === 'char') {
      S().profile.avatarChar = data;
      const c = Z.activeContact ? Z.activeContact() : null;
      if (c) c.avatar = data;
    } else {
      S().profile.avatarUser = data;
    }
    Z.save();
    updateProfileTexts();
    if (Z.chat) { Z.chat.renderList(); Z.chat.render(); }
    if (Z.social) Z.social.renderMoments();
    renderAvatarLibrary();
    renderCharManager();
  }

  function bindAvatar() {
    document.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-avatar]');
      if (!btn) return;
      chooseAvatar(btn.dataset.avatar === 'char' ? 'char' : 'user');
    });

    const input = $('#hiddenFile');
    if (!input) return;
    input.addEventListener('change', function () {
      const file = input.files && input.files[0];
      input.value = '';
      if (!file || !pendingAvatar) return;
      const isLib = pendingAvatar.indexOf('lib-') === 0;
      const who = (pendingAvatar === 'char' || pendingAvatar === 'lib-char') ? 'char' : 'user';
      Z.compressImage(file, 560, 0.82).then(function (data) {
        applyAvatarData(who, data, isLib);
        Z.toast('头像已更新');
      }).catch(function () {
        Z.toast('这张图片没能读取，换一张试试');
      });
    });
  }

  /* ================= 字卡库 ================= */
  function renderSceneChips() {
    const host = $('#sceneChips');
    if (!host) return;
    host.innerHTML = Z.SCENES.map(function (s) {
      const count = S().cards.filter(function (c) { return c.scene === s.key; }).length;
      return '<button class="scene-chip' + (s.key === cardScene ? ' active' : '') + '" type="button" data-scene="' + s.key + '">' +
        '<span>' + s.emoji + '</span>' + esc(s.name) + '<span style="opacity:.5;font-size:10px">' + count + '</span></button>';
    }).join('');
  }

  let cardGroupState = {};
  let cardTab = 'main';
  let cardsView = 'list';
  let cardSearch = '';
  let cardFilter = 'all';

  const GROUP_COLORS = [
    { dot: '#a98bd3', soft: '#f1ebf9', ink: '#7d5aad' },
    { dot: '#e3a76f', soft: '#fbf1e5', ink: '#a97438' },
    { dot: '#e5c65a', soft: '#fbf6e0', ink: '#a3831f' },
    { dot: '#7fbf9e', soft: '#e9f7f0', ink: '#3f8a67' },
    { dot: '#7ea6d9', soft: '#eaf2fc', ink: '#4a75a8' },
    { dot: '#d98fb3', soft: '#fbeaf2', ink: '#a95278' }
  ];
  const LOOSE_COLOR = { dot: '#b9b4be', soft: '#f2f1f4', ink: '#7f7a86' };

  function groupColor(index) { return GROUP_COLORS[index % GROUP_COLORS.length]; }

  function colorVars(color) {
    return 'style="--dot:' + color.dot + ';--dot-soft:' + color.soft + ';--dot-ink:' + color.ink + '"';
  }

  function sceneGroups(scene) {
    return (S().cardGroups || []).filter(function (g) { return g.scene === scene; });
  }

  function groupOptionsHTML(scene, selected) {
    const groups = sceneGroups(scene);
    return '<option value="">未分组</option>' + groups.map(function (g) {
      return '<option value="' + esc(g.id) + '"' + (g.id === selected ? ' selected' : '') + '>' + esc(g.name) + '</option>';
    }).join('');
  }

  function renderCardGroupSelect() {
    const sel = $('#newCardGroup');
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = groupOptionsHTML(cardScene, prev);
    if (!sceneGroups(cardScene).some(function (g) { return g.id === sel.value; })) sel.value = '';
  }

  const SVG = {
    pin: '<svg viewBox="0 0 24 24"><path d="M9 4h6l-1 6 4 3v2h-5v4l-1 2-1-2v-4H6v-2l4-3z"/></svg>',
    tag: '<svg viewBox="0 0 24 24"><path d="M4 5h7l9 9-6 6-9-9z"/><circle cx="8.5" cy="9.5" r="1"/></svg>',
    edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m14 6 4 4"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M5 7h14M9 7V5h6v2M7 7l1 13h8l1-13"/></svg>',
    chevron: '<svg viewBox="0 0 24 24"><path d="m7 9 5 5 5-5"/></svg>',
    chevronRight: '<svg viewBox="0 0 24 24"><path d="m9 7 5 5-5 5"/></svg>'
  };

  function cardItemHTML(c, color) {
    const gName = c.groupId ? (Z.groupName(c.groupId) || '未分组') : '未分组';
    return '<div class="cards-row' + (c.pinned ? ' pinned' : '') + '" data-card="' + esc(c.id) + '">' +
      '<div class="cards-row-main">' +
      '<p class="cards-row-text">' + esc(c.text) + '</p>' +
      '<div class="cards-row-meta">' +
      '<span class="cards-tag" ' + colorVars(color) + '>' + esc(gName) + '</span>' +
      (c.status ? '<span class="cards-tag" style="--dot-soft:#f4f0e4;--dot-ink:#8b7432">💬 ' + esc(c.status) + '</span>' : '') +
      '<span class="cards-used">用过 ' + (c.used || 0) + ' 次</span>' +
      '</div></div>' +
      '<div class="cards-row-tools">' +
      '<button class="group-ico-btn" type="button" data-pin-card="' + esc(c.id) + '" aria-label="置顶">' + SVG.pin + '</button>' +
      '<button class="group-ico-btn" type="button" data-tag-card="' + esc(c.id) + '" aria-label="标签">' + SVG.tag + '</button>' +
      '<button class="group-ico-btn" type="button" data-edit-card="' + esc(c.id) + '" aria-label="编辑">' + SVG.edit + '</button>' +
      '<button class="group-ico-btn" type="button" data-del-card="' + esc(c.id) + '" aria-label="删除">' + SVG.trash + '</button>' +
      '</div></div>';
  }

  function renderEmojiLibrary() {
    const host = $('#emojiLibGrid');
    if (!host) return;
    const lib = S().emojiLibrary || [];
    host.innerHTML = lib.map(function (e, i) {
      return '<button class="emoji-lib-cell" type="button" data-emoji-lib="' + esc(e) + '">' + esc(e) +
        '<span class="emoji-lib-del" data-del-emoji="' + i + '" role="button" aria-label="删除">×</span></button>';
    }).join('') + '<button class="emoji-lib-cell" type="button" data-add-emoji aria-label="添加 Emoji">＋</button>';
  }

  function renderStickerLibrary() {
    const host = $('#stickerLibGrid');
    if (!host) return;
    const list = S().stickers || [];
    const cells = list.map(function (st) {
      return '<button class="sticker-lib-cell" type="button" data-sticker-lib="' + esc(st.id) + '">' +
        '<img src="' + esc(st.data) + '" alt="表情包" />' +
        '<span class="sticker-lib-del" data-del-sticker="' + esc(st.id) + '" role="button" aria-label="删除">×</span>' +
        '</button>';
    }).join('');
    host.innerHTML = cells + '<button class="sticker-lib-cell sticker-lib-add" type="button" data-add-sticker aria-label="添加表情包">＋</button>';
  }

  function renderCards() {
    renderSceneChips();
    const counter = $('#cardCounter');
    if (counter) counter.textContent = S().cards.length + ' 张字卡';

    $$('#cardsTabs [data-card-tab]').forEach(function (b) {
      b.classList.toggle('active', b.dataset.cardTab === cardTab);
    });
    const mainPane = $('#cardsMainPane');
    const emojiPane = $('#cardsEmojiPane');
    const stickerPane = $('#cardsStickerPane');
    if (mainPane) mainPane.hidden = cardTab !== 'main';
    if (emojiPane) emojiPane.hidden = cardTab !== 'emoji';
    if (stickerPane) stickerPane.hidden = cardTab !== 'sticker';
    const chips = $('#sceneChips');
    if (chips) chips.hidden = cardTab !== 'main';
    const viewBtn = $('[data-action="cards-view"]');
    if (viewBtn) viewBtn.classList.toggle('on', cardsView === 'grid');
    const filterBtn = $('[data-action="cards-filter"]');
    if (filterBtn) filterBtn.classList.toggle('on', cardFilter !== 'all');

    renderEmojiLibrary();
    renderStickerLibrary();

    const host = $('#cardsList');
    if (!host) return;
    host.classList.toggle('grid', cardsView === 'grid');

    let list = S().cards.filter(function (c) { return c.scene === cardScene; });
    if (cardSearch.trim()) {
      const q = cardSearch.trim().toLowerCase();
      list = list.filter(function (c) { return String(c.text || '').toLowerCase().indexOf(q) !== -1; });
    }
    if (cardFilter === 'pinned') list = list.filter(function (c) { return !!c.pinned; });
    else if (cardFilter === 'status') list = list.filter(function (c) { return !!c.status; });
    else if (cardFilter === 'unused') list = list.filter(function (c) { return !c.used; });

    if (!list.length) {
      const first = !S().cards.length;
      host.innerHTML = '<div class="cards-empty"><b>' +
        (cardSearch.trim() ? '没有找到这张字卡' : (first ? '字卡库还是空的' : '这个场景还没有字卡')) +
        '</b>' +
        (first
          ? '先写一句 ' + esc(S().profile.char) + ' 会说的话吧，TA 才有台词回你。'
          : '点下面的「＋ 新增」写一张。场景空着时，会暂时借用「通用」或其它场景的字卡。') +
        '</div>';
      updateHints();
      return;
    }

    const groups = sceneGroups(cardScene);
    const known = {};
    groups.forEach(function (g) { known[g.id] = true; });
    const buckets = groups.map(function (g, i) {
      return {
        id: g.id, name: g.name, loose: false, color: groupColor(i),
        items: list.filter(function (c) { return c.groupId === g.id; })
      };
    });
    buckets.push({
      id: '', name: '未分组', loose: true, color: LOOSE_COLOR,
      items: list.filter(function (c) { return !c.groupId || !known[c.groupId]; })
    });

    host.innerHTML = buckets.map(function (b) {
      const key = b.id || '__none';
      const open = cardGroupState[key] !== false;
      const count = b.items.length;
      const items = b.items.slice().sort(function (a, c) {
        if (!!a.pinned !== !!c.pinned) return a.pinned ? -1 : 1;
        return (c.createdAt || 0) - (a.createdAt || 0);
      });
      const head = '<div class="cards-group-head" ' + colorVars(b.color) + '>' +
        '<button class="cards-group-toggle" type="button" data-toggle-group="' + esc(key) + '">' +
        '<span class="group-dot"></span>' +
        '<span class="group-name">' + esc(b.name) + '</span>' +
        '<span class="group-count">' + count + ' 条</span>' +
        '</button>' +
        '<div class="cards-group-actions">' +
        (b.loose ? '' : '<button class="group-ico-btn" type="button" data-rename-group="' + esc(b.id) + '" aria-label="编辑分组">' + SVG.edit + '</button>') +
        '<button class="group-ico-btn" type="button" data-toggle-group="' + esc(key) + '" aria-label="折叠">' +
        (open ? SVG.chevron : SVG.chevronRight) + '</button>' +
        '</div></div>';
      const body = '<div class="cards-group-body"' + (open ? '' : ' hidden') + '>' +
        (count ? items.map(function (c) { return cardItemHTML(c, b.color); }).join('') : '<div class="cards-group-empty">这个分组还没有字卡</div>') +
        '</div>';
      return '<div class="cards-group" data-group="' + esc(key) + '">' + head + body + '</div>';
    }).join('');
    updateHints();
  }

  function addCard() {
    const el = $('#newCardText');
    if (!el) return false;
    const text = el.value.trim();
    if (!text) { Z.toast('先写一句 TA 的台词'); return false; }
    const statusEl = $('#newCardStatus');
    const status = statusEl ? statusEl.value.trim() : '';
    const groupEl = $('#newCardGroup');
    const groupId = groupEl ? groupEl.value : '';
    const dup = S().cards.some(function (c) { return c.scene === cardScene && c.text.trim() === text; });
    if (dup) { Z.toast('这个场景里已经有同一张字卡了'); return false; }
    S().cards.push({
      id: Z.uid('card'),
      scene: cardScene,
      text: text,
      status: status,
      groupId: groupId,
      pinned: false,
      used: 0,
      createdAt: Date.now()
    });
    Z.save();
    el.value = '';
    if (statusEl) statusEl.value = '';
    if (groupId) cardGroupState[groupId] = true;
    renderCards();
    Z.toast('字卡已放进「' + Z.sceneName(cardScene) + (groupId ? ' · ' + Z.groupName(groupId) : '') + '」', 1500);
    return true;
  }

  function openAddCardModal() {
    const scene = Z.SCENES.find(function (s) { return s.key === cardScene; }) || Z.SCENES[0];
    Z.openModal({
      title: '新增字卡 · ' + scene.name,
      body:
        '<div class="cards-add-form">' +
        '<label>字卡内容<textarea id="newCardText" placeholder="写一句 TA 会说的话…&#10;可以用 {{char}} 代表 TA，{{user}} 代表你。" data-autofocus></textarea></label>' +
        '<label>梦角状态（可选）<input type="text" id="newCardStatus" maxlength="30" placeholder="比如：正在忙 / 在想你" /></label>' +
        '<label>放进分组<select id="newCardGroup">' + groupOptionsHTML(cardScene, '') + '</select></label>' +
        '</div>' +
        '<p class="field-hint">一张字卡 = 一条回复。回复时会从字卡库里随机抽取。</p>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '添加', kind: 'primary',
          onClick: function () { return addCard() !== false; }
        }
      ]
    });
  }

  function addEmojiModal() {
    Z.openModal({
      title: '添加 Emoji',
      body: '<div class="field"><label>Emoji（可以一次粘贴多个，用空格分隔）</label>' +
        '<input type="text" id="newEmojiInput" placeholder="🌙  ✨  🥰" data-autofocus /></div>' +
        '<p class="field-hint">TA 回复时 20% 概率会带上一个 Emoji。最多 80 个。</p>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '添加', kind: 'primary',
          onClick: function (card) {
            const raw = ($('#newEmojiInput', card).value || '').trim();
            if (!raw) { Z.toast('先输入一个 Emoji'); return false; }
            if (!S().emojiLibrary) S().emojiLibrary = [];
            const parts = raw.split(/\s+/).filter(Boolean);
            let added = 0;
            parts.forEach(function (e) {
              if (S().emojiLibrary.indexOf(e) !== -1) return;
              if (S().emojiLibrary.length >= 80) return;
              S().emojiLibrary.push(e);
              added++;
            });
            if (!added) { Z.toast('这些 Emoji 已经在库里了'); return false; }
            Z.save();
            renderCards();
            Z.toast('已添加 ' + added + ' 个 Emoji');
          }
        }
      ]
    });
  }

  function addStickerFromCards() {
    if (Z.chat && Z.chat.addStickerFile) Z.chat.addStickerFile();
    else {
      const input = $('#stickerFile');
      if (input) { input.value = ''; input.click(); }
    }
  }

  function createCardGroup() {
    Z.openModal({
      title: '新建分组',
      body: '<div class="field"><label>分组名称</label><input type="text" id="newGroupName" maxlength="20" placeholder="比如：撒娇 / 深夜 / 哄睡" data-autofocus /></div>' +
        '<p class="field-hint">分组只属于「' + esc(Z.sceneName(cardScene)) + '」这个场景。</p>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '创建', kind: 'primary',
          onClick: function (card) {
            const name = ($('#newGroupName', card).value || '').trim();
            if (!name) { Z.toast('先写个分组名'); return false; }
            if (sceneGroups(cardScene).some(function (g) { return g.name === name; })) { Z.toast('这个分组已经存在了'); return false; }
            const g = { id: Z.uid('cg'), scene: cardScene, name: name };
            if (!S().cardGroups) S().cardGroups = [];
            S().cardGroups.push(g);
            Z.save();
            cardGroupState[g.id] = true;
            renderCards();
            const sel = $('#newCardGroup');
            if (sel) sel.value = g.id;
            Z.toast('分组已创建');
          }
        }
      ]
    });
  }

  function renameCardGroup(id) {
    const g = (S().cardGroups || []).find(function (x) { return x.id === id; });
    if (!g) return;
    Z.openModal({
      title: '编辑分组',
      body: '<div class="field"><label>分组名称</label><input type="text" id="renameGroupName" maxlength="20" value="' + esc(g.name) + '" data-autofocus /></div>' +
        '<p class="field-hint">分组里现在有 ' + S().cards.filter(function (c) { return c.groupId === id; }).length + ' 张字卡。删除分组不会删除字卡。</p>',
      actions: [
        { label: '删除分组', kind: 'danger', onClick: function () { setTimeout(function () { deleteCardGroup(id); }, 80); } },
        { label: '取消', kind: 'ghost' },
        {
          label: '保存', kind: 'primary',
          onClick: function (card) {
            const name = ($('#renameGroupName', card).value || '').trim();
            if (!name) { Z.toast('分组名不能为空'); return false; }
            g.name = name;
            Z.save();
            renderCards();
            Z.toast('已重命名');
          }
        }
      ]
    });
  }

  function deleteCardGroup(id) {
    const g = (S().cardGroups || []).find(function (x) { return x.id === id; });
    if (!g) return;
    const count = S().cards.filter(function (c) { return c.groupId === id; }).length;
    Z.confirm({
      title: '删除分组「' + g.name + '」？',
      text: count ? ('组里的 ' + count + ' 张字卡会退回「未分组」，不会被删除。') : '这个分组里还没有字卡。',
      yes: '删除分组',
      onYes: function () {
        S().cardGroups = (S().cardGroups || []).filter(function (x) { return x.id !== id; });
        S().cards.forEach(function (c) { if (c.groupId === id) c.groupId = ''; });
        delete cardGroupState[id];
        Z.save();
        renderCards();
        Z.toast('分组已删除，字卡退回未分组');
      }
    });
  }

  function openBulkCards() {
    Z.openModal({
      title: '批量添加字卡',
      body:
        '<div class="field"><label>放进哪个场景</label><select id="bulkCardScene">' +
        Z.SCENES.map(function (s) {
          return '<option value="' + s.key + '"' + (s.key === cardScene ? ' selected' : '') + '>' + s.emoji + ' ' + s.name + '</option>';
        }).join('') + '</select></div>' +
        '<div class="field"><label>放进哪个分组</label><select id="bulkCardGroup">' +
        groupOptionsHTML(cardScene, '') + '</select></div>' +
        '<div class="field"><label>每行一张字卡</label>' +
        '<textarea id="bulkCardsInput" placeholder="我在。&#10;今天想我了吗？&#10;过来，让我抱一下。" style="min-height:160px" data-autofocus></textarea>' +
        '<p class="field-hint">支持 {{char}} / {{user}} 占位符。重复的句子会自动跳过。</p></div>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '全部放入', kind: 'primary',
          onClick: function (card) {
            const target = ($('#bulkCardScene', card).value) || cardScene;
            const groupEl = $('#bulkCardGroup', card);
            const groupId = groupEl ? groupEl.value : '';
            const lines = ($('#bulkCardsInput', card).value || '').split(/\n+/)
              .map(function (s) { return s.trim(); }).filter(Boolean);
            if (!lines.length) { Z.toast('还没有内容'); return false; }
            let added = 0;
            lines.forEach(function (text) {
              const dup = S().cards.some(function (c) { return c.scene === target && c.text.trim() === text; });
              if (dup) return;
              S().cards.push({
                id: Z.uid('card'), scene: target, text: text, groupId: groupId, used: 0, createdAt: Date.now()
              });
              added++;
            });
            Z.save();
            cardScene = target;
            if (groupId) cardGroupState[groupId] = true;
            renderCards();
            Z.toast(added ? ('已添加 ' + added + ' 张到「' + Z.sceneName(target) + '」') : '这些句子都已经有了');
          }
        }
      ],
      onOpen: function (card) {
        const sceneSel = $('#bulkCardScene', card);
        const groupSel = $('#bulkCardGroup', card);
        if (sceneSel && groupSel) {
          sceneSel.addEventListener('change', function () {
            groupSel.innerHTML = groupOptionsHTML(sceneSel.value, '');
          });
        }
      }
    });
  }

  function editCard(id) {
    const card = S().cards.find(function (c) { return c.id === id; });
    if (!card) return;
    Z.openModal({
      title: '编辑字卡',
      body:
        '<div class="field"><label>场景</label><select id="editCardScene">' +
        Z.SCENES.map(function (s) {
          return '<option value="' + s.key + '"' + (s.key === card.scene ? ' selected' : '') + '>' + s.emoji + ' ' + s.name + '</option>';
        }).join('') + '</select></div>' +
        '<div class="field"><label>分组</label><select id="editCardGroup">' +
        groupOptionsHTML(card.scene, card.groupId || '') + '</select></div>' +
        '<div class="field"><label>内容</label><textarea id="editCardText" style="min-height:110px">' + esc(card.text) + '</textarea></div>' +
        '<div class="field"><label>梦角状态（可选）</label><input type="text" id="editCardStatus" maxlength="30" value="' + esc(card.status || '') + '" placeholder="比如 正在忙 / 在想你 / 刚睡醒" /></div>' +
        '<p class="field-hint">可以用 {{char}} 代表 TA，{{user}} 代表你。状态会显示在聊天标题下面。</p>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '保存', kind: 'primary',
          onClick: function (modalCard) {
            const text = ($('#editCardText', modalCard).value || '').trim();
            const scene = $('#editCardScene', modalCard).value;
            const groupId = $('#editCardGroup', modalCard).value;
            const status = ($('#editCardStatus', modalCard).value || '').trim();
            if (!text) { Z.toast('不能保存空字卡'); return false; }
            card.text = text;
            card.scene = scene;
            card.groupId = groupId;
            card.status = status;
            Z.save();
            if (scene !== cardScene) cardScene = scene;
            renderCards();
            Z.toast('已保存');
          }
        }
      ],
      onOpen: function (modalCard) {
        const sceneSel = $('#editCardScene', modalCard);
        const groupSel = $('#editCardGroup', modalCard);
        if (sceneSel && groupSel) {
          sceneSel.addEventListener('change', function () {
            groupSel.innerHTML = groupOptionsHTML(sceneSel.value, '');
          });
        }
      }
    });
  }

  function deleteCard(id) {
    const card = S().cards.find(function (c) { return c.id === id; });
    if (!card) return;
    Z.confirm({
      title: '删除这张字卡？',
      text: '“' + card.text.slice(0, 40) + (card.text.length > 40 ? '…' : '') + '”',
      yes: '删除',
      onYes: function () {
        S().cards = S().cards.filter(function (c) { return c.id !== id; });
        Z.save();
        renderCards();
      }
    });
  }

  function togglePinCard(id) {
    const c = S().cards.find(function (x) { return x.id === id; });
    if (!c) return;
    c.pinned = !c.pinned;
    Z.save();
    renderCards();
    Z.toast(c.pinned ? '已置顶这张字卡' : '已取消置顶', 1200);
  }

  function editCardTag(id) {
    const c = S().cards.find(function (x) { return x.id === id; });
    if (!c) return;
    Z.openModal({
      title: '字卡标签',
      body:
        '<div class="field"><label>分组</label><select id="tagCardGroup">' + groupOptionsHTML(c.scene, c.groupId || '') + '</select></div>' +
        '<div class="field"><label>状态（可选）</label><input type="text" id="tagCardStatus" maxlength="30" value="' + esc(c.status || '') + '" placeholder="比如：正在忙 / 在想你" /></div>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '保存', kind: 'primary',
          onClick: function (card) {
            c.groupId = $('#tagCardGroup', card).value || '';
            c.status = ($('#tagCardStatus', card).value || '').trim();
            Z.save();
            renderCards();
            Z.toast('标签已更新');
          }
        }
      ]
    });
  }

  function exportSceneCards() {
    const list = S().cards.filter(function (c) { return c.scene === cardScene; });
    if (!list.length) { Z.toast('这个场景还没有字卡'); return; }
    const data = list.map(function (c) {
      return {
        scene: c.scene,
        text: c.text,
        status: c.status || '',
        group: c.groupId ? (Z.groupName(c.groupId) || '') : '',
        pinned: !!c.pinned
      };
    });
    Z.download('字卡-' + Z.sceneName(cardScene) + '-' + stamp() + '.json', JSON.stringify(data, null, 2), 'application/json;charset=utf-8');
    Z.toast('已导出 ' + data.length + ' 张字卡');
  }

  function importCardsFile() {
    const input = $('#cardsImportFile');
    if (!input) return;
    input.value = '';
    input.click();
  }

  function applyCardsImport(rawText) {
    let rows = [];
    try {
      const data = JSON.parse(rawText);
      if (Array.isArray(data)) rows = data;
      else if (data && Array.isArray(data.cards)) rows = data.cards;
    } catch (e) {
      rows = String(rawText || '').split(/\r?\n/).map(function (line) {
        return { scene: cardScene, text: line.trim() };
      }).filter(function (x) { return x.text; });
    }
    if (!rows.length) { Z.toast('没有可导入的字卡'); return; }
    const groups = sceneGroups(cardScene);
    let added = 0;
    rows.forEach(function (row) {
      if (!row) return;
      const text = String(row.text || row.content || '').trim();
      if (!text) return;
      const scene = row.scene && Z.SCENES.some(function (s) { return s.key === row.scene; }) ? row.scene : cardScene;
      const dup = S().cards.some(function (c) { return c.scene === scene && c.text.trim() === text; });
      if (dup) return;
      let groupId = '';
      if (row.group) {
        const g = sceneGroups(scene).find(function (x) { return x.name === row.group; });
        if (g) groupId = g.id;
      } else if (row.groupId && sceneGroups(scene).some(function (x) { return x.id === row.groupId; })) {
        groupId = row.groupId;
      }
      S().cards.push({
        id: Z.uid('card'), scene: scene, text: text,
        status: String(row.status || ''), groupId: groupId,
        pinned: !!row.pinned, used: 0, createdAt: Date.now()
      });
      added++;
    });
    Z.save();
    renderCards();
    Z.toast(added ? ('已导入 ' + added + ' 张字卡') : '这些字卡都已经有了');
  }

  function cardsFilterSheet() {
    Z.sheet([
      { label: '全部字卡', sub: cardFilter === 'all' ? '当前' : '', onClick: function () { cardFilter = 'all'; renderCards(); } },
      { label: '只看置顶', sub: cardFilter === 'pinned' ? '当前' : '', onClick: function () { cardFilter = 'pinned'; renderCards(); } },
      { label: '只看带状态', sub: cardFilter === 'status' ? '当前' : '', onClick: function () { cardFilter = 'status'; renderCards(); } },
      { label: '只看没用过', sub: cardFilter === 'unused' ? '当前' : '', onClick: function () { cardFilter = 'unused'; renderCards(); } }
    ]);
  }

  function cardsMore() {
    const scene = Z.SCENES.find(function (s) { return s.key === cardScene; }) || Z.SCENES[0];
    Z.sheet([
      {
        label: '导出全部字卡', sub: S().cards.length + ' 张',
        onClick: function () {
          const data = S().cards.map(function (c) {
            return { scene: c.scene, text: c.text };
          });
          const date = new Date();
          const stamp = date.getFullYear() + String(date.getMonth() + 1).padStart(2, '0') + String(date.getDate()).padStart(2, '0');
          Z.download('字卡库-' + stamp + '.json', JSON.stringify(data, null, 2), 'application/json;charset=utf-8');
          Z.toast('已导出字卡');
        }
      },
      {
        label: '恢复本场景的示例字卡',
        sub: Z.sceneName(cardScene),
        onClick: function () {
          const samples = Z.SAMPLE_CARDS[cardScene] || [];
          let added = 0;
          samples.forEach(function (text) {
            const dup = S().cards.some(function (c) { return c.scene === cardScene && c.text === text; });
            if (dup) return;
            S().cards.push({ id: Z.uid('card'), scene: cardScene, text: text, used: 0, createdAt: Date.now() });
            added++;
          });
          Z.save();
          renderCards();
          Z.toast(added ? ('补充了 ' + added + ' 张示例字卡') : '示例字卡都已经在了');
        }
      },
      {
        label: '清空本场景字卡', danger: true,
        onClick: function () {
          const count = S().cards.filter(function (c) { return c.scene === cardScene; }).length;
          if (!count) { Z.toast('这个场景本来就是空的'); return; }
          Z.confirm({
            title: '清空「' + scene.name + '」字卡？',
            text: '这个场景里的 ' + count + ' 张字卡会被删除，其它场景不受影响。',
            yes: '清空',
            onYes: function () {
              S().cards = S().cards.filter(function (c) { return c.scene !== cardScene; });
              Z.save();
              renderCards();
            }
          });
        }
      }
    ]);
  }

  function bindCards() {
    const chips = $('#sceneChips');
    if (chips) {
      chips.addEventListener('click', function (e) {
        const chip = e.target.closest('[data-scene]');
        if (!chip) return;
        cardScene = chip.dataset.scene;
        cardSearch = '';
        const search = $('#cardsSearch');
        if (search) search.value = '';
        renderCards();
      });
    }

    const tabs = $('#cardsTabs');
    if (tabs) {
      tabs.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-card-tab]');
        if (!btn) return;
        cardTab = btn.dataset.cardTab;
        renderCards();
      });
    }

    const search = $('#cardsSearch');
    if (search) {
      search.addEventListener('input', function () {
        cardSearch = search.value;
        renderCards();
      });
    }

    const list = $('#cardsList');
    if (list) {
      list.addEventListener('click', function (e) {
        const rename = e.target.closest('[data-rename-group]');
        if (rename) { e.stopPropagation(); renameCardGroup(rename.dataset.renameGroup); return; }
        const toggle = e.target.closest('[data-toggle-group]');
        if (toggle) {
          const key = toggle.dataset.toggleGroup;
          cardGroupState[key] = cardGroupState[key] === false;
          renderCards();
          return;
        }
        const pin = e.target.closest('[data-pin-card]');
        if (pin) { togglePinCard(pin.dataset.pinCard); return; }
        const tag = e.target.closest('[data-tag-card]');
        if (tag) { editCardTag(tag.dataset.tagCard); return; }
        const edit = e.target.closest('[data-edit-card]');
        if (edit) { editCard(edit.dataset.editCard); return; }
        const del = e.target.closest('[data-del-card]');
        if (del) { deleteCard(del.dataset.delCard); return; }
      });
    }

    const emojiHost = $('#emojiLibGrid');
    if (emojiHost) {
      emojiHost.addEventListener('click', function (e) {
        const del = e.target.closest('[data-del-emoji]');
        if (del) {
          e.stopPropagation();
          const idx = Number(del.dataset.delEmoji);
          S().emojiLibrary.splice(idx, 1);
          Z.save();
          renderCards();
          return;
        }
        if (e.target.closest('[data-add-emoji]')) addEmojiModal();
      });
    }

    const stickerHost = $('#stickerLibGrid');
    if (stickerHost) {
      stickerHost.addEventListener('click', function (e) {
        const del = e.target.closest('[data-del-sticker]');
        if (del) {
          e.stopPropagation();
          S().stickers = (S().stickers || []).filter(function (x) { return x.id !== del.dataset.delSticker; });
          Z.save();
          renderCards();
          if (Z.chat && Z.chat.paintEmojiPanel) Z.chat.paintEmojiPanel();
          Z.toast('已删除表情包');
          return;
        }
        if (e.target.closest('[data-add-sticker]')) addStickerFromCards();
      });
    }

    const importInput = $('#cardsImportFile');
    if (importInput) {
      importInput.addEventListener('change', function () {
        const file = importInput.files && importInput.files[0];
        importInput.value = '';
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function () { applyCardsImport(String(reader.result || '')); };
        reader.onerror = function () { Z.toast('文件读取失败'); };
        reader.readAsText(file, 'utf-8');
      });
    }
  }

  /* ================= 数据管理 ================= */
  function closeAllModals() {
    $$('.modal-mask').forEach(function (m) { m.remove(); });
  }

  function stamp() {
    const d = new Date();
    return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') +
      '-' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0');
  }

  function exportData() {
    Z.confirm({
      title: '导出全部数据？',
      text: '会打包字卡、聊天、朋友圈、小说、阅读进度和歌单。备份里包含网易云登录 Cookie，请不要发给别人。',
      yes: '导出',
      danger: false,
      onYes: function () {
        Z.flushSave();
        Z.download('字卡传讯备份-' + stamp() + '.json', JSON.stringify(S(), null, 2), 'application/json;charset=utf-8');
        Z.toast('备份已开始下载');
      }
    });
  }

  function importData() {
    const input = $('#importFile');
    if (input) {
      input.value = '';
      input.click();
    }
  }

  function applyImport(raw) {
    const keys = ['profile', 'settings', 'cards', 'messages', 'moments', 'novel', 'reading', 'watch', 'music', 'recent', 'unreadMoments', 'contacts', 'activeContact', 'stickers', 'letters', 'divination', 'games', 'unreadChats', 'charStatuses', 'period', 'surveys', 'moods', 'moodMonth', 'cardGroups', 'avatars', 'bgLibrary', 'voiceClips', 'emojiLibrary', 'statusGroups', 'statusNextAt', 'moodRollDate'];
    keys.forEach(function (k) {
      if (raw[k] !== undefined) S()[k] = raw[k];
    });
    if (!Array.isArray(S().cards)) S().cards = [];
    if (!Array.isArray(S().messages)) S().messages = [];
    if (!Array.isArray(S().moments)) S().moments = [];
    Z.flushSave();
    Z.emit('reset');
    updateProfileTexts();
    updateHints();
    renderCards();
    syncSettings();
    go('chat', { tab: true });
    Z.toast('备份已导入');
  }

  function bindData() {
    const input = $('#importFile');
    if (input) {
      input.addEventListener('change', function () {
        const file = input.files && input.files[0];
        input.value = '';
        if (!file) return;
        const reader = new FileReader();
        reader.onerror = function () { Z.toast('备份文件读取失败'); };
        reader.onload = function () {
          let raw = null;
          try { raw = JSON.parse(String(reader.result || '')); } catch (e) { raw = null; }
          if (!raw || typeof raw !== 'object' || !raw.profile || !Array.isArray(raw.cards)) {
            Z.toast('这不是字卡传讯的备份文件');
            return;
          }
          Z.confirm({
            title: '导入这份备份？',
            text: '当前的聊天、字卡和作品会被覆盖。建议先导出一份现在的备份。',
            yes: '覆盖导入',
            onYes: function () { applyImport(raw); }
          });
        };
        reader.readAsText(file, 'utf-8');
      });
    }
  }

  function resetAll() {
    Z.confirm({
      title: '清空并重新开始？',
      text: '所有字卡、聊天、朋友圈、小说和歌单都会被删除。已经导出的备份不受影响。',
      yes: '全部清空',
      onYes: function () {
        const cur = currentScreen();
        if (cur) leaveScreen(cur);
        Z.resetAll();
        stack = ['chat'];
        $$('.screen').forEach(function (s) {
          s.classList.toggle('active', s.dataset.screen === 'chat');
        });
        updateProfileTexts();
        updateHints();
        renderCards();
        syncSettings();
        refreshAppearance();
        enterScreen('chat');
        Z.toast('已经重新开始');
      }
    });
  }

  /* ================= 全局绑定 ================= */
  function bindGlobal() {
    document.addEventListener('click', function (e) {
      const nav = e.target.closest('[data-screen-go]');
      if (nav) {
        e.preventDefault();
        go(nav.dataset.screenGo);
        return;
      }
      const backBtn = e.target.closest('[data-back]');
      if (backBtn) {
        e.preventDefault();
        back();
        return;
      }
      const tab = e.target.closest('[data-tab]');
      if (tab) {
        e.preventDefault();
        go(tab.dataset.tab, { tab: true });
        return;
      }
      const act = e.target.closest('[data-action]');
      if (!act) return;
      const a = act.dataset.action;
      if (a === 'search-hint') Z.toast('搜索还没有做完，先去字卡库翻翻句子吧');
      else if (a === 'edit-profile') go('settings');
      else if (a === 'export-data') exportData();
      else if (a === 'import-data') importData();
      else if (a === 'reset-all') resetAll();
      else if (a === 'cards-bulk') openBulkCards();
      else if (a === 'cards-more') cardsMore();
      else if (a === 'cards-add') {
        if (cardTab === 'emoji') addEmojiModal();
        else if (cardTab === 'sticker') addStickerFromCards();
        else openAddCardModal();
      }
      else if (a === 'cards-search') {
        const row = $('#cardsSearchRow');
        if (row) {
          row.hidden = !row.hidden;
          if (!row.hidden) {
            const s = $('#cardsSearch');
            if (s) { s.value = cardSearch; s.focus(); }
          }
        }
      }
      else if (a === 'cards-search-close') {
        const row = $('#cardsSearchRow');
        if (row) row.hidden = true;
        cardSearch = '';
        const s = $('#cardsSearch');
        if (s) s.value = '';
        renderCards();
      }
      else if (a === 'cards-filter') cardsFilterSheet();
      else if (a === 'cards-view') {
        cardsView = cardsView === 'grid' ? 'list' : 'grid';
        renderCards();
      }
      else if (a === 'cards-import') importCardsFile();
      else if (a === 'cards-export') exportSceneCards();
      else if (a === 'new-card-group') createCardGroup();
      else if (a === 'status-group-add') addStatusGroupModal();
      else if (a === 'chat-bg') chooseBg('chat');
      else if (a === 'chat-bg-reset') resetBg('chat');
      else if (a === 'moment-bg') chooseBg('moment');
      else if (a === 'moment-bg-reset') resetBg('moment');
      else if (a === 'call-bg') chooseBg('call');
      else if (a === 'call-bg-reset') resetBg('call');
      else if (a === 'user-sign') uploadUserSign();
      else if (a === 'user-sign-reset') {
        S().profile.userSignImg = '';
        Z.save();
        renderSignPreview();
        Z.toast('签名图片已清除');
      }
      else if (a === 'voice-clip-add') addVoiceClips();
      else if (a === 'voice-clip-manage') manageVoiceClips();
      else if (a === 'notify-request') notifyRequest();
      else if (a === 'notify-test') notifyTest();
      else if (a === 'avatar-add') {
        const who = act.dataset.who === 'char' ? 'char' : 'user';
        pendingAvatar = 'lib-' + who;
        const input = $('#hiddenFile');
        if (input) {
          input.accept = 'image/*';
          input.value = '';
          input.click();
        }
      }
    });

    // 浏览器返回手势 / Esc 的兜底：Esc 只关闭弹层
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        const modal = $('.modal-mask');
        if (!modal) Z.chat && Z.chat.hidePanels();
      }
    });
  }

  /* ================= 启动 ================= */
  function boot() {
    bindGlobal();
    bindSettings();
    bindAvatar();
    bindAvatarLibrary();
    bindCharManager();
    bindUserSign();
    bindVoiceClips();
    bindStatusLibrary();
    bindCards();
    bindData();
    bindBgInputs();

    syncSettings();
    updateProfileTexts();
    updateHints();
    renderCards();
    refreshAppearance();

    $$('.screen').forEach(function (s) { s.classList.remove('active'); });
    const chat = screenEl('chat');
    if (chat) chat.classList.add('active');
    stack = ['chat'];
    enterScreen('chat');

    if (Z.social) Z.social.updateBadge();

    // 让浏览器不要因为拖放文件直接跳走
    window.addEventListener('dragover', function (e) { e.preventDefault(); });
    window.addEventListener('drop', function (e) { e.preventDefault(); });

    // 点击系统通知后回到聊天页
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', function (e) {
        if (e.data && e.data.type === 'zmk-notification-click') {
          go('chat', { tab: true });
          if (Z.chat && Z.chat.markRead) Z.chat.markRead();
        }
      });
    }
  }

  Z.refreshProfile = function () {
    updateProfileTexts();
    refreshProfileEverywhere();
  };
  Z.refreshAppearance = refreshAppearance;
  Z.renderCards = renderCards;
  Z.app = { renderCards: renderCards, openAddCard: openAddCardModal };

  boot();
})();
