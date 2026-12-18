/** Разметка живёт в одной записи CMS и для отдельного адреса, и для вкладки.
 * На первом открытии берём только саму форму и её стили. Модули страницы,
 * счётчики и формы связи повторно не подключаем. */
const styles = new Map<string, Promise<void>>();

function stylesheet(href: string) {
  let ready = styles.get(href);
  if (!ready) {
    ready = new Promise<void>((resolve, reject) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.onload = () => resolve();
      link.onerror = () => {
        styles.delete(href);
        link.remove();
        reject(new Error('Не загружены стили калькулятора'));
      };
      const common = document.head.querySelector('link[href^="/assets/tpl/engineering-"]');
      const end = document.head.querySelector('link[href^="/assets/core-end-"]');
      document.head.insertBefore(link, href.startsWith('/assets/tpl/') && common ? common : end);
    });
    styles.set(href, ready);
  }
  return ready;
}

const modules = {
  ducts: () => import('./ducts').then((m) => m.initDucts),
  cooling: () => import('./cooling').then((m) => m.initCooling),
};

async function loadPanel(tab: HTMLAnchorElement) {
  const name = tab.dataset.tool as keyof typeof modules;
  const [init, response] = await Promise.all([modules[name](), fetch(tab.href, { mode: 'same-origin', signal: AbortSignal.timeout(20000) })]);
  if (!response.ok) throw new Error('Страница расчёта недоступна');
  // template сохраняет вложенный шаблон быстрого расчёта, но не загружает ресурсы чужой шапки.
  const source = document.createElement('template');
  source.innerHTML = await response.text();
  const element = source.content.querySelector<HTMLElement>('section.eng-tool');
  if (!element) throw new Error('На странице нет формы расчёта');
  const sheets = [...source.content.querySelectorAll('link[rel="stylesheet"]')]
    .map((link) => link.getAttribute('href') ?? '')
    .filter((url) => /^\/(?:assets\/tpl\/(?:ducts|cooling|engineering)-[\w-]+|css\/inline-extracted\/inline-[\w-]+)\.css(?:\?[\w=&.-]+)?$/.test(url));
  if (!sheets.some((url) => url.startsWith('/assets/tpl/' + name + '-'))) throw new Error('Нет стилей инструмента');
  await Promise.all(sheets.map(stylesheet));
  element.querySelectorAll('script, .crumbs').forEach((el) => el.remove());
  const title = element.querySelector('h1');
  if (title) {
    const heading = document.createElement('h2');
    heading.className = 'calc__tool-title';
    heading.textContent = title.textContent;
    title.replaceWith(heading);
  }
  return { host: document.adoptNode(element), init };
}

export function toolPanels(section: HTMLElement) {
  const pending = new Map<HTMLElement, ReturnType<typeof loadPanel>>();
  const mounted = new Map<HTMLElement, HTMLElement>();
  const addresses = new Map<string, string>();
  let active: HTMLElement | null = null;

  function address(tab: HTMLElement) {
    const current = active?.dataset.toolPanel;
    if (current && location.hash.startsWith('#' + current + ':')) addresses.set(current, location.hash);
    else if (current) addresses.delete(current);
    return addresses.get(tab.dataset.tab!) ?? '#' + tab.dataset.tab;
  }

  async function mount(tab: HTMLAnchorElement, panel: HTMLElement) {
    panel.setAttribute('aria-busy', 'true');
    const status = document.createElement('div');
    status.className = 'calc__tool-state';
    status.role = 'status';
    status.textContent = 'Загружаем расчёт…';
    panel.replaceChildren(status);
    let load = pending.get(tab);
    if (!load) {
      load = loadPanel(tab);
      pending.set(tab, load);
    }
    try {
      const { host, init } = await load;
      if (panel !== active || mounted.has(panel)) return;
      panel.replaceChildren(host);
      init(host);
      mounted.set(panel, host);
      pending.delete(tab);
    } catch (error) {
      console.error('Не удалось открыть вкладку', tab.dataset.tool, error instanceof Error ? error.name : 'Error');
      pending.delete(tab);
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = 'Повторить';
      retry.onclick = () => void mount(tab, panel);
      const open = document.createElement('a');
      open.href = tab.href;
      open.textContent = 'Открыть отдельно';
      status.replaceChildren('Не удалось загрузить расчёт.', retry, open);
      panel.replaceChildren(status);
    } finally {
      panel.removeAttribute('aria-busy');
    }
  }

  function show(tab: HTMLElement) {
    const panel = tab.dataset.tool ? section.querySelector<HTMLElement>('#' + tab.getAttribute('aria-controls')) : null;
    if (active === panel) return;
    // В отдельных инструментах есть одноимённые поля, диалоги и печатные формы.
    // Держим в документе только выбранную форму, сохраняя значения и саму 3D-сцену.
    if (active) mounted.get(active)?.remove();
    active = panel;
    if (!panel || !(tab instanceof HTMLAnchorElement)) return;
    const host = mounted.get(panel);
    if (host) panel.replaceChildren(host);
    else void mount(tab, panel);
  }
  return { show, address };
}
