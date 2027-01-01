import React from 'react';
import { ShoppingBag, X } from 'lucide-react';
import { HudSnapshot } from '../types/game';
import { countItem } from '../systems/inventoryUtils';

export interface ShopOffer {
  id: string;
  label: string;
  sub: string;
  scrapCost: number;
  kind: 'item' | 'vehicle';
  itemId?: string;
  count?: number;
  vehicleKind?: 'rowboat' | 'speedboat' | 'truck' | 'minicopter';
}

export const OUTPOST_OFFERS: ShopOffer[] = [
  { id: 'buy_wood', label: 'Дерево ×1000', sub: 'Ресурс', scrapCost: 25, kind: 'item', itemId: 'wood', count: 1000 },
  { id: 'buy_stone', label: 'Камень ×1000', sub: 'Ресурс', scrapCost: 30, kind: 'item', itemId: 'stone', count: 1000 },
  { id: 'buy_metal', label: 'Металл ×400', sub: 'Ресурс', scrapCost: 45, kind: 'item', itemId: 'metal_frag', count: 400 },
  { id: 'buy_lgf', label: 'ТНК (Топливо) ×100', sub: 'Для техники и печей', scrapCost: 35, kind: 'item', itemId: 'low_grade', count: 100 },
  { id: 'buy_cloth', label: 'Ткань ×100', sub: 'Для бинтов и одежды', scrapCost: 25, kind: 'item', itemId: 'cloth', count: 100 },
  { id: 'buy_syringe', label: 'Шприц ×4', sub: 'Медицина', scrapCost: 40, kind: 'item', itemId: 'syringe', count: 4 },
  { id: 'buy_ammo556', label: 'Патроны 5.56 ×60', sub: 'Для винтовок', scrapCost: 60, kind: 'item', itemId: 'ammo_556', count: 60 },
  { id: 'buy_ammo9', label: 'Патроны 9мм ×60', sub: 'Для ПП/пистолетов', scrapCost: 45, kind: 'item', itemId: 'ammo_pistol', count: 60 },
  { id: 'buy_fuse', label: 'Предохранитель ×1', sub: 'Для головоломок РТ', scrapCost: 35, kind: 'item', itemId: 'fuse', count: 1 },
  { id: 'buy_green_card', label: 'Зелёная карта', sub: 'Доступ Tier 1', scrapCost: 50, kind: 'item', itemId: 'card_green', count: 1 },
  { id: 'buy_blue_card', label: 'Синяя карта', sub: 'Доступ Tier 2', scrapCost: 110, kind: 'item', itemId: 'card_blue', count: 1 },
  { id: 'buy_hazmat', label: 'Костюм Хазмат', sub: 'Защита от радиации', scrapCost: 140, kind: 'item', itemId: 'hazmat', count: 1 },
];

export const BANDIT_OFFERS: ShopOffer[] = [
  { id: 'veh_rowboat', label: 'Гребная лодка', sub: 'Спавн у берега / рядом', scrapCost: 125, kind: 'vehicle', vehicleKind: 'rowboat' },
  { id: 'veh_speedboat', label: 'Скоростная лодка (RHIB)', sub: 'Быстрый катер', scrapCost: 300, kind: 'vehicle', vehicleKind: 'speedboat' },
  { id: 'veh_truck', label: 'Грузовик', sub: 'Внедорожник', scrapCost: 220, kind: 'vehicle', vehicleKind: 'truck' },
  { id: 'veh_minicopter', label: 'Миникоптер', sub: 'Лёгкий вертолёт', scrapCost: 500, kind: 'vehicle', vehicleKind: 'minicopter' },
  { id: 'buy_lgf_b', label: 'ТНК (Топливо) ×150', sub: 'Заправка техники', scrapCost: 45, kind: 'item', itemId: 'low_grade', count: 150 },
  { id: 'buy_red_card', label: 'Красная карта', sub: 'Доступ Tier 3', scrapCost: 240, kind: 'item', itemId: 'card_red', count: 1 },
];

interface ShopModalProps {
  snap: HudSnapshot;
  kind: 'outpost' | 'bandit';
  onBuy: (offer: ShopOffer) => void;
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({ snap, kind, onBuy, onClose }) => {
  const offers = kind === 'outpost' ? OUTPOST_OFFERS : BANDIT_OFFERS;
  const scrapTotal = countItem(snap.inventory, 'scrap') + countItem(snap.hotbar, 'scrap');

  return (
    <div className="safe-area fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-2.5 sm:p-5">
      <div className="flex max-h-[90vh] w-full max-w-[660px] flex-col rounded-sm border border-[#d6c6ae]/25 bg-[#181613] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#d6c6ae]/15 px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-[#d9822b]" />
            <h2 className="text-sm font-extrabold tracking-widest uppercase text-[#ede6da] sm:text-base">
              {kind === 'outpost' ? 'Торговый автомат · Outpost' : 'Лавка бандитов · Техника'}
            </h2>
            <span className="font-mono-num rounded-sm bg-[#2a251d] px-2 py-0.5 text-[11px] font-bold text-[#e6bd4f]">
              Скрап: {scrapTotal}
            </span>
          </div>
          <button type="button" onClick={onClose} className="rounded-sm p-1 text-[#9f9688] hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 overflow-y-auto p-3 sm:grid-cols-2">
          {offers.map((offer) => {
            const canAfford = scrapTotal >= offer.scrapCost;
            return (
              <div
                key={offer.id}
                className="flex items-center justify-between gap-2 rounded-sm border border-[#d6c6ae]/15 bg-[#221f1a] px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-extrabold text-[#ede6da]">{offer.label}</div>
                  <div className="text-[10px] text-[#9f9688]">{offer.sub}</div>
                </div>
                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onBuy(offer)}
                  className={`shrink-0 rounded-sm px-2.5 py-1.5 text-[11px] font-extrabold tracking-wider uppercase transition ${
                    canAfford
                      ? 'bg-[#6c8e3c] text-white active:scale-95 hover:bg-[#7ea547]'
                      : 'cursor-not-allowed bg-[#2f2b24] text-[#6d665c]'
                  }`}
                >
                  {offer.scrapCost} ⚙
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
