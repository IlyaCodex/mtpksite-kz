import { FoundryLine } from './FoundryLine.tsx';

/** Панорама и постановочная 3D-история литья в ХТС. */
const MEDIA = '/motion/foundry-v1';
export const FOUNDRY_COVER = {
  href: MEDIA + '/cover.webp',
  srcSet: MEDIA + '/cover-sm.webp 1152w, ' + MEDIA + '/cover.webp 1920w',
  sizes: '100vw',
};

function Glyph({ d }: { d: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** Общий план за текстом главной. Первый кадр остаётся виден и без JavaScript. */
export function FoundryHall() {
  return (
    <div className="hero-hall__scene" aria-hidden="true">
      <div className="hero-hall__frame">
        <img className="foundry-film__cover" src={FOUNDRY_COVER.href} srcSet={FOUNDRY_COVER.srcSet} sizes={FOUNDRY_COVER.sizes}
          width="1920" height="1080" fetchPriority="high" decoding="async" alt="Литейный цех с линией ХТС, смесителем, каруселью и участком заливки. Трёхмерная визуализация" />
        <video muted loop playsInline preload="none" tabIndex={-1} disablePictureInPicture
          data-hall-loop={MEDIA + '/hall-wide.mp4'} data-hall-small={MEDIA + '/hall-square.mp4'} />
      </div>
    </div>
  );
}

export function FoundryFilm() {
  return (
    <figure
      className="foundry-film"
      aria-label="Литейный цех с линией ХТС. От монтажа до отливки заводского знака"
      data-foundry-film=""
      data-story-cover=""
      data-film={MEDIA + '/metal-flow.mp4'}
      data-portrait={MEDIA + '/metal-portrait-flow.mp4'}
    >
      <div className="foundry-film__screen">
        <img data-still-image="" alt="" width="1280" height="720" />
      </div>
      <figcaption className="foundry-film__ui" hidden>
        <div className="foundry-film__tools">
          <button type="button" className="foundry-film__key" data-hall-back="" hidden
            aria-label="Вернуться к панораме цеха" title="Вернуться к панораме цеха">
            <Glyph d="M20 12H4m7-7-7 7 7 7" />
          </button>
        </div>
        <div className="foundry-film__start">
          <button type="button" data-open-story="" aria-haspopup="dialog" aria-controls="foundry-story">
            <span className="foundry-film__scroll">
              <Glyph d="M12 4v15m-7-7 7 7 7-7" />
              <span>От цеха до отливки<small>Листайте вниз</small></span>
            </span>
            <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
              <path fill="currentColor" d="M4 3.24a1.2 1.2 0 0 1 1.86-1l10.41 6.74a1.2 1.2 0 0 1 0 2.04L5.86 17.76a1.2 1.2 0 0 1-1.86-1z" />
            </svg>
            <span data-story-action="">Смотреть ролик</span><time dateTime="PT30S">0:30</time>
          </button>
        </div>
        <div className="foundry-film__deck">
          <FoundryLine media={MEDIA} />
        </div>
        <span className="foundry-film__notice" role="status" />
      </figcaption>
    </figure>
  );
}

/** Верхний слой появляется только после прокрутки или явного нажатия. */
export function FoundryStory() {
  return (
    <dialog id="foundry-story" className="foundry-story" aria-keyshortcuts="K M ArrowLeft ArrowRight Escape" aria-label="От монтажа цеха до отливки знака УралИндуктора">
      <video muted playsInline preload="none" tabIndex={-1}
        aria-label="Трёхмерная анимация сборки цеха, работы линии ХТС и отливки заводского знака" />
      <button type="button" className="foundry-story__skip" data-skip-story="">
        Пропустить <Glyph d="m5 5 9 7-9 7V5Zm13 0v14" />
      </button>
      <span data-story-stage="" aria-live="polite" aria-atomic="true" />
      <p className="foundry-story__status" role="status" />
    </dialog>
  );
}
