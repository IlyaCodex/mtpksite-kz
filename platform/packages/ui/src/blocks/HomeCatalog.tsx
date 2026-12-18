import type { CatalogCardItem } from '@mtpk/content-model';

const HTS = 'linii-dlya-holodnotverdeyushhih-smesej-hts';

// Используем адреса каталога. Редактор может менять названия и порядок карточек.
const groups = [
  {
    id: 'heat', title: 'Плавка и нагрев',
    slugs: [
      'induktsionnye-nagrevateli', 'induktsionnye-plavilnye-pechi', 'termicheskie-pechi',
      'stalerozlivochnye-kovshi', 'tiristornye-preobrazovateli-chastoty', 'termoobrabotka-plavka-alyuminiya',
    ],
  },
  {
    id: 'casting', title: 'Формовка и литьё',
    slugs: [
      'sterzhnevye-mashiny', 'oborudovanie-lvm', 'oborudovanie-lgm', HTS,
      'oborudovanie-dlya-peschano-glinistyh-smesej-pgs', 'mnlz-i-obrabotka-mednyh-splavov',
    ],
  },
  {
    id: 'cleaning', title: 'Очистка поверхности',
    slugs: ['drobemetnoe-oborudovanie', 'peskostruynoe-oborudovanie'],
  },
  {
    id: 'shop', title: 'Оснащение и запчасти',
    slugs: [
      'sistemy-ohlazhdeniya', 'kontrolno-izmeritelnye-pribory', 'gruzopodemnye-elektromagnity',
      'zagruzochnye-telezhki-dlya-pechey', 'relsovye-transportnye-elektroplatformy',
      'gazoochistka-i-rukavnye-filtry', 'zapchasti',
    ],
  },
];

const slug = (href: string) => href.match(/^\/products\/([^/?#]+)\/?(?:[?#].*)?$/)?.[1] ?? '';
export const equipmentGroup = (item: CatalogCardItem) => groups.find((g) => g.slugs.includes(slug(item.href)))?.id;
export const htsSection = (items: CatalogCardItem[]) => items.find((item) => slug(item.href) === HTS)?.href;

export function homePhoto(item: CatalogCardItem): CatalogCardItem {
  // В старом поле home-cat-8 дублировалась обложка ЛВМ. Берём снимок из
  // категории стержневых машин, пока в CMS не выбрали новую обложку.
  if (slug(item.href) !== 'sterzhnevye-mashiny' || !/^\/img\/home-cat-8\.jpg(?:\?v=2)?$/.test(item.image ?? '')) return item;
  return {
    ...item,
    image: '/img/sterzh/dvuhpozitsionnaya-vertikalnaya-goryachie-yashchiki.jpg?v=5',
    imageAttrs: undefined,
  };
}

function SymbolIcon({ path }: { path: string }) {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

export function CatalogToolbar({ items }: { items: CatalogCardItem[] }) {
  const kinds = items.map(equipmentGroup);
  const available = groups.map(({ id, title }) => ({
    id, title, count: kinds.filter((kind) => kind === id).length,
  })).filter(({ count }) => count > 0);
  if (available.length < 2) return null;
  const choices = [{ id: 'all', title: 'Все', count: items.length }, ...available];
  return (
    <div className="equip-tools" hidden data-equipment-tools="">
      <div className="equip-tools__groups" role="group" aria-label="Оборудование по назначению">
        {choices.map(({ id, title, count }) => (
          <button key={id} type="button" aria-pressed={id === 'all'} data-equipment-filter={id}>
            {title}<span>{count}</span>
          </button>
        ))}
      </div>
      <label className="equip-tools__select">
        <SymbolIcon path="M3 7h4m4 0h10M3 17h10m4 0h4M7 4v6h4V4H7Zm6 10v6h4v-6h-4Z" />
        <select data-equipment-select="" aria-label="Оборудование по назначению" defaultValue="all">
          {choices.map(({ id, title, count }) => (
            <option key={id} value={id}>{id === 'all' ? 'Всё оборудование' : title} ({count})</option>
          ))}
        </select>
        <SymbolIcon path="m6 9 6 6 6-6" />
      </label>
      <div role="group" aria-label="Вид каталога" className="equip-tools__layout">
        <button type="button" data-equipment-layout="grid" aria-pressed="true" title="Плитка" aria-label="Показать плиткой">
          <SymbolIcon path="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />
        </button>
        <button type="button" data-equipment-layout="rows" aria-pressed="false" title="Список" aria-label="Показать списком">
          <SymbolIcon path="M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12" />
        </button>
      </div>
      <span role="status" className="equip-tools__status" />
    </div>
  );
}
