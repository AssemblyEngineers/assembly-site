/** Opens the definition of a glossary word beside it. */

let shown: HTMLElement | undefined;

function hide() {
  if (shown?.isConnected && shown.matches(':popover-open')) shown.hidePopover();
  delete shown?.dataset.tapped;
  shown = undefined;
}

/** Puts the definition under the word, or over it where there is no room below. */
function place(tip: HTMLElement) {
  // A word can break over two lines. The definition goes with the first part.
  const { left, top, bottom } = tip.previousElementSibling!.getClientRects()[0];
  const { width, height } = tip.getBoundingClientRect();
  const edge = 16;
  const gap = 6;
  const above = bottom + gap + height > innerHeight - edge && top - gap - height > edge;
  tip.style.left = `${Math.max(edge, Math.min(left, document.documentElement.clientWidth - width - edge))}px`;
  tip.style.top = `${above ? top - gap - height : bottom + gap}px`;
}

function show(tip: HTMLElement) {
  if (shown === tip) return;
  hide();
  shown = tip;
  tip.showPopover();
  place(tip);
}

for (const term of document.querySelectorAll<HTMLElement>('[data-term]')) {
  const word = term.querySelector('a')!;
  const tip = term.querySelector<HTMLElement>('[role=tooltip]')!;
  let leaving = 0;
  let touched = false;

  // The pointer may cross the gap to the definition, to select its text.
  term.addEventListener('pointerenter', ({ pointerType }) => {
    clearTimeout(leaving);
    if (pointerType === 'mouse') show(tip);
  });
  term.addEventListener('pointerleave', ({ pointerType }) => {
    if (pointerType === 'mouse') leaving = window.setTimeout(() => shown === tip && document.activeElement !== word && hide(), 160);
  });
  word.addEventListener('pointerdown', ({ pointerType }) => (touched = pointerType !== 'mouse'));
  word.addEventListener('focus', () => !touched && show(tip));
  word.addEventListener('blur', () => shown === tip && hide());
  word.addEventListener('click', (event) => {
    if (!touched || shown === tip) return;
    event.preventDefault();
    tip.dataset.tapped = '';
    show(tip);
  });
}

document.addEventListener('keydown', ({ key }) => key === 'Escape' && hide());
document.addEventListener('pointerdown', ({ target }) => {
  if (shown && !shown.parentElement!.contains(target as Node)) hide();
});
addEventListener('scroll', () => shown && place(shown), { passive: true, capture: true });
