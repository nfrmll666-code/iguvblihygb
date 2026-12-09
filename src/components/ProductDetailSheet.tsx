import { useEffect, useState } from 'react';
import { ExternalLink, Minus, Plus, ShieldCheck, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { openExternalUrl, triggerHaptic } from '../hooks/useAdaptiveTheme';
import type { StoreProduct } from '../types/store';
import { ResilientImage } from './ResilientImage';

interface ProductDetailSheetProps {
  product: StoreProduct | null;
  quantityInCart: number;
  onClose: () => void;
  onAdd: (product: StoreProduct, count: number) => void;
  onUpdateQty: (productId: string, nextQty: number) => void;
}

export function ProductDetailSheet({
  product,
  quantityInCart,
  onClose,
  onAdd,
  onUpdateQty,
}: ProductDetailSheetProps) {
  const [draftQty, setDraftQty] = useState(1);

  useEffect(() => {
    setDraftQty(1);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  return (
    <AnimatePresence>
      {product && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={product.title}
            initial={{ y: '100%', opacity: 0.8 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 w-full md:max-w-2xl max-h-[90vh] flex flex-col rounded-t-3xl md:rounded-3xl bg-[#F2F3F5] dark:bg-[#181B20] text-[#101214] dark:text-[#F3F4F6] border-t md:border border-black/[0.08] dark:border-white/[0.1] overflow-hidden shadow-2xl"
          >
            {/* Mobile Drag Handle */}
            <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-black/15 dark:bg-white/20" />
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть"
              className="absolute top-3.5 right-3.5 z-20 min-h-[44px] min-w-[44px] rounded-full bg-white/85 dark:bg-[#101214]/85 backdrop-blur-md flex items-center justify-center text-[#101214] dark:text-[#F3F4F6] border border-black/[0.08] dark:border-white/[0.1] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="overflow-y-auto flex-1">
              <div className="aspect-[16/10] w-full overflow-hidden">
                <ResilientImage
                  src={product.imageUrl}
                  fallbackSrc={product.fallbackImageUrl}
                  alt={product.title}
                  priority
                  className="h-full w-full"
                />
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#545B66] dark:text-[#9CA3AF]">
                    <span className="font-semibold text-[#B86E00] dark:text-[#F5A623]">
                      {product.brand}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{product.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">В наличии {product.stockCount} шт.</span>
                  </div>

                  <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold leading-tight text-balance">
                    {product.title}
                  </h2>

                  <div className="mt-3 flex items-baseline gap-3">
                    <span className="font-mono-num text-2xl font-bold">
                      {product.priceRub.toLocaleString('ru-RU')} ₽
                    </span>
                    {product.oldPriceRub && (
                      <span className="font-mono-num text-sm line-through text-[#545B66] dark:text-[#9CA3AF]">
                        {product.oldPriceRub.toLocaleString('ru-RU')} ₽
                      </span>
                    )}
                  </div>
                </div>

                {/* Technical Specification Matrix */}
                <div className="grid grid-cols-2 gap-3 pt-4 border-t border-black/[0.08] dark:border-white/[0.08] text-sm">
                  <div>
                    <div className="text-xs text-[#545B66] dark:text-[#9CA3AF]">Артикул</div>
                    <div className="font-mono-num font-semibold mt-0.5">{product.sku}</div>
                  </div>
                  <div>
                    <div className="text-xs text-[#545B66] dark:text-[#9CA3AF]">OEM номер</div>
                    <div className="font-mono-num font-semibold mt-0.5">{product.oem}</div>
                  </div>
                  <div>
                    <div className="text-xs text-[#545B66] dark:text-[#9CA3AF]">Вес</div>
                    <div className="font-mono-num font-semibold mt-0.5">
                      {product.weightKg ? `${product.weightKg} кг` : 'Уточняется'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#545B66] dark:text-[#9CA3AF]">Применяемость</div>
                    <div className="font-medium mt-0.5 truncate">
                      {product.compatibility.join(', ')}
                    </div>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-[#545B66] dark:text-[#9CA3AF]">
                  {product.description}
                </p>

                <div className="flex items-start gap-2.5 pt-3 border-t border-black/[0.08] dark:border-white/[0.08] text-xs text-[#545B66] dark:text-[#9CA3AF]">
                  <ShieldCheck className="w-4 h-4 shrink-0 text-[#B86E00] dark:text-[#F5A623] mt-0.5" />
                  <span>
                    Обязательная сверка совместимости по VIN и OEM перед отправкой. Оплата картой МИР даёт 10% кэшбэка.
                  </span>
                </div>

                <div className="flex flex-wrap gap-4 text-xs font-medium">
                  {product.telegramPostUrl && (
                    <button
                      type="button"
                      onClick={() => openExternalUrl(product.telegramPostUrl!)}
                      className="inline-flex items-center gap-1.5 text-[#B86E00] dark:text-[#F5A623] hover:underline cursor-pointer"
                    >
                      <span>Пост в @snpgroupp</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openExternalUrl(product.sourceUrl)}
                    className="inline-flex items-center gap-1.5 text-[#545B66] dark:text-[#9CA3AF] hover:underline cursor-pointer"
                  >
                    <span>Карточка на SNP.am</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Sticky Bottom Purchase Bar */}
            <div className="p-4 sm:px-6 bg-white/95 dark:bg-[#101214]/95 border-t border-black/[0.08] dark:border-white/[0.08] pb-[calc(1rem+env(safe-area-inset-bottom))] flex items-center gap-3 shrink-0">
              {quantityInCart > 0 ? (
                <div className="w-full flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1 bg-[#E6E8EC] dark:bg-[#21262E] rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        onUpdateQty(product.id, quantityInCart - 1);
                      }}
                      className="min-h-[42px] min-w-[42px] rounded-lg flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="font-mono-num w-10 text-center text-sm font-semibold">
                      {quantityInCart}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        onUpdateQty(product.id, quantityInCart + 1);
                      }}
                      className="min-h-[42px] min-w-[42px] rounded-lg flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 min-h-[48px] rounded-xl bg-[#101214] dark:bg-[#F5A623] text-white dark:text-[#101214] text-sm font-semibold cursor-pointer"
                  >
                    Готово · {(product.priceRub * quantityInCart).toLocaleString('ru-RU')} ₽
                  </button>
                </div>
              ) : (
                <div className="w-full flex items-center gap-3">
                  <div className="flex items-center gap-1 bg-[#E6E8EC] dark:bg-[#21262E] rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => setDraftQty((q) => Math.max(1, q - 1))}
                      className="min-h-[42px] min-w-[40px] rounded-lg flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="font-mono-num w-8 text-center text-sm font-semibold">
                      {draftQty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDraftQty((q) => q + 1)}
                      className="min-h-[42px] min-w-[40px] rounded-lg flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      triggerHaptic('success');
                      onAdd(product, draftQty);
                      onClose();
                    }}
                    className="flex-1 min-h-[48px] rounded-xl bg-[#101214] dark:bg-[#F5A623] text-white dark:text-[#101214] text-sm font-semibold cursor-pointer"
                  >
                    Добавить · {(product.priceRub * draftQty).toLocaleString('ru-RU')} ₽
                  </motion.button>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
