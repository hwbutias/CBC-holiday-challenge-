// Everything written on the site lives here. Only challenge 4 is real; the rest is sample content.
const DEADLINE = Date.UTC(2026, 11, 27, 23, 59);

// "auto" follows the real time in Ghana (GMT). The rest are for previewing.
const CLOCKS = {
  auto:      { label: 'Ghana time now' },
  morning:   { label: '9 am',  at: Date.UTC(2026, 11, 27, 9, 0),   bar: '#ffe4d6', hi: 'Good morning' },
  afternoon: { label: '2 pm',  at: Date.UTC(2026, 11, 27, 14, 0),  bar: '#dcebf3', hi: 'Good afternoon' },
  sunset:    { label: '5 pm',  at: Date.UTC(2026, 11, 27, 17, 0),  bar: '#fbb892', hi: 'Good evening' },
  night:     { label: '11 pm', at: Date.UTC(2026, 11, 27, 23, 0),  bar: '#101b35', hi: 'Good evening' },
};

const CHALLENGES = [
  { n: 1, state: 'closed', title: 'Fix one small thing', when: 'Closed 19 December', mine: 82,
    line: 'Find a small daily annoyance and build the smallest thing that removes it.' },
  { n: 2, state: 'closed', title: 'Teach it back', when: 'Closed 22 December', mine: 74,
    line: 'Take the hardest idea from your semester and explain it to a first-year.' },
  { n: 3, state: 'closed', title: 'Ask a better question', when: 'Closed 24 December', mine: null,
    line: 'Improve one prompt five times, and show what changed each time.' },
  { n: 4, state: 'open', title: 'Redesign this site', when: 'Closes tonight, 23:59 GMT',
    line: 'Make the Holiday Challenge site fit the students who use it. Start with the home page.' },
  { n: 5, state: 'later', title: 'Opens 28 December', day: '28 Dec', when: 'Closes 30 December' },
  { n: 6, state: 'later', title: 'Opens 31 December', day: '31 Dec', when: 'Closes 2 January' },
];

const PEOPLE = [
  ['Akosua M.', 268], ['Kwame A.', 259], ['Naa D.', 251], ['Yaw B.', 240], ['Selorm K.', 214],
  ['Fati I.', 171], ['Kojo E.', 149], ['Esi T.', 133], ['Abena O.', 118],
];

const POSTS = [
  { who: 'Naa D.', when: '8:41', text: 'Can I send a Figma link and a screenshot, or just one of them?',
    reply: ['Selorm K.', 'Both is fine. One of the two is enough.'] },
  { who: 'Kojo E.', when: '8:20', text: 'Does it have to be the home page?',
    reply: ['Akosua M.', 'Start with home. The other pages are optional.'] },
  { who: 'Fati I.', when: '7:55', text: 'My PNG is 14 MB. What are you all using to shrink yours?',
    reply: ['Yaw B.', 'Export as WEBP or JPG. Mine went from 12 MB to under 1.'] },
];
