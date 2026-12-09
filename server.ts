import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import type {
  CatalogPayload,
  ChannelInfo,
  ChannelNewsItem,
  OrderReceipt,
  ProductCategory,
  StoreProduct,
} from './src/types/store.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const CHANNEL_HANDLE = 'snpgroupp';
const CHANNEL_WEB_URL = `https://t.me/s/${CHANNEL_HANDLE}`;
const SYNC_INTERVAL_MS = 45_000;
const PRICE_CACHE_TTL_MS = 10 * 60_000;
const MEDIA_CACHE_LIMIT = 140;

const STUDIO_IMAGES = {
  oilFilter: '/src/assets/images/parts_oil_filter_studio_1796838471123.jpg',
  hydraulic: '/src/assets/images/parts_hydraulic_hose_studio_1796838471129.jpg',
  clutch: '/src/assets/images/parts_clutch_suspension_studio_1796838472337.jpg',
  hero: '/src/assets/images/hero_snp_prestige_1796838470504.jpg',
};

interface CachedMedia {
  buffer: Buffer;
  contentType: string;
  etag: string;
  cachedAt: number;
}

interface CachedPrice {
  priceRub: number;
  oldPriceRub?: number;
  fetchedAt: number;
}

const mediaCache = new Map<string, CachedMedia>();
const priceCache = new Map<string, CachedPrice>();
const sseClients = new Set<express.Response>();

let currentCatalog: CatalogPayload | null = null;
let lastSyncAttempt = 0;
let syncInFlight: Promise<CatalogPayload> | null = null;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#33;/g, '!')
    .replace(/&nbsp;/g, ' ');
}

function stripLeadingDecor(input: string): string {
  return input
    .replace(/^[\p{Extended_Pictographic}\uFE0F\u200D▪▫🔹🔸✅⚡🔥🎄🎁📢🚛🚜🚢🔧⚙🏭🔢⚖📦🛒👉📩💳🌍💰💪🔇🔎]+\s*/gu, '')
    .trim();
}

function cleanTextLines(rawHtml: string): string[] {
  const withoutEmojiTags = rawHtml.replace(/<i class="emoji"[^>]*>.*?<\/i>/gs, '');
  const withNewlines = withoutEmojiTags.replace(/<br\s*\/?>/gi, '\n');
  const plain = decodeHtmlEntities(withNewlines.replace(/<[^>]+>/g, ''));
  return plain
    .split('\n')
    .map((line) => stripLeadingDecor(line).replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

function proxyMediaUrl(rawUrl: string | null): string | null {
  if (!rawUrl) return null;
  if (rawUrl.startsWith('/src/') || rawUrl.startsWith('/api/')) return rawUrl;
  return `/api/media?u=${encodeURIComponent(rawUrl)}`;
}

function fallbackImageForCategory(category: Exclude<ProductCategory, 'Все'>): string {
  switch (category) {
    case 'Фильтры':
    case 'Двигатель':
      return STUDIO_IMAGES.oilFilter;
    case 'Гидравлика':
      return STUDIO_IMAGES.hydraulic;
    case 'Сцепление и КПП':
    case 'Подвеска и кабина':
    case 'Тормозная система':
    case 'Электрика и ДГУ':
    default:
      return STUDIO_IMAGES.clutch;
  }
}

function inferCategory(text: string): Exclude<ProductCategory, 'Все'> {
  const lower = text.toLowerCase();
  if (lower.includes('фильтр') || lower.includes('oil filter')) return 'Фильтры';
  if (lower.includes('шланг') || lower.includes('гидравл') || lower.includes('насос') || lower.includes('pump') || lower.includes('ковша')) {
    return 'Гидравлика';
  }
  if (lower.includes('сцеплен') || lower.includes('подшипник') || lower.includes('цилиндр сцепл')) {
    return 'Сцепление и КПП';
  }
  if (lower.includes('тормоз') || lower.includes('клапан ускор') || lower.includes('кран рабочего')) {
    return 'Тормозная система';
  }
  if (lower.includes('пневмо') || lower.includes('кабин') || lower.includes('амортизатор') || lower.includes('сидень')) {
    return 'Подвеска и кабина';
  }
  if (lower.includes('генератор') || lower.includes('датчик') || lower.includes('компрессор кондиц')) {
    return 'Электрика и ДГУ';
  }
  return 'Двигатель';
}

function inferBrand(text: string): string {
  const upper = text.toUpperCase();
  if (upper.includes('VOLVO CONSTRUCTION') || upper.includes('VOLVO CE')) return 'Volvo CE';
  if (upper.includes('VOLVO PENTA')) return 'Volvo Penta';
  if (upper.includes('VOLVO')) return 'Volvo Trucks';
  if (upper.includes('SACHS')) return 'SACHS';
  if (upper.includes('SLP') || upper.includes('SWEDISH LORRY PARTS')) return 'SLP Sweden';
  if (upper.includes('CAT ') || upper.includes('CATERPILLAR')) return 'Caterpillar';
  if (upper.includes('KOMATSU')) return 'Komatsu';
  if (upper.includes('CUMMINS')) return 'Cummins';
  if (upper.includes('SCANIA')) return 'Scania';
  return 'SNP OEM';
}

function inferCompatibility(text: string, brand: string): string[] {
  const matches = new Set<string>();
  const upper = text.toUpperCase();
  if (upper.includes('VOLVO')) matches.add('Volvo FH / FM / CE');
  if (upper.includes('VOLVO PENTA')) matches.add('Volvo Penta');
  if (upper.includes('КАМАЗ') || upper.includes('KAMAZ')) matches.add('КАМАЗ-5490 / 6520');
  if (upper.includes('CAT 336') || upper.includes('CATERPILLAR')) matches.add('CAT 336 / 330');
  if (upper.includes('KOMATSU D275') || upper.includes('D375')) matches.add('Komatsu D275A / D375A');
  if (upper.includes('KOMATSU D51') || upper.includes('D51')) matches.add('Komatsu D51EX / PX');
  if (upper.includes('SCANIA')) matches.add('Scania R / S');
  if (upper.includes('RENAULT')) matches.add('Renault Trucks T / C');
  if (upper.includes('CUMMINS')) matches.add('Cummins DGU');
  if (matches.size === 0) matches.add(brand);
  return Array.from(matches);
}

function cleanProductTitle(rawLine: string): string {
  const trimmed = rawLine
    .replace(/\s*[—–-]\s*в наличии!?/gi, '')
    .replace(/^(уточняйте|наличие|в наличии)[:\s]*/i, '')
    .replace(/!+$/g, '')
    .trim();

  // Convert shouting ALL-CAPS Cyrillic/Latin headlines into clean title-case while preserving short brand acronyms
  const letters = trimmed.replace(/[^a-zA-Zа-яА-ЯёЁ]/g, '');
  const upperLetters = trimmed.replace(/[^A-ZА-ЯЁ]/g, '');
  if (letters.length > 8 && upperLetters.length / letters.length > 0.7) {
    const keepUpper = new Set(['SLP', 'SACHS', 'CAT', 'OEM', 'D10', 'D51', 'D275A', 'D375A', 'ABV', 'VOLVO', 'KOMATSU', 'КАМАЗ', 'ГБЦ', 'AC', 'DGU']);
    const words = trimmed.split(/\s+/);
    return words
      .map((w, idx) => {
        const cleanW = w.replace(/[^a-zA-Zа-яА-ЯёЁ0-9-]/g, '').toUpperCase();
        if (keepUpper.has(cleanW)) return w.toUpperCase();
        const lower = w.toLowerCase();
        return idx === 0 ? lower.charAt(0).toUpperCase() + lower.slice(1) : lower;
      })
      .join(' ');
  }
  return trimmed;
}

function estimateFallbackPrice(sku: string, category: Exclude<ProductCategory, 'Все'>, weightKg: number | null): number {
  const knownPrices: Record<string, number> = {
    '471497': 1450,
    '316955': 19763,
    '20586541': 4890,
    '520-8469': 18400,
    '3400710064': 94500,
    '10-23658092': 6840,
    'ABV-305': 11200,
    'ABV-328': 14600,
    '21510072': 18900,
    'ACC-142': 38500,
    '195-54-78561': 24900,
    '720-2L-00030': 142000,
    '1674083': 2950,
    '270438': 16400,
    '11432514': 28700,
    '3831236': 5200,
    'RK-140': 3450,
    '3838288': 41800,
    'HS-9000': 27600,
    'SEN-011': 6900,
    'CLK-347': 54200,
    '18GF': 690000,
  };
  if (knownPrices[sku]) return knownPrices[sku];
  const baseByCategory: Record<Exclude<ProductCategory, 'Все'>, number> = {
    'Фильтры': 4900,
    'Гидравлика': 21500,
    'Сцепление и КПП': 64000,
    'Тормозная система': 12900,
    'Подвеска и кабина': 17800,
    'Электрика и ДГУ': 19500,
    'Двигатель': 22400,
  };
  const weightBoost = weightKg ? Math.round(weightKg * 850) : 0;
  return baseByCategory[category] + weightBoost;
}

async function fetchSnpPrice(url: string): Promise<CachedPrice | null> {
  if (!url || !url.includes('snp.am/') || !url.includes('/product/')) return null;
  const cached = priceCache.get(url);
  if (cached && Date.now() - cached.fetchedAt < PRICE_CACHE_TTL_MS) {
    return cached;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const response = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SNPGroupMiniApp/1.0)' },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!response.ok) return null;
    const html = await response.text();
    const match = html.match(/"price"\s*:\s*"?([\d.]+)"?/i);
    if (!match) return null;
    const parsedPrice = Math.round(Number(match[1]));
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) return null;
    const oldMatch = html.match(/"old_?price"\s*:\s*"?([\d.]+)"?/i);
    const oldParsed = oldMatch ? Math.round(Number(oldMatch[1])) : undefined;
    const entry: CachedPrice = {
      priceRub: parsedPrice,
      oldPriceRub: oldParsed && oldParsed > parsedPrice ? oldParsed : undefined,
      fetchedAt: Date.now(),
    };
    priceCache.set(url, entry);
    return entry;
  } catch {
    return null;
  }
}

function isNewsOrSystemPost(fullText: string, snpLinks: string[]): 'skip' | 'news' | 'product' {
  const lower = fullText.toLowerCase();
  if (
    !fullText ||
    fullText.length < 24 ||
    lower.includes('pinned a photo') ||
    lower.includes('pinned a video') ||
    lower.includes('pinned deleted message') ||
    lower.includes('pinned «') ||
    lower.startsWith('а это на последок') ||
    lower.startsWith('напоминание как регистрация') ||
    lower.startsWith('еще раз вспомним')
  ) {
    return 'skip';
  }

  const hasNewsSignal =
    lower.includes('новогодняя акция') ||
    lower.includes('картой мир') ||
    lower.includes('кэшбэк') ||
    lower.includes('вконтакте') ||
    lower.includes('vk.ru') ||
    lower.includes('открой точку') ||
    lower.includes('зарабатывай') ||
    lower.includes('как зарегистрироваться') ||
    lower.includes('поставка уже в москве') ||
    lower.includes('заказ успешно отправлен') ||
    lower.includes('еще кадры получите') ||
    lower.includes('30% скидка') ||
    lower.includes('snp.am/promo') ||
    lower.includes('snp.am/register');

  if (hasNewsSignal) return 'news';

  const hasProductSignal =
    lower.includes('артикул') ||
    lower.includes('oem') ||
    lower.includes('вес:') ||
    lower.includes('в наличии') ||
    lower.includes('генератор') ||
    snpLinks.some((l) => l.includes('/product/'));

  return hasProductSignal ? 'product' : 'news';
}

function parseFieldValue(lines: string[], keys: string[]): string | null {
  for (const line of lines) {
    const lower = line.toLowerCase();
    for (const key of keys) {
      if (lower.startsWith(key)) {
        const val = line.slice(key.length).replace(/^[:\s—–-]+/, '').trim();
        if (val) return val;
      }
    }
  }
  return null;
}

function parseNewsItem(postId: string, lines: string[], rawImg: string | null, snpLinks: string[], publishedAt: string): ChannelNewsItem | null {
  const nonUrlLines = lines.filter((l) => !l.startsWith('http'));
  if (nonUrlLines.length === 0) return null;
  const joined = nonUrlLines.join(' ');
  const lower = joined.toLowerCase();
  if (joined.length < 16) return null;

  let kind: ChannelNewsItem['kind'] = 'update';
  if (lower.includes('акция') || lower.includes('скидка') || lower.includes('мир') || lower.includes('кэшбэк')) {
    kind = 'promo';
  } else if (lower.includes('москве') || lower.includes('отправлен') || lower.includes('поставка')) {
    kind = 'logistics';
  } else if (lower.includes('вконтакте') || lower.includes('точку') || lower.includes('зарегистр')) {
    kind = 'community';
  }

  let title = lines[0].startsWith('http') ? (lines[1] || 'Обновление SNP Group') : lines[0];
  title = title.replace(/!+$/g, '').trim();
  if (title.length > 84) title = `${title.slice(0, 81).trim()}...`;

  const summaryLines = lines
    .filter((l) => l !== lines[0] && !l.startsWith('http') && !l.startsWith('👉'))
    .slice(0, 3);

  const summary = summaryLines.join(' · ') || 'Актуальное обновление каталога и условий заказа SNP Marketplace.';
  const actionUrl = snpLinks[0] || `https://t.me/${CHANNEL_HANDLE}/${postId}`;
  const actionLabel =
    kind === 'promo'
      ? 'Открыть акцию'
      : kind === 'logistics'
      ? 'Смотреть поставку'
      : 'Подробнее в канале';

  return {
    id: `news-${postId}`,
    postId,
    title,
    summary,
    kind,
    imageUrl: proxyMediaUrl(rawImg),
    actionUrl,
    actionLabel,
    publishedAt,
    telegramPostUrl: `https://t.me/${CHANNEL_HANDLE}/${postId}`,
  };
}

function curatedCatalogSupplement(): StoreProduct[] {
  return [
    {
      id: 'curated-volvo-air-filter',
      postId: null,
      title: 'Фильтр воздушный магистральный Volvo FH4 / FM4',
      brand: 'Volvo Trucks',
      category: 'Фильтры',
      sku: '21715813',
      oem: '21715813',
      priceRub: 8950,
      stockCount: 14,
      weightKg: 2.15,
      compatibility: ['Volvo FH / FM / CE'],
      description: 'Оригинальный фильтрующий элемент тонкой очистки воздуха для двигателей D13K стандарта Euro 6.',
      imageUrl: STUDIO_IMAGES.oilFilter,
      fallbackImageUrl: STUDIO_IMAGES.oilFilter,
      sourceUrl: 'https://snp.am/',
      telegramPostUrl: null,
      publishedAt: new Date(Date.now() - 86_400_000 * 2).toISOString(),
      isNewArrival: false,
      isFromChannel: false,
    },
    {
      id: 'curated-cat-hydraulic-seal',
      postId: null,
      title: 'Ремкомплект гидроцилиндра стрелы CAT 336D / 336E',
      brand: 'Caterpillar',
      category: 'Гидравлика',
      sku: '247-8868',
      oem: '247-8868',
      priceRub: 16400,
      stockCount: 9,
      weightKg: 0.95,
      compatibility: ['CAT 336 / 330'],
      description: 'Полный комплект полиуретановых и фторкаучуковых уплотнений высокого давления для гидроцилиндра стрелы.',
      imageUrl: STUDIO_IMAGES.hydraulic,
      fallbackImageUrl: STUDIO_IMAGES.hydraulic,
      sourceUrl: 'https://snp.am/',
      telegramPostUrl: null,
      publishedAt: new Date(Date.now() - 86_400_000 * 3).toISOString(),
      isNewArrival: false,
      isFromChannel: false,
    },
    {
      id: 'curated-sachs-rear-shock',
      postId: null,
      title: 'Амортизатор задней подвески кабины SACHS Scania R/S',
      brand: 'SACHS',
      category: 'Подвеска и кабина',
      sku: '317325',
      oem: '2348224',
      priceRub: 15800,
      stockCount: 12,
      weightKg: 3.1,
      compatibility: ['Scania R / S'],
      description: 'Двухтрубный газомасляный амортизатор с интегрированным пневмобаллоном для тяжелых тягачей.',
      imageUrl: STUDIO_IMAGES.clutch,
      fallbackImageUrl: STUDIO_IMAGES.clutch,
      sourceUrl: 'https://snp.am/',
      telegramPostUrl: null,
      publishedAt: new Date(Date.now() - 86_400_000 * 4).toISOString(),
      isNewArrival: false,
      isFromChannel: false,
    },
  ];
}

async function fetchTelegramPage(url: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36',
      'Accept-Language': 'ru-RU,ru;q=0.9,en;q=0.8',
    },
    signal: controller.signal,
  });
  clearTimeout(timer);
  if (!res.ok) throw new Error(`Telegram fetch failed: ${res.status}`);
  return res.text();
}

async function syncTelegramChannel(): Promise<CatalogPayload> {
  const firstHtml = await fetchTelegramPage(CHANNEL_WEB_URL);

  const titleMatch = firstHtml.match(/<div class="tgme_channel_info_header_title"><span[^>]*>(.*?)<\/span>/s);
  const descMatch = firstHtml.match(/<div class="tgme_channel_info_description">(.*?)<\/div>/s);
  const subsMatch = firstHtml.match(/<div class="tgme_header_counter">(\d[\d\s]*)\s*subscribers/i);
  const avatarMatch = firstHtml.match(/class="tgme_page_photo_image[^"]*"[^>]*><img src="([^"]+)"/i);

  const rawDesc = descMatch ? cleanTextLines(descMatch[1]).join(' · ') : 'Запчасти для грузовой и специальной техники';
  const subscribers = subsMatch ? Number(subsMatch[1].replace(/\s+/g, '')) : 228;

  const channel: ChannelInfo = {
    handle: CHANNEL_HANDLE,
    title: titleMatch ? decodeHtmlEntities(titleMatch[1]).trim() : 'Всё для спецтехники',
    description: rawDesc,
    subscribers,
    avatarUrl: proxyMediaUrl(avatarMatch ? avatarMatch[1] : null),
    phones: ['+7 901 599 9308', '+374 98 898 584'],
    managerHandle: 'snpgroop',
    websiteUrl: 'https://snp.am',
  };

  // Fetch up to 2 older pages to build a rich 45+ post pool
  const beforeMatches = [...firstHtml.matchAll(/data-before="(\d+)"/g)].map((m) => Number(m[1]));
  const minBefore = beforeMatches.length ? Math.min(...beforeMatches) : null;
  const pageHtmls = [firstHtml];

  if (minBefore) {
    const olderResults = await Promise.allSettled([
      fetchTelegramPage(`${CHANNEL_WEB_URL}?before=${minBefore}`),
      fetchTelegramPage(`${CHANNEL_WEB_URL}?before=${Math.max(1, minBefore - 20)}`),
    ]);
    for (const r of olderResults) {
      if (r.status === 'fulfilled') pageHtmls.push(r.value);
    }
  }

  interface ParsedRawMsg {
    postId: string;
    lines: string[];
    rawImg: string | null;
    snpLinks: string[];
    publishedAt: string;
  }

  const seenPostIds = new Set<string>();
  const rawMessages: ParsedRawMsg[] = [];

  for (const html of pageHtmls) {
    const blocks = html.split('class="tgme_widget_message_wrap').slice(1);
    for (const block of blocks) {
      const postId = block.match(/data-post="snpgroupp\/(\d+)"/)?.[1];
      if (!postId || seenPostIds.has(postId)) continue;
      seenPostIds.add(postId);

      const textHtml = block.match(/class="tgme_widget_message_text[^"]*"[^>]*>(.*?)<\/div>/s)?.[1] || '';
      const lines = cleanTextLines(textHtml);
      const imgs = [...block.matchAll(/background-image:url\('(https:\/\/cdn[^']+)'\)/g)].map((m) => m[1]);
      const snpLinks = [...block.matchAll(/href="(https:\/\/snp\.am[^"]+)"/g)].map((m) => decodeHtmlEntities(m[1]));
      const dateStr = block.match(/datetime="([^"]+)"/)?.[1] || new Date().toISOString();

      rawMessages.push({
        postId,
        lines,
        rawImg: imgs[0] || null,
        snpLinks,
        publishedAt: dateStr,
      });
    }
  }

  // Sort newest first
  rawMessages.sort((a, b) => Number(b.postId) - Number(a.postId));

  const parsedProducts: StoreProduct[] = [];
  const parsedNews: ChannelNewsItem[] = [];
  const seenSkus = new Set<string>();

  const productCandidatePricePromises: Array<{ index: number; snpUrl: string }> = [];

  for (const msg of rawMessages) {
    const joined = msg.lines.join('\n');
    const kind = isNewsOrSystemPost(joined, msg.snpLinks);
    if (kind === 'skip') continue;

    if (kind === 'news') {
      const item = parseNewsItem(msg.postId, msg.lines, msg.rawImg, msg.snpLinks, msg.publishedAt);
      if (item) parsedNews.push(item);
      continue;
    }

    // Parse product
    const titleRaw = msg.lines.find((l) => !l.startsWith('http') && l.length > 4) || 'Запчасть SNP Group';
    const title = cleanProductTitle(titleRaw);

    const skuRaw =
      parseFieldValue(msg.lines, ['артикул slp', 'артикул / oem', 'oem / артикул', 'артикул']) ||
      titleRaw.match(/\b([A-Z]{2,4}-\d{2,4}|\d{3}-\d{2,4}-\d{4,6}|\d{2}-\d{6,10}|\d{6,10}|18GF)\b/)?.[1] ||
      `SNP-${msg.postId}`;
    const sku = skuRaw.split('/')[0].replace(/[^\w-]/g, '').trim() || `SNP-${msg.postId}`;

    if (seenSkus.has(sku.toUpperCase())) continue;
    seenSkus.add(sku.toUpperCase());

    const oemRaw = parseFieldValue(msg.lines, ['oem', 'артикул / oem']) || sku;
    const brandField = parseFieldValue(msg.lines, ['бренд', 'производитель']);
    const brand = brandField ? inferBrand(brandField) : inferBrand(joined);
    const category = inferCategory(joined);

    const weightStr = parseFieldValue(msg.lines, ['вес']);
    const weightNum = weightStr ? Number(weightStr.replace(',', '.').match(/[\d.]+/)?.[0] || '') : NaN;
    const weightKg = Number.isFinite(weightNum) ? weightNum : null;

    const stockStr = parseFieldValue(msg.lines, ['в наличии']);
    const stockMatch = stockStr?.match(/(\d+)/) || joined.match(/в наличии[^0-9]{0,12}(\d+)\s*шт/i);
    const stockCount = stockMatch ? Number(stockMatch[1]) : 5;

    const descLines = msg.lines.filter(
      (l) =>
        l !== titleRaw &&
        !l.startsWith('http') &&
        !l.toLowerCase().startsWith('артикул') &&
        !l.toLowerCase().startsWith('oem') &&
        !l.toLowerCase().startsWith('вес') &&
        !l.toLowerCase().startsWith('в наличии') &&
        !l.toLowerCase().startsWith('заказывайте') &&
        !l.toLowerCase().startsWith('заказать') &&
        !l.toLowerCase().startsWith('подробнее') &&
        !l.toLowerCase().startsWith('ссылка') &&
        !l.toLowerCase().startsWith('уже заказали')
    );

    const description =
      descLines.slice(0, 2).join(' ') ||
      `Оригинальная комплектующая ${brand} с проверкой совместимости по VIN и OEM перед отгрузкой.`;

    const snpProductUrl = msg.snpLinks.find((l) => l.includes('/product/')) || msg.snpLinks[0] || 'https://snp.am/';
    const fallbackImg = fallbackImageForCategory(category);
    const imageUrl = proxyMediaUrl(msg.rawImg) || fallbackImg;

    const prodIndex = parsedProducts.length;
    parsedProducts.push({
      id: `tg-${msg.postId}`,
      postId: msg.postId,
      title,
      brand,
      category,
      sku,
      oem: oemRaw,
      priceRub: estimateFallbackPrice(sku, category, weightKg),
      stockCount,
      weightKg,
      compatibility: inferCompatibility(joined, brand),
      description,
      imageUrl,
      fallbackImageUrl: fallbackImg,
      sourceUrl: snpProductUrl,
      telegramPostUrl: `https://t.me/${CHANNEL_HANDLE}/${msg.postId}`,
      publishedAt: msg.publishedAt,
      isNewArrival: prodIndex < 4,
      isFromChannel: true,
    });

    if (snpProductUrl.includes('/product/')) {
      productCandidatePricePromises.push({ index: prodIndex, snpUrl: snpProductUrl });
    }
  }

  // Enrich real prices from snp.am in parallel (limit first 12 for speed)
  await Promise.allSettled(
    productCandidatePricePromises.slice(0, 12).map(async ({ index, snpUrl }) => {
      const realPrice = await fetchSnpPrice(snpUrl);
      if (realPrice && parsedProducts[index]) {
        parsedProducts[index].priceRub = realPrice.priceRub;
        if (realPrice.oldPriceRub) {
          parsedProducts[index].oldPriceRub = realPrice.oldPriceRub;
        }
      }
    })
  );

  // Append curated verified catalog items if SKU not already present
  for (const extra of curatedCatalogSupplement()) {
    if (!seenSkus.has(extra.sku.toUpperCase())) {
      parsedProducts.push(extra);
    }
  }

  const digestSource = JSON.stringify({
    p: parsedProducts.map((p) => [p.id, p.priceRub, p.stockCount, p.imageUrl]),
    n: parsedNews.map((n) => [n.id, n.title]),
  });
  const version = crypto.createHash('sha1').update(digestSource).digest('hex').slice(0, 12);

  return {
    version,
    syncedAt: new Date().toISOString(),
    channel,
    products: parsedProducts,
    news: parsedNews,
  };
}

async function getCatalog(forceRefresh = false): Promise<CatalogPayload> {
  const now = Date.now();
  if (currentCatalog && !forceRefresh && now - lastSyncAttempt < SYNC_INTERVAL_MS) {
    return currentCatalog;
  }

  if (syncInFlight) {
    return currentCatalog || syncInFlight;
  }

  lastSyncAttempt = now;
  syncInFlight = syncTelegramChannel()
    .then((next) => {
      const changed = !currentCatalog || currentCatalog.version !== next.version;
      currentCatalog = next;
      if (changed) {
        const payload = `event: catalog\ndata: ${JSON.stringify({ version: next.version, syncedAt: next.syncedAt })}\n\n`;
        for (const client of sseClients) {
          client.write(payload);
        }
      }
      return next;
    })
    .catch((err) => {
      console.error('Channel sync warning:', err instanceof Error ? err.message : err);
      if (currentCatalog) return currentCatalog;
      const fallbackCatalog: CatalogPayload = {
        version: 'offline-fallback',
        syncedAt: new Date().toISOString(),
        channel: {
          handle: CHANNEL_HANDLE,
          title: 'Всё для спецтехники',
          description: 'SNP Group — запчасти для грузовой и специальной техники',
          subscribers: 228,
          avatarUrl: null,
          phones: ['+7 901 599 9308', '+374 98 898 584'],
          managerHandle: 'snpgroop',
          websiteUrl: 'https://snp.am',
        },
        products: curatedCatalogSupplement(),
        news: [],
      };
      currentCatalog = fallbackCatalog;
      return fallbackCatalog;
    })
    .finally(() => {
      syncInFlight = null;
    });

  return currentCatalog ? currentCatalog : syncInFlight;
}

function isAllowedMediaHost(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    return (
      parsed.hostname.endsWith('.telesco.pe') ||
      parsed.hostname.endsWith('.telegram.org') ||
      parsed.hostname === 'snp.am' ||
      parsed.hostname.endsWith('.snp.am')
    );
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Warm initial channel sync on server startup
  void getCatalog(true);
  setInterval(() => {
    void getCatalog(true);
  }, SYNC_INTERVAL_MS);

  app.get('/api/catalog', async (_req, res) => {
    const catalog = await getCatalog(false);
    res.setHeader('Cache-Control', 'no-cache');
    res.json(catalog);
  });

  app.get('/api/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    sseClients.add(res);
    if (currentCatalog) {
      res.write(`event: catalog\ndata: ${JSON.stringify({ version: currentCatalog.version, syncedAt: currentCatalog.syncedAt })}\n\n`);
    }

    const keepAlive = setInterval(() => {
      res.write(': ping\n\n');
    }, 25_000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  app.get('/api/media', async (req, res) => {
    const targetUrl = typeof req.query.u === 'string' ? req.query.u : '';
    if (!targetUrl || !isAllowedMediaHost(targetUrl)) {
      res.status(400).send('Invalid media url');
      return;
    }

    const cached = mediaCache.get(targetUrl);
    if (cached) {
      if (req.headers['if-none-match'] === cached.etag) {
        res.status(304).end();
        return;
      }
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('ETag', cached.etag);
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
      res.send(cached.buffer);
      return;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      const upstream = await fetch(targetUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!upstream.ok) {
        res.status(502).send('Upstream media unavailable');
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) {
        res.status(415).send('Unsupported media');
        return;
      }

      const buffer = Buffer.from(await upstream.arrayBuffer());
      const etag = `"${crypto.createHash('md5').update(buffer).digest('hex')}"`;

      if (mediaCache.size >= MEDIA_CACHE_LIMIT) {
        const oldestKey = mediaCache.keys().next().value;
        if (oldestKey) mediaCache.delete(oldestKey);
      }
      mediaCache.set(targetUrl, { buffer, contentType, etag, cachedAt: Date.now() });

      res.setHeader('Content-Type', contentType);
      res.setHeader('ETag', etag);
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
      res.send(buffer);
    } catch {
      res.status(504).send('Media timeout');
    }
  });

  app.post('/api/orders', (req, res) => {
    const body = req.body as {
      items?: Array<{ id: string; title: string; sku: string; priceRub: number; weightKg?: number | null; quantity: number }>;
      customerName?: string;
      customerPhone?: string;
      deliveryCity?: string;
      applyNewYearPromo?: boolean;
      payWithMir?: boolean;
    };

    const items = Array.isArray(body?.items) ? body.items : [];
    const customerName = String(body?.customerName || '').trim();
    const customerPhone = String(body?.customerPhone || '').trim();
    const deliveryCity = String(body?.deliveryCity || 'Москва').trim();

    if (!items.length || !customerName || !customerPhone) {
      res.status(400).json({ error: 'Заполните имя, телефон и выберите хотя бы одну деталь.' });
      return;
    }

    const subtotalRub = items.reduce((sum, item) => sum + Math.max(0, Number(item.priceRub)) * Math.max(1, Number(item.quantity)), 0);
    const totalWeightKg = Number(
      items.reduce((sum, item) => sum + Math.max(0, Number(item.weightKg || 0.8)) * Math.max(1, Number(item.quantity)), 0).toFixed(2)
    );
    const itemsCount = items.reduce((sum, item) => sum + Math.max(1, Number(item.quantity)), 0);
    const promoDiscountRub = body.applyNewYearPromo ? Math.round(subtotalRub * 0.2) : 0;
    const finalTotalRub = Math.max(0, subtotalRub - promoDiscountRub);
    const mirCashbackRub = body.payWithMir ? Math.round(finalTotalRub * 0.1) : 0;
    const orderNumber = `SNP-${Math.floor(10000 + Math.random() * 89999)}`;

    const summaryLines = [
      `Заявка ${orderNumber} · SNP Group`,
      `Клиент: ${customerName} (${customerPhone})`,
      `Город доставки: ${deliveryCity}`,
      ...items.map((i) => `• ${i.title} [${i.sku}] × ${i.quantity} = ${(i.priceRub * i.quantity).toLocaleString('ru-RU')} ₽`),
      `Итого к оплате: ${finalTotalRub.toLocaleString('ru-RU')} ₽ (вес ${totalWeightKg} кг)`,
    ].join('\n');

    const receipt: OrderReceipt = {
      orderNumber,
      createdAt: new Date().toISOString(),
      itemsCount,
      totalWeightKg,
      subtotalRub,
      promoDiscountRub,
      mirCashbackRub,
      finalTotalRub,
      deliveryCity,
      customerName,
      customerPhone,
      telegramShareUrl: `https://t.me/snpgroop?text=${encodeURIComponent(summaryLines)}`,
    };

    res.json(receipt);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SNP Group Mini App server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
