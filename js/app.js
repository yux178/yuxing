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
    if (chatTitle) chatTitle.textContent = p.char;
    const callName = $('#callName');
    if (callName) callName.textContent = p.char;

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

    set('#rngReadMin', s.readMin);
    set('#rngReadMax', s.readMax);
    set('#rngMulti', s.multi);
    set('#rngGap', s.gapMin);

    const typing = $('#swTyping');
    if (typing) typing.checked = !!s.typing;
    const moment = $('#swMoment');
    if (moment) moment.checked = !!s.momentAuto;
    const watch = $('#swWatch');
    if (watch) watch.checked = !!s.watchAuto;
    const music = $('#swMusic');
    if (music) music.checked = !!s.musicAuto;
    const voice = $('#swVoice');
    if (voice) voice.checked = !!s.voice;
    const steal = $('#swSteal');
    if (steal) steal.checked = s.steal !== false;

    syncRangeOutputs();
    updateProfileTexts();
    refreshAppearance();
  }

  function syncRangeOutputs() {
    const s = S().settings;
    const readMin = $('#outReadMin');
    if (readMin) readMin.textContent = fmtNum(s.readMin) + ' 秒';
    const readMax = $('#outReadMax');
    if (readMax) readMax.textContent = fmtNum(s.readMax) + ' 秒';
    const multi = $('#outMulti');
    if (multi) multi.textContent = s.multi + '%';
    const gap = $('#outGap');
    if (gap) gap.textContent = fmtNum(s.gapMin) + ' – ' + fmtNum(s.gapMax) + ' 秒';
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

    const readMin = $('#rngReadMin');
    const readMax = $('#rngReadMax');
    if (readMin) {
      readMin.addEventListener('input', function () {
        let min = Number(readMin.value);
        let max = Number(S().settings.readMax);
        if (min > max) {
          max = min;
          S().settings.readMax = max;
          if (readMax) readMax.value = max;
        }
        S().settings.readMin = min;
        Z.save();
        syncRangeOutputs();
      });
    }
    if (readMax) {
      readMax.addEventListener('input', function () {
        let max = Number(readMax.value);
        let min = Number(S().settings.readMin);
        if (max < min) {
          min = max;
          S().settings.readMin = min;
          if (readMin) readMin.value = min;
        }
        S().settings.readMax = max;
        Z.save();
        syncRangeOutputs();
      });
    }
    const multi = $('#rngMulti');
    if (multi) multi.addEventListener('input', function () {
      S().settings.multi = Number(multi.value);
      Z.save();
      syncRangeOutputs();
    });
    const gap = $('#rngGap');
    if (gap) gap.addEventListener('input', function () {
      const min = Number(gap.value);
      S().settings.gapMin = min;
      S().settings.gapMax = Math.round((min + 1.6) * 10) / 10;
      Z.save();
      syncRangeOutputs();
    });

    const switches = [
      ['#swTyping', 'typing'],
      ['#swMoment', 'momentAuto'],
      ['#swWatch', 'watchAuto'],
      ['#swMusic', 'musicAuto'],
      ['#swVoice', 'voice'],
      ['#swSteal', 'steal']
    ];
    switches.forEach(function (pair) {
      const el = $(pair[0]);
      if (!el) return;
      el.addEventListener('change', function () {
        S().settings[pair[1]] = el.checked;
        Z.save();
      });
    });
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
      Z.compressImage(file, 560, 0.82).then(function (data) {
        if (pendingAvatar === 'char') {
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

  function renderCards() {
    renderSceneChips();
    const scene = Z.SCENES.find(function (s) { return s.key === cardScene; }) || Z.SCENES[0];
    const list = S().cards.filter(function (c) { return c.scene === cardScene; });
    const label = $('#cardSceneLabel');
    if (label) label.textContent = scene.name + '字卡';
    const counter = $('#cardCounter');
    if (counter) counter.textContent = list.length + ' 张 / 共 ' + S().cards.length + ' 张';

    const host = $('#cardsList');
    if (!host) return;
    if (!list.length) {
      host.innerHTML = '<div class="card-empty">这个场景还没有字卡。<br>写一句 ' + esc(S().profile.char) +
        ' 会说的话，放进来。<br><span style="font-size:10.5px;color:#c0c0c0">场景空着时，会暂时借用「通用」或其它场景的字卡。</span></div>';
      updateHints();
      return;
    }
    host.innerHTML = list.map(function (c) {
      return '<div class="card-item" data-card="' + esc(c.id) + '">' +
        '<div class="card-text">' + esc(c.text) +
        '<div class="card-sub"><span class="card-tag">' + esc(scene.emoji + ' ' + scene.name) + '</span>' +
        (c.status ? '<span class="card-status-tag">💬 ' + esc(c.status) + '</span>' : '') +
        '<span>用过 ' + (c.used || 0) + ' 次</span></div></div>' +
        '<div class="card-tools">' +
        '<button class="card-tool" type="button" data-edit-card="' + esc(c.id) + '" aria-label="编辑">✎</button>' +
        '<button class="card-tool" type="button" data-del-card="' + esc(c.id) + '" aria-label="删除">✕</button>' +
        '</div></div>';
    }).join('');
    updateHints();
  }

  function addCard() {
    const el = $('#newCardText');
    if (!el) return;
    const text = el.value.trim();
    if (!text) { Z.toast('先写一句 TA 的台词'); return; }
    const statusEl = $('#newCardStatus');
    const status = statusEl ? statusEl.value.trim() : '';
    const dup = S().cards.some(function (c) { return c.scene === cardScene && c.text.trim() === text; });
    if (dup) { Z.toast('这个场景里已经有同一张字卡了'); return; }
    S().cards.push({
      id: Z.uid('card'),
      scene: cardScene,
      text: text,
      status: status,
      used: 0,
      createdAt: Date.now()
    });
    Z.save();
    el.value = '';
    if (statusEl) statusEl.value = '';
    renderCards();
    Z.toast('字卡已放进「' + Z.sceneName(cardScene) + '」', 1500);
  }

  function openBulkCards() {
    const scene = Z.SCENES.find(function (s) { return s.key === cardScene; }) || Z.SCENES[0];
    Z.openModal({
      title: '批量添加字卡',
      body:
        '<div class="field"><label>放进哪个分组</label><select id="bulkCardScene">' +
        Z.SCENES.map(function (s) {
          return '<option value="' + s.key + '"' + (s.key === cardScene ? ' selected' : '') + '>' + s.emoji + ' ' + s.name + '</option>';
        }).join('') + '</select></div>' +
        '<div class="field"><label>每行一张字卡</label>' +
        '<textarea id="bulkCardsInput" placeholder="我在。&#10;今天想我了吗？&#10;过来，让我抱一下。" style="min-height:160px" data-autofocus></textarea>' +
        '<p class="field-hint">支持 {{char}} / {{user}} 占位符。重复的句子会自动跳过。</p></div>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '全部放入', kind: 'primary',
          onClick: function (card) {
            const target = ($('#bulkCardScene', card).value) || cardScene;
            const lines = ($('#bulkCardsInput', card).value || '').split(/\n+/)
              .map(function (s) { return s.trim(); }).filter(Boolean);
            if (!lines.length) { Z.toast('还没有内容'); return false; }
            let added = 0;
            lines.forEach(function (text) {
              const dup = S().cards.some(function (c) { return c.scene === target && c.text.trim() === text; });
              if (dup) return;
              S().cards.push({
                id: Z.uid('card'), scene: target, text: text, used: 0, createdAt: Date.now()
              });
              added++;
            });
            Z.save();
            cardScene = target;
            renderCards();
            Z.toast(added ? ('已添加 ' + added + ' 张到「' + Z.sceneName(target) + '」') : '这些句子都已经有了');
          }
        }
      ]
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
            const status = ($('#editCardStatus', modalCard).value || '').trim();
            if (!text) { Z.toast('不能保存空字卡'); return false; }
            card.text = text;
            card.scene = scene;
            card.status = status;
            Z.save();
            if (scene !== cardScene) cardScene = scene;
            renderCards();
            Z.toast('已保存');
          }
        }
      ]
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
        renderCards();
      });
    }
    const add = $('#addCardBtn');
    if (add) add.addEventListener('click', addCard);
    const input = $('#newCardText');
    if (input) {
      input.addEventListener('keydown', function (e) {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          addCard();
        }
      });
    }
    const list = $('#cardsList');
    if (list) {
      list.addEventListener('click', function (e) {
        const edit = e.target.closest('[data-edit-card]');
        if (edit) { editCard(edit.dataset.editCard); return; }
        const del = e.target.closest('[data-del-card]');
        if (del) { deleteCard(del.dataset.delCard); return; }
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
    const keys = ['profile', 'settings', 'cards', 'messages', 'moments', 'novel', 'reading', 'watch', 'music', 'recent', 'unreadMoments', 'contacts', 'activeContact', 'stickers', 'letters', 'divination', 'games', 'unreadChats', 'charStatuses', 'period', 'surveys', 'moods', 'moodMonth'];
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
      else if (a === 'chat-bg') chooseBg('chat');
      else if (a === 'chat-bg-reset') resetBg('chat');
      else if (a === 'moment-bg') chooseBg('moment');
      else if (a === 'moment-bg-reset') resetBg('moment');
      else if (a === 'call-bg') chooseBg('call');
      else if (a === 'call-bg-reset') resetBg('call');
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
  }

  Z.refreshProfile = function () {
    updateProfileTexts();
    refreshProfileEverywhere();
  };
  Z.refreshAppearance = refreshAppearance;

  boot();
})();
