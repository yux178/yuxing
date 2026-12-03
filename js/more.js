/* =========================================================
   字卡传讯 · 月事记录 / 问卷 / 心情日历 / 更多小游戏
   ========================================================= */
(function () {
  'use strict';

  const Z = window.ZMK;
  const $ = Z.$, $$ = Z.$$, esc = Z.esc;
  const S = function () { return Z.state; };

  /* =====================================================
     日期小工具
     ===================================================== */
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  function keyOf(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function parseKey(key) {
    const p = String(key || '').split('-').map(Number);
    if (p.length !== 3 || !p[0] || !p[1] || !p[2]) return null;
    const d = new Date(p[0], p[1] - 1, p[2], 12, 0, 0, 0);
    return isNaN(d.getTime()) ? null : d;
  }

  function addDays(d, n) {
    const x = new Date(d.getTime());
    x.setDate(x.getDate() + n);
    return x;
  }

  function diffDays(a, b) {
    const A = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    const B = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((B - A) / 86400000);
  }

  function todayKey() { return keyOf(new Date()); }

  function monthKeyOf(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1); }

  function monthTitle(monthKey) {
    const p = String(monthKey).split('-').map(Number);
    return p[0] + ' 年 ' + p[1] + ' 月';
  }

  function fmtDate(d) {
    return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日';
  }

  function fmtFullDate(d) {
    return d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日';
  }

  /* =====================================================
     月事记录
     ===================================================== */
  const periodState = { month: '' };

  function periodData() {
    const p = S().period;
    if (!p || typeof p !== 'object') S().period = p = {};
    if (!Array.isArray(p.cycles)) p.cycles = [];
    if (!p.cycleLen) p.cycleLen = 28;
    if (!p.periodLen) p.periodLen = 5;
    return p;
  }

  function cleanCycles() {
    const p = periodData();
    p.cycles = p.cycles.filter(function (c) {
      return c && parseKey(c.start);
    }).map(function (c) {
      return {
        id: c.id || Z.uid('pc'),
        start: c.start,
        days: Math.max(1, Math.min(14, Number(c.days) || p.periodLen || 5))
      };
    }).sort(function (a, b) {
      return String(a.start).localeCompare(String(b.start));
    });
    return p.cycles;
  }

  function avgCycle() {
    const p = periodData();
    const list = cleanCycles();
    if (list.length >= 2) {
      const diffs = [];
      for (let i = 1; i < list.length; i++) {
        const a = parseKey(list[i - 1].start);
        const b = parseKey(list[i].start);
        const gap = diffDays(a, b);
        if (gap >= 15 && gap <= 60) diffs.push(gap);
      }
      if (diffs.length) {
        return Math.round(diffs.reduce(function (a, b) { return a + b; }, 0) / diffs.length);
      }
    }
    return Math.max(15, Math.min(60, Number(p.cycleLen) || 28));
  }

  function periodPrediction() {
    const p = periodData();
    const list = cleanCycles();
    if (!list.length) return null;
    const last = parseKey(list[list.length - 1].start);
    const cycle = avgCycle();
    const len = Math.max(1, Math.min(14, Number(p.periodLen) || 5));
    const today = new Date();
    let next = addDays(last, cycle);
    let guard = 0;
    while (diffDays(next, today) > cycle && guard < 40) {
      next = addDays(next, cycle);
      guard++;
    }
    return { last: last, next: next, cycle: cycle, len: len };
  }

  function inRange(day, start, len) {
    const d = diffDays(start, day);
    return d >= 0 && d < len;
  }

  function openPeriod() {
    const p = periodData();
    if (!periodState.month) periodState.month = monthKeyOf(new Date());
    const pred = periodPrediction();
    const ringDays = $('#periodDays');
    const ringSmall = $('#periodRing small');
    if (pred) {
      const days = diffDays(new Date(), pred.next);
      if (ringDays) ringDays.textContent = String(Math.abs(days));
      if (ringSmall) ringSmall.textContent = days >= 0 ? '距离下次' : '已推迟';
    } else {
      if (ringDays) ringDays.textContent = '--';
      if (ringSmall) ringSmall.textContent = '距离下次';
    }
    const lastEl = $('#periodLast');
    if (lastEl) lastEl.textContent = pred ? fmtDate(pred.last) : '还没有记录';
    const nextEl = $('#periodNext');
    if (nextEl) nextEl.textContent = pred ? fmtDate(pred.next) : '--';
    const cycleEl = $('#periodCycle');
    if (cycleEl) cycleEl.textContent = avgCycle() + ' 天';
    const lenEl = $('#periodLength');
    if (lenEl) lenEl.textContent = Math.max(1, Math.min(14, Number(p.periodLen) || 5)) + ' 天';
    const sub = $('#periodSub');
    if (sub) sub.textContent = pred ? (diffDays(new Date(), pred.next) >= 0 ? '大概还有 ' + diffDays(new Date(), pred.next) + ' 天' : '已经推迟 ' + Math.abs(diffDays(new Date(), pred.next)) + ' 天') : '温柔地记录';
    renderPeriodCalendar();
    renderPeriodList();
    const sc = $('.period-scroll');
    if (sc) sc.scrollTop = 0;
  }

  function renderPeriodCalendar() {
    const host = $('#periodGrid');
    const monthEl = $('#periodMonth');
    if (!host) return;
    const list = cleanCycles();
    const pred = periodPrediction();
    const bits = String(periodState.month).split('-').map(Number);
    const year = bits[0], mon = bits[1];
    if (monthEl) monthEl.textContent = monthTitle(periodState.month);
    const first = new Date(year, mon - 1, 1, 12);
    const days = new Date(year, mon, 0, 12).getDate();
    const lead = first.getDay();
    const today = new Date();
    const html = [];
    for (let i = 0; i < lead; i++) html.push('<span class="cal-blank"></span>');
    for (let d = 1; d <= days; d++) {
      const date = new Date(year, mon - 1, d, 12);
      const key = keyOf(date);
      const classes = ['cal-day'];
      if (date.getDay() === 0 || date.getDay() === 6) classes.push('weekend');
      if (key === todayKey()) classes.push('today');
      const recorded = list.some(function (c) {
        return inRange(date, parseKey(c.start), Math.max(1, Number(c.days) || periodData().periodLen));
      });
      if (recorded) classes.push('is-period');
      if (pred) {
        if (inRange(date, pred.next, pred.len)) classes.push('is-predict');
        const ovStart = addDays(pred.next, -16);
        if (inRange(date, ovStart, 5)) classes.push('is-ovulation');
      }
      html.push('<span class="' + classes.join(' ') + '">' + d + '</span>');
    }
    host.innerHTML = html.join('');
  }

  function renderPeriodList() {
    const host = $('#periodList');
    const count = $('#periodCount');
    if (!host) return;
    const p = periodData();
    const list = cleanCycles().slice().reverse();
    if (count) count.textContent = list.length + ' 次';
    if (!list.length) {
      host.innerHTML = '<div class="period-empty">还没有记录。点上面的“今天来了”开始吧。</div>';
      return;
    }
    host.innerHTML = list.map(function (c, idx) {
      const start = parseKey(c.start);
      const prev = list[idx + 1];
      const gap = prev ? diffDays(parseKey(prev.start), start) : null;
      return '<div class="period-row">' +
        '<span class="period-row-dot"></span>' +
        '<div class="period-row-main"><b>' + esc(fmtDate(start)) + '</b>' +
        '<small>' + esc(start.getFullYear() + ' 年') + ' · 持续 ' + c.days + ' 天' + (gap ? ' · 周期 ' + gap + ' 天' : '') + '</small></div>' +
        '<div class="period-row-tools">' +
        '<button type="button" data-period-edit="' + esc(c.id) + '" aria-label="编辑">✎</button>' +
        '<button type="button" data-period-del="' + esc(c.id) + '" aria-label="删除">✕</button>' +
        '</div></div>';
    }).join('');
  }

  function periodRecordModal(editId, presetDate) {
    const p = periodData();
    const list = cleanCycles();
    const item = editId ? list.find(function (c) { return c.id === editId; }) : null;
    const date = item ? item.start : (presetDate || todayKey());
    Z.openModal({
      title: item ? '修改这次记录' : '记录经期',
      body:
        '<div class="field"><label>开始日期</label><input type="date" id="periodStart" value="' + esc(date) + '" data-autofocus /></div>' +
        '<div class="field"><label>持续天数</label><input type="number" id="periodDaysInput" min="1" max="14" value="' + (item ? item.days : Math.max(1, Number(p.periodLen) || 5)) + '" /></div>' +
        '<p class="field-hint">只记录开始日期也可以，预测会按你的平均周期慢慢变准。</p>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '保存', kind: 'primary',
          onClick: function (card) {
            const value = ($('#periodStart', card).value || '').trim();
            const d = parseKey(value);
            if (!d) { Z.toast('请选择一个有效日期'); return false; }
            const days = Math.max(1, Math.min(14, Number($('#periodDaysInput', card).value) || p.periodLen || 5));
            if (item) {
              item.start = keyOf(d);
              item.days = days;
            } else {
              p.cycles.push({ id: Z.uid('pc'), start: keyOf(d), days: days });
            }
            // 同一天只保留一条
            const seen = {};
            p.cycles = cleanCycles().filter(function (c) {
              const k = c.start + '|' + c.days;
              if (seen[k]) return false;
              seen[k] = true;
              return true;
            });
            Z.save();
            openPeriod();
            Z.toast(item ? '记录已更新' : '已记下来，好好照顾自己');
          }
        }
      ]
    });
  }

  function periodSettingsModal() {
    const p = periodData();
    Z.openModal({
      title: '周期设置',
      body:
        '<div class="field"><label>平均周期长度（天）</label><input type="number" id="periodCycleInput" min="15" max="60" value="' + avgCycle() + '" /></div>' +
        '<div class="field"><label>经期长度（天）</label><input type="number" id="periodLenInput" min="1" max="14" value="' + Math.max(1, Number(p.periodLen) || 5) + '" /></div>' +
        '<p class="field-hint">记录满三次以后，会自动用你的真实平均周期来预测。</p>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '保存', kind: 'primary',
          onClick: function (card) {
            const cycle = Math.max(15, Math.min(60, Number($('#periodCycleInput', card).value) || 28));
            const len = Math.max(1, Math.min(14, Number($('#periodLenInput', card).value) || 5));
            p.cycleLen = cycle;
            p.periodLen = len;
            Z.save();
            openPeriod();
            Z.toast('周期设置已保存');
          }
        }
      ]
    });
  }

  function deletePeriod(id) {
    const p = periodData();
    Z.confirm({
      title: '删除这条记录？',
      text: '只删除这一条，其他记录和预测不受影响。',
      yes: '删除',
      onYes: function () {
        p.cycles = cleanCycles().filter(function (c) { return c.id !== id; });
        Z.save();
        openPeriod();
        Z.toast('已删除');
      }
    });
  }

  /* =====================================================
     问卷
     ===================================================== */
  function surveys() {
    if (!Array.isArray(S().surveys)) S().surveys = [];
    return S().surveys;
  }

  function openSurvey() {
    renderSurvey();
    const sc = $('.survey-scroll');
    if (sc) sc.scrollTop = 0;
  }

  /* 兼容旧数据：旧问卷的问题只是普通字符串，按“输入题”处理 */
  function normQuestion(q) {
    if (q && typeof q === 'object') {
      const type = q.type === 'choice' ? 'choice' : 'text';
      return {
        text: String(q.text || ''),
        type: type,
        multiple: !!q.multiple && type === 'choice',
        options: Array.isArray(q.options) ? q.options.map(String).filter(Boolean) : []
      };
    }
    return { text: String(q || ''), type: 'text', multiple: false, options: [] };
  }

  function questionHasAnswer(a) {
    if (a == null) return false;
    if (Array.isArray(a)) return a.length > 0;
    return String(a).trim() !== '';
  }

  function renderSurvey() {
    const host = $('#surveyList');
    const sub = $('#surveySub');
    const list = surveys().slice().sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    if (sub) sub.textContent = list.length
      ? list.length + ' 份问卷 · ' + list.filter(function (s) {
        const qs = (Array.isArray(s.questions) ? s.questions : []).map(normQuestion);
        const as = Array.isArray(s.answers) ? s.answers : [];
        return !qs.every(function (q, i) { return questionHasAnswer(as[i]); });
      }).length + ' 份待回答'
      : '出题给 TA 答';
    if (!host) return;
    if (!list.length) {
      host.innerHTML = '<div class="survey-empty"><span>📝</span><b>还没有出过题</b>' +
        '<p>写几个想问 TA 的问题。选择题让 TA 挑一个答案，输入题让 TA 写一段。</p>' +
        '<button class="primary-btn" type="button" data-action="survey-create">出第一份问卷</button></div>';
      return;
    }
    host.innerHTML = list.map(function (s) {
      const qs = (Array.isArray(s.questions) ? s.questions : []).map(normQuestion);
      const answers = Array.isArray(s.answers) ? s.answers : [];
      const answered = qs.length && qs.every(function (q, i) { return questionHasAnswer(answers[i]); });
      const rows = qs.map(function (q, i) {
        const a = answers[i];
        const has = questionHasAnswer(a);
        let answerHtml;
        if (!has) {
          answerHtml = '<p class="survey-pending-txt">' + (answered ? '……' : '正在想怎么回答') + '</p>';
        } else if (q.type === 'choice') {
          const picks = Array.isArray(a) ? a : [a];
          answerHtml = '<div class="survey-picks">' + picks.map(function (p) {
            return '<span class="survey-pick">' + esc(p) + '</span>';
          }).join('') + '</div>';
        } else {
          answerHtml = '<p>' + esc(a) + '</p>';
        }
        const badge = q.type === 'choice'
          ? '<em class="survey-type">' + (q.multiple ? '多选' : '单选') + '</em>'
          : '<em class="survey-type">输入题</em>';
        return '<div class="survey-qa">' +
          '<div class="survey-q"><span>Q' + (i + 1) + '</span><b>' + esc(q.text) + '</b>' + badge + '</div>' +
          '<div class="survey-a' + (has ? '' : ' pending') + '"><span>' + esc(S().profile.char) + '</span>' + answerHtml + '</div>' +
          '</div>';
      }).join('');
      return '<div class="survey-card">' +
        '<div class="survey-card-head"><b>给 ' + esc(S().profile.char) + ' 的问卷</b><small>' + esc(Z.fmtListTime(s.ts)) + '</small></div>' +
        rows +
        '<div class="survey-card-foot">' +
        (!answered ? '<button class="primary-btn" type="button" data-survey-answer="' + esc(s.id) + '">让 TA 回答</button>' : '<button class="ghost-btn" type="button" data-survey-answer="' + esc(s.id) + '">重新回答</button>') +
        '<button class="text-link danger" type="button" data-survey-del="' + esc(s.id) + '">删除</button>' +
        '</div></div>';
    }).join('');
  }

  /* ---------------- 出题：选择题 / 输入题 ---------------- */
  function surveyRowHtml(index) {
    return '<div class="survey-qrow" data-qrow>' +
      '<div class="survey-qrow-head"><b>Q' + index + '</b>' +
      '<button class="text-link danger" type="button" data-q-remove>删除</button></div>' +
      '<input class="survey-qtext" type="text" maxlength="120" placeholder="想问 TA 的问题" />' +
      '<select class="survey-qtype">' +
      '<option value="text">输入题 · TA 写一段回答</option>' +
      '<option value="single">选择题 · 单选</option>' +
      '<option value="multi">选择题 · 多选</option>' +
      '</select>' +
      '<input class="survey-qopts" type="text" placeholder="写选项，用 / 或逗号分隔，例如：开心 / 难过 / 说不上来" hidden />' +
      '</div>';
  }

  function renumberSurveyRows(host) {
    if (!host) return;
    $$('[data-qrow]', host).forEach(function (row, i) {
      const b = row.querySelector('.survey-qrow-head b');
      if (b) b.textContent = 'Q' + (i + 1);
    });
  }

  function surveyCreateModal() {
    Z.openModal({
      title: '出一份问卷',
      wide: true,
      body:
        '<div class="field"><label>问题（最多 8 个）</label>' +
        '<div class="survey-qbuilder" id="surveyQList">' + surveyRowHtml(1) + '</div>' +
        '<button class="ghost-btn survey-add-q" type="button" id="surveyAddQ">＋ 添加问题</button></div>' +
        '<p class="field-hint">选择题让 TA 从选项里挑答案；输入题 TA 会按字卡写一段回答。</p>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '发布', kind: 'primary',
          onClick: function (card) {
            const host = $('#surveyQList', card);
            const rows = host ? $$('[data-qrow]', host) : [];
            const questions = [];
            let bad = '';
            rows.forEach(function (row) {
              const textEl = row.querySelector('.survey-qtext');
              const typeEl = row.querySelector('.survey-qtype');
              const optsEl = row.querySelector('.survey-qopts');
              const text = (textEl && textEl.value || '').trim();
              if (!text) return;
              const typeVal = typeEl ? typeEl.value : 'text';
              if (typeVal === 'text') {
                questions.push({ text: text, type: 'text', multiple: false, options: [] });
              } else {
                const options = (optsEl && optsEl.value || '').split(/[\/,，、;；|]+/)
                  .map(function (x) { return x.trim(); })
                  .filter(Boolean);
                if (options.length < 2) { bad = '「' + text + '」至少需要两个选项'; return; }
                questions.push({
                  text: text,
                  type: 'choice',
                  multiple: typeVal === 'multi',
                  options: options.slice(0, 8)
                });
              }
            });
            if (bad) { Z.toast(bad); return false; }
            if (!questions.length) { Z.toast('至少写一个问题'); return false; }
            const survey = { id: Z.uid('sv'), ts: Date.now(), questions: questions.slice(0, 8), answers: [] };
            surveys().unshift(survey);
            Z.save();
            renderSurvey();
            Z.toast('问卷已发布，TA 正在认真回答…');
            setTimeout(function () { answerSurvey(survey.id); }, 900 + Math.random() * 700);
          }
        }
      ]
    });
  }

  function bindSurveyModal() {
    document.addEventListener('click', function (e) {
      const add = e.target.closest('#surveyAddQ');
      if (add) {
        const host = $('#surveyQList');
        if (!host) return;
        if ($$('[data-qrow]', host).length >= 8) { Z.toast('最多 8 个问题'); return; }
        host.insertAdjacentHTML('beforeend', surveyRowHtml($$('[data-qrow]', host).length + 1));
        renumberSurveyRows(host);
        const rows = $$('[data-qrow]', host);
        const lastText = rows.length ? rows[rows.length - 1].querySelector('.survey-qtext') : null;
        if (lastText) lastText.focus();
        return;
      }
      const remove = e.target.closest('[data-q-remove]');
      if (remove && remove.closest('#surveyQList')) {
        const host = $('#surveyQList');
        const row = remove.closest('[data-qrow]');
        if (!host || !row) return;
        if ($$('[data-qrow]', host).length <= 1) { Z.toast('至少留一个问题'); return; }
        row.remove();
        renumberSurveyRows(host);
      }
    });
    document.addEventListener('change', function (e) {
      const sel = e.target.closest('.survey-qtype');
      if (!sel || !sel.closest('#surveyQList')) return;
      const row = sel.closest('[data-qrow]');
      const opts = row && row.querySelector('.survey-qopts');
      if (!opts) return;
      const isChoice = sel.value === 'single' || sel.value === 'multi';
      opts.hidden = !isChoice;
      opts.required = isChoice;
      if (isChoice && !opts.value) opts.placeholder = '写选项，用 / 或逗号分隔，例如：开心 / 难过 / 说不上来';
    });
  }

  const SURVEY_FALLBACK = [
    '这个问题我想了很久。等我们见面，我再慢慢说给你听。',
    '答案有点长，我怕一句话说不清楚。先欠着，下次当面补给你。',
    '你问得很认真，我也想认真回答。让我再想一想。',
    '如果一定要现在回答——大概是“愿意”，永远都是。',
    '我把它写进字卡里了，你翻一翻，应该能找到。'
  ];

  function answerForQuestion(q) {
    if (q.type === 'choice' && q.options.length) {
      if (q.multiple) {
        const count = Math.min(q.options.length, Math.random() < 0.55 ? 1 : (Math.random() < 0.75 ? 2 : 3));
        const pool = q.options.slice();
        const picks = [];
        for (let i = 0; i < count && pool.length; i++) {
          const idx = Math.floor(Math.random() * pool.length);
          picks.push(pool.splice(idx, 1)[0]);
        }
        return picks;
      }
      return q.options[Math.floor(Math.random() * q.options.length)];
    }
    const card = Z.pickCard('survey');
    let text = String(Z.renderVars(card.text) || '').trim();
    if (!text || text === '……') text = Z.pick(SURVEY_FALLBACK);
    return text;
  }

  function answerSurvey(id) {
    const survey = surveys().find(function (s) { return s.id === id; });
    if (!survey) return;
    const qs = (Array.isArray(survey.questions) ? survey.questions : []).map(normQuestion);
    survey.answers = qs.map(answerForQuestion);
    survey.answeredAt = Date.now();
    Z.save();
    renderSurvey();
    Z.toast(S().profile.char + ' 回答完了');
  }

  function deleteSurvey(id) {
    Z.confirm({
      title: '删除这份问卷？',
      text: '问题和 TA 的回答都会一起删除。',
      yes: '删除',
      onYes: function () {
        S().surveys = surveys().filter(function (s) { return s.id !== id; });
        Z.save();
        renderSurvey();
        Z.toast('已删除');
      }
    });
  }

  /* =====================================================
     心情日历
     ===================================================== */
  const MOODS = [
    { e: '😊', label: '开心' },
    { e: '🥰', label: '心动' },
    { e: '😌', label: '平静' },
    { e: '😔', label: '低落' },
    { e: '😤', label: '生气' },
    { e: '🥱', label: '有点累' },
    { e: '😭', label: '想哭' },
    { e: '🤒', label: '不舒服' },
    { e: '🥳', label: '兴奋' },
    { e: '🫠', label: '想你' }
  ];

  const moodState = { month: '' };

  function moods() {
    if (!S().moods || typeof S().moods !== 'object') S().moods = {};
    return S().moods;
  }

  function moodOf(key) {
    const m = moods()[key];
    return m && typeof m === 'object' ? m : null;
  }

  function moodInfo(emoji) {
    return MOODS.find(function (m) { return m.e === emoji; }) || null;
  }

  function paintMoodAvatar(el, kind) {
    if (!el) return;
    const src = kind === 'char' ? S().profile.avatarChar : S().profile.avatarUser;
    const emoji = kind === 'char' ? (S().profile.charEmoji || '🌙') : (S().profile.userEmoji || '🌸');
    el.innerHTML = src ? '<img src="' + esc(src) + '" alt="">' : esc(emoji);
  }

  function openMood() {
    if (!moodState.month) moodState.month = S().moodMonth || monthKeyOf(new Date());
    paintMoodAvatar($('#moodUserAvatar'), 'user');
    paintMoodAvatar($('#moodCharAvatar'), 'char');
    const userName = $('#moodUserName');
    if (userName) userName.textContent = S().profile.user;
    const charName = $('#moodCharName');
    if (charName) charName.textContent = S().profile.char;
    renderMood();
    const sc = $('.mood-scroll');
    if (sc) sc.scrollTop = 0;
  }

  function renderMood() {
    const today = moodOf(todayKey());
    const userEmoji = today && today.user;
    const charEmoji = today && today.char;
    const userInfo = moodInfo(userEmoji);
    const charInfo = moodInfo(charEmoji);
    const todayUser = $('#moodTodayUser');
    if (todayUser) todayUser.textContent = userEmoji || '🫥';
    const todayChar = $('#moodTodayChar');
    if (todayChar) todayChar.textContent = charEmoji || '🫥';
    const userLabel = $('#moodTodayUserLabel');
    if (userLabel) userLabel.textContent = userInfo ? userInfo.label : '还没选';
    const charLabel = $('#moodTodayCharLabel');
    if (charLabel) charLabel.textContent = charInfo ? charInfo.label : '还没选';
    const sub = $('#moodSub');
    if (sub) sub.textContent = userInfo ? '今天：' + userInfo.label : '今天也要好好的';

    const monthEl = $('#moodMonth');
    if (monthEl) monthEl.textContent = monthTitle(moodState.month);
    const host = $('#moodGrid');
    if (!host) return;
    const bits = String(moodState.month).split('-').map(Number);
    const year = bits[0], mon = bits[1];
    const first = new Date(year, mon - 1, 1, 12);
    const days = new Date(year, mon, 0, 12).getDate();
    const lead = first.getDay();
    const html = [];
    for (let i = 0; i < lead; i++) html.push('<span class="cal-blank"></span>');
    for (let d = 1; d <= days; d++) {
      const date = new Date(year, mon - 1, d, 12);
      const key = keyOf(date);
      const m = moodOf(key) || {};
      const classes = ['mood-day'];
      if (key === todayKey()) classes.push('today');
      html.push('<button class="' + classes.join(' ') + '" type="button" data-mood-day="' + key + '">' +
        '<span class="mood-day-num">' + d + '</span>' +
        '<span class="mood-day-emojis">' + (m.user ? '<i>' + esc(m.user) + '</i>' : '') + (m.char ? '<i>' + esc(m.char) + '</i>' : '') + '</span>' +
        '</button>');
    }
    host.innerHTML = html.join('');
    renderMoodStats();
  }

  function renderMoodStats() {
    const host = $('#moodStats');
    if (!host) return;
    const bits = String(moodState.month).split('-').map(Number);
    const total = new Date(bits[0], bits[1], 0).getDate();
    let userDays = 0, charDays = 0;
    const userCount = {}, charCount = {};
    for (let d = 1; d <= total; d++) {
      const key = keyOf(new Date(bits[0], bits[1] - 1, d, 12));
      const m = moodOf(key);
      if (!m) continue;
      if (m.user) { userDays++; userCount[m.user] = (userCount[m.user] || 0) + 1; }
      if (m.char) { charDays++; charCount[m.char] = (charCount[m.char] || 0) + 1; }
    }
    const top = function (count) {
      let best = '', n = 0;
      Object.keys(count).forEach(function (k) { if (count[k] > n) { n = count[k]; best = k; } });
      return best ? moodInfo(best) : null;
    };
    const topUser = top(userCount);
    const topChar = top(charCount);
    host.innerHTML =
      '<div class="mood-stat"><b>' + userDays + '</b><span>天记录了自己</span></div>' +
      '<div class="mood-stat"><b>' + charDays + '</b><span>天有 TA 陪伴</span></div>' +
      '<div class="mood-stat wide"><b>' + (topUser ? topUser.e + ' ' + topUser.label : '还没有') + '</b><span>你最常有的心情</span></div>' +
      '<div class="mood-stat wide"><b>' + (topChar ? topChar.e + ' ' + topChar.label : '还没有') + '</b><span>' + esc(S().profile.char) + ' 最常有的心情</span></div>';
  }

  function moodPickModal(dayKey) {
    const key = dayKey || todayKey();
    const date = parseKey(key) || new Date();
    const existing = moodOf(key) || {};
    let userPick = existing.user || '';
    let charPick = existing.char || '';

    const modal = Z.openModal({
      title: fmtFullDate(date),
      body:
        '<div class="mood-picker"><div class="mood-picker-head"><span>我的心情</span><small id="moodPickUserLabel">' + (moodInfo(userPick) ? moodInfo(userPick).label : '还没选') + '</small></div>' +
        '<div class="mood-choice" id="moodUserChoice">' +
        MOODS.map(function (m) {
          return '<button type="button" data-mood-user="' + m.e + '" class="' + (userPick === m.e ? 'active' : '') + '"><span>' + m.e + '</span><small>' + m.label + '</small></button>';
        }).join('') +
        '</div></div>' +
        '<div class="mood-picker mood-picker-char"><div class="mood-picker-head"><span>' + esc(S().profile.char) + ' 的心情</span><small id="moodPickCharLabel">' + (moodInfo(charPick) ? moodInfo(charPick).label : '还没选') + '</small></div>' +
        '<div class="mood-choice" id="moodCharChoice">' +
        MOODS.map(function (m) {
          return '<button type="button" data-mood-char="' + m.e + '" class="' + (charPick === m.e ? 'active' : '') + '"><span>' + m.e + '</span><small>' + m.label + '</small></button>';
        }).join('') +
        '</div>' +
        '<button class="mini-btn ghost mood-random" type="button" id="moodRandomChar">让 TA 自己选一个</button></div>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '保存今天', kind: 'primary',
          onClick: function () {
            const m = moods();
            if (!userPick && !charPick) delete m[key];
            else m[key] = { user: userPick, char: charPick, ts: Date.now() };
            S().moodMonth = moodState.month;
            Z.save();
            renderMood();
            Z.toast('今天的心情已经收好了');
          }
        }
      ],
      onOpen: function (card) {
        const paint = function () {
          const ul = $('#moodPickUserLabel', card);
          if (ul) ul.textContent = moodInfo(userPick) ? moodInfo(userPick).label : '还没选';
          const cl = $('#moodPickCharLabel', card);
          if (cl) cl.textContent = moodInfo(charPick) ? moodInfo(charPick).label : '还没选';
          $$('[data-mood-user]', card).forEach(function (b) {
            b.classList.toggle('active', b.dataset.moodUser === userPick);
          });
          $$('[data-mood-char]', card).forEach(function (b) {
            b.classList.toggle('active', b.dataset.moodChar === charPick);
          });
        };
        card.addEventListener('click', function (e) {
          const u = e.target.closest('[data-mood-user]');
          if (u) { userPick = u.dataset.moodUser; paint(); return; }
          const c = e.target.closest('[data-mood-char]');
          if (c) { charPick = c.dataset.moodChar; paint(); return; }
          const r = e.target.closest('#moodRandomChar');
          if (r) {
            charPick = Z.pick(MOODS).e;
            paint();
          }
        });
      }
    });
    return modal;
  }

  /* =====================================================
     更多小游戏
     ===================================================== */
  const gameState = { tab: 'gomoku', inited: {} };

  const rpsMap = {
    rock: { emoji: '✊', name: '石头' },
    scissors: { emoji: '✌️', name: '剪刀' },
    paper: { emoji: '🖐️', name: '布' }
  };
  const rpsState = { locked: false };

  const guessState = { target: 0, attempts: [], over: false };

  const memoryState = { cards: [], first: -1, second: -1, locked: false, moves: 0, matched: 0 };

  function gameScore(name) {
    if (!S().games) S().games = {};
    if (!S().games[name]) S().games[name] = {};
    return S().games[name];
  }

  function activeGamePane() {
    const pane = $$('.game-pane').find(function (p) { return !p.hidden; });
    return pane ? pane.dataset.gamePane : gameState.tab;
  }

  function setGameTab(name) {
    gameState.tab = name;
    $$('[data-game-tab]').forEach(function (b) {
      b.classList.toggle('active', b.dataset.gameTab === name);
    });
    $$('.game-pane').forEach(function (p) {
      p.hidden = p.dataset.gamePane !== name;
    });
    const sub = $('#gameSub');
    const labels = { gomoku: '五子棋', rps: '猜拳', guess: '猜数字', memory: '翻牌记忆' };
    if (sub) sub.textContent = labels[name] || '小游戏';
    if (name === 'rps') { renderRpsScore(); }
    if (name === 'guess') { if (!guessState.target) resetGuess(); else renderGuess(); }
    if (name === 'memory') { if (!memoryState.cards.length || memoryState.matched === memoryState.cards.length) resetMemory(); else renderMemory(); }
    const sc = $('.game-scroll');
    if (sc) sc.scrollTop = 0;
  }

  function rpsTalk(text) {
    const tip = $('#rpsTip');
    if (tip && text) tip.textContent = text;
  }

  function renderRpsScore() {
    const g = gameScore('rps');
    const el = $('#rpsScore');
    if (el) el.textContent = '战绩：胜 ' + (g.wins || 0) + ' · 负 ' + (g.losses || 0) + ' · 平 ' + (g.draws || 0);
    const name = $('#rpsCharName');
    if (name) name.textContent = S().profile.char;
  }

  function playRps(choice) {
    if (rpsState.locked || !rpsMap[choice]) return;
    rpsState.locked = true;
    const charChoice = Z.pick(Object.keys(rpsMap));
    const meEl = $('#rpsMe');
    const charEl = $('#rpsChar');
    if (meEl) meEl.textContent = rpsMap[choice].emoji;
    if (charEl) charEl.textContent = rpsMap[charChoice].emoji;
    const g = gameScore('rps');
    let result = 0;
    if (choice === charChoice) result = 0;
    else if (
      (choice === 'rock' && charChoice === 'scissors') ||
      (choice === 'scissors' && charChoice === 'paper') ||
      (choice === 'paper' && charChoice === 'rock')
    ) result = 1;
    else result = -1;
    if (result === 1) {
      g.wins = (g.wins || 0) + 1;
      rpsTalk('你赢了。' + rpsMap[choice].name + ' 胜过 ' + rpsMap[charChoice].name + '，我认。');
    } else if (result === -1) {
      g.losses = (g.losses || 0) + 1;
      rpsTalk('我赢了。' + rpsMap[charChoice].name + ' 对 ' + rpsMap[choice].name + '，下次你可要看清我。');
    } else {
      g.draws = (g.draws || 0) + 1;
      rpsTalk('平局。我们连出拳都这么默契。');
    }
    Z.save();
    renderRpsScore();
    if (Math.random() < 0.55) {
      setTimeout(function () {
        if (gameState.tab !== 'rps') return;
        const card = Z.pickCard('game');
        rpsTalk(Z.renderVars(card.text));
      }, 700);
    }
    setTimeout(function () { rpsState.locked = false; }, 650);
  }

  function resetGuess() {
    guessState.target = Z.randInt(1, 100);
    guessState.attempts = [];
    guessState.over = false;
    const ring = $('#guessRing');
    if (ring) ring.textContent = '?';
    const info = $('#guessInfo');
    if (info) info.textContent = S().profile.char + ' 想了一个 1 到 100 的数字，来猜猜看。';
    const tip = $('#guessTip');
    if (tip) tip.textContent = '每次猜完，TA 都会告诉你大了还是小了。';
    const input = $('#guessInput');
    if (input) { input.value = ''; input.disabled = false; }
    renderGuess();
  }

  function renderGuess() {
    const hist = $('#guessHistory');
    if (hist) {
      hist.innerHTML = guessState.attempts.map(function (a) {
        return '<span class="guess-chip ' + a.result + '">' + a.n + ' <i>' + (a.result === 'high' ? '大了' : a.result === 'low' ? '小了' : '中了') + '</i></span>';
      }).join('');
    }
    const g = gameScore('guess');
    const score = $('#guessScore');
    if (score) score.textContent = '猜中 ' + (g.wins || 0) + ' 次';
  }

  function submitGuess() {
    if (guessState.over) { resetGuess(); return; }
    const input = $('#guessInput');
    if (!input) return;
    const n = Math.floor(Number(input.value));
    if (!n || n < 1 || n > 100) { Z.toast('请输入 1 到 100 之间的数字'); return; }
    if (guessState.attempts.some(function (a) { return a.n === n; })) { Z.toast('这个数已经猜过了'); return; }
    let result = 'low';
    if (n > guessState.target) result = 'high';
    else if (n < guessState.target) result = 'low';
    else result = 'hit';
    guessState.attempts.push({ n: n, result: result });
    input.value = '';
    const info = $('#guessInfo');
    const ring = $('#guessRing');
    if (result === 'hit') {
      guessState.over = true;
      input.disabled = true;
      if (ring) ring.textContent = n;
      if (info) info.textContent = '中了！就是 ' + n + '。你猜了 ' + guessState.attempts.length + ' 次。';
      const g = gameScore('guess');
      g.wins = (g.wins || 0) + 1;
      Z.save();
      const tip = $('#guessTip');
      if (tip) {
        const card = Z.pickCard('game');
        tip.textContent = Z.renderVars(card.text);
      }
      Z.toast('猜中了，TA 有点不服气');
    } else {
      if (ring) ring.textContent = n;
      if (info) info.textContent = result === 'high' ? n + ' 大了，再往小猜。' : n + ' 小了，再往大猜。';
      const tip = $('#guessTip');
      if (tip && guessState.attempts.length % 3 === 0) {
        const card = Z.pickCard('game');
        tip.textContent = Z.renderVars(card.text);
      }
    }
    renderGuess();
  }

  const MEMORY_EMOJIS = ['🌙', '🌸', '🦋', '🍵', '🎐', '⭐', '🍓', '🐚'];

  function resetMemory() {
    const deck = MEMORY_EMOJIS.concat(MEMORY_EMOJIS).map(function (e, i) {
      return { id: i, emoji: e, flipped: false, matched: false };
    });
    memoryState.cards = Z.shuffle(deck);
    memoryState.first = -1;
    memoryState.second = -1;
    memoryState.locked = false;
    memoryState.moves = 0;
    memoryState.matched = 0;
    const info = $('#memoryInfo');
    if (info) info.textContent = '翻开两张一样的牌就能配对。';
    const tip = $('#memoryTip');
    if (tip) tip.textContent = '用最少的步数把它们都配对。';
    renderMemory();
  }

  function renderMemory() {
    const host = $('#memoryBoard');
    if (!host) return;
    host.innerHTML = memoryState.cards.map(function (c, i) {
      const open = c.flipped || c.matched;
      return '<button class="memory-card' + (open ? ' flipped' : '') + (c.matched ? ' matched' : '') + '" type="button" data-memory="' + i + '" aria-label="第 ' + (i + 1) + ' 张牌">' +
        '<span>' + (open ? esc(c.emoji) : '✦') + '</span></button>';
    }).join('');
    const g = gameScore('memory');
    const score = $('#memoryScore');
    if (score) score.textContent = '步数 ' + memoryState.moves + ' · 最佳 ' + (g.best ? g.best + ' 步' : '--');
  }

  function flipMemory(index) {
    if (memoryState.locked) return;
    const card = memoryState.cards[index];
    if (!card || card.flipped || card.matched) return;
    card.flipped = true;
    if (memoryState.first < 0) {
      memoryState.first = index;
      renderMemory();
      return;
    }
    if (memoryState.second < 0) {
      memoryState.second = index;
      memoryState.moves++;
      renderMemory();
      const a = memoryState.cards[memoryState.first];
      const b = memoryState.cards[memoryState.second];
      memoryState.locked = true;
      setTimeout(function () {
        if (a.emoji === b.emoji) {
          a.matched = true;
          b.matched = true;
          memoryState.matched += 2;
          const info = $('#memoryInfo');
          if (info) info.textContent = '配对成功。还剩 ' + (memoryState.cards.length - memoryState.matched) + ' 张。';
          memoryState.first = -1;
          memoryState.second = -1;
          memoryState.locked = false;
          renderMemory();
          if (memoryState.matched >= memoryState.cards.length) {
            const g = gameScore('memory');
            g.plays = (g.plays || 0) + 1;
            if (!g.best || memoryState.moves < g.best) g.best = memoryState.moves;
            Z.save();
            const tip = $('#memoryTip');
            if (tip) {
              const c = Z.pickCard('game');
              tip.textContent = '全部配对，用了 ' + memoryState.moves + ' 步。' + Z.renderVars(c.text);
            }
            Z.toast('全部配对完成');
            renderMemory();
          }
        } else {
          a.flipped = false;
          b.flipped = false;
          memoryState.first = -1;
          memoryState.second = -1;
          memoryState.locked = false;
          renderMemory();
        }
      }, 620);
    }
  }

  function resetCurrentGame() {
    const pane = activeGamePane();
    if (pane === 'gomoku') {
      const btn = $('[data-action="gomoku-restart"]');
      if (btn) btn.click();
    } else if (pane === 'rps') {
      rpsState.locked = false;
      const me = $('#rpsMe');
      const ch = $('#rpsChar');
      if (me) me.textContent = '❔';
      if (ch) ch.textContent = '❔';
      rpsTalk('重新开始。这次你出什么？');
    } else if (pane === 'guess') {
      resetGuess();
    } else if (pane === 'memory') {
      resetMemory();
    }
  }

  function openGameExtra() {
    if (!gameState.inited.gomoku) gameState.inited.gomoku = true;
    if (!guessState.target) resetGuess();
    if (!memoryState.cards.length) resetMemory();
    renderRpsScore();
    renderGuess();
    renderMemory();
    setGameTab(gameState.tab || 'gomoku');
  }

  /* =====================================================
     事件绑定
     ===================================================== */
  document.addEventListener('click', function (e) {
    const act = e.target.closest('[data-action]');
    if (act) {
      const a = act.dataset.action;
      if (a === 'period-add') { periodRecordModal(null, todayKey()); return; }
      if (a === 'period-today') {
        const key = todayKey();
        const p = periodData();
        const inOne = cleanCycles().some(function (c) {
          return c.start === key || inRange(new Date(), parseKey(c.start), Number(c.days) || p.periodLen);
        });
        if (inOne) { Z.toast('今天已经在记录里了'); return; }
        periodRecordModal(null, key);
        return;
      }
      if (a === 'period-settings') { periodSettingsModal(); return; }
      if (a === 'period-prev' || a === 'period-next') {
        const bits = String(periodState.month).split('-').map(Number);
        const d = new Date(bits[0], bits[1] - 1 + (a === 'period-next' ? 1 : -1), 1, 12);
        periodState.month = monthKeyOf(d);
        renderPeriodCalendar();
        return;
      }
      if (a === 'survey-create') { surveyCreateModal(); return; }
      if (a === 'mood-today') { moodState.month = monthKeyOf(new Date()); S().moodMonth = moodState.month; Z.save(); renderMood(); return; }
      if (a === 'mood-pick-today') { moodPickModal(todayKey()); return; }
      if (a === 'mood-prev' || a === 'mood-next') {
        const bits = String(moodState.month).split('-').map(Number);
        const d = new Date(bits[0], bits[1] - 1 + (a === 'mood-next' ? 1 : -1), 1, 12);
        moodState.month = monthKeyOf(d);
        S().moodMonth = moodState.month;
        Z.save();
        renderMood();
        return;
      }
      if (a === 'game-restart') { resetCurrentGame(); return; }
      if (a === 'guess-submit') { submitGuess(); return; }
      if (a === 'memory-restart') { resetMemory(); return; }
    }

    const tab = e.target.closest('[data-game-tab]');
    if (tab) { setGameTab(tab.dataset.gameTab); return; }

    const rps = e.target.closest('[data-rps]');
    if (rps) { playRps(rps.dataset.rps); return; }

    const memory = e.target.closest('[data-memory]');
    if (memory && memory.closest('#memoryBoard')) { flipMemory(Number(memory.dataset.memory)); return; }

    const periodDay = e.target.closest('[data-period-day]');
    if (periodDay) { return; }

    const delPeriod = e.target.closest('[data-period-del]');
    if (delPeriod) { deletePeriod(delPeriod.dataset.periodDel); return; }
    const editPeriod = e.target.closest('[data-period-edit]');
    if (editPeriod) { periodRecordModal(editPeriod.dataset.periodEdit); return; }

    const surveyAnswer = e.target.closest('[data-survey-answer]');
    if (surveyAnswer) { answerSurvey(surveyAnswer.dataset.surveyAnswer); return; }
    const surveyDel = e.target.closest('[data-survey-del]');
    if (surveyDel) { deleteSurvey(surveyDel.dataset.surveyDel); return; }

    const moodDay = e.target.closest('[data-mood-day]');
    if (moodDay) { moodPickModal(moodDay.dataset.moodDay); return; }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    const input = e.target.closest ? e.target.closest('#guessInput') : null;
    if (input) {
      e.preventDefault();
      submitGuess();
    }
  });

  bindSurveyModal();

  /* 每天首次加载：20% 跳过，否则给 TA 随机一个心情 */
  function autoMoodRoll() {
    const today = todayKey();
    if (S().moodRollDate === today) return;
    S().moodRollDate = today;
    Z.save();
    if (Math.random() < 0.2) return;
    const m = moods();
    const cur = m[today] || {};
    if (cur.char) return;
    cur.char = Z.pick(MOODS).e;
    cur.ts = cur.ts || Date.now();
    m[today] = cur;
    Z.save();
  }

  autoMoodRoll();

  /* =====================================================
     暴露
     ===================================================== */
  if (Z.extras) {
    const baseOpenGame = Z.extras.openGame;
    Z.extras.openGame = function () {
      if (typeof baseOpenGame === 'function') baseOpenGame();
      openGameExtra();
    };
  }

  Z.more = {
    openPeriod: openPeriod,
    openSurvey: openSurvey,
    openMood: openMood,
    openGame: openGameExtra,
    renderSurvey: renderSurvey,
    renderMood: renderMood
  };
})();
