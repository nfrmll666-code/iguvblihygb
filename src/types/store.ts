export type ProductCategory =
  | 'Все'
  | 'Двигатель'
  | 'Фильтры'
  | 'Гидравлика'
  | 'Сцепление и КПП'
  | 'Тормозная система'
  | 'Подвеска и кабина'
  | 'Электрика и ДГУ';

export type MachineProfile = {
  id: string;
  label: string;
  brand: string;
  model: string;
  keywords: string[];
};

export interface StoreProduct {
  id: string;
  postId: string | null;
  title: string;
  brand: string;
  category: Exclude<ProductCategory, 'Все'>;
  sku: string;
  oem: string;
  priceRub: number;
  oldPriceRub?: number;
  stockCount: number;
  weightKg: number | null;
  compatibility: string[];
  description: string;
  imageUrl: string;
  fallbackImageUrl: string;
  sourceUrl: string;
  telegramPostUrl: string | null;
  publishedAt: string;
  isNewArrival: boolean;
  isFromChannel: boolean;
}

export interface ChannelNewsItem {
  id: string;
  postId: string;
  title: string;
  summary: string;
  kind: 'promo' | 'logistics' | 'community' | 'update';
  imageUrl: string | null;
  actionUrl: string;
  actionLabel: string;
  publishedAt: string;
  telegramPostUrl: string;
}

export interface ChannelInfo {
  handle: string;
  title: string;
  description: string;
  subscribers: number;
  avatarUrl: string | null;
  phones: string[];
  managerHandle: string;
  websiteUrl: string;
}

export interface CatalogPayload {
  version: string;
  syncedAt: string;
  channel: ChannelInfo;
  products: StoreProduct[];
  news: ChannelNewsItem[];
}

export interface CartItem {
  product: StoreProduct;
  quantity: number;
}

export interface OrderReceipt {
  orderNumber: string;
  createdAt: string;
  itemsCount: number;
  totalWeightKg: number;
  subtotalRub: number;
  promoDiscountRub: number;
  mirCashbackRub: number;
  finalTotalRub: number;
  deliveryCity: string;
  customerName: string;
  customerPhone: string;
  telegramShareUrl: string;
}
