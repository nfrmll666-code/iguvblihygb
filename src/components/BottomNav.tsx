import { LayoutGrid, Newspaper, SearchCheck, ShoppingBag } from 'lucide-react';
import { motion } from 'motion/react';
import { triggerHaptic } from '../hooks/useAdaptiveTheme';
import type { AppTab } from './TopBar';

interface BottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  cartCount: number;
  newsCount: number;
}

export function BottomNav({
  activeTab,
  onSelectTab,
  cartCount,
  newsCount,
}: BottomNavProps) {
  const tabs: Array<{
    id: AppTab;
    label: string;
    icon: typeof LayoutGrid;
    badge?: number;
  }> = [
    { id: 'catalog', label: 'Каталог', icon: LayoutGrid },
    { id: 'matcher', label: 'Подбор', icon: SearchCheck },
    { id: 'news', label: 'Новости', icon: Newspaper, badge: newsCount > 0 ? newsCount : undefined },
    { id: 'cart', label: 'Корзина', icon: ShoppingBag, badge: cartCount > 0 ? cartCount : undefined },
  ];

  return (
    <nav
      aria-label="Основная навигация"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 backdrop-blur-md bg-[#F2F3F5]/94 dark:bg-[#101214]/94 border-t border-black/[0.08] dark:border-white/[0.08] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-4 h-14 max-w-lg mx-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onSelectTab(tab.id);
              }}
              className="relative flex flex-col items-center justify-center min-h-[44px] gap-0.5 cursor-pointer select-none"
            >
              {active && (
                <motion.span
                  layoutId="mobileNavIndicator"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute top-0 left-1/4 right-1/4 h-[2.5px] rounded-full bg-[#D98200] dark:bg-[#F5A623]"
                />
              )}

              <div className="relative">
                <Icon
                  className={`w-5 h-5 transition-colors duration-150 ${
                    active
                      ? 'text-[#B86E00] dark:text-[#F5A623]'
                      : 'text-[#545B66] dark:text-[#9CA3AF]'
                  }`}
                  strokeWidth={active ? 2.2 : 1.75}
                />
                {tab.badge !== undefined && (
                  <span className="font-mono-num absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#101214] dark:bg-[#F5A623] text-white dark:text-[#101214] text-[10px] font-bold flex items-center justify-center leading-none">
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </div>

              <span
                className={`text-[11px] font-medium tracking-tight whitespace-nowrap ${
                  active
                    ? 'text-[#101214] dark:text-[#F5A623] font-semibold'
                    : 'text-[#545B66] dark:text-[#9CA3AF]'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
