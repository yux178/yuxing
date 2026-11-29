/* =========================================================
   字卡传讯 · 朋友圈 & 语音通话
   ========================================================= */
(function () {
  'use strict';

  const Z = window.ZMK;
  const $ = Z.$, $$ = Z.$$, esc = Z.esc;
  const S = function () { return Z.state; };

  function isMomentsVisible() {
    const el = $('[data-screen="moments"]');
    return !!(el && el.classList.contains('active'));
  }

  function paintAvatar(el, kind) {
    if (!el) return;
    const isChar = kind === 'char';
    const src = isChar ? S().profile.avatarChar : S().profile.avatarUser;
    el.innerHTML = src
      ? '<img src="' + esc(src) + '" alt="">'
      : esc(isChar ? (S().profile.charEmoji || '🌙') : (S().profile.userEmoji || '🌸'));
  }

  function nameOf(author) {
    return author === 'me' ? S().profile.user : S().profile.char;
  }

  function updateMomentBadge() {
    const badge = $('#momentsBadge');
    if (!badge) return;
    const n = S().unreadMoments || 0;
    badge.hidden = !(n > 0) || isMomentsVisible();
    if (badge.textContent !== String(n)) badge.textContent = n > 9 ? '9+' : String(n);
  }

  /* ================= 朋友圈 ================= */
  function renderMoments() {
    const feed = $('#momentsFeed');
    if (!feed) return;

    paintAvatar($('#coverAvatar'), 'user');
    paintAvatar($('#quickAvatar'), 'user');
    const name = $('#coverName');
    if (name) name.textContent = S().profile.user;

    const list = (S().moments || []).slice().sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    if (!list.length) {
      feed.innerHTML = '<div class="card-empty">还没有动态。<br>发一条，让 ' + esc(S().profile.char) + ' 来点赞。</div>';
      updateMomentBadge();
      return;
    }

    feed.innerHTML = list.map(function (m) {
      const isMe = m.author === 'me';
      const imgs = m.images || [];
      const likes = (m.likes || []).map(function (who) { return nameOf(who); });
      const comments = m.comments || [];
      let social = '';
      if (likes.length || comments.length) {
        social = '<div class="moment-social">';
        if (likes.length) {
          social += '<div class="moment-likes"><span>❤</span>' + likes.map(function (n) { return esc(n); }).join('，') + '</div>';
        }
        if (comments.length) {
          social += '<div class="moment-comments">' + comments.map(function (c, i) {
            const del = c.author === 'me'
              ? '<span class="moment-comment delete" data-del-comment="' + esc(m.id) + '|' + i + '">删除</span>'
              : '';
            return '<span class="moment-comment"><b>' + esc(nameOf(c.author)) + '</b>：' + esc(c.text) + del + '</span>';
          }).join('') + '</div>';
        }
        social += '</div>';
      }

      return '<article class="moment" data-moment="' + esc(m.id) + '">' +
        Z.avatar(isMe ? 'user' : 'char', 'avatar-md') +
        '<div class="moment-main">' +
        '<div class="moment-name">' + esc(nameOf(m.author)) +
        (isMe ? '' : '<span class="role-tag">梦角</span>') + '</div>' +
        (m.text ? '<div class="moment-text">' + esc(m.text) + '</div>' : '') +
        (m.sign ? '<div class="moment-sign"><img src="' + esc(m.sign) + '" alt="签名" data-img="' + esc(m.sign) + '" loading="lazy"><span>你的签名，我收好了。</span></div>' : '') +
        (imgs.length ? '<div class="moment-imgs' + (imgs.length === 1 ? ' one' : '') + '">' +
          imgs.slice(0, 9).map(function (src) {
            return '<img src="' + esc(src) + '" alt="" data-img="' + esc(src) + '" loading="lazy">';
          }).join('') + '</div>' : '') +
        '<div class="moment-foot"><span>' + esc(Z.fmtMomentTime(m.ts)) + '</span>' +
        '<span class="moment-actions">' +
        '<button class="moment-action' + ((m.likes || []).indexOf('me') > -1 ? ' liked' : '') + '" type="button" data-like="' + esc(m.id) + '">' +
        ((m.likes || []).indexOf('me') > -1 ? '♥ 已赞' : '♡ 赞') + '</button>' +
        '<button class="moment-action" type="button" data-comment="' + esc(m.id) + '">💬 评论</button>' +
        (isMe ? '<button class="moment-action" type="button" data-del="' + esc(m.id) + '">删除</button>' : '') +
        '</span></div>' + social +
        '</div></article>';
    }).join('');

    updateMomentBadge();
  }

  function openMoments() {
    S().unreadMoments = 0;
    Z.save();
    renderMoments();
    updateMomentBadge();
    const sc = $('#momentsScroll');
    if (sc) sc.scrollTop = 0;
  }

  function toggleLike(id) {
    const m = (S().moments || []).find(function (x) { return x.id === id; });
    if (!m) return;
    if (!Array.isArray(m.likes)) m.likes = [];
    const idx = m.likes.indexOf('me');
    if (idx > -1) m.likes.splice(idx, 1);
    else m.likes.push('me');
    Z.save();
    renderMoments();
    if (idx === -1 && m.author === 'char') {
      Z.toast('已点赞');
    }
  }

  function commentDialog(id) {
    const m = (S().moments || []).find(function (x) { return x.id === id; });
    if (!m) return;
    Z.openModal({
      title: '评论 ' + nameOf(m.author),
      body: '<div class="field"><textarea id="commentText" maxlength="120" placeholder="说点什么…" data-autofocus></textarea></div>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '发送', kind: 'primary',
          onClick: function (card) {
            const text = ($('#commentText', card).value || '').trim();
            if (!text) return false;
            if (!Array.isArray(m.comments)) m.comments = [];
            m.comments.push({ author: 'me', text: text, ts: Date.now() });
            Z.save();
            renderMoments();
            if (m.author === 'char' && Math.random() < 0.75) {
              setTimeout(function () {
                if (!m.comments) return;
                const card2 = Z.pickCard('moments');
                m.comments.push({
                  author: 'char', text: Z.renderVars(card2.text), ts: Date.now()
                });
                Z.save();
                renderMoments();
                if (!isMomentsVisible()) {
                  S().unreadMoments = (S().unreadMoments || 0) + 1;
                  Z.save();
                }
                updateMomentBadge();
              }, Z.rand(1200, 2600));
            }
          }
        }
      ]
    });
  }

  function deleteMoment(id) {
    const m = (S().moments || []).find(function (x) { return x.id === id; });
    if (!m) return;
    Z.confirm({
      title: '删除这条朋友圈？',
      text: '点赞和评论也会一起消失。',
      yes: '删除',
      onYes: function () {
        S().moments = S().moments.filter(function (x) { return x.id !== id; });
        Z.save();
        renderMoments();
      }
    });
  }

  function deleteComment(key) {
    const parts = String(key).split('|');
    const id = parts[0];
    const idx = Number(parts[1]);
    const m = (S().moments || []).find(function (x) { return x.id === id; });
    if (!m || !Array.isArray(m.comments) || !m.comments[idx]) return;
    if (m.comments[idx].author !== 'me') return;
    m.comments.splice(idx, 1);
    Z.save();
    renderMoments();
  }

  function publishMoment(text, images) {
    const m = {
      id: Z.uid('mo'),
      author: 'me',
      text: text,
      images: images || [],
      ts: Date.now(),
      likes: [],
      comments: []
    };
    S().moments.push(m);
    S().unreadMoments = 0;
    Z.save();
    renderMoments();
    const sc = $('#momentsScroll');
    if (sc) sc.scrollTo({ top: 0, behavior: 'smooth' });

    if (S().settings.momentAuto) {
      setTimeout(function () { reactToMoment(m.id); }, Z.rand(1800, 3200));
    }
  }

  async function reactToMoment(id) {
    const m = (S().moments || []).find(function (x) { return x.id === id; });
    if (!m || !S().settings.momentAuto) return;
    if (!Array.isArray(m.likes)) m.likes = [];
    if (m.likes.indexOf('char') === -1) m.likes.push('char');
    Z.save();
    renderMoments();
    if (!isMomentsVisible()) {
      S().unreadMoments = (S().unreadMoments || 0) + 1;
      Z.save();
      updateMomentBadge();
    }

    await Z.sleep(Z.rand(1600, 3000));
    if (!(S().moments || []).some(function (x) { return x.id === id; })) return;
    if (!Array.isArray(m.comments)) m.comments = [];
    const card = Z.pickCard('moments');
    m.comments.push({ author: 'char', text: Z.renderVars(card.text), ts: Date.now() });
    Z.save();
    renderMoments();

    if (Math.random() < 0.28) {
      await Z.sleep(Z.rand(1800, 3200));
      if (!(S().moments || []).some(function (x) { return x.id === id; })) return;
      const card2 = Z.pickCard('moments');
      m.comments.push({ author: 'char', text: Z.renderVars(card2.text), ts: Date.now() });
      Z.save();
      renderMoments();
    }
  }

  function newMoment() {
    let images = [];
    const modal = Z.openModal({
      title: '发表朋友圈',
      body:
        '<div class="field"><textarea id="momentText" maxlength="500" placeholder="这一刻的想法…" data-autofocus></textarea></div>' +
        '<div class="field"><label>图片（可选，最多 3 张）</label>' +
        '<div class="moment-upload" id="momentThumbs">' +
        '<label class="upload-add">＋<input type="file" id="momentFile" accept="image/*" multiple></label>' +
        '</div><p class="field-hint">图片会压缩后只保存在本地。</p></div>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '发表', kind: 'primary',
          onClick: function (card) {
            const text = ($('#momentText', card).value || '').trim();
            if (!text && !images.length) {
              Z.toast('写点什么，或者放一张图');
              return false;
            }
            publishMoment(text, images.slice());
          }
        }
      ],
      onOpen: function (card) {
        const thumbs = $('#momentThumbs', card);
        const fileInput = $('#momentFile', card);

        function renderThumbs() {
          const addLabel = thumbs.querySelector('.upload-add');
          Array.from(thumbs.querySelectorAll('.upload-thumb')).forEach(function (n) { n.remove(); });
          images.forEach(function (src, i) {
            const box = document.createElement('span');
            box.className = 'upload-thumb';
            box.innerHTML = '<img src="' + esc(src) + '" alt=""><button type="button" data-rm="' + i + '">✕</button>';
            thumbs.insertBefore(box, addLabel);
          });
          addLabel.style.display = images.length >= 3 ? 'none' : '';
          Array.from(thumbs.querySelectorAll('[data-rm]')).forEach(function (btn) {
            btn.addEventListener('click', function () {
              images.splice(Number(btn.dataset.rm), 1);
              renderThumbs();
            });
          });
        }

        if (fileInput) {
          fileInput.addEventListener('change', async function () {
            const files = Array.from(fileInput.files || []);
            fileInput.value = '';
            for (let i = 0; i < files.length; i++) {
              if (images.length >= 3) { Z.toast('最多 3 张图片'); break; }
              try {
                const data = await Z.compressImage(files[i], 880, 0.72);
                images.push(data);
                renderThumbs();
              } catch (e) {
                Z.toast('有一张图片没能读取');
              }
            }
          });
        }
      }
    });
    return modal;
  }

  function charMoment() {
    const card = Z.pickCard('moments');
    const text = Z.renderVars(card.text);
    const m = {
      id: Z.uid('mo'),
      author: 'char',
      text: text,
      images: [],
      sign: '',
      ts: Date.now(),
      likes: [],
      comments: []
    };
    if (S().profile.userSignImg && Math.random() < 0.4) m.sign = S().profile.userSignImg;
    S().moments.push(m);
    if (!isMomentsVisible()) S().unreadMoments = (S().unreadMoments || 0) + 1;
    Z.save();
    renderMoments();
    Z.toast(S().profile.char + ' 发了一条朋友圈');
  }

  /* ================= 通话 ================= */
  const call = {
    active: false,
    connected: false,
    startedAt: 0,
    timer: null,
    lineTimer: null,
    muted: false,
    minimized: false,
    token: 0,
    audio: null
  };

  function applyCallBg() {
    const bg = $('#callBg');
    const layer = $('#callLayer');
    const src = S().settings.callBg || '';
    if (bg) {
      bg.style.backgroundImage = src ? 'url("' + src + '")' : '';
      bg.classList.toggle('has-image', !!src);
    }
    if (layer) layer.classList.toggle('has-bg', !!src);
  }

  function updateCallMini() {
    const mini = $('#callMini');
    if (!mini) return;
    if (!call.active || !call.minimized) {
      mini.hidden = true;
      return;
    }
    mini.hidden = false;
    const name = $('#callMiniName');
    if (name) name.textContent = (call.connected ? '通话中 · ' : '呼叫中 · ') + S().profile.char;
    const t = $('#callMiniTimer');
    if (t) t.textContent = Z.fmtClock(call.connected ? Date.now() - call.startedAt : 0);
  }

  function minimizeCall() {
    if (!call.active) return;
    call.minimized = true;
    const layer = $('#callLayer');
    if (layer) layer.hidden = true;
    updateCallMini();
    Z.toast('通话已收到小窗', 1500);
  }

  function expandCall() {
    if (!call.active) return;
    call.minimized = false;
    const layer = $('#callLayer');
    if (layer) layer.hidden = false;
    updateCallMini();
  }

  function paintCallAvatar() {
    const el = $('#callAvatar');
    if (!el) return;
    const src = S().profile.avatarChar;
    el.innerHTML = src ? '<img src="' + esc(src) + '" alt="">' : esc(S().profile.charEmoji || '🌙');
  }

  function callStatus(text) {
    const el = $('#callStatus');
    if (el) el.textContent = text;
  }

  function callTimerText(ms) {
    const el = $('#callTimer');
    if (el) el.textContent = Z.fmtClock(ms);
  }

  function tts(text) {
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'zh-CN';
      u.rate = 0.95;
      u.pitch = 0.92;
      const voices = window.speechSynthesis.getVoices();
      const zh = voices.find(function (v) { return /zh[-_]CN/i.test(v.lang) || /Chinese|中文|普通话/.test(v.name); });
      if (zh) u.voice = zh;
      window.speechSynthesis.speak(u);
    } catch (e) { /* ignore */ }
  }

  function speak(text) {
    if (!S().settings.voice || call.muted) return;
    // 优先播放用户上传的语音片段（随机一条），没有片段时再退回系统朗读
    const clips = S().voiceClips || [];
    if (S().settings.voiceClips && clips.length) {
      const clip = Z.pick(clips);
      try {
        if (!call.audio) call.audio = new Audio();
        call.audio.pause();
        call.audio.src = clip.data;
        call.audio.currentTime = 0;
        call.audio.volume = 0.95;
        const p = call.audio.play();
        if (p && p.catch) p.catch(function () { tts(text); });
        return;
      } catch (e) { /* fallthrough */ }
    }
    tts(text);
  }

  function addCallLine(who, text) {
    const host = $('#callLines');
    if (!host) return;
    const el = document.createElement('div');
    el.className = 'call-line' + (who === 'me' ? ' mine' : '');
    el.textContent = text;
    host.appendChild(el);
    while (host.children.length > 9) host.removeChild(host.firstChild);
    host.scrollTop = host.scrollHeight;
    if (who === 'char') speak(text);
  }

  function scheduleCharLine(first) {
    clearTimeout(call.lineTimer);
    if (!call.active || !call.connected) return;
    const delay = first ? Z.rand(1400, 2600) : Z.rand(9000, 16000);
    call.lineTimer = setTimeout(function () {
      if (!call.active || !call.connected) return;
      const card = Z.pickCard('call');
      addCallLine('char', Z.renderVars(card.text));
      scheduleCharLine(false);
    }, delay);
  }

  function start() {
    if (call.active) return;
    if (Z.chat && Z.chat.hidePanels) Z.chat.hidePanels();
    if (Z.isBlocked && Z.isBlocked()) { Z.toast('先把 TA 从黑名单里放出来吧'); return; }

    call.active = true;
    call.connected = false;
    call.muted = false;
    call.minimized = false;
    call.token++;
    const token = call.token;
    updateCallMini();
    applyCallBg();

    const layer = $('#callLayer');
    const label = $('#callLabel');
    const name = $('#callName');
    if (label) label.textContent = '语音通话';
    if (name) name.textContent = S().profile.char;
    paintCallAvatar();
    callStatus('正在呼叫…');
    callTimerText(0);
    const lines = $('#callLines');
    if (lines) lines.innerHTML = '';
    const muteBtn = $('[data-action="call-mute"]');
    if (muteBtn) {
      muteBtn.classList.remove('on');
      const small = muteBtn.querySelector('small');
      if (small) small.textContent = '静音';
    }
    if (layer) layer.hidden = false;

    setTimeout(function () {
      if (!call.active || token !== call.token) return;
      call.connected = true;
      call.startedAt = Date.now();
      callStatus('通话中');
      clearInterval(call.timer);
      call.timer = setInterval(function () {
        if (!call.active) return;
        const ms = Date.now() - call.startedAt;
        callTimerText(ms);
        const t = $('#callMiniTimer');
        if (t) t.textContent = Z.fmtClock(ms);
      }, 500);
      scheduleCharLine(true);
      Z.toast('接通了');
    }, Z.rand(1800, 3200));
  }

  function stopTimers() {
    clearInterval(call.timer);
    clearTimeout(call.lineTimer);
    call.timer = null;
    call.lineTimer = null;
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
    }
  }

  function hangup(silent) {
    if (!call.active) return;
    const duration = call.connected ? Date.now() - call.startedAt : 0;
    const wasConnected = call.connected;
    call.active = false;
    call.connected = false;
    call.minimized = false;
    call.token++;
    stopTimers();
    const layer = $('#callLayer');
    if (layer) layer.hidden = true;
    const mini = $('#callMini');
    if (mini) mini.hidden = true;
    // 若“说一句/发消息”的弹窗还开着，一起关掉
    const masks = $$('.modal-mask');
    const top = masks[masks.length - 1];
    if (top && top.querySelector('#callSayInput, #callMsgInput')) Z.closeModal();

    if (silent) return;
    if (wasConnected) {
      Z.chat.add({ from: 'system', type: 'call', text: '通话时长 ' + Z.fmtClock(duration) });
      if (duration > 12000 && Math.random() < 0.7) {
        setTimeout(function () {
          const card = Z.pickCard('call');
          Z.chat.add({ from: 'char', type: 'text', text: Z.renderVars(card.text) });
        }, 1600);
      }
    } else {
      Z.chat.add({ from: 'system', type: 'call', text: '已取消' });
    }
  }

  function toggleMute() {
    call.muted = !call.muted;
    const btn = $('[data-action="call-mute"]');
    if (btn) {
      btn.classList.toggle('on', call.muted);
      const small = btn.querySelector('small');
      if (small) small.textContent = call.muted ? '已静音' : '静音';
    }
    if (call.muted && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
    }
    Z.toast(call.muted ? '已静音' : '已取消静音', 1200);
  }

  function sayInCall() {
    if (!call.active) return;
    Z.openModal({
      title: '说一句',
      body: '<div class="field"><input type="text" id="callSayInput" maxlength="80" placeholder="喂？我在听…" data-autofocus /></div>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '说', kind: 'primary',
          onClick: function (card) {
            const text = ($('#callSayInput', card).value || '').trim();
            if (!text) return false;
            addCallLine('me', text);
            const t = call.token;
            if (call.connected) {
              setTimeout(function () {
                if (!call.active || t !== call.token) return;
                const c = Z.pickCard('call');
                addCallLine('char', Z.renderVars(c.text));
              }, Z.rand(1300, 2900));
            }
          }
        }
      ]
    });
  }

  function callMessage() {
    if (!call.active) return;
    Z.openModal({
      title: '给 ' + S().profile.char + ' 发消息',
      body:
        '<div class="field"><label>通话时也能发文字</label>' +
        '<textarea id="callMsgInput" style="min-height:92px" placeholder="我在听，你说……" data-autofocus></textarea></div>' +
        '<p class="field-hint">消息会同时出现在聊天记录和通话字幕里，电话不会挂断。</p>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '发送', kind: 'primary',
          onClick: function (card) {
            const text = ($('#callMsgInput', card).value || '').trim();
            if (!text) return false;
            addCallLine('me', text);
            Z.chat.add({ from: 'me', type: 'text', text: text });
            const t = call.token;
            setTimeout(function () {
              if (!call.active || t !== call.token) return;
              const c = Z.pickCard('call');
              const reply = Z.renderVars(c.text);
              addCallLine('char', reply);
              Z.chat.add({ from: 'char', type: 'text', text: reply });
            }, Z.rand(1400, 3000));
          }
        }
      ]
    });
  }

  function chooseCallBg() {
    const input = $('#callBgFile');
    if (!input) return;
    input.value = '';
    input.click();
  }

  function bindCallBgInput() {
    const input = $('#callBgFile');
    if (!input) return;
    input.addEventListener('change', function () {
      const file = input.files && input.files[0];
      input.value = '';
      if (!file) return;
      Z.compressImage(file, 1200, 0.8).then(function (data) {
        S().settings.callBg = data;
        Z.save();
        applyCallBg();
        Z.toast('通话背景已更新');
        if (Z.refreshAppearance) Z.refreshAppearance();
      }).catch(function () {
        Z.toast('这张图片没能读取');
      });
    });
  }

  /* ================= 绑定 ================= */
  const feed = $('#momentsFeed');
  if (feed) {
    feed.addEventListener('click', function (e) {
      const img = e.target.closest('[data-img]');
      if (img) { Z.lightbox(img.dataset.img); return; }
      const like = e.target.closest('[data-like]');
      if (like) { toggleLike(like.dataset.like); return; }
      const comment = e.target.closest('[data-comment]');
      if (comment) { commentDialog(comment.dataset.comment); return; }
      const del = e.target.closest('[data-del]');
      if (del) { deleteMoment(del.dataset.del); return; }
      const dc = e.target.closest('[data-del-comment]');
      if (dc) { deleteComment(dc.dataset.delComment); return; }
    });
  }

  document.addEventListener('click', function (e) {
    const act = e.target.closest('[data-action]');
    if (!act) return;
    const a = act.dataset.action;
    if (a === 'new-moment') newMoment();
    else if (a === 'char-moment') charMoment();
    else if (a === 'call-mute') toggleMute();
    else if (a === 'call-say') sayInCall();
    else if (a === 'call-msg') callMessage();
    else if (a === 'call-bg') chooseCallBg();
    else if (a === 'call-min') minimizeCall();
    else if (a === 'call-expand') expandCall();
    else if (a === 'call-hangup') hangup();
  });

  const lightbox = $('#lightbox');
  if (lightbox) {
    lightbox.addEventListener('click', function () { lightbox.hidden = true; });
  }

  bindCallBgInput();

  Z.on('reset', function () {
    hangup(true);
    renderMoments();
    updateMomentBadge();
    applyCallBg();
  });

  window.ZMK.social = {
    renderMoments: renderMoments,
    openMoments: openMoments,
    updateBadge: updateMomentBadge,
    newMoment: newMoment,
    applyCallBg: applyCallBg
  };
  window.ZMK.call = {
    start: start,
    hangup: hangup,
    minimize: minimizeCall,
    expand: expandCall,
    applyBg: applyCallBg,
    isActive: function () { return call.active; }
  };

  renderMoments();
  updateMomentBadge();
})();
