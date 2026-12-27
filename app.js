{
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const main = $('#main');
const today = CHALLENGES.find(c => c.state === 'open');

/* What this device remembers */
const KEY = 'cbc-redesign-1';
const blank = () => ({ user: null, draft: {}, entry: null, note: null, posts: [], sky: 'morning' });
let S = blank();
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
if (!CLOCKS[S.sky]) S.sky = 'morning';
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
let file = null, pending = null;

/* Prototype clock */
let t0 = Date.now();
const now = () => CLOCKS[S.sky].at + (Date.now() - t0);
const left = () => {
  const m = Math.max(0, Math.ceil((DEADLINE - now()) / 6e4)), h = Math.floor(m / 60);
  return !m ? 'Closed' : h ? `${h}h ${m % 60}m left` : `${m} min left`;
};
const isOpen = () => now() < DEADLINE;
const hhmm = t => new Date(t).toISOString().slice(11, 16);
const tick = () => document.querySelectorAll('[data-left]').forEach(e => { const l = left(); if (e.textContent !== l) e.textContent = l; });
const setSky = k => {
  S.sky = k; t0 = Date.now(); save();
  document.documentElement.dataset.sky = k;
  $('meta[name=theme-color]').content = CLOCKS[k].bar;
  $('#clock').innerHTML = Object.entries(CLOCKS).map(([id, c]) => `<button data-sky="${id}" aria-pressed="${id === k}">${c.label}</button>`).join('');
  tick();
};

/* The building: one window per challenge */
const slats = (x, y, w, h) => Array.from({ length: Math.floor(h / 8) }, (_, i) =>
  `<path d="M${x + 4} ${y + 7 + i * 8}h${w - 8}" stroke="var(--shut2)" stroke-width="2.5"/>`).join('');
const pane = c => {
  const i = c.n - 1, w = 82, h = 68, x = 45 + (i % 3) * 114, y = 192 + Math.floor(i / 3) * 82, m = x + w / 2;
  let inside, label;
  if (c.state === 'open') {
    label = `Today: ${c.title}. ${c.when}`;
    inside = `<path class="leafL" d="M${x} ${y}l-14 -5v${h + 10}l14 -5z" fill="var(--shut)"/><path class="leafR" d="M${x + w} ${y}l14 -5v${h + 10}l-14 -5z" fill="var(--shut2)"/>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--room)"/>
      <path d="M${m + 5} ${y + h}c0-19 6-25 17-25s17 6 17 25z" fill="var(--roof)"/><circle cx="${m + 22}" cy="${y + 32}" r="10.5" fill="#4a2a1d"/><path d="M${m + 11} ${y + 30}a11 11 0 0 1 22 0q-11-6-22 0z" fill="#17101a"/>
      <path d="M${m - 9} ${y + h - 3}l-6-20h24l6 20z" fill="#17204d"/><path d="M${x} ${y + h - 3}h${w}v3h-${w}z" fill="#8a4b20"/>
      <text x="${x + 6}" y="${y + 20}" style="text-anchor:start;font-weight:800" font-size="17" fill="#17204d">Today</text>`;
  } else if (c.state === 'closed') {
    const mine = S.user?.returning ? (c.mine ?? 'Missed') : 'Closed';
    label = `Challenge ${c.n}: ${c.title}. ${c.when}`;
    inside = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--glass)"/><path d="M${x} ${y + h}l34-${h}h20l-34 ${h}z" fill="#fff" opacity=".28"/>
      <text x="${m}" y="${y + 35}" font-size="27" fill="var(--ink)">${c.n}</text><text x="${m}" y="${y + 55}" font-size="14" fill="var(--ink)">${mine}${c.mine && S.user?.returning ? ' pts' : ''}</text>`;
  } else {
    label = `Challenge ${c.n}. ${c.title}`;
    inside = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--shut)"/>${slats(x, y, w, h)}<path d="M${m} ${y}v${h}" stroke="var(--shut2)" stroke-width="3"/>
      <rect x="${m - 29}" y="${y + 22}" width="58" height="24" rx="3" fill="#fff"/><text x="${m}" y="${y + 39.5}" font-size="15" fill="#17204d">${c.day}</text>`;
  }
  return `<a href="#challenge-${c.n}" aria-label="${esc(label)}">${inside}<rect class="frame" x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="var(--wall2)" stroke-width="3"/><path d="M${x - 5} ${y + h + 3}h${w + 10}" stroke="var(--wall2)" stroke-width="5"/></a>`;
};
const building = () => {
  let tiles = '';
  for (let r = 0; r < 4; r++) {
    const y = 128 + r * 13, inset = 46 - r * 12;
    for (let x = 14 + inset; x < 382 - inset; x += 13) tiles += `M${x} ${y}q6.5 10 13 0`;
  }
  return `<svg viewBox="0 0 400 370" role="group" aria-label="The six challenges, one window each">
  <circle cx="356" cy="52" r="46" fill="var(--sky2)"/><circle cx="356" cy="52" r="28" fill="var(--sun)"/>
  <path d="M-1600 370V316q300-34 620-10t560-22q170-34 330-22t240 4 330-14 420 30 700 6v82z" fill="var(--far)"/>
  <path d="M112 126V104M150 126V104M186 126V104M218 126V104M254 126V104M288 126V104" stroke="var(--roof2)" stroke-width="5"/>
  <text x="203" y="113" font-size="126" style="font-weight:900" fill="var(--roof2)" textLength="232">CBC</text>
  <text x="199" y="110" font-size="126" style="font-weight:900" fill="var(--sign)" textLength="232">CBC</text>
  <path d="M28 176h344v170H28z" fill="var(--wall)"/><path d="M350 176h22v170h-22zM28 176h344v9H28z" fill="var(--wall2)"/>
  <path d="M10 178 58 122h284l48 56z" fill="var(--roof)"/><path d="M342 122l48 56h-26l-40-56z" fill="var(--roof2)"/>
  <path d="${tiles}" fill="none" stroke="var(--roof2)" stroke-width="2"/><path d="M55 122h290" stroke="var(--roof2)" stroke-width="6" stroke-linecap="round"/>
  ${CHALLENGES.map(pane).join('')}
  <path d="M16 344h368v8H16z" fill="var(--wall2)"/>
  <path d="M-12 352q2-34 22-32 8-18 24-6 16 6 10 38zM366 352q-4-26 14-28 14-16 26 2 16 6 12 26z" fill="var(--lawn2)"/>
  <path d="M-1600 350h3600v20H-1600z" fill="var(--lawn)"/></svg>`;
};

/* Shared pieces */
const head = (h, p = '', back = '') => `<div class="head"><div>${back ? `<a class="back" href="#${back[0]}">Back to ${back[1]}</a>` : ''}<h1 tabindex="-1">${h}</h1>${p ? `<p>${p}</p>` : ''}</div></div>`;
const points = () => S.user?.returning ? CHALLENGES.reduce((a, c) => a + (c.mine || 0), 0) : 0;
const row = c => {
  const end = c.state === 'open' ? (S.entry ? 'Sent' : `<span data-left>${left()}</span>`)
    : c.state === 'later' ? '' : S.user?.returning ? (c.mine ? `${c.mine} pts` : 'Missed') : '';
  return `<li class="${c.state}"><a class="row" href="#challenge-${c.n}"><span class="num">${c.n}</span><span><h3>${esc(c.title)}</h3><span class="soft small">${c.when}</span></span><span class="end">${end}</span></a></li>`;
};
const progress = () => {
  if (!S.user) return '';
  const done = CHALLENGES.filter(c => c.state === 'open' ? S.entry : S.user.returning && c.mine);
  return `<p class="prog-t">${done.length} of 6 done</p><div class="prog" aria-hidden="true">${CHALLENGES.map(c => `<i class="${done.includes(c) ? 'done' : c.state}"></i>`).join('')}</div>`;
};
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
    const u = S.user, open = isOpen();
    const acts = !u ? `<a class="btn" href="#join">Join</a><a class="btn line" href="#signin">Sign in</a><a class="text wide" style="display:flex;align-items:center" href="#challenge-${today.n}">Read today's challenge first</a>`
      : S.entry ? `<a class="btn wide" href="#sent">See my entry</a>`
      : `<a class="btn" href="#submit">Submit entry</a><a class="btn line" href="#challenge-${today.n}">See brief</a>`;
    main.innerHTML = `<section class="hero"><div><div class="scene">${building()}</div>
      <div class="now"><p class="when">${S.entry ? `Your entry is in. <b data-left>${left()}</b> to edit it.` : `Today's challenge: <b data-left>${left()}</b>`}</p>
      <h1 tabindex="-1">${today.title}</h1><p class="line1">${u ? today.line : `Six holiday challenges for University of Ghana students. This is number ${today.n}.`}</p><div class="acts">${acts}</div></div></div></section>
      <div class="wrap cols"><section><h2>All six challenges</h2>${progress()}<ul class="list">${CHALLENGES.map(row).join('')}</ul></section>
      <section><h2>How it works</h2><div class="steps">
      <div><h3>A window opens</h3><p>One challenge at a time, six over the holidays.</p></div>
      <div><h3>You send a link or a file</h3><p>Add a few lines on what you made and why.</p></div>
      <div><h3>You can keep improving it</h3><p>Edit as often as you like until the deadline.</p></div></div></section></div>`;
    if (!open) tick();
  },
  challenge(n) {
    const c = CHALLENGES[n - 1];
    if (!c) return P.home();
    if (c.state !== 'open') {
      main.innerHTML = head(c.state === 'later' ? `Challenge ${c.n} is still shut` : c.title, c.state === 'later' ? `${c.title}. ${c.when}.` : c.line, ['home', 'all challenges']) +
        `<div class="wrap"><p>${c.state === 'later' ? 'The brief appears here when the window opens.' : `${c.when}.${S.user?.returning ? (c.mine ? ` You scored ${c.mine} out of 100.` : ' You did not send an entry.') : ''}`}</p><p style="margin-top:22px"><a class="btn" href="#challenge-${today.n}">Go to today's challenge</a></p></div>`;
      return;
    }
    main.innerHTML = head(c.title, c.line, ['home', 'all challenges']) + `<div class="wrap brief">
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
      S.entry = { link, about, file: name, at: now() }; S.draft = {}; save(); location.hash = 'sent';
    };
  },
  sent() {
    if (!S.entry) { location.replace('#submit'); return; }
    const e = S.entry, times = ['Under 1 hour', '1–2 hours', '2–4 hours', '4–8 hours', 'Over 8 hours'];
    main.innerHTML = head("Your entry is in", `Sent at ${hhmm(e.at)} GMT. You have <b data-left>${left()}</b> to change it.`, ['home', 'all challenges']) + `<div class="wrap"><div class="receipt"><dl>
      ${e.file ? `<div><dt>File</dt><dd>${esc(e.file)}</dd></div>` : ''}${e.link ? `<div><dt>Link</dt><dd><a href="${esc(e.link)}" target="_blank" rel="noopener">${esc(e.link)}</a></dd></div>` : ''}<div><dt>About your design</dt><dd>${esc(e.about)}</dd></div></dl><a class="btn line" href="#submit">Edit my entry</a></div>
      ${S.note ? '<h2>Thanks for the feedback</h2><p>It helps the leads tune the next challenges.</p>' : `<form id="f-note"><h2>How was it?</h2><p class="soft" style="margin:6px 0 22px">Optional. Only leads see this, and it does not affect your score.</p>
      <fieldset class="f"><legend>How difficult was it?</legend><div class="chips">${[1, 2, 3, 4, 5].map(i => `<label><input class="hid" type="radio" name="hard" value="${i}">${i}</label>`).join('')}</div><p class="hint">1 is very easy, 5 is very hard</p></fieldset>
      <fieldset class="f"><legend>How long did it take?</legend><div class="chips">${times.map(t => `<label><input class="hid" type="radio" name="long" value="${t}">${t}</label>`).join('')}</div></fieldset>
      <div class="f"><label for="more">What was hard, or anything else?</label><textarea id="more" style="min-height:100px"></textarea></div><button class="btn">Send feedback</button></form>`}</div>`;
    const f = $('#f-note'); if (f) f.onsubmit = ev => { ev.preventDefault(); S.note = true; save(); route(); };
  },
  rankings() {
    const me = points(), all = PEOPLE.map(p => ({ who: p[0], pts: p[1] }));
    if (me) all.push({ who: 'You', pts: me, me: true });
    all.sort((a, b) => b.pts - a.pts);
    const i = all.findIndex(p => p.me), up = all[i - 1];
    const line = me ? `You are ${i + 1}th with ${me} points${up ? `, ${up.pts - me} behind ${up.who.replace(" ", "\u00a0")}` : ''}`
      : S.user ? (S.entry ? 'Your entry is in. You join the board once it is scored.' : "Send today's entry to get on the board.") : 'Three challenges scored, three to go.';
    main.innerHTML = head('Rankings', line) + `<div class="wrap cols"><section><ol class="list rank">${all.map((p, k) => `<li class="${p.me ? 'me' : ''}"><span>${k + 1}</span><b>${p.who}</b><span>${p.pts}</span><i style="width:${p.pts / 3}%"></i></li>`).join('')}</ol></section>
      <section><h2>How points work</h2><p style="margin:10px 0 22px">Each challenge is worth up to 100 points. Bars show points out of the 300 available so far.</p>${S.entry ? '' : `<a class="btn" href="#challenge-${today.n}">Go to today's challenge</a>`}</section></div>`;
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
    main.innerHTML = head(S.user.name ? `Hello, ${esc(S.user.name)}` : 'Your entries', `${points()} points so far`) + `<div class="wrap"><h2>My entries</h2><ul class="list">${CHALLENGES.filter(c => c.state === 'open' || (c.state === 'closed' && S.user.returning)).map(row).join('')}</ul><h2 style="margin-top:36px">Profile</h2><p class="soft" style="margin:8px 0;overflow-wrap:anywhere">${esc(S.user.email)}</p><button class="text" id="out">Sign out</button></div>`;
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
  home: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', rankings: 'M3 21v-8h6v8zM9 21V4h6v17zM15 21V9h6v12z',
  community: 'M3 4h18v12H10l-5 4v-4H3z', you: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 3-7 8-7s8 2 8 7z' };
let first = true, last = '';
function route() {
  const id = location.hash.slice(1) || 'home', m = id.match(/^challenge-(\d)$/);
  if (id === 'main') { main.focus(); return; }
  const page = m ? 'challenge' : Object.hasOwn(P, id) ? id : 'home';
  const tab = { challenge: 'home', submit: 'home', sent: 'home', join: '', signin: '' }[page] ?? page;
  $('#nav').innerHTML = [['home', 'Challenges'], ['rankings', 'Rankings'], ['community', 'Community'], ['you', 'You']]
    .map(([k, t]) => `<a href="#${k}" ${k === tab ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>${t}</a>`).join('');
  $('#account').innerHTML = S.user || page === 'signin' ? '' : '<a href="#signin">Sign in</a>';
  P[page](m?.[1]);
  who();
  const h = $('#sheet-t') || $('h1', main), stay = $('#sheet') || (last === 'submit' && page === 'challenge');
  document.title = page === 'home' ? 'CBC Holiday Challenge' : `${h?.textContent || ''} · CBC Holiday Challenge`;
  if (!first) { if (!stay) scrollTo(0, 0); h?.focus({ preventScroll: true }); }
  first = false; last = page;
}
$('#clock').onclick = e => { const k = e.target.dataset.sky; if (k) { setSky(k); $(`#clock [data-sky=${k}]`).focus(); } };
const who = () => $('#who').innerHTML = [['', 'New visitor'], ['1', 'Signed in']].map(([v, t]) => `<button data-in="${v}" aria-pressed="${!!v === !!S.user}">${t}</button>`).join('');
$('#who').onclick = e => {
  const v = e.target.dataset.in; if (v === undefined) return;
  S.user = v ? { name: '', email: 'student@example.com', returning: true } : null; save();
  location.hash === '#home' ? (route()) : location.hash = 'home';
};
$('#reset').onclick = () => { S = blank(); file = pending = null; setSky('morning'); location.hash === '#home' ? route() : location.hash = 'home'; };
document.addEventListener('click', e => { const t = e.target.closest?.('[data-then]'); if (t) pending = t.dataset.then; });
addEventListener('hashchange', route);
setInterval(tick, 5000);
setSky(S.sky); route();
}
