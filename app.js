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
  if (root.dataset.sky !== k) { root.dataset.sky = k; $('meta[name=theme-color]').content = CLOCKS[k].bar; document.querySelectorAll('[data-art]').forEach(e => { e.src = art(e.dataset.art, k); }); }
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
// A picture that fails to load leaves no broken icon behind
addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.style.visibility = 'hidden'; }, true);
addEventListener('load', e => { if (e.target.tagName === 'IMG') e.target.style.visibility = ''; }, true);
let minute = -1;
const tick = () => {
  paintSky();
  const g = $('.hands'), m = Math.floor(now() / 6e4);
  if (g && m !== minute) { minute = m; g.innerHTML = hands(); }
  document.querySelectorAll('[data-clock]').forEach(e => e.textContent = clock());
  document.querySelectorAll('[data-left]').forEach(e => { const l = left(); if (e.textContent !== l) e.textContent = l; });
};
const setSky = k => {
  S.sky = k; t0 = Date.now(); save();
  $('#clock').innerHTML = Object.entries(CLOCKS).map(([id, c]) => `<button data-sky="${id}" aria-pressed="${id === k}">${c.label}</button>`).join('');
  tick();
};

/* The library. The model is a picture rendered from art/render.py, one per time of day.
   WINDOWS holds each window's corners in that picture, so the links below sit exactly on top. */
const MODEL = { x: -52, y: 86, w: 504, h: 396 };
const art = (kind, k = skyNow()) => kind === 'palms' ? `img/palms-${k}.webp` : `img/${k}${innerWidth > 819 ? '-l' : ''}.webp`;
const pane = c => {
  const [tl, tr, , bl] = WINDOWS[c.n].map(([u, v]) => [MODEL.x + u * MODEL.w, MODEL.y + v * MODEL.h]);
  const w = 82, h = 46, m = [(tr[0] - tl[0]) / w, (tr[1] - tl[1]) / w, (bl[0] - tl[0]) / h, (bl[1] - tl[1]) / h, ...tl].map(v => v.toFixed(4));
  const won = c.mine && S.user?.returning, look = c.state === 'closed' && S.user?.returning ? (won ? 'won' : 'missed') : c.state;
  const [label, text] = c.state === 'open' ? [`Today: ${c.title}. ${c.when}`, `<text x="6" y="17" font-size="16.5" class="l">Today</text><text x="5" y="42" font-size="30" class="l">${c.n}</text>`]
    : c.state === 'closed' ? [`Challenge ${c.n}: ${c.title}. ${c.when}`, `<text x="41" y="21.5" font-size="24">${c.n}</text><text x="41" y="40" font-size="20">${S.user?.returning ? (won ? `${c.mine} pts` : 'Missed') : 'Closed'}</text>`]
    : [`Challenge ${c.n}. ${c.title}`, `<rect class="plate" x="6" y="9.5" width="70" height="27" rx="2.5"/><text x="41" y="30" font-size="20.5">${c.day}</text>`];
  return `<a href="#challenge-${c.n}" class="w-${look}" aria-label="${esc(label)}"><g transform="matrix(${m})"><rect x="-19" y="-9.5" width="120" height="66" fill="#0000"/>${c.state === 'closed' ? `<rect class="pane" width="${w}" height="${h}"/><path d="M0 0h${w}v7H6v${h - 7}H0z" fill="url(#recess)"/><path d="M50 0h15L43 ${h}H28zM70 0h5L53 ${h}h-5z" fill="#fff" opacity=".2"/>` : ''}<rect class="frame" width="${w}" height="${h}" rx="2"/>${text}
    ${won ? '<circle cx="80" cy="3" r="10" fill="#fff"/><circle cx="80" cy="3" r="8.5" fill="#f96332"/><path d="M76 3l3 3 5-6" fill="none" stroke="#101b35" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>' : ''}</g></a>`;
};
const spot = k => WINDOWS[k].map(([u, v]) => [MODEL.x + u * MODEL.w, MODEL.y + v * MODEL.h]);
/* The tower clock shows the real time in Ghana */
const hands = () => {
  const p = spot('clock'), t = new Date(now()), m = t.getUTCMinutes(), h = t.getUTCHours() % 12 + m / 60, r = (p[1][0] - p[0][0]) / 2;
  return `<g transform="translate(${p[0][0] + r} ${(p[0][1] + p[2][1]) / 2}) scale(${r})" stroke="#101b35" stroke-linecap="round"><path d="M0 .1V-.5" stroke-width=".17" transform="rotate(${h * 30})"/><path d="M0 .14V-.74" stroke-width=".11" transform="rotate(${m * 6})"/><circle r=".1" fill="#f96332" stroke="none"/></g>`;
};
/* Light moving on the pool */
const pool = () => {
  const p = spot('pool'), x = p[3][0], y = p[0][1], w = p[2][0] - x, h = p[2][1] - y, i = (p[0][0] - x) / w * 100;
  return `<div class="pool" style="left:${x / 4}%;top:${y / 4.62}%;width:${w / 4}%;height:${h / 4.62}%;clip-path:polygon(${i}% 0,${100 - i}% 0,100% 100%,0 100%)"><i></i></div>`;
};
/* Lamplight in today's room */
const room = () => {
  const p = spot(CHALLENGES.find(c => c.state === 'open').n);
  return `<i class="room" style="left:${p[0][0] / 4}%;top:${p[0][1] / 4.62}%;width:${(p[1][0] - p[0][0]) / 4}%;height:${(p[2][1] - p[0][1]) / 4.62}%"></i>`;
};
const cloud = n => `<svg class="cloud c${n}" viewBox="0 0 120 50" aria-hidden="true"><path fill="url(#puff)" d="M14 44c-16 0-16-20-2-21 0-13 17-17 23-8C41-2 68-3 72 14c12-8 26 0 24 11 14-2 18 19 2 19z"/></svg>`;
const building = () => `<div class="stage">
  <i class="rays"></i><i class="sun"></i>
  <svg width="0" height="0" style="position:absolute" aria-hidden="true"><linearGradient id="puff" x2="0" y2="1"><stop stop-color="var(--puff)"/><stop offset="1" stop-color="var(--puff)" stop-opacity=".25"/></linearGradient><radialGradient id="lit" cy=".35" r=".8"><stop stop-color="#ffe2a0"/><stop offset=".55" stop-color="#ffbd57"/><stop offset="1" stop-color="#dd7f26"/></radialGradient><linearGradient id="recess" x2="0" y2="1"><stop stop-color="#101b35" stop-opacity=".42"/><stop offset="1" stop-color="#101b35" stop-opacity=".12"/></linearGradient></svg>
  ${cloud(1)}${cloud(2)}${cloud(3)}
  <svg class="word" viewBox="0 0 400 462" aria-hidden="true"><text x="199" y="97.5" font-size="143" textLength="372" lengthAdjust="spacingAndGlyphs">CBC</text>
    <g class="birds" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linecap="round"><path d="M66 156q5-6 9 0 4-6 9 0"/><path d="M50 168q3-4 6 0 3-4 6 0"/></g></svg>
  <div class="mini"><img class="model" data-art="model" src="${art('model')}" alt="" width="504" height="396" fetchpriority="high">
  <div class="glow"></div>${room()}${pool()}
  <img class="palms" data-art="palms" src="${art('palms')}" alt="" width="504" height="396">
  <svg class="panes" viewBox="0 0 400 462" role="group" aria-label="A model of the Balme Library. Its six windows are the six challenges.">${CHALLENGES.map(pane).join('')}<g class="hands" aria-hidden="true">${hands()}</g></svg></div></div>`;

/* Shared pieces */
const head = (h, p = '', back = '') => `<div class="head"><div>${back ? `<a class="back" href="#${back[0]}">Back to ${back[1]}</a>` : ''}<h1 tabindex="-1">${h}</h1>${p ? `<p>${p}</p>` : ''}</div></div>`;
const points = () => S.user?.returning ? CHALLENGES.reduce((a, c) => a + (c.mine || 0), 0) : 0;
const status = c => c.state === 'later' ? 'later' : c.state === 'open' ? (S.entry ? 'done' : 'open') : !S.user?.returning ? 'closed' : c.mine ? 'done' : 'missed';
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="draw" pathLength="1" d="M5 13l5 5 9-11" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const stop = (c, i) => {
  const s = status(c), tag = { later: 'Not open yet', open: 'Open now', done: c.state === 'open' ? 'Entry sent' : `Done, ${c.mine} points`, closed: 'Closed', missed: 'Missed' }[s];
  return `<li class="${s}">${i < 5 ? `<svg class="path" viewBox="0 0 140 124" preserveAspectRatio="none" aria-hidden="true"><path d="M${i % 2 ? '106 0C106 70 34 54 34' : '34 0C34 70 106 54 106'} 124"/></svg>` : ''}
    <img class="tree" src="img/palm.webp" alt="" width="54" height="86" loading="lazy">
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
    main.innerHTML = `<section class="hero"><div><div class="scene"><i class="stars"></i><i class="stars b"></i>${building()}<p class="note" role="status"></p></div>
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
    main.innerHTML = `${fresh ? `<div class="cheer" aria-hidden="true"><i class="rays"></i><i class="sun"></i></div>` : ''}` + head("Your entry is in", `Sent at ${hhmm(e.at)} GMT. You have <b data-left>${left()}</b> to change it.`, ['challenges', 'all challenges']) + `<div class="wrap"><div class="receipt"><dl>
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
      <div class="pod"><ol class="podium">${all.slice(0, 3).map((p, k) => `<li class="p${k + 1}">${face(p.who, p.me)}<b>${p.who}</b><span class="soft">${p.pts}</span></li>`).join('')}</ol></div>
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
  if (id === 'main' && main.firstChild) { main.focus(); return; }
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
  const w = e.target.closest('.panes a');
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
  const svg = $('.stage'), b = svg.getBoundingClientRect(), r = $('.frame', w).getBoundingClientRect();
  const x = r.x + r.width / 2 - b.x, y = r.y + r.height / 2 - b.y;
  zooming = true; svg.style.transformOrigin = `${x}px ${y}px`;
  const done = () => { zooming = false; go(); };
  svg.animate({ transform: ['none', `translate(${b.width / 2 - x}px,${b.height / 2 - y}px) scale(3.6)`] }, { duration: 430, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' }).finished.then(done, done);
});
/* Depth: layers follow the pointer a little, on devices with a mouse */
if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
  let frame = 0;
  main.addEventListener('pointermove', e => {
    if (calm.matches || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0; const s = $('.stage'); if (!s || zooming) return;
      s.style.setProperty('--px', (e.clientX / innerWidth - .5).toFixed(3)); s.style.setProperty('--py', (e.clientY / innerHeight - .5).toFixed(3));
    });
  });
}
addEventListener('hashchange', route);
setInterval(tick, 1000);
setSky(S.sky); route();
}
