// "How it works": the demo video, plus the few things a new player needs to
// know, for anyone who would rather read than watch.

import { h } from './dom.js';

const POINTS = [
  ['You each see half.', 'Every clue is split across your two phones. Talk it through on FaceTime, and no peeking at each other\'s screen.'],
  ['The halves swap.', 'Each round one of you gives directions and the other follows. The top of your screen says which half you have.'],
  ['Three lives per clue.', 'A wrong answer costs a life on both phones. Run out, and the clue starts over with a new puzzle.'],
  ['Hints are shared.', 'Either of you can tap Hint. It opens on both phones.'],
  ['Surprises.', 'Before an episode, you can each hide a note or a photo for the other. It only appears on the very last screen.'],
  ['Losing signal is fine.', 'If a phone locks or drops out, open the game again and you are right back where you were.'],
];

const PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="M10 7.5v9l7-4.5z"/></svg>';

let isOpen = false;

export function openHowTo() {
  if (isOpen) return;
  isOpen = true;

  const video = h('video', {
    class: 'howto__video',
    src: 'media/how-to-play.mp4',
    poster: 'media/how-to-play.jpg',
    controls: true,
    playsinline: true,
    'webkit-playsinline': true,
    preload: 'none',
    'aria-label': 'A demo of Mark and Joy playing Episode 1 on two phones',
  });

  const close = () => {
    if (!isOpen) return;
    isOpen = false;
    video.pause();
    document.removeEventListener('keydown', onKey);
    overlay.classList.add('is-leaving');
    setTimeout(() => overlay.remove(), 220);
  };
  const onKey = (event) => { if (event.key === 'Escape') close(); };

  // The close button sits at the bottom: FaceTime's video window may cover a top corner.
  const overlay = h('div', { class: 'howto', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'How Split Clues works' },
    h('div', { class: 'howto__inner' },
      h('p', { class: 'tagline' }, 'How it works'),
      h('h2', { class: 'howto__title' }, 'One mystery, two phones'),
      h('div', { class: 'howto__frame' }, video),
      h('p', { class: 'howto__note' }, 'A full run of Episode 1. About 3½ minutes, no sound.'),
      h('h3', { class: 'howto__heading' }, 'What you need to know'),
      h('ul', { class: 'howto__points' }, POINTS.map(([lead, text]) => h('li', null, h('strong', null, lead), ' ', text))),
      h('button', { class: 'btn btn--primary', type: 'button', onclick: close }, 'Got it'),
    ),
  );
  document.addEventListener('keydown', onKey);
  document.body.append(overlay);
}

// The button that opens it. `look` is 'ghost' (a soft outlined button) or 'text' (a link).
export function howToButton(look = 'text') {
  const button = h('button', {
    class: `btn btn--${look} howto-button${look === 'ghost' ? ' btn--small' : ''}`,
    type: 'button',
    onclick: openHowTo,
  });
  button.innerHTML = PLAY_ICON;
  button.append('Watch how it works', h('span', { class: 'howto-button__time' }, '3 min'));
  return button;
}
