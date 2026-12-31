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
          'relative overflow-hidden rounded-[20px] border-[1.5px] border-[var(--g-border)] bg-[#141414] shadow-[4px_4px_0px_var(--g-shadow)] transition-transform duration-150',
          className
        )}
      >
        <img
          src={imgSrc}
          alt="Beardcraft Pro grooming collection"
          onError={() => setImgSrc(FALLBACK_PROMO_IMAGE)}
          className="pointer-events-none absolute inset-y-0 right-0 h-full w-[68%] object-cover object-center opacity-90 sm:w-[58%]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#141414] via-[#141414]/90 via-52% to-transparent" />

        <span className="absolute right-3 top-3 z-20 rounded-lg border border-[#FACC15]/70 bg-black/70 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FACC15] backdrop-blur-sm">
          AD
        </span>

        <div className="relative z-10 max-w-[66%] p-5 sm:max-w-[56%] sm:p-6">
          <h2 className="font-display text-lg font-extrabold uppercase tracking-tight text-white sm:text-2xl">
            Beardcraft Pro
          </h2>
          <p className="mt-1.5 text-xs leading-snug text-neutral-300 sm:text-sm">
            Upgrade your daily style — Matte Clay &amp; Hair Serum
          </p>
          <button
            type="button"
            onClick={() => setPromoOpen(true)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl border-[1.5px] border-[#0A0A0A] bg-white px-4 py-2 text-xs font-bold text-[#0A0A0A] shadow-[2.5px_2.5px_0px_#FACC15] transition-all hover:bg-[#FACC15] hover:-translate-x-[1px] hover:-translate-y-[1px] active:translate-x-[1px] active:translate-y-[1px] cursor-pointer"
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
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border-[1.5px] border-[var(--g-border)] bg-[#141414] shadow-[3px_3px_0px_var(--g-shadow)]">
            <img
              src={imgSrc}
              alt="Beardcraft Pro grooming kit"
              className="h-44 w-full object-cover"
            />
          </div>
          <div className="space-y-2.5 text-sm text-[var(--g-text-secondary)]">
            <div className="g-card-tint inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-[var(--g-badge-text)]">
              <Tag className="h-3.5 w-3.5" />
              Code: GLOOMI20
            </div>
            <p>
              Upgrade your daily routine with <strong className="text-[var(--g-text)]">Matte Clay &amp; Hair Serum</strong>. Ask at any participating Gloomi partner salon to claim 20% off in-store grooming essentials during your visit.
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
