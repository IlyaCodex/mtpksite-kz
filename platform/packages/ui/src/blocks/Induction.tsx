import type { ReactNode } from 'react';
import { CalculatorBoard, CalculatorCard, CalculatorActions } from './CalculatorResult.tsx';

// Solar Linear, 480 Design (CC BY 4.0). Те же пиктограммы, что в библиотеке админки.
const icons = {
  extra:
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M9.5 14C11.16 14 12.5 15.34 12.5 17C12.5 18.66 11.16 20 9.5 20C7.84 20 6.5 18.66 6.5 17C6.5 15.34 7.84 14 9.5 14Z"/><path d="M14.5 4C12.84 4 11.5 5.34 11.5 7C11.5 8.66 12.84 10 14.5 10C16.16 10 17.5 8.66 17.5 7C17.5 5.34 16.16 4 14.5 4Z"/><path d="M15 16.96L22 16.96"/><path d="M9 6.96L2 6.96"/><path d="M2 16.96L4 16.96"/><path d="M22 6.96L20 6.96"/></g>',
  economy:
    '<path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5" d="M5.67 9.91L8.73 5.77C10.71 3.09 11.7 1.75 12.62 2.04C13.55 2.32 13.55 3.96 13.55 7.25V7.56C13.55 8.74 13.55 9.33 13.93 9.71L13.95 9.72C14.33 10.09 14.95 10.09 16.18 10.09C18.4 10.09 19.51 10.09 19.89 10.76C19.89 10.77 19.9 10.78 19.9 10.8C20.26 11.48 19.62 12.35 18.33 14.09L15.27 18.23C13.29 20.91 12.3 22.25 11.38 21.96C10.45 21.68 10.45 20.04 10.45 16.75L10.45 16.44C10.45 15.26 10.45 14.67 10.07 14.29L10.05 14.28C9.67 13.91 9.05 13.91 7.82 13.91C5.6 13.91 4.49 13.91 4.11 13.24C4.11 13.23 4.1 13.22 4.1 13.21C3.74 12.52 4.38 11.65 5.67 9.91Z"/>',
  test: '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M20 13.11C20 20.22 13.96 22 10.93 22C8.29 22 3 20.22 3 13.11C3 10.33 4.46 8.46 5.86 7.39C6.64 6.8 7.63 7.39 7.73 8.37L7.82 9.2C7.92 10.22 8.85 11.06 9.71 10.5C11.39 9.41 12 6.78 12 5.33V5.01C12 3.58 13.44 2.66 14.6 3.5C17.17 5.35 20 8.58 20 13.11Z"/><path d="M8 18.44C8 21.29 10.49 22 11.73 22C12.82 22 15 21.29 15 18.44C15 17.34 14.41 16.6 13.84 16.17C13.44 15.87 12.88 16.14 12.75 16.62C12.57 17.24 11.92 17.64 11.59 17.08C11.29 16.56 11.29 15.8 11.29 15.33C11.29 14.7 10.65 14.28 10.14 14.66C9.11 15.41 8 16.68 8 18.44Z"/></g>',
  frequency:
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M2 15H5C5.63 15 5.95 15 6.23 15.12C6.52 15.24 6.74 15.47 7.17 15.93L8.31 17.13C8.7 17.53 8.89 17.73 9.12 17.72C9.36 17.7 9.52 17.48 9.85 17.03L13.48 12.02C13.82 11.55 13.99 11.31 14.23 11.3C14.47 11.29 14.66 11.51 15.04 11.94L16.82 13.98C17.26 14.48 17.48 14.73 17.78 14.87C18.07 15 18.41 15 19.08 15H22"/><path d="M2 12C2 7.29 2 4.93 3.46 3.46C4.93 2 7.29 2 12 2C16.71 2 19.07 2 20.54 3.46C22 4.93 22 7.29 22 12C22 16.71 22 19.07 20.54 20.54C19.07 22 16.71 22 12 22C7.29 22 4.93 22 3.46 20.54C2 19.07 2 16.71 2 12Z"/></g>',
  compare:
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path stroke-linejoin="round" d="M3 22H21"/><path d="M3 11C3 10.06 3 9.59 3.29 9.29C3.59 9 4.06 9 5 9C5.94 9 6.41 9 6.71 9.29C7 9.59 7 10.06 7 11V17C7 17.94 7 18.41 6.71 18.71C6.41 19 5.94 19 5 19C4.06 19 3.59 19 3.29 18.71C3 18.41 3 17.94 3 17V11Z"/><path d="M10 7C10 6.06 10 5.59 10.29 5.29C10.59 5 11.06 5 12 5C12.94 5 13.41 5 13.71 5.29C14 5.59 14 6.06 14 7V17C14 17.94 14 18.41 13.71 18.71C13.41 19 12.94 19 12 19C11.06 19 10.59 19 10.29 18.71C10 18.41 10 17.94 10 17V7Z"/><path d="M17 4C17 3.06 17 2.59 17.29 2.29C17.59 2 18.06 2 19 2C19.94 2 20.41 2 20.71 2.29C21 2.59 21 3.06 21 4V17C21 17.94 21 18.41 20.71 18.71C20.41 19 19.94 19 19 19C18.06 19 17.59 19 17.29 18.71C17 18.41 17 17.94 17 17V4Z"/></g>',
};

type SectionName = keyof typeof icons;

function Section({ name, title, children }: { name: SectionName; title: string; children: ReactNode }) {
  const result = name === 'frequency' || name === 'compare';
  return (
    <details className="calc__details" id={`uh-${name}`} hidden={result}>
      <summary>
        <span className="calc__detail-icon">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" dangerouslySetInnerHTML={{ __html: icons[name] }} />
        </span>
        <span className="calc__detail-label">
          <span id={name === 'frequency' ? 'uh-heading' : undefined}>{title}</span>
          {name === 'compare' && <span className="calc__detail-count" id="uh-count" />}
          {!result && <span className="calc__detail-meta" id={`uh-${name}-meta`} />}
        </span>
        <svg
          className="calc__detail-arrow"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M19 9 12 15 5 9" />
        </svg>
      </summary>
      <div className="calc__detail-body">{children}</div>
    </details>
  );
}

/** Значения частоты и глубины меняются при вводе. Волна между ними декоративная. */
function FrequencyCard() {
  return (
    <div className="uf-lead" id="uh-lead" hidden>
      <div className="uf-readings">
        <div>
          <span id="uh-primary-label" />
          <strong id="uh-primary-value" />
        </div>
        <svg className="uf-wave" viewBox="0 0 156 56" width="156" height="56" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="uh-wave-color">
              <stop stopColor="#73e8e4" stopOpacity=".4" />
              <stop offset=".23" stopColor="#79efee" />
              <stop offset=".58" stopColor="#d0f9f8" />
              <stop offset=".87" stopColor="#92ecea" />
              <stop offset="1" stopColor="#73e8e4" stopOpacity=".4" />
            </linearGradient>
            <path id="uh-signal" d="M3 28H14C22 28 24 9 34 9S46 47 56 47S68 9 78 9S90 47 100 47S112 9 122 9S134 28 142 28H153" />
          </defs>
          <path d="M0 28H156" stroke="#adf5ff" strokeOpacity=".36" strokeDasharray="3 4" />
          <g stroke="url(#uh-wave-color)" strokeLinecap="round">
            <use href="#uh-signal" strokeWidth="10" opacity=".06" />
            <use href="#uh-signal" strokeWidth="5" opacity=".15" />
            <use href="#uh-signal" strokeWidth="2.4" />
          </g>
          <circle cx="78" cy="9" r="7" fill="#ffb562" opacity=".24" />
          <circle cx="78" cy="9" r="3.5" fill="#ffb562" stroke="#fff1df" strokeWidth="1.25" />
        </svg>
        <div id="uh-secondary">
          <span id="uh-secondary-label" />
          <strong id="uh-secondary-value" />
        </div>
      </div>
      <p id="uh-caption" />
    </div>
  );
}

/** Та же сетка, поля и результат, что у остальных вкладок T18. */
export function Induction({ active }: { active: boolean }) {
  return (
    <div id="calc-induction" role="tabpanel" aria-labelledby="calc-tab-induction" hidden={!active} className="calc__induction">
      <div id="uh-picker" className="calc__panel ym-hide-content">
        <div className="calc__form">
          <div className="calc__form-head">
            <h2 className="calc__h2">Исходные данные</h2>
            <button className="calc__link" type="button" id="uh-reset">
              Вернуть пример
            </button>
          </div>
          <p className="calc__notice">
            <span id="uh-example">Пример данных — замените своими.</span>
          </p>
          <div className="calc__selects">
            <label className="calc__select calc__select--wide">
              <span className="calc__label">Режим расчёта</span>
              <select id="uh-mode">
                <option value="power">Подбор по детали</option>
                <option value="reverse">По установке</option>
                <option value="depth">Глубина проникновения тока</option>
              </select>
            </label>
          </div>
          <form id="uh-form" noValidate>
            <div className="calc__selects">
              <label className="calc__select calc__select--wide" id="uh-machinebox" hidden>
                <span className="calc__label">Установка</span>
                <select name="machine" id="uh-machine" />
              </label>
              <label className="calc__select">
                <span className="calc__label">Операция</span>
                <select id="uh-task" name="task" />
              </label>
              <label className="calc__select">
                <span className="calc__label">Материал</span>
                <select id="uh-mat" name="mat" />
              </label>
            </div>
            <fieldset className="calc__group">
              <legend className="calc__legend">Деталь</legend>
              <div className="calc__fields">
                <label className="calc__select">
                  <span className="calc__label">Форма</span>
                  <select id="uh-shape" name="shape" />
                </label>
                <div className="calc__contents" id="uh-dims" />
                <div className="calc__contents" id="uh-densitybox" />
                <label id="uh-weigh" className="calc__check">
                  <input type="checkbox" name="measured" id="uh-measured" />
                  Указать точную массу
                </label>
                <div className="calc__contents" id="uh-weightfield" />
              </div>
            </fieldset>
            <fieldset className="calc__group">
              <legend className="calc__legend">Режим нагрева</legend>
              <div className="calc__fields" id="uh-clock" />
              <label className="calc__check">
                <input type="checkbox" name="rateMode" id="uh-rateMode" />
                Задать выпуск в штуках в час
              </label>
            </fieldset>
            <Section name="extra" title="Условия подбора">
              <div className="calc__fields">
                <label className="calc__select">
                  <span className="calc__label">Питание</span>
                  <select name="grid">
                    <option value="any">220 или 380 В</option>
                    <option value="220">220 В</option>
                    <option value="380">380 В</option>
                  </select>
                </label>
                <label className="calc__select" id="uh-opt-cool">
                  <span className="calc__label">Охлаждение</span>
                  <select name="cool">
                    <option value="any">Любое</option>
                    <option>встроенное</option>
                    <option>внешнее</option>
                  </select>
                </label>
                <div className="calc__contents" id="uh-conditions" />
                <label className="calc__check" id="uh-handbox">
                  <input type="checkbox" name="hand" id="uh-hand" />
                  Задать энтальпию
                </label>
                <div className="calc__contents" id="uh-hbox" />
              </div>
              <p className="uf-modelhint">
                Оставьте частоту пустой для автоматического подбора. Введённое значение ограничит список установок. Доля передачи показывает, какая
                часть выходной мощности нагревает металл.
              </p>
            </Section>
            <Section name="economy" title="Смена и стоимость электроэнергии">
              <div className="calc__fields">
                <div id="uh-shiftbox" className="calc__contents" />
                <label className="calc__select">
                  <span className="calc__label">Расход энергии</span>
                  <select name="inputMethod" id="uh-method">
                    <option value="conversion">По КПД преобразователя</option>
                    <option value="meter">По счётчику</option>
                  </select>
                </label>
                <div id="uh-electric" className="calc__contents" />
              </div>
            </Section>
            <Section name="test" title="Пробный нагрев">
              <div className="calc__fields" id="uh-trialinput" />
              <button type="button" data-action="trial" className="calc__link">
                Применить замер
              </button>
              <p id="uh-trialstatus" role="status" className="calc__facts" />
            </Section>
          </form>
          <form id="uh-dform" hidden noValidate>
            <div className="calc__selects">
              <label className="calc__select">
                <span className="calc__label">Материал</span>
                <select id="uh-state" name="state" />
              </label>
              <label className="calc__select">
                <span className="calc__label">Рассчитать</span>
                <select id="uh-inverse" name="inverse">
                  <option value="0">Глубину по частоте</option>
                  <option value="1">Частоту по глубине</option>
                </select>
              </label>
            </div>
            <div id="uh-dinput" className="calc__fields" />
            <input
              id="uh-slide"
              className="calc__slider ym-disable-keys"
              type="range"
              min="0"
              max="300"
              step="1"
              aria-label="Частота от 1 до 1000 кГц"
            />
            <p className="uf-modelhint">
              Здесь рассчитывается проникновение тока. Для выбора частоты по глубине закалки перейдите в «Подбор по детали» и выберите «Поверхностная
              закалка».
            </p>
          </form>
          <noscript>Для расчёта включите JavaScript.</noscript>
        </div>
        <aside className="calc__result" aria-label="Результат расчёта">
          <div className="calc__result-head">
            <h2 className="calc__h2">Ваш расчёт</h2>
            <span className="calc__state" id="uh-badge">
              Пример
            </span>
          </div>
          <p id="uh-error" className="calc__invalid" role="alert" hidden />
          <div id="uh-answer">
            <CalculatorBoard sketch={<div id="uh-sketch" />}>
              <p className="calc__main-label" id="uh-label" />
              <p className="calc__main">
                <output id="uh-main" />
                <span className="calc__out-unit" id="uh-unit" />
              </p>
              <p id="uh-note" className="calc__note" />
            </CalculatorBoard>
            <CalculatorCard />
            <dl className="calc__metrics" id="uh-metrics" aria-live="polite" />
            <p className="calc__facts" id="uh-warning" hidden />
            <FrequencyCard />
            <button type="button" className="calc__link" id="uh-auto" data-action="auto-frequency" hidden>
              Вернуться к автоматическому подбору
            </button>
            <Section name="frequency" title="Почему выбрана эта частота">
              <div id="uh-reason" />
              <div id="uh-bars" className="uf-bars" />
              <div id="uh-comparison">
                <div className="uf-hint">Сдвиньте ползунок для сравнения. Выбранная частота и модель сохранятся.</div>
                <input id="uh-fslide" type="range" className="calc__slider ym-disable-keys" step="any" aria-label="Сравнить частоты" />
                <output id="uh-fstatus" className="calc__facts" />
                <div id="uh-difference" className="uf-diff" />
                <button type="button" data-action="return-point" className="calc__link" />
              </div>
              <div id="uh-meaning" className="uf-body" />
            </Section>
            <Section name="compare" title="Сравнить модели">
              <div id="uh-offers" />
            </Section>
            <button type="button" className="calc__link" id="uh-apply" hidden />
            <CalculatorActions />
            <div>
              <button type="button" className="calc__link calc__contact" data-action="ask">
                Обсудить расчёт с инженером →
              </button>
              <button type="button" className="calc__link calc__catalog" data-action="link">
                Скопировать ссылку
              </button>
            </div>
            <a className="calc__catalog" href="/products/induktsionnye-nagrevateli/">
              Нагреватели в каталоге →
            </a>
            <output id="uh-notice" className="calc__facts" role="status" />
            <textarea id="uh-copyfield" hidden readOnly aria-label="Ссылка на расчёт" className="ym-disable-keys" />
          </div>
        </aside>
        <dialog id="uh-dialog" className="calc__dialog" aria-labelledby="uh-dialogtitle">
          <div className="calc__form-head">
            <h2 className="calc__h2" id="uh-dialogtitle">
              Запрос инженеру
            </h2>
            <button type="button" data-action="close" className="calc__link">
              Закрыть
            </button>
          </div>
          <textarea id="uh-letter" rows={10} aria-label="Текст запроса" className="ym-disable-keys" />
          <div className="calc__actions">
            <button type="button" className="btn btn--primary" data-action="transfer">
              Перенести в форму заявки
            </button>
            <a className="calc__link ym-disable-tracklink" id="uh-mail" href="mailto:stasgross.ru@gmail.com">
              Открыть письмо
            </a>
          </div>
        </dialog>
      </div>
    </div>
  );
}
