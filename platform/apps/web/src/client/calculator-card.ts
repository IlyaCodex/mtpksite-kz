import { localized } from './i18n';
import { $, reducedMotion } from './dom';

interface ModelCard {
  name: string;
  url: string;
  image?: string;
  group: string;
  specs: string;
}

/** Одна карточка на вкладку. При вводе чисел не загружаем заново то же фото. */
export function showCard(panel: HTMLElement, model?: ModelCard) {
  const card = $('[data-calc-card]', panel)!;
  card.hidden = !model;
  if (!model) return;
  const photo = $<HTMLImageElement>('[data-card-image]', card)!;
  photo.hidden = !model.image;
  if (model.image && photo.getAttribute('src') !== model.image) photo.src = model.image;
  $<HTMLAnchorElement>('[data-card-link]', card)!.href = localized(model.url);
  $('[data-card-name]', card)!.textContent = model.name;
  $('[data-card-group]', card)!.textContent = model.group;
  $('[data-card-specs]', card)!.textContent = model.specs;
}

export function saveCalculation(name: string, summary: string) {
  const blob = new Blob(['\uFEFF' + summary + '\n'], { type: 'text/plain;charset=utf-8' });
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(blob),
    download: `raschet-${name}-${new Date().toISOString().slice(0, 10)}.txt`,
  });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Передача в общую форму без отправки и без потери текста, введённого посетителем. */
let lastRequest = '';
export function transferCalculation(text: string, induction = false) {
  const task = $<HTMLTextAreaElement>('#leadgen textarea[name="task"]');
  if (!task || !text.trim()) return false;
  if (task.value && task.value !== lastRequest && task.value !== text && !window.confirm('В описании уже есть текст. Заменить его новым расчётом?'))
    return false;
  if (task.maxLength > 0 && text.length > task.maxLength) {
    window.alert('Сократите запрос до ' + task.maxLength + ' символов.');
    return false;
  }
  task.classList.add('ym-disable-keys');
  if (induction) task.dataset.induction = '1';
  else delete task.dataset.induction;
  task.value = text;
  lastRequest = text;
  task.dispatchEvent(new Event('input', { bubbles: true }));
  task.closest('section')?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  task.focus({ preventScroll: true });
  return true;
}
