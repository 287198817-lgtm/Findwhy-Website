import { payloadFetch } from './client';
import { mapSeries, type PayloadSeries } from './series';

interface ExhibitionSummary {
  slug: string;
  title_zh: string;
  title_en: string;
  year: number;
  location_zh?: string | null;
  location_en?: string | null;
}
interface CollectionResponse<T> {
  docs: T[];
  nextPage: number | null;
}

const published = { 'where[draft][equals]': 'false' };

export async function getExhibitions() {
  const exhibitions: ExhibitionSummary[] = [];
  let page: number | null = 1;

  while (page !== null) {
    const params = new URLSearchParams({
      ...published,
      depth: '0',
      sort: 'order,-year,slug',
      limit: '100',
      page: String(page),
      'select[slug]': 'true',
      'select[title_zh]': 'true',
      'select[title_en]': 'true',
      'select[year]': 'true',
      'select[location_zh]': 'true',
      'select[location_en]': 'true',
    });
    const result: CollectionResponse<ExhibitionSummary> =
      await payloadFetch(`/api/exhibitions?${params}`);
    exhibitions.push(...result.docs);
    page = result.nextPage;
  }

  return exhibitions.map((item) => ({
    href: `/exhibitions/${encodeURIComponent(item.slug)}`,
    zh: [item.year, item.title_zh, item.location_zh || item.location_en].filter(Boolean).join(' · '),
    en: [item.year, item.title_en, item.location_en || item.location_zh].filter(Boolean).join(' · '),
  }));
}

export async function getExhibitionBySlug(slug: string) {
  const params = new URLSearchParams({
    ...published, depth: '2', limit: '1', 'where[slug][equals]': slug,
  });
  const { docs } = await payloadFetch<CollectionResponse<PayloadSeries & ExhibitionSummary>>(
    `/api/exhibitions?${params}`,
  );
  const item = docs[0];
  return item ? { ...mapSeries(item), locationZh: item.location_zh, locationEn: item.location_en } : null;
}
