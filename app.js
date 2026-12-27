{
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const main = $('#main');
const today = CHALLENGES.find(c => c.state === 'open');

/* What this device remembers */
const KEY = 'cbc-redesign-2';
const blank = () => ({ user: null, draft: {}, entry: null, note: null, posts: [], sky: 'auto' });
let S = blank();
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
if (!CLOCKS[S.sky]) S.sky = 'auto';
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
let file = null, pending = null, fresh = false;

/* Prototype clock */
let t0 = Date.now();
const now = () => S.sky === 'auto' ? Date.UTC(2026, 11, 27) + Date.now() % 864e5 : CLOCKS[S.sky].at + (Date.now() - t0);
const skyNow = () => { const t = new Date(now()).getUTCHours(); return t < 5 || t >= 18 ? 'night' : t < 12 ? 'morning' : t < 16 ? 'afternoon' : 'sunset'; };
const paintSky = () => {
  const k = skyNow(), root = document.documentElement;
  if (root.dataset.sky !== k) { root.dataset.sky = k; $('meta[name=theme-color]').content = CLOCKS[k].bar; }
  root.toggleAttribute('data-last-hour', DEADLINE - now() < 36e5);
};
const left = () => {
  const m = Math.max(0, Math.ceil((DEADLINE - now()) / 6e4)), h = Math.floor(m / 60);
  return !m ? 'Closed' : h ? `${h}h ${m % 60}m left` : `${m} min left`;
};
const clock = () => {
  const s = Math.max(0, Math.ceil((DEADLINE - now()) / 1e3)), p = n => String(n).padStart(2, '0');
  return s ? `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}` : 'Closed';
};
const isOpen = () => now() < DEADLINE;
const hhmm = t => new Date(t).toISOString().slice(11, 16);
const tick = () => {
  paintSky();
  document.querySelectorAll('[data-clock]').forEach(e => e.textContent = clock());
  document.querySelectorAll('[data-left]').forEach(e => { const l = left(); if (e.textContent !== l) e.textContent = l; });
};
const setSky = k => {
  S.sky = k; t0 = Date.now(); save();
  $('#clock').innerHTML = Object.entries(CLOCKS).map(([id, c]) => `<button data-sky="${id}" aria-pressed="${id === k}">${c.label}</button>`).join('');
  tick();
};

/* The building: one window per challenge */
const slats = (x, y, w, h) => Array.from({ length: Math.floor(h / 8) }, (_, i) =>
  `<path d="M${x + 4} ${y + 7 + i * 8}h${w - 8}" stroke="var(--shut2)" stroke-width="2.5"/>`).join('');
const pane = c => {
  const i = c.n - 1, w = 82, h = 52, x = 45 + (i % 3) * 114, y = 290 + Math.floor(i / 3) * 60, m = x + w / 2;
  let inside, label, mark = '';
  if (c.state === 'open') {
    label = `Today: ${c.title}. ${c.when}`;
    inside = `<rect class="halo" x="${x - 9}" y="${y - 9}" width="${w + 18}" height="${h + 18}" rx="12" fill="var(--room)"/><path class="leafL" d="M${x} ${y}l-14 -5v${h + 10}l14 -5z" fill="var(--shut)"/><path class="leafR" d="M${x + w} ${y}l14 -5v${h + 10}l-14 -5z" fill="var(--shut2)"/>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--room)"/><path class="beam" d="M${x} ${y}h${w}v${h}h-${w}z" fill="#fff3cf"/>
      <path d="M${m + 5} ${y + h}c0-16 6-22 17-22s17 6 17 22z" fill="var(--roof)"/><circle cx="${m + 22}" cy="${y + 21}" r="9.5" fill="#4a2a1d"/><path d="M${m + 12} ${y + 19}a10 10 0 0 1 20 0q-10-6-20 0z" fill="#17101a"/>
      <path d="M${m - 9} ${y + h - 3}l-5-17h22l5 17z" fill="#101b35"/><path d="M${x} ${y + h - 3}h${w}v3h-${w}z" fill="#8a4b20"/>
      <text x="${x + 6}" y="${y + 15}" style="text-anchor:start;font-weight:700" font-size="14" fill="#101b35">Today</text><text x="${x + 6}" y="${y + 40}" style="text-anchor:start;font-weight:800" font-size="29" fill="#101b35">${c.n}</text>`;
  } else if (c.state === 'closed') {
    const mine = S.user?.returning ? (c.mine ?? 'Missed') : 'Closed';
    label = `Challenge ${c.n}: ${c.title}. ${c.when}`;
    inside = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--glass)"/><path d="M${x} ${y + h}l34-${h}h20l-34 ${h}z" fill="#fff" opacity=".28"/>
      <text x="${m}" y="${y + 26}" font-size="25" fill="var(--ink)">${c.n}</text><text x="${m}" y="${y + 43}" font-size="14" fill="var(--ink)">${mine}${c.mine && S.user?.returning ? ' pts' : ''}</text>`;
    if (c.mine && S.user?.returning) mark = `<circle cx="${x + w - 3}" cy="${y + 3}" r="11" fill="var(--act)" stroke="var(--line-art)" stroke-width="2.5"/><path d="M${x + w - 8} ${y + 3}l4 4 6-8" fill="none" stroke="#101b35" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
  } else {
    label = `Challenge ${c.n}. ${c.title}`;
    inside = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--shut)"/>${slats(x, y, w, h)}<path d="M${m} ${y}v${h}" stroke="var(--shut2)" stroke-width="3"/>
      <rect x="${m - 29}" y="${y + 14}" width="58" height="24" rx="3" fill="#fff"/><text x="${m}" y="${y + 31.5}" font-size="15" fill="#101b35">${c.day}</text>`;
  }
  return `<a href="#challenge-${c.n}" data-state="${c.state}" aria-label="${esc(label)}">${inside}${c.state === 'open' ? '' : `<path d="M${x} ${y}h${w}v6H${x + 6}v${h - 6}h-6z" fill="var(--shade)"/>`}<rect class="frame" x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="var(--line-art)" stroke-width="2.5" stroke-linejoin="round"/>${mark}</a>`;
};
const palm = (x, y, s, flip = 1) => `<g pointer-events="none" transform="translate(${x} ${y}) scale(${s * flip} ${s})"><path d="M-5 0Q-1-80 14-150l9 2Q12-78 9 0z" fill="var(--trunk)" stroke="var(--line-art)" stroke-width="2"/>
  <g class="sway" style="--d:${-x % 5}s"><g transform="translate(18 -150)" fill="var(--leaf)" stroke="var(--line-art)" stroke-width="2" stroke-linejoin="round">${['M0 0Q-34-30-66 12-34-8 0 0z', 'M0 0Q-22-54-58-46-24-34 0 0z', 'M0 0Q6-52 36-58 18-34 0 0z', 'M0 0Q34-38 64-10 32-14 0 0z', 'M0 0Q30-8 44 32 22 8 0 0z', 'M0 0Q-26 4-36 40-18 12 0 0z'].map(d => `<path d="${d}"/>`).join('')}</g></g></g>`;
const cloud = (x, y, s, d) => `<g class="cloud" style="--d:${d}s"><path transform="translate(${x} ${y}) scale(${s})" d="M0 0q2-14 16-13 6-17 24-13 15 3 16 15 15-3 19 11z" fill="var(--cloud)"/></g>`;
const tiles = (x1, x2, y, rows, slope) => { let d = ''; for (let r = 0; r < rows; r++) for (let x = x1 - r * slope; x < x2 + r * slope - 6; x += 11) d += `M${x} ${y + r * 9}q5.5 7 11 0`; return d; };
const rays = (n, a, b) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = i % 2 ? b - 6 : b; return `M${(c * a).toFixed(1)} ${(s * a).toFixed(1)}L${(c * e).toFixed(1)} ${(s * e).toFixed(1)}`; }).join('');
const spark = `<g class="spin"><path d="${rays(20, 78, 94)}" stroke="var(--sun)" stroke-width="6" stroke-linecap="round"/></g>`;
const building = () => `<svg viewBox="0 0 400 440" role="group" aria-label="The Balme Library at sunrise. Its six windows are the six challenges.">
  <g class="far2"><g class="sunpos"><g transform="translate(300 262)">${spark}<circle r="70" fill="var(--sun)"/></g></g></g>
  <g class="far3">${cloud(-20, 228, 1, 0)}${cloud(-190, 90, 1.5, -20)}${cloud(500, 170, 1.4, -34)}</g>
  <text x="198" y="124" font-size="168" style="font-weight:800" fill="var(--ink)" textLength="364" lengthAdjust="spacingAndGlyphs">CBC</text>
  <text x="22" y="159" font-size="34" style="text-anchor:start;font-weight:700" fill="var(--ink)">Holiday Challenge</text>
  <g class="birds" fill="none" stroke="var(--ink)" stroke-width="2.6" stroke-linecap="round"><path d="M78 206q6-8 12 0 6-8 12 0"/><path d="M108 190q5-7 10 0 5-7 10 0"/><path d="M50 192q4-6 8 0 4-6 8 0"/></g>
  <path class="far1" d="M-1600 440V372q300-30 620-12t560-20q170-26 330-14t240 8 330-14 420 26 700 6v88z" fill="var(--far)"/>
  <path class="far1" d="M-70 412c-14-26 0-50 24-48 2-26 40-34 54-10 22-8 40 10 34 58zM350 412c-8-44 6-64 30-58 10-28 52-24 58 6 28 0 36 28 22 52z" fill="var(--bush)"/>
  <path d="M20 408h360l-22 12H-46z" fill="var(--shade)"/>
  <g stroke="var(--line-art)" stroke-width="2.5" stroke-linejoin="round">
  <path d="M20 284h360v124H20z" fill="var(--wall)"/><path d="M20 285h360v9H20zM122 294h16v114h-16z" fill="var(--shade)" stroke="none"/>
  <path d="M8 285Q28 277 38 250H362Q372 277 392 285z" fill="var(--roof)"/><path d="${tiles(42, 128, 258, 3, 4)}${tiles(272, 352, 258, 3, 4)}" fill="none" stroke="var(--roof2)" stroke-width="2"/><path d="M8 285Q28 277 38 250H60Q50 277 32 285zM60 251h302l4 8H57z" fill="#fff" opacity=".16" stroke="none"/>
  <path d="M182 204h36v26h-36z" fill="var(--wall)"/><path d="M193 230v-13q7-9 14 0v13z" fill="var(--shut)"/><path d="M168 205Q192 198 200 172 208 198 232 205z" fill="var(--roof)"/>
  <path d="M138 262h124v146H138z" fill="var(--wall)"/><path d="M138 263h124v10H138z" fill="var(--shade)" stroke="none"/><path d="M122 263Q147 254 157 228H243Q253 254 278 263z" fill="var(--roof)"/><path d="${tiles(162, 238, 236, 3, 5)}" fill="none" stroke="var(--roof2)" stroke-width="2"/><path d="M122 263Q147 254 157 228H186Q178 254 160 263z" fill="var(--roof2)" opacity=".45" stroke="none"/><path d="M168 205Q192 198 200 172 199 198 196 205z" fill="var(--roof2)" opacity=".45" stroke="none"/>
  <path d="M176 271v11M188 271v11M200 271v11M212 271v11M224 271v11" stroke-width="5" stroke="var(--shut)" stroke-linecap="round"/></g>
  ${CHALLENGES.map(pane).join('')}
  <path d="M-1600 408h3600v40H-1600z" fill="var(--lawn)"/>
  <path d="M-6 420q-40 4-74 14h26q30-8 54-12zM412 421q-40 4-70 14h24q30-9 50-12z" fill="var(--shade)"/>
  <g transform="translate(0 7)" pointer-events="none">${[34, 74, 112, 288, 326, 364].map((x, i) => `<path d="M${x - 19} 416q-4-13 8-14 4-10 13-6 12-4 14 8 9 4 3 12z" fill="var(--leaf)" stroke="var(--line-art)" stroke-width="2"/><circle cx="${x - 7}" cy="${407 + i % 2 * 3}" r="2.6" fill="var(--act)"/><circle cx="${x + 6}" cy="${405 + i % 3 * 2}" r="2.6" fill="var(--cloud)"/>`).join('')}</g>
  <path d="M60 440q8-19 60-19h160q52 0 60 19z" fill="var(--pool)" stroke="var(--line-art)" stroke-width="2.5"/><path d="M236 429h62M256 435h50M112 432h44" stroke="var(--sun)" stroke-width="3" stroke-linecap="round"/>
  <g class="near">${palm(-12, 416, .92)}${palm(412, 418, .8, -1)}${palm(526, 420, 1.2, -1)}</g></svg>`;

/* Shared pieces */
const head = (h, p = '', back = '') => `<div class="head"><div>${back ? `<a class="back" href="#${back[0]}">Back to ${back[1]}</a>` : ''}<h1 tabindex="-1">${h}</h1>${p ? `<p>${p}</p>` : ''}</div></div>`;
const points = () => S.user?.returning ? CHALLENGES.reduce((a, c) => a + (c.mine || 0), 0) : 0;
const status = c => c.state === 'later' ? 'later' : c.state === 'open' ? (S.entry ? 'done' : 'open') : !S.user?.returning ? 'closed' : c.mine ? 'done' : 'missed';
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="draw" pathLength="1" d="M5 13l5 5 9-11" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const stop = (c, i) => {
  const s = status(c), tag = { later: 'Not open yet', open: 'Open now', done: c.state === 'open' ? 'Entry sent' : `Done, ${c.mine} points`, closed: 'Closed', missed: 'Missed' }[s];
  return `<li class="${s}">${i < 5 ? `<svg class="path" viewBox="0 0 140 124" preserveAspectRatio="none" aria-hidden="true"><path d="M${i % 2 ? '106 0C106 70 34 54 34' : '34 0C34 70 106 54 106'} 124"/></svg>` : ''}
    <svg class="tree" viewBox="-70 -215 150 220" aria-hidden="true">${palm(0, 0, 1, i % 2 ? 1 : -1)}</svg>
    <a href="#challenge-${c.n}"><span class="stop">${s === 'done' ? TICK : c.n}</span><span><span class="tag">${tag}</span><h3>${esc(c.title)}</h3><span class="soft small">${c.when}${s === 'open' ? `, <b data-left>${left()}</b>` : ''}</span></span></a></li>`;
};
const progress = (hi = '') => {
  if (!S.user) return '';
  const done = CHALLENGES.filter(c => status(c) === 'done');
  return `<p class="prog-t">${hi}${done.length} of 6 done</p><div class="prog" aria-hidden="true">${CHALLENGES.map(c => `<i class="${status(c)}"></i>`).join('')}</div>`;
};
const face = (n, me) => `<span class="face" aria-hidden="true">${me ? 'You' : n.replace(/[^A-Z]/g, '')}</span>`;
const field = (id, label, attrs, hint = '', val = '') => `<div class="f"><label for="${id}">${label}</label>${hint ? `<p class="hint" id="${id}-h">${hint}</p>` : ''}<input id="${id}" name="${id}" ${attrs} value="${esc(val)}" aria-describedby="${hint ? id + '-h ' : ''}${id}-e"><p class="err" id="${id}-e"></p></div>`;
const fail = (id, msg) => {
  $(`#${id}-e`).textContent = msg;
  const e = $('#' + id); msg ? e.setAttribute('aria-invalid', 'true') : e.removeAttribute('aria-invalid');
  return !msg;
};
const needUser = to => { if (S.user) return false; pending = to; location.replace('#join'); return true; };

/* Pages */
const P = {
  home() {
    const u = S.user, hi = CLOCKS[skyNow()].hi;
    const acts = !u ? '<a class="btn" href="#join">Join the challenge</a><a class="btn line" href="#signin">Sign in</a>'
      : S.entry ? '<a class="btn" href="#sent">See my entry</a><a class="btn line" href="#challenges">All six</a>'
      : `<a class="btn" href="#challenge-${today.n}">Continue challenge</a><a class="btn line" href="#submit">Submit</a>`;
    main.innerHTML = `<section class="hero"><div><div class="scene">${building()}<p class="note" role="status"></p></div>
      <div class="now">
      <a class="today" href="#challenge-${today.n}"><span><span class="soft">Today, challenge ${today.n} of 6</span><h1 tabindex="-1">${today.title}</h1></span><span class="cd"><span>Closes in</span><b data-clock>${clock()}</b></span></a>
      ${u ? progress(`${hi}${u.name ? `, ${esc(u.name.split(' ')[0])}` : ''}. `) : ''}<div class="acts">${acts}</div></div></div></section>
      <div class="wrap"><h2>How it works</h2><div class="steps">
      <div><h3>A window opens</h3><p>One challenge at a time, six over the holidays.</p></div>
      <div><h3>You send a link or a file</h3><p>Add a few lines on what you made and why.</p></div>
      <div><h3>You can keep improving it</h3><p>Edit as often as you like until the deadline.</p></div></div>
      <p style="margin-top:28px"><a class="btn line" href="#challenges">See all six challenges</a></p></div>`;
  },
  challenges() {
    main.innerHTML = head('Six stops', S.user ? 'Your way through the holidays.' : 'One challenge at a time, through the holidays.') + `<div class="wrap">${progress()}<ol class="journey">${CHALLENGES.map(stop).join('')}</ol></div>`;
  },
  challenge(n) {
    const c = CHALLENGES[n - 1];
    if (!c) return P.home();
    if (c.state !== 'open') {
      main.innerHTML = head(c.state === 'later' ? `Challenge ${c.n} is still shut` : c.title, c.state === 'later' ? `${c.title}. ${c.when}.` : c.line, ['challenges', 'all challenges']) +
        `<div class="wrap"><p>${c.state === 'later' ? 'The brief appears here when the window opens.' : `${c.when}.${S.user?.returning ? (c.mine ? ` You scored ${c.mine} out of 100.` : ' You did not send an entry.') : ''}`}</p><p style="margin-top:22px"><a class="btn" href="#challenge-${today.n}">Go to today's challenge</a></p></div>`;
      return;
    }
    main.innerHTML = head(c.title, c.line, ['challenges', 'all challenges']) + `<div class="wrap brief">
      <section><h2>What to do</h2><ol class="tick"><li><b>Redesign the home page.</b> It is the first thing everyone sees, with the big CBC and the Join and Sign in buttons.</li><li><b>Go further if you want.</b> Sign in, the challenges list, a challenge page, the rankings or the community page.</li><li><b>Use any style.</b> Keep the spirit, flip it completely, or start from a blank page.</li><li><b>Use Claude however you like.</b> Explore directions, critique drafts, or write the prototype.</li></ol></section>
      <section><h2>What to send</h2><ul class="tick"><li><b>A picture, a link, or both.</b> PNG, JPG, WEBP or PDF up to 10 MB. Put several pages side by side in one image. Links start with https://.</li><li><b>Up to 1000 characters</b> on who you designed for and what you changed, your biggest decision and why, and how you used Claude.</li></ul></section>
      <section><h2>What the executives look for</h2><ul class="tick"><li><b>Fit.</b> It serves its audience and its purpose.</li><li><b>Clarity.</b> Join, today's challenge and the submit button are found instantly.</li><li><b>Craft.</b> Layout, type, colour and the small details.</li><li><b>Reasoning.</b> You can explain your choices.</li></ul></section>
      <section><h2>Questions to keep asking</h2><ul class="tick"><li><b>Who is this for?</b> Students, on phones, between other things.</li><li><b>What must it do?</b> Join, sign in, find today's challenge, submit, check the rankings.</li><li><b>How should it feel</b> at 9am on a holiday morning?</li></ul></section></div>
      <div class="dock"><p><b data-left>${left()}</b>23:59 GMT</p><a class="btn" href="#${S.entry ? 'sent' : 'submit'}">${S.entry ? 'See my entry' : 'Submit my entry'}</a></div>`;
  },
  join() { auth(true); },
  signin() { auth(false); },
  submit() {
    if (needUser('submit')) return;
    const d = { ...(S.entry || {}), ...S.draft };
    P.challenge(today.n);
    const sheet = document.createElement('dialog');
    sheet.id = 'sheet'; sheet.setAttribute('aria-labelledby', 'sheet-t');
    sheet.innerHTML = `<div class="sheet-h"><div><h2 id="sheet-t" tabindex="-1">${S.entry ? 'Edit your entry' : 'Submit your entry'}</h2><p data-left>${left()}</p></div><button type="button" class="text" id="shut">Close</button></div><form id="f-submit" novalidate>
      <div class="f"><label for="file">Picture or document</label><p class="hint">PNG, JPG, WEBP, PDF, DOCX or PPTX, up to 10 MB</p>
      <label class="drop" id="drop"><input class="hid" type="file" id="file" accept=".png,.jpg,.jpeg,.webp,.pdf,.docx,.pptx" aria-describedby="file-e"><span id="fname"></span></label><p class="err" id="file-e"></p></div>
      <p class="or">and / or</p>
      ${field('link', 'Link', 'type="url" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://"', 'Vercel, Netlify, GitHub Pages, Figma or similar', d.link)}
      <div class="f"><label for="about">About your design</label><p class="hint" id="about-h">Who it is for and what you changed. Your biggest decision, and why. How you used Claude.</p><textarea id="about" maxlength="1000" aria-describedby="about-h about-e">${esc(d.about)}</textarea><p class="count"><span id="saved" role="status"></span><span id="n"></span></p><p class="err" id="about-e"></p></div>
      <button class="btn" style="width:100%">${S.entry ? 'Save changes' : 'Submit my entry'}</button><p class="hint" style="margin-top:12px">You can edit this until 23:59 GMT tonight.</p></form>`;
    main.append(sheet); sheet.showModal(); $('#sheet-t').focus();
    const shut = () => { location.hash = `challenge-${today.n}`; };
    $('#shut').onclick = shut;
    sheet.oncancel = e => { if (e.target === sheet) { e.preventDefault(); shut(); } };
    sheet.onclick = e => { if (e.target === sheet) shut(); };
    const show = () => {
      const f = file, name = f?.name || S.entry?.file;
      $('#fname').textContent = name ? `${name}${f ? ` (${(f.size / 1048576).toFixed(1)} MB)` : ''}. Tap to change.` : 'Choose a file';
      $('#drop img')?.remove();
      if (f?.type.startsWith('image/')) { const i = new Image(); i.alt = ''; i.src = URL.createObjectURL(f); $('#drop').prepend(i); }
    };
    const count = () => $('#n').textContent = `${$('#about').value.length} / 1000`;
    show(); count();
    $('#file').onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      if (!/\.(png|jpe?g|webp|pdf|docx|pptx)$/i.test(f.name)) return fail('file', 'That file type is not accepted. Use PNG, JPG, WEBP, PDF, DOCX or PPTX.');
      if (f.size > 10485760) return fail('file', `That file is ${(f.size / 1048576).toFixed(1)} MB and the limit is 10 MB. Exporting as JPG or WEBP usually fixes it.`);
      fail('file', ''); file = f; show();
    };
    $('#f-submit').oninput = e => {
      if (e.target.id === 'file') return;
      S.draft = { link: $('#link').value, about: $('#about').value }; save(); count(); $('#saved').textContent = 'Draft saved on this device';
    };
    $('#f-submit').onsubmit = e => {
      e.preventDefault();
      let link = $('#link').value.trim(); const about = $('#about').value.trim();
      if (link && !/^[a-z]+:/i.test(link)) { link = 'https://' + link; $('#link').value = link; }
      let ok = false; try { const u = new URL(link); ok = u.protocol === 'https:' && u.hostname.includes('.'); } catch {}
      const name = file?.name || S.entry?.file;
      if (!isOpen()) return fail('about', 'This challenge has closed.');
      const a = fail('file', !name && !link ? 'Add a file or a link so there is something to look at.' : '');
      const b = fail('link', link && !ok ? 'Links need to start with https:// and be a full address.' : '');
      const c = fail('about', about ? '' : 'Write a line or two about your design.');
      if (!(a && b && c)) return $(!a ? '#file' : !b ? '#link' : '#about').focus();
      S.entry = { link, about, file: name, at: now() }; S.draft = {}; fresh = true; save(); location.hash = 'sent';
    };
  },
  sent() {
    if (!S.entry) { location.replace('#submit'); return; }
    const e = S.entry, times = ['Under 1 hour', '1–2 hours', '2–4 hours', '4–8 hours', 'Over 8 hours'];
    main.innerHTML = `${fresh ? `<div class="cheer" aria-hidden="true"><svg viewBox="0 0 400 130"><g class="rise"><g transform="translate(200 130)">${spark}<circle r="70" fill="var(--sun)"/></g></g><path d="M-900 130h2200" stroke="var(--ink)" stroke-width="5"/></svg></div>` : ''}` + head("Your entry is in", `Sent at ${hhmm(e.at)} GMT. You have <b data-left>${left()}</b> to change it.`, ['challenges', 'all challenges']) + `<div class="wrap"><div class="receipt"><dl>
      ${e.file ? `<div><dt>File</dt><dd>${esc(e.file)}</dd></div>` : ''}${e.link ? `<div><dt>Link</dt><dd><a href="${esc(e.link)}" target="_blank" rel="noopener">${esc(e.link)}</a></dd></div>` : ''}<div><dt>About your design</dt><dd>${esc(e.about)}</dd></div></dl><a class="btn line" href="#submit">Edit my entry</a></div>
      <form id="f-note"></form></div>`;
    fresh = false;
    const ask = [
      { q: 'So, how hard was that?', hint: '1 is very easy, 5 is very hard', opts: [1, 2, 3, 4, 5] },
      { q: 'And how long did it take you?', opts: times },
      { q: 'What was the hard part?', hint: 'Or anything else you want to tell us' },
    ], f = $('#f-note');
    const step = (i, focus) => {
      const a = ask[i];
      f.innerHTML = S.note || !a ? '<h2 tabindex="-1">Thanks, that helps</h2><p class="soft" style="margin-top:8px">The leads use this to tune the next challenges.</p>'
        : `<p class="soft">Optional. Only leads see this, and it does not affect your score.</p><fieldset><legend><h2 tabindex="-1">${a.q}</h2></legend>${a.hint ? `<p class="hint">${a.hint}</p>` : ''}
          ${a.opts ? `<div class="chips">${a.opts.map(o => `<button type="button" data-a>${o}</button>`).join('')}</div>` : `<textarea id="more" aria-label="${a.q}" style="min-height:100px"></textarea><button class="btn" style="margin-top:14px">Send feedback</button>`}</fieldset>
          ${a.opts ? '<button type="button" class="text" data-a>Skip this one</button>' : ''}`;
      if (focus) $('h2', f).focus();
      f.onclick = ev => { if (ev.target.closest('[data-a]')) step(i + 1, true); };
    };
    step(0);
    f.onsubmit = ev => { ev.preventDefault(); S.note = true; save(); step(3, true); };
  },
  rankings() {
    const me = points(), all = PEOPLE.map(p => ({ who: p[0], pts: p[1] }));
    if (me) all.push({ who: 'You', pts: me, me: true });
    all.sort((a, b) => b.pts - a.pts);
    const i = all.findIndex(p => p.me), up = all[i - 1];
    const line = me ? `You are ${i + 1}th with ${me} points${up ? `, ${up.pts - me} behind ${up.who.replace(" ", "\u00a0")}` : ''}`
      : S.user ? (S.entry ? 'Your entry is in. You join the board once it is scored.' : "Send today's entry to get on the board.") : 'Three challenges scored, three to go.';
    main.innerHTML = head('Rankings', line) + `<div class="wrap cols"><section>
      <ol class="podium">${all.slice(0, 3).map((p, k) => `<li class="p${k + 1}">${face(p.who, p.me)}<b>${p.who}</b><span class="soft">${p.pts}</span><span class="step">${k + 1}</span></li>`).join('')}</ol>
      <ol class="list rank" start="4">${all.slice(3).map((p, k) => `<li class="${p.me ? 'me' : ''}"><span>${k + 4}</span>${face(p.who, p.me)}<b>${p.who}</b><span>${p.pts}</span></li>`).join('')}</ol></section>
      <section><h2>How points work</h2><p style="margin:10px 0 22px">Each challenge is worth up to 100 points. Three have been scored, so 300 is the most anyone can have today.</p>${S.entry ? '' : `<a class="btn" href="#challenge-${today.n}">Go to today's challenge</a>`}</section></div>`;
  },
  community() {
    const posts = [...S.posts, ...POSTS];
    main.innerHTML = head('Community', "Stuck on today's challenge? Ask here.") + `<div class="wrap cols"><section>${S.user ? `<form id="f-post"><label for="post">Your question</label><textarea id="post" maxlength="280" style="min-height:90px"></textarea><p class="err" id="post-e"></p><button class="btn" style="margin-top:12px">Post</button></form>` : `<a class="btn" href="#join" data-then="community">Join to ask a question</a>`}
      <ul class="list" style="margin-top:28px">${posts.map(p => `<li class="post"><h3>${esc(p.who)} <span class="soft small" style="font-weight:400">${esc(p.when)}</span></h3><p>${esc(p.text)}</p>${p.reply ? `<div class="reply"><h3>${p.reply[0]}</h3><p>${p.reply[1]}</p></div>` : ''}</li>`).join('')}</ul></section>
      <section><h2>Keep it helpful</h2><p style="margin-top:10px">Share how you got unstuck, not your whole entry. Everyone is still working until 23:59.</p></section></div>`;
    const f = $('#f-post'); if (f) f.onsubmit = e => {
      e.preventDefault(); const text = $('#post').value.trim();
      if (!fail('post', text ? '' : 'Write your question first.')) return;
      S.posts.unshift({ who: 'You', when: hhmm(now()), text }); save(); route();
    };
  },
  you() {
    if (needUser('you')) return;
    main.innerHTML = head(S.user.name ? `Hello, ${esc(S.user.name)}` : 'Your profile', `${points()} points so far`) + `<div class="wrap"><h2>My progress</h2>${progress()}<p style="margin-top:20px"><a class="btn line" href="#challenges">See all six challenges</a></p><h2 style="margin-top:36px">Profile</h2><p class="soft" style="margin:8px 0;overflow-wrap:anywhere">${esc(S.user.email)}</p><button class="text" id="out">Sign out</button></div>`;
    $('#out').onclick = () => { S.user = null; save(); location.hash = 'home'; };
  },
};

function auth(isNew) {
  if (S.user) { location.replace('#home'); return; }
  main.innerHTML = head(isNew ? 'Join' : 'Sign in', isNew ? 'Just your name and email. There is no password to remember.' : 'We email you a code. There is no password to remember.') + `<div class="wrap"><form id="f-auth" novalidate>
    ${isNew ? field('name', 'Your name', 'type="text" autocomplete="name"', 'As it should appear in the rankings') : ''}${field('email', 'Email', 'type="email" autocomplete="email" inputmode="email" autocapitalize="off"', '')}
    <button class="btn" style="width:100%">Email me a code</button><p style="margin-top:16px">${isNew ? 'Already joined? <a href="#signin">Sign in</a>' : 'New here? <a href="#join">Join</a>'}</p></form></div>`;
  $('#f-auth').onsubmit = e => {
    e.preventDefault();
    const name = isNew ? $('#name').value.trim() : '', email = $('#email').value.trim();
    const a = !isNew || fail('name', name ? '' : 'Enter your name.');
    const b = fail('email', /^\S+@\S+\.\S+$/.test(email) ? '' : 'Enter a full email address, like name@example.com.');
    if (!a || !b) return $(!a ? '#name' : '#email').focus();
    main.innerHTML = head('Enter your code', `For ${esc(email)}`) + `<div class="wrap"><form id="f-code" novalidate>${field('code', 'Six-digit code', 'type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6"', 'Prototype: no email is sent. Type any six digits.')}<button class="btn" style="width:100%">${isNew ? 'Join' : 'Sign in'}</button><p style="margin-top:16px"><button type="button" class="text" id="again">Use a different email</button></p></form></div>`;
    $('#code').focus(); $('#again').onclick = () => auth(isNew);
    const go = () => {
      if (!fail('code', /^\d{6}$/.test($('#code').value) ? '' : 'The code is six digits.')) return;
      S.user = { name, email, returning: !isNew }; save();
      const to = pending || 'home'; pending = null; location.hash = to;
    };
    $('#code').oninput = ev => { if (/^\d{6}$/.test(ev.target.value)) go(); };
    $('#f-code').onsubmit = ev => { ev.preventDefault(); go(); };
  };
}

/* Router and navigation */
const ICON = {
  home: 'M4 11 12 4l8 7v9h-6v-6h-4v6H4z', challenges: 'M6 20a2.5 2.5 0 1 0 0-.1M18 6.500a2.500 2.500 0 1 0 0-.1M8.500 20H15a3.500 3.500 0 0 0 0-7H9a3.500 3.500 0 0 1 0-7h6', rankings: 'M3 21v-8h6v8zM9 21V4h6v17zM15 21V9h6v12z',
  community: 'M3 4h18v12H10l-5 4v-4H3z', you: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 3-7 8-7s8 2 8 7z' };
let first = true, last = '';
function route() {
  const y = scrollY, id = location.hash.slice(1) || 'home', m = id.match(/^challenge-(\d)$/);
  if (id === 'main') { main.focus(); return; }
  const page = m ? 'challenge' : Object.hasOwn(P, id) ? id : 'home';
  const tab = { challenge: 'challenges', submit: 'challenges', sent: 'challenges', join: '', signin: '' }[page] ?? page;
  $('#nav').innerHTML = [['home', 'Home'], ['challenges', 'Challenges'], ['rankings', 'Rankings'], ['community', 'Community'], ['you', 'Profile']]
    .map(([k, t]) => `<a href="#${k}" ${k === tab ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>${t}</a>`).join('');
  $('#account').innerHTML = S.user || page === 'signin' ? '' : '<a href="#signin">Sign in</a>';
  main.classList.remove('in'); void main.offsetWidth; if (!first && page !== 'submit' && last !== 'submit') main.classList.add('in');
  document.body.dataset.page = page;
  P[page](m?.[1]);
  who();
  const h = $('#sheet-t') || $('h1', main), stay = $('#sheet') || (last === 'submit' && page === 'challenge');
  document.title = page === 'home' ? 'CBC Holiday Challenge' : `${h?.textContent || ''} · CBC Holiday Challenge`;
  if (!first) { h?.focus({ preventScroll: true }); scrollTo(0, stay ? y : 0); }
  first = false; last = page;
}
$('#clock').onclick = e => { const k = e.target.dataset.sky; if (k) { setSky(k); if ((location.hash || '#home') === '#home') P.home(); $(`#clock [data-sky=${k}]`).focus(); } };
const who = () => $('#who').innerHTML = [['', 'New visitor'], ['1', 'Signed in']].map(([v, t]) => `<button data-in="${v}" aria-pressed="${!!v === !!S.user}">${t}</button>`).join('');
$('#who').onclick = e => {
  const v = e.target.dataset.in; if (v === undefined) return;
  S.user = v ? { name: '', email: 'student@example.com', returning: true } : null; save();
  location.hash === '#home' ? (route()) : location.hash = 'home';
};
$('#reset').onclick = () => { S = blank(); file = pending = null; setSky('auto'); location.hash === '#home' ? route() : location.hash = 'home'; };
document.addEventListener('click', e => { const t = e.target.closest?.('[data-then]'); if (t) pending = t.dataset.then; });
const calm = matchMedia('(prefers-reduced-motion:reduce)');
/* Tap a window: open ones zoom in, locked ones rattle and say when they open */
let zooming = false;
main.addEventListener('click', e => {
  const w = e.target.closest('.scene a');
  if (!w || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  if (zooming) return;
  const c = CHALLENGES[w.getAttribute('href').slice(-1) - 1], go = () => { location.hash = `challenge-${c.n}`; };
  if (c.state === 'later') {
    $('.note').textContent = c.title;
    if (!calm.matches) w.animate({ transform: ['none', 'translateX(-3px)', 'translateX(3px)', 'translateX(-2px)', 'none'] }, 260);
    return;
  }
  if (calm.matches) return go();
  const svg = $('.scene svg'), b = svg.getBoundingClientRect(), r = $('.frame', w).getBoundingClientRect();
  const x = r.x + r.width / 2 - b.x, y = r.y + r.height / 2 - b.y;
  zooming = true; svg.style.transformOrigin = `${x}px ${y}px`;
  const done = () => { zooming = false; go(); };
  svg.animate({ transform: ['none', `translate(${b.width / 2 - x}px,${b.height / 2 - y}px) scale(4.4)`] }, { duration: 430, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' }).finished.then(done, done);
});
/* Depth: layers follow the pointer a little, on devices with a mouse */
if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
  let frame = 0;
  main.addEventListener('pointermove', e => {
    if (calm.matches || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0; const s = $('.scene svg'); if (!s || zooming) return;
      s.style.setProperty('--px', (e.clientX / innerWidth - .5).toFixed(3)); s.style.setProperty('--py', (e.clientY / innerHeight - .5).toFixed(3));
    });
  });
}
addEventListener('hashchange', route);
setInterval(tick, 1000);
setSky(S.sky); route();
}
