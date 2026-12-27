/* LOVE.EXE 6.0 — Birthday Protocol
 * Entirely visual simulation: no real device scan, remote access or network handshake.
 * Personalization is read from the existing local settings profile.
 */
(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const screen = $('#bootScreen');
  if (!screen) return;
  const stages = ['protocolWelcome','protocolConsole','protocolScan','protocolRemote','protocolPuzzle','protocolBirthday'];
  const settingsKey = 'love-exe-settings-v2';
  const soundKey = 'love-exe-sound-enabled';
  const defaults = {
    partnerName: 'SPECIAL USER', ownerName: 'VELOX', birthdayDate: '29 DECEMBER',
    birthdayTitle: 'HAPPY BIRTHDAY, [NAME]!',
    birthdayMessage: 'ขอให้ปีนี้เต็มไปด้วยวันที่ดี สิ่งที่อยากลอง และโอกาสใหม่ ๆ ขอบคุณที่เข้ามาเป็นส่วนหนึ่งในเรื่องราวนี้นะ'
  };
  const readSettings = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(settingsKey) || '{}');
      return { ...defaults, ...(saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {}) };
    } catch { return { ...defaults }; }
  };
  const readSoundPreference = () => { try { return localStorage.getItem(soundKey) !== '0'; } catch { return true; } };
  let soundEnabled = readSoundPreference();
  let audioContext = null;
  let started = false;
  let completed = false;
  let stageTimers = [];
  let puzzleStep = 0;

  function reducedMotionEnabled() {
    return document.body.dataset.reduceMotion === 'true' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  function later(callback, delay) {
    const effectiveDelay = reducedMotionEnabled() ? Math.min(delay, 70) : delay;
    const id = window.setTimeout(callback, effectiveDelay);
    stageTimers.push(id);
    return id;
  }
  function clearTimers() { stageTimers.forEach(window.clearTimeout); stageTimers = []; }
  function showStage(id) {
    stages.forEach((stage) => { const el = $(`#${stage}`); if (el) el.hidden = stage !== id; });
    screen.classList.remove('is-glitch');
    if (!reducedMotionEnabled()) {
      void screen.offsetWidth;
      screen.classList.add('is-glitch');
      later(() => screen.classList.remove('is-glitch'), 450);
    }
    const activeStage = $(`#${id}`);
    const focusTarget = activeStage?.querySelector('h1, h2, [role="log"], button, input');
    if (focusTarget) {
      if (!focusTarget.matches('button, input, textarea, select, a') && !focusTarget.hasAttribute('tabindex')) focusTarget.setAttribute('tabindex', '-1');
      window.setTimeout(() => focusTarget.focus({ preventScroll: true }), 0);
    }
  }
  function audio() {
    if (!soundEnabled) return null;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      audioContext ||= new AudioCtx();
      if (audioContext.state === 'suspended') {
        const resume = audioContext.resume();
        resume?.catch(() => { /* Audio remains muted if the browser blocks playback. */ });
      }
      return audioContext;
    } catch { return null; }
  }
  function tone(frequency, duration = 0.07, type = 'square', gain = 0.035, delay = 0) {
    const ctx = audio(); if (!ctx) return;
    const startAt = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const volume = ctx.createGain();
    oscillator.type = type; oscillator.frequency.setValueAtTime(frequency, startAt);
    volume.gain.setValueAtTime(0.0001, startAt);
    volume.gain.exponentialRampToValueAtTime(gain, startAt + 0.008);
    volume.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    oscillator.connect(volume); volume.connect(ctx.destination);
    oscillator.start(startAt); oscillator.stop(startAt + duration + 0.02);
  }
  function sound(name) {
    if (!soundEnabled) return;
    if (name === 'boot') [220,330,440].forEach((f,i) => tone(f,.09,'square',.022,i*.11));
    else if (name === 'key') tone(680 + Math.random()*180,.025,'square',.012);
    else if (name === 'scan') tone(520,.045,'sine',.018);
    else if (name === 'connect') [392,523,659].forEach((f,i)=>tone(f,.13,'triangle',.025,i*.14));
    else if (name === 'unlock') [523,659,784,1047].forEach((f,i)=>tone(f,.18,'triangle',.035,i*.1));
    else if (name === 'error') tone(150,.2,'sawtooth',.025);
  }
  function toggleSound() {
    soundEnabled = !soundEnabled;
    const button = $('#protocolSoundToggle');
    button.textContent = soundEnabled ? '♫ SOUND ON' : '♫ SOUND OFF';
    button.setAttribute('aria-pressed', String(soundEnabled));
    try { localStorage.setItem(soundKey, soundEnabled ? '1' : '0'); } catch { /* Sound still works for this session. */ }
    if (soundEnabled) sound('connect');
  }
  function appendLine(output, text, className = '') {
    const line = document.createElement('p');
    if (className) line.className = className;
    line.textContent = text;
    output.append(line);
    output.scrollTop = output.scrollHeight;
  }
  const bootLines = [
    ['LOVE.EXE BIOS v6.0', 'line-accent'],
    ['Copyright (c) VELOX SYSTEMS. All memories reserved.', ''],
    ['[ OK ] Power subsystem initialized', 'line-ok'],
    ['[ OK ] Personal interface loaded', 'line-ok'],
    ['[ OK ] Birthday module detected', 'line-ok'],
    ['[ .. ] Checking memory fragments...', 'line-warn'],
    ['[ OK ] Special user identified', 'line-ok'],
    ['A little surprise is waiting inside.', 'line-accent']
  ];
  function runBoot() {
    if (started) return;
    started = true;
    sound('boot');
    showStage('protocolConsole');
    const output = $('#protocolTerminal');
    const progress = $('#protocolProgress');
    const status = $('#protocolStatus');
    const percent = $('#protocolPercent');
    $('#protocolPhaseLabel').textContent = 'BIOS INITIALIZATION';
    let index = 0;
    const next = () => {
      if (index >= bootLines.length) {
        status.textContent = 'BOOT SEQUENCE COMPLETE'; percent.textContent = '100%'; progress.style.width = '100%'; $('#protocolProgressBar').setAttribute('aria-valuenow', '100');
        later(runScan, 650); return;
      }
      const [text, cls] = bootLines[index];
      appendLine(output, text, cls); sound('key');
      const pct = Math.round(((index + 1) / bootLines.length) * 100);
      progress.style.width = `${pct}%`; $('#protocolProgressBar').setAttribute('aria-valuenow', String(pct)); percent.textContent = `${String(pct).padStart(2,'0')}%`;
      status.textContent = `LOADING MODULE ${String(index + 1).padStart(2,'0')} / ${bootLines.length}`;
      index += 1; later(next, 330);
    };
    next();
  }
  function runScan() {
    showStage('protocolScan');
    const list = $('#scanList'); list.replaceChildren();
    const rows = [
      ['Memory fragments','ARCHIVE CHECK'],['Birthday module','DATE CHECK'],['Care.exe','HEARTBEAT'],['Surprise package','INTEGRITY']
    ];
    const items = rows.map(([name,label]) => {
      const row = document.createElement('div'); row.className = 'scan-row';
      const top = document.createElement('div'); top.className = 'scan-row-top';
      const title = document.createElement('strong'); title.textContent = name;
      const status = document.createElement('span'); status.textContent = 'PENDING';
      top.append(title,status);
      const track = document.createElement('div'); track.className = 'scan-track';
      const fill = document.createElement('i'); track.append(fill);
      const foot = document.createElement('small'); foot.textContent = label;
      row.append(top,track,foot); list.append(row);
      return { status, fill };
    });
    let step = 0;
    const update = () => {
      if (step >= items.length) {
        $('#scanStatus').textContent = 'SIMULATION COMPLETE · NO DEVICE OR FILE ACCESS';
        $('#scanPercent').textContent = '100%'; $('#scanProgress').style.width = '100%'; $('#scanProgressBar').setAttribute('aria-valuenow', '100');
        later(runRemote, 650); return;
      }
      items[step].fill.style.width = '100%'; items[step].status.textContent = 'PASS'; items[step].status.classList.add('is-pass');
      sound('scan');
      const pct = Math.round(((step + 1) / items.length) * 100);
      $('#scanProgress').style.width = `${pct}%`; $('#scanProgressBar').setAttribute('aria-valuenow', String(pct)); $('#scanPercent').textContent = `${String(pct).padStart(2,'0')}%`;
      step += 1; later(update, 460);
    };
    update();
  }
  function runRemote() {
    showStage('protocolRemote');
    const log = $('#remoteLog'); log.replaceChildren();
    const messages = [
      'Resolving fictional node: HER LITTLE WORLD...',
      'Building a visual-only signal path...',
      'Handshake accepted. No external connection made.',
      'Secure surprise channel: READY'
    ];
    $('#remoteStatus').textContent = 'CONNECTING';
    let index = 0;
    const next = () => {
      if (index >= messages.length) {
        $('#remoteStatus').textContent = 'CONNECTED'; $('#remoteSignal').textContent = '♥ 100%';
        sound('connect'); later(runPuzzle, 850); return;
      }
      appendLine(log, `> ${messages[index]}`);
      $('#remoteSignal').textContent = `${Math.min(25 * (index + 1), 100)}%`;
      index += 1; later(next, 500);
    };
    next();
  }
  const puzzle = [
    { question: 'Which date marks the beginning of this chapter?', options: ['29 DECEMBER 2026','31 JULY 2026','01 JANUARY 2026'], answer: 1, hint: 'It was the last day of July 2026.' },
    { question: 'When is the special user’s birthday?', options: ['19 DECEMBER','29 NOVEMBER','29 DECEMBER'], answer: 2, hint: 'The day is 29, and the month is December.' },
    { question: 'Decode this binary word to unlock the birthday file.', binary: '01001100 01001111 01010110 01000101', answerText: 'LOVE', hint: 'Each 8-bit group is an ASCII character. The first one is L.' }
  ];
  function updatePuzzleProgress() {
    $$('#puzzleProgress i').forEach((dot,index) => {
      dot.classList.toggle('is-current', index === puzzleStep);
      dot.classList.toggle('is-done', index < puzzleStep);
    });
    $('#puzzleCounter').textContent = `FRAGMENT ${String(puzzleStep + 1).padStart(2,'0')} / 03`;
  }
  // Keep the birthday question in step with the date saved in Settings.
  function syncBirthdayQuestion() {
    const date = String(readSettings().birthdayDate || defaults.birthdayDate).trim().toUpperCase();
    const decoys = ['19 DECEMBER', '29 NOVEMBER', '14 FEBRUARY'].filter((option) => option !== date).slice(0, 2);
    Object.assign(puzzle[1], { options: [...decoys, date], answer: 2, hint: 'Think of the birthday this surprise was made for.' });
  }
  function runPuzzle() {
    syncBirthdayQuestion();
    puzzleStep = 0; showStage('protocolPuzzle'); renderPuzzle();
  }
  function renderPuzzle() {
    const item = puzzle[puzzleStep];
    updatePuzzleProgress(); $('#puzzleQuestion').textContent = item.question;
    $('#puzzleFeedback').textContent = '';
    const options = $('#puzzleOptions'); options.replaceChildren();
    const binary = $('#puzzleBinary'); const answerForm = $('#puzzleAnswerForm');
    binary.hidden = !item.binary; binary.textContent = item.binary || '';
    answerForm.hidden = !item.answerText; $('#puzzleAnswer').value = '';
    if (item.options) item.options.forEach((option,index) => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'puzzle-option';
      button.textContent = option;
      button.addEventListener('click', () => {
        if (index === item.answer) acceptPuzzleAnswer();
        else { $('#puzzleFeedback').textContent = 'NOT QUITE. TRY ANOTHER FRAGMENT.'; sound('error'); button.classList.add('is-wrong'); }
      });
      options.append(button);
    });
    options.hidden = !item.options;
    window.setTimeout(() => (item.options ? options.querySelector('button') : $('#puzzleAnswer'))?.focus(), 0);
  }
  function acceptPuzzleAnswer() {
    $('#puzzleFeedback').textContent = 'FRAGMENT RESTORED. ACCESS VERIFIED.'; sound('unlock');
    puzzleStep += 1;
    if (puzzleStep >= puzzle.length) { later(showBirthday, 650); return; }
    later(renderPuzzle, 550);
  }
  $('#puzzleAnswerForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const value = $('#puzzleAnswer').value.trim().toUpperCase().replace(/\s+/g,'');
    if (value === puzzle[puzzleStep].answerText) acceptPuzzleAnswer();
    else { $('#puzzleFeedback').textContent = 'DECODE FAILED. CHECK THE 8-BIT GROUPS.'; sound('error'); }
  });
  $('#puzzleHint').addEventListener('click', () => {
    const item = puzzle[puzzleStep]; $('#puzzleFeedback').textContent = `HINT: ${item.hint}`;
  });
  function addConfetti() {
    const holder = $('.birthday-sparkles'); holder.replaceChildren();
    if (reducedMotionEnabled()) return;
    const colors = ['#f5b6cb','#a9c9bd','#f2d3a5','#c6b4e5','#fff0dc'];
    for (let i=0;i<34;i++) {
      const piece = document.createElement('i'); piece.style.left = `${Math.random()*100}%`;
      piece.style.background = colors[i%colors.length]; piece.style.animationDelay = `${Math.random()*1.8}s`;
      piece.style.setProperty('--drift', `${Math.round(Math.random()*120-60)}px`); holder.append(piece);
    }
  }
  function showBirthday() {
    showStage('protocolBirthday'); completed = false;
    const settings = readSettings();
    const name = String(settings.partnerName || defaults.partnerName).trim();
    $('#birthdayDateLabel').textContent = String(settings.birthdayDate || defaults.birthdayDate).slice(0,32);
    const title = String(settings.birthdayTitle || defaults.birthdayTitle).replaceAll('[NAME]', name).replaceAll('{name}', name);
    $('#birthdayTitle').textContent = title;
    $('#birthdayMessage').textContent = String(settings.birthdayMessage || defaults.birthdayMessage);
    $('#birthdaySignature').textContent = `— with care, ${String(settings.ownerName || defaults.ownerName).slice(0,32)}`;
    $('#birthdayLetter').hidden = true; $('#birthdayEnterDesktop').hidden = true; $('#birthdayOpenLetter').hidden = false;
    addConfetti(); sound('unlock');
  }
  $('#birthdayOpenLetter').addEventListener('click', () => {
    $('#birthdayLetter').hidden = false; $('#birthdayOpenLetter').hidden = true; $('#birthdayEnterDesktop').hidden = false;
    sound('connect');
    $('#birthdayMessage').focus({ preventScroll: true });
    $('#birthdayLetter').scrollIntoView({ behavior: reducedMotionEnabled() ? 'auto' : 'smooth', block: 'nearest' });
  });
  $('#birthdayEnterDesktop').addEventListener('click', () => {
    if (completed) return; completed = true;
    clearTimers();
    window.dispatchEvent(new CustomEvent('loveexe:enter-desktop'));
  });
  const motionToggle = $('#protocolMotionToggle');
  function syncMotionToggle() {
    const manual = document.body.dataset.reduceMotion === 'true';
    const system = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const enabled = manual || system;
    motionToggle.textContent = manual ? '◌ REDUCED MOTION' : system ? '◌ DEVICE PREFERENCE' : '◌ MOTION ON';
    motionToggle.setAttribute('aria-pressed', String(enabled));
    motionToggle.disabled = system && !manual;
    motionToggle.title = system && !manual ? 'Your device has requested reduced motion; this preference is respected.' : 'Toggle reduced visual motion.';
  }
  motionToggle.addEventListener('click', () => {
    const enabled = document.body.dataset.reduceMotion !== 'true';
    document.body.dataset.reduceMotion = String(enabled);
    try {
      const saved = JSON.parse(localStorage.getItem(settingsKey) || '{}');
      const next = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
      next.reduceMotion = enabled; localStorage.setItem(settingsKey, JSON.stringify(next));
    } catch { /* The preference remains active for this page session. */ }
    window.dispatchEvent(new CustomEvent('loveexe:motion-change', { detail: { enabled } }));
    syncMotionToggle();
  });
  window.addEventListener('loveexe:motion-change', syncMotionToggle);
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', syncMotionToggle);
  syncMotionToggle();
  $('#protocolSoundToggle').textContent = soundEnabled ? '♫ SOUND ON' : '♫ SOUND OFF';
  $('#protocolSoundToggle').setAttribute('aria-pressed', String(soundEnabled));
  $('#bootEnter').addEventListener('click', runBoot);
  $('#protocolSoundToggle').addEventListener('click', toggleSound);
  if (new URLSearchParams(window.location.search).get('test') === '1') $('#protocolSkip').hidden = false;
  $('#protocolSkip').addEventListener('click', () => {
    clearTimers(); completed = true;
    window.dispatchEvent(new CustomEvent('loveexe:enter-desktop'));
  });
})();
