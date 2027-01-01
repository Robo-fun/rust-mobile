import React, { useEffect, useMemo, useRef } from 'react';
import { BedDouble, MapPin, Package, Plane, Skull, X } from 'lucide-react';
import { HudSnapshot } from '../types/game';
import {
  generateMonumentSites,
  getBiomeAt,
  getGridLabel,
  getRiverMask,
  getRoadMask,
  getTerrainHeight,
  HALF_WORLD,
  WORLD_SIZE,
} from '../world/terrainMath';

interface MapModalProps {
  snap: HudSnapshot;
  onToggleMarker: (x: number, z: number) => void;
  onClose: () => void;
}

const MAP_PX = 512;

export const MapModal: React.FC<MapModalProps> = ({ snap, onToggleMarker, onClose }) => {
  const terrainCanvasRef = useRef<HTMLCanvasElement>(null);
  const sites = useMemo(() => generateMonumentSites(snap.seed), [snap.seed]);

  useEffect(() => {
    const canvas = terrainCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = ctx.createImageData(MAP_PX, MAP_PX);
    const d = img.data;
    const step = WORLD_SIZE / MAP_PX;

    for (let py = 0; py < MAP_PX; py++) {
      const z = -HALF_WORLD + py * step;
      for (let px = 0; px < MAP_PX; px++) {
        const x = -HALF_WORLD + px * step;
        const h = getTerrainHeight(x, z, snap.seed, sites);
        const river = getRiverMask(x, z);
        const idx = (py * MAP_PX + px) * 4;

        if (h < 0 || river > 0.65) {
          const depth = h < 0 ? Math.min(1, -h / 15) : 0.15;
          d[idx] = Math.round(30 - depth * 12);
          d[idx + 1] = Math.round(92 - depth * 30);
          d[idx + 2] = Math.round(132 - depth * 28);
          d[idx + 3] = 255;
        } else {
          const road = getRoadMask(x, z);
          if (road > 0.45) {
            d[idx] = 88;
            d[idx + 1] = 84;
            d[idx + 2] = 79;
          } else {
            const biome = getBiomeAt(x, z, h, snap.seed);
            // Hillshade derivative approximation + subtle elevation contours
            const hR = getTerrainHeight(x + step * 2, z, snap.seed, sites);
            const hD = getTerrainHeight(x, z + step * 2, snap.seed, sites);
            const hillshade = Math.max(0.76, Math.min(1.24, 1.0 - (hR - h) * 0.055 - (hD - h) * 0.045));
            const contour = Math.abs((h % 8) - 4) < 0.28 && h > 4 ? 0.88 : 1.0;
            const shade = hillshade * contour;

            if (biome === 'beach') {
              d[idx] = Math.round(186 * shade);
              d[idx + 1] = Math.round(162 * shade);
              d[idx + 2] = Math.round(112 * shade);
            } else if (biome === 'desert') {
              d[idx] = Math.round(176 * shade);
              d[idx + 1] = Math.round(136 * shade);
              d[idx + 2] = Math.round(86 * shade);
            } else if (biome === 'snow') {
              d[idx] = Math.round(198 * shade);
              d[idx + 1] = Math.round(206 * shade);
              d[idx + 2] = Math.round(214 * shade);
            } else {
              d[idx] = Math.round(84 * shade);
              d[idx + 1] = Math.round(114 * shade);
              d[idx + 2] = Math.round(62 * shade);
            }
          }
          d[idx + 3] = 255;
        }
      }
    }
    ctx.putImageData(img, 0, 0);

    // Subtle A1..J10 grid overlay
    ctx.strokeStyle = 'rgba(20, 18, 15, 0.28)';
    ctx.lineWidth = 1;
    ctx.font = 'bold 11px ui-monospace, monospace';
    ctx.fillStyle = 'rgba(237, 230, 218, 0.72)';
    const cols = 'ABCDEFGHIJ';
    const cell = MAP_PX / 10;
    for (let i = 0; i <= 10; i++) {
      const p = i * cell;
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, MAP_PX); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(MAP_PX, p); ctx.stroke();
    }
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        ctx.fillText(`${cols[c]}${r + 1}`, c * cell + 3, r * cell + 12);
      }
    }
  }, [snap.seed, sites]);

  const toPct = (coord: number) => ((coord + HALF_WORLD) / WORLD_SIZE) * 100;

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const nz = (e.clientY - rect.top) / rect.height;
    const wx = -HALF_WORLD + nx * WORLD_SIZE;
    const wz = -HALF_WORLD + nz * WORLD_SIZE;
    onToggleMarker(wx, wz);
  };

  return (
    <div className="safe-area fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-2.5 sm:p-5">
      <div className="flex max-h-[94vh] w-full max-w-[820px] flex-col rounded-sm border border-[#d6c6ae]/25 bg-[#181613] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#d6c6ae]/15 px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-extrabold tracking-widest uppercase text-[#ede6da] sm:text-lg">
              Карта острова
            </h2>
            <span className="font-mono-num rounded-sm bg-[#24211c] px-2 py-0.5 text-[11px] text-[#d9822b]">
              {getGridLabel(snap.playerX, snap.playerZ)} · {WORLD_SIZE}м · Seed {snap.seed}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть карту"
            className="rounded-sm p-1 text-[#9f9688] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Map Canvas Container */}
        <div className="flex flex-1 flex-col items-center justify-center gap-3 overflow-hidden p-2.5 sm:flex-row sm:p-3">
          <div
            onClick={handleMapClick}
            className="relative aspect-square w-full max-w-[min(560px,72vh)] cursor-crosshair overflow-hidden rounded-sm border border-[#d6c6ae]/30 bg-[#142c3c]"
          >
            <canvas
              ref={terrainCanvasRef}
              width={MAP_PX}
              height={MAP_PX}
              className="h-full w-full object-fill"
            />

            {/* 7 Monuments (icons + non-overlapping offset labels) */}
            {snap.monuments.map((m) => {
              const mx = toPct(m.x);
              const mz = toPct(m.z);
              const px = toPct(snap.playerX);
              const pz = toPct(snap.playerZ);
              const nearPlayer = Math.hypot(px - mx, pz - mz) < 15;
              const playerBelow = pz >= mz;
              // Default placement: push edge monuments inward & flip away from nearby player arrow
              let placeAbove =
                m.type === 'harbor' ||
                m.type === 'lighthouse' ||
                m.type === 'gas_station' ||
                m.type === 'oil_rig';
              if (nearPlayer) placeAbove = playerBelow;
              const shortNameMap: Record<string, string> = {
                outpost: 'Outpost',
                bandit_camp: 'Бандиты',
                satellite: 'Спутник',
                power_plant: 'ТЭЦ',
                train_yard: 'Депо',
                airfield: 'Аэро',
                supermarket: 'Маркет',
                gas_station: 'Заправка',
                lighthouse: 'Маяк',
                launch_site: 'Космодром',
                oil_rig: 'Вышка',
                warehouse: 'Склад',
                harbor: 'Порт',
                dome: 'Сфера',
              };
              const shortName = shortNameMap[m.type] ?? m.name.split(' (')[0];
              const dotColor = m.safeZone ? '#52b852' : m.radiation > 0 ? '#cd412b' : '#d9822b';
              return (
                <div
                  key={m.id}
                  style={{ left: `${mx}%`, top: `${mz}%` }}
                  className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2"
                >
                  <div
                    className="h-2.5 w-2.5 rounded-full border border-white shadow-md"
                    style={{ backgroundColor: dotColor }}
                  />
                  <div
                    className={`absolute left-1/2 z-15 -translate-x-1/2 whitespace-nowrap rounded-[2px] border border-[#d6c6ae]/35 bg-[#14120f]/90 px-1 py-[1px] text-[7.5px] font-extrabold leading-none tracking-wide uppercase text-[#ede6da] shadow sm:text-[9px] ${
                      placeAbove ? 'bottom-full mb-1' : 'top-full mt-1'
                    }`}
                  >
                    {shortName}
                  </div>
                </div>
              );
            })}

            {/* Sleeping bags */}
            {snap.sleepingBags.map((b) => (
              <div
                key={b.id}
                style={{ left: `${toPct(b.x)}%`, top: `${toPct(b.z)}%` }}
                title={b.name}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#181613]/90 p-0.5 text-[#6c8e3c]"
              >
                <BedDouble className="h-3.5 w-3.5" />
              </div>
            ))}

            {/* Corpse */}
            {snap.corpsePos && (
              <div
                style={{ left: `${toPct(snap.corpsePos.x)}%`, top: `${toPct(snap.corpsePos.z)}%` }}
                title="Последний труп"
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#181613]/90 p-0.5 text-[#cd412b]"
              >
                <Skull className="h-4 w-4" />
              </div>
            )}

            {/* Events */}
            {snap.events.airdrop.active && (
              <div
                style={{
                  left: `${toPct(snap.events.airdrop.crateX ?? snap.events.airdrop.x)}%`,
                  top: `${toPct(snap.events.airdrop.crateZ ?? snap.events.airdrop.z)}%`,
                }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#3d8eb9] p-1 text-white"
              >
                {snap.events.airdrop.crateX !== undefined ? <Package className="h-3.5 w-3.5" /> : <Plane className="h-3.5 w-3.5" />}
              </div>
            )}
            {snap.events.heli.active && (
              <div
                style={{ left: `${toPct(snap.events.heli.x)}%`, top: `${toPct(snap.events.heli.z)}%` }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-sm bg-[#cd412b] px-1 text-[9px] font-bold text-white"
              >
                HELI
              </div>
            )}
            {snap.events.chinook.active && (
              <div
                style={{
                  left: `${toPct(snap.events.chinook.crateX ?? snap.events.chinook.x)}%`,
                  top: `${toPct(snap.events.chinook.crateZ ?? snap.events.chinook.z)}%`,
                }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-sm bg-[#d9822b] px-1 text-[9px] font-bold text-[#141311]"
              >
                CH47
              </div>
            )}

            {/* Custom markers */}
            {snap.markers.map((mk) => (
              <div
                key={mk.id}
                style={{ left: `${toPct(mk.x)}%`, top: `${toPct(mk.z)}%` }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-full text-[#e0bd38]"
              >
                <MapPin className="h-4 w-4 fill-current" />
              </div>
            ))}

            {/* Player direction arrow (always highest z-layer with clear halo) */}
            <div
              style={{
                left: `${toPct(snap.playerX)}%`,
                top: `${toPct(snap.playerZ)}%`,
                transform: `translate(-50%, -50%) rotate(${(-snap.playerYaw * 180) / Math.PI}deg)`,
              }}
              className="pointer-events-none absolute z-20 drop-shadow-[0_0_4px_rgba(0,0,0,0.95)]"
            >
              <svg width="22" height="22" viewBox="0 0 22 22">
                <polygon points="11,2 18,19 11,14.5 4,19" fill="#fff200" stroke="#141311" strokeWidth="1.8" />
              </svg>
            </div>
          </div>

          {/* Legend */}
          <div className="flex w-full shrink-0 flex-row flex-wrap gap-2 text-[11px] text-[#d6c6ae] sm:w-44 sm:flex-col sm:text-xs">
            <div className="w-full text-[10px] font-bold tracking-widest uppercase text-[#9f9688]">
              Легенда
            </div>
            <div className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full bg-[#fff200]" /> Вы</div>
            <div className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full bg-[#52b852]" /> Сейф-зона (Лавка)</div>
            <div className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full bg-[#cd412b]" /> РТ (Радиация)</div>
            <div className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full bg-[#d9822b]" /> РТ / Перераб.</div>
            <div className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#2b6f94]" /> Реки и озеро</div>
            <div className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#58544f]" /> Дорога</div>
            <div className="flex items-center gap-1.5"><BedDouble className="h-3.5 w-3.5 text-[#6c8e3c]" /> Спальник</div>
            <div className="flex items-center gap-1.5"><Skull className="h-3.5 w-3.5 text-[#cd412b]" /> Труп</div>
            <div className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-[#e0bd38]" /> Метка</div>
            <p className="font-ui mt-1 hidden text-[11px] text-[#9f9688] sm:block">
              Нажмите на карту, чтобы поставить или убрать метку.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
