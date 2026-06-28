/* =============================================
   TYPETEST — script.js  (v2)
   New: theme switcher, font family/size picker,
        sound effects (Web Audio API)
============================================= */

"use strict";

// ── WORD BANKS ────────────────────────────────────────────────────────────────

const WORDS = {
  easy: [
    "the","be","to","of","and","in","that","have","it","for","not","on","with",
    "he","as","you","do","at","this","but","his","by","from","they","we","say",
    "her","she","or","an","will","my","one","all","would","there","their","what",
    "so","up","out","if","about","who","get","which","go","me","when","make",
    "can","like","time","no","just","him","know","take","into","your","some",
    "could","them","see","other","than","then","now","look","only","come","its",
    "over","think","also","back","after","use","two","how","our","work","first",
    "well","way","even","new","want","because","any","these","give","most","us"
  ],
  medium: [
    "ability","absence","account","achieve","across","action","active","actual",
    "address","advance","afraid","agency","almost","already","although","always",
    "amount","answer","appear","around","arrive","article","assume","attack",
    "attempt","attention","balance","become","before","behind","believe","benefit",
    "between","beyond","bright","budget","building","button","camera","capital",
    "careful","carry","center","certain","change","charge","choice","citizen",
    "clearly","climate","collect","common","compare","complete","concern","confirm",
    "connect","consider","contact","contain","control","correct","country","create",
    "culture","current","damage","decide","defend","define","deliver","demand",
    "despite","detail","develop","direct","discuss","disease","display","distance",
    "double","during","easily","education","effort","either","energy","enough",
    "entire","enter","equal","escape","establish","every","example","exist",
    "expect","explain","express","extend","factor","family","famous","feature"
  ],
  hard: [
    "acknowledgment","administration","approximately","authentication",
    "bibliography","breakthrough","bureaucratic","circumference","collaboration",
    "communication","comprehensive","configuration","consciousness","consequently",
    "consideration","constitutional","controversial","correspondent","crystallization",
    "demonstration","differentiate","disappointment","discrimination","documentation",
    "electromagnetic","entrepreneurial","environmental","establishment",
    "extraordinary","infrastructure","interpretation","investigation",
    "jurisprudence","knowledgeable","manufacturing","measurements",
    "multidimensional","nevertheless","opportunities","organizational",
    "overwhelming","participation","perseverance","pharmaceutical","phenomenon",
    "philosophical","physiological","predetermined","prioritization","professional",
    "psychological","qualification","quantitative","questionnaire","reconciliation",
    "recommendation","responsibility","revolutionary","simultaneously","sophisticated",
    "specification","straightforward","subconscious","sustainability","technological",
    "telecommunication","transformation","understanding","unfortunately",
    "visualization","vulnerability"
  ],
  expert: [
    "const result = await fetch(url);",
    "function* generator() { yield 42; }",
    "Array.from({ length: 5 }, (_, i) => i * 2);",
    "obj?.property ?? 'default';",
    "const [a, ...rest] = [1, 2, 3, 4];",
    "document.querySelector('#app').innerHTML = '';",
    "Promise.all([fetch('/a'), fetch('/b')]);",
    "let x: Record<string, number> = {};",
    "throw new TypeError('Expected string, got ' + typeof val);",
    "export default function Component({ prop = 'hi' }) {}",
    "if (n > 0 && n < 100) return n ** 2 + 1;",
    "const map = new Map<string, boolean>();",
    "import { useState, useEffect } from 'react';",
    "while (queue.length > 0) { process(queue.shift()); }",
    "type Nullable<T> = T | null | undefined;",
    "server.listen(3000, '0.0.0.0', () => console.log('ready'));",
    "SELECT * FROM users WHERE active = 1 ORDER BY created_at DESC;",
    "git commit -m 'fix: resolve memory leak in event loop'",
  ]
};

const DIFFICULTY_DEFAULTS = {
  easy:   { time: 30, wordCount: 60 },
  medium: { time: 30, wordCount: 50 },
  hard:   { time: 60, wordCount: 30 },
  expert: { time: 60, wordCount: 10 },
};

// ── AUDIO ENGINE ──────────────────────────────────────────────────────────────

let audioCtx = null;

function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

// Generic tone burst helper
function playTone({ freq = 440, type = 'sine', attack = 0.005, decay = 0.08, gain = 0.18, detune = 0 } = {}) {
  const ctx = getAudioCtx();
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.connect(env);
  env.connect(ctx.destination);
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  osc.detune.setValueAtTime(detune, ctx.currentTime);
  env.gain.setValueAtTime(0, ctx.currentTime);
  env.gain.linearRampToValueAtTime(gain, ctx.currentTime + attack);
  env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + attack + decay);
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + attack + decay + 0.01);
}

// Noise burst (for typewriter/mechanical)
function playNoise({ duration = 0.04, gain = 0.12, highpass = 800 } = {}) {
  const ctx = getAudioCtx();
  const bufSize = ctx.sampleRate * duration;
  const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = highpass;
  const env = ctx.createGain();
  src.connect(hp);
  hp.connect(env);
  env.connect(ctx.destination);
  env.gain.setValueAtTime(gain, ctx.currentTime);
  env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  src.start();
  src.stop(ctx.currentTime + duration + 0.01);
}

const SOUND_PROFILES = {
  off: { key: () => {}, error: () => {}, finish: () => {} },

  soft: {
    key:    () => playTone({ freq: 600 + Math.random() * 80, type: 'sine',     gain: 0.10, decay: 0.06 }),
    error:  () => playTone({ freq: 220,                       type: 'triangle', gain: 0.14, decay: 0.12 }),
    finish: () => {
      [523, 659, 784].forEach((f, i) =>
        setTimeout(() => playTone({ freq: f, type: 'sine', gain: 0.18, decay: 0.25 }), i * 120));
    },
  },

  mechanical: {
    key:    () => { playNoise({ duration: 0.03, gain: 0.18, highpass: 1200 });
                    playTone({ freq: 180, type: 'square', gain: 0.06, decay: 0.03 }); },
    error:  () => { playNoise({ duration: 0.06, gain: 0.22, highpass: 400 });
                    playTone({ freq: 120, type: 'square', gain: 0.10, decay: 0.08 }); },
    finish: () => {
      [220, 277, 330, 440].forEach((f, i) =>
        setTimeout(() => { playTone({ freq: f, type: 'square', gain: 0.12, decay: 0.18 }); }, i * 90));
    },
  },

  typewriter: {
    key:    () => { playNoise({ duration: 0.05, gain: 0.14, highpass: 600 });
                    playTone({ freq: 260 + Math.random() * 40, type: 'sawtooth', gain: 0.04, decay: 0.04 }); },
    error:  () => { playNoise({ duration: 0.09, gain: 0.20, highpass: 300 });
                    playTone({ freq: 140, type: 'sawtooth', gain: 0.08, decay: 0.10 }); },
    finish: () => {
      // Bell ding
      playTone({ freq: 880, type: 'sine', gain: 0.22, decay: 0.5 });
      setTimeout(() => playTone({ freq: 1100, type: 'sine', gain: 0.14, decay: 0.4 }), 200);
    },
  },
};

let currentSound = 'off';
function sound(event) {
  try { SOUND_PROFILES[currentSound]?.[event]?.(); } catch(e) {}
}

// ── STATE ─────────────────────────────────────────────────────────────────────

let state = {
  difficulty: 'easy',
  timeLimit:  30,
  currentText: '',
  started:  false,
  finished: false,
  timeLeft:  30,
  totalTime: 30,
  timerID:   null,
  correctChars: 0,
  totalTyped:   0,
  errors:       0,
  errorSet:     new Set(),
  prevTyped:    '',   // track last value to detect new keystrokes
};

// ── DOM REFS ──────────────────────────────────────────────────────────────────

const $  = id => document.getElementById(id);
const textDisplay     = $('textDisplay');
const typeInput       = $('typeInput');
const wpmDisplay      = $('wpmDisplay');
const accuracyDisplay = $('accuracyDisplay');
const timerDisplay    = $('timerDisplay');
const timerFill       = $('timerFill');
const errorsDisplay   = $('errorsDisplay');
const diffBadge       = $('difficultyBadge');
const resultOverlay   = $('resultOverlay');
const finalWpm        = $('finalWpm');
const finalAcc        = $('finalAcc');
const finalErrors     = $('finalErrors');
const finalChars      = $('finalChars');
const resultGrade     = $('resultGrade');
const resultIcon      = $('resultIcon');

// ── TEXT GENERATION ───────────────────────────────────────────────────────────

function generateText(difficulty) {
  const bank = WORDS[difficulty];
  if (difficulty === 'expert') {
    return [...bank].sort(() => Math.random() - 0.5).slice(0, 6).join('\n');
  }
  const { wordCount } = DIFFICULTY_DEFAULTS[difficulty];
  const shuffled = [...bank].sort(() => Math.random() - 0.5);
  const pool = [];
  while (pool.length < wordCount) pool.push(...shuffled);
  return pool.slice(0, wordCount).join(' ');
}

// ── RENDER TEXT ───────────────────────────────────────────────────────────────

function renderText(text) {
  textDisplay.innerHTML = '';
  [...text].forEach((ch, i) => {
    const span  = document.createElement('span');
    span.classList.add('char');
    const inner = document.createElement('span');
    inner.textContent = ch === ' ' ? '\u00A0' : ch;
    span.appendChild(inner);
    span.dataset.index = i;
    if (i === 0) span.classList.add('cursor');
    textDisplay.appendChild(span);
  });
}

function getCharSpan(i) {
  return textDisplay.querySelector(`.char[data-index="${i}"]`);
}

// ── INIT / RESET ──────────────────────────────────────────────────────────────

function init() {
  clearInterval(state.timerID);
  const text = generateText(state.difficulty);
  state = {
    ...state,
    currentText: text,
    started:  false,
    finished: false,
    timeLeft:  state.timeLimit,
    totalTime: state.timeLimit,
    timerID:   null,
    correctChars: 0,
    totalTyped:   0,
    errors:       0,
    errorSet:     new Set(),
    prevTyped:    '',
  };

  renderText(text);
  typeInput.value = '';
  typeInput.disabled = false;
  typeInput.placeholder = 'Click here and start typing…';

  wpmDisplay.textContent      = '—';
  accuracyDisplay.textContent = '—';
  timerDisplay.textContent    = state.timeLimit;
  errorsDisplay.textContent   = '0';

  timerFill.style.width = '100%';
  timerFill.className   = 'timer-fill';

  resultOverlay.classList.remove('visible');
  updateDiffBadge();
}

function updateDiffBadge() {
  const labels = { easy:'EASY', medium:'MEDIUM', hard:'HARD', expert:'EXPERT' };
  diffBadge.textContent = labels[state.difficulty];
  diffBadge.className   = 'difficulty-badge ' + state.difficulty;
}

// ── TIMER ─────────────────────────────────────────────────────────────────────

function startTimer() {
  state.started = true;
  typeInput.placeholder = '';
  state.timerID = setInterval(() => {
    state.timeLeft--;
    timerDisplay.textContent = state.timeLeft;
    const pct = (state.timeLeft / state.totalTime) * 100;
    timerFill.style.width = pct + '%';
    if (pct <= 20)       timerFill.className = 'timer-fill danger';
    else if (pct <= 40)  timerFill.className = 'timer-fill warning';
    updateLiveStats();
    if (state.timeLeft <= 0) finishTest();
  }, 1000);
}

// ── LIVE STATS ────────────────────────────────────────────────────────────────

function updateLiveStats() {
  const elapsed = state.totalTime - state.timeLeft;
  const minutes = elapsed / 60;
  const wpm = minutes > 0 ? Math.round(state.correctChars / 5 / minutes) : 0;
  const acc = state.totalTyped > 0
    ? Math.round(((state.totalTyped - state.errors) / state.totalTyped) * 100)
    : 100;
  wpmDisplay.textContent      = wpm;
  accuracyDisplay.textContent = acc + '%';
  errorsDisplay.textContent   = state.errors;
}

// ── INPUT HANDLER ─────────────────────────────────────────────────────────────

typeInput.addEventListener('input', () => {
  if (state.finished) return;

  const typed = typeInput.value;
  const text  = state.currentText;
  const len   = typed.length;

  if (!state.started && len > 0) startTimer();

  // Detect new character for sound
  if (len > state.prevTyped.length) {
    const newCharIdx = len - 1;
    const isCorrect  = typed[newCharIdx] === text[newCharIdx];
    sound(isCorrect ? 'key' : 'error');
  }
  state.prevTyped = typed;

  // Re-render character states
  [...text].forEach((_, i) => {
    const span = getCharSpan(i);
    if (!span) return;
    span.classList.remove('correct', 'incorrect', 'cursor');
    if (i < len) {
      if (typed[i] === text[i]) span.classList.add('correct');
      else { span.classList.add('incorrect'); state.errorSet.add(i); }
    } else if (i === len) {
      span.classList.add('cursor');
    }
  });

  state.totalTyped = len;
  state.errors     = state.errorSet.size;

  let correct = 0;
  for (let i = 0; i < len; i++) {
    if (i < text.length && typed[i] === text[i]) correct++;
  }
  state.correctChars = correct;

  if (state.started) updateLiveStats();
  if (len >= text.length) finishTest();
});

typeInput.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') {
    e.preventDefault();
    init();
    typeInput.focus();
  }
});

// ── FINISH ────────────────────────────────────────────────────────────────────

function finishTest() {
  if (state.finished) return;
  state.finished = true;
  clearInterval(state.timerID);
  typeInput.disabled = true;

  const elapsed = state.totalTime - state.timeLeft;
  const minutes = Math.max(elapsed, 1) / 60;
  const wpm = Math.round(state.correctChars / 5 / minutes);
  const acc = state.totalTyped > 0
    ? Math.round(((state.totalTyped - state.errors) / state.totalTyped) * 100)
    : 100;

  finalWpm.textContent    = wpm;
  finalAcc.textContent    = acc + '%';
  finalErrors.textContent = state.errors;
  finalChars.textContent  = state.correctChars;

  const grade = getGrade(wpm, acc);
  resultGrade.textContent = grade.message;
  resultIcon.textContent  = grade.icon;

  sound('finish');
  setTimeout(() => resultOverlay.classList.add('visible'), 120);
}

function getGrade(wpm, acc) {
  if (acc < 70)   return { icon:'💀', message:'Slow down — accuracy first. You can do this!' };
  if (wpm < 20)   return { icon:'🐢', message:'Good start! Keep practicing to build speed.' };
  if (wpm < 40)   return { icon:'🌱', message:'Getting there! Consistency beats bursts.' };
  if (wpm < 60)   return { icon:'⚡', message:"Solid speed! You're above average." };
  if (wpm < 80)   return { icon:'🔥', message:"Great typing! You're in the top tier." };
  if (wpm < 100)  return { icon:'🚀', message:'Blazing fast! Nearly professional speed.' };
  return                 { icon:'🏆', message:'Elite level. Incredible!' };
}

// ── DIFFICULTY / TIME BUTTONS ─────────────────────────────────────────────────

document.querySelectorAll('#difficultyBtns .btn-option').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#difficultyBtns .btn-option').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.difficulty = btn.dataset.diff;
    const defaultTime = DIFFICULTY_DEFAULTS[state.difficulty].time;
    state.timeLimit = defaultTime;
    document.querySelectorAll('#timeBtns .btn-option').forEach(b =>
      b.classList.toggle('active', parseInt(b.dataset.time) === defaultTime));
    init(); typeInput.focus();
  });
});

document.querySelectorAll('#timeBtns .btn-option').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#timeBtns .btn-option').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.timeLimit = parseInt(btn.dataset.time);
    init(); typeInput.focus();
  });
});

// ── CUSTOMISE PANEL TOGGLE ────────────────────────────────────────────────────

const customiseToggle = $('customiseToggle');
const customisePanel  = $('customisePanel');

customiseToggle.addEventListener('click', () => {
  const open = customisePanel.hidden;
  customisePanel.hidden = !open;
  customiseToggle.setAttribute('aria-expanded', String(open));
  customiseToggle.classList.toggle('active', open);
});

// ── THEME SWITCHER ────────────────────────────────────────────────────────────

document.querySelectorAll('.theme-swatch').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.theme-swatch').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.documentElement.setAttribute('data-theme', btn.dataset.theme);
  });
});

// ── FONT FAMILY ───────────────────────────────────────────────────────────────

function setFont(family) {
  document.documentElement.style.setProperty('--type-font', `'${family}'`);
}

document.querySelectorAll('#fontBtns .btn-option').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#fontBtns .btn-option').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    setFont(btn.dataset.font);
  });
});

// ── FONT SIZE ─────────────────────────────────────────────────────────────────

const fontSizeSlider = $('fontSizeSlider');
const fontSizeValue  = $('fontSizeValue');

fontSizeSlider.addEventListener('input', () => {
  const px = fontSizeSlider.value + 'px';
  document.documentElement.style.setProperty('--type-size', px);
  fontSizeValue.textContent = px;
});

// ── SOUND BUTTONS ─────────────────────────────────────────────────────────────

document.querySelectorAll('#soundBtns .btn-option').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#soundBtns .btn-option').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentSound = btn.dataset.sound;
    // Play a preview key sound on selection (except off)
    if (currentSound !== 'off') sound('key');
  });
});

// ── RESET / RESTART ───────────────────────────────────────────────────────────

$('resetBtn').addEventListener('click',   () => { init(); typeInput.focus(); });
$('restartBtn').addEventListener('click', () => { init(); typeInput.focus(); });

// ── BOOT ──────────────────────────────────────────────────────────────────────

init();