/** The behaviour of every page. Each part finds its own markup by data attribute. */

const all = <T extends Element>(selector: string, root: ParentNode = document) => [...root.querySelectorAll<T>(selector)];

function press(buttons: HTMLButtonElement[], chosen: number) {
  buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === chosen)));
}

function showImage(images: HTMLImageElement[], chosen: number) {
  images.forEach((image, i) => {
    image.toggleAttribute('data-on', i === chosen);
    if (i === chosen) image.removeAttribute('aria-hidden');
    else image.setAttribute('aria-hidden', 'true');
  });
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

for (const box of all<HTMLElement>('[data-files]')) {
  const files = all<HTMLElement>('[data-file]', box);
  const tabs = all<HTMLButtonElement>('.files-tabs button', box);
  const copyButton = box.querySelector<HTMLButtonElement>('[data-copy]')!;
  const shown = () => files.find((file) => !file.hidden)!;
  const source = () => shown().dataset.copyText ?? shown().querySelector('pre')?.textContent;
  let reset = 0;

  const refresh = () => {
    clearTimeout(reset);
    copyButton.textContent = 'Copy';
    copyButton.hidden = !source();
  };

  tabs.forEach((tab, chosen) =>
    tab.addEventListener('click', () => {
      press(tabs, chosen);
      // Only the row of tabs moves. scrollIntoView could move the page as well.
      const row = tab.parentElement!;
      const [from, to] = [tab.offsetLeft - row.offsetLeft, tab.offsetLeft - row.offsetLeft + tab.offsetWidth];
      if (from < row.scrollLeft) row.scrollLeft = from;
      else if (to > row.scrollLeft + row.clientWidth) row.scrollLeft = to - row.clientWidth;
      files.forEach((file, i) => (file.hidden = i !== chosen));
      refresh();
    }),
  );
  copyButton.addEventListener('click', async () => {
    copyButton.textContent = (await copy(source() ?? '')) ? 'Copied' : 'Copy blocked';
    clearTimeout(reset);
    reset = window.setTimeout(refresh, 1600);
  });
  refresh();
}

for (const root of all<HTMLElement>('[data-stages]')) {
  const buttons = all<HTMLButtonElement>('[data-caption]', root);
  const images = all<HTMLImageElement>('[data-stage-images] img', root);
  const caption = root.querySelector('[data-stage-caption]')!;
  buttons.forEach((button, chosen) =>
    button.addEventListener('click', () => {
      press(buttons, chosen);
      showImage(images, chosen);
      caption.textContent = button.dataset.caption!;
    }),
  );
}

/** Opening a <details data-shows="n"> shows the nth picture beside it. */
for (const root of all<HTMLElement>('[data-pictured]')) {
  const images = all<HTMLImageElement>('.stack img', root);
  for (const item of all<HTMLDetailsElement>('details[data-shows]', root)) {
    item.addEventListener('toggle', () => {
      if (item.open) showImage(images, Number(item.dataset.shows));
    });
  }
}

/** Recordings play while they are on screen. One that the reader pauses stays paused. */
const still = matchMedia('(prefers-reduced-motion: reduce)');
const visible = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      const video = target as HTMLVideoElement;
      if (!isIntersecting) {
        video.dataset.leaving = '';
        video.pause();
      } else if (!still.matches && !('held' in video.dataset)) {
        video.play().catch(() => {});
      }
    }
  },
  { threshold: 0.25 },
);
for (const video of all<HTMLVideoElement>('video[data-loop]')) {
  video.addEventListener('pause', () => {
    if ('leaving' in video.dataset) delete video.dataset.leaving;
    else video.dataset.held = '';
  });
  video.addEventListener('play', () => {
    delete video.dataset.held;
    delete video.dataset.leaving;
  });
  visible.observe(video);
}

/* The menu beside a documentation page scrolls on its own, so it starts at the page's own entry. */
const menu = document.querySelector<HTMLElement>('.side > [role=region]');
const entry = menu?.querySelector<HTMLElement>('[aria-current]');
if (menu && entry) {
  const below = entry.getBoundingClientRect().bottom - menu.getBoundingClientRect().bottom;
  if (below > 0) menu.scrollTop += below + menu.clientHeight / 2;
}

/* A dropdown closes on Escape and when someone clicks or moves elsewhere. */
for (const dropdown of all<HTMLDetailsElement>('details[data-dropdown]')) {
  const close = (event: Event) => {
    if (!dropdown.contains(event.target as Node)) dropdown.open = false;
  };
  document.addEventListener('click', close);
  document.addEventListener('focusin', close);
  dropdown.addEventListener('keydown', ({ key }) => {
    if (key !== 'Escape' || !dropdown.open) return;
    dropdown.open = false;
    dropdown.querySelector('summary')!.focus();
  });
}
