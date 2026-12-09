import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { BottomNav } from './components/BottomNav';
import { CartView } from './components/CartView';
import { FleetMatcherView } from './components/FleetMatcherView';
import { NewsFeedView } from './components/NewsFeedView';
import { ProductCard } from './components/ProductCard';
import { ProductDetailSheet } from './components/ProductDetailSheet';
import { ResilientImage } from './components/ResilientImage';
import { TopBar, type AppTab } from './components/TopBar';
import { openExternalUrl, triggerHaptic, useAdaptiveTheme } from './hooks/useAdaptiveTheme';
import { useTelegramCatalog } from './hooks/useTelegramCatalog';
import type { CartItem, ProductCategory, StoreProduct } from './types/store';

const HERO_IMAGE = '/src/assets/images/hero_snp_prestige_1796838470504.jpg';
const CART_STORAGE_KEY = 'snp_group_cart_v1';

const CATEGORIES: ProductCategory[] = [
  'Все',
  'Фильтры',
  'Гидравлика',
  'Двигатель',
  'Сцепление и КПП',
  'Тормозная система',
  'Подвеска и кабина',
  'Электрика и ДГУ',
];

export default function App() {
  useAdaptiveTheme();
  const { catalog, loading, error } = useTelegramCatalog();

  const [activeTab, setActiveTab] = useState<AppTab>('catalog');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory>('Все');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeProduct, setActiveProduct] = useState<StoreProduct | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage restrictions
    }
  }, [cart]);

  const products = catalog?.products ?? [];
  const news = catalog?.news ?? [];
  const channel = catalog?.channel;

  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of cart) {
      map.set(entry.product.id, entry.quantity);
    }
    return map;
  }, [cart]);

  const totalCartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== 'Все' && p.category !== selectedCategory) return false;
      if (!query) return true;
      const hay = `${p.title} ${p.brand} ${p.sku} ${p.oem} ${p.category} ${p.compatibility.join(' ')}`.toLowerCase();
      return hay.includes(query);
    });
  }, [products, selectedCategory, searchQuery]);

  const addToCart = (product: StoreProduct, count = 1) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + count } : i
        );
      }
      return [...prev, { product, quantity: count }];
    });
  };

  const addBatchToCart = (items: StoreProduct[]) => {
    setCart((prev) => {
      const next = [...prev];
      for (const prod of items) {
        const idx = next.findIndex((i) => i.product.id === prod.id);
        if (idx >= 0) {
          next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        } else {
          next.push({ product: prod, quantity: 1 });
        }
      }
      return next;
    });
  };

  const updateCartQty = (productId: string, nextQty: number) => {
    setCart((prev) => {
      if (nextQty <= 0) {
        return prev.filter((i) => i.product.id !== productId);
      }
      return prev.map((i) => (i.product.id === productId ? { ...i, quantity: nextQty } : i));
    });
  };

  return (
    <div className="relative min-h-screen flex flex-col text-[#101214] dark:text-[#F3F4F6]">
      <AmbientBackdrop />

      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        cartCount={totalCartCount}
        newsCount={news.length}
        managerHandle={channel?.managerHandle ?? 'snpgroop'}
        avatarUrl={channel?.avatarUrl}
      />

      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 md:px-6 pt-4 sm:pt-6 pb-24 md:pb-12">
        <AnimatePresence mode="wait">
          {activeTab === 'catalog' && (
            <motion.div
              key="catalog"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-6 sm:space-y-8"
            >
              {/* Industrial Hero Showcase */}
              <section className="rounded-3xl bg-white dark:bg-[#181B20] border border-black/[0.08] dark:border-white/[0.08] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-6 p-5 sm:p-8 flex flex-col justify-between gap-5">
                  <div>
                    <div className="text-xs font-semibold text-[#B86E00] dark:text-[#F5A623]">
                      {channel?.title || 'Всё для спецтехники'} · @{channel?.handle || 'snpgroupp'}
                    </div>
                    <h1 className="mt-2 font-display text-3xl sm:text-4xl lg:text-[40px] font-bold leading-[1.08] tracking-tight text-balance">
                      Запчасти для грузовой и спецтехники
                    </h1>
                    <p className="mt-3 text-sm text-[#545B66] dark:text-[#9CA3AF] leading-relaxed max-w-lg">
                      Более 30 000 артикулов Volvo, Caterpillar, Komatsu, SACHS и SLP с проверкой совместимости по VIN и OEM перед отправкой.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => {
                        triggerHaptic('light');
                        setActiveTab('matcher');
                      }}
                      className="min-h-[46px] px-5 rounded-xl bg-[#101214] dark:bg-[#F5A623] text-white dark:text-[#101214] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-4 h-4" />
                      <span>Подобрать по технике</span>
                      <ArrowRight className="w-4 h-4" />
                    </motion.button>

                    {news.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setActiveTab('news');
                        }}
                        className="min-h-[46px] px-4 rounded-xl bg-[#E6E8EC] dark:bg-[#21262E] text-xs sm:text-sm font-medium cursor-pointer"
                      >
                        Акции и поставки ({news.length})
                      </button>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-6 min-h-[200px] sm:min-h-[260px] lg:h-full">
                  <ResilientImage
                    src={HERO_IMAGE}
                    alt="SNP Group — запчасти для грузовой и строительной техники"
                    priority
                    className="h-full w-full"
                  />
                </div>
              </section>

              {/* Search & Category Filter Rail */}
              <section className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#545B66] dark:text-[#9CA3AF]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Поиск по артикулу, OEM или детали (например: 471497, Volvo, SACHS)..."
                    className="w-full min-h-[46px] pl-10 pr-10 rounded-xl bg-white dark:bg-[#181B20] border border-black/[0.08] dark:border-white/[0.09] text-sm focus:outline-none focus:ring-2 focus:ring-[#D98200] dark:focus:ring-[#F5A623]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      aria-label="Очистить поиск"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-[#545B66] dark:text-[#9CA3AF] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                  {CATEGORIES.map((category) => {
                    const active = selectedCategory === category;
                    return (
                      <button
                        key={category}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setSelectedCategory(category);
                        }}
                        className={`relative min-h-[40px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'text-white dark:text-[#101214]'
                            : 'bg-white/85 dark:bg-[#181B20]/85 text-[#545B66] dark:text-[#9CA3AF] border border-black/[0.08] dark:border-white/[0.08]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="activeCategoryChip"
                            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                            className="absolute inset-0 rounded-xl bg-[#101214] dark:bg-[#F5A623]"
                          />
                        )}
                        <span className="relative z-10">{category}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Product Grid */}
              <section>
                {loading && products.length === 0 ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <div
                        key={i}
                        className="rounded-2xl bg-white dark:bg-[#181B20] border border-black/[0.07] dark:border-white/[0.07] overflow-hidden"
                      >
                        <div className="aspect-[4/3] bg-[#E6E8EC] dark:bg-[#21262E]" />
                        <div className="p-3.5 space-y-2.5">
                          <div className="h-3 w-2/3 rounded bg-black/[0.06] dark:bg-white/[0.07]" />
                          <div className="h-4 w-full rounded bg-black/[0.08] dark:bg-white/[0.09]" />
                          <div className="h-10 w-full rounded-xl bg-black/[0.05] dark:bg-white/[0.06]" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : error && products.length === 0 ? (
                  <div className="rounded-2xl bg-white dark:bg-[#181B20] border border-black/[0.08] dark:border-white/[0.08] p-8 text-center text-sm text-[#545B66] dark:text-[#9CA3AF]">
                    {error}
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className="rounded-2xl bg-white dark:bg-[#181B20] border border-black/[0.08] dark:border-white/[0.08] p-8 text-center space-y-3">
                    <div className="text-sm font-medium">По вашему запросу ничего не найдено</div>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedCategory('Все');
                      }}
                      className="min-h-[42px] px-4 rounded-xl bg-[#E6E8EC] dark:bg-[#21262E] text-xs font-semibold cursor-pointer"
                    >
                      Сбросить фильтры
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
                    {filteredProducts.map((product, index) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        index={index}
                        quantityInCart={cartQtyMap.get(product.id) ?? 0}
                        onOpen={setActiveProduct}
                        onAdd={(p) => addToCart(p, 1)}
                        onUpdateQty={updateCartQty}
                      />
                    ))}
                  </div>
                )}
              </section>
            </motion.div>
          )}

          {activeTab === 'matcher' && (
            <motion.div
              key="matcher"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              <FleetMatcherView
                products={products}
                onOpenProduct={setActiveProduct}
                onAddBatchToCart={addBatchToCart}
              />
            </motion.div>
          )}

          {activeTab === 'news' && (
            <motion.div
              key="news"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              <NewsFeedView
                news={news}
                channelHandle={channel?.handle ?? 'snpgroupp'}
              />
            </motion.div>
          )}

          {activeTab === 'cart' && (
            <motion.div
              key="cart"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              <CartView
                items={cart}
                onUpdateQty={updateCartQty}
                onClearCart={() => setCart([])}
                onGoToCatalog={() => setActiveTab('catalog')}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quiet Industrial Footer */}
        <footer className="mt-12 pt-6 border-t border-black/[0.08] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-4 text-xs text-[#545B66] dark:text-[#9CA3AF]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-display text-sm font-bold text-[#101214] dark:text-[#F3F4F6]">
              SNP Group
            </span>
            <span aria-hidden="true">·</span>
            <a href="tel:+79015999308" className="font-mono-num hover:underline">
              +7 901 599 9308
            </a>
            <span aria-hidden="true">·</span>
            <a href="tel:+37498898584" className="font-mono-num hover:underline">
              +374 98 898 584
            </a>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => openExternalUrl(`https://t.me/${channel?.handle ?? 'snpgroupp'}`)}
              className="hover:underline cursor-pointer"
            >
              Канал @{channel?.handle ?? 'snpgroupp'}
            </button>
            <button
              type="button"
              onClick={() => openExternalUrl(channel?.websiteUrl ?? 'https://snp.am')}
              className="hover:underline cursor-pointer"
            >
              snp.am
            </button>
          </div>
        </footer>
      </main>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        cartCount={totalCartCount}
        newsCount={news.length}
      />

      <ProductDetailSheet
        product={activeProduct}
        quantityInCart={activeProduct ? (cartQtyMap.get(activeProduct.id) ?? 0) : 0}
        onClose={() => setActiveProduct(null)}
        onAdd={(p, count) => addToCart(p, count)}
        onUpdateQty={updateCartQty}
      />
    </div>
  );
}
