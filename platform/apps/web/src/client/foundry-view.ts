/** На старых устройствах без showModal оставляем то же окно, тот же
 * видеопоток и ту же единственную кнопку. Содержимое страницы не копируем. */
export function storyWindow(dialog: HTMLDialogElement, skip: HTMLButtonElement) {
  if (typeof dialog.showModal === 'function') {
    return {
      open: () => dialog.showModal(),
      close: () => dialog.close(),
    };
  }

  const marker = document.createComment('foundry-story');
  let lastFocus: HTMLElement | undefined;
  let inactive: Element[] = [];
  const keepFocus = (e: FocusEvent) => {
    if (e.target instanceof Node && !dialog.contains(e.target)) skip.focus({ preventScroll: true });
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      skip.focus({ preventScroll: true });
    } else if (e.key === 'Escape') {
      e.preventDefault();
      dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    }
  };
  dialog.setAttribute('role', 'dialog');
  return {
    open() {
      lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
      dialog.before(marker);
      document.body.appendChild(dialog);
      inactive = Array.from(document.body.children).filter(
        (el) => el !== dialog && !el.matches('script,style,link,[inert]'),
      );
      for (const el of inactive) el.setAttribute('inert', '');
      dialog.setAttribute('open', '');
      dialog.open = true;
      dialog.setAttribute('aria-modal', 'true');
      document.documentElement.classList.add('story-open');
      document.addEventListener('focusin', keepFocus);
      dialog.addEventListener('keydown', key);
    },
    close() {
      document.removeEventListener('focusin', keepFocus);
      dialog.removeEventListener('keydown', key);
      for (const el of inactive) el.removeAttribute('inert');
      inactive = [];
      dialog.open = false;
      dialog.removeAttribute('open');
      dialog.removeAttribute('aria-modal');
      document.documentElement.classList.remove('story-open');
      marker.replaceWith(dialog);
      lastFocus?.focus({ preventScroll: true });
      lastFocus = undefined;
    },
  };
}
