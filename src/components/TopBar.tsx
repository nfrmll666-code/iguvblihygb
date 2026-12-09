import { MessageSquare } from 'lucide-react';
import { openExternalUrl, triggerHaptic } from '../hooks/useAdaptiveTheme';

export type AppTab = 'catalog' | 'matcher' | 'news' | 'cart';

interface TopBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  cartCount: number;
  newsCount: number;
  managerHandle: string;
  avatarUrl?: string | null;
}

export function TopBar({
  activeTab,
  onSelectTab,
  cartCount,
  newsCount,
  managerHandle,
  avatarUrl,
}: TopBarProps) {
  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: 'catalog', label: 'Каталог' },
    { id: 'matcher', label: 'Подбор OEM' },
    { id: 'news', label: newsCount > 0 ? `Новости (${newsCount})` : 'Новости' },
    { id: 'cart', label: cartCount > 0 ? `Корзина (${cartCount})` : 'Корзина' },
  ];

  return (
    <header className="sticky top-0 z-30 h-12 md:h-14 backdrop-blur-md bg-[#F2F3F5]/90 dark:bg-[#101214]/90 border-b border-black/[0.08] dark:border-white/[0.08]">
      <div className="max-w-6xl mx-auto h-full px-4 md:px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Industrial Brand Lockup */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            onSelectTab('catalog');
          }}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt="SNP Group"
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-lg object-cover border border-black/10 dark:border-white/15 shrink-0"
            />
          ) : (
            <span className="w-7 h-7 rounded-lg bg-[#101214] dark:bg-[#F5A623] text-white dark:text-[#101214] font-display text-xs font-extrabold flex items-center justify-center shrink-0">
              SNP
            </span>
          )}
          <span className="font-display text-lg md:text-xl font-bold tracking-tight text-[#101214] dark:text-[#F3F4F6]">
            SNP Group
          </span>
        </button>

        {/* Zone 2: Clean Desktop Text Navigation */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onSelectTab(item.id);
                }}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                  active
                    ? 'text-[#B86E00] dark:text-[#F5A623] font-semibold'
                    : 'text-[#545B66] dark:text-[#9CA3AF] hover:text-[#101214] dark:hover:text-[#F3F4F6]'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute left-0 right-0 -bottom-0.5 h-[2px] bg-[#D98200] dark:bg-[#F5A623]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              openExternalUrl(`https://t.me/${managerHandle}`);
            }}
            className="min-h-[36px] md:min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#101214] dark:bg-[#F5A623] text-white dark:text-[#101214] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.97] transition-transform duration-150 cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" strokeWidth={2.2} />
            <span>Менеджер</span>
          </button>
        </div>
      </div>
    </header>
  );
}
