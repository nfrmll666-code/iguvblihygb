import { useMemo, useState } from 'react';
import { Check, Layers, Plus, Search, Truck } from 'lucide-react';
import { motion } from 'motion/react';
import { triggerHaptic } from '../hooks/useAdaptiveTheme';
import type { MachineProfile, StoreProduct } from '../types/store';

const FLEET_PROFILES: MachineProfile[] = [
  { id: 'volvo-fh', label: 'Volvo FH / FM', brand: 'Volvo Trucks', model: 'Тягачи FH / FM', keywords: ['volvo', 'slp', 'sachs'] },
  { id: 'volvo-ce', label: 'Volvo CE', brand: 'Volvo Construction', model: 'Экскаваторы EC / Погрузчики', keywords: ['volvo', '10-23658092', '11432514', 'd10'] },
  { id: 'cat-336', label: 'CAT 336 / 330', brand: 'Caterpillar', model: 'Экскаваторы CAT', keywords: ['cat', '520-8469', '247-8868'] },
  { id: 'komatsu', label: 'Komatsu D275 / D51', brand: 'Komatsu', model: 'Бульдозеры Komatsu', keywords: ['komatsu', '195-54-78561', '720-2l'] },
  { id: 'kamaz', label: 'КАМАЗ-5490 / 6520', brand: 'КАМАЗ', model: 'Магистральные и самосвалы', keywords: ['камаз', '316955', 'sachs'] },
  { id: 'scania', label: 'Scania / Renault', brand: 'Scania & Renault', model: 'Европейские тягачи', keywords: ['scania', 'renault', 'abv-328', '3400710064'] },
];

const FLEET_STORAGE_KEY = 'snp_fleet_garage_v1';

interface FleetMatcherViewProps {
  products: StoreProduct[];
  onOpenProduct: (product: StoreProduct) => void;
  onAddBatchToCart: (items: StoreProduct[]) => void;
}

export function FleetMatcherView({
  products,
  onOpenProduct,
  onAddBatchToCart,
}: FleetMatcherViewProps) {
  const [selectedMachines, setSelectedMachines] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(FLEET_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : ['volvo-fh'];
    } catch {
      return ['volvo-fh'];
    }
  });
  const [oemQuery, setOemQuery] = useState('');
  const [batchAdded, setBatchAdded] = useState(false);

  const toggleMachine = (id: string) => {
    triggerHaptic('light');
    setSelectedMachines((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem(FLEET_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  };

  const fleetMatchedProducts = useMemo(() => {
    if (selectedMachines.length === 0) return products;
    const activeKeywords = FLEET_PROFILES.filter((m) => selectedMachines.includes(m.id)).flatMap((m) => m.keywords);
    return products.filter((p) => {
      const haystack = `${p.title} ${p.brand} ${p.sku} ${p.oem} ${p.compatibility.join(' ')}`.toLowerCase();
      return activeKeywords.some((kw) => haystack.includes(kw));
    });
  }, [products, selectedMachines]);

  const batchMatchedProducts = useMemo(() => {
    const tokens = oemQuery
      .split(/[\s,;]+/)
      .map((t) => t.trim().toLowerCase())
      .filter((t) => t.length >= 3);
    if (tokens.length === 0) return [];
    return products.filter((p) => {
      const haystack = `${p.sku} ${p.oem} ${p.title} ${p.brand}`.toLowerCase();
      return tokens.some((tok) => haystack.includes(tok));
    });
  }, [oemQuery, products]);

  const batchSummary = useMemo(() => {
    const totalRub = batchMatchedProducts.reduce((s, p) => s + p.priceRub, 0);
    const totalWeight = batchMatchedProducts.reduce((s, p) => s + (p.weightKg || 0.8), 0);
    return { totalRub, totalWeight: Number(totalWeight.toFixed(2)) };
  }, [batchMatchedProducts]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
          Гараж техники и OEM-подбор
        </h1>
        <p className="mt-1.5 text-sm text-[#545B66] dark:text-[#9CA3AF] max-w-2xl">
          Отметьте технику вашего автопарка или введите сразу несколько артикулов через запятую для моментального расчёта сметы и веса груза.
        </p>
      </div>

      {/* Section 1: Fleet Garage */}
      <section className="rounded-2xl bg-white dark:bg-[#181B20] border border-black/[0.08] dark:border-white/[0.08] p-4 sm:p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-[#B86E00] dark:text-[#F5A623]" />
            <h2 className="text-base font-semibold">Мой автопарк</h2>
          </div>
          <span className="font-mono-num text-xs text-[#545B66] dark:text-[#9CA3AF]">
            Подходит деталей: {fleetMatchedProducts.length}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {FLEET_PROFILES.map((machine) => {
            const active = selectedMachines.includes(machine.id);
            return (
              <motion.button
                key={machine.id}
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => toggleMachine(machine.id)}
                className={`min-h-[54px] text-left px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                  active
                    ? 'bg-[#101214] dark:bg-[#F5A623] text-white dark:text-[#101214] border-transparent'
                    : 'bg-[#F2F3F5] dark:bg-[#101214] text-[#101214] dark:text-[#F3F4F6] border-black/[0.08] dark:border-white/[0.08]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{machine.label}</div>
                  <div
                    className={`text-[11px] truncate ${
                      active ? 'opacity-80' : 'text-[#545B66] dark:text-[#9CA3AF]'
                    }`}
                  >
                    {machine.model}
                  </div>
                </div>
                {active && <Check className="w-4 h-4 shrink-0" />}
              </motion.button>
            );
          })}
        </div>

        <div className="mt-5 divide-y divide-black/[0.06] dark:divide-white/[0.06]">
          {fleetMatchedProducts.slice(0, 6).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onOpenProduct(item);
              }}
              className="w-full min-h-[56px] py-3 flex items-center justify-between gap-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium truncate">{item.title}</div>
                <div className="text-xs text-[#545B66] dark:text-[#9CA3AF] font-mono-num">
                  {item.brand} · {item.sku} · {item.stockCount} шт.
                </div>
              </div>
              <div className="font-mono-num text-sm font-semibold whitespace-nowrap">
                {item.priceRub.toLocaleString('ru-RU')} ₽
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Section 2: Multi-OEM Batch RFQ Builder */}
      <section className="rounded-2xl bg-white dark:bg-[#181B20] border border-black/[0.08] dark:border-white/[0.08] p-4 sm:p-6">
        <div className="flex items-center gap-2 mb-3">
          <Layers className="w-4 h-4 text-[#B86E00] dark:text-[#F5A623]" />
          <h2 className="text-base font-semibold">Пакетный подбор по OEM и расчёт веса</h2>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#545B66] dark:text-[#9CA3AF]" />
          <input
            type="text"
            value={oemQuery}
            onChange={(e) => {
              setOemQuery(e.target.value);
              setBatchAdded(false);
            }}
            placeholder="Например: 471497, 316955, 520-8469"
            className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-[#F2F3F5] dark:bg-[#101214] border border-black/[0.09] dark:border-white/[0.1] text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-[#D98200] dark:focus:ring-[#F5A623]"
          />
        </div>

        <div className="mt-2.5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setOemQuery('471497, 316955, 10-23658092');
              setBatchAdded(false);
            }}
            className="text-xs px-3 py-1.5 rounded-lg bg-[#E6E8EC] dark:bg-[#21262E] text-[#101214] dark:text-[#F3F4F6] hover:opacity-85 cursor-pointer"
          >
            Пример: ТО Volvo + КАМАЗ
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setOemQuery('520-8469, 3400710064');
              setBatchAdded(false);
            }}
            className="text-xs px-3 py-1.5 rounded-lg bg-[#E6E8EC] dark:bg-[#21262E] text-[#101214] dark:text-[#F3F4F6] hover:opacity-85 cursor-pointer"
          >
            Пример: CAT + Сцепление SACHS
          </button>
        </div>

        {batchMatchedProducts.length > 0 && (
          <div className="mt-5 pt-4 border-t border-black/[0.08] dark:border-white/[0.08] space-y-4">
            <div className="space-y-2">
              {batchMatchedProducts.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{p.title}</div>
                    <div className="font-mono-num text-xs text-[#545B66] dark:text-[#9CA3AF]">
                      OEM {p.oem} · {p.weightKg ? `${p.weightKg} кг` : '0.8 кг'}
                    </div>
                  </div>
                  <div className="font-mono-num font-semibold whitespace-nowrap">
                    {p.priceRub.toLocaleString('ru-RU')} ₽
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.06]">
              <div className="text-xs text-[#545B66] dark:text-[#9CA3AF] font-mono-num">
                Найдено {batchMatchedProducts.length} поз. · Вес {batchSummary.totalWeight} кг ·{' '}
                <strong className="text-[#101214] dark:text-[#F3F4F6]">
                  {batchSummary.totalRub.toLocaleString('ru-RU')} ₽
                </strong>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  triggerHaptic('success');
                  onAddBatchToCart(batchMatchedProducts);
                  setBatchAdded(true);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-[#101214] dark:bg-[#F5A623] text-white dark:text-[#101214] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                {batchAdded ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                <span>{batchAdded ? 'Добавлено в корзину' : 'Добавить всё в корзину'}</span>
              </motion.button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
