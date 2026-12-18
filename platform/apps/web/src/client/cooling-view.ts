// Пиктограммы Solar (480 Design, CC BY 4.0) из набора сайта.
const icons = {
  expand:
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path stroke-linejoin="round" d="M12 12L17 7M17 10.75V7H13.25"/><path stroke-linejoin="round" d="M12 12L7 17M7 13.25V17H10.75"/><path d="M2 12C2 7.28595 2 4.92893 3.46447 3.46447C4.92893 2 7.28595 2 12 2C16.714 2 19.0711 2 20.5355 3.46447C22 4.92893 22 7.28595 22 12C22 16.714 22 19.0711 20.5355 20.5355C19.0711 22 16.714 22 12 22C7.28595 22 4.92893 22 3.46447 20.5355C2 19.0711 2 16.714 2 12Z"/></g>',
  rotate:
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"><path d="M12 8V12L14.5 14.5"/><path d="M4.33776 6.87052L5.60414 5.60414C9.10115 2.10713 14.7996 2.13576 18.3319 5.6681C21.8642 9.20044 21.8929 14.8988 18.3959 18.3959C14.8988 21.8929 9.20044 21.8642 5.6681 18.3319C3.57589 16.2397 2.71285 13.3876 3.08355 10.6831M4.32497 4.32497L4.33776 6.87052L6.88331 6.88331"/></g>',
  close: '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M19.0068 5L5.00684 19"/><path d="M19 19L5 5"/></g>',
  check:
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><path stroke-linejoin="round" d="M8.5 12.5L10.5 14.5L15.5 9.5"/></g>',
  compare:
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M2 12C2 7.28595 2 4.92893 3.46447 3.46447C4.92893 2 7.28595 2 12 2C16.714 2 19.0711 2 20.5355 3.46447C22 4.92893 22 7.28595 22 12C22 16.714 22 19.0711 20.5355 20.5355C19.0711 22 16.714 22 12 22C7.28595 22 4.92893 22 3.46447 20.5355C2 19.0711 2 16.714 2 12Z"/><path d="M7 18V9"/><path d="M12 18V6"/><path d="M17 18V13"/></g>',
  formula:
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M17 7.82959L18.6965 9.35641C20.239 10.7447 21.0103 11.4389 21.0103 12.3296C21.0103 13.2203 20.239 13.9145 18.6965 15.3028L17 16.8296"/><path d="M13.9868 5L12 12.4149L10.0132 19.8297"/><path d="M7.00005 7.82959L5.30358 9.35641C3.76102 10.7447 2.98975 11.4389 2.98975 12.3296C2.98975 13.2203 3.76102 13.9145 5.30358 15.3028L7.00005 16.8296"/></g>',
  method:
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M3 8C3 5.17157 3 3.75736 3.87868 2.87868C4.75736 2 6.17157 2 9 2H15C17.8284 2 19.2426 2 20.1213 2.87868C21 3.75736 21 5.17157 21 8V16C21 18.8284 21 20.2426 20.1213 21.1213C19.2426 22 17.8284 22 15 22H9C6.17157 22 4.75736 22 3.87868 21.1213C3 20.2426 3 18.8284 3 16V8Z"/><path d="M8 2.5V22"/><path d="M2 12H4"/><path d="M2 16H4"/><path d="M2 8H4"/><path d="M11.5 6.5H16.5"/><path d="M11.5 10H16.5"/></g>',
  help: '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><path d="M10.125 8.875C10.125 7.83947 10.9645 7 12 7C13.0355 7 13.875 7.83947 13.875 8.875C13.875 9.56245 13.505 10.1635 12.9534 10.4899C12.478 10.7711 12 11.1977 12 11.75V13"/><path stroke-linejoin="round" d="M12 16H12.0001"/></g>',
  link: '<path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M6 18L18 6M18 15V6H9"/>',
};

export function coolingIcon(name: keyof typeof icons) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = icons[name];
  return svg;
}

// Декоративные линии потока в фоне фотографии.
function flowLines() {
  const pattern = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  pattern.setAttribute('viewBox', '0 0 760 340');
  pattern.setAttribute('preserveAspectRatio', 'none');
  pattern.setAttribute('aria-hidden', 'true');
  pattern.classList.add('flow-lines');
  for (let n = 0; n < 28; n++) {
    const path = document.createElementNS(pattern.namespaceURI, 'path');
    path.setAttribute('d', `M-12 ${244 + n * 3.8} C210 ${175 + n * 5} 268 ${386 - n * 6} 474 ${230 - n * 2} S653 ${47 + n * 3.5} 785 ${4 + n * 6.5}`);
    pattern.append(path);
  }
  return pattern;
}

/** Сохраняем поля, ссылки и тексты из блока в базе. Переносим узлы один раз, до первого расчёта. */
export function arrangeCooling(host: HTMLElement) {
  const get = (s: string) => host.querySelector<HTMLElement>(s)!;
  const div = (cls: string) => {
    const el = document.createElement('div');
    el.className = cls;
    return el;
  };
  const fold = (cls: string, title: string, ...body: HTMLElement[]) => {
    const details = document.createElement('details');
    details.className = cls;
    const summary = document.createElement('summary');
    summary.textContent = title;
    details.append(summary, ...body);
    return details;
  };

  get('#initial').textContent = 'Параметры охлаждения';
  get('#reset').replaceChildren(get('#reset svg'), 'Сбросить');
  get('.settings>.split').after(get('#equipment'), get('#modes'));
  for (const button of host.querySelectorAll<HTMLElement>('[data-equipment]')) {
    button.querySelector('img')?.remove();
    button.querySelector('small')?.remove();
    button.prepend(coolingIcon('check'));
  }
  get('#equipment').setAttribute('role', 'group');
  get('#equipment').setAttribute('aria-label', 'Оборудование');
  get('#modes').setAttribute('role', 'group');
  get('#modes').setAttribute('aria-label', 'Способ расчёта');

  const help = fold('field-help', 'Как заполнить', get('#lead'), get('#modeHint'), get('#conditionsInfo'), get('#simpleHelp'));
  help.querySelector('summary')!.prepend(coolingIcon('help'));
  const options = div('settings-options');
  options.append(get('#engineering'), help);
  get('#technical').before(options);
  get('.toolbar').remove();

  const product = div('cooling-product');
  get('#result').append(product);
  product.append(flowLines(), get('#picked'), get('#fig'));
  get('#photoCaption').after(get('#thumbs'));
  get('#enlarge').append(document.createElement('span'));
  get('#facts').after(get('#cardPrompt'));
  product.after(get('#facts'));
  const suffix = document.createElement('span');
  suffix.textContent = ' модели';
  const linkLabel = document.createElement('span');
  if (document.documentElement.lang === 'ru') linkLabel.append('Карточка', suffix);
  else linkLabel.textContent = 'Карточка модели';
  get('#cardPrompt').replaceChildren(linkLabel, coolingIcon('link'));
  get('#pickModel').parentElement!.replaceWith(get('#pickModel'));
  const temperatures = div('temperatures');
  temperatures.append(get('#fig .warm'), get('#fig .cool'), div('temperature-drop'));
  get('#fig figcaption').remove();
  get('#primary').setAttribute('aria-live', 'polite');
  const curve = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  curve.setAttribute('viewBox', '0 0 240 36');
  curve.setAttribute('preserveAspectRatio', 'none');
  curve.setAttribute('aria-hidden', 'true');
  curve.innerHTML = `<defs><linearGradient id="cool-drop"><stop stop-color="#ffac69"/>
    <stop offset=".46" stop-color="#fff3cd"/><stop offset="1" stop-color="#55e8ff"/></linearGradient></defs>
    <path d="M5 6H69 C119 6 115 30 166 30H235" stroke="url(#cool-drop)" stroke-width="2.5"/>`;
  temperatures.append(curve);
  get('#primary p').id = 'explanation';
  get('#math').prepend(get('#explanation'));
  const values = div('heat-value');
  values.append(get('#primary h2'), get('#primary strong'), div('load-detail'));
  get('#primary').append(values, temperatures);
  const guidance = fold('guidance', '', get('#pickNote'));
  get('#facts').after(guidance, get('#average'), get('#electric'));
  get('.desk').append(get('#single'));
  get('#single').prepend(get('#add'), get('#cancel'));
  for (const action of get('#single').querySelectorAll('button:not(#add):not(#cancel)')) {
    const title = action.textContent!.trim();
    action.setAttribute('aria-label', title);
    action.setAttribute('title', title);
    const caption = document.createElement('span');
    caption.textContent = title;
    action.replaceChildren(action.querySelector('svg')!, caption);
  }

  const tools = get('#modelTools');
  const method = fold('method-guide', 'Методика и примеры', get('#method'));
  tools.append(get('#breakdown'), method, get('#loadProject'));
  get('#loadProject').replaceChildren(get('#loadProject svg'), 'Загрузить проект');
  get('#workbench').append(tools);
  get('.strip').remove();
  get('#comparison>summary').replaceChildren(coolingIcon('compare'), document.createElement('span'));
  get('#breakdown>summary').replaceChildren(coolingIcon('formula'), 'Как рассчитано');
  method.querySelector('summary')!.prepend(coolingIcon('method'));
  for (const item of tools.querySelectorAll(':scope > details')) item.setAttribute('name', 'cooling-tools');
}
