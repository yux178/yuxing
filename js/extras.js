/* =========================================================
   字卡传讯 · 联系人 / 塔罗·雷诺曼 / 信箱 / 五子棋
   ========================================================= */
(function () {
  'use strict';

  const Z = window.ZMK;
  const $ = Z.$, $$ = Z.$$, esc = Z.esc;
  const S = function () { return Z.state; };

  function isVisible(name) {
    const el = $('[data-screen="' + name + '"]');
    return !!(el && el.classList.contains('active'));
  }

  /* =====================================================
     联系人
     ===================================================== */
  const contactState = { editingId: null, avatar: '' };

  function contacts() {
    return S().contacts || (S().contacts = []);
  }

  function findContact(id) {
    return contacts().find(function (c) { return c.id === id; }) || null;
  }

  function openContactEditor(id) {
    const c = id ? findContact(id) : null;
    const isEdit = !!c;
    contactState.editingId = id || null;
    contactState.avatar = c ? (c.avatar || '') : '';
    const emojis = ['🌙', '🌊', '🔥', '🌧️', '🌸', '🦋', '🐺', '🕊️', '🍷', '⚔️', '🎐', '🪐'];
    Z.openModal({
      title: isEdit ? '编辑联系人' : '添加联系人',
      body:
        '<div class="contact-preview"><span class="avatar avatar-lg char" id="ctPreview">' +
        (contactState.avatar ? '<img src="' + esc(contactState.avatar) + '" alt="">' : esc(c ? (c.emoji || '🌙') : '🌙')) +
        '</span><button class="mini-btn ghost" type="button" id="ctAvatarBtn">上传头像</button>' +
        '<input type="file" id="ctAvatarFile" accept="image/*" hidden /></div>' +
        '<div class="field"><label>名字</label><input type="text" id="ctName" maxlength="16" value="' + esc(c ? c.name : '') + '" placeholder="TA 的名字" data-autofocus /></div>' +
        '<div class="field"><label>签名 / 一句话</label><input type="text" id="ctSign" maxlength="40" value="' + esc(c ? c.sign || '' : '') + '" placeholder="只对你偏心。" /></div>' +
        '<div class="field"><label>头像表情</label><div class="emoji-choice" id="ctEmojiChoice">' +
        emojis.map(function (e) {
          const sel = c ? (c.emoji === e) : e === '🌙';
          return '<button type="button" class="' + (sel ? 'active' : '') + '" data-ct-emoji="' + e + '">' + e + '</button>';
        }).join('') +
        '</div><p class="field-hint">也可以上传图片作为头像；两种方式二选一。</p></div>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: isEdit ? '保存' : '添加并进入聊天', kind: 'primary',
          onClick: function (card, close) {
            const name = ($('#ctName', card).value || '').trim();
            const sign = ($('#ctSign', card).value || '').trim();
            if (!name) { Z.toast('先给 TA 起个名字'); return false; }
            const activeEmoji = $('#ctEmojiChoice .active', card);
            const emoji = activeEmoji ? activeEmoji.dataset.ctEmoji : '🌙';
            if (isEdit) {
              const target = findContact(id);
              if (!target) return false;
              target.name = name;
              target.sign = sign;
              target.emoji = emoji;
              if (contactState.avatar !== undefined) target.avatar = contactState.avatar;
              Z.save();
              if (S().activeContact === target.id) {
                Z.syncProfileFromContact(S());
                if (Z.refreshProfile) Z.refreshProfile();
              }
              if (Z.chat) { Z.chat.renderList(); Z.chat.render(); }
              Z.toast('已保存联系人');
              Z.emit('contact', target.id);
            } else {
              const ct = {
                id: Z.uid('ct'), name: name, sign: sign,
                emoji: emoji, avatar: contactState.avatar || ''
              };
              contacts().push(ct);
              Z.save();
              Z.setActiveContact(ct.id);
              if (Z.refreshProfile) Z.refreshProfile();
              if (Z.chat) { Z.chat.renderList(); Z.chat.render(); }
              Z.toast('已添加 ' + name);
              Z.emit('contact', ct.id);
              Z.go('chat');
            }
          }
        }
      ],
      onOpen: function (card) {
        const btn = $('#ctAvatarBtn', card);
        const file = $('#ctAvatarFile', card);
        if (btn && file) {
          btn.addEventListener('click', function () { file.click(); });
          file.addEventListener('change', function () {
            const f = file.files && file.files[0];
            file.value = '';
            if (!f) return;
            Z.compressImage(f, 360, 0.86).then(function (data) {
              contactState.avatar = data;
              const prev = $('#ctPreview', card);
              if (prev) prev.innerHTML = '<img src="' + esc(data) + '" alt="">';
            }).catch(function () { Z.toast('图片读取失败'); });
          });
        }
        const choice = $('#ctEmojiChoice', card);
        if (choice) {
          choice.addEventListener('click', function (e) {
            const b = e.target.closest('[data-ct-emoji]');
            if (!b) return;
            $$('.active', choice).forEach(function (x) { x.classList.remove('active'); });
            b.classList.add('active');
            if (!contactState.avatar) {
              const prev = $('#ctPreview', card);
              if (prev) prev.textContent = b.dataset.ctEmoji;
            }
          });
        }
      }
    });
  }

  function contactMenu(id) {
    const c = findContact(id);
    if (!c) return;
    Z.sheet([
      {
        label: '打开聊天', sub: c.name,
        onClick: function () { Z.setActiveContact(id); Z.go('chat'); }
      },
      {
        label: '编辑资料',
        onClick: function () { openContactEditor(id); }
      },
      {
        label: '设为当前梦角', sub: S().activeContact === id ? '当前' : '切换后聊天、通话都会用 TA',
        onClick: function () {
          Z.setActiveContact(id);
          if (Z.refreshProfile) Z.refreshProfile();
          if (Z.chat) { Z.chat.renderList(); Z.chat.render(); }
          Z.toast('已切换到 ' + c.name);
        }
      },
      {
        label: '删除联系人', danger: true,
        onClick: function () { removeContact(id); }
      }
    ]);
  }

  function removeContact(id) {
    const c = findContact(id);
    if (!c) return;
    if (contacts().length <= 1) {
      Z.toast('至少要留一个联系人');
      return;
    }
    Z.confirm({
      title: '删除 ' + c.name + '？',
      text: 'TA 的聊天记录也会一起删除。字卡库和朋友圈不受影响。',
      yes: '删除',
      onYes: function () {
        S().contacts = contacts().filter(function (x) { return x.id !== id; });
        S().messages = S().messages.filter(function (m) { return (m.charId || id) !== id; });
        if (S().unreadChats) delete S().unreadChats[id];
        if (S().activeContact === id) {
          S().activeContact = S().contacts[0].id;
          Z.syncProfileFromContact(S());
        }
        Z.save();
        if (Z.refreshProfile) Z.refreshProfile();
        if (Z.chat) { Z.chat.renderList(); Z.chat.render(); }
        Z.emit('contact', S().activeContact);
        Z.toast('已删除');
      }
    });
  }

  /* =====================================================
     塔罗 / 雷诺曼
     ===================================================== */
  const TAROT = [
    { n: '愚者', e: 'The Fool', u: '新的开始、自由、跟着心走', r: '鲁莽、逃避、还没准备好' },
    { n: '魔术师', e: 'The Magician', u: '行动力、创造力、你已经有答案', r: '犹豫、浪费天赋、言不由衷' },
    { n: '女祭司', e: 'The High Priestess', u: '直觉、秘密、安静地观察', r: '压抑直觉、忽视内心、信息不明' },
    { n: '皇后', e: 'The Empress', u: '温柔、丰盛、被好好爱着', r: '过度付出、依赖、忽略自己' },
    { n: '皇帝', e: 'The Emperor', u: '稳定、掌控、可靠的承诺', r: '固执、控制欲、缺少温度' },
    { n: '教皇', e: 'The Hierophant', u: '传统、指引、被认可的关系', r: '束缚、教条、想打破规则' },
    { n: '恋人', e: 'The Lovers', u: '选择、吸引、心与心靠近', r: '摇摆、误解、价值观不同' },
    { n: '战车', e: 'The Chariot', u: '前进、胜利、带着决心出发', r: '失控、方向不明、急于求成' },
    { n: '力量', e: 'Strength', u: '温柔的坚定、耐心、驯服情绪', r: '自我怀疑、逞强、耗尽力气' },
    { n: '隐士', e: 'The Hermit', u: '独处、思考、寻找内在的光', r: '孤独、封闭、拒绝帮助' },
    { n: '命运之轮', e: 'Wheel of Fortune', u: '转机、缘分、事情开始转动', r: '停滞、错过时机、重复旧模式' },
    { n: '正义', e: 'Justice', u: '公平、真相、做出清醒的判断', r: '偏心、逃避责任、失衡' },
    { n: '倒吊人', e: 'The Hanged Man', u: '换一个角度、等待、暂时的停顿', r: '无谓牺牲、拖延、困在原地' },
    { n: '死神', e: 'Death', u: '结束与重生、放下旧的东西', r: '抗拒改变、拖着不结束' },
    { n: '节制', e: 'Temperance', u: '平衡、疗愈、慢慢来刚刚好', r: '失衡、急躁、过度消耗' },
    { n: '恶魔', e: 'The Devil', u: '强烈的吸引、执念、难以抽身', r: '看清束缚、开始挣脱' },
    { n: '塔', e: 'The Tower', u: '突然的真相、打破旧结构', r: '延迟的崩塌、害怕改变' },
    { n: '星星', e: 'The Star', u: '希望、疗愈、愿望被听见', r: '失望、信心不足、暂时看不见光' },
    { n: '月亮', e: 'The Moon', u: '梦境、暧昧、潜意识里的答案', r: '迷雾散开、误会解除' },
    { n: '太阳', e: 'The Sun', u: '明朗、快乐、被看见的爱', r: '短暂的阴影、过度乐观' },
    { n: '审判', e: 'Judgement', u: '觉醒、召唤、旧事有了结论', r: '自我怀疑、错过信号' },
    { n: '世界', e: 'The World', u: '圆满、完成、走到新的阶段', r: '差最后一步、尚未收尾' }
  ];

  const LENORMAND = [
    { n: '骑士', m: '消息、来访、事情正在赶来' },
    { n: '四叶草', m: '小小的好运、短暂的惊喜' },
    { n: '船', m: '远行、距离、等待抵达' },
    { n: '房子', m: '家、安全感、稳定的关系' },
    { n: '树', m: '慢慢生长、健康、长久的牵连' },
    { n: '云', m: '不确定、情绪的低气压' },
    { n: '蛇', m: '绕路、隐藏的麻烦、复杂的心思' },
    { n: '棺材', m: '结束、停顿、该翻篇了' },
    { n: '花束', m: '礼物、赞美、被温柔对待' },
    { n: '镰刀', m: '果断切断、突然的转折' },
    { n: '鞭子', m: '争执、反复、消耗人的拉扯' },
    { n: '鸟', m: '聊天、消息、两个人的声音' },
    { n: '孩子', m: '新的开始、单纯、需要被照顾' },
    { n: '狐狸', m: '谨慎、试探、别太快交底' },
    { n: '熊', m: '保护、力量、也有点占有欲' },
    { n: '星星', m: '愿望、方向、夜里的一点光' },
    { n: '鹳', m: '变化、迁移、往更好的地方去' },
    { n: '狗', m: '忠诚、陪伴、值得信任的人' },
    { n: '塔', m: '距离、边界、一个人待一会儿' },
    { n: '花园', m: '公开、聚会、被大家看见' },
    { n: '山', m: '阻碍、延迟、需要绕过去' },
    { n: '十字路口', m: '选择、分岔、要做决定' },
    { n: '老鼠', m: '消耗、焦虑、一点点被磨损' },
    { n: '心', m: '爱、心动、真心的靠近' },
    { n: '戒指', m: '承诺、约定、关系的闭环' },
    { n: '书', m: '秘密、尚未揭晓、需要读下去' },
    { n: '信', m: '书面消息、等待回音' },
    { n: '男人', m: '一个重要的男性、或主动的一方' },
    { n: '女人', m: '一个重要的女性、或接受的一方' },
    { n: '百合', m: '平静、成熟、时间给出的答案' },
    { n: '太阳', m: '成功、温暖、事情被照亮' },
    { n: '月亮', m: '情绪、浪漫、也有一点不安' },
    { n: '钥匙', m: '答案、机会、门要开了' },
    { n: '鱼', m: '流动、丰盛、现实层面的收获' },
    { n: '锚', m: '稳定、停留、把心放下来' },
    { n: '十字架', m: '考验、重量、必须面对的课题' }
  ];

  const divState = { deck: 'tarot', drawing: false };

  const TAROT_SYMBOLS = ['🃏', '✨', '🌙', '🌿', '👑', '📜', '💞', '🐎', '🦁', '🕯️', '🎡', '⚖️', '🙃', '🦋', '🏺', '⛓️', '🗼', '⭐', '🌕', '☀️', '📯', '🌍'];
  const LENORMAND_SYMBOLS = {
    '骑士': '🐎', '四叶草': '🍀', '船': '⛵', '房子': '🏠', '树': '🌳', '云': '☁️',
    '蛇': '🐍', '棺材': '⚰️', '花束': '💐', '镰刀': '🌾', '鞭子': '🪢', '鸟': '🐦',
    '孩子': '🧒', '狐狸': '🦊', '熊': '🐻', '星星': '⭐', '鹳': '🕊️', '狗': '🐕',
    '塔': '🗼', '花园': '🌸', '山': '⛰️', '十字路口': '🛤️', '老鼠': '🐭', '心': '❤️',
    '戒指': '💍', '书': '📖', '信': '✉️', '男人': '👨', '女人': '👩', '百合': '🌷',
    '太阳': '☀️', '月亮': '🌕', '钥匙': '🔑', '鱼': '🐟', '锚': '⚓', '十字架': '✝️'
  };

  function cardSymbol(deck, card) {
    if (deck === 'tarot') {
      const idx = TAROT.findIndex(function (x) { return x.n === card.n; });
      return TAROT_SYMBOLS[idx] || '🃏';
    }
    return LENORMAND_SYMBOLS[card.n] || '🕯️';
  }

  function currentDeck() {
    return divState.deck === 'lenormand' ? LENORMAND : TAROT;
  }

  function renderDivination() {
    const sub = $('#divSub');
    if (sub) sub.textContent = divState.deck === 'tarot' ? '塔罗 · 22 张大牌' : '雷诺曼 · 36 张牌';
    const intro = $('#divIntro');
    if (intro) {
      intro.textContent = divState.deck === 'tarot'
        ? '安静下来，在心里想一个问题。抽一张牌，或者抽三张看过去、现在、未来。'
        : '雷诺曼更像在讲一个具体的小故事。抽一张，或者抽三张看情况、建议、结果。';
    }
    $$('.div-tabs button').forEach(function (b) {
      b.classList.toggle('active', b.dataset.divTab === divState.deck);
    });
    const stage = $('#divStage');
    if (stage && !divState.drawing) {
      stage.innerHTML = '<div class="div-placeholder"><span>' + (divState.deck === 'tarot' ? '🃏' : '🕯️') + '</span><p>牌背朝上，等你来翻。</p></div>';
    }
  }

  function drawDivination(count) {
    if (divState.drawing) return;
    divState.drawing = true;
    const qEl = $('#divQuestion');
    const question = qEl ? qEl.value.trim() : '';
    const echo = $('#divQuestionEcho');
    if (echo) {
      echo.hidden = !question;
      echo.innerHTML = question ? '<span>你的提问</span><b>“' + esc(question) + '”</b>' : '';
    }
    const deck = currentDeck();
    const picked = Z.shuffle(deck).slice(0, count).map(function (card, i) {
      const reversed = divState.deck === 'tarot' ? Math.random() < 0.32 : false;
      return { card: card, reversed: reversed, pos: i };
    });
    const stage = $('#divStage');
    const result = $('#divResult');
    const comment = $('#divComment');
    if (comment) { comment.hidden = true; comment.textContent = ''; }
    if (result) result.innerHTML = '';
    if (stage) {
      stage.innerHTML = picked.map(function (p, i) {
        return '<div class="div-card-wrap" style="animation-delay:' + (i * 90) + 'ms">' +
          '<div class="div-card back"><span>✦</span></div></div>';
      }).join('');
    }

    setTimeout(function () {
      const labels = count === 3
        ? (divState.deck === 'tarot' ? ['过去', '现在', '未来'] : ['情况', '建议', '结果'])
        : ['此刻'];
      if (stage) {
        stage.innerHTML = picked.map(function (p, i) {
          const title = p.card.n;
          const sub = divState.deck === 'tarot' ? (p.reversed ? '逆位 · ' + p.card.e : '正位 · ' + p.card.e) : labels[i] || '';
          return '<div class="div-card-wrap revealed" style="animation-delay:' + (i * 90) + 'ms">' +
            '<div class="div-card face ' + (p.reversed ? 'rev' : '') + '">' +
            '<small>' + esc(labels[i] || '') + '</small>' +
            '<span class="div-card-symbol">' + cardSymbol(divState.deck, p.card) + '</span>' +
            '<b>' + esc(title) + '</b>' +
            '<span>' + esc(sub) + '</span>' +
            (divState.deck === 'tarot' ? '<em>' + (p.reversed ? '逆' : '正') + '</em>' : '') +
            '</div></div>';
        }).join('');
      }

      if (result) {
        result.innerHTML = (question ? '<div class="div-question-result">你在问：' + esc(question) + '</div>' : '') + picked.map(function (p, i) {
          const meaning = divState.deck === 'tarot'
            ? (p.reversed ? p.card.r : p.card.u)
            : p.card.m;
          return '<div class="div-meaning">' +
            '<div class="dm-head"><b>' + esc((labels[i] || '') + ' · ' + p.card.n) + '</b>' +
            (divState.deck === 'tarot' ? '<span>' + (p.reversed ? '逆位' : '正位') + '</span>' : '') + '</div>' +
            '<p>' + esc(meaning) + '</p></div>';
        }).join('');
      }

      if (comment) {
        comment.hidden = false;
        comment.innerHTML = '<span class="div-comment-label">' + esc(S().profile.char) + ' 说</span><p class="div-comment-text">……</p>';
        const card = Z.pickCard('divination');
        const text = Z.renderVars(card.text);
        setTimeout(function () {
          const p = $('.div-comment-text', comment);
          if (p) p.textContent = text;
        }, 700);
      }

      const h = S().divination.history;
      h.unshift({
        deck: divState.deck,
        question: question,
        ts: Date.now(),
        cards: picked.map(function (p) {
          return { name: p.card.n, reversed: p.reversed };
        })
      });
      if (h.length > 40) h.length = 40;
      Z.save();
      divState.drawing = false;
    }, 720);
  }

  function divHistory() {
    const h = S().divination.history || [];
    Z.openModal({
      title: '占卜记录',
      body: h.length ? '<div class="div-history">' + h.map(function (item) {
        return '<div class="dh-row"><div class="dh-head"><b>' + (item.deck === 'tarot' ? '塔罗' : '雷诺曼') + '</b>' +
          '<small>' + esc(Z.fmtListTime(item.ts)) + '</small></div>' +
          (item.question ? '<p class="dh-question">问：' + esc(item.question) + '</p>' : '') +
          '<p>' + item.cards.map(function (c) { return esc(c.name) + (c.reversed ? '（逆）' : ''); }).join(' · ') + '</p></div>';
      }).join('') + '</div>' : '<div class="api-status">还没有记录。先去抽一张牌。</div>',
      actions: [{ label: '关闭', kind: 'ghost' }]
    });
  }

  /* =====================================================
     信箱
     ===================================================== */
  function letters() {
    return S().letters || (S().letters = []);
  }

  function renderLetters() {
    const host = $('#lettersList');
    const sub = $('#lettersSub');
    const unread = letters().filter(function (l) { return l.from === 'char' && !l.read; }).length;
    if (sub) sub.textContent = unread ? (unread + ' 封未读') : '写一封信给 TA';
    if (!host) return;
    const list = letters().slice().sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    if (!list.length) {
      host.innerHTML = '<div class="letters-empty"><span>💌</span><b>信箱还是空的</b><p>写下第一封信吧。哪怕只有一句“今天想你了”。</p>' +
        '<button class="primary-btn" type="button" data-action="letter-compose">写第一封信</button></div>';
      return;
    }
    host.innerHTML = list.map(function (l) {
      const isChar = l.from === 'char';
      const unreadDot = isChar && !l.read ? '<span class="letter-unread"></span>' : '';
      return '<button class="letter-row' + (isChar ? ' from-char' : ' from-me') + '" type="button" data-letter="' + esc(l.id) + '">' +
        '<span class="letter-stamp">' + (isChar ? '🌙' : '✉️') + '</span>' +
        '<span class="letter-main">' +
        '<span class="letter-subject">' + unreadDot + esc(l.subject || '无题') + '</span>' +
        '<span class="letter-snippet">' + esc((l.body || '').replace(/\s+/g, ' ').slice(0, 46)) + '</span>' +
        '<span class="letter-meta">' + (isChar ? esc(S().profile.char) + ' 的信' : '我寄出的信') + ' · ' + esc(Z.fmtListTime(l.ts)) + '</span>' +
        '</span></button>';
    }).join('');
  }

  function openLetterCompose(quote) {
    const q = quote || {};
    Z.openModal({
      title: quote ? '回信' : '写一封信',
      body:
        '<div class="field"><label>主题</label><input type="text" id="letterSubject" maxlength="40" value="' + esc(q.subject || '') + '" placeholder="写一个只给 TA 看的标题" data-autofocus /></div>' +
        '<div class="field"><label>正文</label><textarea id="letterBody" style="min-height:150px" placeholder="见字如面……">' + esc(q.body || '') + '</textarea></div>' +
        '<p class="field-hint">寄出后，' + esc(S().profile.char) + ' 会在稍晚一点回信。</p>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '寄出', kind: 'primary',
          onClick: function (card) {
            const subject = ($('#letterSubject', card).value || '').trim() || '无题';
            const body = ($('#letterBody', card).value || '').trim();
            if (!body) { Z.toast('信里还没有字'); return false; }
            sendLetter(subject, body);
          }
        }
      ]
    });
  }

  function sendLetter(subject, body) {
    const contact = Z.activeContact();
    letters().push({
      id: Z.uid('lt'), from: 'me', subject: subject, body: body,
      ts: Date.now(), read: true, to: contact ? contact.name : S().profile.char
    });
    Z.save();
    renderLetters();
    Z.toast('信已经寄出，等 TA 回信');
    const replySubject = subject.indexOf('回信') === 0 ? subject : ('回信 · ' + subject);
    setTimeout(function () {
      const card = Z.pickCard('letter');
      const text = Z.renderVars(card.text, { char: contact ? contact.name : S().profile.char });
      letters().push({
        id: Z.uid('lt'), from: 'char', subject: replySubject, body: text,
        ts: Date.now(), read: false, fromName: contact ? contact.name : S().profile.char
      });
      if (letters().length > 120) letters().splice(0, letters().length - 120);
      Z.save();
      renderLetters();
      if (isVisible('letters')) {
        Z.toast('信箱里有新回信', 1900);
      }
    }, Z.rand(1800, 4200));
  }

  function openLetter(id) {
    const l = letters().find(function (x) { return x.id === id; });
    if (!l) return;
    if (!l.read) { l.read = true; Z.save(); renderLetters(); }
    const isChar = l.from === 'char';
    Z.openModal({
      title: null,
      width: 360,
      body:
        '<div class="letter-read">' +
        '<div class="lr-stamp">' + (isChar ? '🌙' : '✉️') + '</div>' +
        '<div class="lr-from">' + (isChar ? esc(l.fromName || S().profile.char) + ' 写给你' : '你写给 ' + esc(l.to || S().profile.char)) + '</div>' +
        '<h2>' + esc(l.subject || '无题') + '</h2>' +
        '<div class="lr-time">' + esc(Z.fmtListTime(l.ts)) + '</div>' +
        '<div class="lr-body">' + esc(l.body || '').replace(/\n/g, '<br>') + '</div>' +
        '<div class="lr-sign">' + (isChar ? '—— ' + esc(l.fromName || S().profile.char) : '—— ' + esc(S().profile.user)) + '</div>' +
        '</div>',
      actions: [
        {
          label: '删除这封信', kind: 'ghost',
          onClick: function () {
            S().letters = letters().filter(function (x) { return x.id !== id; });
            Z.save();
            renderLetters();
            Z.toast('已删除');
          }
        },
        {
          label: isChar ? '回信' : '再写一封', kind: 'primary',
          onClick: function () {
            openLetterCompose(isChar ? {
              subject: l.subject || '',
              body: ''
            } : {});
          }
        }
      ]
    });
  }

  /* =====================================================
     五子棋
     ===================================================== */
  const gomoku = {
    size: 15,
    board: [],
    turn: 1,
    over: false,
    last: -1,
    thinking: false,
    score: { wins: 0, losses: 0, draws: 0 }
  };

  function resetGomoku() {
    gomoku.board = new Array(gomoku.size * gomoku.size).fill(0);
    gomoku.turn = 1;
    gomoku.over = false;
    gomoku.last = -1;
    gomoku.thinking = false;
    const info = $('#gomokuInfo');
    if (info) info.textContent = '你执黑，先手。';
    const tip = $('#gameTip');
    if (tip) tip.textContent = '把五个子连成一线就赢了。';
    renderGomoku();
    renderGomokuScore();
  }

  function renderGomokuScore() {
    const g = (S().games && S().games.gomoku) || { wins: 0, losses: 0, draws: 0 };
    const el = $('#gomokuScore');
    if (el) el.textContent = '战绩：胜 ' + (g.wins || 0) + ' · 负 ' + (g.losses || 0) + ' · 平 ' + (g.draws || 0);
  }

  function renderGomoku() {
    const host = $('#gomokuBoard');
    if (!host) return;
    let html = '';
    for (let i = 0; i < gomoku.board.length; i++) {
      const v = gomoku.board[i];
      const cls = v === 1 ? 'black' : (v === 2 ? 'white' : '');
      const last = i === gomoku.last ? ' last' : '';
      html += '<button class="gomoku-cell' + (cls ? ' ' + cls : '') + last + '" type="button" data-cell="' + i + '" aria-label="第 ' + i + ' 格"></button>';
    }
    host.innerHTML = html;
  }

  function gomokuTalk(text) {
    const tip = $('#gameTip');
    if (tip && text) tip.textContent = text;
  }

  function lineScore(board, idx, player) {
    const size = gomoku.size;
    const x = idx % size;
    const y = Math.floor(idx / size);
    const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
    let total = 0;
    dirs.forEach(function (d) {
      let count = 1;
      let openA = false;
      let openB = false;
      let nx = x + d[0], ny = y + d[1];
      while (nx >= 0 && nx < size && ny >= 0 && ny < size && board[ny * size + nx] === player) {
        count++; nx += d[0]; ny += d[1];
      }
      if (nx >= 0 && nx < size && ny >= 0 && ny < size && board[ny * size + nx] === 0) openA = true;
      nx = x - d[0]; ny = y - d[1];
      while (nx >= 0 && nx < size && ny >= 0 && ny < size && board[ny * size + nx] === player) {
        count++; nx -= d[0]; ny -= d[1];
      }
      if (nx >= 0 && nx < size && ny >= 0 && ny < size && board[ny * size + nx] === 0) openB = true;

      if (count >= 5) total += 100000;
      else if (count === 4) total += openA && openB ? 12000 : (openA || openB ? 1600 : 120);
      else if (count === 3) total += openA && openB ? 1200 : (openA || openB ? 180 : 30);
      else if (count === 2) total += openA && openB ? 130 : (openA || openB ? 24 : 6);
      else if (count === 1) total += (openA || openB) ? 8 : 1;
    });
    return total;
  }

  function hasFive(board, idx, player) {
    const size = gomoku.size;
    const x = idx % size, y = Math.floor(idx / size);
    const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
    return dirs.some(function (d) {
      let count = 1;
      for (let s = -1; s <= 1; s += 2) {
        let nx = x + d[0] * s, ny = y + d[1] * s;
        while (nx >= 0 && nx < size && ny >= 0 && ny < size && board[ny * size + nx] === player) {
          count++; nx += d[0] * s; ny += d[1] * s;
        }
      }
      return count >= 5;
    });
  }

  function aiMove() {
    const board = gomoku.board;
    const size = gomoku.size;
    let best = -1;
    let bestScore = -1;
    const center = Math.floor(size / 2);
    for (let i = 0; i < board.length; i++) {
      if (board[i] !== 0) continue;
      const x = i % size, y = Math.floor(i / size);
      // 只考虑已有棋子附近的空位
      let near = false;
      for (let dy = -2; dy <= 2 && !near; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && nx < size && ny >= 0 && ny < size && board[ny * size + nx] !== 0) { near = true; break; }
        }
      }
      if (!near && board.some(function (v) { return v !== 0; })) continue;
      const attack = lineScore(board, i, 2);
      const defend = lineScore(board, i, 1);
      const score = attack * 1.08 + defend + (10 - Math.abs(x - center) - Math.abs(y - center)) * 0.6 + Math.random() * 6;
      if (score > bestScore) { bestScore = score; best = i; }
    }
    return best;
  }

  function gomokuPlace(idx, player) {
    if (gomoku.board[idx] !== 0 || gomoku.over) return false;
    gomoku.board[idx] = player;
    gomoku.last = idx;
    if (hasFive(gomoku.board, idx, player)) {
      finishGomoku(player);
      return true;
    }
    if (gomoku.board.every(function (v) { return v !== 0; })) {
      finishGomoku(0);
      return true;
    }
    return false;
  }

  function finishGomoku(winner) {
    gomoku.over = true;
    const g = S().games.gomoku || (S().games.gomoku = { wins: 0, losses: 0, draws: 0 });
    if (winner === 1) {
      g.wins = (g.wins || 0) + 1;
      const info = $('#gomokuInfo');
      if (info) info.textContent = '你赢了。';
      gomokuTalk('这局算你赢，下一局归我。');
    } else if (winner === 2) {
      g.losses = (g.losses || 0) + 1;
      const info = $('#gomokuInfo');
      if (info) info.textContent = 'TA 赢了。';
      gomokuTalk('承让。要不要再来一局？');
    } else {
      g.draws = (g.draws || 0) + 1;
      const info = $('#gomokuInfo');
      if (info) info.textContent = '平局。';
      gomokuTalk('棋逢对手。');
    }
    Z.save();
    renderGomoku();
    renderGomokuScore();
    if (Math.random() < 0.6) {
      const card = Z.pickCard('game');
      setTimeout(function () {
        if (isVisible('game')) gomokuTalk(Z.renderVars(card.text));
      }, 900);
    }
  }

  function handleCell(idx) {
    if (gomoku.over || gomoku.thinking || gomoku.turn !== 1) return;
    const ended = gomokuPlace(idx, 1);
    renderGomoku();
    if (ended) return;
    gomoku.turn = 2;
    const info = $('#gomokuInfo');
    if (info) info.textContent = 'TA 正在想……';
    gomoku.thinking = true;
    setTimeout(function () {
      if (gomoku.over) { gomoku.thinking = false; return; }
      const idx2 = aiMove();
      if (idx2 < 0) { gomoku.thinking = false; return; }
      const ended2 = gomokuPlace(idx2, 2);
      gomoku.thinking = false;
      gomoku.turn = 1;
      renderGomoku();
      if (!ended2 && !gomoku.over) {
        const info2 = $('#gomokuInfo');
        if (info2) info2.textContent = '轮到你落子。';
      }
      if (Math.random() < 0.22 && !gomoku.over) {
        const card = Z.pickCard('game');
        gomokuTalk(Z.renderVars(card.text));
      }
    }, Z.rand(420, 900));
  }

  function openGame() {
    if (!gomoku.board.length) resetGomoku();
    renderGomoku();
    renderGomokuScore();
  }

  /* =====================================================
     绑定
     ===================================================== */
  document.addEventListener('click', function (e) {
    const act = e.target.closest('[data-action]');
    if (act) {
      const a = act.dataset.action;
      if (a === 'add-contact') { openContactEditor(null); return; }
      if (a === 'div-history') { divHistory(); return; }
      if (a === 'letter-compose') { openLetterCompose(); return; }
      if (a === 'gomoku-restart') { resetGomoku(); return; }
      if (a === 'gomoku-talk') {
        const card = Z.pickCard('game');
        gomokuTalk(Z.renderVars(card.text));
        return;
      }
    }
    const tab = e.target.closest('[data-div-tab]');
    if (tab) {
      divState.deck = tab.dataset.divTab === 'lenormand' ? 'lenormand' : 'tarot';
      renderDivination();
      const stage = $('#divStage');
      const result = $('#divResult');
      const comment = $('#divComment');
      if (stage) stage.innerHTML = '';
      if (result) result.innerHTML = '';
      if (comment) comment.hidden = true;
      return;
    }
    const draw = e.target.closest('[data-div-draw]');
    if (draw) {
      drawDivination(Number(draw.dataset.divDraw) || 1);
      const scroll = $('.divination-scroll');
      if (scroll) scroll.scrollTop = 0;
      return;
    }
    const letter = e.target.closest('[data-letter]');
    if (letter) { openLetter(letter.dataset.letter); return; }
    const cell = e.target.closest('[data-cell]');
    if (cell && cell.closest('#gomokuBoard')) {
      handleCell(Number(cell.dataset.cell));
      return;
    }
  });

  window.ZMK.contacts = {
    add: function () { openContactEditor(null); },
    edit: openContactEditor,
    menu: contactMenu,
    remove: removeContact
  };
  window.ZMK.extras = {
    openDivination: function () { renderDivination(); },
    openLetters: function () { renderLetters(); },
    openGame: openGame,
    renderLetters: renderLetters,
    renderDivination: renderDivination
  };

  resetGomoku();
  renderGomokuScore();
  renderLetters();
})();
