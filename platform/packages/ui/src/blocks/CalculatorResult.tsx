import type { ReactNode } from 'react';

/** Общая компоновка результата четырёх расчётов. */
export function CalculatorBoard({ sketch, children }: { sketch: ReactNode; children: ReactNode }) {
  return (
    <div className="calc__board">
      <div className="calc__sketch">{sketch}</div>
      <div className="calc__total">{children}</div>
    </div>
  );
}

/** Карточка выбранной модели. Источник фото — обложка из каталога. */
export function CalculatorCard() {
  return (
    <div className="calc__model" data-calc-card="" hidden>
      <a className="calc__model-link" data-card-link="" target="_blank" rel="noopener">
        <img width="112" height="90" alt="" data-card-image="" hidden />
        <span>
          <small data-card-group="" />
          <strong>
            <span data-card-name="" /> <span aria-hidden="true">↗</span>
          </strong>
          <span className="calc__facts" data-card-specs="" />
        </span>
      </a>
      <button type="button" className="calc__link" data-card-quote="">
        Запросить цену
      </button>
    </div>
  );
}

export function CalculatorActions() {
  return (
    <div className="calc__actions">
      <button type="button" className="btn btn--primary" data-calc-save="">
        Сохранить расчёт
      </button>
      <button type="button" className="btn btn--secondary" data-calc-print="">
        Печать / PDF
      </button>
    </div>
  );
}
