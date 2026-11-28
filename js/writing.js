/* =========================================================
   字卡传讯 · 一起写小说 & 一起看小说
   ========================================================= */
(function () {
  'use strict';

  const Z = window.ZMK;
  const $ = Z.$, $$ = Z.$$, esc = Z.esc;
  const S = function () { return Z.state; };

  /* =====================================================
     一起写小说
     ===================================================== */
  let novelWriting = false;

  function N() {
    if (!S().novel || typeof S().novel !== 'object') S().novel = { title: '', blocks: [] };
    if (!Array.isArray(S().novel.blocks)) S().novel.blocks = [];
    if (typeof S().novel.title !== 'string') S().novel.title = '';
    return S().novel;
  }

  function novelCount() {
    return N().blocks.reduce(function (sum, b) { return sum + (b.text || '').replace(/\s/g, '').length; }, 0);
  }

  function resizeTextarea(el) {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.max(28, el.scrollHeight) + 'px';
  }

  function renderNovel() {
    const novel = N();
    const titleEl = $('#novelTitle');
    if (titleEl && titleEl.value !== novel.title) titleEl.value = novel.title;
    const meta = $('#novelMeta');
    if (meta) meta.textContent = novelCount() + ' 字';
    const sub = $('#novelSub');
    if (sub) sub.textContent = novel.blocks.filter(function (b) { return b.text && b.text.trim(); }).length + ' 段 · 共同创作';

    const host = $('#novelBlocks');
    if (!host) return;
    if (!novel.blocks.length) {
      host.innerHTML = '<div class="paper-empty">故事还没有开始。<br>点下面的「我写一段」，或者让 TA 先落笔。</div>';
      return;
    }

    host.innerHTML = novel.blocks.map(function (b) {
      const isChar = b.author === 'char';
      return '<div class="novel-block ' + (isChar ? 'char' : 'me') + '" data-bid="' + esc(b.id) + '">' +
        '<div class="novel-author"><span class="' + (isChar ? 'who-char' : '') + '">' +
        (isChar ? esc(S().profile.char) : esc(S().profile.user)) + ' 写</span></div>' +
        (b.writing
          ? '<div class="writing-dots">正在写…</div>'
          : '<textarea data-block="' + esc(b.id) + '" rows="1" placeholder="写下去…">' + esc(b.text || '') + '</textarea>') +
        '<button class="block-del" type="button" data-del-block="' + esc(b.id) + '" aria-label="删除这一段">✕</button>' +
        '</div>';
    }).join('');

    Array.from(host.querySelectorAll('textarea')).forEach(resizeTextarea);
  }

  function focusLastBlock() {
    const list = $$('#novelBlocks textarea');
    const last = list[list.length - 1];
    if (last) {
      last.focus();
      try {
        last.setSelectionRange(last.value.length, last.value.length);
      } catch (e) { /* ignore */ }
      last.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }

  function novelAddMe() {
    const novel = N();
    const last = novel.blocks[novel.blocks.length - 1];
    if (last && last.author === 'me' && !(last.text || '').trim()) {
      focusLastBlock();
      return;
    }
    novel.blocks.push({ id: Z.uid('blk'), author: 'me', text: '' });
    novel.updatedAt = Date.now();
    Z.save();
    renderNovel();
    setTimeout(focusLastBlock, 30);
  }

  async function novelContinue(times) {
    if (novelWriting) { Z.toast('TA 正在写，等一会儿'); return; }
    const novel = N();
    const rounds = times || 1;
    novelWriting = true;
    $('#novelSub') && ($('#novelSub').textContent = 'TA 正在写…');

    for (let i = 0; i < rounds; i++) {
      const card = Z.pickCard('novel');
      const text = Z.renderVars(card.text);
      if (!text) continue;
      const block = { id: Z.uid('blk'), author: 'char', text: '', writing: true };
      novel.blocks.push(block);
      Z.save();
      renderNovel();
      const scroll = $('.paper-scroll');
      if (scroll) scroll.scrollTop = scroll.scrollHeight;

      await Z.sleep(Math.max(900, Math.min(4200, text.length / 18 * 1000)));
      block.text = text;
      delete block.writing;
      novel.updatedAt = Date.now();
      Z.save();
      renderNovel();
      const sc = $('.paper-scroll');
      if (sc) sc.scrollTop = sc.scrollHeight;
    }

    novelWriting = false;
    $('#novelSub') && ($('#novelSub').textContent = novel.blocks.filter(function (b) { return b.text && b.text.trim(); }).length + ' 段 · 共同创作');
  }

  function novelDeleteBlock(id) {
    const novel = N();
    const block = novel.blocks.find(function (b) { return b.id === id; });
    if (!block) return;
    if ((block.text || '').trim()) {
      Z.confirm({
        title: '删除这一段？',
        text: '这段文字会从故事里消失。',
        yes: '删除',
        onYes: function () {
          novel.blocks = novel.blocks.filter(function (b) { return b.id !== id; });
          Z.save();
          renderNovel();
        }
      });
    } else {
      novel.blocks = novel.blocks.filter(function (b) { return b.id !== id; });
      Z.save();
      renderNovel();
    }
  }

  function novelExport() {
    const novel = N();
    const title = novel.title.trim() || '未命名故事';
    const body = novel.blocks.map(function (b) { return (b.text || '').trim(); })
      .filter(Boolean).join('\n\n');
    const content = '# ' + title + '\n\n> 与 ' + S().profile.char + ' 合写\n\n' + body + '\n';
    Z.download(title.replace(/[\\/:*?"<>|]/g, '_') + '.md', content, 'text/markdown;charset=utf-8');
    Z.toast('已导出 Markdown');
  }

  function novelMore() {
    Z.sheet([
      {
        label: '让 TA 连续写三段', sub: '一口气写下去',
        onClick: function () { novelContinue(3); }
      },
      {
        label: '插入 TA 的开头', sub: '抽一张小说字卡',
        onClick: function () { novelContinue(1); }
      },
      {
        label: '清理空段落',
        onClick: function () {
          const novel = N();
          novel.blocks = novel.blocks.filter(function (b) { return (b.text || '').trim() || b.writing; });
          Z.save();
          renderNovel();
          Z.toast('空段落已清理');
        }
      },
      {
        label: '导出为 Markdown', onClick: novelExport
      },
      {
        label: '清空全文', danger: true,
        onClick: function () {
          Z.confirm({
            title: '清空整篇小说？',
            text: '所有段落都会消失，这个操作无法撤销。',
            yes: '清空',
            onYes: function () {
              N().blocks = [];
              Z.save();
              renderNovel();
            }
          });
        }
      }
    ]);
  }

  function openNovel() {
    renderNovel();
    const sc = $('.paper-scroll');
    if (sc) sc.scrollTop = 0;
  }

  /* =====================================================
     一起看小说
     ===================================================== */
  function R() {
    if (!S().reading || typeof S().reading !== 'object') {
      S().reading = { books: [], book: 0, chapter: 0, page: 0, notes: [] };
    }
    if (!Array.isArray(S().reading.books)) S().reading.books = [];
    if (!Array.isArray(S().reading.notes)) S().reading.notes = [];
    if (typeof S().reading.book !== 'number') S().reading.book = 0;
    if (typeof S().reading.chapter !== 'number') S().reading.chapter = 0;
    if (typeof S().reading.page !== 'number') S().reading.page = 0;
    return S().reading;
  }

  function currentBook() {
    const r = R();
    return r.books[r.book] || null;
  }

  function currentChapter() {
    const book = currentBook();
    if (!book) return null;
    return book.chapters[R().chapter] || null;
  }

  function splitLongText(text, size) {
    const cleaned = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    if (!cleaned) return [];
    const paras = cleaned.split(/\n+/).map(function (p) { return p.trim(); }).filter(Boolean);
    const chunks = [];
    let cur = '';
    const flush = function () {
      if (cur) { chunks.push(cur); cur = ''; }
    };
    paras.forEach(function (p) {
      if (p.length > size) {
        flush();
        let rest = p;
        while (rest.length > size) {
          chunks.push(rest.slice(0, size));
          rest = rest.slice(size);
        }
        if (rest) chunks.push(rest);
        return;
      }
      if (cur && (cur.length + 2 + p.length) > size) flush();
      cur = cur ? cur + '\n\n' + p : p;
    });
    flush();
    return chunks;
  }

  function paginate(text, size) {
    const paras = String(text || '').replace(/\r\n/g, '\n').split(/\n+/).map(function (p) { return p.trim(); }).filter(Boolean);
    const pages = [];
    let current = '';
    const max = size || 880;
    paras.forEach(function (p) {
      if (p.length > max) {
        if (current) { pages.push(current); current = ''; }
        let rest = p;
        while (rest.length > max) {
          pages.push(rest.slice(0, max));
          rest = rest.slice(max);
        }
        if (rest) current = rest;
        return;
      }
      if (current && (current.length + 2 + p.length) > max) {
        pages.push(current);
        current = p;
      } else {
        current = current ? current + '\n\n' + p : p;
      }
    });
    if (current) pages.push(current);
    return pages.length ? pages : [''];
  }

  function splitChapters(text, fallbackTitle) {
    const raw = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    if (!raw) return [];
    const lines = raw.split('\n');
    const heading = /^\s*(第[0-9零一二三四五六七八九十百千万两]+[章回节卷部集篇]|序章|序幕|楔子|引子|尾声|终章|后记|番外[一二三四五六七八九十]*|Chapter\s+\d+)/i;
    const marks = [];
    lines.forEach(function (line, i) {
      const t = line.trim();
      if (t && t.length <= 42 && heading.test(t)) marks.push(i);
    });

    if (!marks.length) {
      const chunks = splitLongText(raw, 7000);
      return chunks.map(function (chunk, i) {
        return { title: (chunks.length > 1 ? '第 ' + (i + 1) + ' 节' : (fallbackTitle || '全文')), text: chunk };
      });
    }

    const chapters = [];
    if (marks[0] > 0) {
      const preface = lines.slice(0, marks[0]).join('\n').trim();
      if (preface) chapters.push({ title: '序', text: preface });
    }
    marks.forEach(function (start, idx) {
      const end = idx + 1 < marks.length ? marks[idx + 1] : lines.length;
      const title = lines[start].trim().slice(0, 42);
      const body = lines.slice(start + 1, end).join('\n').trim();
      if (body) chapters.push({ title: title, text: body });
      else chapters.push({ title: title, text: '（这一章没有正文）' });
    });
    return chapters.length ? chapters : [{ title: fallbackTitle || '全文', text: raw }];
  }

  function bookNotes(book) {
    if (!book) return [];
    return R().notes.filter(function (n) { return n.bookId === book.id; });
  }

  function renderReadingNotes() {
    const host = $('#readerNotes');
    if (!host) return;
    const book = currentBook();
    const notes = bookNotes(book);
    if (!notes.length) {
      host.innerHTML = '<div class="reader-note empty">还没有批注。翻页时，TA 会跟着你读，也会偶尔说点什么。</div>';
      return;
    }
    host.innerHTML = notes.slice(-8).map(function (n) {
      return '<div class="reader-note">' + esc(n.text) +
        '<small>第 ' + ((n.chapter || 0) + 1) + ' 章 · 第 ' + ((n.page || 0) + 1) + ' 页 · ' + esc(Z.fmtListTime(n.ts)) + '</small></div>';
    }).join('');
  }

  function addBook(book) {
    const r = R();
    r.books.push(book);
    r.book = r.books.length - 1;
    r.chapter = 0;
    r.page = 0;
    Z.save();
    renderReading();
  }

  function makeBook(title, text) {
    const t = (title || '').trim() || '未命名的小说';
    const chapters = splitChapters(text, t);
    if (!chapters.length) return null;
    return {
      id: Z.uid('book'),
      title: t,
      chapters: chapters,
      note: '',
      createdAt: Date.now()
    };
  }

  function renderReading() {
    const r = R();
    const empty = $('#readingEmpty');
    const reader = $('#reader');
    const book = r.books[r.book] || null;

    if (!book) {
      if (empty) empty.hidden = false;
      if (reader) reader.hidden = true;
      const sub = $('#readingSub');
      if (sub) sub.textContent = '共读中';
      return;
    }

    if (empty) empty.hidden = true;
    if (reader) reader.hidden = false;

    if (r.chapter >= book.chapters.length) r.chapter = Math.max(0, book.chapters.length - 1);
    if (r.chapter < 0) r.chapter = 0;
    const chapter = book.chapters[r.chapter] || book.chapters[0];
    if (!chapter) return;
    const pages = paginate(chapter.text, 880);
    if (r.page >= pages.length) r.page = pages.length - 1;
    if (r.page < 0) r.page = 0;

    const sub = $('#readingSub');
    if (sub) sub.textContent = book.title;

    const select = $('#readerChapter');
    if (select) {
      const currentVal = r.book + ':' + r.chapter;
      select.innerHTML = r.books.map(function (b, bi) {
        return '<optgroup label="' + esc(b.title) + '">' + b.chapters.map(function (c, ci) {
          return '<option value="' + bi + ':' + ci + '"' + (bi === r.book && ci === r.chapter ? ' selected' : '') + '>' +
            esc(c.title) + '</option>';
        }).join('') + '</optgroup>';
      }).join('');
      select.value = currentVal;
    }

    const titleEl = $('#readerChapterTitle');
    if (titleEl) titleEl.textContent = chapter.title;
    const textEl = $('#readerText');
    if (textEl) textEl.textContent = pages[r.page] || '';
    const pageEl = $('#readerPage');
    if (pageEl) pageEl.textContent = (r.page + 1) + ' / ' + pages.length + ' 页 · 第 ' + (r.chapter + 1) + ' 章';

    const progress = $('#readerProgress');
    if (progress) {
      progress.max = String(Math.max(0, pages.length - 1));
      progress.value = String(r.page);
    }

    renderReadingNotes();
    Z.save();
  }

  function readingNoteFromCard() {
    const book = currentBook();
    if (!book || !S().settings) return;
    const card = Z.pickCard('reading');
    addReadingNote(Z.renderVars(card.text));
  }

  function addReadingNote(text) {
    const book = currentBook();
    const r = R();
    if (!book) return;
    r.notes.push({
      bookId: book.id,
      chapter: r.chapter,
      page: r.page,
      text: text,
      ts: Date.now()
    });
    if (r.notes.length > 120) r.notes = r.notes.slice(-120);
    Z.save();
    renderReadingNotes();
    const host = $('#readerNotes');
    if (host) host.scrollTop = host.scrollHeight;
  }

  function readingTurn(delta) {
    const r = R();
    const book = currentBook();
    if (!book) return;
    const chapter = book.chapters[r.chapter];
    if (!chapter) return;
    const pages = paginate(chapter.text, 880);
    let page = r.page + delta;
    let chapterIndex = r.chapter;
    let pagesInChapter = pages;

    if (page < 0) {
      if (r.chapter > 0) {
        chapterIndex = r.chapter - 1;
        pagesInChapter = paginate(book.chapters[chapterIndex].text, 880);
        page = pagesInChapter.length - 1;
      } else {
        Z.toast('已经到开头了');
        return;
      }
    } else if (page >= pages.length) {
      if (r.chapter < book.chapters.length - 1) {
        chapterIndex = r.chapter + 1;
        page = 0;
      } else {
        Z.toast('已经是最后一页了');
        return;
      }
    }

    r.chapter = chapterIndex;
    r.page = page;
    Z.save();
    renderReading();

    const scroll = $('#readingScroll');
    if (scroll) scroll.scrollTo({ top: 0, behavior: 'smooth' });

    if (Math.random() < 0.55) {
      setTimeout(function () {
        if (currentBook() !== book) return;
        readingNoteFromCard();
      }, Z.rand(700, 1600));
    }
  }

  function jumpTo(value) {
    const parts = String(value || '').split(':');
    const bi = Number(parts[0]);
    const ci = Number(parts[1]);
    const r = R();
    if (!r.books[bi] || !r.books[bi].chapters[ci]) return;
    const changedBook = bi !== r.book;
    r.book = bi;
    r.chapter = ci;
    r.page = 0;
    Z.save();
    renderReading();
    if (changedBook) {
      Z.toast('已切换到《' + r.books[bi].title + '》');
    }
  }

  async function importReadingFiles(files) {
    const arr = Array.from(files || []);
    if (!arr.length) return;
    let added = 0;
    for (const file of arr) {
      try {
        const text = await Z.readTextFile(file);
        if (!text || !text.trim()) { Z.toast(file.name + ' 是空的'); continue; }
        const title = file.name.replace(/\.[^.]+$/, '');
        const book = makeBook(title, text);
        if (book) {
          R().books.push(book);
          added++;
          const r = R();
          r.book = r.books.length - 1;
          r.chapter = 0;
          r.page = 0;
        }
      } catch (e) {
        Z.toast('读取 ' + file.name + ' 失败');
      }
    }
    if (added) {
      Z.save();
      renderReading();
      Z.toast('已导入 ' + added + ' 本书');
    }
    const input = $('#readingFile');
    if (input) input.value = '';
  }

  function openReadingPaste() {
    Z.openModal({
      title: '粘贴一段小说',
      body:
        '<div class="field"><label>书名</label>' +
        '<input type="text" id="readTitleInput" maxlength="50" placeholder="可以留空" /></div>' +
        '<div class="field"><label>正文</label>' +
        '<textarea id="readTextInput" placeholder="把小说内容粘贴到这里…&#10;有“第一章”“楔子”这类标题会自动分章。" style="min-height:160px"></textarea>' +
        '<p class="field-hint">支持自动分章；没有章节标题时会按长度分页。</p></div>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: '开始一起读', kind: 'primary',
          onClick: function (card) {
            const title = ($('#readTitleInput', card).value || '').trim();
            const text = ($('#readTextInput', card).value || '').trim();
            if (!text) { Z.toast('先把正文粘贴进来'); return false; }
            const book = makeBook(title || text.slice(0, 12).replace(/\s+/g, ' '), text);
            if (!book) { Z.toast('这段文字读不出来'); return false; }
            addBook(book);
            Z.toast('已开始共读');
          }
        }
      ]
    });
  }

  function openReading() {
    renderReading();
    const sc = $('#readingScroll');
    if (sc) sc.scrollTop = 0;
  }

  /* =====================================================
     绑定
     ===================================================== */
  const titleInput = $('#novelTitle');
  if (titleInput) titleInput.addEventListener('input', function () {
    N().title = titleInput.value;
    Z.save();
    const sub = $('#novelSub');
    if (sub) {
      const count = N().blocks.filter(function (b) { return b.text && b.text.trim(); }).length;
      sub.textContent = count + ' 段 · 共同创作';
    }
  });

  const blocksHost = $('#novelBlocks');
  if (blocksHost) {
    blocksHost.addEventListener('input', function (e) {
      const ta = e.target.closest('textarea[data-block]');
      if (!ta) return;
      const block = N().blocks.find(function (b) { return b.id === ta.dataset.block; });
      if (!block) return;
      block.text = ta.value;
      N().updatedAt = Date.now();
      resizeTextarea(ta);
      const meta = $('#novelMeta');
      if (meta) meta.textContent = novelCount() + ' 字';
      Z.save();
    });
    blocksHost.addEventListener('click', function (e) {
      const del = e.target.closest('[data-del-block]');
      if (del) novelDeleteBlock(del.dataset.delBlock);
    });
  }

  document.addEventListener('click', function (e) {
    const act = e.target.closest('[data-action]');
    if (!act) return;
    const a = act.dataset.action;
    if (a === 'novel-add-me') novelAddMe();
    else if (a === 'novel-continue') novelContinue(1);
    else if (a === 'novel-more') novelMore();
    else if (a === 'novel-export') novelExport();
    else if (a === 'reading-import') {
      const input = $('#readingFile');
      if (input) input.click();
    } else if (a === 'reading-paste') openReadingPaste();
    else if (a === 'reader-prev') readingTurn(-1);
    else if (a === 'reader-next') readingTurn(1);
  });

  const readingFile = $('#readingFile');
  if (readingFile) {
    readingFile.addEventListener('change', function () {
      importReadingFiles(readingFile.files).catch(function () { Z.toast('导入失败'); });
    });
  }

  const chapterSelect = $('#readerChapter');
  if (chapterSelect) {
    chapterSelect.addEventListener('change', function () {
      jumpTo(chapterSelect.value);
    });
  }

  const progress = $('#readerProgress');
  if (progress) {
    progress.addEventListener('change', function () {
      const r = R();
      const book = currentBook();
      if (!book) return;
      const chapter = book.chapters[r.chapter];
      const pages = paginate(chapter.text, 880);
      r.page = Math.max(0, Math.min(pages.length - 1, Number(progress.value)));
      Z.save();
      renderReading();
    });
  }

  const askBtn = $('#readerAskBtn');
  if (askBtn) {
    askBtn.addEventListener('click', function () {
      if (!currentBook()) return;
      readingNoteFromCard();
    });
  }

  Z.on('reset', function () {
    renderNovel();
    renderReading();
  });

  window.ZMK.writing = {
    openNovel: openNovel,
    openReading: openReading,
    continueNovel: novelContinue,
    renderNovel: renderNovel,
    renderReading: renderReading
  };

  renderNovel();
  renderReading();
})();
