import { ArrowUpRight } from 'lucide-react';
import { motion } from 'motion/react';
import { openExternalUrl, triggerHaptic } from '../hooks/useAdaptiveTheme';
import type { ChannelNewsItem } from '../types/store';
import { ResilientImage } from './ResilientImage';

interface NewsFeedViewProps {
  news: ChannelNewsItem[];
  channelHandle: string;
}

const KIND_LABELS: Record<ChannelNewsItem['kind'], string> = {
  promo: 'Акция и выгода',
  logistics: 'Поставки и отгрузки',
  community: 'Партнёрам и клиентам',
  update: 'Новости канала',
};

export function NewsFeedView({ news, channelHandle }: NewsFeedViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
            Новости и акции @{channelHandle}
          </h1>
          <p className="mt-1.5 text-sm text-[#545B66] dark:text-[#9CA3AF]">
            Спецпредложения, новые поступления на склад в Москве и новости SNP Marketplace.
          </p>
        </div>
      </div>

      {news.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#181B20] border border-black/[0.08] dark:border-white/[0.08] p-8 text-center text-sm text-[#545B66] dark:text-[#9CA3AF]">
          Новые публикации канала появятся здесь автоматически.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {news.map((item, idx) => {
            const dateLabel = new Date(item.publishedAt).toLocaleDateString('ru-RU', {
              day: 'numeric',
              month: 'long',
            });

            return (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: Math.min(idx * 0.04, 0.25) }}
                className="flex flex-col rounded-2xl bg-white dark:bg-[#181B20] border border-black/[0.08] dark:border-white/[0.08] overflow-hidden"
              >
                {item.imageUrl && (
                  <div className="aspect-[16/9] w-full overflow-hidden">
                    <ResilientImage
                      src={item.imageUrl}
                      alt={item.title}
                      className="h-full w-full"
                    />
                  </div>
                )}

                <div className="p-4 sm:p-5 flex-1 flex flex-col">
                  <div className="flex items-center gap-2 text-xs text-[#545B66] dark:text-[#9CA3AF]">
                    <span className="font-semibold text-[#B86E00] dark:text-[#F5A623]">
                      {KIND_LABELS[item.kind]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <time dateTime={item.publishedAt}>{dateLabel}</time>
                  </div>

                  <h2 className="mt-2 text-base sm:text-lg font-semibold leading-snug text-[#101214] dark:text-[#F3F4F6]">
                    {item.title}
                  </h2>

                  <p className="mt-2 text-sm text-[#545B66] dark:text-[#9CA3AF] leading-relaxed line-clamp-3">
                    {item.summary}
                  </p>

                  <div className="mt-auto pt-4 flex items-center justify-between gap-4 border-t border-black/[0.06] dark:border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        openExternalUrl(item.actionUrl);
                      }}
                      className="min-h-[40px] text-xs font-semibold text-[#B86E00] dark:text-[#F5A623] inline-flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <span>{item.actionLabel}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        openExternalUrl(item.telegramPostUrl);
                      }}
                      className="text-xs text-[#545B66] dark:text-[#9CA3AF] hover:underline cursor-pointer"
                    >
                      Пост #{item.postId}
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
