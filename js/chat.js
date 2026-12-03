/* =========================================================
   字卡传讯 · 聊天（多联系人 / 引用 / 撤回 / 表情包 / 拍一拍）
   ========================================================= */
(function () {
  'use strict';

  const Z = window.ZMK;
  const $ = Z.$, $$ = Z.$$, esc = Z.esc;
  const S = function () { return Z.state; };

  let replyTokens = {};
  let emojiTab = 'emoji';
  let quoting = null;
  let pressTimer = null;
  let pressStart = null;
  let lastAvatarTap = { key: '', t: 0 };
  let stickerInputBound = false;

  const EMOJIS = ['😊', '🥰', '😘', '😳', '🥺', '😭', '😴', '🤔', '😤', '🙃', '😌', '😏',
    '🌙', '🌸', '✨', '💫', '❤️', '💗', '💞', '🫶', '🎧', '📺', '🍵', '🧸',
    '🌧️', '☀️', '🍰', '🍓', '🥂', '🎁', '🧧', '📖', '✒️', '🎵', '💤', '🐾'];

  function emojiLibrary() {
    const lib = (S().emojiLibrary || []).filter(function (e) { return typeof e === 'string' && e; });
    return lib.length ? lib : EMOJIS;
  }

  /* ---------------- 联系人基础 ---------------- */
  function CID() {
    return S().activeContact || (S().contacts[0] && S().contacts[0].id) || '';
  }

  function blocked(cid) {
    return Z.isBlocked(cid || CID());
  }

  function hasContact() {
    const id = CID();
    return !!(id && contactById(id));
  }

  function requireContact() {
    if (hasContact()) return true;
    Z.toast('先添加一个梦角吧');
    if (Z.contacts && Z.contacts.add) Z.contacts.add();
    return false;
  }

  function activeContact() {
    return (S().contacts || []).find(function (c) { return c.id === CID(); }) || null;
  }

  function contactById(id) {
    return (S().contacts || []).find(function (c) { return c.id === id; }) || null;
  }

  function msgsOf(cid) {
    return S().messages.filter(function (m) { return m && (m.charId || CID()) === cid; });
  }

  function currentMsgs() {
    return msgsOf(CID());
  }

  function isChatVisible() {
    const screen = $('[data-screen="chat"]');
    return !!(screen && screen.classList.contains('active'));
  }

  function unreadOf(id) {
    return Number((S().unreadChats || {})[id] || 0);
  }

  function setUnread(id, n) {
    if (!S().unreadChats) S().unreadChats = {};
    S().unreadChats[id] = n;
    Z.save();
  }

  function contactAvatar(c, size) {
    const cls = 'avatar char' + (size ? ' ' + size : '');
    const src = c && c.avatar;
    const emoji = (c && c.emoji) || '🌙';
    return '<span class="' + cls + '">' + (src
      ? '<img src="' + esc(src) + '" alt="" draggable="false">'
      : esc(emoji)) + '</span>';
  }

  function previewOf(m) {
    if (!m) return '';
    if (m.recalled) return m.from === 'me' ? '你撤回了一条消息' : '对方撤回了一条消息';
    if (m.type === 'redpacket') return '[红包] ' + (m.meta && m.meta.note ? m.meta.note : '恭喜发财，大吉大利');
    if (m.type === 'call') return '[通话] ' + (m.text || '');
    if (m.type === 'sticker') return '[表情包]';
    if (m.type === 'image') return '[图片]' + (m.text ? ' ' + m.text : '');
    if (m.type === 'sign') return '[签名]';
    if (m.type === 'system') return '';
    return (m.text || '').replace(/\s+/g, ' ');
  }

  function lastRealMessage(cid) {
    const list = msgsOf(cid);
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i] && list[i].type !== 'system') return list[i];
    }
    return list.length ? list[list.length - 1] : null;
  }

  function renderChatList() {
    const host = $('#chatList');
    if (!host) return;
    const contacts = S().contacts || [];
    const rows = contacts.map(function (c) {
      const last = lastRealMessage(c.id);
      const time = last ? Z.fmtListTime(last.ts) : '';
      const unread = unreadOf(c.id);
      const preview = previewOf(last).slice(0, 42);
      const active = c.id === CID();
      return '<button class="chat-row' + (active ? ' active' : '') + '" type="button" data-open-chat="' + esc(c.id) + '">' +
        contactAvatar(c, 'avatar-sm') +
        '<span class="chat-main">' +
        '<span class="chat-name-row"><b>' + esc(c.name) + '</b>' +
        (Z.isBlocked(c.id) ? '<span class="card-tag">已拉黑</span>' : '') +
        '</span>' +
        '<span class="chat-preview">' + esc(preview || '还没有聊过天，去说第一句话吧。') + '</span>' +
        '</span>' +
        '<span class="chat-side"><span class="chat-time">' + esc(time) + '</span>' +
        (unread ? '<span class="unread-badge">' + (unread > 99 ? '99+' : unread) + '</span>' : '<span class="pin-dot"></span>') +
        '</span></button>';
    }).join('');
    host.innerHTML = rows +
      '<button class="chat-row add-contact-row" type="button" data-action="add-contact">' +
      '<span class="avatar avatar-sm add-contact-avatar">＋</span>' +
      '<span class="chat-main"><span class="chat-name-row"><b>添加联系人</b></span>' +
      '<span class="chat-preview">写一个只属于你的梦角，然后在字卡库写下 TA 会说的话</span></span></button>';
  }

  function updateHeader() {
    const c = activeContact();
    const nameEl = $('#chatTitle');
    if (nameEl) nameEl.textContent = c ? c.name : '还没有梦角';
    const sub = $('#chatSub');
    if (sub) {
      if (!c) sub.innerHTML = '点右上角添加一个梦角';
      else if (blocked()) sub.innerHTML = '已拉黑';
      else {
        const st = c && S().charStatuses && S().charStatuses[c.id];
        if (st && st.text) sub.innerHTML = '<i class="online-dot"></i>' + esc(st.text);
        else sub.innerHTML = '<i class="online-dot"></i>' + esc((c && c.sign) ? c.sign : '在线');
      }
    }
    const typingAvatar = $('#typingAvatar');
    if (typingAvatar) {
      const src = c && c.avatar;
      typingAvatar.innerHTML = src
        ? '<img src="' + esc(src) + '" alt="">'
        : esc((c && c.emoji) || '🌙');
    }
    const typingLabel = $('#typingLabel');
    if (typingLabel) typingLabel.textContent = ((c && c.name) || S().profile.char) + ' 正在输入中…';
  }

  function setCharStatus(text) {
    if (!text) return;
    const cid = CID();
    if (!S().charStatuses) S().charStatuses = {};
    S().charStatuses[cid] = { text: String(text), ts: Date.now() };
    Z.save();
    updateHeader();
  }

  function buildDivider(ts) {
    return '<div class="time-divider"><span>' + esc(Z.fmtDivider(ts)) + '</span></div>';
  }

  function quoteHTML(q) {
    if (!q) return '';
    const who = q.from === 'me' ? S().profile.user : (q.name || S().profile.char);
    return '<div class="quote-inline"><b>' + esc(who) + '</b><span>' + esc(q.text || '[消息]') + '</span></div>';
  }

  function bubbleContent(m) {
    if (m.type === 'redpacket') {
      const meta = m.meta || {};
      return '<button class="rp-bubble ' + (meta.opened ? 'opened' : '') + '" type="button" data-rp="' + esc(m.id) + '">' +
        '<span class="rp-main"><span class="rp-ico">' + (meta.opened ? '✔' : '🧧') + '</span>' +
        '<span class="rp-txt"><b>' + (meta.opened ? '红包已领取' : '恭喜发财，大吉大利') + '</b>' +
        '<small>' + esc(meta.note || '一点小心意') + '</small></span></span>' +
        '<span class="rp-foot">' + (m.from === 'me' ? '微信红包' : esc(S().profile.char) + ' 的红包') +
        (meta.amount ? ' · ¥' + esc(meta.amount) : '') + '</span></button>';
    }
    if (m.type === 'sticker') {
      const st = m.sticker || {};
      return '<div class="sticker-bubble">' + (st.type === 'image' && st.data
        ? '<img src="' + esc(st.data) + '" alt="表情包" draggable="false">'
        : '<span class="sticker-emoji">' + esc(st.data || '🌙') + '</span>') + '</div>';
    }
    if (m.type === 'image') {
      const imgs = m.images && m.images.length ? m.images : (m.image ? [m.image] : []);
      if (!imgs.length) return '<div class="bubble ' + (m.from === 'me' ? 'me' : 'char') + '"><span class="bubble-text">[图片]</span></div>';
      return '<div class="img-bubble-wrap ' + (m.from === 'me' ? 'mine' : '') + '">' +
        '<div class="img-bubble' + (imgs.length > 1 ? ' multi' : '') + '">' +
        imgs.slice(0, 9).map(function (src) {
          return '<img src="' + esc(src) + '" alt="" data-img="' + esc(src) + '" draggable="false">';
        }).join('') + '</div>' +
        (m.text ? '<div class="img-caption">' + esc(m.text) + '</div>' : '') + '</div>';
    }
    if (m.type === 'sign') {
      return '<div class="sign-bubble' + (m.from === 'me' ? ' mine' : '') + '">' +
        '<img src="' + esc(m.signImg || S().profile.userSignImg) + '" alt="签名" data-img="' + esc(m.signImg || S().profile.userSignImg) + '">' +
        '<small>' + esc(m.text || '你的签名，我收好了。') + '</small></div>';
    }
    return '<div class="bubble ' + (m.from === 'me' ? 'me' : 'char') + '">' + quoteHTML(m.quote) +
      '<span class="bubble-text">' + esc(m.text).replace(/\n/g, '<br>') + '</span></div>';
  }

  function renderMessages() {
    const list = $('#messageList');
    if (!list) return;
    const msgs = currentMsgs();
    let html = '';
    let lastTs = 0;
    let lastMeId = '';
    msgs.forEach(function (m) {
      if (m && m.from === 'me' && !m.recalled && m.type !== 'system' && m.type !== 'call') lastMeId = m.id;
    });
    msgs.forEach(function (m) {
      if (!m) return;
      if (m.type === 'system') {
        html += '<div class="msg-system"><span class="sys-pill">' + esc(m.text) + '</span></div>';
        lastTs = m.ts || lastTs;
        return;
      }
      if (m.recalled) {
        html += '<div class="msg-system"><span class="sys-pill">' + (m.from === 'me' ? '你撤回了一条消息' : esc(S().profile.char) + ' 撤回了一条消息') + '</span></div>';
        lastTs = m.ts || lastTs;
        return;
      }
      if (!lastTs || (m.ts && m.ts - lastTs > 5 * 60 * 1000)) {
        html += buildDivider(m.ts || Date.now());
      }
      lastTs = m.ts || lastTs;
      if (m.type === 'call') {
        html += '<div class="call-record-wrap"><span class="call-record">' +
          '<svg viewBox="0 0 24 24"><path d="M6 4h3l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v3a2 2 0 0 1-2 2A15 15 0 0 1 2 5a1 1 0 0 1 1-1h3Z"/></svg>' +
          esc(m.text || '通话') + '</span></div>';
        return;
      }
      const me = m.from === 'me';
      const readMark = (me && m.id === lastMeId && S().settings.readReceipt)
        ? '<span class="msg-read">' + (m.read ? '已读' : '未读') + '</span>'
        : '';
      html += '<div class="msg ' + (me ? 'me' : '') + '" data-mid="' + esc(m.id) + '" data-from="' + (me ? 'me' : 'char') + '">' +
        Z.avatar(me ? 'user' : 'char', 'avatar-sm') +
        '<div class="msg-body">' + bubbleContent(m) + readMark + '</div></div>';
    });
    list.innerHTML = html;
    const hint = $('#chatEmptyHint');
    if (hint) {
      const noContact = !(S().contacts || []).length;
      const noCards = !Z.cardPool('chat').length;
      hint.hidden = msgs.length > 0 || blocked() || noContact || noCards;
      const span = hint.querySelector('span');
      if (span) {
        span.textContent = noContact
          ? '还没有梦角。点右上角添加一个，再开始聊天。'
          : (noCards
            ? '字卡库还是空的。先去字卡库写几句 TA 会说的话，TA 才有台词回你。'
            : '字卡传讯已就位。说句话，等 TA 从字卡里挑一句回你。');
      }
      if (noContact || noCards) hint.hidden = false;
    }
    Z.scrollToBottom($('#chatScroll'));
  }

  function addMessage(msg, opts) {
    const o = opts || {};
    const cid = msg.charId || CID();
    const m = Object.assign({
      id: Z.uid('msg'),
      charId: cid,
      from: 'char',
      type: 'text',
      text: '',
      ts: Date.now()
    }, msg);
    S().messages.push(m);
    if (S().messages.length > 1600) S().messages = S().messages.slice(-1600);
    if (m.from === 'char' && m.cardStatus) {
      if (!S().charStatuses) S().charStatuses = {};
      S().charStatuses[cid] = { text: m.cardStatus, ts: Date.now() };
      if (cid === CID()) updateHeader();
    }
    Z.save();
    if (m.from === 'char' && !o.silent && (!isChatVisible() || cid !== CID())) {
      setUnread(cid, unreadOf(cid) + 1);
    }
    renderChatList();
    if (isChatVisible() && cid === CID()) renderMessages();
    return m;
  }

  function showTyping(show) {
    const row = $('#typingRow');
    if (!row) return;
    if (show && S().settings.typing && isChatVisible()) {
      row.hidden = false;
      Z.scrollToBottom($('#chatScroll'));
    } else {
      row.hidden = true;
    }
  }

  function autoGrow(el) {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(96, el.scrollHeight) + 'px';
  }

  function setInput(text) {
    const input = $('#chatInput');
    if (!input) return;
    input.value = text;
    autoGrow(input);
    input.focus();
  }

  /* ---------------- 引用条 ---------------- */
  function quoteLabel(m) {
    if (m.type === 'sticker') return '[表情包]';
    if (m.type === 'image') return '[图片]' + (m.text ? ' ' + m.text : '');
    if (m.type === 'sign') return '[签名]';
    if (m.type === 'redpacket') return '[红包] ' + (m.meta && m.meta.note ? m.meta.note : '');
    if (m.type === 'call') return '[通话]';
    return (m.text || '[消息]').slice(0, 60);
  }

  function renderQuoteBar() {
    const bar = $('#quoteBar');
    if (!bar) return;
    if (!quoting) {
      bar.hidden = true;
      bar.innerHTML = '';
      return;
    }
    bar.hidden = false;
    bar.innerHTML = '<div class="quote-bar-main"><b>' + esc(quoting.name) + '</b>' +
      '<span>' + esc(quoting.text) + '</span></div>' +
      '<button class="quote-bar-close" type="button" data-quote-cancel aria-label="取消引用">✕</button>';
  }

  function startQuote(m) {
    quoting = {
      from: m.from,
      name: m.from === 'me' ? S().profile.user : (activeContact() ? activeContact().name : S().profile.char),
      text: quoteLabel(m)
    };
    renderQuoteBar();
    const input = $('#chatInput');
    if (input) input.focus();
  }

  function cancelQuote() {
    quoting = null;
    renderQuoteBar();
  }

  /* ---------------- 发送 / 回复 ---------------- */
  function sendFromInput() {
    const input = $('#chatInput');
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    autoGrow(input);
    hidePanels();
    sendMessage(text);
  }

  function sendMessage(text) {
    if (!text) return;
    const cid = CID();
    if (!cid || !contactById(cid)) {
      Z.toast('先添加一个梦角吧');
      if (Z.contacts && Z.contacts.add) Z.contacts.add();
      return;
    }
    if (blocked(cid)) {
      addMessage({ from: 'system', type: 'system', text: '你已将 ' + S().profile.char + ' 拉黑，先解除拉黑才能发送消息。' });
      Z.toast('你已拉黑对方，消息没有发出去');
      return;
    }
    const q = quoting;
    addMessage({ from: 'me', type: 'text', text: text, quote: q || undefined, charId: cid });
    cancelQuote();
    maybeSteal(text, cid);
    triggerReply({ cid: cid, quote: q, myText: text });
  }

  function maybeSteal(text, cid) {
    const st = S().settings;
    if (!st.steal) return;
    if (!text || text.trim().length < 3) return;
    const chance = Math.max(0, Math.min(100, Number(st.stealChance) || 0));
    if (Math.random() * 100 >= chance) return;
    const clean = text.trim();
    const dup = S().cards.some(function (c) { return c.scene === 'chat' && c.text.trim() === clean; });
    if (dup) return;
    S().cards.push({
      id: Z.uid('card'), scene: 'chat', text: clean, used: 0, createdAt: Date.now()
    });
    Z.save();
    Z.toast('TA 悄悄把这句话收进了字卡库（' + chance + '% 概率）', 1900);
    if (Z.refreshCardBadges) Z.refreshCardBadges();
  }

  function emojiPool() {
    return (S().emojiLibrary || []).filter(function (e) { return typeof e === 'string' && e; });
  }

  function rollReplyCount() {
    const r = Math.random();
    if (r < 0.75) return 1;
    if (r < 0.95) return 2;
    return 3;
  }

  function recentUserMessages(cid) {
    return msgsOf(cid).filter(function (m) {
      return m && m.from === 'me' && !m.recalled && m.type !== 'system' && m.type !== 'call';
    }).slice(-10);
  }

  function randomUserQuote(cid) {
    const list = recentUserMessages(cid);
    if (!list.length) return null;
    const m = Z.pick(list);
    return { from: 'me', name: S().profile.user, text: quoteLabel(m) };
  }

  function markUserMessagesRead(cid) {
    if (!S().settings.readReceipt) return;
    let changed = false;
    S().messages.forEach(function (m) {
      if (m && (m.charId || cid) === cid && m.from === 'me' && !m.recalled && m.type !== 'system' && !m.read) {
        m.read = true;
        changed = true;
      }
    });
    if (!changed) return;
    Z.save();
    if (isChatVisible() && cid === CID()) renderMessages();
  }

  function emojiForReply() {
    const pool = emojiPool();
    if (!pool.length) return '';
    if (Math.random() >= 0.2) return '';
    return Z.pick(pool);
  }

  async function triggerReply(options) {
    const o = options || {};
    const cid = o.cid || CID();
    if (blocked(cid)) return;
    const contact = contactById(cid) || activeContact();
    if (!contact) return;
    if (!Z.cardPool('chat').length) {
      if (!o.silent) Z.toast('字卡库还是空的，先写几张 TA 会说的话吧');
      return;
    }

    const st = S().settings;
    replyTokens[cid] = (replyTokens[cid] || 0) + 1;
    const token = replyTokens[cid];

    await Z.sleep(Z.rand(Number(st.readMin), Number(st.readMax)) * 1000);
    if (token !== replyTokens[cid] || blocked(cid)) return;
    markUserMessagesRead(cid);

    const count = rollReplyCount();
    // 用户手动引用优先；否则 30% 从最近十条用户消息里挑一条引用
    const replyQuote = o.quote || (Math.random() < 0.3 ? randomUserQuote(cid) : null);

    for (let i = 0; i < count; i++) {
      const card = Z.pickCard('chat');
      let text = Z.renderVars(card.text, { char: contact.name });
      if (!text) continue;

      let separateEmoji = '';
      const emo = emojiForReply();
      if (emo) {
        if (st.emojiMix !== false) {
          text = Math.random() < 0.5 ? (emo + ' ' + text) : (text + ' ' + emo);
        } else {
          separateEmoji = emo;
        }
      }

      const typeMs = Math.max(550, Math.min(9000, (text.length / 14) * 1000));

      if (st.typing && cid === CID() && isChatVisible()) {
        showTyping(true);
        await Z.sleep(typeMs);
        if (token !== replyTokens[cid] || blocked(cid)) { showTyping(false); return; }
        showTyping(false);
      } else {
        await Z.sleep(260);
        if (token !== replyTokens[cid] || blocked(cid)) return;
      }

      addMessage({
        from: 'char', type: 'text', text: text, charId: cid,
        cardStatus: card.status || '',
        quote: (i === 0 && replyQuote) ? replyQuote : undefined
      });

      if (separateEmoji) {
        await Z.sleep(Z.rand(260, 620));
        if (token !== replyTokens[cid] || blocked(cid)) return;
        addMessage({ from: 'char', type: 'text', text: separateEmoji, charId: cid });
      }

      // 每条字卡后，20% 概率附带一张表情包
      if ((S().stickers || []).length && Math.random() < 0.2) {
        await Z.sleep(Z.rand(320, 800));
        if (token !== replyTokens[cid] || blocked(cid)) return;
        const stk = Z.pick(S().stickers);
        if (stk) addMessage({ from: 'char', type: 'sticker', sticker: stk, charId: cid });
      }

      if (i < count - 1) {
        await Z.sleep(Z.rand(Number(st.gapMin), Number(st.gapMax)) * 60000);
        if (token !== replyTokens[cid] || blocked(cid)) return;
      }
    }

    // 3% 概率反过来拍一拍你
    if (Math.random() < 0.03) {
      await Z.sleep(Z.rand(500, 1200));
      if (token !== replyTokens[cid] || blocked(cid)) return;
      const pc = Z.pickCard('pat');
      let suffix = Z.renderVars(pc.text);
      if (suffix && suffix[0] !== '的' && suffix[0] !== '，' && suffix[0] !== ',') suffix = '，' + suffix;
      patSystem(false, suffix);
    }

    // 偶尔翻出你的签名图
    if (S().profile.userSignImg && Math.random() < 0.08) {
      await Z.sleep(Z.rand(900, 1700));
      if (token !== replyTokens[cid] || blocked(cid)) return;
      addMessage({
        from: 'char', type: 'sign', charId: cid,
        signImg: S().profile.userSignImg,
        text: Z.pick(['你的签名，我收好了。', '每次看到这个都想笑。', '这个字，像你。', '把它放在最显眼的地方。'])
      });
    }

    if (!isChatVisible() || cid !== CID()) {
      Z.notify((contact.name || S().profile.char) + ' 发来消息', 'TA 从字卡里挑了一句话给你。', 'zmk-reply-' + cid);
    }
  }

  /* 点击「说话」：不发消息，也让 TA 回你；开启已读不回时可能只读不回 */
  function talkToChar() {
    if (!requireContact()) return;
    const cid = CID();
    if (blocked(cid)) { Z.toast('先解除拉黑吧'); return; }
    if (!Z.cardPool('chat').length) { Z.toast('字卡库还是空的，先写几张 TA 会说的话吧'); return; }
    const st = S().settings;
    const chance = Math.max(0, Math.min(100, Number(st.readNoReplyChance) || 0));
    if (st.readNoReply && Math.random() * 100 < chance) {
      replyTokens[cid] = (replyTokens[cid] || 0) + 1;
      const token = replyTokens[cid];
      if (st.typing && isChatVisible()) {
        showTyping(true);
        setTimeout(function () { if (token === replyTokens[cid]) showTyping(false); }, Z.rand(1200, 2400));
      }
      setTimeout(function () {
        if (token !== replyTokens[cid]) return;
        markUserMessagesRead(cid);
        Z.toast(((activeContact() && activeContact().name) || 'TA') + ' 已读，但没有回你', 2200);
      }, Z.rand(1000, 2100));
      return;
    }
    triggerReply({ cid: cid });
  }

  async function proactive(silent) {
    const cid = CID();
    if (blocked(cid)) { Z.toast('先解除拉黑吧'); return; }
    const contact = activeContact();
    if (!contact) return;
    if (!Z.cardPool('chat').length) {
      if (!silent) Z.toast('字卡库还是空的，先写几张 TA 会说的话吧');
      return;
    }
    const st = S().settings;
    const card = Z.pickCard('chat');
    const text = Z.renderVars(card.text, { char: contact.name });
    replyTokens[cid] = (replyTokens[cid] || 0) + 1;
    const token = replyTokens[cid];
    const typeMs = Math.max(600, Math.min(6000, (text.length / 14) * 1000));
    if (st.typing && isChatVisible()) {
      showTyping(true);
      await Z.sleep(typeMs);
      if (token !== replyTokens[cid]) { showTyping(false); return; }
      showTyping(false);
    }
    addMessage({ from: 'char', type: 'text', text: text, charId: cid, cardStatus: card.status || '' });
    if (!silent) Z.toast('TA 主动发来一条消息');
    Z.notify((contact.name || S().profile.char) + ' 主动找你', text.slice(0, 80), 'zmk-pro-' + cid);
    scheduleProactive();
  }

  /* 梦角主动发字卡 / 主动打电话：空闲一段时间后触发 */
  let proactiveTimer = null;
  function scheduleProactive() {
    clearTimeout(proactiveTimer);
    if (!S().settings.proactive) return;
    if (!S().contacts || !S().contacts.length) return;
    const delay = Z.rand(75, 260) * 1000;
    proactiveTimer = setTimeout(function () {
      if (!S().settings.proactive) return;
      const cid = CID();
      const contact = activeContact();
      if (!contact || blocked(cid)) { scheduleProactive(); return; }
      if (document.visibilityState === 'hidden') {
        if (!Z.cardPool('chat').length) { scheduleProactive(); return; }
        const card = Z.pickCard('chat');
        const text = Z.renderVars(card.text, { char: contact.name });
        addMessage({ from: 'char', type: 'text', text: text, charId: cid, cardStatus: card.status || '' });
        Z.notify((contact.name || S().profile.char) + ' 主动找你', text.slice(0, 80), 'zmk-pro-' + cid);
      } else {
        proactive(true);
      }
      scheduleProactive();
    }, delay);
  }

  /* 用户主动打给梦角：35% 概率被挂断 */
  function callChar() {
    if (!requireContact()) return;
    const cid = CID();
    if (blocked(cid)) { Z.toast('先解除拉黑吧'); return; }
    if (Math.random() < 0.35) {
      const contact = activeContact();
      addMessage({ from: 'system', type: 'call', text: '对方已拒绝', charId: cid });
      Z.toast(((contact && contact.name) || 'TA') + ' 挂断了你的电话', 2400);
      return;
    }
    if (Z.call && Z.call.start) Z.call.start();
  }

  /* 梦角主动打电话：每 15–60 分钟检查一次，每次 25%（可调）概率拨给你 */
  let autoCallTimer = null;
  function scheduleAutoCall() {
    clearTimeout(autoCallTimer);
    if (!S().settings.autoCall) return;
    const delay = Z.rand(15, 60) * 60 * 1000;
    autoCallTimer = setTimeout(function () {
      if (!S().settings.autoCall) { scheduleAutoCall(); return; }
      if (!(S().contacts || []).length) { scheduleAutoCall(); return; }
      const cid = CID();
      const contact = activeContact();
      if (contact && !blocked(cid) &&
          document.visibilityState === 'visible' &&
          !(Z.call && Z.call.isActive && Z.call.isActive())) {
        const chance = Math.max(0, Math.min(100, Number(S().settings.callChance) || 0));
        if (Math.random() * 100 < chance) {
          Z.toast((contact.name || 'TA') + ' 给你打电话了', 2400);
          if (Z.call && Z.call.start) Z.call.start({ incoming: true });
        }
      }
      scheduleAutoCall();
    }, delay);
  }

  /* 梦角状态：每 1–8 小时更新一次，先按权重选分组，再在组内随机选 */
  let statusTimer = null;
  function pickStatusFromLibrary() {
    const groups = (S().statusGroups || []).filter(function (g) { return g && g.items && g.items.length; });
    if (!groups.length) return '';
    let total = 0;
    groups.forEach(function (g) { total += Math.max(1, Number(g.weight) || 1); });
    let r = Math.random() * total;
    for (let i = 0; i < groups.length; i++) {
      r -= Math.max(1, Number(groups[i].weight) || 1);
      if (r <= 0) return Z.pick(groups[i].items);
    }
    return Z.pick(groups[groups.length - 1].items);
  }

  function applyStatusUpdate() {
    const text = pickStatusFromLibrary();
    if (text) setCharStatus(text);
    S().statusNextAt = Date.now() + Z.rand(1, 8) * 60 * 60 * 1000;
    Z.save();
    scheduleStatusUpdate();
  }

  function scheduleStatusUpdate() {
    clearTimeout(statusTimer);
    if (!(S().contacts || []).length) return;
    let next = Number(S().statusNextAt) || 0;
    if (!next || next <= Date.now()) {
      S().statusNextAt = Date.now() + Z.rand(1, 8) * 60 * 60 * 1000;
      Z.save();
      next = S().statusNextAt;
    }
    const delay = Math.max(1000, next - Date.now());
    statusTimer = setTimeout(applyStatusUpdate, Math.min(delay, 2147483000));
  }

  /* 你不在页面的时候，梦角也会自己发消息；回来时补发 */
  function offlineCatchUp() {
    const st = S().settings;
    const last = Number(S().lastActiveAt || 0);
    S().lastActiveAt = Date.now();
    Z.save();
    if (!st.offlineMakeup) return;
    if (!S().contacts || !S().contacts.length) return;
    if (!Z.cardPool('chat').length) return;
    if (!last) return;
    const elapsed = Date.now() - last;
    if (elapsed < 10 * 60 * 1000) return;
    const segments = Math.min(6, Math.floor(elapsed / (30 * 60 * 1000)));
    if (segments < 1) return;
    const chance = Math.max(0, Math.min(100, Number(st.offlineChance) || 0));
    let count = 0;
    for (let i = 0; i < segments; i++) {
      if (Math.random() * 100 >= chance) continue;
      const contact = Z.pick(S().contacts);
      if (!contact || contact.blocked) continue;
      const card = Z.pickCard('chat');
      const text = Z.renderVars(card.text, { char: contact.name });
      if (!text) continue;
      const ts = last + Math.round((i + 1) * (elapsed / (segments + 1)));
      S().messages.push({
        id: Z.uid('msg'), charId: contact.id, from: 'char', type: 'text',
        text: text, cardStatus: card.status || '', ts: ts
      });
      if (contact.id !== CID() || document.visibilityState === 'hidden') {
        S().unreadChats = S().unreadChats || {};
        S().unreadChats[contact.id] = Number(S().unreadChats[contact.id] || 0) + 1;
      }
      count++;
    }
    if (!count) return;
    if (S().messages.length > 1600) S().messages = S().messages.slice(-1600);
    Z.save();
    renderChatList();
    if (isChatVisible()) renderMessages();
    Z.toast('你不在的时候，TA 给你留了 ' + count + ' 条消息', 3000);
    Z.notify('梦角给你留言了', '你不在的时候，TA 给你留了 ' + count + ' 条消息。', 'zmk-offline');
  }

  function cancelReplies() {
    Object.keys(replyTokens).forEach(function (k) { replyTokens[k]++; });
    showTyping(false);
  }

  function openChat() {
    const cid = CID();
    setUnread(cid, 0);
    updateHeader();
    renderMessages();
    renderChatList();
    renderQuoteBar();
    setTimeout(function () {
      Z.scrollToBottom($('#chatScroll'));
    }, 60);
  }

  /* ---------------- 红包 ---------------- */
  function openRedPacketModal() {
    hidePanels();
    const lucky = ['恭喜发财，大吉大利', '拿去喝奶茶', '今天也要开心', '一点小心意', '买点喜欢的'];
    const preset = Z.pick([5.2, 6.66, 13.14, 20, 52, 99]);
    Z.openModal({
      title: '发红包',
      body:
        '<div class="field"><label>金额（元）</label>' +
        '<input type="number" id="rpAmount" min="0.01" max="200" step="0.01" value="' + preset + '" data-autofocus /></div>' +
        '<div class="field"><label>留言</label>' +
        '<input type="text" id="rpNote" maxlength="30" value="' + esc(Z.pick(lucky)) + '" /></div>' +
        '<p class="field-hint">红包会出现在聊天里，' + esc(S().profile.char) + ' 会收下并回你一句话。</p>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '塞进红包', kind: 'primary',
          onClick: function (card) {
            const amt = Number($('#rpAmount', card).value);
            const note = ($('#rpNote', card).value || '').trim() || '一点小心意';
            if (!amt || amt <= 0) { Z.toast('金额要大于 0 元'); return false; }
            if (amt > 200) { Z.toast('单个红包最多 200 元'); return false; }
            sendRedPacket(amt, note);
          }
        }
      ]
    });
  }

  async function sendRedPacket(amount, note) {
    const cid = CID();
    addMessage({
      from: 'me', type: 'redpacket', charId: cid,
      meta: { amount: Number(amount).toFixed(2).replace(/\.00$/, ''), note: note, opened: false }
    });
    const m = S().messages[S().messages.length - 1];
    replyTokens[cid] = (replyTokens[cid] || 0) + 1;
    const token = replyTokens[cid];
    await Z.sleep(Z.rand(1.4, 2.6) * 1000);
    if (token !== replyTokens[cid]) return;
    m.meta.opened = true;
    Z.save();
    if (isChatVisible() && cid === CID()) renderMessages();
    await Z.sleep(600);
    if (token !== replyTokens[cid]) return;
    const contact = contactById(cid);
    const card = Z.pickCard('chat');
    addMessage({ from: 'char', type: 'text', text: Z.renderVars(card.text, { char: contact ? contact.name : S().profile.char }), charId: cid });
    Z.toast(S().profile.char + ' 领取了你的红包', 1800);
  }

  async function charRedPacket() {
    if (!requireContact()) return;
    if (blocked()) { Z.toast('先解除拉黑吧'); return; }
    const amount = Z.pick([5.2, 8.8, 13.14, 20, 52, 66.6]);
    const notes = ['请你自己买杯热的。', '收好，别省着。', '路上下雪了，打车回家。', '一点心意，不许拒绝。', '下次见面再给你。'];
    addMessage({
      from: 'char', type: 'redpacket',
      meta: { amount: String(amount), note: Z.pick(notes), opened: false }
    });
    Z.toast(S().profile.char + ' 发来一个红包');
  }

  function openReceivedPacket(id) {
    const m = S().messages.find(function (x) { return x.id === id; });
    if (!m) return;
    const meta = m.meta || {};
    if (m.from === 'me') {
      Z.openModal({
        title: '我的红包',
        body: '<div style="text-align:center;padding:10px 0 4px">' +
          '<div style="font-size:28px">🧧</div>' +
          '<div style="font-size:13px;color:#666;margin-top:6px">' + esc(meta.note || '') + '</div>' +
          '<div style="font-size:26px;font-weight:600;color:#e2793b;margin-top:10px">¥' + esc(meta.amount || '0') + '</div>' +
          '<div style="font-size:11px;color:#aaa;margin-top:8px">' + (meta.opened ? '已被领取' : '等待对方领取') + '</div></div>',
        actions: [{ label: '知道了', kind: 'ghost' }]
      });
      return;
    }
    if (meta.opened) {
      Z.openModal({
        title: '红包详情',
        body: '<div style="text-align:center;padding:10px 0 4px">' +
          '<div style="font-size:13px;color:#666">' + esc(meta.note || '') + '</div>' +
          '<div style="font-size:26px;font-weight:600;color:#e2793b;margin-top:10px">¥' + esc(meta.amount || '0') + '</div>' +
          '<div style="font-size:11px;color:#aaa;margin-top:8px">已收下 ' + esc(S().profile.char) + ' 的心意</div></div>',
        actions: [{ label: '好', kind: 'ghost' }]
      });
      return;
    }
    Z.openModal({
      title: '你有一个红包',
      body: '<div style="text-align:center;padding:12px 0 6px">' +
        '<div style="width:58px;height:58px;margin:0 auto;border-radius:50%;background:linear-gradient(145deg,#ffb057,#ef6b3b);display:grid;place-items:center;font-size:27px;box-shadow:0 8px 20px rgba(239,107,59,.3)">🧧</div>' +
        '<div style="font-size:12px;color:#888;margin-top:12px">' + esc(meta.note || '一点小心意') + '</div>' +
        '<div style="font-size:11px;color:#bbb;margin-top:4px">来自 ' + esc(S().profile.char) + '</div></div>',
      actions: [
        { label: '先不收', kind: 'ghost' },
        {
          label: '拆开', kind: 'primary',
          onClick: function () {
            meta.opened = true;
            Z.save();
            if (isChatVisible()) renderMessages();
            setTimeout(function () {
              Z.openModal({
                title: '红包已收下',
                body: '<div style="text-align:center;padding:10px 0 4px">' +
                  '<div style="font-size:12px;color:#888">' + esc(meta.note || '') + '</div>' +
                  '<div style="font-size:34px;font-weight:600;color:#e2793b;margin-top:8px;letter-spacing:-.5px">¥' + esc(meta.amount || '0') + '</div>' +
                  '<div style="font-size:11px;color:#aaa;margin-top:8px">' + esc(S().profile.char) + '：拿去买点喜欢的。</div></div>',
                actions: [{ label: '收好', kind: 'ghost' }]
              });
            }, 220);
          }
        }
      ]
    });
  }

  /* ---------------- 拉黑 / 清空 ---------------- */
  function toggleBlock() {
    const cid = CID();
    const c = contactById(cid);
    const name = (c && c.name) || S().profile.char;
    if (blocked(cid)) {
      Z.setBlocked(cid, false);
      updateHeader();
      renderChatList();
      addMessage({ from: 'system', type: 'system', text: '你已解除对 ' + name + ' 的拉黑' });
      Z.toast('已解除拉黑');
    } else {
      Z.confirm({
        title: '拉黑 ' + name + '？',
        text: '拉黑后 ' + name + ' 不会再回复你，其它梦角不受影响，聊天记录会保留。',
        yes: '拉黑',
        onYes: function () {
          showTyping(false);
          cancelReplies();
          Z.setBlocked(cid, true);
          updateHeader();
          renderChatList();
          addMessage({ from: 'system', type: 'system', text: '你已将 ' + name + ' 拉黑' });
          Z.toast('已拉黑 ' + name);
        }
      });
    }
  }

  function clearChat() {
    Z.confirm({
      title: '清空与 ' + S().profile.char + ' 的聊天',
      text: '这个联系人的所有消息会被删除，字卡和朋友圈不受影响。',
      yes: '清空',
      onYes: function () {
        const cid = CID();
        cancelReplies();
        S().messages = S().messages.filter(function (m) { return (m.charId || cid) !== cid; });
        S().messages.push({
          id: Z.uid('msg'), charId: cid, from: 'system', type: 'system',
          text: '聊天记录已清空。新的故事从这里开始。', ts: Date.now()
        });
        setUnread(cid, 0);
        Z.save();
        renderMessages();
        renderChatList();
      }
    });
  }

  function openChatMenu() {
    if (!hasContact()) {
      Z.sheet([
        { label: '添加梦角', sub: '先写一个只属于你的角色', onClick: function () { if (Z.contacts) Z.contacts.add(); } },
        { label: '编辑字卡库', sub: S().cards.length + ' 张', onClick: function () { Z.go('cards'); } }
      ]);
      return;
    }
    Z.sheet([
      { label: '拍一拍 ' + S().profile.char, sub: '轻轻碰一下 TA', onClick: function () { patFromMe(); } },
      { label: '让 TA 拍一拍我', sub: '抽一张拍一拍字卡', onClick: charPat },
      { label: '让 TA 主动找我', sub: '抽一张字卡', onClick: proactive },
      { label: '让 TA 查岗', sub: '拒绝 / 文字报备 / 拍照报备', onClick: startSpotCheck },
      { label: '发一张图片', sub: '从相册选择', onClick: chooseChatImage },
      { label: '让 TA 发个红包', onClick: charRedPacket },
      { label: '编辑字卡库', sub: S().cards.length + ' 张', onClick: function () { Z.go('cards'); } },
      { label: '新增梦角', sub: '再写一个角色', onClick: function () { if (Z.contacts) Z.contacts.add(); } },
      { label: '梦角管理', sub: '切换 / 新增 / 删除', onClick: function () { Z.go('settings'); setTimeout(function () { const el = $('#charManager'); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 320); } },
      { label: blocked() ? '解除拉黑' : '拉黑 TA', danger: !blocked(), onClick: toggleBlock },
      { label: '清空聊天记录', danger: true, onClick: clearChat }
    ]);
  }

  /* ---------------- 拍一拍 ---------------- */
  function patSystem(fromMe, suffix) {
    const contact = activeContact();
    const charName = contact ? contact.name : S().profile.char;
    const text = fromMe
      ? S().profile.user + ' 拍了拍 ' + charName + suffix
      : charName + ' 拍了拍 ' + S().profile.user + suffix;
    addMessage({ from: 'system', type: 'system', text: text });
    Z.toast(fromMe ? ('你拍了拍 ' + charName) : (charName + ' 拍了拍你'), 1400);
  }

  function patFromMe() {
    if (!requireContact()) return;
    if (blocked()) { Z.toast('先解除拉黑吧'); return; }
    const card = Z.pickCard('pat');
    const text = Z.renderVars(card.text, { char: S().profile.char });
    let suffix = text || '';
    if (suffix && suffix[0] !== '的' && suffix[0] !== '，' && suffix[0] !== ',') suffix = '，' + suffix;
    patSystem(true, suffix);
    // TA 有 3% 概率回拍
    if (Math.random() < 0.03) {
      const cid = CID();
      replyTokens[cid] = (replyTokens[cid] || 0) + 1;
      const token = replyTokens[cid];
      setTimeout(function () {
        if (token !== replyTokens[cid] || blocked(cid)) return;
        const c = Z.pickCard('pat');
        let s = Z.renderVars(c.text);
        if (s && s[0] !== '的' && s[0] !== '，' && s[0] !== ',') s = '，' + s;
        patSystem(false, s);
      }, Z.rand(1200, 2400));
    }
  }

  function charPat() {
    if (!requireContact()) return;
    if (blocked()) { Z.toast('先解除拉黑吧'); return; }
    const c = Z.pickCard('pat');
    let s = Z.renderVars(c.text);
    if (s && s[0] !== '的' && s[0] !== '，' && s[0] !== ',') s = '，' + s;
    patSystem(false, s);
  }

  /* ---------------- 发图片 / 查岗 ---------------- */
  function chooseChatImage() {
    if (!requireContact()) return;
    const input = $('#chatImageFile');
    if (!input) return;
    input.value = '';
    input.click();
  }

  function bindChatImageInput() {
    const input = $('#chatImageFile');
    if (!input) return;
    input.addEventListener('change', async function () {
      const files = Array.from(input.files || []);
      input.value = '';
      if (!files.length) return;
      if (blocked()) { Z.toast('先解除拉黑才能发送'); return; }
      const cid = CID();
      let sent = 0;
      for (let i = 0; i < files.length && i < 9; i++) {
        try {
          const data = await Z.compressImage(files[i], 1080, 0.78);
          addMessage({ from: 'me', type: 'image', images: [data], charId: cid });
          sent++;
        } catch (e) { /* skip */ }
      }
      if (!sent) { Z.toast('图片没能读取，换一张试试'); return; }
      hidePanels();
      triggerReply({ cid: cid, myText: '[图片]' });
    });
  }

  let lastSpotAt = 0;

  function charReplySoon(cid, delayMin, delayMax) {
    replyTokens[cid] = (replyTokens[cid] || 0) + 1;
    const token = replyTokens[cid];
    setTimeout(function () {
      if (token !== replyTokens[cid] || blocked(cid)) return;
      const contact = contactById(cid);
      const card = Z.pickCard('chat');
      addMessage({
        from: 'char', type: 'text', charId: cid,
        text: Z.renderVars(card.text, { char: contact ? contact.name : S().profile.char }),
        cardStatus: card.status || ''
      });
    }, Z.rand(delayMin || 1200, delayMax || 2800));
  }

  function startSpotCheck() {
    if (!requireContact()) return;
    if (blocked()) { Z.toast('先解除拉黑吧'); return; }
    if (Date.now() - lastSpotAt < 8000) { Z.toast('刚查过岗啦'); return; }
    lastSpotAt = Date.now();
    const cid = CID();
    const c = contactById(cid);
    const name = (c && c.name) || S().profile.char;
    addMessage({ from: 'system', type: 'system', text: name + ' 发起了查岗', charId: cid });
    const modal = Z.openModal({
      title: null,
      width: 340,
      body:
        '<div class="checkin-card">' +
        '<div class="checkin-avatar">' + contactAvatar(c, 'avatar-lg') + '<span class="checkin-ping">!</span></div>' +
        '<b class="checkin-title">' + esc(name) + ' 在查岗</b>' +
        '<p class="checkin-text">' + esc(Z.pick([
          '现在在哪？和谁在一起？拍张照给我看看。',
          '突然想确认一下你在做什么。别嫌我烦。',
          '这么久没回我，是不是在忙？报备一下。',
          '今天有没有好好吃饭？拍给我看。'
        ])) + '</p>' +
        '<div class="checkin-actions">' +
        '<button class="ghost-btn" type="button" data-check="refuse">拒绝</button>' +
        '<button class="ghost-btn" type="button" data-check="text">文字报备</button>' +
        '<button class="primary-btn" type="button" data-check="photo">拍照报备</button>' +
        '</div>' +
        '<p class="checkin-tip">报备内容会出现在聊天记录里。</p>' +
        '</div>',
      onOpen: function (card, close) {
        const acts = $$('[data-check]', card);
        acts.forEach(function (btn) {
          btn.addEventListener('click', function () {
            const kind = btn.dataset.check;
            close();
            if (kind === 'refuse') {
              addMessage({ from: 'me', type: 'text', text: '不想报备。', charId: cid, meta: { checkin: 'refuse' } });
              addMessage({ from: 'system', type: 'system', text: '你拒绝了 ' + name + ' 的查岗', charId: cid });
              charReplySoon(cid, 1500, 3000);
              Z.toast('你拒绝了这次查岗');
            } else if (kind === 'text') {
              textReport(cid, name);
            } else if (kind === 'photo') {
              photoReport(cid, name);
            }
          });
        });
      }
    });
    return modal;
  }

  function textReport(cid, name) {
    Z.openModal({
      title: '文字报备',
      body:
        '<div class="field"><label>告诉 ' + esc(name) + ' 你在哪、在做什么</label>' +
        '<textarea id="checkText" maxlength="200" placeholder="在图书馆，刚写完作业。一个人。" data-autofocus></textarea></div>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '发送报备', kind: 'primary',
          onClick: function (card) {
            const text = ($('#checkText', card).value || '').trim();
            if (!text) { Z.toast('写一句再发吧'); return false; }
            addMessage({ from: 'me', type: 'text', text: text, charId: cid, meta: { checkin: 'text' } });
            addMessage({ from: 'system', type: 'system', text: '文字报备 · 已发送', charId: cid });
            charReplySoon(cid, 1500, 3200);
          }
        }
      ]
    });
  }

  function photoReport(cid, name) {
    const input = $('#checkPhotoFile');
    if (!input) { Z.toast('这个设备不支持拍照'); return; }
    input.value = '';
    input.dataset.cid = cid;
    input.dataset.name = name || '';
    input.click();
  }

  function bindCheckPhoto() {
    const input = $('#checkPhotoFile');
    if (!input) return;
    input.addEventListener('change', async function () {
      const file = input.files && input.files[0];
      input.value = '';
      if (!file) return;
      const cid = input.dataset.cid || CID();
      try {
        const data = await Z.compressImage(file, 1080, 0.78);
        addMessage({ from: 'me', type: 'image', images: [data], text: '查岗报备 · 照片', charId: cid, meta: { checkin: 'photo' } });
        addMessage({ from: 'system', type: 'system', text: '拍照报备 · 已发送', charId: cid });
        charReplySoon(cid, 1600, 3400);
        Z.toast('照片已发过去');
      } catch (e) {
        Z.toast('照片读取失败，换一张试试');
      }
    });
  }


  /* ---------------- 引用 / 撤回 / 收藏 ---------------- */
  function findMessage(id) {
    return S().messages.find(function (m) { return m.id === id; }) || null;
  }

  function openMessageMenu(id) {
    const m = findMessage(id);
    if (!m || m.type === 'system' || m.recalled) return;
    const items = [];
    if (m.type !== 'redpacket' && m.type !== 'call') {
      items.push({ label: '引用', sub: '把这句话带进下一条消息', onClick: function () { startQuote(m); } });
    }
    if (m.from === 'me' && (Date.now() - (m.ts || 0) < 2 * 60 * 1000)) {
      items.push({ label: '撤回', sub: '2 分钟内可以撤回', onClick: function () { recallMessage(m); } });
    }
    if (m.type === 'sticker' && m.sticker && m.sticker.type === 'image') {
      items.push({ label: '收藏这个表情包', onClick: function () { favoriteSticker(m.sticker); } });
    }
    if (m.type === 'image' && m.images && m.images.length) {
      items.push({ label: '查看大图', onClick: function () { Z.lightbox(m.images[0]); } });
      items.push({ label: '收藏为表情包', onClick: function () { favoriteSticker({ type: 'image', data: m.images[0] }); } });
    }
    if (m.type === 'sign' && m.signImg) {
      items.push({ label: '查看签名大图', onClick: function () { Z.lightbox(m.signImg); } });
    }
    if (m.type === 'text' && m.text) {
      items.push({
        label: '收进字卡库', sub: '把这句话变成 TA 的台词',
        onClick: function () { stealToCards(m.text); }
      });
      items.push({
        label: '复制文字',
        onClick: function () {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(m.text).then(function () { Z.toast('已复制'); }).catch(function () { Z.toast('复制失败'); });
          } else {
            Z.toast('这个浏览器不支持复制');
          }
        }
      });
    }
    if (m.type === 'sticker' && m.sticker) {
      items.push({
        label: '把它变成字卡', sub: '抽成一句可发送的文字',
        onClick: function () { stealToCards('[表情包]'); }
      });
    }
    items.push({
      label: '删除这条消息', danger: true,
      onClick: function () {
        S().messages = S().messages.filter(function (x) { return x.id !== id; });
        Z.save();
        renderMessages();
        renderChatList();
      }
    });
    Z.sheet(items);
  }

  function recallMessage(m) {
    m.recalled = true;
    m.text = '';
    m.quote = null;
    m.sticker = null;
    m.images = null;
    m.signImg = null;
    Z.save();
    renderMessages();
    renderChatList();
    Z.toast('已撤回');
  }

  function stealToCards(text) {
    const clean = String(text || '').trim();
    if (!clean) return;
    const dup = S().cards.some(function (c) { return c.scene === 'chat' && c.text.trim() === clean; });
    if (dup) { Z.toast('字卡库里已经有这句话了'); return; }
    S().cards.push({ id: Z.uid('card'), scene: 'chat', text: clean, used: 0, createdAt: Date.now() });
    Z.save();
    Z.toast('已收进「聊天」字卡库');
    if (Z.refreshCardBadges) Z.refreshCardBadges();
  }

  /* ---------------- 表情包 ---------------- */
  function favoriteSticker(st) {
    if (!st || !st.data) return;
    const dup = S().stickers.some(function (x) { return x.type === st.type && x.data === st.data; });
    if (dup) { Z.toast('已经收藏过了'); return; }
    S().stickers.push({ id: Z.uid('st'), type: st.type || 'image', data: st.data, name: st.name || '' });
    Z.save();
    Z.toast('已收藏表情包');
    paintEmojiPanel();
  }

  function sendSticker(st) {
    if (!st) return;
    if (!requireContact()) return;
    if (blocked()) { Z.toast('先解除拉黑才能发送'); return; }
    hidePanels();
    addMessage({ from: 'me', type: 'sticker', sticker: { type: st.type || 'image', data: st.data, name: st.name || '' } });
    // 六成概率回一句
    if (Math.random() < 0.6) {
      const cid = CID();
      replyTokens[cid] = (replyTokens[cid] || 0) + 1;
      const token = replyTokens[cid];
      setTimeout(function () {
        if (token !== replyTokens[cid] || blocked(cid)) return;
        const contact = contactById(cid);
        const card = Z.pickCard('chat');
        addMessage({ from: 'char', type: 'text', text: Z.renderVars(card.text, { char: contact ? contact.name : S().profile.char }), charId: cid });
      }, Z.rand(1200, 2600));
    }
  }

  function paintEmojiPanel() {
    const panel = $('#emojiPanel');
    if (!panel) return;
    const favorites = S().stickers || [];
    const emojiGrid = emojiLibrary().map(function (e) {
      return '<button type="button" data-emoji="' + e + '">' + e + '</button>';
    }).join('');
    const stickerGrid = favorites.length
      ? favorites.map(function (st) {
        return '<button class="sticker-cell" type="button" data-sticker="' + esc(st.id) + '" title="发送">' +
          (st.type === 'image' && st.data
            ? '<img src="' + esc(st.data) + '" alt="">'
            : '<span>' + esc(st.data) + '</span>') + '</button>';
      }).join('')
      : '<div class="sticker-empty">还没有收藏的表情包。<br>点下面的加号上传图片，或长按收到的表情包收藏。</div>';

    panel.innerHTML =
      '<div class="emoji-tabs">' +
      '<button type="button" data-etab="emoji" class="' + (emojiTab === 'emoji' ? 'active' : '') + '">表情</button>' +
      '<button type="button" data-etab="sticker" class="' + (emojiTab === 'sticker' ? 'active' : '') + '">表情包</button>' +
      '<button type="button" data-sticker-add class="emoji-add">＋ 添加</button>' +
      '</div>' +
      '<div class="emoji-pane"' + (emojiTab === 'emoji' ? '' : ' hidden') + '>' +
      '<div class="emoji-grid">' + emojiGrid + '</div></div>' +
      '<div class="emoji-pane"' + (emojiTab === 'sticker' ? '' : ' hidden') + '>' +
      '<div class="sticker-grid">' + stickerGrid + '</div></div>';
  }

  function toggleEmoji() {
    const panel = $('#emojiPanel');
    if (!panel) return;
    const willShow = panel.hidden;
    hidePanels();
    if (willShow) {
      paintEmojiPanel();
      panel.hidden = false;
      setTimeout(function () { Z.scrollToBottom($('#chatScroll')); }, 30);
    }
  }

  function bindStickerInput() {
    if (stickerInputBound) return;
    stickerInputBound = true;
    const input = $('#stickerFile');
    if (!input) return;
    input.addEventListener('change', async function () {
      const files = Array.from(input.files || []);
      input.value = '';
      if (!files.length) return;
      const room = Math.max(0, 30 - (S().stickers || []).length);
      if (!room) { Z.toast('表情包最多收藏 30 个，先删掉一些吧'); return; }
      let added = 0;
      for (let i = 0; i < files.length && added < room; i++) {
        try {
          const data = await Z.compressImage(files[i], 360, 0.9);
          S().stickers.push({ id: Z.uid('st'), type: 'image', data: data, name: files[i].name || '' });
          added++;
        } catch (e) { /* skip */ }
      }
      Z.save();
      emojiTab = 'sticker';
      paintEmojiPanel();
      if (added) Z.toast('已添加 ' + added + ' 个表情包' + (files.length > added ? '（最多 30 个）' : ''));
      else Z.toast('这些图片没能读取');
    });
  }

  function addStickerFile() {
    bindStickerInput();
    const input = $('#stickerFile');
    if (input) {
      input.value = '';
      input.click();
    }
  }

  /* ---------------- 资料卡 ---------------- */
  function openProfile() {
    const p = S().profile;
    const cid = CID();
    const total = msgsOf(cid).filter(function (m) { return m.from === 'char'; }).length;
    const cards = S().cards.filter(function (c) { return c.scene === 'chat'; }).length;
    Z.openModal({
      title: null,
      width: 320,
      body:
        '<div style="text-align:center;padding:16px 0 6px">' +
        '<div style="display:flex;justify-content:center;margin-bottom:12px">' + Z.avatar('char', 'avatar-xl') + '</div>' +
        '<div style="font-size:19px;font-weight:600">' + esc(p.char) + '</div>' +
        '<div style="font-size:11.5px;color:#999;margin-top:6px;line-height:1.6">' + esc(p.charSign || '只对你偏心。') + '</div>' +
        '<div style="display:flex;justify-content:center;gap:26px;margin-top:18px;padding-top:14px;border-top:.5px solid #f0f0f0">' +
        '<div><div style="font-size:16px;font-weight:500">' + cards + '</div><div style="font-size:9.5px;color:#aaa;margin-top:2px">聊天字卡</div></div>' +
        '<div><div style="font-size:16px;font-weight:500">' + total + '</div><div style="font-size:9.5px;color:#aaa;margin-top:2px">说过的话</div></div>' +
        '<div><div style="font-size:16px;font-weight:500">' + (blocked() ? '拉黑' : '在线') + '</div><div style="font-size:9.5px;color:#aaa;margin-top:2px">状态</div></div>' +
        '</div></div>',
      actions: [
        { label: '编辑联系人', kind: 'ghost', onClick: function () { if (Z.contacts) Z.contacts.edit(cid); } },
        { label: '发消息', kind: 'primary', onClick: function () { if (!isChatVisible()) Z.go('chat'); } }
      ]
    });
  }

  /* ---------------- 面板 ---------------- */
  function hidePanels() {
    const plus = $('#plusPanel');
    const emoji = $('#emojiPanel');
    if (plus) plus.hidden = true;
    if (emoji) emoji.hidden = true;
  }

  function togglePlus() {
    const plus = $('#plusPanel');
    if (!plus) return;
    const willShow = plus.hidden;
    hidePanels();
    if (willShow) {
      plus.hidden = false;
      setTimeout(function () { Z.scrollToBottom($('#chatScroll')); }, 30);
    }
  }

  /* ---------------- 绑定 ---------------- */
  function bind() {
    const sendBtn = $('#sendBtn');
    if (sendBtn) sendBtn.addEventListener('click', sendFromInput);

    const input = $('#chatInput');
    if (input) {
      input.addEventListener('input', function () { autoGrow(input); });
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
          e.preventDefault();
          sendFromInput();
        }
      });
      input.addEventListener('focus', hidePanels);
    }

    const plusBtn = $('#plusBtn');
    if (plusBtn) plusBtn.addEventListener('click', togglePlus);
    const emojiBtn = $('#emojiBtn');
    if (emojiBtn) emojiBtn.addEventListener('click', toggleEmoji);

    const quoteBar = $('#quoteBar');
    if (quoteBar) {
      quoteBar.addEventListener('click', function (e) {
        if (e.target.closest('[data-quote-cancel]')) cancelQuote();
      });
    }

    const talkBtn = $('#talkBtn');
    if (talkBtn) talkBtn.addEventListener('click', function () {
      hidePanels();
      talkToChar();
    });

    const chatList = $('#chatList');
    if (chatList) {
      chatList.addEventListener('click', function (e) {
        const row = e.target.closest('[data-open-chat]');
        if (!row) return;
        const id = row.dataset.openChat;
        if (id) Z.setActiveContact(id);
        if (Z.go) Z.go('chat');
      });
      // 长按联系人：编辑 / 删除
      let rowTimer = null;
      chatList.addEventListener('pointerdown', function (e) {
        const row = e.target.closest('[data-open-chat]');
        if (!row) return;
        rowTimer = setTimeout(function () {
          rowTimer = null;
          if (Z.contacts) Z.contacts.menu(row.dataset.openChat);
        }, 560);
      });
      ['pointerup', 'pointerleave', 'pointercancel', 'scroll'].forEach(function (evt) {
        chatList.addEventListener(evt, function () { clearTimeout(rowTimer); });
      });
    }

    const messageList = $('#messageList');
    if (messageList) {
      messageList.addEventListener('click', function (e) {
        const img = e.target.closest('[data-img]');
        if (img) { Z.lightbox(img.dataset.img); return; }
        const av = e.target.closest('.msg .avatar');
        if (av) {
          const msg = av.closest('.msg');
          const mid = msg && msg.dataset.mid;
          if (!mid) return;
          const now = Date.now();
          if (lastAvatarTap.key === mid && now - lastAvatarTap.t < 420) {
            lastAvatarTap = { key: '', t: 0 };
            if (msg.dataset.from === 'me') patFromMe();
            else charPat();
            return;
          }
          lastAvatarTap = { key: mid, t: now };
        }
        const rp = e.target.closest('[data-rp]');
        if (rp) { openReceivedPacket(rp.dataset.rp); return; }
      });

      messageList.addEventListener('contextmenu', function (e) {
        const msg = e.target.closest('.msg');
        if (!msg) return;
        e.preventDefault();
        openMessageMenu(msg.dataset.mid);
      });

      messageList.addEventListener('pointerdown', function (e) {
        if (e.target.closest('[data-rp]')) return;
        const msg = e.target.closest('.msg');
        if (!msg) return;
        pressStart = { x: e.clientX, y: e.clientY };
        clearTimeout(pressTimer);
        pressTimer = setTimeout(function () {
          pressTimer = null;
          openMessageMenu(msg.dataset.mid);
        }, 560);
      });
      messageList.addEventListener('pointermove', function (e) {
        if (!pressStart) return;
        if (Math.abs(e.clientX - pressStart.x) > 9 || Math.abs(e.clientY - pressStart.y) > 9) {
          clearTimeout(pressTimer);
          pressTimer = null;
        }
      });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (evt) {
        messageList.addEventListener(evt, function () {
          clearTimeout(pressTimer);
          pressTimer = null;
          pressStart = null;
        });
      });
    }

    const emojiPanel = $('#emojiPanel');
    if (emojiPanel) {
      emojiPanel.addEventListener('click', function (e) {
        const tab = e.target.closest('[data-etab]');
        if (tab) {
          emojiTab = tab.dataset.etab;
          paintEmojiPanel();
          return;
        }
        if (e.target.closest('[data-sticker-add]')) {
          addStickerFile();
          return;
        }
        const stBtn = e.target.closest('[data-sticker]');
        if (stBtn) {
          const st = S().stickers.find(function (x) { return x.id === stBtn.dataset.sticker; });
          if (st) sendSticker(st);
          return;
        }
        const em = e.target.closest('[data-emoji]');
        if (!em) return;
        const input = $('#chatInput');
        if (!input) return;
        const start = input.selectionStart || input.value.length;
        const end = input.selectionEnd || input.value.length;
        input.value = input.value.slice(0, start) + em.dataset.emoji + input.value.slice(end);
        input.selectionStart = input.selectionEnd = start + em.dataset.emoji.length;
        input.focus();
        autoGrow(input);
      });
    }

    $('#viewport').addEventListener('click', function (e) {
      const plus = e.target.closest('[data-plus]');
      if (plus) {
        const kind = plus.dataset.plus;
        hidePanels();
        if (kind === 'redpacket') openRedPacketModal();
        else if (kind === 'call' && window.ZMK.call) callChar();
        else if (kind === 'moments') Z.go('moments');
        else if (kind === 'watch') Z.go('watch');
        else if (kind === 'music') Z.go('music');
        else if (kind === 'novel') Z.go('novel');
        else if (kind === 'reading') Z.go('reading');
        else if (kind === 'divination') Z.go('divination');
        else if (kind === 'letters') Z.go('letters');
        else if (kind === 'game') Z.go('game');
        else if (kind === 'sticker') { emojiTab = 'sticker'; toggleEmoji(); }
        else if (kind === 'image') chooseChatImage();
        else if (kind === 'checkin') startSpotCheck();
        else if (kind === 'pat') patFromMe();
        else if (kind === 'cards') Z.go('cards');
        return;
      }
      const action = e.target.closest('[data-action]');
      if (action) {
        const a = action.dataset.action;
        if (a === 'chat-menu') openChatMenu();
        else if (a === 'char-profile') openProfile();
        return;
      }
      const rp = e.target.closest('[data-rp]');
      if (rp) { openReceivedPacket(rp.dataset.rp); return; }
    });

    Z.on('reset', function () {
      cancelReplies();
      updateHeader();
      renderChatList();
      renderMessages();
      hidePanels();
      cancelQuote();
    });

    Z.on('contact', function () {
      cancelReplies();
      updateHeader();
      renderMessages();
      renderChatList();
      renderQuoteBar();
    });
  }

  window.ZMK.chat = {
    render: renderMessages,
    renderList: renderChatList,
    add: addMessage,
    open: openChat,
    hidePanels: hidePanels,
    toggleBlock: toggleBlock,
    reply: triggerReply,
    pat: patFromMe,
    steal: stealToCards,
    spotCheck: startSpotCheck,
    sendImage: chooseChatImage,
    proactive: proactive,
    talk: talkToChar,
    addStickerFile: addStickerFile,
    paintEmojiPanel: paintEmojiPanel,
    rescheduleAutoCall: scheduleAutoCall,
    rescheduleProactive: scheduleProactive,
    markRead: function () { setUnread(CID(), 0); renderChatList(); }
  };

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') {
      offlineCatchUp();
      scheduleProactive();
    }
  });

  bind();
  bindChatImageInput();
  bindCheckPhoto();
  updateHeader();
  renderChatList();
  renderMessages();
  offlineCatchUp();
  scheduleProactive();
  scheduleAutoCall();
  scheduleStatusUpdate();
})();
