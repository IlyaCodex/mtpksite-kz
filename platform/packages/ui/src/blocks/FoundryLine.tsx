const CHAPTERS = [
  { start: 0, label: 'Монтаж', title: 'Монтаж цеха', detail: 'Поднимаются колонны цеха. На размеченные площадки устанавливают оборудование линии ХТС.' },
  { start: 5.5, label: 'Линия ХТС', title: 'Пуск линии ХТС', detail: 'В одном пролёте работают смеситель, карусель выдержки и участок сборки форм.' },
  { start: 8.5, label: 'Формовка', title: 'Формовка', detail: 'Смесь заполняет опоку вокруг модели заводского знака и твердеет без нагрева.' },
  { start: 12.5, label: 'Сборка', title: 'Сборка формы', detail: 'Кантователь переворачивает опоку. После извлечения модели верхнюю полуформу совмещают с нижней.' },
  { start: 19, label: 'Заливка', title: 'Заливка металла', detail: 'Из ковша металл через литниковую чашу поступает в форму.' },
  { start: 21.75, label: 'Отливка', title: 'Отливка знака', detail: 'В разрезе видно, как расплав заполняет рельеф заводского знака. При остывании проступают металлические буквы.' },
];

/** Если видео недоступно, можно рассмотреть шесть кадров этой же линии. */
export function FoundryLine({ media }: { media: string }) {
  return (
    <div className="foundry-film__chapters" role="group" aria-label="Кадры фильма">
      {CHAPTERS.map((chapter, i) => (
        <button
          key={chapter.start}
          type="button"
          className="foundry-film__chapter"
          data-start={chapter.start}
          data-still={media + '/step-' + (i + 1) + '.webp'}
          aria-current={i === 0 ? 'step' : undefined}
          data-stage-title={chapter.title}
          data-detail={chapter.detail}
          aria-description={chapter.detail}
        >
          {chapter.label}
        </button>
      ))}
    </div>
  );
}
