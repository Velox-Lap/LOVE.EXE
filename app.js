/* LOVE.EXE — interactive retro desktop gift
 * Personalize the MEMORY_ITEMS and timeline copy below before publishing.
 */
(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const bootScreen = $('#bootScreen');
  const desktop = $('#desktop');
  const bootProgress = $('#bootProgress');
  const bootStatus = $('#bootStatus');
  const bootEnter = $('#bootEnter');
  const windowLayer = $('#windowLayer');
  const template = $('#windowTemplate');
  const startMenu = $('#startMenu');
  const taskbarApps = $('#taskbarApps');
  const toastRegion = $('#toastRegion');

  // Owner tools are hidden from visitors unless the address ends with ?owner=1.
  // This avoids accidental edits; it is not access control.
  const OWNER_MODE = new URLSearchParams(window.location.search).get('owner') === '1';
  const OWNER_APPS = ['settings', 'creator'];
  const isAppAvailable = (appId) => OWNER_MODE || !OWNER_APPS.includes(appId);
  if (!OWNER_MODE) {
    OWNER_APPS.forEach((appId) => $$(`[data-open="${appId}"], [data-command-app="${appId}"]`).forEach((button) => button.remove()));
  }

  // Time capsule: opens at midnight, Bangkok time. The text is visible in the source code.
  const CAPSULE_OPENS_AT = new Date('2027-07-31T00:00:00+07:00');
  const CAPSULE_TEXT = 'ครบหนึ่งปีแล้วนะ ขอบคุณที่ยังอยู่ในเรื่องราวนี้ด้วยกัน';

  const APP_META = {
    memories: { title: 'Memory Archive', icon: '▰', width: 690, height: 545 },
    timeline: { title: 'Our Timeline', icon: '▦', width: 620, height: 555 },
    letters: { title: 'Letters for You', icon: '✉', width: 650, height: 590 },
    terminal: { title: 'Terminal', icon: '>_', width: 650, height: 470 },
    arcade: { title: 'Signal Match', icon: '✣', width: 590, height: 565 },
    music: { title: 'Little Soundtrack', icon: '♫', width: 590, height: 570 },
    lab: { title: 'Tech Lab', icon: '⌬', width: 680, height: 590 },
    secret: { title: 'Secret.exe', icon: '✦', width: 560, height: 560 },
    settings: { title: 'System Settings', icon: '⚙', width: 680, height: 650 },
    creator: { title: 'Creator Studio', icon: '✎', width: 760, height: 680 }
  };

  const MEMORY_ITEMS = {
    first: {
      title: 'The First Chapter',
      text: 'ช่วงแรกที่เราได้รู้จักกันในวันแรกของ ม.4 จุดเริ่มต้นของเรื่องราวทั้งหมด',
      art: '☼'
    },
    little: {
      title: 'Little Moments',
      text: 'เรื่องเล็ก ๆ ในวันธรรมดา ที่พอนึกย้อนกลับไปแล้วกลายเป็นวันที่น่าจดจำ',
      art: '✿'
    },
    future: {
      title: 'To Be Continued',
      text: 'ยังมีสถานที่ เพลง เกม และประสบการณ์อีกมากมายที่รอให้เราเพิ่มลงในคลังความทรงจำ',
      art: '✧'
    }
  };

  const SETTINGS_KEY = 'love-exe-settings-v2';
  const DEFAULT_SETTINGS = {
    partnerName: 'SPECIAL USER',
    ownerName: 'VELOX',
    headline: 'A little world for you.',
    intro: 'Some memories are better kept in their own little universe.',
    quote: 'You make ordinary days feel like saved favorites.',
    birthdayDate: '29 DECEMBER',
    birthdayTitle: 'HAPPY BIRTHDAY, [NAME]!',
    birthdayMessage: 'ขอให้ปีนี้เต็มไปด้วยวันที่ดี สิ่งที่อยากลอง และโอกาสใหม่ ๆ ขอบคุณที่เข้ามาเป็นส่วนหนึ่งในเรื่องราวนี้นะ',
    theme: 'rose',
    reduceMotion: false
  };
  const STORY_KEY = 'love-exe-story-v1';
  const DEFAULT_STORY = {
    timeline: [
      { id: 'first-hello', date: 'THE BEGINNING · M.4', title: 'First hello', body: 'วันแรกที่ได้พบกันในช่วงเริ่มต้น ม.4 — จุดเริ่มต้นของเรื่องราวที่ตอนนั้นยังไม่รู้ว่าจะสำคัญแค่ไหน', tag: 'CHAPTER 001', symbol: '✦' },
      { id: 'new-chapter', date: '31 JULY 2026', title: 'A new chapter begins', body: 'วันที่เราเริ่มต้นความสัมพันธ์ — 31 กรกฎาคม 2026', tag: 'CHAPTER 002', symbol: '♡' },
      { id: 'next-save-point', date: 'NEXT SAVE POINT', title: 'Something wonderful', body: 'บทต่อไปยังเขียนไม่เสร็จ และนั่นเป็นเรื่องดี', tag: 'COMING SOON', symbol: '＋' }
    ],
    memories: [
      { id: 'first', title: 'The First Chapter', text: 'ช่วงแรกที่เราได้รู้จักกันในวันแรกของ ม.4 จุดเริ่มต้นของเรื่องราวทั้งหมด', art: '☼', tag: 'THE BEGINNING' },
      { id: 'little', title: 'Little Moments', text: 'เรื่องเล็ก ๆ ในวันธรรมดา ที่พอนึกย้อนกลับไปแล้วกลายเป็นวันที่น่าจดจำ', art: '✿', tag: 'EVERYDAY MAGIC' },
      { id: 'future', title: 'To Be Continued', text: 'ยังมีสถานที่ เพลง เกม และประสบการณ์อีกมากมายที่รอให้เราเพิ่มลงในคลังความทรงจำ', art: '✧', tag: 'UPCOMING MEMORIES' }
    ],
    letter: {
      heading: 'ถึงเธอ,',
      body: 'ผมทำพื้นที่เล็ก ๆ นี้ขึ้นมา เพราะอยากให้มีที่เก็บเรื่องราวของเราในรูปแบบที่เธอน่าจะชอบ\n\nมันอาจเป็นแค่เว็บไซต์หนึ่งหน้า มีโค้ด มีหน้าต่าง มีเกม และมีอะไรให้ลองกด แต่ทุกส่วนถูกสร้างขึ้นด้วยความตั้งใจ\n\nขอบคุณที่เข้ามาเป็นส่วนหนึ่งในเรื่องราวของผม ต่อจากนี้ยังมีอีกหลายอย่างที่เราเขียนเพิ่มได้',
      signature: '— from your developer ♥'
    }
  };
  const THEME_MAP = { rose: 'rose', mint: 'mint', lavender: 'lavender' };
  let currentSettings = loadSettings();
  let currentStory = loadStory();
  const memoryObjectUrls = new Set();
  const openWindows = new Map();
  let highestZ = 10;
  let activeWindow = null;
  let audioObjectUrl = null;
  let gameState = null;
  let gameTimer = null;
  let signalUnlocked = false;
  try { signalUnlocked = safeStorageGet('love-exe-signal-unlocked') === '1'; } catch { /* Session unlock starts locked when storage is disabled. */ }
  let terminalHistory = [];

  function safeStorageGet(key, fallback = '') {
    try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
  }

  function normalizeSettings(source = {}) {
    const input = source && typeof source === 'object' && !Array.isArray(source) ? source : {};
    const limits = { partnerName: 32, ownerName: 32, headline: 70, intro: 120, quote: 180, birthdayDate: 32, birthdayTitle: 90, birthdayMessage: 1200 };
    const normalized = { ...DEFAULT_SETTINGS };
    Object.entries(limits).forEach(([key, limit]) => {
      if (typeof input[key] === 'string') normalized[key] = input[key].replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, limit);
    });
    normalized.theme = THEME_MAP[input.theme] ? input.theme : DEFAULT_SETTINGS.theme;
    normalized.reduceMotion = input.reduceMotion === true;
    return normalized;
  }

  function loadSettings() {
    try { return normalizeSettings(JSON.parse(safeStorageGet(SETTINGS_KEY, '{}'))); }
    catch { return { ...DEFAULT_SETTINGS }; }
  }

  function cleanStoryText(value, limit, fallback = '') {
    const text = typeof value === 'string' ? value : fallback;
    return text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, limit);
  }

  function normalizeStory(source = {}) {
    const input = source && typeof source === 'object' && !Array.isArray(source) ? source : {};
    const usedIds = new Set();
    const normalizeId = (value, prefix, index) => {
      let id = typeof value === 'string' && /^[a-z0-9][a-z0-9_-]{0,47}$/i.test(value) ? value : `${prefix}-${index + 1}`;
      if (usedIds.has(id)) id = `${prefix}-${index + 1}-${usedIds.size}`;
      usedIds.add(id);
      return id;
    };
    const timelineSource = Array.isArray(input.timeline) ? input.timeline : DEFAULT_STORY.timeline;
    const memorySource = Array.isArray(input.memories) ? input.memories : DEFAULT_STORY.memories;
    const timeline = timelineSource.slice(0, 40).map((item, index) => {
      const value = item && typeof item === 'object' ? item : {};
      return { id: normalizeId(value.id, 'chapter', index), date: cleanStoryText(value.date, 48), title: cleanStoryText(value.title, 90, 'Untitled chapter'), body: cleanStoryText(value.body, 1800), tag: cleanStoryText(value.tag, 48, `CHAPTER ${String(index + 1).padStart(3, '0')}`), symbol: cleanStoryText(value.symbol, 4, '✦') };
    });
    const memories = memorySource.slice(0, 30).map((item, index) => {
      const value = item && typeof item === 'object' ? item : {};
      return { id: normalizeId(value.id, 'memory', index), title: cleanStoryText(value.title, 90, 'Untitled memory'), text: cleanStoryText(value.text, 1800), art: cleanStoryText(value.art, 4, '✧'), tag: cleanStoryText(value.tag, 48, 'MEMORY') };
    });
    const letter = input.letter && typeof input.letter === 'object' && !Array.isArray(input.letter) ? input.letter : DEFAULT_STORY.letter;
    return { timeline, memories, letter: { heading: cleanStoryText(letter.heading, 90, DEFAULT_STORY.letter.heading), body: cleanStoryText(letter.body, 6000, DEFAULT_STORY.letter.body), signature: cleanStoryText(letter.signature, 120, DEFAULT_STORY.letter.signature) } };
  }

  function loadStory() {
    try { return normalizeStory(JSON.parse(safeStorageGet(STORY_KEY, '{}'))); }
    catch { return normalizeStory(DEFAULT_STORY); }
  }

  function createStoryId(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function refreshOpenStoryApps() {
    openWindows.forEach((record, appId) => {
      if (appId === 'timeline') renderTimeline(record.element);
      else if (appId === 'memories') initializeMemories(record.element);
      else if (appId === 'letters') renderLetterContent(record.element);
    });
  }

  function saveStory(nextStory, successMessage = 'Story content saved locally.') {
    const normalized = normalizeStory(nextStory);
    try {
      localStorage.setItem(STORY_KEY, JSON.stringify(normalized));
      currentStory = normalized;
      refreshOpenStoryApps();
      showToast('STORY UPDATED', successMessage);
      return true;
    } catch {
      showToast('SAVE FAILED', 'Browser storage is unavailable or full. Export a backup and check storage.');
      return false;
    }
  }

  function saveSettings(settings) {
    currentSettings = normalizeSettings(settings);
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(currentSettings)); }
    catch { showToast('STORAGE WARNING', 'Browser storage is unavailable. Settings may not persist.'); }
    applySettings();
  }

  function applySettings() {
    const partner = currentSettings.partnerName.trim() || DEFAULT_SETTINGS.partnerName;
    const owner = currentSettings.ownerName.trim() || DEFAULT_SETTINGS.ownerName;
    $('#desktopEyebrow').textContent = `WELCOME BACK, ${partner.toUpperCase()}`;
    $('#desktopHeadline').textContent = currentSettings.headline.trim() || DEFAULT_SETTINGS.headline;
    $('#desktopIntro').textContent = currentSettings.intro.trim() || DEFAULT_SETTINGS.intro;
    $('#topbarUser').textContent = `USER: ${partner.toUpperCase()}`;
    $('#widgetQuote').textContent = `“${currentSettings.quote.trim() || DEFAULT_SETTINGS.quote}”`;
    $('#widgetFoot').textContent = `A NOTE FROM ${owner.toUpperCase()}`;
    document.body.dataset.theme = currentSettings.theme;
    document.body.dataset.reduceMotion = String(currentSettings.reduceMotion);
  }

  function openMemoryDatabase() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) { reject(new Error('IndexedDB is not available in this browser.')); return; }
      const request = indexedDB.open('LOVE-EXE-LOCAL-DATA', 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('memories')) db.createObjectStore('memories', { keyPath: 'id', autoIncrement: true });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Could not open local database.'));
    });
  }

  function idbRequest(storeName, mode, operation) {
    return openMemoryDatabase().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const request = operation(tx.objectStore(storeName));
      let result;
      request.onsuccess = () => { result = request.result; };
      request.onerror = () => { db.close(); reject(request.error || new Error('Local data operation failed.')); };
      tx.oncomplete = () => { db.close(); resolve(result); };
      tx.onerror = () => { db.close(); reject(tx.error || new Error('Local database transaction failed.')); };
      tx.onabort = () => { db.close(); reject(tx.error || new Error('Local database transaction was aborted.')); };
    }));
  }

  function clearMemoryObjectUrls() {
    memoryObjectUrls.forEach((url) => URL.revokeObjectURL(url));
    memoryObjectUrls.clear();
  }

  // Birthday Protocol owns the opening sequence; this event reveals the desktop.
  applySettings();
  window.addEventListener('loveexe:motion-change', (event) => {
    currentSettings.reduceMotion = event.detail?.enabled === true;
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(currentSettings)); } catch { /* Preference remains active for this session. */ }
    applySettings();
  });
  window.addEventListener('loveexe:enter-desktop', () => {
    if (!desktop.hidden) return;
    const reduceMotion = document.body.dataset.reduceMotion === 'true' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    bootScreen.classList.add('boot-leaving');
    bootScreen.style.transition = reduceMotion ? 'none' : 'opacity .42s ease';
    bootScreen.style.opacity = '0';
    window.setTimeout(() => {
      bootScreen.hidden = true;
      desktop.hidden = false;
      const desktopTitle = $('#desktopHeadline');
      if (desktopTitle) { desktopTitle.setAttribute('tabindex', '-1'); desktopTitle.focus({ preventScroll: true }); }
      updateClock();
      window.setInterval(updateClock, 1000);
      showToast('SYSTEM ONLINE', 'Welcome to your little digital world.');
    }, reduceMotion ? 0 : 430);
  });

  function updateClock() {
    const now = new Date();
    const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    $('#topClock').textContent = time;
    $('#taskbarClock').textContent = time;
    const startDate = new Date('2026-07-31T00:00:00');
    const days = Math.max(0, Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - startDate) / 86400000));
    const counter = $('#daysTogether');
    if (counter) counter.textContent = `${days} DAYS`;
  }

  function showToast(title, message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    const small = document.createElement('small');
    small.textContent = title;
    const body = document.createElement('div');
    body.textContent = message;
    toast.append(small, body);
    toastRegion.append(toast);
    window.setTimeout(() => toast.remove(), 3200);
  }

  function setActive(win) {
    if (!win) return;
    activeWindow = win;
    openWindows.forEach((record) => {
      record.element.classList.toggle('window-active', record.element === win);
      if (record.element === win) record.element.style.zIndex = String(++highestZ);
    });
    $$('.taskbar-app', taskbarApps).forEach((button) => {
      button.classList.toggle('active', button.dataset.app === win.dataset.appId);
    });
  }

  function addTaskbarButton(appId) {
    const button = document.createElement('button');
    button.className = 'taskbar-app active';
    button.dataset.app = appId;
    const icon = document.createElement('b');
    icon.textContent = APP_META[appId].icon;
    const name = document.createElement('span');
    name.textContent = APP_META[appId].title;
    button.append(icon, name);
    button.addEventListener('click', () => {
      const record = openWindows.get(appId);
      if (!record) return;
      if (record.element.classList.contains('is-minimized')) {
        record.element.classList.remove('is-minimized');
        setActive(record.element);
        $('.window-titlebar', record.element)?.focus({ preventScroll: true });
      } else if (activeWindow === record.element) {
        record.element.classList.add('is-minimized');
        activeWindow = null;
        button.classList.remove('active');
      } else {
        setActive(record.element);
      }
    });
    taskbarApps.append(button);
  }

  function openApp(appId) {
    if (!APP_META[appId] || !isAppAvailable(appId)) return;
    startMenu.hidden = true;
    const existing = openWindows.get(appId);
    if (existing) {
      existing.element.classList.remove('is-minimized');
      setActive(existing.element);
      return;
    }

    const meta = APP_META[appId];
    const fragment = template.content.cloneNode(true);
    const win = $('.app-window', fragment);
    win.dataset.appId = appId;
    const titleNode = $('.window-title-text', win);
    titleNode.id = `window-title-${appId}`;
    win.setAttribute('aria-labelledby', titleNode.id);
    win.setAttribute('aria-label', `${meta.title} window`);
    win.style.width = `min(${meta.width}px, calc(100vw - 60px))`;
    win.style.height = `min(${meta.height}px, calc(100% - 54px))`;
    $('.window-app-icon', win).textContent = meta.icon;
    $('.window-title-text', win).textContent = meta.title;
    const appTemplate = $(`#app-${appId}`);
    if (appTemplate) $('.window-content', win).append(appTemplate.content.cloneNode(true));
    windowLayer.append(win);

    const record = { element: win, maximized: false, previousRect: null, returnFocus: document.activeElement }; 
    openWindows.set(appId, record);
    addTaskbarButton(appId);
    wireWindowControls(win, record);
    initializeApp(appId, win);
    setActive(win);
    win.addEventListener('pointerdown', () => setActive(win));
    const focusTarget = $('.window-content h2, .window-content h1, .window-titlebar', win);
    if (focusTarget) { if (focusTarget.tagName !== 'BUTTON' && !focusTarget.hasAttribute('tabindex')) focusTarget.setAttribute('tabindex', '-1'); focusTarget.focus({ preventScroll: true }); }
  }

  function closeApp(appId) {
    const record = openWindows.get(appId);
    if (!record) return;
    if (appId === 'arcade' && gameTimer) { window.clearInterval(gameTimer); gameTimer = null; }
    if (appId === 'memories') clearMemoryObjectUrls();
    if (appId === 'music') {
      const audio = $('audio', record.element);
      if (audio) { audio.pause(); audio.removeAttribute('src'); }
      if (audioObjectUrl) { URL.revokeObjectURL(audioObjectUrl); audioObjectUrl = null; }
    }
    record.element.remove();
    openWindows.delete(appId);
    const taskButton = $(`.taskbar-app[data-app="${appId}"]`, taskbarApps);
    if (taskButton) taskButton.remove();
    const shouldRestoreFocus = activeWindow === record.element;
    if (shouldRestoreFocus) {
      activeWindow = null;
      const next = [...openWindows.values()]
        .filter((entry) => !entry.element.classList.contains('is-minimized'))
        .sort((a, b) => Number(b.element.style.zIndex || 0) - Number(a.element.style.zIndex || 0))[0];
      if (next) { setActive(next.element); const focusTarget = $('.window-titlebar', next.element); if (focusTarget) focusTarget.focus({ preventScroll: true }); }
      else if (record.returnFocus && record.returnFocus.isConnected) record.returnFocus.focus({ preventScroll: true });
    }
  }

  function wireWindowControls(win, record) {
    const appId = win.dataset.appId;
    $('.close', win).addEventListener('click', () => closeApp(appId));
    $('.minimize', win).addEventListener('click', () => {
      win.classList.add('is-minimized');
      const button = $(`.taskbar-app[data-app="${appId}"]`, taskbarApps);
      if (button) { button.classList.remove('active'); button.focus(); }
      activeWindow = null;
    });
    $('.maximize', win).addEventListener('click', () => {
      record.maximized = !record.maximized;
      win.classList.toggle('is-maximized', record.maximized);
      $('.maximize', win).textContent = record.maximized ? '❐' : '□';
    });

    // Desktop drag. On small screens windows intentionally behave as full-screen panels.
    const bar = $('.window-titlebar', win);
    let drag = null;
    bar.addEventListener('pointerdown', (event) => {
      if (event.target.closest('button') || window.matchMedia('(max-width: 760px)').matches || record.maximized) return;
      const rect = win.getBoundingClientRect();
      drag = { x: event.clientX, y: event.clientY, left: rect.left, top: rect.top };
      bar.setPointerCapture(event.pointerId);
      setActive(win);
    });
    bar.addEventListener('pointermove', (event) => {
      if (!drag) return;
      const layerRect = windowLayer.getBoundingClientRect();
      const width = win.offsetWidth;
      const height = win.offsetHeight;
      const left = Math.max(0, Math.min(layerRect.width - width, drag.left + event.clientX - drag.x));
      const top = Math.max(0, Math.min(layerRect.height - height, drag.top + event.clientY - drag.y));
      win.style.left = `${left + width / 2}px`;
      win.style.top = `${top + height / 2}px`;
      win.style.transform = 'translate(-50%, -50%)';
    });
    const stopDrag = () => { drag = null; };
    bar.addEventListener('pointerup', stopDrag);
    bar.addEventListener('pointercancel', stopDrag);
  }

  function initializeApp(appId, win) {
    switch (appId) {
      case 'memories': initializeMemories(win); break;
      case 'timeline': initializeTimeline(win); break;
      case 'letters': initializeLetters(win); break;
      case 'terminal': initializeTerminal(win); break;
      case 'arcade': initializeArcade(win); break;
      case 'music': initializeMusic(win); break;
      case 'lab': initializeLab(win); break;
      case 'secret': initializeSecret(win); break;
      case 'settings': initializeSettings(win); break;
      case 'creator': initializeCreatorStudio(win); break;
      default: break;
    }
  }

  // A short, stable id derived from the chapter text (FNV-1a). Display only.
  function commitHash(item) {
    let hash = 0x811c9dc5;
    for (const character of `${item.id}|${item.date}|${item.title}|${item.body}`) {
      hash = Math.imul(hash ^ character.codePointAt(0), 0x01000193) >>> 0;
    }
    return hash.toString(16).padStart(8, '0').slice(0, 7);
  }

  function renderTimeline(win) {
    const list = $('#timelineList', win);
    if (!list) return;
    list.replaceChildren();
    if (!currentStory.timeline.length) {
      const empty = document.createElement('p');
      empty.className = 'creator-empty';
      empty.textContent = 'No chapters yet. Open Creator Studio to add the first one.';
      list.append(empty);
      return;
    }
    currentStory.timeline.forEach((item, index) => {
      const article = document.createElement('article'); article.className = 'timeline-item';
      const node = document.createElement('span'); node.className = 'timeline-node'; node.textContent = item.symbol || '✦';
      const date = document.createElement('div'); date.className = 'timeline-date'; date.textContent = item.date;
      const title = document.createElement('h3'); title.textContent = item.title;
      const body = document.createElement('p'); body.textContent = item.body;
      const tag = document.createElement('span'); tag.className = 'timeline-tag'; tag.textContent = item.tag;
      const commit = document.createElement('div'); commit.className = 'commit-line';
      commit.textContent = `commit ${commitHash(item)}${index === currentStory.timeline.length - 1 ? ' (HEAD -> main)' : ''}`;
      article.append(node, commit, date, title, body, tag); list.append(article);
    });
  }

  function initializeTimeline(win) { renderTimeline(win); }

  function renderMemoryStories(win) {
    const grid = $('#memoryGrid', win);
    if (!grid) return;
    grid.replaceChildren();
    currentStory.memories.forEach((memory) => {
      const card = document.createElement('button'); card.type = 'button'; card.className = 'memory-card'; card.dataset.memory = memory.id;
      const art = document.createElement('span'); art.className = 'polaroid-art art-star'; art.textContent = memory.art || '✧';
      const title = document.createElement('span'); title.className = 'memory-card-title'; title.textContent = memory.title;
      const tag = document.createElement('small'); tag.textContent = memory.tag;
      card.append(art, title, tag); grid.append(card);
    });
  }

  function renderLetterContent(win) {
    const heading = $('#letterHeading', win), body = $('#letterBody', win), signature = $('#letterSignature', win);
    if (heading) heading.textContent = currentStory.letter.heading;
    if (body) body.textContent = currentStory.letter.body;
    if (signature) signature.textContent = currentStory.letter.signature;
  }

  function showSampleMemory(win, memory) {
    const detail = $('#memory-detail-template').content.cloneNode(true);
    $('.detail-art', detail).textContent = memory.art;
    $('h3', detail).textContent = memory.title;
    $('p:not(.eyebrow)', detail).textContent = memory.text;
    const panel = $('.window-content', win);
    panel.replaceChildren(detail);
    $('.detail-close', panel).addEventListener('click', () => {
      const original = $('#app-memories').content.cloneNode(true);
      panel.replaceChildren(original);
      initializeMemories(win);
    });
  }

  function showUploadedMemory(win, item) {
    const panel = $('.window-content', win);
    const detail = document.createElement('div');
    detail.className = 'memory-detail uploaded-memory-detail';
    const image = document.createElement('img');
    const objectUrl = URL.createObjectURL(item.blob);
    memoryObjectUrls.add(objectUrl);
    image.src = objectUrl;
    image.alt = item.title;
    image.className = 'detail-image';
    const eyebrow = document.createElement('p');
    eyebrow.className = 'eyebrow';
    eyebrow.textContent = 'LOCAL PHOTO / ARCHIVE FILE';
    const title = document.createElement('h3');
    title.textContent = item.title;
    const date = document.createElement('p');
    date.textContent = `Added ${new Date(item.createdAt).toLocaleString()}`;
    const actions = document.createElement('div');
    actions.className = 'detail-actions';
    const back = document.createElement('button');
    back.className = 'pixel-button pixel-button-light';
    back.textContent = 'BACK TO ARCHIVE';
    back.addEventListener('click', () => {
      const original = $('#app-memories').content.cloneNode(true);
      panel.replaceChildren(original);
      initializeMemories(win);
    });
    const remove = document.createElement('button');
    remove.className = 'pixel-button pixel-button-danger';
    remove.textContent = 'DELETE PHOTO';
    remove.addEventListener('click', async () => {
      const confirmed = window.confirm(`Delete “${item.title}” from this browser?`);
      if (!confirmed) return;
      try {
        await idbRequest('memories', 'readwrite', (store) => store.delete(item.id));
        showToast('PHOTO DELETED', 'The local photo was removed from this browser.');
        const original = $('#app-memories').content.cloneNode(true);
        panel.replaceChildren(original);
        initializeMemories(win);
      } catch {
        showToast('DELETE FAILED', 'Could not remove this photo from local storage.');
      }
    });
    actions.append(back, remove);
    detail.append(image, eyebrow, title, date, actions);
    panel.replaceChildren(detail);
  }

  function initializeMemories(win) {
    clearMemoryObjectUrls();
    const grid = $('#memoryGrid', win);
    const fileInput = $('#memoryUpload', win);
    renderMemoryStories(win);
    $$('[data-memory]', win).forEach((button) => {
      button.addEventListener('click', () => {
        const memory = currentStory.memories.find((item) => item.id === button.dataset.memory);
        if (memory) showSampleMemory(win, memory);
      });
    });

    async function loadUploads() {
      try {
        const items = await idbRequest('memories', 'readonly', (store) => store.getAll());
        items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        items.forEach((item) => {
          const card = document.createElement('button');
          card.className = 'memory-card uploaded-memory';
          card.type = 'button';
          card.title = item.title;
          const image = document.createElement('img');
          const url = URL.createObjectURL(item.blob);
          memoryObjectUrls.add(url);
          image.src = url;
          image.alt = item.title;
          image.className = 'memory-thumb';
          const title = document.createElement('span');
          title.className = 'memory-card-title';
          title.textContent = item.title;
          const badge = document.createElement('small');
          badge.textContent = 'LOCAL PHOTO';
          card.append(image, title, badge);
          card.addEventListener('click', () => showUploadedMemory(win, item));
          grid.append(card);
        });
        const count = $('.archive-banner .archive-count', win);
        if (count) count.textContent = `${items.length + currentStory.memories.length} ITEMS`;
      } catch {
        showToast('ARCHIVE UNAVAILABLE', 'This browser could not open local photo storage.');
      }
    }

    fileInput.addEventListener('change', async () => {
      const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);
      const files = [...(fileInput.files || [])].filter((file) => allowedTypes.has(file.type));
      const rejectedCount = [...(fileInput.files || [])].length - files.length;
      if (rejectedCount) showToast('UNSUPPORTED FORMAT', `${rejectedCount} file(s) skipped. Use JPG, PNG, WebP, GIF or AVIF.`);
      if (!files.length) return;
      const tooLarge = files.filter((file) => file.size > 8 * 1024 * 1024);
      if (tooLarge.length) showToast('FILE SIZE LIMIT', 'Each photo must be 8 MB or smaller. Oversized files were skipped.');
      const accepted = files.filter((file) => file.size <= 8 * 1024 * 1024);
      try {
        const existingCount = await idbRequest('memories', 'readonly', (store) => store.count());
        const availableSlots = Math.max(0, 100 - existingCount);
        const selected = accepted.slice(0, availableSlots);
        if (selected.length < accepted.length) showToast('ARCHIVE LIMIT', 'The archive can store up to 100 uploaded photos.');
        for (const file of selected) {
          await idbRequest('memories', 'readwrite', (store) => store.add({
            title: file.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Untitled memory',
            blob: file,
            createdAt: new Date().toISOString()
          }));
        }
        showToast('ARCHIVE UPDATED', `${Math.min(accepted.length, availableSlots)} photo(s) saved in this browser.`);
        const original = $('#app-memories').content.cloneNode(true);
        $('.window-content', win).replaceChildren(original);
        initializeMemories(win);
      } catch {
        showToast('UPLOAD FAILED', 'Could not save photos. Check available browser storage.');
      } finally {
        fileInput.value = '';
      }
    });
    loadUploads();
  }

  function renderCapsule(win) {
    const status = $('#capsuleStatus', win);
    const body = $('#capsuleBody', win);
    const remaining = CAPSULE_OPENS_AT - Date.now();
    const open = remaining <= 0;
    status.textContent = open ? 'UNLOCKED · 31.07.2027' : `LOCKED · OPENS 31.07.2027 · ${Math.ceil(remaining / 86400000)} DAYS LEFT`;
    body.textContent = open ? CAPSULE_TEXT : 'จดหมายฉบับนี้จะเปิดได้ในวันครบรอบหนึ่งปี';
  }

  function initializeLetters(win) {
    renderLetterContent(win);
    renderCapsule(win);
    const area = $('#letterNote', win);
    const saved = $('#savedNote', win);
    const storageKey = 'love-exe-personal-note';
    try {
      area.value = safeStorageGet(storageKey, '');
    } catch { /* Private browsing can disable local storage. */ }
    $('#saveLetter', win).addEventListener('click', () => {
      const note = area.value.trim();
      try {
        localStorage.setItem(storageKey, note);
        saved.textContent = note ? `Saved locally: ${note}` : 'Your note was cleared from this browser.';
        saved.hidden = false;
        showToast('NOTE SAVED', 'This note stays in this browser only.');
      } catch {
        saved.textContent = 'Browser storage is unavailable. Copy this note somewhere safe.';
        saved.hidden = false;
      }
    });
  }

  function initializeCreatorStudio(win) {
    const tabs = $$('[data-creator-tab]', win), panels = $$('[data-creator-panel]', win);
    const selectTab = (name, moveFocus = false) => {
      tabs.forEach((button) => {
        const selected = button.dataset.creatorTab === name;
        button.classList.toggle('is-active', selected);
        button.setAttribute('aria-selected', String(selected));
        button.tabIndex = selected ? 0 : -1;
        if (selected && moveFocus) button.focus();
      });
      panels.forEach((panel) => { panel.hidden = panel.dataset.creatorPanel !== name; });
    };
    tabs.forEach((button, index) => {
      button.addEventListener('click', () => selectTab(button.dataset.creatorTab));
      button.addEventListener('keydown', (event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        let nextIndex = index;
        if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
        if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
        if (event.key === 'Home') nextIndex = 0;
        if (event.key === 'End') nextIndex = tabs.length - 1;
        selectTab(tabs[nextIndex].dataset.creatorTab, true);
      });
    });
    const timelineForm=$('#creatorTimelineForm',win), timelineList=$('#creatorTimelineItems',win);
    const tf={id:$('#creatorTimelineId',win),date:$('#creatorTimelineDate',win),title:$('#creatorTimelineTitle',win),body:$('#creatorTimelineBody',win),tag:$('#creatorTimelineTag',win),symbol:$('#creatorTimelineSymbol',win)};
    const resetTimeline=()=>{timelineForm.reset();tf.id.value='';$('#creatorTimelineCancel',win).hidden=true;$('#creatorTimelineSave',win).textContent='ADD CHAPTER';};
    const renderTimelineEditor=()=>{
      timelineList.replaceChildren();
      if(!currentStory.timeline.length){const empty=document.createElement('p');empty.className='creator-empty';empty.textContent='No chapters yet. Add the first chapter using the form.';timelineList.append(empty);}
      currentStory.timeline.forEach((item,index)=>{
        const row=document.createElement('article');row.className='creator-item';
        const copy=document.createElement('div');copy.className='creator-item-copy';
        const eyebrow=document.createElement('small');eyebrow.textContent=item.date||'UNDATED CHAPTER';
        const heading=document.createElement('strong');heading.textContent=item.title;
        const description=document.createElement('p');description.textContent=item.body;
        copy.append(eyebrow,heading,description);
        const actions=document.createElement('div');actions.className='creator-item-actions';
        [['edit','EDIT'],['up','↑'],['down','↓'],['delete','DELETE']].forEach(([action,label])=>{
          const button=document.createElement('button');button.type='button';button.className=action==='delete'?'pixel-button pixel-button-light creator-delete':'pixel-button pixel-button-light';
          button.dataset.timelineAction=action;button.dataset.storyId=item.id;button.textContent=label;
          button.disabled=(action==='up'&&index===0)||(action==='down'&&index===currentStory.timeline.length-1);
          button.setAttribute('aria-label',`${label} ${item.title}`);actions.append(button);
        });
        row.append(copy,actions);timelineList.append(row);
      });
    };
    timelineForm.addEventListener('submit',(event)=>{
      event.preventDefault();const id=tf.id.value||createStoryId('chapter');
      const entry={id,date:tf.date.value.trim(),title:tf.title.value.trim(),body:tf.body.value.trim(),tag:tf.tag.value.trim(),symbol:tf.symbol.value.trim()||'✦'};
      const items=[...currentStory.timeline],index=items.findIndex(item=>item.id===id);
      if(index>=0)items[index]=entry;else if(items.length<40)items.push(entry);else{showToast('CHAPTER LIMIT','Creator Studio supports up to 40 chapters.');return;}
      if(saveStory({...currentStory,timeline:items},'Your timeline has been saved on this device.')){resetTimeline();renderTimelineEditor();}
    });
    $('#creatorTimelineNew',win).addEventListener('click',()=>{resetTimeline();tf.title.focus();});
    $('#creatorTimelineCancel',win).addEventListener('click',resetTimeline);
    timelineList.addEventListener('click',(event)=>{
      const button=event.target.closest('[data-timeline-action]');if(!button)return;
      const index=currentStory.timeline.findIndex(item=>item.id===button.dataset.storyId);if(index<0)return;
      const items=[...currentStory.timeline],action=button.dataset.timelineAction;
      if(action==='edit'){const item=items[index];Object.entries(tf).forEach(([key,field])=>{field.value=item[key]||'';});$('#creatorTimelineCancel',win).hidden=false;$('#creatorTimelineSave',win).textContent='SAVE CHANGES';tf.title.focus();}
      else if(action==='delete'){if(!window.confirm(`Delete the chapter “${items[index].title}”?`))return;items.splice(index,1);if(saveStory({...currentStory,timeline:items},'The chapter was removed.')){resetTimeline();renderTimelineEditor();}}
      else{const target=action==='up'?index-1:index+1;if(target<0||target>=items.length)return;[items[index],items[target]]=[items[target],items[index]];if(saveStory({...currentStory,timeline:items},'Timeline order updated.'))renderTimelineEditor();}
    });

    const memoryForm=$('#creatorMemoryForm',win),memoryList=$('#creatorMemoryItems',win);
    const mf={id:$('#creatorMemoryId',win),title:$('#creatorMemoryTitle',win),tag:$('#creatorMemoryTag',win),art:$('#creatorMemoryArt',win),text:$('#creatorMemoryText',win)};
    const resetMemory=()=>{memoryForm.reset();mf.id.value='';$('#creatorMemoryCancel',win).hidden=true;$('#creatorMemorySave',win).textContent='ADD MEMORY CARD';};
    const renderMemoryEditor=()=>{
      memoryList.replaceChildren();
      if(!currentStory.memories.length){const empty=document.createElement('p');empty.className='creator-empty';empty.textContent='No memory cards yet. Add a card to begin the archive.';memoryList.append(empty);}
      currentStory.memories.forEach((item,index)=>{
        const row=document.createElement('article');row.className='creator-item';
        const copy=document.createElement('div');copy.className='creator-item-copy';
        const eyebrow=document.createElement('small');eyebrow.textContent=item.tag;
        const heading=document.createElement('strong');heading.textContent=`${item.art} ${item.title}`;
        const description=document.createElement('p');description.textContent=item.text;copy.append(eyebrow,heading,description);
        const actions=document.createElement('div');actions.className='creator-item-actions';
        [['edit','EDIT'],['up','↑'],['down','↓'],['delete','DELETE']].forEach(([action,label])=>{
          const button=document.createElement('button');button.type='button';button.className=action==='delete'?'pixel-button pixel-button-light creator-delete':'pixel-button pixel-button-light';
          button.dataset.memoryAction=action;button.dataset.storyId=item.id;button.textContent=label;
          button.disabled=(action==='up'&&index===0)||(action==='down'&&index===currentStory.memories.length-1);
          button.setAttribute('aria-label',`${label} ${item.title}`);actions.append(button);
        });
        row.append(copy,actions);memoryList.append(row);
      });
    };
    memoryForm.addEventListener('submit',(event)=>{
      event.preventDefault();const id=mf.id.value||createStoryId('memory');
      const entry={id,title:mf.title.value.trim(),tag:mf.tag.value.trim(),art:mf.art.value.trim()||'✧',text:mf.text.value.trim()};
      const items=[...currentStory.memories],index=items.findIndex(item=>item.id===id);
      if(index>=0)items[index]=entry;else if(items.length<30)items.push(entry);else{showToast('MEMORY LIMIT','Creator Studio supports up to 30 memory cards.');return;}
      if(saveStory({...currentStory,memories:items},'Your memory cards have been saved on this device.')){resetMemory();renderMemoryEditor();}
    });
    $('#creatorMemoryNew',win).addEventListener('click',()=>{resetMemory();mf.title.focus();});
    $('#creatorMemoryCancel',win).addEventListener('click',resetMemory);
    memoryList.addEventListener('click',(event)=>{
      const button=event.target.closest('[data-memory-action]');if(!button)return;
      const index=currentStory.memories.findIndex(item=>item.id===button.dataset.storyId);if(index<0)return;
      const items=[...currentStory.memories];
      if(button.dataset.memoryAction==='edit'){const item=items[index];Object.entries(mf).forEach(([key,field])=>{field.value=item[key]||'';});$('#creatorMemoryCancel',win).hidden=false;$('#creatorMemorySave',win).textContent='SAVE CHANGES';mf.title.focus();}
      else if(button.dataset.memoryAction==='delete'){if(!window.confirm(`Delete the memory card “${items[index].title}”?`))return;items.splice(index,1);if(saveStory({...currentStory,memories:items},'The memory card was removed.')){resetMemory();renderMemoryEditor();}}
      else {
        const target = button.dataset.memoryAction === 'up' ? index - 1 : index + 1;
        if (target < 0 || target >= items.length) return;
        [items[index], items[target]] = [items[target], items[index]];
        if (saveStory({ ...currentStory, memories: items }, 'Memory card order updated.')) renderMemoryEditor();
      }
    });

    $('#creatorLetterForm',win).addEventListener('submit',(event)=>{
      event.preventDefault();
      const letter={heading:$('#creatorLetterHeading',win).value.trim(),body:$('#creatorLetterBody',win).value.trim(),signature:$('#creatorLetterSignature',win).value.trim()};
      saveStory({...currentStory,letter},'Your main letter has been saved on this device.');
    });
    $('#creatorLetterHeading',win).value=currentStory.letter.heading;
    $('#creatorLetterBody',win).value=currentStory.letter.body;
    $('#creatorLetterSignature',win).value=currentStory.letter.signature;
    renderTimelineEditor();renderMemoryEditor();selectTab('timeline');
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error || new Error('Could not read an image.'));
      reader.readAsDataURL(blob);
    });
  }

  function dataUrlToBlob(dataUrl) {
    if (typeof dataUrl !== 'string' || !/^data:image\/(png|jpeg|webp|gif|avif);base64,/i.test(dataUrl)) {
      throw new Error('The content pack contains an unsupported image format.');
    }
    const [header, payload] = dataUrl.split(',', 2);
    const mime = header.match(/^data:([^;]+)/i)?.[1] || 'image/jpeg';
    const binary = atob(payload);
    if (binary.length > 8 * 1024 * 1024) throw new Error('An imported photo exceeds the 8 MB limit.');
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return new Blob([bytes], { type: mime });
  }

  async function exportContentPack(feedback) {
    const button = $('#exportBackup');
    if (button) button.disabled = true;
    try {
      const storedMemories = await idbRequest('memories', 'readonly', (store) => store.getAll());
      const totalPhotoBytes = storedMemories.reduce((sum, item) => sum + (item.blob?.size || 0), 0);
      if (totalPhotoBytes > 60 * 1024 * 1024) throw new Error('The combined photo archive exceeds the 60 MB export limit.');
      const memories = await Promise.all(storedMemories.map(async (item) => ({
        title: String(item.title || 'Untitled memory').slice(0, 80),
        createdAt: item.createdAt || new Date().toISOString(),
        dataUrl: await blobToDataUrl(item.blob)
      })));
      const pack = {
        format: 'LOVE.EXE-CONTENT-PACK',
        version: 3,
        appVersion: '6.0.1',
        exportedAt: new Date().toISOString(),
        settings: currentSettings,
        story: currentStory,
        personalNote: safeStorageGet('love-exe-personal-note', ''),
        signalUnlocked: safeStorageGet('love-exe-signal-unlocked') === '1',
        memories
      };
      const blob = new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `love-exe-content-pack-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      if (feedback) feedback.textContent = `EXPORT COMPLETE · ${memories.length} PHOTO(S) · ${Math.round(blob.size / 1024)} KB · KEEP THIS FILE PRIVATE.`;
      showToast('CONTENT PACK EXPORTED', 'Your profile, saved note and photo archive are ready to transfer.');
    } catch (error) {
      if (feedback) feedback.textContent = `EXPORT FAILED · ${error.message || 'Storage could not be read.'}`;
      showToast('EXPORT FAILED', error.message || 'Could not create the content pack.');
    } finally {
      if (button) button.disabled = false;
    }
  }

  async function replaceMemoryArchive(items) {
    const db = await openMemoryDatabase();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('memories', 'readwrite');
      const store = tx.objectStore('memories');
      store.clear();
      items.forEach((item) => store.add(item));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error('Could not restore the photo archive.'));
      tx.onabort = () => reject(tx.error || new Error('Photo archive restore was cancelled.'));
    }).finally(() => db.close());
  }

  let pendingImport = null;

  async function importContentPack(file, feedback) {
    if (!file) return;
    if (file.size > 85 * 1024 * 1024) {
      feedback.textContent = 'IMPORT FAILED · Content packs must be 85 MB or smaller.';
      return;
    }
    try {
      const pack = JSON.parse(await file.text());
      if (!pack || pack.format !== 'LOVE.EXE-CONTENT-PACK' || ![1, 2, 3].includes(pack.version)) {
        throw new Error('This file is not a supported LOVE.EXE content pack.');
      }
      if (!pack.settings || typeof pack.settings !== 'object' || Array.isArray(pack.settings) || !Array.isArray(pack.memories)) {
        throw new Error('The content pack is incomplete or damaged.');
      }
      if (pack.memories.length > 100) throw new Error('A content pack may contain up to 100 photos.');
      const importedSettings = normalizeSettings(pack.settings);
      const importedStory = normalizeStory(pack.story || DEFAULT_STORY);
      const importedMemories = pack.memories.map((item) => {
        if (!item || typeof item !== 'object') throw new Error('A memory entry is invalid.');
        return {
          title: String(item.title || 'Imported memory').replace(/[\u0000-\u001F]/g, '').slice(0, 80),
          createdAt: typeof item.createdAt === 'string' && !Number.isNaN(Date.parse(item.createdAt)) ? item.createdAt : new Date().toISOString(),
          blob: dataUrlToBlob(item.dataUrl)
        };
      });
      const photoBytes = importedMemories.reduce((sum, item) => sum + item.blob.size, 0);
      if (photoBytes > 60 * 1024 * 1024) throw new Error('The combined photo archive exceeds the 60 MB import limit.');
      const note = typeof pack.personalNote === 'string' ? pack.personalNote.slice(0, 20000) : '';
      const unlocked = pack.signalUnlocked === true;
      pendingImport = { settings: importedSettings, story: importedStory, memories: importedMemories, note, unlocked, photoBytes, fileName: file.name, version: pack.version };
      const summary = $('#importPreviewSummary');
      summary.replaceChildren();
      const rows = [
        ['File', pendingImport.fileName],
        ['Package format', `LOVE.EXE content pack v${pendingImport.version}`],
        ['Photos', `${importedMemories.length} uploaded photo(s)`],
        ['Timeline chapters', `${importedStory.timeline.length} item(s)`],
        ['Memory cards', `${importedStory.memories.length} item(s)`],
        ['Photo data', `${(photoBytes / 1024 / 1024).toFixed(2)} MB`],
        ['Profile', importedSettings.partnerName || 'Unnamed user'],
        ['Exported', pack.exportedAt ? new Date(pack.exportedAt).toLocaleString() : 'Unknown']
      ];
      rows.forEach(([label, value]) => {
        const cell = document.createElement('div');
        const small = document.createElement('small'); small.textContent = label;
        const strong = document.createElement('strong'); strong.textContent = String(value);
        cell.append(small, strong); summary.append(cell);
      });
      $('#importBackupAck').checked = false;
      $('#confirmImport').disabled = true;
      $('#importPreviewDialog').showModal();
      feedback.textContent = `PACKAGE VALIDATED · ${importedMemories.length} PHOTO(S) · REVIEW BEFORE REPLACING DATA.`;
    } catch (error) {
      pendingImport = null;
      feedback.textContent = `IMPORT FAILED · ${error.message || 'Could not read this content pack.'}`;
      showToast('IMPORT FAILED', error.message || 'Could not import this file.');
    }
  }

  async function commitPendingImport(feedback) {
    if (!pendingImport || !$('#importBackupAck').checked) return;
    const importButton = $('#confirmImport');
    importButton.disabled = true;
    try {
      // Fail before changing IndexedDB if the browser refuses local settings writes.
      const probeKey = '__love_exe_storage_probe__';
      localStorage.setItem(probeKey, 'ok');
      localStorage.removeItem(probeKey);
      const oldMemories = await idbRequest('memories', 'readonly', (store) => store.getAll());
      const oldSettings = currentSettings;
      const oldStory = currentStory;
      const oldNote = safeStorageGet('love-exe-personal-note', '');
      const oldUnlocked = safeStorageGet('love-exe-signal-unlocked', '0');
      try {
        await replaceMemoryArchive(pendingImport.memories);
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(pendingImport.settings));
        localStorage.setItem(STORY_KEY, JSON.stringify(pendingImport.story));
        localStorage.setItem('love-exe-personal-note', pendingImport.note);
        localStorage.setItem('love-exe-signal-unlocked', pendingImport.unlocked ? '1' : '0');
        currentSettings = pendingImport.settings;
        currentStory = pendingImport.story;
        signalUnlocked = pendingImport.unlocked;
        applySettings();
      } catch (error) {
        await replaceMemoryArchive(oldMemories);
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(oldSettings));
        localStorage.setItem(STORY_KEY, JSON.stringify(oldStory));
        localStorage.setItem('love-exe-personal-note', oldNote);
        localStorage.setItem('love-exe-signal-unlocked', oldUnlocked);
        currentSettings = oldSettings;
        currentStory = oldStory;
        applySettings();
        throw error;
      }
      feedback.textContent = `IMPORT COMPLETE · ${pendingImport.memories.length} PHOTO(S) RESTORED · RELOADING…`;
      $('#importPreviewDialog').close();
      pendingImport = null;
      showToast('CONTENT PACK IMPORTED', 'Your profile and archive have been restored.');
      window.setTimeout(() => window.location.reload(), 700);
    } catch (error) {
      feedback.textContent = `IMPORT FAILED · ${error.message || 'Could not restore the content pack.'}`;
      showToast('IMPORT FAILED', error.message || 'Could not import this file.');
      importButton.disabled = false;
    }
  }

  function activeTransferFeedback() {
    return $('.app-window[data-app-id="settings"] #transferFeedback') || document.createElement('p');
  }

  // Bind persistent dialogs once; Settings windows may be opened and closed repeatedly.
  $('#closeBirthdayPreview').addEventListener('click', () => $('#birthdayPreviewDialog').close());
  $('#closeImportPreview').addEventListener('click', () => { pendingImport = null; $('#importPreviewDialog').close(); });
  $('#cancelImport').addEventListener('click', () => { pendingImport = null; $('#importPreviewDialog').close(); });
  $('#importBackupAck').addEventListener('change', (event) => { $('#confirmImport').disabled = !event.target.checked; });
  $('#backupBeforeImport').addEventListener('click', () => exportContentPack(activeTransferFeedback()));
  $('#confirmImport').addEventListener('click', () => commitPendingImport(activeTransferFeedback()));

  let installPrompt = null;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
    const installButton = $('#installApp');
    if (installButton) installButton.hidden = false;
  });

  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    const installButton = $('#installApp');
    if (installButton) installButton.hidden = true;
    showToast('APP INSTALLED', 'LOVE.EXE has been added to this device.');
  });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    let hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController) showToast('SYSTEM UPDATED', 'A newer LOVE.EXE app shell is now active.');
      hadController = true;
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js').then((registration) => registration.update()).catch(() => {
        showToast('OFFLINE MODE UNAVAILABLE', 'The website still works online, but could not install its offline cache.');
      });
    });
  }

  function initializeSettings(win) {
    const form = $('#settingsForm', win);
    const fields = {
      partnerName: $('#settingPartner', win),
      ownerName: $('#settingOwner', win),
      headline: $('#settingHeadline', win),
      intro: $('#settingIntro', win),
      quote: $('#settingQuote', win),
      birthdayDate: $('#settingBirthdayDate', win),
      birthdayTitle: $('#settingBirthdayTitle', win),
      birthdayMessage: $('#settingBirthdayMessage', win),
      reduceMotion: $('#settingReduceMotion', win)
    };
    Object.entries(fields).forEach(([key, field]) => { if (key === 'reduceMotion') field.checked = Boolean(currentSettings.reduceMotion); else field.value = currentSettings[key] || ''; });
    const themeInput = $(`input[name="theme"][value="${currentSettings.theme}"]`, win);
    if (themeInput) themeInput.checked = true;
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const next = Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, key === 'reduceMotion' ? field.checked : field.value.trim()]));
      next.theme = $('input[name="theme"]:checked', win)?.value || currentSettings.theme;
      saveSettings(next);
      $('#settingsFeedback', win).textContent = 'SETTINGS SAVED. The desktop has been updated.';
      showToast('PROFILE UPDATED', 'Your LOVE.EXE desktop has been personalized.');
    });
    $('#resetSettings', win).addEventListener('click', () => {
      if (!window.confirm('Reset all personal settings to the default profile?')) return;
      saveSettings({ ...DEFAULT_SETTINGS });
      Object.entries(fields).forEach(([key, field]) => { if (key === 'reduceMotion') field.checked = Boolean(currentSettings.reduceMotion); else field.value = currentSettings[key]; });
      const defaultTheme = $(`input[name="theme"][value="${currentSettings.theme}"]`, win);
      if (defaultTheme) defaultTheme.checked = true;
      $('#settingsFeedback', win).textContent = 'DEFAULT PROFILE RESTORED.';
      showToast('DEFAULTS RESTORED', 'The original LOVE.EXE style is back.');
    });
    const transferFeedback = $('#transferFeedback', win);
    $('#exportBackup', win).addEventListener('click', () => exportContentPack(transferFeedback));
    $('#importBackup', win).addEventListener('change', async (event) => {
      const file = event.target.files?.[0];
      await importContentPack(file, transferFeedback);
      event.target.value = '';
    });
    $('#openCreatorFromSettings', win).addEventListener('click', () => openApp('creator'));
    $('#previewBirthday', win).addEventListener('click', () => {
      const partner = fields.partnerName.value.trim() || DEFAULT_SETTINGS.partnerName;
      const title = (fields.birthdayTitle.value.trim() || DEFAULT_SETTINGS.birthdayTitle).replaceAll('[NAME]', partner).replaceAll('{name}', partner);
      $('#previewBirthdayDate').textContent = fields.birthdayDate.value.trim() || DEFAULT_SETTINGS.birthdayDate;
      $('#previewBirthdayHeadline').textContent = title;
      $('#previewBirthdayMessage').textContent = fields.birthdayMessage.value.trim() || DEFAULT_SETTINGS.birthdayMessage;
      $('#previewBirthdaySignature').textContent = `— with care, ${fields.ownerName.value.trim() || DEFAULT_SETTINGS.ownerName}`;
      $('#birthdayPreviewDialog').showModal();
    });
    const storageStatus = $('#storageStatus');
    const persistButton = $('#persistStorage');
    async function updateStorageStatus() {
      if (!navigator.storage?.estimate) { storageStatus.textContent = 'Storage estimate is not available in this browser.'; persistButton.hidden = true; return; }
      try {
        const estimate = await navigator.storage.estimate();
        const used = Number(estimate.usage || 0); const quota = Number(estimate.quota || 0);
        const usedText = `${(used / 1024 / 1024).toFixed(1)} MB used`;
        const quotaText = quota ? ` of ${(quota / 1024 / 1024).toFixed(0)} MB estimated capacity` : '';
        const persisted = await navigator.storage.persisted?.().catch(() => false);
        storageStatus.textContent = `${usedText}${quotaText} · ${persisted ? 'persistent storage granted' : 'browser-managed storage'}`;
        persistButton.hidden = !navigator.storage.persist || Boolean(persisted);
      } catch { storageStatus.textContent = 'Could not read browser storage details.'; }
    }
    persistButton.addEventListener('click', async () => {
      persistButton.disabled = true;
      try {
        const granted = await navigator.storage?.persist?.();
        storageStatus.textContent = granted ? 'Persistent storage granted by the browser.' : 'The browser did not grant persistent storage. Export a backup regularly.';
      } catch { storageStatus.textContent = 'Persistent storage request is unavailable. Export a backup regularly.'; }
      persistButton.disabled = false; await updateStorageStatus();
    });
    updateStorageStatus();
    const installButton = $('#installApp', win);
    if (installPrompt) installButton.hidden = false;
    installButton.addEventListener('click', async () => {
      if (!installPrompt) {
        transferFeedback.textContent = 'INSTALL PROMPT NOT AVAILABLE · Use your browser menu and choose Install app / Add to Home Screen.';
        return;
      }
      installButton.disabled = true;
      installPrompt.prompt();
      await installPrompt.userChoice.catch(() => null);
      installPrompt = null;
      installButton.hidden = true;
      installButton.disabled = false;
    });
  }

  function appendTerminalLine(output, text, className = '') {
    const p = document.createElement('p');
    if (className) p.className = className;
    p.textContent = text;
    output.append(p);
    output.scrollTop = output.scrollHeight;
  }

  function initializeTerminal(win) {
    const output = $('#terminalOutput', win);
    const form = $('#terminalForm', win);
    const input = $('#terminalInput', win);
    const commands = {
      help: () => [
        'AVAILABLE COMMANDS',
        'help       — show this command list',
        'about      — learn about this little system',
        'whoami     — identify the current user',
        'date       — show the current date',
        'apps       — list installed applications',
        'open NAME  — open an application',
        'theme NAME — switch rose, mint or lavender',
        'quote      — print a tiny reminder',
        'git log    — read our story as commits',
        'clear      — clear the terminal',
        'sudo love  — try a harmless easter egg',
        ...(OWNER_MODE ? ['backup     — open content transfer settings'] : [])
      ],
      about: () => ['LOVE.EXE is a small, local-first digital gift.', 'Built with HTML, CSS and JavaScript. No external account required.'],
      whoami: () => ['USER_001', 'ROLE: THE PERSON THIS LITTLE WORLD WAS MADE FOR', 'PERMISSION: UNLIMITED CURIOSITY'],
      date: () => [new Date().toString()],
      apps: () => Object.entries(APP_META).filter(([id]) => isAppAvailable(id)).map(([id, meta]) => `${id.padEnd(11)} ${meta.title}`),
      quote: () => [currentSettings.quote],
      'git log': () => currentStory.timeline.length
        ? currentStory.timeline.map((item) => `${commitHash(item)}  ${item.title}`)
        : ['No commits yet.'],
      'sudo love': () => ['ACCESS GRANTED.', 'There is no command for measuring how much a person matters. ♥']
    };

    let historyIndex = terminalHistory.length;
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const raw = input.value.trim();
      if (!raw) return;
      appendTerminalLine(output, `guest@love-exe:~$ ${raw}`, 'terminal-accent');
      terminalHistory.push(raw);
      historyIndex = terminalHistory.length;
      const [command, ...rest] = raw.toLowerCase().split(/\s+/);
      const argument = rest.join(' ');
      if (command === 'clear') {
        output.replaceChildren();
      } else if (command === 'open') {
        const aliases = { memories: 'memories', timeline: 'timeline', letters: 'letters', terminal: 'terminal', arcade: 'arcade', game: 'arcade', music: 'music', lab: 'lab', secret: 'secret', settings: 'settings', creator: 'creator', studio: 'creator' };
        if (aliases[argument] && isAppAvailable(aliases[argument])) {
          appendTerminalLine(output, `Launching ${argument}…`, 'terminal-result');
          openApp(aliases[argument]);
        } else appendTerminalLine(output, `Application not found: ${argument || '(empty)'}. Try: open memories`, 'terminal-result');
      } else if (command === 'backup' && OWNER_MODE) {
        appendTerminalLine(output, 'Opening content transfer center…', 'terminal-result');
        openApp('settings');
      } else if (command === 'theme' && THEME_MAP[argument]) {
        saveSettings({ ...currentSettings, theme: argument });
        appendTerminalLine(output, `Theme changed to ${argument}.`, 'terminal-result');
      } else if (commands[raw.toLowerCase()]) {
        commands[raw.toLowerCase()]().forEach((line) => appendTerminalLine(output, line, 'terminal-result'));
      } else if (commands[command]) {
        commands[command]().forEach((line) => appendTerminalLine(output, line, 'terminal-result'));
      } else {
        appendTerminalLine(output, `Command not found: ${command}. Type help.`, 'terminal-result');
      }
      input.value = '';
    });
    $('#clearTerminal', win).addEventListener('click', () => output.replaceChildren());
    input.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        historyIndex = Math.max(0, historyIndex - 1);
        input.value = terminalHistory[historyIndex] || '';
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        historyIndex = Math.min(terminalHistory.length, historyIndex + 1);
        input.value = terminalHistory[historyIndex] || '';
      }
    });
    input.focus();
  }

  function initializeArcade(win) {
    const board = $('#gameBoard', win);
    const movesEl = $('#gameMoves', win);
    const matchedEl = $('#gameMatched', win);
    const timeEl = $('#gameTime', win);
    const message = $('#gameMessage', win);
    const symbols = ['♥', '⌘', '✿', '★', '⚙', '✦'];
    let first = null;
    let lock = false;
    let moves = 0;
    let matched = 0;
    let seconds = 0;
    let started = false;

    function formatTime(value) {
      return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
    }
    function startTimer() {
      if (started) return;
      started = true;
      gameTimer = window.setInterval(() => {
        seconds += 1;
        timeEl.textContent = formatTime(seconds);
      }, 1000);
    }
    function buildBoard() {
      if (gameTimer) window.clearInterval(gameTimer);
      gameTimer = null;
      const cards = [...symbols, ...symbols].sort(() => Math.random() - .5);
      first = null; lock = false; moves = 0; matched = 0; seconds = 0; started = false;
      movesEl.textContent = '00'; matchedEl.textContent = '0 / 6'; timeEl.textContent = '00:00';
      message.textContent = 'SYSTEM READY. FIND THE PAIRS.';
      board.replaceChildren();
      cards.forEach((symbol, index) => {
        const card = document.createElement('button');
        card.className = 'game-card';
        card.type = 'button';
        card.textContent = '?';
        card.setAttribute('aria-label', `Card ${index + 1}, hidden`);
        card.dataset.symbol = symbol;
        card.addEventListener('click', () => {
          if (lock || card.classList.contains('is-flipped') || card.classList.contains('is-matched')) return;
          startTimer();
          card.classList.add('is-flipped');
          card.textContent = symbol;
          card.setAttribute('aria-label', `Card ${index + 1}, ${symbol}`);
          if (!first) { first = card; return; }
          moves += 1;
          movesEl.textContent = String(moves).padStart(2, '0');
          if (first.dataset.symbol === card.dataset.symbol) {
            first.classList.add('is-matched'); card.classList.add('is-matched');
            first = null; matched += 1; matchedEl.textContent = `${matched} / ${symbols.length}`;
            if (matched === symbols.length) {
              signalUnlocked = true;
              try { localStorage.setItem('love-exe-signal-unlocked', '1'); } catch { /* Session unlock is kept in memory. */ }
              window.clearInterval(gameTimer);
              message.textContent = `SIGNAL RESTORED. ${moves} MOVES · ${formatTime(seconds)}.`;
              showToast('LEVEL COMPLETE', 'Secret.exe has been unlocked. Open it from the desktop.');
            }
          } else {
            const previous = first;
            first = null; lock = true;
            window.setTimeout(() => {
              previous.classList.remove('is-flipped'); card.classList.remove('is-flipped');
              previous.textContent = '?'; card.textContent = '?';
              previous.setAttribute('aria-label', 'Hidden card'); card.setAttribute('aria-label', 'Hidden card');
              lock = false;
            }, 700);
          }
        });
        board.append(card);
      });
    }
    $('#restartGame', win).addEventListener('click', buildBoard);
    buildBoard();
    gameState = { stop: () => gameTimer && window.clearInterval(gameTimer) };
  }

  function initializeMusic(win) {
    const audio = $('#audioElement', win);
    const fileInput = $('#audioFile', win);
    const play = $('#playAudio', win);
    const stop = $('#stopAudio', win);
    const trackName = $('#trackName', win);
    const trackStatus = $('#trackStatus', win);
    const equalizer = $('#equalizer', win);

    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      if (audioObjectUrl) URL.revokeObjectURL(audioObjectUrl);
      audioObjectUrl = URL.createObjectURL(file);
      audio.src = audioObjectUrl;
      trackName.textContent = file.name;
      trackStatus.textContent = 'READY TO PLAY';
      play.disabled = false;
      stop.disabled = false;
      showToast('TRACK LOADED', 'Audio is playing locally from your device.');
    });
    play.addEventListener('click', async () => {
      try {
        if (audio.paused) {
          await audio.play();
          play.textContent = 'Ⅱ';
          trackStatus.textContent = 'NOW PLAYING';
        } else {
          audio.pause();
          play.textContent = '▶';
          trackStatus.textContent = 'PAUSED';
        }
      } catch {
        trackStatus.textContent = 'CANNOT PLAY THIS FILE';
      }
    });
    stop.addEventListener('click', () => {
      audio.pause(); audio.currentTime = 0; play.textContent = '▶';
      trackStatus.textContent = 'STOPPED';
    });
    audio.addEventListener('play', () => equalizer.classList.add('is-playing'));
    audio.addEventListener('pause', () => equalizer.classList.remove('is-playing'));
    audio.addEventListener('ended', () => { play.textContent = '▶'; trackStatus.textContent = 'PLAYBACK COMPLETE'; });
    win.addEventListener('remove', () => { if (audioObjectUrl) URL.revokeObjectURL(audioObjectUrl); });
  }

  function initializeLab(win) {
    const workbench = $('#labWorkbench', win);
    $$('[data-lab]', win).forEach((button) => button.addEventListener('click', () => {
      const type = button.dataset.lab;
      workbench.replaceChildren();
      if (type === 'binary') {
        const tool = document.createElement('div'); tool.className = 'lab-tool';
        tool.innerHTML = '<label for="binaryInput">ENTER TEXT TO ENCODE</label><textarea id="binaryInput" placeholder="Hello, world!"></textarea><button class="pixel-button" id="encodeBinary">ENCODE TO BINARY ↗</button><div class="lab-tool-result" id="binaryResult">Your binary output will appear here.</div>';
        workbench.append(tool);
        $('#encodeBinary', tool).addEventListener('click', () => {
          const text = $('#binaryInput', tool).value;
          const result = [...new TextEncoder().encode(text)].map((byte) => byte.toString(2).padStart(8, '0')).join(' ');
          $('#binaryResult', tool).textContent = result || 'Nothing to encode yet.';
        });
      } else if (type === 'decode') {
        const tool = document.createElement('div'); tool.className = 'lab-tool';
        tool.innerHTML = '<label for="binaryDecodeInput">PASTE BINARY BYTES (SPACE-SEPARATED)</label><textarea id="binaryDecodeInput" placeholder="01001000 01101001"></textarea><button class="pixel-button" id="decodeBinary">DECODE TO TEXT ↗</button><div class="lab-tool-result" id="binaryDecodeResult">Decoded text will appear here.</div>';
        workbench.append(tool);
        $('#decodeBinary', tool).addEventListener('click', () => {
          const raw = $('#binaryDecodeInput', tool).value.trim();
          const tokens = raw ? raw.split(/\s+/) : [];
          if (!tokens.length || tokens.some((token) => !/^[01]{8}$/.test(token))) {
            $('#binaryDecodeResult', tool).textContent = 'Invalid input. Enter groups of exactly 8 binary digits.';
            return;
          }
          try {
            const bytes = new Uint8Array(tokens.map((token) => parseInt(token, 2)));
            $('#binaryDecodeResult', tool).textContent = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
          } catch {
            $('#binaryDecodeResult', tool).textContent = 'The byte sequence is not valid UTF-8 text.';
          }
        });
      } else if (type === 'base64') {
        const tool = document.createElement('div'); tool.className = 'lab-tool';
        tool.innerHTML = '<label for="base64Input">TEXT OR BASE64</label><textarea id="base64Input" placeholder="Type text or paste a Base64 string"></textarea><div class="editor-actions"><button class="pixel-button" id="encodeBase64">ENCODE ↗</button><button class="pixel-button pixel-button-light" id="decodeBase64">DECODE ↗</button></div><div class="lab-tool-result" id="base64Result">Output will appear here.</div>';
        workbench.append(tool);
        $('#encodeBase64', tool).addEventListener('click', () => {
          const bytes = new TextEncoder().encode($('#base64Input', tool).value);
          let binary = ''; bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
          $('#base64Result', tool).textContent = btoa(binary) || 'Nothing to encode yet.';
        });
        $('#decodeBase64', tool).addEventListener('click', () => {
          try {
            const binary = atob($('#base64Input', tool).value.trim());
            const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
            $('#base64Result', tool).textContent = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
          } catch {
            $('#base64Result', tool).textContent = 'Invalid Base64 or unsupported text encoding.';
          }
        });
      } else if (type === 'cipher') {
        const tool = document.createElement('div'); tool.className = 'lab-tool';
        tool.innerHTML = '<label for="cipherInput">MESSAGE</label><textarea id="cipherInput" placeholder="Meet me at the arcade."></textarea><div class="tool-inline-fields"><label>SHIFT <input id="cipherShift" type="number" min="1" max="25" value="3"></label><label>MODE <select id="cipherMode"><option value="encode">ENCODE</option><option value="decode">DECODE</option></select></label></div><button class="pixel-button" id="runCipher">TRANSFORM ↗</button><div class="lab-tool-result" id="cipherResult">Cipher output will appear here.</div>';
        workbench.append(tool);
        $('#runCipher', tool).addEventListener('click', () => {
          const text = $('#cipherInput', tool).value;
          const shiftRaw = Number($('#cipherShift', tool).value);
          if (!Number.isInteger(shiftRaw) || shiftRaw < 1 || shiftRaw > 25) { $('#cipherResult', tool).textContent = 'Shift must be an integer from 1 to 25.'; return; }
          const shift = $('#cipherMode', tool).value === 'decode' ? 26 - shiftRaw : shiftRaw;
          const output = Array.from(text, (character) => {
            const code = character.charCodeAt(0);
            if (code >= 65 && code <= 90) return String.fromCharCode(((code - 65 + shift) % 26) + 65);
            if (code >= 97 && code <= 122) return String.fromCharCode(((code - 97 + shift) % 26) + 97);
            return character;
          }).join('');
          $('#cipherResult', tool).textContent = output || 'Nothing to transform yet.';
        });
      } else if (type === 'prompt') {
        const tool = document.createElement('div'); tool.className = 'lab-tool';
        tool.innerHTML = '<label for="promptRole">ROLE / EXPERTISE</label><input id="promptRole" placeholder="e.g. A patient Python tutor"><label for="promptTask">TASK</label><textarea id="promptTask" placeholder="What should the AI do?"></textarea><label for="promptContext">CONTEXT</label><textarea id="promptContext" placeholder="Relevant background, audience, or input..."></textarea><label for="promptConstraints">CONSTRAINTS</label><input id="promptConstraints" placeholder="e.g. Explain step by step; avoid jargon"><label for="promptFormat">OUTPUT FORMAT</label><input id="promptFormat" placeholder="e.g. A numbered guide with examples"><button class="pixel-button" id="buildPrompt">BUILD PROMPT ↗</button><div class="lab-tool-result" id="promptResult">Your structured prompt will appear here.</div><button class="pixel-button pixel-button-light" id="copyPrompt" type="button" disabled>COPY PROMPT</button>';
        workbench.append(tool);
        $('#buildPrompt', tool).addEventListener('click', () => {
          const value = (id) => $(`#${id}`, tool).value.trim();
          if (!value('promptTask')) { $('#promptResult', tool).textContent = 'Add a task before building the prompt.'; return; }
          const prompt = [
            `Role: ${value('promptRole') || 'Act as a helpful expert.'}`,
            `Task: ${value('promptTask')}`,
            value('promptContext') ? `Context:\n${value('promptContext')}` : '',
            value('promptConstraints') ? `Constraints: ${value('promptConstraints')}` : '',
            value('promptFormat') ? `Output format: ${value('promptFormat')}` : ''
          ].filter(Boolean).join('\n\n');
          $('#promptResult', tool).textContent = prompt;
          $('#copyPrompt', tool).disabled = false;
        });
        $('#copyPrompt', tool).addEventListener('click', async () => {
          const text = $('#promptResult', tool).textContent;
          try { await navigator.clipboard.writeText(text); showToast('PROMPT COPIED', 'Paste it into your preferred AI tool.'); }
          catch { showToast('COPY UNAVAILABLE', 'Select the prompt text and copy it manually.'); }
        });
      } else if (type === 'ohms') {
        const tool = document.createElement('div'); tool.className = 'lab-tool';
        tool.innerHTML = '<label>ENTER TWO KNOWN VALUES; LEAVE ONE FIELD EMPTY</label><div class="tool-values"><label>Voltage (V)<input id="ohmVoltage" type="number" min="0" step="any" placeholder="V"></label><label>Current (A)<input id="ohmCurrent" type="number" min="0" step="any" placeholder="I"></label><label>Resistance (Ω)<input id="ohmResistance" type="number" min="0" step="any" placeholder="R"></label></div><button class="pixel-button" id="calculateOhms">CALCULATE ↗</button><div class="lab-tool-result" id="ohmResult">V = I × R</div>';
        workbench.append(tool);
        $('#calculateOhms', tool).addEventListener('click', () => {
          const fields = { voltage: $('#ohmVoltage', tool), current: $('#ohmCurrent', tool), resistance: $('#ohmResistance', tool) };
          const values = Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.value.trim() === '' ? null : Number(field.value)]));
          const missing = Object.keys(values).filter((key) => values[key] === null);
          if (missing.length !== 1 || Object.values(values).some((value) => value !== null && (!Number.isFinite(value) || value <= 0))) {
            $('#ohmResult', tool).textContent = 'Enter exactly two positive numeric values and leave one field blank.';
            return;
          }
          const [unknown] = missing;
          let result;
          if (unknown === 'voltage') result = values.current * values.resistance;
          else if (unknown === 'current') result = values.voltage / values.resistance;
          else result = values.voltage / values.current;
          if (!Number.isFinite(result)) { $('#ohmResult', tool).textContent = 'The result is outside the supported numeric range.'; return; }
          fields[unknown].value = Number(result.toPrecision(6));
          const units = { voltage: 'V', current: 'A', resistance: 'Ω' };
          $('#ohmResult', tool).textContent = `${unknown.toUpperCase()} = ${Number(result.toPrecision(6))} ${units[unknown]}  ·  using Ohm’s law`;
        });
      } else if (type === 'palette') {
        const tool = document.createElement('div'); tool.className = 'lab-tool';
        tool.innerHTML = '<label>RETRO PALETTE GENERATOR</label><div class="palette-row" id="paletteRow"></div><button class="pixel-button" id="shufflePalette">GENERATE NEW PALETTE ↗</button><p class="palette-hint">Select a color chip to copy its HEX value.</p>';
        workbench.append(tool);
        const palettes = [
          ['#e9a9b9','#f2c4aa','#806784','#a8c7b4','#fff0dc'],
          ['#b7c5df','#d8b9d1','#f0d7c4','#7e789f','#f8eee2'],
          ['#a7c7b5','#dce5b8','#e5b6a1','#786b84','#f7f0df'],
          ['#e5b2a1','#c88ca4','#78657f','#a9b9b0','#f5e7cf']
        ];
        let paletteIndex = Math.floor(Math.random() * palettes.length);
        const renderPalette = () => {
          const row = $('#paletteRow', tool); row.replaceChildren();
          palettes[paletteIndex].forEach((hex) => {
            const chip = document.createElement('button'); chip.className = 'palette-chip'; chip.type = 'button';
            chip.style.backgroundColor = hex; chip.textContent = hex; chip.title = `Copy ${hex}`;
            chip.addEventListener('click', async () => {
              try { await navigator.clipboard.writeText(hex); showToast('COLOR COPIED', hex); }
              catch { showToast('COLOR VALUE', hex); }
            });
            row.append(chip);
          });
        };
        $('#shufflePalette', tool).addEventListener('click', () => { paletteIndex = (paletteIndex + 1 + Math.floor(Math.random() * (palettes.length - 1))) % palettes.length; renderPalette(); });
        renderPalette();
      } else if (type === 'json') {
        const tool = document.createElement('div'); tool.className = 'lab-tool';
        tool.innerHTML = '<label for="jsonInput">PASTE JSON</label><textarea id="jsonInput" placeholder="{&#34;hello&#34;:&#34;world&#34;}"></textarea><button class="pixel-button" id="formatJson">VALIDATE & FORMAT ↗</button><div class="lab-tool-result" id="jsonResult">Formatted JSON will appear here.</div>';
        workbench.append(tool);
        $('#formatJson', tool).addEventListener('click', () => {
          try {
            const parsed = JSON.parse($('#jsonInput', tool).value);
            $('#jsonResult', tool).textContent = JSON.stringify(parsed, null, 2);
          } catch (error) {
            $('#jsonResult', tool).textContent = `JSON ERROR: ${error.message}`;
          }
        });
      } else if (type === 'matrix') {
        const tool = document.createElement('div'); tool.className = 'lab-tool';
        tool.innerHTML = '<label>RANDOM SIGNAL GENERATOR</label><p style="font-size:9px;color:#8b7889;margin:0 0 10px">Generate a harmless stream of random binary data.</p><button class="pixel-button" id="generateSignal">GENERATE SIGNAL ↗</button><div class="signal-stream" id="signalOutput"></div>';
        workbench.append(tool);
        $('#generateSignal', tool).addEventListener('click', () => {
          const output = $('#signalOutput', tool); output.replaceChildren();
          for (let i = 0; i < 24; i += 1) { const bit = document.createElement('span'); bit.textContent = Math.random() > .5 ? '1010' : '0101'; output.append(bit); }
        });
      } else {
        const tool = document.createElement('div'); tool.className = 'lab-tool';
        tool.innerHTML = '<label>SYSTEM SELF-TEST</label><button class="pixel-button" id="runDiagnostics">RUN DIAGNOSTICS ↗</button><div class="lab-tool-result" id="diagnosticOutput">Waiting for test execution…</div>';
        workbench.append(tool);
        $('#runDiagnostics', tool).addEventListener('click', () => {
          const result = $('#diagnosticOutput', tool);
          result.replaceChildren();
          const rows = [['Interface renderer', 'PASS'], ['Local interaction layer', 'PASS'], ['Memory note storage', 'READY'], ['External network scan', 'NOT PERFORMED']];
          const list = document.createElement('div'); list.className = 'diagnostic-list';
          rows.forEach(([label, status]) => { const name = document.createElement('span'); name.textContent = label; const value = document.createElement('b'); value.textContent = status; list.append(name, value); });
          result.append(list);
        });
      }
    }));
  }

  function initializeSecret(win) {
    const form = $('#secretForm', win);
    const input = $('#secretCode', win);
    const feedback = $('#secretFeedback', win);
    const reward = $('#secretReward', win);
    function reveal() {
      form.hidden = true;
      $('.secret-lock', win).hidden = true;
      $('.secret-copy', win).hidden = true;
      reward.hidden = false;
      $('.secret-footnote', win).hidden = true;
    }
    try {
      if (signalUnlocked || localStorage.getItem('love-exe-signal-unlocked') === '1') reveal();
    } catch { /* The date code remains available if storage is disabled. */ }
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (input.value.replace(/\D/g, '') === '3107') {
        reveal();
        showToast('SECRET UNLOCKED', 'You found the hidden message.');
      } else {
        feedback.textContent = 'ACCESS DENIED. Hint: DDMM, four digits.';
        input.value = '';
        input.focus();
      }
    });
    $('#secretClose', win).addEventListener('click', () => closeApp('secret'));
  }

  // Quick Launch palette: Ctrl/Cmd+K, searchable and fully keyboard accessible.
  const commandPalette = $('#commandPalette');
  const commandSearch = $('#commandSearch');
  const commandResults = $('#commandResults');
  function openCommandPalette() {
    if (!commandPalette.open) commandPalette.showModal();
    commandSearch.value = '';
    filterCommandResults('');
    window.setTimeout(() => commandSearch.focus(), 0);
  }
  function filterCommandResults(query) {
    const normalized = query.trim().toLowerCase();
    let visible = 0;
    $$('[data-command-app]', commandResults).forEach((button) => {
      button.hidden = Boolean(normalized && !button.textContent.toLowerCase().includes(normalized));
      if (!button.hidden) visible += 1;
    });
    $('#commandNoResults').hidden = visible > 0;
  }
  $('#commandButton').addEventListener('click', openCommandPalette);
  $('#closeCommandPalette').addEventListener('click', () => commandPalette.close());
  commandSearch.addEventListener('input', () => filterCommandResults(commandSearch.value));
  $$('[data-command-app]', commandResults).forEach((button) => button.addEventListener('click', () => {
    const appId = button.dataset.commandApp;
    commandPalette.close();
    openApp(appId);
  }));

  // Connection state is informational only; LOVE.EXE does not create a remote link.
  const connectionState = $('#connectionState');
  function updateConnectionState() {
    const online = navigator.onLine;
    connectionState.textContent = online ? 'LOCAL SYSTEM READY' : 'OFFLINE · LOCAL DATA ONLY';
    connectionState.classList.toggle('is-offline', !online);
    connectionState.setAttribute('aria-label', online ? 'Browser reports online. No remote connection is active.' : 'Offline mode. Local data only.');
  }
  window.addEventListener('online', updateConnectionState);
  window.addEventListener('offline', updateConnectionState);
  updateConnectionState();

  // Desktop icons and start-menu launchers.
  $$('[data-open]').forEach((button) => button.addEventListener('click', () => openApp(button.dataset.open)));
  $('#startButton').addEventListener('click', () => { startMenu.hidden = !startMenu.hidden; });
  $('#powerButton').addEventListener('click', () => { startMenu.hidden = true; });
  document.addEventListener('pointerdown', (event) => {
    if (!startMenu.hidden && !event.target.closest('#startMenu, #startButton')) startMenu.hidden = true;
  });
  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault(); openCommandPalette(); return;
    }
    if (event.key === 'Escape') {
      if (commandPalette.open || $('#birthdayPreviewDialog').open || $('#importPreviewDialog').open) return;
      if (!startMenu.hidden) startMenu.hidden = true;
      else if (activeWindow) closeApp(activeWindow.dataset.appId);
    }
  });

  // Open a useful landing app after first user gesture? Keep the desktop uncluttered by default.
  window.addEventListener('beforeunload', () => {
    if (gameState && gameState.stop) gameState.stop();
    if (audioObjectUrl) URL.revokeObjectURL(audioObjectUrl);
  });
})();
