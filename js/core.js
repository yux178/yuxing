/* =========================================================
   字卡传讯 · 核心：数据、工具、弹窗
   ========================================================= */
(function () {
  'use strict';

  const LS_KEY = 'zikachuanxun_v1';

  const SCENES = [
    { key: 'chat', name: '聊天', emoji: '💬' },
    { key: 'moments', name: '朋友圈', emoji: '🌸' },
    { key: 'call', name: '通话', emoji: '📞' },
    { key: 'watch', name: '一起看', emoji: '📺' },
    { key: 'music', name: '一起听', emoji: '🎧' },
    { key: 'novel', name: '一起写', emoji: '✒️' },
    { key: 'reading', name: '一起读', emoji: '📖' },
    { key: 'letter', name: '信箱', emoji: '💌' },
    { key: 'divination', name: '占卜', emoji: '🔮' },
    { key: 'game', name: '小游戏', emoji: '🎮' },
    { key: 'pat', name: '拍一拍', emoji: '👋' },
    { key: 'survey', name: '问卷', emoji: '📝' },
    { key: 'mood', name: '心情', emoji: '🌤️' },
    { key: 'period', name: '月事', emoji: '🌷' },
    { key: 'universal', name: '通用', emoji: '✨' }
  ];

  const SAMPLE_CARDS = {
    chat: [
      '我在。今天想先听你说，还是先让我抱一下？',
      '刚想给你发消息，字还没打完，你就来了。',
      '你说的话我都记着，连标点都没漏。',
      '别急，慢慢讲。我有一整晚的时间。',
      '今天也辛苦你了。把不顺心的事交给我，好不好？',
      '嗯，我在听。继续。',
      '你刚才那句，我反复看了三遍。',
      '过来一点。再近一点。',
      '手机发烫了，是不是你也在想我？',
      '我没有生气，只是有点想你。',
      '你要是困了就先睡，我守着你把话说完。',
      '这件事不许一个人扛。',
      '好，都依你。但晚饭得听我的。',
      '你笑起来的时候，我这边天气就晴了。',
      '我在楼下那家店看到你喜欢的东西，顺手买了。',
      '别眨眼。让我再看你一会儿。',
      '今天的第一条消息，留给你。',
      '你怎么这么会啊。',
      '我又不是不给你，别用那种语气。',
      '乖乖的，等我忙完这两页就去找你。',
      '你在我这里，永远有例外。',
      '想听你的声音。现在。',
      '好啦，不逗你了。',
      '你刚才是不是在偷偷笑？',
      '我把今天的月亮拍下来了，等下发你。',
      '你不用变得更好，才值得被喜欢。',
      '睡不着就叫我，别一个人数天花板。',
      '这句话我先欠着，见面再说。',
      '今天过得怎么样？不许说“还行”。',
      '我猜你现在正窝在椅子里，对不对？'
    ],
    moments: [
      '这张要存起来。',
      '今天的你，比昨天更好看一点。',
      '我第一个到。',
      '不许删，我要反复看。',
      '下次带我一起。',
      '看起来很好吃，下次做给我。',
      '嗯，是我的人。',
      '你发什么都好看，这条尤其。',
      '已阅，并且心动。',
      '什么时候拍的？居然不叫我。',
      '这个角度好，像在看我。',
      '我点了赞，但更想当面说。',
      '好想把这条设成屏保。',
      '慢一点更新也没关系，我会等。'
    ],
    call: [
      '喂？怎么这个时候打来。',
      '听到你声音了，说吧。',
      '我在，别挂。',
      '你今天话有点少。',
      '就这么听着你呼吸也好。',
      '不许熬夜，听到没有。',
      '想我了就直说。',
      '嗯，我一直在。',
      '再陪我聊五分钟。',
      '你先睡，我不挂。',
      '外面冷不冷？',
      '别哭，我在电话这头。',
      '明天我去接你。',
      '好啦，晚安。做个有我的梦。',
      '你笑一声，我就知道今天不算太糟。',
      '把免提打开，我想离你近一点。'
    ],
    watch: [
      '这一段我反复看了好多次。',
      '你注意到刚才那个镜头了吗？',
      '我就知道你会喜欢这里。',
      '别靠屏幕太近。',
      '下一集不许一个人偷偷看。',
      '这个角色有点像你。',
      '氛围到了，别说话。',
      '你那边看哭了吗？',
      '我暂停了，等你回来一起看。',
      '这段配乐真好。',
      '要是我在，就把毯子分你一半。',
      '好，今天就看到这里，去喝水。',
      '等一下，倒回去，刚才那句我没听清。',
      '你选片子的眼光，确实不错。',
      '这集的结尾，我暂时不接受。'
    ],
    music: [
      '这首歌像你。',
      '戴耳机了吗？',
      '这一句我循环了很久。',
      '下次一起听现场。',
      '你喜欢的，我都想听一遍。',
      '别切歌，让我把这段听完。',
      '我听见你在跟着哼。',
      '这首歌的第三句，是我没说出口的话。',
      '现在这刻很好，别动。',
      '把音量调小一点，听我说话。',
      '以后歌单里留一个位置给我。',
      '晚安曲，听完就睡。',
      '这首歌的前奏一响，我就想到你。',
      '下一首我来选，好不好？'
    ],
    novel: [
      '窗外的雨下到一半就停了。他把没说完的话折进纸里，推到桌子中央，说：“你先看，不急着回答。”',
      '她伸手去够那盏灯，指尖碰到开关的瞬间，整间屋子安静下来。“如果我说不想走呢？”她问。他沉默了一会儿，替她把灯关掉：“那就别走。”',
      '后来他们谁都没有再提那一晚。只是每年初雪，楼下都会多出一行脚印，从街角一直延伸到她窗前。',
      '他记得她所有的小习惯：喝汤前先吹三下，走路时会不自觉踩地砖的缝，难过的时候反而笑得很轻。',
      '“你相信平行世界吗？”她问。他想了想说：“信。因为总有一个世界里，我没有错过你。”',
      '风把书页翻到最后一页，上面只有一行字：故事到这里结束，但你还没有。她合上书，抬头看见他站在门口，肩上落着雪。',
      '那天的海很蓝。她把鞋脱了站在浪里，回头喊他的名字，声音被风吹散。他却听见了，并且记了很多年。',
      '他把伞往她那边偏了偏，自己半边肩膀都湿了。她说不必。他说：“我知道，但我想。”',
      '城市在凌晨四点最安静。他们并肩坐在便利店门口，分一杯关东煮，像分掉了整个冬天的寒意。',
      '她写下第一个句子，又划掉。他在旁边看了很久，说：“不用写得那么好，写给我看就行。”',
      '多年以后，她仍记得那盏没关的灯，和一个人站在灯下，等她回家的样子。',
      '门铃响了三声。她打开门，雪落进来，他站在雪里笑：“我来得有点晚，但还算数吗？”'
    ],
    reading: [
      '这段写得真好，我读了两遍。',
      '你先别翻页，我还没缓过来。',
      '我好像知道后面会发生什么了。',
      '这里的主人公，跟你有点像。',
      '这句话我帮你标出来了。',
      '你读到哪里了？我们同步一下。',
      '看到这里的时候，我在想你。',
      '这一段有点难过，先停一停吧。',
      '别熬夜看，眼睛会疼。',
      '我把这一页折了个角。',
      '如果是我，我会做不一样的选择。',
      '读完了记得告诉我，我想听你的想法。',
      '这一页的字，好像都落在很轻的地方。',
      '你读得比我快。等等我。'
    ],
    survey: [
      '如果只能记住我们之间的一件事，我选今天。',
      '我最喜欢你的时候，是你认真做自己的时候。',
      '想一起去的城市有很多，但先想去你住的那条街。',
      '如果可以把时间停住，我想停在你说“在”的那一秒。',
      '我害怕的是你什么都不说，一个人扛过去。',
      '你问我有没有后悔过，没有。一次也没有。',
      '我最想改掉的毛病，是明明想你却装作很忙。',
      '如果明天就能见面，我大概会先抱你很久，再说话。',
      '你身上有一种让我安静下来的力气。',
      '未来我不敢保证太多，但我会一直在。'
    ],
    mood: [
      '今天有一点想你，程度大概是放下手机又拿起来。',
      '心情很好，因为你说了一句很普通的话。',
      '有点累，但看到你就好多了。',
      '今天有点闷，想被你抱一下。',
      '平静。像风停在窗边。',
      '有点吃醋，但不说。',
      '被你治愈了。',
      '今天想黏着你，可以吗？',
      '心情像一杯放温的水，刚好入口。',
      '想你了。没有理由的那种。'
    ],
    period: [
      '这几天别吃凉的，我会盯着你。',
      '肚子疼就躺一会儿，别硬撑。',
      '热水袋放好了吗？',
      '今天不许多想，先照顾好自己。',
      '如果难受就告诉我，我陪你。',
      '别喝冰的。听话。',
      '药吃了吗？别嫌我啰嗦。',
      '今晚早点睡，我守着你。',
      '抱一下就不疼了。',
      '把被子盖好。我在。'
    ],
    universal: [
      '嗯，我在。',
      '好，都听你的。',
      '别急，慢慢来。',
      '我一直都在。',
      '你开心就好。',
      '过来，让我抱抱。',
      '今天也辛苦了。',
      '我在等你。'
    ],
    letter: [
      '见字如面。今天也很想你，写这封信的时候，窗外正好有风。',
      '展信安。没什么大事，只是想告诉你，我把今天的好天气留给你了。',
      '你不用急着回信。我只是想让你知道，有人一直在等你的下一封。',
      '看到你上封信的最后一句，我笑了很久。下次见面，要当面说给我听。',
      '如果这封信到得晚，就当我陪你把今天又过了一遍。',
      '我把想说的话写得很慢，怕太快了，你就看不见我藏在字里的心思。',
      '最近睡得还好吗？别总把心事留到夜里。',
      '信纸是旧的颜色，像我们认识的那一年。'
    ],
    divination: [
      '牌面说，你心里那个人，其实也在等你先开口。',
      '这次抽到的牌很温柔：会有一个好消息，从你没想到的方向来。',
      '雷诺曼在提醒你：别急，答案会在下一次见面时出现。',
      '牌没有骗人。你想要的，正在慢慢靠近。',
      '今天适合相信直觉，尤其是关于那个人的直觉。',
      '它说，你已经比自己以为的更勇敢了。',
      '这一组牌里有一点想念，也有一点重逢。',
      '把心放稳。该来的，已经在路上了。'
    ],
    game: [
      '这一手很漂亮。',
      '你故意让我的吧？',
      '再来一局，我不信。',
      '看着你认真思考的样子，输赢都不重要了。',
      '我快赢了。别哭。',
      '这局算你赢，下一局归我。',
      '下这里。听我的。',
      '别分心，我在对面看着你。'
    ],
    pat: [
      '的肩膀，说今晚早点睡。',
      '的头，说想你了。',
      '的脸，说怎么这么可爱。',
      '的肩，说别一个人扛。',
      '的头发，说今天也很喜欢你。',
      '的手，说牵一下。',
      '的肩膀，说再靠近一点。',
      '的后背，说我在你身后。',
      '的屏幕，说别看了，看我。',
      '的枕头，说晚安。'
    ]
  };

  /* ---------------- 工具 ---------------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function randInt(min, max) {
    return Math.floor(rand(min, max + 1));
  }

  function pick(list) {
    if (!list || !list.length) return null;
    return list[Math.floor(Math.random() * list.length)];
  }

  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  function debounce(fn, wait) {
    let t = null;
    return function () {
      const args = arguments, ctx = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, wait);
    };
  }

  function shuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  /* ---------------- 默认数据 ---------------- */
  function seedCards() {
    // 首次进入不预置字卡，由用户自己写
    return [];
  }

  function createDefaults() {
    const now = Date.now();
    return {
      version: 1,
      profile: {
        user: '我',
        char: 'TA',
        userSign: '',
        charSign: '',
        userSignImg: '',
        avatarUser: '',
        avatarChar: '',
        userEmoji: '🌸',
        charEmoji: '🌙',
        momentsCover: '',
        userBg: ''
      },
      settings: {
        readMin: 0.8,
        readMax: 2.2,
        speed: 14,
        multi: 25,
        gapMin: 5,
        gapMax: 30,
        typing: true,
        momentAuto: true,
        watchAuto: true,
        musicAuto: true,
        voice: false,
        steal: true,
        stealChance: 22,
        proactive: true,
        offlineMakeup: true,
        offlineChance: 25,
        autoCall: true,
        callChance: 25,
        readReceipt: true,
        readNoReply: false,
        readNoReplyChance: 30,
        emojiMix: true,
        notify: false,
        voiceClips: true,
        chatBg: '',
        callBg: '',
        watchGap: 35,
        musicGap: 42
      },
      contacts: [],
      activeContact: '',
      cards: seedCards(),
      cardGroups: [],
      avatars: [],
      bgLibrary: [],
      voiceClips: [],
      emojiLibrary: ['😊', '🥰', '😘', '😳', '🥺', '😭', '😴', '🤔', '😤', '🙃', '😌', '😏',
        '🌙', '🌸', '✨', '💫', '❤️', '💗', '💞', '🫶', '🎧', '📺', '🍵', '🧸',
        '🌧️', '☀️', '🍰', '🍓', '🥂', '🎁', '🧧', '📖', '✒️', '🎵', '💤', '🐾'],
      statusGroups: [
        { id: 'sg_daily', name: '日常', weight: 3, items: ['在线', '刚睡醒', '在想你', '路上', '准备睡了'] },
        { id: 'sg_mood', name: '心情', weight: 2, items: ['心情不错', '有点累', '安静', '想听你说话'] },
        { id: 'sg_work', name: '忙碌', weight: 1, items: ['在忙', '开会中', '写东西', '加班'] }
      ],
      statusNextAt: 0,
      messages: [],
      moments: [],
      novel: {
        title: '写给我们的第七个夜里',
        blocks: [
          { id: uid('blk'), author: 'char', text: '窗外的雨下到一半就停了。他把没说完的话折进纸里，推到桌子中央，说：“你先看，不急着回答。”' }
        ],
        updatedAt: now
      },
      reading: {
        books: [],
        book: 0,
        chapter: 0,
        page: 0,
        notes: []
      },
      watch: { items: [], current: -1, comments: [], pendingSid: '' },
      music: {
        mode: 'quick',
        queue: [],
        current: -1,
        cookie: '',
        apiBase: 'http://localhost:3000',
        user: null,
        playing: false
      },
      stickers: [],
      letters: [
        {
          id: uid('lt'), from: 'char', subject: '写给今天的你',
          body: '见字如面。\n\n今天路过那家你喜欢的店，橱窗里换了一盏很暖的灯。我站了一会儿，想如果你在，大概会拉着我进去看很久。\n\n不用急着回信。我只是想让你知道，今天也有人把你放在心上。',
          ts: now - 1000 * 60 * 60 * 5, read: false
        }
      ],
      divination: { history: [] },
      games: {
        gomoku: { wins: 0, losses: 0, draws: 0 },
        rps: { wins: 0, losses: 0, draws: 0 },
        guess: { wins: 0, losses: 0 },
        memory: { best: 0, plays: 0 }
      },
      charStatuses: {},
      period: { cycles: [], cycleLen: 28, periodLen: 5 },
      surveys: [],
      moods: {},
      moodMonth: '',
      unreadChats: {},
      recent: {},
      unreadMoments: 0,
      createdAt: now
    };
  }

  function loadState() {
    let raw = null;
    try {
      const s = localStorage.getItem(LS_KEY);
      if (s) raw = JSON.parse(s);
    } catch (e) {
      raw = null;
    }
    const d = createDefaults();
    if (!raw || typeof raw !== 'object') return d;
    const st = {
      version: 1,
      profile: Object.assign({}, d.profile, raw.profile || {}),
      settings: Object.assign({}, d.settings, raw.settings || {}),
      cards: Array.isArray(raw.cards) ? raw.cards.filter(function (c) { return c && typeof c.text === 'string'; })
        .map(function (c) {
          return {
            id: c.id || uid('card'),
            scene: c.scene && SCENES.some(function (s) { return s.key === c.scene; }) ? c.scene : 'chat',
            text: c.text,
            status: typeof c.status === 'string' ? c.status : '',
            groupId: typeof c.groupId === 'string' ? c.groupId : '',
            used: c.used || 0,
            createdAt: c.createdAt || Date.now()
          };
        }) : d.cards,
      contacts: Array.isArray(raw.contacts) ? raw.contacts : null,
      activeContact: raw.activeContact || '',
      messages: Array.isArray(raw.messages) ? raw.messages : d.messages,
      moments: Array.isArray(raw.moments) ? raw.moments : d.moments,
      novel: Object.assign({}, d.novel, raw.novel || {}),
      reading: Object.assign({}, d.reading, raw.reading || {}),
      watch: Object.assign({}, d.watch, raw.watch || {}),
      music: Object.assign({}, d.music, raw.music || {}),
      stickers: Array.isArray(raw.stickers) ? raw.stickers : [],
      letters: Array.isArray(raw.letters) ? raw.letters : d.letters,
      cardGroups: Array.isArray(raw.cardGroups) ? raw.cardGroups : [],
      avatars: Array.isArray(raw.avatars) ? raw.avatars : [],
      bgLibrary: Array.isArray(raw.bgLibrary) ? raw.bgLibrary : [],
      voiceClips: Array.isArray(raw.voiceClips) ? raw.voiceClips : [],
      emojiLibrary: Array.isArray(raw.emojiLibrary) ? raw.emojiLibrary : d.emojiLibrary,
      statusGroups: Array.isArray(raw.statusGroups) ? raw.statusGroups : d.statusGroups,
      statusNextAt: Number(raw.statusNextAt) || 0,
      lastActiveAt: Number(raw.lastActiveAt) || Date.now(),
      divination: Object.assign({ history: [] }, raw.divination || {}),
      games: Object.assign({}, d.games, raw.games || {}),
      charStatuses: raw.charStatuses && typeof raw.charStatuses === 'object' ? raw.charStatuses : {},
      period: Object.assign({}, d.period, raw.period || {}),
      surveys: Array.isArray(raw.surveys) ? raw.surveys : [],
      moods: raw.moods && typeof raw.moods === 'object' ? raw.moods : {},
      moodMonth: raw.moodMonth || '',
      unreadChats: raw.unreadChats && typeof raw.unreadChats === 'object' ? raw.unreadChats : {},
      recent: raw.recent && typeof raw.recent === 'object' ? raw.recent : {},
      unreadMoments: raw.unreadMoments || 0,
      createdAt: raw.createdAt || Date.now()
    };
    normalizeState(st);
    return st;
  }

  function normalizeState(st) {
    if (!Array.isArray(st.stickers)) st.stickers = [];
    if (!Array.isArray(st.letters)) st.letters = [];
    if (!st.divination || typeof st.divination !== 'object') st.divination = { history: [] };
    if (!Array.isArray(st.divination.history)) st.divination.history = [];
    if (!st.games || typeof st.games !== 'object') st.games = { gomoku: { wins: 0, losses: 0, draws: 0 } };
    if (!st.games.gomoku || typeof st.games.gomoku !== 'object') {
      st.games.gomoku = { wins: 0, losses: 0, draws: 0 };
    }
    if (!st.games.rps || typeof st.games.rps !== 'object') st.games.rps = { wins: 0, losses: 0, draws: 0 };
    if (!st.games.guess || typeof st.games.guess !== 'object') st.games.guess = { wins: 0, losses: 0 };
    if (!st.games.memory || typeof st.games.memory !== 'object') st.games.memory = { best: 0, plays: 0 };
    if (!st.charStatuses || typeof st.charStatuses !== 'object') st.charStatuses = {};
    if (!st.period || typeof st.period !== 'object') st.period = { cycles: [], cycleLen: 28, periodLen: 5 };
    if (!Array.isArray(st.period.cycles)) st.period.cycles = [];
    if (!st.period.cycleLen) st.period.cycleLen = 28;
    if (!st.period.periodLen) st.period.periodLen = 5;
    if (!Array.isArray(st.surveys)) st.surveys = [];
    if (!st.moods || typeof st.moods !== 'object') st.moods = {};
    if (typeof st.moodMonth !== 'string') st.moodMonth = '';
    if (st.settings.readMin == null) st.settings.readMin = 0.8;
    if (st.settings.readMax == null) st.settings.readMax = 2.2;
    if (st.settings.readMin > 120) st.settings.readMin = 120;
    if (st.settings.readMax > 120) st.settings.readMax = 120;
    if (st.settings.readMin < 0.1) st.settings.readMin = 0.1;
    if (st.settings.readMax < st.settings.readMin) st.settings.readMax = st.settings.readMin;
    if (!st.unreadChats || typeof st.unreadChats !== 'object') st.unreadChats = {};
    if (st.profile.momentsCover == null) st.profile.momentsCover = '';
    if (st.profile.userSignImg == null) st.profile.userSignImg = '';
    if (st.profile.userBg == null) st.profile.userBg = '';
    if (st.settings.steal == null) st.settings.steal = true;
    if (st.settings.stealChance == null) st.settings.stealChance = 22;
    st.settings.stealChance = Math.max(0, Math.min(100, Number(st.settings.stealChance) || 0));
    if (st.settings.proactive == null) st.settings.proactive = true;
    if (st.settings.offlineMakeup == null) st.settings.offlineMakeup = true;
    if (st.settings.offlineChance == null) st.settings.offlineChance = 25;
    st.settings.offlineChance = Math.max(0, Math.min(100, Number(st.settings.offlineChance) || 0));
    if (st.settings.autoCall == null) st.settings.autoCall = true;
    if (st.settings.callChance == null) st.settings.callChance = 25;
    st.settings.callChance = Math.max(0, Math.min(100, Number(st.settings.callChance) || 0));
    if (st.settings.readReceipt == null) st.settings.readReceipt = true;
    if (st.settings.readNoReply == null) st.settings.readNoReply = false;
    if (st.settings.readNoReplyChance == null) st.settings.readNoReplyChance = 30;
    st.settings.readNoReplyChance = Math.max(0, Math.min(100, Number(st.settings.readNoReplyChance) || 0));
    if (st.settings.emojiMix == null) st.settings.emojiMix = true;
    if (st.settings.notify == null) st.settings.notify = false;
    if (st.settings.voiceClips == null) st.settings.voiceClips = true;
    if (st.settings.chatBg == null) st.settings.chatBg = '';
    if (st.settings.callBg == null) st.settings.callBg = '';
    // 连发间隔改为 5–30 分钟；旧版按秒保存的数据自动迁移
    if (st.settings.gapMin == null || st.settings.gapMax == null || Number(st.settings.gapMax) < 5) {
      st.settings.gapMin = 5;
      st.settings.gapMax = 30;
    }
    st.settings.gapMin = Math.max(5, Math.min(30, Number(st.settings.gapMin) || 5));
    st.settings.gapMax = Math.max(5, Math.min(30, Number(st.settings.gapMax) || 30));
    if (st.settings.gapMax < st.settings.gapMin) st.settings.gapMax = st.settings.gapMin;
    if (!Array.isArray(st.cardGroups)) st.cardGroups = [];
    if (!Array.isArray(st.avatars)) st.avatars = [];
    if (!Array.isArray(st.bgLibrary)) st.bgLibrary = [];
    if (!Array.isArray(st.voiceClips)) st.voiceClips = [];
    if (!Array.isArray(st.emojiLibrary)) {
      st.emojiLibrary = ['😊', '🥰', '😘', '😳', '🥺', '😭', '😴', '🤔', '😤', '🙃', '😌', '😏',
        '🌙', '🌸', '✨', '💫', '❤️', '💗', '💞', '🫶', '🎧', '📺', '🍵', '🧸'];
    }
    st.emojiLibrary = st.emojiLibrary.filter(function (e) { return typeof e === 'string' && e.trim(); });
    if (!Array.isArray(st.statusGroups)) st.statusGroups = [];
    st.statusGroups = st.statusGroups.filter(function (g) {
      return g && typeof g === 'object' && typeof g.name === 'string' && g.name.trim();
    }).map(function (g) {
      return {
        id: g.id || uid('sg'),
        name: g.name.trim(),
        weight: Math.max(1, Math.min(99, Number(g.weight) || 1)),
        items: (Array.isArray(g.items) ? g.items : []).map(function (x) { return String(x || '').trim(); }).filter(Boolean)
      };
    });
    if (!st.statusGroups.length) {
      st.statusGroups = [
        { id: 'sg_daily', name: '日常', weight: 3, items: ['在线', '刚睡醒', '在想你', '路上', '准备睡了'] },
        { id: 'sg_mood', name: '心情', weight: 2, items: ['心情不错', '有点累', '安静', '想听你说话'] },
        { id: 'sg_work', name: '忙碌', weight: 1, items: ['在忙', '开会中', '写东西', '加班'] }
      ];
    }
    st.statusNextAt = Number(st.statusNextAt) || 0;
    if (st.lastActiveAt == null) st.lastActiveAt = Date.now();

    // 首次进入不创建测试梦角；旧数据保留用户已有联系人
    if (!Array.isArray(st.contacts)) st.contacts = [];
    st.contacts = st.contacts.filter(function (c) { return c && typeof c === 'object'; }).map(function (c, i) {
      return {
        id: c.id || uid('ct'),
        name: c.name || ('梦角 ' + (i + 1)),
        sign: c.sign || '',
        avatar: c.avatar || '',
        emoji: c.emoji || '🌙',
        blocked: !!c.blocked,
        bg: c.bg || ''
      };
    });

    if (st.contacts.length) {
      if (!st.activeContact || !st.contacts.some(function (c) { return c.id === st.activeContact; })) {
        st.activeContact = st.contacts[0].id;
      }
    } else {
      st.activeContact = '';
    }

    // 旧版本把拉黑存在全局：迁移到当前梦角，避免“拉黑一个等于拉黑全部”
    if (typeof st.blocked === 'boolean') {
      const cur = st.contacts.find(function (c) { return c.id === st.activeContact; });
      if (cur && st.blocked) cur.blocked = true;
      delete st.blocked;
    }

    // 分组数据兼容：丢掉空名字、补 id
    st.cardGroups = st.cardGroups.filter(function (g) { return g && typeof g.name === 'string' && g.name.trim(); })
      .map(function (g) {
        return {
          id: g.id || uid('cg'),
          scene: g.scene && SCENES.some(function (s) { return s.key === g.scene; }) ? g.scene : 'chat',
          name: g.name.trim()
        };
      });
    const validGroup = {};
    st.cardGroups.forEach(function (g) { validGroup[g.id] = true; });
    st.cards.forEach(function (c) {
      if (c.groupId && !validGroup[c.groupId]) c.groupId = '';
    });

    if (!st.contacts.length) {
      st.activeContact = '';
    } else if (!st.activeContact || !st.contacts.some(function (c) { return c.id === st.activeContact; })) {
      st.activeContact = st.contacts[0].id;
    }

    st.messages.forEach(function (m) {
      if (!m) return;
      if (!m.charId) m.charId = st.activeContact;
    });

    syncProfileFromContact(st);
  }

  function syncProfileFromContact(st) {
    if (!st.contacts || !st.contacts.length) return;
    const c = st.contacts.find(function (x) { return x.id === st.activeContact; }) || st.contacts[0];
    if (!c) return;
    st.profile.char = c.name;
    st.profile.charSign = c.sign || '';
    st.profile.avatarChar = c.avatar || '';
    st.profile.charEmoji = c.emoji || '🌙';
  }

  function activeContact() {
    const st = state;
    if (!st.contacts || !st.contacts.length) return null;
    return st.contacts.find(function (c) { return c.id === st.activeContact; }) || st.contacts[0];
  }

  function setActiveContact(id) {
    if (!id || !state.contacts.some(function (c) { return c.id === id; })) return false;
    state.activeContact = id;
    syncProfileFromContact(state);
    if (state.unreadChats) state.unreadChats[id] = 0;
    flushSave();
    emit('contact', id);
    return true;
  }

  function updateActiveContact(patch) {
    const c = activeContact();
    if (!c) return;
    if (patch.name != null) c.name = patch.name;
    if (patch.sign != null) c.sign = patch.sign;
    if (patch.avatar != null) c.avatar = patch.avatar;
    if (patch.emoji != null) c.emoji = patch.emoji;
    if (patch.blocked != null) c.blocked = !!patch.blocked;
    if (patch.bg != null) c.bg = patch.bg;
    syncProfileFromContact(state);
    save();
  }

  function isBlocked(cid) {
    const id = cid || state.activeContact;
    const c = (state.contacts || []).find(function (x) { return x.id === id; });
    return !!(c && c.blocked);
  }

  function setBlocked(cid, val) {
    const id = cid || state.activeContact;
    const c = (state.contacts || []).find(function (x) { return x.id === id; });
    if (!c) return;
    c.blocked = !!val;
    flushSave();
    emit('contact', id);
  }

  function contactBg(cid) {
    const id = cid || state.activeContact;
    const c = (state.contacts || []).find(function (x) { return x.id === id; });
    return (c && c.bg) || '';
  }

  function saveContacts() {
    flushSave();
  }

  const state = loadState();

  /* ---------------- 保存 ---------------- */
  let saveTimer = null;
  let quotaWarned = false;

  function flushSave() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(state));
    } catch (e) {
      if (!quotaWarned) {
        quotaWarned = true;
        toast('浏览器存储空间不足，图片可能没保存。可以导出备份后清理旧内容。', 3800);
      }
    }
  }

  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 140);
  }

  function resetAll() {
    try { localStorage.removeItem(LS_KEY); } catch (e) { /* ignore */ }
    const d = createDefaults();
    Object.keys(state).forEach(function (k) { delete state[k]; });
    Object.assign(state, d);
    quotaWarned = false;
    flushSave();
    emit('reset');
  }

  window.addEventListener('beforeunload', function () {
    state.lastActiveAt = Date.now();
    flushSave();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      state.lastActiveAt = Date.now();
      flushSave();
    }
  });

  /* ---------------- 事件 ---------------- */
  const listeners = {};
  function on(evt, fn) {
    (listeners[evt] || (listeners[evt] = [])).push(fn);
  }
  function emit(evt, payload) {
    (listeners[evt] || []).forEach(function (fn) {
      try { fn(payload); } catch (e) { console.warn(e); }
    });
  }

  /* ---------------- 字卡 ---------------- */
  function sceneName(key) {
    const s = SCENES.find(function (x) { return x.key === key; });
    return s ? s.name : '聊天';
  }

  function renderVars(text, extra) {
    const vars = Object.assign({
      char: state.profile.char,
      user: state.profile.user,
      title: (state.reading.books[state.reading.book] || {}).title || state.novel.title || '这一刻'
    }, extra || {});
    return String(text || '').replace(/\{\{\s*(\w+)\s*\}\}/g, function (m, k) {
      return vars[k] != null ? vars[k] : m;
    });
  }

  function cardPool(scene) {
    const all = state.cards.filter(function (c) { return c.text && c.text.trim(); });
    let pool = all.filter(function (c) { return c.scene === scene; });
    if (!pool.length) pool = all.filter(function (c) { return c.scene === 'universal'; });
    if (!pool.length) pool = all;
    return pool;
  }

  function pickCard(scene, extraVars) {
    const pool = cardPool(scene);
    if (!pool.length) return { text: '……', id: '', scene: scene };
    const recent = (state.recent[scene] || []).slice(0, Math.min(3, Math.max(0, pool.length - 1)));
    let candidates = pool.filter(function (c) { return recent.indexOf(c.id) === -1; });
    if (!candidates.length) candidates = pool;

    let total = 0;
    const weights = candidates.map(function (c) {
      const w = 1 / (1 + (c.used || 0) * 0.55);
      total += w;
      return w;
    });
    let r = Math.random() * total;
    let chosen = candidates[candidates.length - 1];
    for (let i = 0; i < candidates.length; i++) {
      r -= weights[i];
      if (r <= 0) { chosen = candidates[i]; break; }
    }
    chosen.used = (chosen.used || 0) + 1;
    state.recent[scene] = [chosen.id].concat(state.recent[scene] || []).slice(0, 4);
    save();
    return chosen;
  }

  /* ---------------- 头像 ---------------- */
  function avatar(kind, size) {
    const isChar = kind === 'char';
    const src = isChar ? state.profile.avatarChar : state.profile.avatarUser;
    const emoji = isChar ? (state.profile.charEmoji || '🌙') : (state.profile.userEmoji || '🌸');
    const cls = 'avatar ' + (isChar ? 'char' : 'user') + (size ? ' ' + size : '');
    return '<span class="' + cls + '">' + (src
      ? '<img src="' + esc(src) + '" alt="" draggable="false">'
      : esc(emoji)) + '</span>';
  }

  /* ---------------- 时间 ---------------- */
  const WEEK = ['日', '一', '二', '三', '四', '五', '六'];

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  function fmtClock(ms) {
    const total = Math.max(0, Math.round(ms / 1000));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return pad2(m) + ':' + pad2(s);
  }

  function isSameDay(a, b) {
    const da = new Date(a), db = new Date(b);
    return da.getFullYear() === db.getFullYear() && da.getMonth() === db.getMonth() && da.getDate() === db.getDate();
  }

  function dayDiff(ts) {
    const a = new Date(ts); a.setHours(0, 0, 0, 0);
    const b = new Date(); b.setHours(0, 0, 0, 0);
    return Math.round((b - a) / 86400000);
  }

  function fmtListTime(ts) {
    if (!ts) return '';
    const now = new Date();
    const d = new Date(ts);
    if (isSameDay(ts, now.getTime())) return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    const diff = dayDiff(ts);
    if (diff === 1) return '昨天';
    if (diff > 1 && diff < 7) return '星期' + WEEK[d.getDay()];
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  function fmtDivider(ts) {
    const d = new Date(ts);
    const hm = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    if (isSameDay(ts, Date.now())) return hm;
    const diff = dayDiff(ts);
    if (diff === 1) return '昨天 ' + hm;
    if (diff > 1 && diff < 7) return '星期' + WEEK[d.getDay()] + ' ' + hm;
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + hm;
  }

  function fmtMomentTime(ts) {
    const diff = dayDiff(ts);
    const d = new Date(ts);
    const hm = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    if (diff === 0) {
      const mins = Math.floor((Date.now() - ts) / 60000);
      if (mins < 1) return '刚刚';
      if (mins < 60) return mins + ' 分钟前';
      return '今天 ' + hm;
    }
    if (diff === 1) return '昨天 ' + hm;
    if (diff < 7) return WEEK[d.getDay()] + '天前 ' + hm;
    if (d.getFullYear() === new Date().getFullYear()) return (d.getMonth() + 1) + '月' + d.getDate() + '日';
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  /* ---------------- Toast ---------------- */
  function toast(msg, ms) {
    const wrap = $('#toastWrap');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(function () {
      el.style.transition = 'opacity .2s, transform .2s';
      el.style.opacity = '0';
      el.style.transform = 'translateY(-4px)';
      setTimeout(function () { el.remove(); }, 220);
    }, ms || 2100);
  }

  /* ---------------- 弹窗 ---------------- */
  let modalDepth = 0;

  function closeModal() {
    const root = $('#modalRoot');
    if (!root) return;
    const masks = $$('.modal-mask', root);
    if (!masks.length) return;
    masks[masks.length - 1].remove();
    modalDepth = Math.max(0, modalDepth - 1);
  }

  function openModal(opts) {
    const root = $('#modalRoot');
    if (!root) return null;
    const o = opts || {};
    const mask = document.createElement('div');
    mask.className = 'modal-mask' + (o.sheet ? ' sheet-mask' : '');
    const card = document.createElement('div');
    card.className = 'modal-card' + (o.sheet ? ' sheet' : '');
    if (o.width) card.style.maxWidth = o.width + 'px';

    let html = '';
    if (o.title !== null) {
      html += '<div class="modal-head"><div class="modal-title">' + esc(o.title || '') + '</div>' +
        '<button class="modal-close" type="button" aria-label="关闭">✕</button></div>';
    }
    html += '<div class="modal-body">' + (o.body || '') + '</div>';
    if (o.actions && o.actions.length) {
      html += '<div class="modal-foot">' + o.actions.map(function (a, i) {
        const cls = a.kind === 'primary' ? 'primary-btn' : (a.kind === 'danger' ? 'danger-btn' : 'ghost-btn');
        return '<button type="button" class="' + cls + '" data-mact="' + i + '">' + esc(a.label) + '</button>';
      }).join('') + '</div>';
    }
    card.innerHTML = html;
    mask.appendChild(card);
    root.appendChild(mask);
    modalDepth++;

    function close() {
      if (!mask.parentNode) return;
      mask.remove();
      modalDepth = Math.max(0, modalDepth - 1);
      if (typeof o.onClose === 'function') o.onClose();
    }

    mask.addEventListener('click', function (e) {
      if (e.target === mask && o.dismissible !== false) close();
    });
    const closeBtn = $('.modal-close', card);
    if (closeBtn) closeBtn.addEventListener('click', close);
    if (o.actions) {
      $$('[data-mact]', card).forEach(function (btn) {
        btn.addEventListener('click', function () {
          const a = o.actions[Number(btn.dataset.mact)];
          if (!a) return;
          if (typeof a.onClick === 'function') {
            const result = a.onClick(card, close);
            if (result === false) return;
          }
          if (a.close !== false) close();
        });
      });
    }
    if (typeof o.onOpen === 'function') o.onOpen(card, close);
    setTimeout(function () {
      const auto = $('[data-autofocus]', card) || $('input, textarea, select', card);
      if (auto) { try { auto.focus(); } catch (e) { /* ignore */ } }
    }, 80);
    return { mask: mask, card: card, close: close };
  }

  function confirmDialog(opts) {
    const o = typeof opts === 'string' ? { text: opts } : (opts || {});
    return openModal({
      title: o.title || '确认一下',
      body: '<p style="margin:2px 0 4px;color:#555;line-height:1.7">' + esc(o.text || '确定要这样做吗？') + '</p>',
      actions: [
        { label: '取消', kind: 'ghost' },
        {
          label: o.yes || '确定', kind: o.danger === false ? 'primary' : 'danger',
          onClick: function () { if (typeof o.onYes === 'function') o.onYes(); }
        }
      ]
    });
  }

  function sheet(items) {
    const body = '<div class="sheet-list" style="margin:-4px -16px 0">' + items.map(function (it, i) {
      return '<button class="sheet-item' + (it.danger ? ' danger' : '') + '" type="button" data-sheet="' + i + '">' +
        '<span>' + esc(it.label) + '</span>' + (it.sub ? '<small>' + esc(it.sub) + '</small>' : '') + '</button>';
    }).join('') + '</div>' +
      '<button class="sheet-cancel" type="button" data-sheet-cancel>取消</button>';
    const m = openModal({ title: null, body: body, sheet: true });
    if (!m) return;
    $$('[data-sheet]', m.card).forEach(function (btn) {
      btn.addEventListener('click', function () {
        const it = items[Number(btn.dataset.sheet)];
        m.close();
        setTimeout(function () { if (it && it.onClick) it.onClick(); }, 30);
      });
    });
    const cancel = $('[data-sheet-cancel]', m.card);
    if (cancel) cancel.addEventListener('click', m.close);
    return m;
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeModal();
  });

  /* ---------------- 图片 ---------------- */
  function compressImage(file, maxSize, quality) {
    maxSize = maxSize || 880;
    quality = quality || 0.74;
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) { reject(new Error('不是图片')); return; }
      const reader = new FileReader();
      reader.onerror = function () { reject(new Error('读取失败')); };
      reader.onload = function () {
        const img = new Image();
        img.onerror = function () { reject(new Error('图片解析失败')); };
        img.onload = function () {
          let w = img.naturalWidth, h = img.naturalHeight;
          const scale = Math.min(1, maxSize / Math.max(w, h));
          w = Math.round(w * scale); h = Math.round(h * scale);
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          let type = 'image/jpeg';
          if (/png/i.test(file.type) && file.size < 400 * 1024) type = 'image/png';
          resolve(canvas.toDataURL(type, quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function lightbox(src) {
    const box = $('#lightbox');
    if (!box) return;
    const img = $('img', box);
    img.src = src;
    box.hidden = false;
  }

  function download(filename, content, mime) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function readTextFile(file) {
    return file.arrayBuffer().then(function (buf) {
      try {
        return new TextDecoder('utf-8', { fatal: true }).decode(buf);
      } catch (e) {
        try {
          return new TextDecoder('gbk').decode(buf);
        } catch (e2) {
          return new TextDecoder('utf-8').decode(buf);
        }
      }
    });
  }

  function scrollToBottom(el, smooth) {
    if (!el) return;
    requestAnimationFrame(function () {
      el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    });
  }

  function fmtCount(n) {
    if (n >= 10000) return (n / 10000).toFixed(1) + ' 万';
    return String(n);
  }

  /* ---------------- 系统通知 ---------------- */
  function canNotify() {
    return typeof Notification !== 'undefined' && Notification.permission === 'granted';
  }

  function requestNotify() {
    if (typeof Notification === 'undefined') {
      toast('这个浏览器不支持系统通知');
      return Promise.resolve('unsupported');
    }
    if (Notification.permission === 'granted') return Promise.resolve('granted');
    if (Notification.permission === 'denied') return Promise.resolve('denied');
    return Notification.requestPermission().then(function (p) {
      if (p === 'granted') state.settings.notify = true;
      flushSave();
      emit('settings');
      return p;
    }).catch(function () { return 'denied'; });
  }

  function notify(title, body, tag) {
    if (!state.settings.notify) return false;
    if (document.visibilityState === 'visible') return false;
    if (!canNotify()) return false;
    const opts = {
      body: body || '',
      tag: tag || ('zmk-' + Date.now()),
      icon: state.profile.avatarChar || state.profile.avatarUser || '',
      badge: state.profile.avatarChar || '',
      silent: false,
      data: { url: location.href }
    };
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.ready) {
        navigator.serviceWorker.ready.then(function (reg) {
          try { reg.showNotification(title, opts); } catch (e) { /* ignore */ }
        }).catch(function () { /* ignore */ });
      } else {
        new Notification(title, opts);
      }
      return true;
    } catch (e) {
      try { new Notification(title, opts); return true; } catch (e2) { return false; }
    }
  }

  /* ---------------- 字卡分组 ---------------- */
  function groupsOf(scene) {
    return (state.cardGroups || []).filter(function (g) { return g.scene === scene; });
  }

  function groupName(id) {
    const g = (state.cardGroups || []).find(function (x) { return x.id === id; });
    return g ? g.name : '未分组';
  }

  /* ---------------- 状态栏时间 ---------------- */
  function tickClock() {
    const el = $('#sbTime');
    if (!el) return;
    const d = new Date();
    el.textContent = d.getHours() + ':' + pad2(d.getMinutes());
  }
  tickClock();
  setInterval(tickClock, 20000);

  /* ---------------- 暴露 ---------------- */
  window.ZMK = {
    state: state,
    SCENES: SCENES,
    SAMPLE_CARDS: SAMPLE_CARDS,
    $: $, $$: $$, esc: esc, uid: uid, sleep: sleep,
    rand: rand, randInt: randInt, pick: pick, clamp: clamp, shuffle: shuffle,
    debounce: debounce,
    save: save, flushSave: flushSave, resetAll: resetAll,
    activeContact: activeContact, setActiveContact: setActiveContact, updateActiveContact: updateActiveContact,
    syncProfileFromContact: syncProfileFromContact, saveContacts: saveContacts,
    isBlocked: isBlocked, setBlocked: setBlocked, contactBg: contactBg,
    on: on, emit: emit,
    sceneName: sceneName, renderVars: renderVars,
    cardPool: cardPool, pickCard: pickCard,
    groupsOf: groupsOf, groupName: groupName,
    avatar: avatar,
    notify: notify, requestNotify: requestNotify, canNotify: canNotify,
    fmtClock: fmtClock, fmtListTime: fmtListTime, fmtDivider: fmtDivider, fmtMomentTime: fmtMomentTime,
    toast: toast,
    openModal: openModal, closeModal: closeModal, confirm: confirmDialog, sheet: sheet,
    compressImage: compressImage, lightbox: lightbox, download: download,
    readTextFile: readTextFile, scrollToBottom: scrollToBottom, fmtCount: fmtCount
  };
})();
