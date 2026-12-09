import { Check, Minus, Plus } from 'lucide-react';
import { motion } from 'motion/react';
import { triggerHaptic } from '../hooks/useAdaptiveTheme';
import type { StoreProduct } from '../types/store';
import { ResilientImage } from './ResilientImage';

interface ProductCardProps {
  product: StoreProduct;
  quantityInCart: number;
  onOpen: (product: StoreProduct) => void;
  onAdd: (product: StoreProduct) => void;
  onUpdateQty: (productId: string, nextQty: number) => void;
  index: number;
}

export function ProductCard({
  product,
  quantityInCart,
  onOpen,
  onAdd,
  onUpdateQty,
  index,
}: ProductCardProps) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.25,
        delay: Math.min(index * 0.03, 0.22),
        ease: [0.16, 1, 0.3, 1],
      }}
      whileHover={{ y: -2 }}
      className="group flex flex-col rounded-2xl bg-white dark:bg-[#181B20] border border-black/[0.08] dark:border-white/[0.08] overflow-hidden transition-shadow duration-200 hover:shadow-md dark:hover:shadow-black/50"
    >
      <button
        type="button"
        onClick={() => {
          triggerHaptic('light');
          onOpen(product);
        }}
        className="text-left flex-1 flex flex-col cursor-pointer"
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden">
          <ResilientImage
            src={product.imageUrl}
            fallbackSrc={product.fallbackImageUrl}
            alt={product.title}
            priority={index < 4}
            className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </div>

        <div className="p-3 sm:p-4 flex-1 flex flex-col">
          {/* Clean unboxed inline metadata — Brand · SKU */}
          <div className="flex items-center gap-1.5 text-[11px] text-[#545B66] dark:text-[#9CA3AF] truncate">
            <span className="font-semibold text-[#B86E00] dark:text-[#F5A623] truncate">
              {product.brand}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num truncate">{product.sku}</span>
          </div>

          <h3 className="mt-1 text-[14px] sm:text-[15px] font-semibold leading-snug text-[#101214] dark:text-[#F3F4F6] line-clamp-2 min-h-[2.45rem]">
            {product.title}
          </h3>

          <div className="mt-auto pt-2.5 flex items-baseline justify-between gap-2">
            <div>
              <div className="font-mono-num text-[15px] sm:text-base font-bold text-[#101214] dark:text-[#F3F4F6]">
                {product.priceRub.toLocaleString('ru-RU')} ₽
              </div>
              {product.oldPriceRub && (
                <div className="font-mono-num text-[11px] line-through text-[#545B66] dark:text-[#9CA3AF]">
                  {product.oldPriceRub.toLocaleString('ru-RU')} ₽
                </div>
              )}
            </div>
            <span className="font-mono-num text-[11px] text-[#545B66] dark:text-[#9CA3AF] whitespace-nowrap">
              {product.stockCount} шт.
            </span>
          </div>
        </div>
      </button>

      {/* Tactile Cart Control Bar */}
      <div className="px-3 pb-3 sm:px-4 sm:pb-4 pt-0">
        {quantityInCart === 0 ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              triggerHaptic('medium');
              onAdd(product);
            }}
            className="w-full min-h-[44px] rounded-xl bg-[#101214] dark:bg-[#F5A623] text-white dark:text-[#101214] text-xs font-semibold flex items-center justify-center gap-1.5 hover:opacity-92 transition-opacity cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2.2} />
            <span>В корзину</span>
          </motion.button>
        ) : (
          <div className="w-full min-h-[44px] rounded-xl bg-[#E6E8EC] dark:bg-[#21262E] flex items-center justify-between px-1.5">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              aria-label="Уменьшить количество"
              onClick={() => {
                triggerHaptic('light');
                onUpdateQty(product.id, quantityInCart - 1);
              }}
              className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-[#101214] dark:text-[#F3F4F6] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </motion.button>
            <span className="font-mono-num text-xs font-semibold text-[#B86E00] dark:text-[#F5A623] flex items-center gap-1">
              <Check className="w-3.5 h-3.5" />
              {quantityInCart} шт.
            </span>
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              aria-label="Увеличить количество"
              onClick={() => {
                triggerHaptic('light');
                onUpdateQty(product.id, quantityInCart + 1);
              }}
              className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-[#101214] dark:text-[#F3F4F6] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </motion.button>
          </div>
        )}
      </div>
    </motion.article>
  );
}
