import { useMemo, useState } from 'react';
import { CheckCircle2, Minus, Plus, Send, ShoppingBag, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { openExternalUrl, triggerHaptic } from '../hooks/useAdaptiveTheme';
import type { CartItem, OrderReceipt } from '../types/store';
import { ResilientImage } from './ResilientImage';

interface CartViewProps {
  items: CartItem[];
  onUpdateQty: (productId: string, nextQty: number) => void;
  onClearCart: () => void;
  onGoToCatalog: () => void;
}

export function CartView({
  items,
  onUpdateQty,
  onClearCart,
  onGoToCatalog,
}: CartViewProps) {
  const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user;
  const defaultName = [tgUser?.first_name, tgUser?.last_name].filter(Boolean).join(' ');

  const [customerName, setCustomerName] = useState(defaultName);
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryCity, setDeliveryCity] = useState('Москва');
  const [applyNewYearPromo, setApplyNewYearPromo] = useState(true);
  const [payWithMir, setPayWithMir] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);

  const totals = useMemo(() => {
    const subtotal = items.reduce((s, i) => s + i.product.priceRub * i.quantity, 0);
    const weight = items.reduce((s, i) => s + (i.product.weightKg || 0.8) * i.quantity, 0);
    const promoDiscount = applyNewYearPromo ? Math.round(subtotal * 0.2) : 0;
    const finalTotal = Math.max(0, subtotal - promoDiscount);
    const mirCashback = payWithMir ? Math.round(finalTotal * 0.1) : 0;
    return {
      subtotal,
      weight: Number(weight.toFixed(2)),
      promoDiscount,
      finalTotal,
      mirCashback,
    };
  }, [items, applyNewYearPromo, payWithMir]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({
            id: i.product.id,
            title: i.product.title,
            sku: i.product.sku,
            priceRub: i.product.priceRub,
            weightKg: i.product.weightKg,
            quantity: i.quantity,
          })),
          customerName,
          customerPhone,
          deliveryCity,
          applyNewYearPromo,
          payWithMir,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Ошибка при оформлении заказа');
      }
      triggerHaptic('success');
      setReceipt(data as OrderReceipt);
      onClearCart();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка оформления');
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-xl mx-auto rounded-3xl bg-white dark:bg-[#181B20] border border-black/[0.08] dark:border-white/[0.08] p-6 sm:p-8 space-y-5"
      >
        <div className="flex items-center gap-3">
          <CheckCircle2 className="w-8 h-8 text-[#B86E00] dark:text-[#F5A623] shrink-0" />
          <div>
            <div className="font-mono-num text-xs text-[#545B66] dark:text-[#9CA3AF]">
              Заявка {receipt.orderNumber}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold">
              Заказ передан менеджеру
            </h1>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 py-4 border-y border-black/[0.08] dark:border-white/[0.08] text-sm">
          <div>
            <div className="text-xs text-[#545B66] dark:text-[#9CA3AF]">К оплате</div>
            <div className="font-mono-num font-semibold mt-0.5">
              {receipt.finalTotalRub.toLocaleString('ru-RU')} ₽
            </div>
          </div>
          <div>
            <div className="text-xs text-[#545B66] dark:text-[#9CA3AF]">Масса груза</div>
            <div className="font-mono-num font-semibold mt-0.5">{receipt.totalWeightKg} кг</div>
          </div>
          <div>
            <div className="text-xs text-[#545B66] dark:text-[#9CA3AF]">Получатель</div>
            <div className="font-medium mt-0.5">{receipt.customerName}</div>
          </div>
          <div>
            <div className="text-xs text-[#545B66] dark:text-[#9CA3AF]">Город доставки</div>
            <div className="font-medium mt-0.5">{receipt.deliveryCity}</div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => openExternalUrl(receipt.telegramShareUrl)}
            className="flex-1 min-h-[48px] rounded-xl bg-[#101214] dark:bg-[#F5A623] text-white dark:text-[#101214] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Отправить смету в @snpgroop</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setReceipt(null);
              onGoToCatalog();
            }}
            className="min-h-[48px] px-5 rounded-xl bg-[#E6E8EC] dark:bg-[#21262E] text-sm font-semibold cursor-pointer"
          >
            В каталог
          </button>
        </div>
      </motion.div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-lg mx-auto rounded-3xl bg-white dark:bg-[#181B20] border border-black/[0.08] dark:border-white/[0.08] p-8 text-center space-y-4">
        <ShoppingBag className="w-10 h-10 mx-auto text-[#545B66] dark:text-[#9CA3AF] opacity-60" strokeWidth={1.5} />
        <h1 className="font-display text-2xl font-bold">Корзина пока пуста</h1>
        <p className="text-sm text-[#545B66] dark:text-[#9CA3AF]">
          Выберите нужные комплектующие в каталоге или подберите сразу несколько артикулов в разделе «Подбор».
        </p>
        <button
          type="button"
          onClick={onGoToCatalog}
          className="min-h-[46px] px-6 rounded-xl bg-[#101214] dark:bg-[#F5A623] text-white dark:text-[#101214] text-sm font-semibold cursor-pointer"
        >
          Перейти в каталог
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-3">
        <h1 className="font-display text-3xl font-bold mb-4">Корзина заказа</h1>

        {items.map((item) => (
          <div
            key={item.product.id}
            className="rounded-2xl bg-white dark:bg-[#181B20] border border-black/[0.08] dark:border-white/[0.08] p-3.5 flex gap-3.5 items-center"
          >
            <div className="w-20 h-16 rounded-xl overflow-hidden shrink-0">
              <ResilientImage
                src={item.product.imageUrl}
                fallbackSrc={item.product.fallbackImageUrl}
                alt={item.product.title}
                className="h-full w-full"
              />
            </div>

            <div className="flex-1 min-w-0">
              <div className="text-xs text-[#545B66] dark:text-[#9CA3AF] font-mono-num truncate">
                {item.product.brand} · {item.product.sku}
              </div>
              <div className="text-sm font-semibold truncate">{item.product.title}</div>
              <div className="mt-1 font-mono-num text-sm font-semibold">
                {(item.product.priceRub * item.quantity).toLocaleString('ru-RU')} ₽
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                aria-label="Уменьшить"
                onClick={() => {
                  triggerHaptic('light');
                  onUpdateQty(item.product.id, item.quantity - 1);
                }}
                className="min-h-[38px] min-w-[38px] rounded-lg bg-[#E6E8EC] dark:bg-[#21262E] flex items-center justify-center cursor-pointer"
              >
                {item.quantity === 1 ? <Trash2 className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
              </button>
              <span className="font-mono-num w-7 text-center text-sm font-semibold">
                {item.quantity}
              </span>
              <button
                type="button"
                aria-label="Увеличить"
                onClick={() => {
                  triggerHaptic('light');
                  onUpdateQty(item.product.id, item.quantity + 1);
                }}
                className="min-h-[38px] min-w-[38px] rounded-lg bg-[#E6E8EC] dark:bg-[#21262E] flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#181B20] border border-black/[0.08] dark:border-white/[0.08] p-5 space-y-5"
      >
        <h2 className="text-lg font-semibold">Оформление заявки</h2>

        <div className="space-y-2.5 text-sm">
          <label className="flex items-center justify-between gap-3 cursor-pointer select-none">
            <span>Новогодняя акция (−20%)</span>
            <input
              type="checkbox"
              checked={applyNewYearPromo}
              onChange={(e) => setApplyNewYearPromo(e.target.checked)}
              className="w-5 h-5 accent-[#101214] dark:accent-[#F5A623]"
            />
          </label>
          <label className="flex items-center justify-between gap-3 cursor-pointer select-none">
            <span>Оплата картой МИР (+10% кэшбэк)</span>
            <input
              type="checkbox"
              checked={payWithMir}
              onChange={(e) => setPayWithMir(e.target.checked)}
              className="w-5 h-5 accent-[#101214] dark:accent-[#F5A623]"
            />
          </label>
        </div>

        <div className="space-y-1.5 py-3.5 border-y border-black/[0.08] dark:border-white/[0.08] text-sm">
          <div className="flex justify-between text-[#545B66] dark:text-[#9CA3AF]">
            <span>Сумма товаров</span>
            <span className="font-mono-num">{totals.subtotal.toLocaleString('ru-RU')} ₽</span>
          </div>
          {totals.promoDiscount > 0 && (
            <div className="flex justify-between text-[#B86E00] dark:text-[#F5A623]">
              <span>Скидка по акции 20%</span>
              <span className="font-mono-num">−{totals.promoDiscount.toLocaleString('ru-RU')} ₽</span>
            </div>
          )}
          <div className="flex justify-between text-[#545B66] dark:text-[#9CA3AF]">
            <span>Расчётный вес отгрузки</span>
            <span className="font-mono-num">{totals.weight} кг</span>
          </div>
          {totals.mirCashback > 0 && (
            <div className="flex justify-between text-[#B86E00] dark:text-[#F5A623]">
              <span>Кэшбэк картой МИР</span>
              <span className="font-mono-num">+{totals.mirCashback.toLocaleString('ru-RU')} ₽</span>
            </div>
          )}
          <div className="flex justify-between pt-2 text-base font-semibold">
            <span>Итого к оплате</span>
            <span className="font-mono-num">{totals.finalTotal.toLocaleString('ru-RU')} ₽</span>
          </div>
        </div>

        <div className="space-y-3">
          <input
            type="text"
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Ваше имя или компания"
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F2F3F5] dark:bg-[#101214] border border-black/[0.09] dark:border-white/[0.1] text-sm focus:outline-none focus:ring-2 focus:ring-[#D98200] dark:focus:ring-[#F5A623]"
          />
          <input
            type="tel"
            required
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder="Телефон (+7 ...)"
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F2F3F5] dark:bg-[#101214] border border-black/[0.09] dark:border-white/[0.1] text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-[#D98200] dark:focus:ring-[#F5A623]"
          />
          <input
            type="text"
            required
            value={deliveryCity}
            onChange={(e) => setDeliveryCity(e.target.value)}
            placeholder="Город доставки"
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F2F3F5] dark:bg-[#101214] border border-black/[0.09] dark:border-white/[0.1] text-sm focus:outline-none focus:ring-2 focus:ring-[#D98200] dark:focus:ring-[#F5A623]"
          />
        </div>

        {error && (
          <div className="text-xs text-red-600 dark:text-red-400">{error}</div>
        )}

        <motion.button
          type="submit"
          disabled={submitting}
          whileTap={{ scale: 0.98 }}
          className="w-full min-h-[48px] rounded-xl bg-[#101214] dark:bg-[#F5A623] text-white dark:text-[#101214] text-sm font-semibold disabled:opacity-60 cursor-pointer"
        >
          {submitting ? 'Оформляем заявку...' : 'Подтвердить заказ'}
        </motion.button>
      </form>
    </div>
  );
}
