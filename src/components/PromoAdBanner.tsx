'use client';

import * as React from 'react';
import { ArrowRight, Tag } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

const FALLBACK_PROMO_IMAGE =
  'https://images.unsplash.com/photo-1621607512214-68297480165e?auto=format&fit=crop&w=900&q=80';

export function PromoAdBanner({ className }: { className?: string }) {
  const [promoOpen, setPromoOpen] = React.useState(false);
  const [imgSrc, setImgSrc] = React.useState('/images/beardcraft-pro.jpg');

  return (
    <>
      <div
        className={cn(
          'relative overflow-hidden rounded-2xl border border-[#27272A] bg-[#16161A] transition-colors duration-200 hover:border-[#F5C400]/40',
          className
        )}
      >
        <img
          src={imgSrc}
          alt="Beardcraft Pro grooming collection"
          onError={() => setImgSrc(FALLBACK_PROMO_IMAGE)}
          className="pointer-events-none absolute inset-y-0 right-0 h-full w-[68%] object-cover object-center opacity-90 sm:w-[58%]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#16161A] via-[#16161A]/90 via-52% to-transparent" />

        <span className="absolute right-4 top-4 z-20 rounded-lg border border-[#27272A] bg-[#0B0B0C]/75 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] backdrop-blur-sm">
          AD
        </span>

        <div className="relative z-10 max-w-[68%] p-4 sm:max-w-[56%] sm:p-6">
          <h2 className="font-display text-lg font-extrabold uppercase tracking-tight text-white sm:text-2xl">
            Beardcraft Pro
          </h2>
          <p className="mt-2 text-xs leading-snug text-[#9CA3AF] sm:text-sm">
            Upgrade your daily style — Matte Clay &amp; Hair Serum
          </p>
          <button
            type="button"
            onClick={() => setPromoOpen(true)}
            className="gloomi-interactive mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#0B0B0C] shadow-[0_0_24px_rgba(255,255,255,0.16)] hover:bg-[#F5C400] hover:shadow-[0_0_24px_rgba(245,196,0,0.3)] cursor-pointer"
          >
            Shop Now
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <Modal
        open={promoOpen}
        onClose={() => setPromoOpen(false)}
        title="Beardcraft Pro"
        subtitle="Exclusive Partner Grooming Essentials"
        theme="dark"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-[#27272A] bg-[#0B0B0C]">
            <img
              src={imgSrc}
              alt="Beardcraft Pro grooming kit"
              className="h-44 w-full object-cover"
            />
          </div>
          <div className="space-y-2 text-sm text-[#9CA3AF]">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#F5C400]/50 bg-[#F5C400]/15 px-4 py-1 text-xs font-bold text-[#F5C400]">
              <Tag className="h-3.5 w-3.5" />
              Code: GLOOMI20
            </div>
            <p>
              Upgrade your daily routine with <strong className="text-white">Matte Clay &amp; Hair Serum</strong>. Ask at any participating Gloomi partner salon to claim 20% off in-store grooming essentials during your visit.
            </p>
          </div>
          <Button type="button" variant="primary" fullWidth onClick={() => setPromoOpen(false)}>
            Got It
          </Button>
        </div>
      </Modal>
    </>
  );
}
