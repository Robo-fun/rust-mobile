import * as THREE from 'three';

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  repeat = 1,
  isColor = true,
  anisotropy = 4,
  clamp = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.max(4, anisotropy);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/** Smooth periodic (seam-free tileable) hash for FBM rock/bark textures */
function tileHash(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/** Smooth tileable value noise with quintic interpolation (zero pixel blocks!) */
function tileValueNoise(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const n00 = tileHash(ix, iy, period, seed);
  const n10 = tileHash(ix + 1, iy, period, seed);
  const n01 = tileHash(ix, iy + 1, period, seed);
  const n11 = tileHash(ix + 1, iy + 1, period, seed);
  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function tileFbm(u: number, v: number, basePeriod: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let p = basePeriod;
  for (let i = 0; i < octaves; i++) {
    sum += tileValueNoise(u, v, p, seed + i * 19.3) * amp;
    norm += amp;
    p *= 2;
    amp *= 0.5;
  }
  return sum / norm;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export interface ProceduralTexturePack {
  terrainDetailBump: THREE.CanvasTexture;
  terrainDetailColor: THREE.CanvasTexture;
  twigColor: THREE.CanvasTexture;
  woodColor: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  stoneColor: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  metalColor: THREE.CanvasTexture;
  metalBump: THREE.CanvasTexture;
  armoredColor: THREE.CanvasTexture;
  barkColor: THREE.CanvasTexture;
  birchBarkColor: THREE.CanvasTexture;
  palmBarkColor: THREE.CanvasTexture;
  palmBarkBump: THREE.CanvasTexture;
  palmFrondColor: THREE.CanvasTexture;
  hempLeafColor: THREE.CanvasTexture;
  concreteColor: THREE.CanvasTexture;
  asphaltColor: THREE.CanvasTexture;
  crateColor: THREE.CanvasTexture;
  crateMilitaryColor: THREE.CanvasTexture;
  crateFoodColor: THREE.CanvasTexture;
  crateEliteColor: THREE.CanvasTexture;
  barrelBlueColor: THREE.CanvasTexture;
  barrelRedColor: THREE.CanvasTexture;
  oreStoneColor: THREE.CanvasTexture;
  oreStoneBump: THREE.CanvasTexture;
  oreStoneRough: THREE.CanvasTexture;
  oreMetalColor: THREE.CanvasTexture;
  oreMetalBump: THREE.CanvasTexture;
  oreMetalRough: THREE.CanvasTexture;
  oreSulfurColor: THREE.CanvasTexture;
  oreSulfurBump: THREE.CanvasTexture;
  oreSulfurRough: THREE.CanvasTexture;
  sweetSpotXTex: THREE.CanvasTexture;
  sweetSpotStarTex: THREE.CanvasTexture;
  oxumSignTex: THREE.CanvasTexture;
  marketSignTex: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAniso = 4): ProceduralTexturePack {
  const aniso = Math.min(8, Math.max(1, maxAniso));

  // 1. Organic ground micro-relief bump + grain (neutral multiplier so vertex colors pop naturally)
  const [tbC, tb] = makeCanvas(256);
  tb.fillStyle = '#808080';
  tb.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const v = 78 + Math.floor(Math.random() * 100);
    tb.fillStyle = `rgba(${v},${v},${v},0.48)`;
    tb.fillRect(Math.random() * 256, Math.random() * 256, 1.5 + Math.random() * 4, 1.5 + Math.random() * 4);
  }
  const terrainDetailBump = finalizeTex(tbC, 96, false, aniso);

  const [tcC, tc] = makeCanvas(256);
  tc.fillStyle = '#d8d5cc';
  tc.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4800; i++) {
    const v = 185 + Math.floor(Math.random() * 60);
    tc.fillStyle = `rgba(${v},${v - 2},${v - 6},0.45)`;
    tc.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 5, 2 + Math.random() * 4);
  }
  // Tiny pebbles/blades
  for (let i = 0; i < 360; i++) {
    tc.fillStyle = i % 2 === 0 ? 'rgba(130,122,108,0.28)' : 'rgba(245,240,226,0.2)';
    tc.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const terrainDetailColor = finalizeTex(tcC, 80, true, aniso);

  // 2. Twig (woven sticks)
  const [twC, tw] = makeCanvas(256);
  tw.fillStyle = '#684c2e';
  tw.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 130; i++) {
    tw.strokeStyle = i % 2 === 0 ? '#a4804a' : '#432f1b';
    tw.lineWidth = 3 + Math.random() * 3;
    tw.beginPath();
    const y = Math.random() * 256;
    tw.moveTo(0, y + (Math.random() - 0.5) * 18);
    tw.lineTo(256, y + (Math.random() - 0.5) * 18);
    tw.stroke();
  }
  for (let i = 0; i < 24; i++) {
    tw.fillStyle = '#8b6d3c';
    tw.fillRect(i * 11, 0, 3, 256);
  }
  const twigColor = finalizeTex(twC, 1, true, aniso);

  // 3. Wood planks
  const [wdC, wd] = makeCanvas(256);
  const [wdbC, wdb] = makeCanvas(256);
  wd.fillStyle = '#855b33';
  wd.fillRect(0, 0, 256, 256);
  wdb.fillStyle = '#808080';
  wdb.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const tone = 112 + Math.floor(Math.random() * 36);
    wd.fillStyle = `rgb(${tone + 20}, ${tone - 14}, ${tone - 48})`;
    wd.fillRect(0, y + 1, 256, 30);
    for (let g = 0; g < 16; g++) {
      wd.strokeStyle = 'rgba(38,20,6,0.24)';
      wd.lineWidth = 1;
      wd.beginPath();
      wd.moveTo(0, y + 3 + g * 1.9);
      wd.lineTo(256, y + 3 + g * 1.9 + (Math.random() - 0.5) * 3);
      wd.stroke();
    }
    wd.fillStyle = '#2d1c0d';
    wd.fillRect(0, y, 256, 2);
    wdb.fillStyle = '#2c2c2c';
    wdb.fillRect(0, y, 256, 3);
  }
  const woodColor = finalizeTex(wdC, 1, true, aniso);
  const woodBump = finalizeTex(wdbC, 1, false, aniso);

  // 4. Stone wall blocks
  const [stC, st] = makeCanvas(256);
  const [stbC, stb] = makeCanvas(256);
  st.fillStyle = '#686c70';
  st.fillRect(0, 0, 256, 256);
  stb.fillStyle = '#383838';
  stb.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 6; row++) {
    const y = row * 42;
    const offset = row % 2 === 0 ? 0 : 32;
    for (let col = -1; col < 5; col++) {
      const x = col * 64 + offset;
      const v = 124 + Math.floor(Math.random() * 44);
      st.fillStyle = `rgb(${v}, ${v + 1}, ${v + 2})`;
      st.fillRect(x + 2, y + 2, 60, 38);
      stb.fillStyle = `rgb(${v}, ${v}, ${v})`;
      stb.fillRect(x + 2, y + 2, 60, 38);
    }
  }
  for (let i = 0; i < 1400; i++) {
    const v = 90 + Math.floor(Math.random() * 95);
    st.fillStyle = `rgba(${v},${v},${v},0.18)`;
    st.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const stoneColor = finalizeTex(stC, 1, true, aniso);
  const stoneBump = finalizeTex(stbC, 1, false, aniso);

  // 5. Corrugated Sheet Metal
  const [mtC, mt] = makeCanvas(256);
  const [mtbC, mtb] = makeCanvas(256);
  for (let x = 0; x < 256; x++) {
    const wave = Math.sin((x / 16) * Math.PI * 2);
    const v = Math.floor(110 + wave * 34);
    mt.fillStyle = `rgb(${v - 4}, ${v + 2}, ${v + 9})`;
    mt.fillRect(x, 0, 1, 256);
    const bv = Math.floor(128 + wave * 70);
    mtb.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
    mtb.fillRect(x, 0, 1, 256);
  }
  for (let i = 0; i < 48; i++) {
    mt.fillStyle = 'rgba(138, 62, 34, 0.28)';
    mt.fillRect(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 14, 18 + Math.random() * 54);
  }
  const metalColor = finalizeTex(mtC, 1, true, aniso);
  const metalBump = finalizeTex(mtbC, 1, false, aniso);

  // 6. Armored HQM plates with rivets
  const [arC, ar] = makeCanvas(256);
  ar.fillStyle = '#48525e';
  ar.fillRect(0, 0, 256, 256);
  for (let py = 0; py < 2; py++) {
    for (let px = 0; px < 2; px++) {
      const x = px * 128 + 4;
      const y = py * 128 + 4;
      ar.fillStyle = '#5c6978';
      ar.fillRect(x, y, 120, 120);
      ar.strokeStyle = '#2d353e';
      ar.lineWidth = 3;
      ar.strokeRect(x, y, 120, 120);
      ar.fillStyle = '#9aa8b8';
      for (const rx of [x + 10, x + 110]) {
        for (const ry of [y + 10, y + 110]) {
          ar.beginPath();
          ar.arc(rx, ry, 3.2, 0, Math.PI * 2);
          ar.fill();
        }
      }
    }
  }
  const armoredColor = finalizeTex(arC, 1, true, aniso);

  // 7. Pine bark (512px smooth vertical organic fissures)
  const [bkC, bk] = makeCanvas(512);
  const bkImg = bk.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    const v = y / 512;
    for (let x = 0; x < 512; x++) {
      const u = x / 512;
      const ridge = tileFbm(u * 2.2, v * 0.45, 8, 4, 17);
      const fine = tileFbm(u, v, 16, 3, 53);
      const furrow = smoothstep(0.32, 0.72, ridge);
      const idx = (y * 512 + x) * 4;
      bkImg.data[idx] = Math.round(42 + furrow * 54 + fine * 14);
      bkImg.data[idx + 1] = Math.round(28 + furrow * 36 + fine * 10);
      bkImg.data[idx + 2] = Math.round(18 + furrow * 22 + fine * 6);
      bkImg.data[idx + 3] = 255;
    }
  }
  bk.putImageData(bkImg, 0, 0);
  const barkColor = finalizeTex(bkC, 1, true, aniso);

  // 8. Birch bark (512px smooth creamy paper bark + soft horizontal lenticels + mossy base)
  const [bbC, bb] = makeCanvas(512);
  const bbImg = bb.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    const v = y / 512;
    const moss = smoothstep(0.76, 0.99, v);
    for (let x = 0; x < 512; x++) {
      const u = x / 512;
      const paper = tileFbm(u * 0.7, v * 2.0, 6, 3, 31);
      const lent = tileFbm(u * 0.45, v * 5.2, 8, 3, 97);
      const dark = smoothstep(0.67, 0.76, lent) * (1 - moss * 0.6);
      const rCol = 216 + (paper - 0.5) * 28;
      const gCol = 209 + (paper - 0.5) * 26;
      const bCol = 195 + (paper - 0.5) * 24;
      const idx = (y * 512 + x) * 4;
      bbImg.data[idx] = Math.round((rCol * (1 - dark) + 46 * dark) * (1 - moss * 0.55) + 58 * (moss * 0.55));
      bbImg.data[idx + 1] = Math.round((gCol * (1 - dark) + 42 * dark) * (1 - moss * 0.55) + 64 * (moss * 0.55));
      bbImg.data[idx + 2] = Math.round((bCol * (1 - dark) + 38 * dark) * (1 - moss * 0.55) + 42 * (moss * 0.55));
      bbImg.data[idx + 3] = 255;
    }
  }
  bb.putImageData(bbImg, 0, 0);
  const birchBarkColor = finalizeTex(bbC, 1, true, aniso);

  // 9. Palm bark (512px smooth fibrous light-brown bark with soft irregular scars — NO zebra stripes!)
  const [pbC, pb] = makeCanvas(512);
  const [pbbC, pbb] = makeCanvas(512);
  const pbImg = pb.createImageData(512, 512);
  const pbbImg = pbb.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    const v = y / 512;
    for (let x = 0; x < 512; x++) {
      const u = x / 512;
      const fiber = tileFbm(u * 2.5, v * 0.5, 10, 4, 211);
      const warp = (tileFbm(u, v, 4, 2, 233) - 0.5) * 0.08;
      // Soft irregular ring scars spaced gently with natural wobble (never alternating high-contrast bands!)
      const ringWave = Math.sin((v + warp) * Math.PI * 14);
      const scar = smoothstep(0.72, 0.98, ringWave) * (0.35 + tileFbm(u, v * 2, 6, 2, 251) * 0.65);
      const mottle = tileFbm(u, v, 6, 3, 277);
      const rCol = 136 + (mottle - 0.5) * 24 + (fiber - 0.5) * 22 - scar * 26;
      const gCol = 108 + (mottle - 0.5) * 20 + (fiber - 0.5) * 18 - scar * 22;
      const bCol = 78 + (mottle - 0.5) * 14 + (fiber - 0.5) * 12 - scar * 16;
      const idx = (y * 512 + x) * 4;
      pbImg.data[idx] = Math.max(40, Math.min(200, Math.round(rCol)));
      pbImg.data[idx + 1] = Math.max(32, Math.min(180, Math.round(gCol)));
      pbImg.data[idx + 2] = Math.max(24, Math.min(140, Math.round(bCol)));
      pbImg.data[idx + 3] = 255;

      const bv = Math.max(20, Math.min(240, Math.round(128 + (fiber - 0.5) * 70 - scar * 55)));
      pbbImg.data[idx] = pbbImg.data[idx + 1] = pbbImg.data[idx + 2] = bv;
      pbbImg.data[idx + 3] = 255;
    }
  }
  pb.putImageData(pbImg, 0, 0);
  pbb.putImageData(pbbImg, 0, 0);
  const palmBarkColor = finalizeTex(pbC, 1, true, aniso);
  const palmBarkBump = finalizeTex(pbbC, 1, false, aniso);

  // 9b. Palm frond alpha-cutout feathery branch texture (512×512)
  const [pfC, pf] = makeCanvas(512);
  pf.clearRect(0, 0, 512, 512);
  // Central woody rachis stem
  const stemG = pf.createLinearGradient(256, 512, 256, 20);
  stemG.addColorStop(0, '#5a6e2d');
  stemG.addColorStop(1, '#75933d');
  pf.strokeStyle = stemG;
  pf.lineWidth = 10;
  pf.lineCap = 'round';
  pf.beginPath();
  pf.moveTo(256, 510);
  pf.lineTo(256, 24);
  pf.stroke();
  // 32 pairs of lush slender arching leaflets
  for (let i = 0; i < 32; i++) {
    const t = i / 31; // 0 = base, 1 = tip
    const yBase = 490 - t * 448;
    const span = Math.sin(Math.pow(t, 0.72) * Math.PI) * 238 + 20;
    const leafW = 16.5 - t * 6.5;
    const droop = 24 * (1 - t * 0.45);
    for (const s of [-1, 1]) {
      const shade = 0.88 + Math.sin(i * 1.9 + s) * 0.12;
      const rr = Math.round((66 + t * 24) * shade);
      const gg = Math.round((118 + t * 28) * shade);
      const bb2 = Math.round((40 + t * 14) * shade);
      pf.fillStyle = `rgb(${rr},${gg},${bb2})`;
      pf.beginPath();
      pf.moveTo(256, yBase);
      pf.quadraticCurveTo(256 + s * span * 0.55, yBase - 18 - t * 6, 256 + s * span, yBase + droop);
      pf.quadraticCurveTo(256 + s * span * 0.52, yBase - 18 + leafW + 8, 256, yBase + leafW);
      pf.closePath();
      pf.fill();
    }
  }
  const palmFrondColor = finalizeTex(pfC, 1, true, aniso, true);

  // 9c. Hemp palmate serrated 5-leaflet fan texture (512×512 alphaTest)
  const [hlC, hl] = makeCanvas(512);
  hl.clearRect(0, 0, 512, 512);
  const drawLeaflet = (angle: number, len: number, width: number, tint: string) => {
    hl.save();
    hl.translate(256, 448);
    hl.rotate(angle);
    hl.fillStyle = tint;
    hl.beginPath();
    hl.moveTo(0, 0);
    // Left serrated edge
    for (let k = 1; k <= 8; k++) {
      const t = k / 8;
      const w = Math.sin(Math.pow(t, 0.72) * Math.PI) * width;
      const y = -t * len;
      hl.lineTo(-w * 1.12, y + len * 0.025);
      hl.lineTo(-w * 0.86, y);
    }
    hl.lineTo(0, -len * 1.06);
    // Right serrated edge
    for (let k = 8; k >= 1; k--) {
      const t = k / 8;
      const w = Math.sin(Math.pow(t, 0.72) * Math.PI) * width;
      const y = -t * len;
      hl.lineTo(w * 0.86, y);
      hl.lineTo(w * 1.12, y + len * 0.025);
    }
    hl.closePath();
    hl.fill();
    // Crisp central leaf vein
    hl.strokeStyle = 'rgba(138,184,78,0.68)';
    hl.lineWidth = 3;
    hl.beginPath();
    hl.moveTo(0, -8);
    hl.lineTo(0, -len * 0.96);
    hl.stroke();
    hl.restore();
  };
  drawLeaflet(-1.18, 175, 28, '#3b6d24');
  drawLeaflet(1.18, 175, 28, '#417629');
  drawLeaflet(-0.62, 275, 38, '#47802c');
  drawLeaflet(0.62, 275, 38, '#4d8730');
  drawLeaflet(0, 365, 44, '#569436');
  const hempLeafColor = finalizeTex(hlC, 1, true, aniso, true);

  // 10. Monument Concrete (weathered slabs + grime)
  const [ccC, cc] = makeCanvas(256);
  cc.fillStyle = '#848682';
  cc.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const v = 102 + Math.floor(Math.random() * 62);
    cc.fillStyle = `rgba(${v},${v},${v - 3},0.3)`;
    cc.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 9, 3 + Math.random() * 9);
  }
  cc.strokeStyle = 'rgba(34,34,36,0.42)';
  cc.lineWidth = 2;
  cc.strokeRect(0, 0, 128, 128);
  cc.strokeRect(128, 0, 128, 128);
  cc.strokeRect(0, 128, 128, 128);
  cc.strokeRect(128, 128, 128, 128);
  const grime = cc.createLinearGradient(0, 0, 0, 256);
  grime.addColorStop(0, 'rgba(40,36,30,0.22)');
  grime.addColorStop(0.5, 'rgba(0,0,0,0)');
  grime.addColorStop(1, 'rgba(40,36,30,0.32)');
  cc.fillStyle = grime;
  cc.fillRect(0, 0, 256, 256);
  const concreteColor = finalizeTex(ccC, 2, true, aniso);

  // 11. Asphalt road surface
  const [asC, as] = makeCanvas(256);
  as.fillStyle = '#383a3d';
  as.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const v = 40 + Math.floor(Math.random() * 44);
    as.fillStyle = `rgb(${v},${v},${v + 2})`;
    as.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  as.fillStyle = 'rgba(195,165,78,0.45)';
  as.fillRect(122, 16, 10, 68);
  as.fillRect(122, 144, 10, 68);
  const asphaltColor = finalizeTex(asC, 1, true, aniso);

  // 12. Wooden Loot Crate
  const [crC, cr] = makeCanvas(256);
  cr.fillStyle = '#9a7042';
  cr.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    cr.fillStyle = y % 64 === 0 ? '#a67b4b' : '#8e663b';
    cr.fillRect(0, y + 1, 256, 29);
    cr.fillStyle = '#4a3219';
    cr.fillRect(0, y, 256, 2);
  }
  cr.strokeStyle = '#4d351c';
  cr.lineWidth = 18;
  cr.strokeRect(9, 9, 238, 238);
  cr.lineWidth = 14;
  cr.beginPath();
  cr.moveTo(16, 16);
  cr.lineTo(240, 240);
  cr.stroke();
  cr.fillStyle = '#2d2d2d';
  for (const [cx, cy] of [[18, 18], [238, 18], [18, 238], [238, 238]]) {
    cr.fillRect(cx - 8, cy - 8, 16, 16);
  }
  const crateColor = finalizeTex(crC, 1, true, aniso);

  // 13. Military Crate (olive ribbed + latches + stencil)
  const [mcC, mc] = makeCanvas(256);
  mc.fillStyle = '#48543a';
  mc.fillRect(0, 0, 256, 256);
  for (let y = 24; y < 232; y += 44) {
    mc.fillStyle = '#3c472f';
    mc.fillRect(14, y, 228, 16);
    mc.fillStyle = '#5a684a';
    mc.fillRect(14, y + 16, 228, 6);
  }
  mc.strokeStyle = '#283020';
  mc.lineWidth = 16;
  mc.strokeRect(8, 8, 240, 240);
  mc.fillStyle = 'rgba(218, 210, 172, 0.72)';
  mc.font = 'bold 34px monospace';
  mc.textAlign = 'center';
  mc.fillText('ВОЕННЫЙ', 128, 142);
  mc.fillStyle = '#1f2321';
  mc.fillRect(62, 6, 24, 18);
  mc.fillRect(170, 6, 24, 18);
  const crateMilitaryColor = finalizeTex(mcC, 1, true, aniso);

  // 14. Food Crate (cardboard/wood + tape + emblem)
  const [fcC, fc] = makeCanvas(256);
  fc.fillStyle = '#b48f5c';
  fc.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i++) {
    fc.fillStyle = i % 2 === 0 ? 'rgba(130,92,48,0.22)' : 'rgba(220,192,140,0.2)';
    fc.fillRect(Math.random() * 256, Math.random() * 256, 8, 2);
  }
  fc.fillStyle = '#735834';
  fc.fillRect(0, 118, 256, 20);
  fc.fillRect(118, 0, 20, 256);
  fc.fillStyle = '#3f7d40';
  fc.fillRect(88, 64, 80, 32);
  fc.fillStyle = '#efe9d8';
  fc.font = 'bold 20px sans-serif';
  fc.textAlign = 'center';
  fc.fillText('ЕДА', 128, 87);
  const crateFoodColor = finalizeTex(fcC, 1, true, aniso);

  // 15. Elite Crate (charcoal armored + yellow/black hazard stripes)
  const [ecC, ec] = makeCanvas(256);
  ec.fillStyle = '#2d3238';
  ec.fillRect(0, 0, 256, 256);
  ec.fillStyle = '#3c434b';
  ec.fillRect(18, 18, 220, 220);
  // Hazard stripe band
  ec.save();
  ec.beginPath();
  ec.rect(18, 188, 220, 38);
  ec.clip();
  ec.fillStyle = '#d9a82b';
  ec.fillRect(18, 188, 220, 38);
  ec.fillStyle = '#1b1d20';
  for (let sx = -40; sx < 280; sx += 36) {
    ec.beginPath();
    ec.moveTo(sx, 226);
    ec.lineTo(sx + 18, 226);
    ec.lineTo(sx + 38, 188);
    ec.lineTo(sx + 20, 188);
    ec.closePath();
    ec.fill();
  }
  ec.restore();
  ec.strokeStyle = '#181c20';
  ec.lineWidth = 14;
  ec.strokeRect(7, 7, 242, 242);
  ec.fillStyle = '#d9a82b';
  ec.font = 'bold 34px monospace';
  ec.textAlign = 'center';
  ec.fillText('ЭЛИТА', 128, 128);
  const crateEliteColor = finalizeTex(ecC, 1, true, aniso);

  // 16. Barrels (Blue scrap & Red fuel)
  const [blC, bl] = makeCanvas(256);
  bl.fillStyle = '#2f5f82';
  bl.fillRect(0, 0, 256, 256);
  bl.fillStyle = '#dde6ed';
  bl.fillRect(0, 108, 256, 36);
  bl.fillStyle = '#254c68';
  bl.fillRect(0, 74, 256, 10);
  bl.fillRect(0, 174, 256, 10);
  for (let i = 0; i < 60; i++) {
    bl.fillStyle = 'rgba(110, 52, 28, 0.34)';
    bl.fillRect(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 14, 18 + Math.random() * 44);
  }
  const barrelBlueColor = finalizeTex(blC, 1, true, aniso);

  const [rdC, rd] = makeCanvas(256);
  rd.fillStyle = '#a33224';
  rd.fillRect(0, 0, 256, 256);
  rd.fillStyle = '#e0b02e';
  rd.fillRect(0, 102, 256, 46);
  rd.fillStyle = '#231f1e';
  rd.fillRect(0, 102, 256, 6);
  rd.fillRect(0, 142, 256, 6);
  for (let i = 0; i < 55; i++) {
    rd.fillStyle = 'rgba(42, 22, 16, 0.36)';
    rd.fillRect(Math.random() * 256, Math.random() * 256, 5 + Math.random() * 14, 16 + Math.random() * 40);
  }
  const barrelRedColor = finalizeTex(rdC, 1, true, aniso);

  // 17. Smooth 512×512 PBR Ore Texture Sets (FBM rock + natural thin diagonal veins + bumpMap + roughnessMap!)
  const makeOrePbrSet = (opts: {
    seed: number;
    rockLo: [number, number, number];
    rockHi: [number, number, number];
    veinColor: [number, number, number];
    veinRough: number; // 0.35..0.45 glossy crystals/metal
    rockRough: number; // 0.90 matte rock
    veinThreshold: number;
    veinSecondary?: [number, number, number];
  }) => {
    const size = 512;
    const [cc, cCtx] = makeCanvas(size);
    const [bc, bCtx] = makeCanvas(size);
    const [rc, rCtx] = makeCanvas(size);
    const cImg = cCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        // Domain-warped smooth multi-octave FBM (zero pixel camouflage squares!)
        const warpU = (tileFbm(u, v, 4, 3, opts.seed + 5) - 0.5) * 0.14;
        const warpV = (tileFbm(u, v, 4, 3, opts.seed + 17) - 0.5) * 0.14;
        const macro = tileFbm(u + warpU * 0.5, v + warpV * 0.5, 4, 5, opts.seed);
        const micro = tileFbm(u, v, 16, 3, opts.seed + 41);

        // Subtle diagonal mineral vein mask (ridge noise)
        const diag = Math.sin((u + v * 0.85 + warpU * 2.2) * Math.PI * 6);
        const diag2 = Math.sin((u * 0.7 - v + warpV * 2.0) * Math.PI * 4);
        const ridge1 = 1 - Math.abs(diag);
        const ridge2 = 1 - Math.abs(diag2);
        const veinNoise = tileFbm(u + warpU, v + warpV, 8, 3, opts.seed + 73);
        const veinRaw = Math.max(ridge1, ridge2 * 0.8) * (0.45 + veinNoise * 0.7);
        const veinMask = smoothstep(opts.veinThreshold, Math.min(0.99, opts.veinThreshold + 0.14), veinRaw);

        // Secondary cleavage / crack lines
        const crackMask = smoothstep(0.93, 0.99, ridge2) * (0.35 + micro * 0.35);

        const rockBlend = smoothstep(0.18, 0.82, macro * 0.8 + micro * 0.25);
        let r = opts.rockLo[0] + (opts.rockHi[0] - opts.rockLo[0]) * rockBlend;
        let g = opts.rockLo[1] + (opts.rockHi[1] - opts.rockLo[1]) * rockBlend;
        let b = opts.rockLo[2] + (opts.rockHi[2] - opts.rockLo[2]) * rockBlend;

        // Subtle fine quartz/mineral speckles
        const fleck = smoothstep(0.78, 0.9, micro);
        r += fleck * 18 - crackMask * 38;
        g += fleck * 18 - crackMask * 36;
        b += fleck * 17 - crackMask * 34;

        // Blend thin mineral vein
        let vr = opts.veinColor[0];
        let vg = opts.veinColor[1];
        let vb = opts.veinColor[2];
        if (opts.veinSecondary) {
          const sm = smoothstep(0.35, 0.75, tileFbm(u, v, 8, 2, opts.seed + 99));
          vr = vr + (opts.veinSecondary[0] - vr) * sm;
          vg = vg + (opts.veinSecondary[1] - vg) * sm;
          vb = vb + (opts.veinSecondary[2] - vb) * sm;
        }
        r = r + (vr - r) * veinMask;
        g = g + (vg - g) * veinMask;
        b = b + (vb - b) * veinMask;

        const idx = (y * size + x) * 4;
        cImg.data[idx] = Math.max(0, Math.min(255, Math.round(r)));
        cImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
        cImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
        cImg.data[idx + 3] = 255;

        const bumpVal = Math.max(0, Math.min(255, Math.round(115 + (macro - 0.5) * 90 + (micro - 0.5) * 52 + veinMask * 44 - crackMask * 85)));
        bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bumpVal;
        bImg.data[idx + 3] = 255;

        const roughFloat = opts.rockRough + (opts.veinRough - opts.rockRough) * veinMask;
        const rVal = Math.max(40, Math.min(250, Math.round((roughFloat + (micro - 0.5) * 0.08) * 255)));
        rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rVal;
        rImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    return {
      color: finalizeTex(cc, 1, true, aniso),
      bump: finalizeTex(bc, 1, false, aniso),
      rough: finalizeTex(rc, 1, false, aniso),
    };
  };

  const stoneOreSet = makeOrePbrSet({
    seed: 401,
    rockLo: [102, 105, 107],
    rockHi: [168, 170, 165],
    veinColor: [216, 214, 204],
    veinRough: 0.72,
    rockRough: 0.94,
    veinThreshold: 0.84,
  });
  const oreStoneColor = stoneOreSet.color;
  const oreStoneBump = stoneOreSet.bump;
  const oreStoneRough = stoneOreSet.rough;

  const metalOreSet = makeOrePbrSet({
    seed: 503,
    rockLo: [80, 74, 69],
    rockHi: [130, 122, 114],
    veinColor: [198, 114, 58],
    veinSecondary: [204, 212, 220],
    veinRough: 0.36,
    rockRough: 0.92,
    veinThreshold: 0.74,
  });
  const oreMetalColor = metalOreSet.color;
  const oreMetalBump = metalOreSet.bump;
  const oreMetalRough = metalOreSet.rough;

  const sulfurOreSet = makeOrePbrSet({
    seed: 607,
    rockLo: [106, 102, 88],
    rockHi: [152, 146, 126],
    veinColor: [236, 208, 48],
    veinSecondary: [248, 236, 118],
    veinRough: 0.42,
    rockRough: 0.92,
    veinThreshold: 0.73,
  });
  const oreSulfurColor = sulfurOreSet.color;
  const oreSulfurBump = sulfurOreSet.bump;
  const oreSulfurRough = sulfurOreSet.rough;

  // 18. Sweet-spot markers (Compact Red X w/ thin white outline, and 4-point gold-white twinkling star)
  const [sxC, sx] = makeCanvas(128);
  sx.clearRect(0, 0, 128, 128);
  sx.lineCap = 'round';
  // Thin white outline
  sx.strokeStyle = 'rgba(255,255,255,0.96)';
  sx.lineWidth = 22;
  sx.beginPath();
  sx.moveTo(26, 26); sx.lineTo(102, 102);
  sx.moveTo(102, 26); sx.lineTo(26, 102);
  sx.stroke();
  // Crisp Rust red X
  sx.strokeStyle = '#dc2626';
  sx.lineWidth = 14;
  sx.beginPath();
  sx.moveTo(26, 26); sx.lineTo(102, 102);
  sx.moveTo(102, 26); sx.lineTo(26, 102);
  sx.stroke();
  const sweetSpotXTex = finalizeTex(sxC, 1, true, 1, true);

  const [ssC, ss] = makeCanvas(128);
  ss.clearRect(0, 0, 128, 128);
  const sg = ss.createRadialGradient(64, 64, 2, 64, 64, 52);
  sg.addColorStop(0, 'rgba(255,255,255,1)');
  sg.addColorStop(0.22, 'rgba(255,232,140,0.95)');
  sg.addColorStop(0.55, 'rgba(255,195,70,0.32)');
  sg.addColorStop(1, 'rgba(255,180,50,0)');
  ss.fillStyle = sg;
  ss.fillRect(0, 0, 128, 128);
  // Crisp 4-point star
  ss.fillStyle = '#ffffff';
  ss.beginPath();
  ss.moveTo(64, 6); ss.quadraticCurveTo(68, 56, 122, 64);
  ss.quadraticCurveTo(68, 72, 64, 122);
  ss.quadraticCurveTo(60, 72, 6, 64);
  ss.quadraticCurveTo(60, 56, 64, 6);
  ss.closePath();
  ss.fill();
  const sweetSpotStarTex = finalizeTex(ssC, 1, true, 1, true);

  // 19. Monument Signs
  const [oxC, ox] = makeCanvas(256);
  ox.fillStyle = '#efe5cf';
  ox.fillRect(0, 0, 256, 256);
  ox.fillStyle = '#a82c22';
  ox.fillRect(0, 0, 256, 64);
  ox.fillRect(0, 192, 256, 64);
  ox.strokeStyle = '#332c28';
  ox.lineWidth = 8;
  ox.strokeRect(4, 4, 248, 248);
  ox.fillStyle = '#a82c22';
  ox.font = 'bold 58px sans-serif';
  ox.textAlign = 'center';
  ox.fillText('OXUM', 128, 134);
  ox.fillStyle = '#302d2a';
  ox.font = 'bold 28px sans-serif';
  ox.fillText('АЗС • ТОПЛИВО', 128, 174);
  ox.fillStyle = '#f5ecd9';
  ox.font = 'bold 30px sans-serif';
  ox.fillText('24 ЧАСА', 128, 42);
  const oxumSignTex = finalizeTex(oxC, 1, true, aniso, true);

  const [mkC, mk] = makeCanvas(256);
  mk.fillStyle = '#2c353d';
  mk.fillRect(0, 0, 256, 256);
  mk.fillStyle = '#d49a2a';
  mk.fillRect(10, 18, 236, 220);
  mk.fillStyle = '#24292e';
  mk.font = 'bold 48px sans-serif';
  mk.textAlign = 'center';
  mk.fillText('МАРКЕТ', 128, 128);
  mk.fillStyle = '#5c241b';
  mk.font = 'bold 24px sans-serif';
  mk.fillText('ПРОДУКТЫ • ВОДА', 128, 176);
  const marketSignTex = finalizeTex(mkC, 1, true, aniso, true);

  // 20. Soft radial contact shadow
  const [csC, cs] = makeCanvas(128);
  const grad = cs.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  cs.fillStyle = grad;
  cs.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(csC);

  const all = [
    terrainDetailBump,
    terrainDetailColor,
    twigColor,
    woodColor,
    woodBump,
    stoneColor,
    stoneBump,
    metalColor,
    metalBump,
    armoredColor,
    barkColor,
    birchBarkColor,
    palmBarkColor,
    palmBarkBump,
    palmFrondColor,
    hempLeafColor,
    concreteColor,
    asphaltColor,
    crateColor,
    crateMilitaryColor,
    crateFoodColor,
    crateEliteColor,
    barrelBlueColor,
    barrelRedColor,
    oreStoneColor,
    oreStoneBump,
    oreStoneRough,
    oreMetalColor,
    oreMetalBump,
    oreMetalRough,
    oreSulfurColor,
    oreSulfurBump,
    oreSulfurRough,
    sweetSpotXTex,
    sweetSpotStarTex,
    oxumSignTex,
    marketSignTex,
    contactShadow,
  ];

  return {
    terrainDetailBump,
    terrainDetailColor,
    twigColor,
    woodColor,
    woodBump,
    stoneColor,
    stoneBump,
    metalColor,
    metalBump,
    armoredColor,
    barkColor,
    birchBarkColor,
    palmBarkColor,
    palmBarkBump,
    palmFrondColor,
    hempLeafColor,
    concreteColor,
    asphaltColor,
    crateColor,
    crateMilitaryColor,
    crateFoodColor,
    crateEliteColor,
    barrelBlueColor,
    barrelRedColor,
    oreStoneColor,
    oreStoneBump,
    oreStoneRough,
    oreMetalColor,
    oreMetalBump,
    oreMetalRough,
    oreSulfurColor,
    oreSulfurBump,
    oreSulfurRough,
    sweetSpotXTex,
    sweetSpotStarTex,
    oxumSignTex,
    marketSignTex,
    contactShadow,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
