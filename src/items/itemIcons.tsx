import React from 'react';
import { getItem } from './itemDb';

interface ItemIconProps {
  itemId: string;
  size?: number;
  className?: string;
}

export const ItemIconSvg: React.FC<ItemIconProps> = ({ itemId, size = 36, className = '' }) => {
  const def = getItem(itemId);
  const c = def.accentColor;

  const renderShape = () => {
    switch (def.iconKey) {
      case 'wood':
        return (
          <>
            <path d="M5 17 L18 6 L20 9 L7 20 Z" fill={c} stroke="#2a1a0c" strokeWidth="1.2" />
            <path d="M4 12 L15 4 L17 7 L6 15 Z" fill="#a8703f" stroke="#2a1a0c" strokeWidth="1.2" />
            <ellipse cx="18.5" cy="7.5" rx="2.2" ry="1.6" fill="#d9b282" />
          </>
        );
      case 'stone':
        return (
          <>
            <path d="M5 18 L4 11 L10 5 L18 7 L20 14 L15 19 Z" fill={c} stroke="#2d3033" strokeWidth="1.2" />
            <path d="M10 5 L13 11 L18 7" fill="none" stroke="#c8cdd4" strokeWidth="1" />
          </>
        );
      case 'metal_ore':
      case 'sulfur_ore':
      case 'hqm_ore':
        return (
          <>
            <path d="M4 18 L5 10 L12 4 L19 8 L20 16 L13 20 Z" fill="#6b6e70" stroke="#222" strokeWidth="1.2" />
            <polygon points="8,11 11,7 14,10 12,13" fill={c} />
            <polygon points="14,13 17,11 18,15 15,17" fill={c} />
            <polygon points="7,15 10,14 11,17 8,18" fill={c} />
          </>
        );
      case 'metal_frag':
      case 'hqm':
        return (
          <>
            <path d="M4 14 L9 6 L19 8 L16 17 Z" fill={c} stroke="#24292e" strokeWidth="1.2" />
            <path d="M9 6 L12 12 L19 8" fill="#cbd6e0" fillOpacity="0.4" />
          </>
        );
      case 'sulfur':
      case 'gunpowder':
      case 'charcoal':
        return (
          <>
            <path d="M4 18 C6 10, 18 10, 20 18 Z" fill={c} stroke="#1f1f1c" strokeWidth="1.2" />
            <circle cx="10" cy="14" r="1.3" fill="#fff" fillOpacity="0.25" />
            <circle cx="14" cy="15" r="1.1" fill="#000" fillOpacity="0.25" />
          </>
        );
      case 'scrap':
        return (
          <>
            <circle cx="12" cy="12" r="6.5" fill={c} stroke="#2b1e10" strokeWidth="1.3" />
            <circle cx="12" cy="12" r="2.8" fill="#24201b" />
            <rect x="10.7" y="3.2" width="2.6" height="3" fill={c} />
            <rect x="10.7" y="17.8" width="2.6" height="3" fill={c} />
            <rect x="3.2" y="10.7" width="3" height="2.6" fill={c} />
            <rect x="17.8" y="10.7" width="3" height="2.6" fill={c} />
          </>
        );
      case 'cloth':
      case 'leather':
        return (
          <>
            <path d="M5 7 L19 5 L20 16 L6 19 Z" fill={c} stroke="#2d241b" strokeWidth="1.2" />
            <path d="M8 9 Q12 13 17 8" fill="none" stroke="#fff" strokeOpacity="0.25" strokeWidth="1.2" />
          </>
        );
      case 'low_grade':
      case 'crude_oil':
        return (
          <>
            <rect x="6" y="7" width="12" height="13" rx="2" fill={c} stroke="#1f1914" strokeWidth="1.2" />
            <rect x="9" y="4" width="6" height="3" fill="#3a332c" />
            <path d="M12 10 C10 13, 14 13, 12 16" stroke="#ffdf8a" strokeWidth="1.4" fill="none" />
          </>
        );
      case 'fat':
        return (
          <path d="M6 16 C4 10, 10 6, 15 8 C20 10, 20 18, 13 19 C9 19, 7 18, 6 16 Z" fill={c} stroke="#5e5232" strokeWidth="1.2" />
        );
      case 'bone':
        return (
          <path d="M6 17 L17 6 M5 15 A2 2 0 1 0 8 18 A2 2 0 1 0 5 15 M16 5 A2 2 0 1 0 19 8 A2 2 0 1 0 16 5" stroke={c} strokeWidth="2.8" strokeLinecap="round" />
        );
      case 'skull':
        return (
          <>
            <path d="M6 11 A6 6 0 1 1 18 11 L17 17 L14 19 L10 19 L7 17 Z" fill={c} stroke="#36322b" strokeWidth="1.2" />
            <circle cx="9.5" cy="12" r="1.7" fill="#24201b" />
            <circle cx="14.5" cy="12" r="1.7" fill="#24201b" />
          </>
        );
      case 'rock_tool':
        return (
          <>
            <path d="M5 17 C4 10, 9 5, 15 6 C20 7, 20 14, 15 18 C11 20, 6 20, 5 17 Z" fill={c} stroke="#24221f" strokeWidth="1.3" />
            <path d="M8 9 L13 8 L15 12" fill="none" stroke="#c9c6be" strokeWidth="1" />
          </>
        );
      case 'torch':
        return (
          <>
            <line x1="7" y1="19" x2="15" y2="9" stroke="#7d4f28" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M15 4 C19 6, 19 10, 15 11 C12 10, 12 6, 15 4 Z" fill="#f58a2c" />
            <path d="M15 6 C17 7.5, 17 9.5, 15 10 C13.5 9.5, 13.5 7.5, 15 6 Z" fill="#ffe169" />
          </>
        );
      case 'hatchet':
      case 'hatchet_metal':
        return (
          <>
            <line x1="5" y1="19" x2="17" y2="7" stroke="#855830" strokeWidth="3" strokeLinecap="round" />
            <path d="M12 5 L18 5 L20 11 L14 11 Z" fill={c} stroke="#222" strokeWidth="1.2" />
          </>
        );
      case 'pickaxe':
      case 'pickaxe_metal':
        return (
          <>
            <line x1="6" y1="19" x2="16" y2="7" stroke="#855830" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M8 6 Q15 3 20 11" fill="none" stroke={c} strokeWidth="3.4" strokeLinecap="round" />
          </>
        );
      case 'chainsaw':
      case 'jackhammer':
        return (
          <>
            <rect x="4" y="10" width="9" height="7" rx="1.5" fill={c} stroke="#222" strokeWidth="1.2" />
            <rect x="13" y="12" width="8" height="3" rx="1" fill="#b0b8c0" stroke="#222" strokeWidth="1" />
          </>
        );
      case 'knife':
      case 'sword':
      case 'cleaver':
        return (
          <>
            <line x1="5" y1="19" x2="9" y2="15" stroke="#6e4829" strokeWidth="3" strokeLinecap="round" />
            <path d="M9 15 L19 5 L20 8 L11 16 Z" fill={c} stroke="#24272b" strokeWidth="1.2" />
          </>
        );
      case 'spear':
      case 'spear_stone':
        return (
          <>
            <line x1="4" y1="20" x2="17" y2="7" stroke="#8f6236" strokeWidth="2.4" strokeLinecap="round" />
            <polygon points="15,5 21,3 19,9" fill={c} stroke="#222" strokeWidth="1" />
          </>
        );
      case 'club':
        return <path d="M5 19 L14 8 L18 5 L19 9 L8 19 Z" fill={c} stroke="#36322b" strokeWidth="1.2" />;
      case 'bow':
      case 'bow_compound':
        return (
          <>
            <path d="M8 4 Q20 12 8 20" fill="none" stroke={c} strokeWidth="2.6" strokeLinecap="round" />
            <line x1="8" y1="4" x2="8" y2="20" stroke="#ddd5c5" strokeWidth="1" />
            <line x1="4" y1="12" x2="19" y2="12" stroke="#c29563" strokeWidth="1.4" />
          </>
        );
      case 'crossbow':
        return (
          <>
            <line x1="4" y1="14" x2="20" y2="10" stroke="#7d5330" strokeWidth="2.8" />
            <path d="M12 4 Q18 11 12 18" fill="none" stroke={c} strokeWidth="2.4" />
          </>
        );
      case 'ak47':
      case 'rifle':
      case 'sniper':
      case 'lmg':
        return (
          <>
            <rect x="3" y="10" width="16" height="3.2" rx="0.8" fill="#3a3d42" />
            <rect x="17" y="10.8" width="5" height="1.6" fill="#596069" />
            <polygon points="3,11 7,11 6,16 2,16" fill={c} />
            <path d="M11 13 L12.5 18 L10 18 L9 13 Z" fill="#2c2e30" />
            {def.iconKey === 'sniper' && <rect x="8" y="7.5" width="7" height="2" rx="0.5" fill="#222" />}
          </>
        );
      case 'smg':
        return (
          <>
            <rect x="5" y="10" width="12" height="3.6" rx="1" fill="#3c4147" />
            <rect x="17" y="11" width="4" height="1.6" fill="#636b73" />
            <rect x="10" y="13.5" width="2.2" height="6" fill={c} />
            <polygon points="5,13 7,13 6,17 4,17" fill="#5c422a" />
          </>
        );
      case 'pistol':
      case 'revolver':
      case 'eoka':
        return (
          <>
            <rect x="6" y="8" width="13" height="3.8" rx="1" fill={c} stroke="#222" strokeWidth="1" />
            <polygon points="6,11 10,11 8.5,18 5,18" fill="#59402b" />
          </>
        );
      case 'shotgun':
      case 'db':
        return (
          <>
            <rect x="4" y="9.5" width="17" height="3" rx="0.6" fill="#4f565e" />
            <rect x="3" y="12" width="6" height="3" fill={c} />
            <rect x="11" y="12" width="5" height="2" fill="#785432" />
          </>
        );
      case 'rocket_launcher':
        return (
          <>
            <rect x="2" y="9" width="19" height="5.5" rx="1.5" fill={c} stroke="#242921" strokeWidth="1.2" />
            <rect x="19" y="8" width="3" height="7.5" fill="#3a3d33" />
            <rect x="8" y="14.5" width="2.5" height="4" fill="#2c2e2b" />
          </>
        );
      case 'flamethrower':
        return (
          <>
            <rect x="3" y="10" width="14" height="4.5" rx="1.5" fill={c} stroke="#241914" strokeWidth="1.1" />
            <line x1="17" y1="12" x2="22" y2="12" stroke="#555" strokeWidth="2.4" />
            <circle cx="7" cy="8" r="2.2" fill="#70757a" />
          </>
        );
      case 'c4':
      case 'satchel':
      case 'beancan':
        return (
          <>
            <rect x="5" y="7" width="14" height="10" rx="2" fill={c} stroke="#241b16" strokeWidth="1.2" />
            <rect x="8" y="9" width="8" height="4" fill="#222" />
            <circle cx="14" cy="11" r="1.2" fill="#ff3b30" />
          </>
        );
      case 'arrow':
      case 'arrow_fire':
        return (
          <>
            <line x1="4" y1="20" x2="18" y2="6" stroke="#b58955" strokeWidth="2.2" />
            <polygon points="15,5 21,3 19,9" fill={c} />
          </>
        );
      case 'ammo':
      case 'ammo_rifle':
      case 'ammo_fire':
      case 'ammo_exp':
      case 'shell':
        return (
          <>
            <rect x="7" y="10" width="4" height="9" rx="0.8" fill={c} stroke="#222" strokeWidth="1" />
            <rect x="13" y="10" width="4" height="9" rx="0.8" fill={c} stroke="#222" strokeWidth="1" />
            <polygon points="7,10 9,5 11,10" fill="#d9a441" />
            <polygon points="13,10 15,5 17,10" fill="#d9a441" />
          </>
        );
      case 'rocket':
      case 'rocket_fire':
        return (
          <>
            <path d="M5 19 L14 10 L19 5 L14 10" stroke={c} strokeWidth="4" strokeLinecap="round" />
            <polygon points="14,6 21,3 18,10" fill={c} />
          </>
        );
      case 'blueprint':
        return (
          <>
            <rect x="4" y="5" width="16" height="14" rx="1.5" fill={c} stroke="#1b3a4f" strokeWidth="1.2" />
            <line x1="7" y1="9" x2="17" y2="9" stroke="#e6f4ff" strokeWidth="1" />
            <line x1="7" y1="12" x2="15" y2="12" stroke="#e6f4ff" strokeWidth="1" />
            <line x1="12" y1="6" x2="12" y2="18" stroke="#e6f4ff" strokeOpacity="0.4" strokeWidth="0.8" />
          </>
        );
      case 'hammer':
        return (
          <>
            <line x1="6" y1="19" x2="15" y2="8" stroke="#855830" strokeWidth="3" strokeLinecap="round" />
            <rect x="11" y="4" width="9" height="5" rx="1" transform="rotate(30 15 6.5)" fill="#7a828a" stroke="#222" strokeWidth="1" />
          </>
        );
      case 'tc':
      case 'box':
      case 'box_large':
        return (
          <>
            <rect x="4" y="6" width="16" height="14" rx="1.5" fill={c} stroke="#2b1e12" strokeWidth="1.2" />
            <line x1="12" y1="6" x2="12" y2="20" stroke="#2b1e12" strokeWidth="1" />
            <circle cx="9.5" cy="13" r="1" fill="#e8cfa0" />
            <circle cx="14.5" cy="13" r="1" fill="#e8cfa0" />
          </>
        );
      case 'door_wood':
      case 'door_metal':
      case 'door_garage':
      case 'door_armored':
        return (
          <>
            <rect x="6" y="3" width="12" height="18" rx="1" fill={c} stroke="#222" strokeWidth="1.2" />
            <circle cx="15" cy="12" r="1.2" fill="#e8d49e" />
          </>
        );
      case 'codelock':
      case 'lock':
        return (
          <>
            <path d="M8 10 V7 A4 4 0 0 1 16 7 V10" fill="none" stroke="#9aa3ad" strokeWidth="2.2" />
            <rect x="6" y="10" width="12" height="10" rx="2" fill="#3a3d42" stroke="#1f2124" strokeWidth="1.1" />
            <circle cx="12" cy="14" r="1.6" fill={c} />
          </>
        );
      case 'bag':
      case 'bed':
        return (
          <>
            <rect x="4" y="7" width="16" height="11" rx="3" fill={c} stroke="#222" strokeWidth="1.2" />
            <rect x="6" y="9" width="5" height="7" rx="1.5" fill="#ede6da" />
          </>
        );
      case 'furnace':
      case 'large_furnace':
      case 'campfire':
        return (
          <>
            <path d="M6 19 L8 7 L16 7 L18 19 Z" fill={c} stroke="#24201b" strokeWidth="1.2" />
            <path d="M12 11 C15 13, 15 17, 12 18 C9 17, 9 13, 12 11 Z" fill="#f58a2c" />
          </>
        );
      case 'wb1':
      case 'wb2':
      case 'wb3':
      case 'research':
      case 'repair':
        return (
          <>
            <rect x="3" y="9" width="18" height="3.5" fill={c} stroke="#222" strokeWidth="1.1" />
            <rect x="5" y="12.5" width="2.5" height="8" fill="#4f4338" />
            <rect x="16.5" y="12.5" width="2.5" height="8" fill="#4f4338" />
            <rect x="7" y="5" width="10" height="4" rx="0.8" fill="#8f969e" />
          </>
        );
      case 'bandage':
      case 'medkit':
        return (
          <>
            <rect x="4" y="6" width="16" height="12" rx="2" fill={c} stroke="#222" strokeWidth="1.2" />
            <rect x="10.7" y="8.5" width="2.6" height="7" fill="#cd412b" />
            <rect x="8.5" y="10.7" width="7" height="2.6" fill="#cd412b" />
          </>
        );
      case 'syringe':
        return (
          <>
            <rect x="8" y="6" width="8" height="10" rx="1.5" transform="rotate(45 12 11)" fill="#dfe6e9" stroke="#222" strokeWidth="1.1" />
            <rect x="9" y="8" width="5" height="5" transform="rotate(45 12 11)" fill={c} />
            <line x1="16" y1="6" x2="20" y2="2" stroke="#cbd5e1" strokeWidth="1.8" />
          </>
        );
      case 'keycard':
        return (
          <>
            <rect x="3" y="7" width="18" height="11" rx="2" fill={c} stroke="#1a1a1a" strokeWidth="1.2" />
            <rect x="3" y="10" width="18" height="2.5" fill="#1a1a1a" fillOpacity="0.6" />
            <rect x="6" y="14" width="5" height="2" fill="#fff" fillOpacity="0.7" />
          </>
        );
      case 'hazmat':
      case 'shirt':
      case 'hoodie':
      case 'armor_chest':
      case 'armor_hqm':
        return (
          <path d="M7 5 L17 5 L21 10 L18 12 L17 19 L7 19 L6 12 L3 10 Z" fill={c} stroke="#222" strokeWidth="1.2" />
        );
      case 'facemask':
      case 'helmet':
        return (
          <>
            <path d="M6 12 A6 6 0 1 1 18 12 L17 19 L7 19 Z" fill={c} stroke="#222" strokeWidth="1.2" />
            <rect x="8" y="11" width="8" height="2.5" rx="1" fill="#1c1f24" />
          </>
        );
      case 'pants':
      case 'kilt':
        return (
          <path d="M7 4 L17 4 L18 20 L13.5 20 L12 11 L10.5 20 L6 20 Z" fill={c} stroke="#222" strokeWidth="1.2" />
        );
      case 'boots':
        return (
          <path d="M7 5 H12 V14 H18 V19 H7 Z" fill={c} stroke="#222" strokeWidth="1.2" />
        );
      case 'mushroom':
        return (
          <>
            <rect x="10" y="12" width="4" height="7" rx="1" fill="#dfd5c3" />
            <path d="M4 13 A8 8 0 0 1 20 13 Z" fill={c} stroke="#2d1c10" strokeWidth="1.2" />
          </>
        );
      case 'pumpkin':
      case 'potato':
      case 'corn':
      case 'berry':
        return (
          <>
            <ellipse cx="12" cy="13" rx="7" ry="6" fill={c} stroke="#2b1e10" strokeWidth="1.2" />
            <path d="M12 7 V4" stroke="#4d7a36" strokeWidth="2.2" strokeLinecap="round" />
          </>
        );
      case 'water':
        return (
          <>
            <rect x="8" y="6" width="8" height="14" rx="2" fill={c} stroke="#1b3a4f" strokeWidth="1.2" />
            <rect x="9.5" y="3.5" width="5" height="2.5" fill="#e6f4ff" />
          </>
        );
      case 'meat_raw':
      case 'meat_cooked':
      case 'meat_burnt':
        return (
          <>
            <ellipse cx="12" cy="12" rx="7" ry="5" fill={c} stroke="#2b1a14" strokeWidth="1.2" />
            <circle cx="10" cy="12" r="1.8" fill="#ede6da" />
          </>
        );
      case 'auto_turret':
      case 'shotgun_trap':
      case 'flame_turret':
        return (
          <>
            <path d="M6 20 L12 13 L18 20" fill="none" stroke="#4f565e" strokeWidth="2.4" />
            <rect x="7" y="6" width="10" height="7" rx="1.5" fill={c} stroke="#222" strokeWidth="1.2" />
            <circle cx="15" cy="9.5" r="1.4" fill="#ff3b30" />
          </>
        );
      case 'solar':
      case 'battery':
      case 'turbine':
      case 'generator':
      case 'switch':
      case 'lamp':
      case 'controller':
      case 'wire_tool':
        return (
          <>
            <rect x="5" y="6" width="14" height="12" rx="2" fill={c} stroke="#222" strokeWidth="1.2" />
            <path d="M13 8 L9 13 H12 L11 16 L15 11 H12 Z" fill="#ffe169" />
          </>
        );
      default:
        return (
          <>
            <rect x="5" y="5" width="14" height="14" rx="3" fill={c} stroke="#222" strokeWidth="1.2" />
            <circle cx="12" cy="12" r="3" fill="#fff" fillOpacity="0.35" />
          </>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
    >
      {renderShape()}
    </svg>
  );
};
