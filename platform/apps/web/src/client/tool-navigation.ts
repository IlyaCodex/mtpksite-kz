/** В разделе внешний фрагмент выбирает вкладку, внутренний — режим или сохранённый расчёт. */
export function toolNavigation(host: HTMLElement) {
  const tab = host.closest<HTMLElement>('[data-tool-panel]')?.dataset.toolPanel;
  const prefix = tab ? '#' + tab : '';
  const path = location.href.split('#')[0];
  const fragment = (hash: string) => {
    if (!prefix) return hash;
    if (!hash || hash === '#home') return prefix;
    return prefix + ':' + hash.slice(1);
  };
  if (prefix) {
    for (const link of host.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) link.hash = fragment(link.hash);
  }
  return {
    get hash() {
      if (!prefix) return location.hash;
      return location.hash.startsWith(prefix + ':') ? '#' + location.hash.slice(prefix.length + 1) : '';
    },
    href: (hash: string) => path + fragment(hash),
    replace(hash: string) {
      if (host.isConnected && location.hash !== fragment(hash)) history.replaceState(history.state, '', path + fragment(hash));
    },
    listen(load: () => void) {
      window.addEventListener('hashchange', () => {
        if (host.isConnected && (!prefix || location.hash === prefix || location.hash.startsWith(prefix + ':'))) load();
      });
    },
  };
}
