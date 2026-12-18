import { MetalProfiles } from './MetalProfiles.tsx';

// Пиктограммы Solar Linear, 480 Design (CC BY 4.0), из библиотеки сайта.
const drawings = {
  restart:
    '<path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M18.36 8.05L17.66 7.34C14.53 4.22 9.47 4.22 6.34 7.34C3.22 10.47 3.22 15.53 6.34 18.66C9.47 21.78 14.53 21.78 17.66 18.66C19.47 16.84 20.23 14.37 19.94 12M18.36 3.81V8.05H14.12"/>',
  'alt-arrow-down': '<path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M19 9L12 15L5 9"/>',
  library:
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M19.56 7C19.79 5.7 18.79 4.5 17.46 4.5H6.54C5.21 4.5 4.21 5.7 4.44 7"/><path d="M17.5 4.5C17.53 4.24 17.54 4.11 17.54 4C17.55 2.98 16.77 2.12 15.76 2.01C15.65 2 15.52 2 15.26 2H8.74C8.48 2 8.35 2 8.24 2.01C7.23 2.12 6.45 2.98 6.46 4C6.46 4.11 6.47 4.24 6.5 4.5"/><path d="M15 18H9"/><path d="M2.38 13.79C1.94 10.63 1.71 9.05 2.66 8.02C3.61 7 5.3 7 8.67 7H15.33C18.7 7 20.39 7 21.34 8.02C22.29 9.05 22.06 10.63 21.62 13.79L21.19 16.79C20.84 19.27 20.67 20.51 19.77 21.26C18.87 22 17.55 22 14.9 22H9.1C6.45 22 5.13 22 4.23 21.26C3.33 20.51 3.16 19.27 2.81 16.79L2.38 13.79Z"/></g>',
  add: '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M4 12L20 12"/><path d="M12.02 4L12.02 20"/></g>',
  printer:
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M9 10H6"/><path d="M19 14L5 14"/><path d="M17.98 6C17.94 4.45 17.76 3.52 17.12 2.88C16.24 2 14.83 2 12 2C9.17 2 7.76 2 6.88 2.88C6.24 3.52 6.06 4.45 6.02 6M18 14V16C18 18.83 18 20.24 17.12 21.12C16.24 22 14.83 22 12 22C9.17 22 7.76 22 6.88 21.12C6 20.24 6 18.83 6 16V14"/><path d="M15 16.5H9"/><path d="M13 19H9"/><path stroke-linejoin="round" d="M17 10H17"/><path d="M17.98 17.98C17.99 17.98 17.99 17.98 18 17.98C19.55 17.94 20.48 17.76 21.12 17.12C22 16.24 22 14.83 22 12C22 9.17 22 7.76 21.12 6.88C20.24 6 18.83 6 16 6H8C5.17 6 3.76 6 2.88 6.88C2 7.76 2 9.17 2 12C2 14.83 2 16.24 2.88 17.12C3.52 17.76 4.45 17.94 6 17.98H6.02"/></g>',
  'link-round':
    '<path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5" d="M10 15H12C15.31 15 18 12.31 18 9C18 5.69 15.31 3 12 3H8C4.69 3 2 5.69 2 9C2 10.54 2.58 11.94 3.53 13M14 9H12C8.69 9 6 11.69 6 15C6 18.31 8.69 21 12 21H16C19.31 21 22 18.31 22 15C22 13.46 21.42 12.06 20.47 11"/>',
  layers:
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M4.98 9.69C2.99 8.89 2 8.49 2 8C2 7.51 2.99 7.11 4.98 6.31L7.79 5.19C9.77 4.4 10.77 4 12 4C13.23 4 14.23 4.4 16.21 5.19L19.02 6.31C21.01 7.11 22 7.51 22 8C22 8.49 21.01 8.89 19.02 9.69L16.21 10.81C14.23 11.6 13.23 12 12 12C10.77 12 9.77 11.6 7.79 10.81L4.98 9.69Z"/><path d="M5.77 10L4.98 10.31C2.99 11.11 2 11.51 2 12C2 12.49 2.99 12.89 4.98 13.69L7.79 14.81C9.77 15.6 10.77 16 12 16C13.23 16 14.23 15.6 16.21 14.81L19.02 13.69C21.01 12.89 22 12.49 22 12C22 11.51 21.01 11.11 19.02 10.31L18.23 10"/><path d="M5.77 14L4.98 14.31C2.99 15.11 2 15.51 2 16C2 16.49 2.99 16.89 4.98 17.69L7.79 18.81C9.77 19.6 10.77 20 12 20C13.23 20 14.23 19.6 16.21 18.81L19.02 17.69C21.01 16.89 22 16.49 22 16C22 15.51 21.01 15.11 19.02 14.31L18.23 14"/></g>',
  atom: '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M20.94 3.06C23.41 5.53 21.41 11.53 16.47 16.47C11.53 21.41 5.53 23.41 3.06 20.94C0.59 18.47 2.59 12.47 7.53 7.53C12.47 2.59 18.47 0.59 20.94 3.06ZM3.06 3.06C0.59 5.53 2.59 11.53 7.53 16.47C12.47 21.41 18.47 23.41 20.94 20.94C23.41 18.47 21.41 12.47 16.47 7.53C11.53 2.59 5.53 0.59 3.06 3.06Z"/><path d="M14.5 12C14.5 13.38 13.38 14.5 12 14.5C10.62 14.5 9.5 13.38 9.5 12C9.5 10.62 10.62 9.5 12 9.5C13.38 9.5 14.5 10.62 14.5 12Z"/></g>',
  fire: '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M20 13.11C20 20.22 13.96 22 10.93 22C8.29 22 3 20.22 3 13.11C3 10.33 4.46 8.46 5.86 7.39C6.64 6.8 7.63 7.39 7.73 8.37L7.82 9.2C7.92 10.22 8.85 11.06 9.71 10.5C11.39 9.41 12 6.78 12 5.33V5.01C12 3.58 13.44 2.66 14.6 3.5C17.17 5.35 20 8.58 20 13.11Z"/><path d="M8 18.44C8 21.29 10.49 22 11.73 22C12.82 22 15 21.29 15 18.44C15 17.34 14.41 16.6 13.84 16.17C13.44 15.87 12.88 16.14 12.75 16.62C12.57 17.24 11.92 17.64 11.59 17.08C11.29 16.56 11.29 15.8 11.29 15.33C11.29 14.7 10.65 14.28 10.14 14.66C9.11 15.41 8 16.68 8 18.44Z"/></g>',
  calculator:
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M4.32 20.54C5.64 22 7.76 22 12 22C16.24 22 18.36 22 19.68 20.54C21 19.07 21 16.71 21 12C21 7.29 21 4.93 19.68 3.46C18.36 2 16.24 2 12 2C7.76 2 5.64 2 4.32 3.46C3 4.93 3 7.29 3 12C3 16.71 3 19.07 4.32 20.54Z"/><path d="M7 8C7 7.54 7 7.3 7.05 7.11C7.19 6.59 7.59 6.19 8.11 6.05C8.3 6 8.54 6 9 6H15C15.47 6 15.7 6 15.89 6.05C16.41 6.19 16.81 6.59 16.95 7.11C17 7.3 17 7.54 17 8C17 8.46 17 8.7 16.95 8.89C16.81 9.41 16.41 9.81 15.89 9.95C15.7 10 15.47 10 15 10H9C8.54 10 8.3 10 8.11 9.95C7.59 9.81 7.19 9.41 7.05 8.89C7 8.7 7 8.46 7 8Z"/><path stroke-linejoin="round" d="M8 13H8.01M11.99 13H12M15.99 13H16"/><path stroke-linejoin="round" d="M8 17H8.01M11.99 17H12M15.99 17H16"/></g>',
  'arrow-down':
    '<path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 4L12 20M6 14L12 20L18 14"/>',
  'arrow-right-up':
    '<path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M6 18L18 6M18 15V6H9"/>',
  'close-circle':
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><path d="M14.5 9.5L9.5 14.5M9.5 9.5L14.5 14.5"/></g>',
  chart:
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M22 22H2"/><path d="M21 22V14.5C21 13.67 20.33 13 19.5 13H16.5C15.67 13 15 13.67 15 14.5V22"/><path d="M15 22V5C15 3.59 15 2.88 14.56 2.44C14.12 2 13.41 2 12 2C10.59 2 9.88 2 9.44 2.44C9 2.88 9 3.59 9 5V22"/><path d="M9 22V9.5C9 8.67 8.33 8 7.5 8H4.5C3.67 8 3 8.67 3 9.5V22"/></g>',
  box: '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M15.58 3.38L17.58 4.43C19.73 5.56 20.81 6.13 21.4 7.14C22 8.15 22 9.42 22 11.94V12.06C22 14.58 22 15.85 21.4 16.86C20.81 17.87 19.73 18.44 17.58 19.57L15.58 20.62C13.82 21.54 12.94 22 12 22C11.06 22 10.18 21.54 8.42 20.62L6.42 19.57C4.27 18.44 3.19 17.87 2.6 16.86C2 15.85 2 14.58 2 12.06V11.94C2 9.42 2 8.15 2.6 7.14C3.19 6.13 4.27 5.56 6.42 4.43L8.42 3.38C10.18 2.46 11.06 2 12 2C12.94 2 13.82 2.46 15.58 3.38Z"/><path d="M21 7.5L17 9.5M12 12L3 7.5M12 12V21.5M12 12C12 12 14.74 10.63 16.5 9.75C16.7 9.65 17 9.5 17 9.5M17 9.5V13M17 9.5L7.5 4.5"/></g>',
  ruler:
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M4.05 18.51C2.68 17.14 2 16.46 2 15.62C2 14.77 2.68 14.09 4.05 12.72L12.72 4.05C14.09 2.68 14.77 2 15.62 2C16.46 2 17.14 2.68 18.51 4.05L19.95 5.49C21.32 6.86 22 7.54 22 8.38C22 9.23 21.32 9.91 19.95 11.28L11.28 19.95C9.91 21.32 9.23 22 8.38 22C7.54 22 6.86 21.32 5.49 19.95L4.05 18.51Z"/><path d="M8.46 8.46L9.88 9.88"/><path d="M12.71 4.22L14.12 5.64"/><path d="M4.22 12.71L5.64 14.12"/><path d="M6.34 10.59L8.46 12.71"/><path d="M10.59 6.34L12.71 8.46"/></g>',
};
function Icon({ name, size = 19 }: { name: keyof typeof drawings; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: drawings[name] }} />;
}
function Arrow() {
  return (
    <span className="mc-arrow">
      <Icon name="alt-arrow-down" size={16} />
    </span>
  );
}
/** Форма из редакции 6 на первой вкладке T18 и на отдельной странице со справочником. */
export function Metal({ active, standalone }: { active: boolean; standalone: boolean }) {
  return (
    <div
      id="calc-metalla"
      className="metal ym-hide-content"
      data-metal=""
      hidden={!active}
      role={standalone ? undefined : 'tabpanel'}
      aria-labelledby={standalone ? undefined : 'calc-tab-metalla'}
    >
      <div data-metal-status="" role="status">
        Загружаем справочник марок…
      </div>
      <section id="calcpanel" aria-label="Расчёт металла">
        <div className="calculator">
          <div className="editor">
            <div className="mc-heading">
              <h2>Параметры детали</h2>
              <button id="resetcalc">
                <Icon name="restart" size={17} /> Сбросить
              </button>
            </div>
            <div className="mc-group">
              <span className="fieldlabel">
                Форма изделия
                <span id="shape-other" />
              </span>
              <MetalProfiles />
            </div>
            <div className="row">
              <div>
                <span className="fieldlabel" id="mc-material-label">
                  Марка металла
                </span>
                <button id="selected" aria-haspopup="dialog" aria-controls="metal-picker" aria-labelledby="mc-material-label mc-grade-name">
                  <span className="mc-swatch" aria-hidden="true" />
                  <span id="mc-grade-name">Сталь 45</span>
                  <Arrow />
                </button>
              </div>
              <label>
                <span className="fieldlabel">Тип расчёта</span>
                <select id="mode"></select>
              </label>
            </div>
            <div className="mc-dimensions">
              <div className="mc-dimhead">
                <h3>Размеры</h3>
                <div id="basis" className="mc-switch" role="group" aria-label="Способ задания размеров">
                  <button data-basis="custom" aria-pressed="true">
                    Вручную
                  </button>
                  <button data-basis="standard" aria-pressed="false">
                    По ГОСТ
                  </button>
                </div>
              </div>
              <div id="normpicker" className="normpicker" hidden>
                <div className="row">
                  <label>
                    <span className="fieldlabel">Стандарт</span>
                    <select id="standard"></select>
                  </label>
                  <label>
                    <span className="fieldlabel">Серия / вид профиля</span>
                    <select id="series"></select>
                  </label>
                </div>
                <label className="normfilter">
                  <span className="fieldlabel">Найти размер в серии</span>
                  <input type="search" id="normsearch" placeholder="20П, 50×50×4" />
                </label>
                <label className="normfilter">
                  <span className="fieldlabel">Типоразмер</span>
                  <select id="designation"></select>
                </label>
                <p className="help" id="normfound"></p>
                <p className="help" id="normsource"></p>
              </div>

              <div className="row" id="targetrow" hidden>
                <label>
                  <span className="fieldlabel" id="targetlabel">
                    Известная масса партии
                  </span>
                  <span className="num">
                    <input id="target" inputMode="decimal" defaultValue="10" aria-labelledby="targetlabel" />
                    <span>кг</span>
                  </span>
                </label>
              </div>

              <div className="fields" id="fields"></div>

              <div className="row">
                <label>
                  <span className="fieldlabel" id="count-label">
                    Количество
                  </span>
                  <span className="num">
                    <input id="count" inputMode="numeric" defaultValue="1" />
                    <span>шт.</span>
                  </span>
                </label>
                <label>
                  <span className="fieldlabel">Цена за кг</span>
                  <span className="num">
                    <input id="price" inputMode="decimal" placeholder="Необязательно" />
                    <span>₸</span>
                  </span>
                </label>
              </div>
            </div>
            <details className="mc-density">
              <summary>
                <Icon name="layers" />
                <span>Плотность</span>
                <strong id="density-value" />
                <Arrow />
              </summary>
              <div className="mc-density-body">
                <label>
                  <span className="num">
                    <input id="density" aria-label="Плотность материала" inputMode="decimal" defaultValue="7850" />
                    <span>кг/м³</span>
                  </span>
                </label>
                <button id="resetdensity">Вернуть справочную</button>
                <p id="densitynote" className="help" />
              </div>
            </details>
            <div className="error" id="error" role="alert" hidden />
            <a id="mc-compact" href="#result-panel" hidden>
              <span id="mc-compact-label" />
              <strong id="mc-compact-value" />
              <Icon name="arrow-down" />
            </a>
          </div>

          <div className="answer" id="result-panel" tabIndex={-1}>
            <div className="mc-stage">
              <div className="mc-reading">
                <div id="resultcontent" aria-live="polite" aria-atomic="true">
                  <p id="resultlabel">Масса детали</p>
                  <div id="mainresult" />
                  <p id="subresult" />
                  <div id="mc-cost" hidden />
                </div>
                <div id="errorresult" hidden>
                  <h3>Проверьте параметры</h3>
                  <p id="mc-issue" />
                </div>
              </div>
              <div className="board">
                <div className="viewtabs mc-switch" role="group" aria-label="Вид детали">
                  <button data-view="3d" aria-pressed="true">
                    3D
                  </button>
                  <button data-view="section" aria-pressed="false">
                    Сечение
                  </button>
                </div>
                <div className="mc-canvas">
                  <div id="model3d" role="img" aria-label="Объёмная модель детали" />
                  <div id="drawing" hidden />
                </div>
                <div className="modeltools" id="modeltools">
                  <button id="modelhome" aria-label="Вернуть исходный ракурс" title="Вернуть исходный ракурс">
                    <Icon name="restart" size={17} />
                  </button>
                  <button id="modelfront">Торец</button>
                </div>
                <span id="modelstatus" className="mc-sr" />
                <span id="boardcaption" className="mc-sr" />
              </div>
              <div id="mc-section-sizes" />
            </div>
            <div className="mc-summary">
              <dl id="metrics" className="metrics" />
              <details className="mc-method">
                <summary>
                  <Icon name="calculator" size={18} />
                  Как получен результат
                  <Arrow />
                </summary>
                <p id="method" />
                <p id="shapenote" />
              </details>
              <div className="mc-actions">
                <button className="btn btn--primary" data-save="">
                  <Icon name="add" size={19} />В спецификацию
                </button>
                <button data-print="" aria-label="Печать расчёта / PDF" title="Печать расчёта / PDF">
                  <Icon name="printer" />
                  PDF
                </button>
                <button id="share" aria-label="Скопировать ссылку на расчёт" title="Скопировать ссылку на расчёт">
                  <Icon name="link-round" />
                  Ссылка
                </button>
              </div>
              <p id="pricewarn" hidden>
                В ссылку на расчёт входит указанная цена.
              </p>
              <a id="mc-basket-link" href="#basket" hidden />
            </div>
          </div>
        </div>
      </section>
      <section id="basket" className="basket" hidden tabIndex={-1}>
        <div className="baskethead">
          <h2>Спецификация металла</h2>
          <div className="tools">
            <button id="exportcsv">Скачать CSV</button>
            <button data-print="">Печать списка / PDF</button>
            <button id="clearbasket">Очистить</button>
          </div>
        </div>

        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Изделие и размеры</th>
                <th>Шт.</th>
                <th>Масса, кг</th>
                <th>Поверхность, м²</th>
                <th>Стоимость, ₸</th>
                <th>
                  <span className="help">Действие</span>
                </th>
              </tr>
            </thead>
            <tbody id="basketbody"></tbody>
          </table>
        </div>
        <p id="baskettotal" className="total"></p>
      </section>

      <section className="mc-notes" aria-label="О выбранной марке">
        <details id="mc-composition" className="mc-fold">
          <summary data-jump-grade="">
            <span className="mc-symbol">
              <Icon name="atom" size={23} />
            </span>
            <span>Состав и аналоги</span>
            <strong id="formulaGrade" />
            <Arrow />
          </summary>
          <section className="materialcard" id="materialcard" aria-label="Карточка выбранной марки" />
        </details>
        <details id="mc-production" className="mc-fold">
          <summary data-tech="">
            <span className="mc-symbol">
              <Icon name="fire" size={23} />
            </span>
            <span id="tech-title">Как получают металл</span>
            <Arrow />
          </summary>
          <section id="making" aria-label="Как получают выбранный металл" />
        </details>
      </section>
      <nav className="metal-links" aria-label="Инструменты для работы с металлом">
        <button data-open="library">
          <Icon name="library" />
          Справочник марок
        </button>
        <button data-open="compare">
          <Icon name="chart" />
          Сравнение марок
          <span id="mc-compare-total" />
        </button>
        <a href="/kalkulyatory/metalla/sortament/">
          <Icon name="ruler" />
          Сортамент по ГОСТ
        </a>
        {!standalone && (
          <a href="/kalkulyatory/metalla/">
            <Icon name="arrow-right-up" />
            Открыть отдельно
          </a>
        )}
      </nav>
      <dialog id="metal-picker" aria-label="Выбор и сравнение марок">
        <div className="mc-dialog-header">
          <div className="navtabs" role="tablist" aria-label="Материалы">
            <button role="tab" id="tabcalc" data-tab="calc" aria-controls="searchresults" aria-selected="true">
              Выбор марки
            </button>
            <button role="tab" id="tablibrary" data-tab="library" aria-controls="librarypanel" aria-selected="false" tabIndex={-1}>
              Справочник
            </button>
            <button role="tab" id="tabcompare" data-tab="compare" aria-controls="comparepanel" aria-selected="false" tabIndex={-1}>
              Сравнение
              <span id="comparecount" />
            </button>
          </div>
          <button id="closesearch" aria-label="Закрыть">
            <Icon name="close-circle" size={26} />
          </button>
        </div>
        <div className="mc-dialog-body">
          <section id="searchbox" className="searchbox" aria-label="Поиск материала">
            <div className="searchrow">
              <label>
                <input
                  type="search"
                  id="search"
                  autoComplete="off"
                  placeholder="Марка, сплав или ГОСТ"
                  aria-label="Поиск по марке, сплаву или ГОСТ"
                />
              </label>
              <button id="resetsearch">Все марки</button>
            </div>

            <div className="chips" id="groups" aria-label="Группы материалов"></div>
            <div id="searchresults" className="searchresults" role="tabpanel" aria-labelledby="tabcalc" hidden>
              <div className="resulthead">
                <strong id="found" role="status" aria-live="polite"></strong>
              </div>
              <ul id="resultlist" className="resultlist"></ul>
              <p id="nosearch" className="help" hidden>
                Марка не найдена. Проверьте написание или выберите группу.
              </p>
              <button id="moresearch" className="more">
                Показать ещё
              </button>
            </div>
          </section>

          <section id="librarypanel" role="tabpanel" aria-labelledby="tablibrary" hidden>
            <p id="librarycount" className="catalog-hint"></p>
            <div className="librarygrid">
              <div>
                <div className="listing" id="listing"></div>
                <button id="morelibrary" className="more">
                  Показать ещё 30 марок
                </button>
              </div>
              <div className="mc-grade">
                <section className="materialcard" id="librarycard" aria-label="Сведения о выбранной марке"></section>
                <button id="use-grade" className="btn btn--primary">
                  Выбрать для расчёта
                </button>
              </div>
            </div>
          </section>
          <section id="comparepanel" role="tabpanel" aria-labelledby="tabcompare" hidden>
            <p className="catalog-hint">До четырёх материалов рядом. Добавляйте их из карточек справочника.</p>
            <div id="compareempty" className="compare-empty">
              Выберите материалы в справочнике и нажмите «Добавить в сравнение».
            </div>
            <div id="comparedata" hidden>
              <div className="tablewrap">
                <table id="comparetable" className="comparetable"></table>
              </div>
              <p className="help">
                Пометка «Нет данных» означает, что для этой марки в справочнике нет значения. Составы для разных видов продукции и стандартов могут
                отличаться. Таблица не подтверждает взаимозаменяемость.
              </p>
            </div>
          </section>
        </div>
      </dialog>
      {standalone && (
        <details className="reference" id="methodology">
          <summary>
            Как рассчитывается масса металла
            <Arrow />
          </summary>
          <p>
            Масса зависит от объёма детали и плотности материала. Размеры в калькуляторе задаются в миллиметрах, масса получается в килограммах. Для
            партии результат умножается на количество изделий.
          </p>
          <p>
            Для круга площадь сечения равна πD²/4, для квадратного прутка — a², для прямоугольного — b × h. У круглой трубы из площади наружного круга
            вычитается площадь внутреннего: πt(D − t). Объём призматической детали — площадь её сечения, умноженная на длину.
          </p>
          <details>
            <summary>Почему результат может отличаться от фактической массы?</summary>
            <p>
              Размеры проката имеют допуски. В режиме произвольных размеров фасонный профиль рассчитывается без радиусов. В режиме ГОСТ используется
              табличная масса выбранного типоразмера. Припуски, покрытие, окалина, внутренние дефекты и отходы также меняют массу. Для приёмки партии
              используют документы и фактическое взвешивание.
            </p>
          </details>
          <details>
            <summary>Как найти размер по известной массе?</summary>
            <p>
              Выберите форму и режим поиска размера. Введите массу партии, количество и остальные размеры. Искомое поле заполнится результатом. Если
              при заданных условиях решения нет, калькулятор объяснит причину. Для подсчёта количества из массы результат округляется вниз до целых
              изделий, без учёта резки.
            </p>
          </details>
          <details>
            <summary>Где посмотреть состав и зарубежный аналог марки?</summary>
            <p>
              Введите название марки или группу в строке поиска. В карточке есть сведения о составе и применении. Для 96 марок указаны также
              зарубежные обозначения или варианты для поиска. Перед заменой материала сопоставьте стандарты, вид продукции, состояние поставки и
              механические свойства с требованиями чертежа.
            </p>
          </details>
          <details>
            <summary>Что означает плотность «по группе»?</summary>
            <p>
              Если для марки нет отдельного значения, калькулятор берёт справочную плотность группы материалов. Для более точного расчёта введите
              плотность из документа на материал.
            </p>
          </details>
          <details>
            <summary>Какие материалы есть в справочнике?</summary>
            <p>
              В справочнике 829 записей. Из них 454 относятся к сталям, включая 111 нержавеющих марок. Ещё 228 записей относятся к алюминию и его
              сплавам, 65 — к меди, латуням и бронзам, 54 — к никелевым сплавам, 23 — к титану и его сплавам, 5 — к чугунам. Для части марок
              перечислены основные компоненты. Полные требования приведены в стандарте.
            </p>
          </details>
          <details>
            <summary>Можно ли заменить одну марку другой?</summary>
            <p>
              Сначала сравните допустимые пределы по каждому элементу. Например, при 0,10 % железа латунь Л63 укладывается в свой допуск, но превышает
              предел C27200. Затем проверьте свойства и состояние поставки.{' '}
              <a href="/kalkulyatory/metalla/spravochnik/brass/#brass-л63">Сравнить Л63 и C27200</a>.
            </p>
          </details>
        </details>
      )}
      <details className="reference-nav" id="directory">
        <summary>
          Справочники по группам металлов
          <Arrow />
        </summary>
        <div className="reference-links">
          <a href="/kalkulyatory/metalla/spravochnik/steel/">
            Стали<small>Марок: 343 · состав, применение и сопоставления</small>
          </a>
          <a href="/kalkulyatory/metalla/spravochnik/stainless/">
            Нержавеющие стали<small>Марок: 111 · состав, применение и сопоставления</small>
          </a>
          <a href="/kalkulyatory/metalla/spravochnik/aluminium/">
            Алюминий и сплавы<small>Марок: 228 · состав, применение и сопоставления</small>
          </a>
          <a href="/kalkulyatory/metalla/spravochnik/copper/">
            Медь<small>Марок: 12 · состав, применение и сопоставления</small>
          </a>
          <a href="/kalkulyatory/metalla/spravochnik/brass/">
            Латуни<small>Марок: 29 · состав, применение и сопоставления</small>
          </a>
          <a href="/kalkulyatory/metalla/spravochnik/bronze/">
            Бронзы<small>Марок: 24 · состав, применение и сопоставления</small>
          </a>
          <a href="/kalkulyatory/metalla/spravochnik/titanium/">
            Титан<small>Марок: 23 · состав и применение</small>
          </a>
          <a href="/kalkulyatory/metalla/spravochnik/nickel/">
            Никелевые сплавы<small>Марок: 54 · состав и применение</small>
          </a>
          <a href="/kalkulyatory/metalla/spravochnik/castiron/">
            Чугуны<small>Марок: 5 · состав, применение и сопоставления</small>
          </a>
          <a href="/kalkulyatory/metalla/sortament/">
            Сортамент по ГОСТ<small>2880 размеров · 8 стандартов</small>
          </a>
        </div>
      </details>
      <noscript>
        <p>Для расчёта включите JavaScript. Справочник марок и таблицы сортамента доступны по ссылкам выше и при отключённом JavaScript.</p>
      </noscript>
      <section id="printarea" aria-label="Версия для печати"></section>
      <div id="notice" role="status" hidden></div>
      <dialog id="linkdialog">
        <h2>Ссылка на расчёт</h2>
        <p className="help">Если вы указали цену, она входит в ссылку.</p>
        <input id="linkvalue" readOnly aria-label="Ссылка на расчёт" />
        <button id="closelink">Закрыть</button>
      </dialog>
    </div>
  );
}
