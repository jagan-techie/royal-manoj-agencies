import * as THREE from 'three';

export interface VehicleTextureSet {
  tyreTreadColor: THREE.CanvasTexture;
  tyreTreadBump: THREE.CanvasTexture;
  grilleColor: THREE.CanvasTexture;
  grilleBump: THREE.CanvasTexture;
  corrugatedVertBump: THREE.CanvasTexture;
  corrugatedHorizBump: THREE.CanvasTexture;
  paintRoughness: THREE.CanvasTexture;
  ventLouverBump: THREE.CanvasTexture;
  headlampBolero: THREE.CanvasTexture;
  headlampLED: THREE.CanvasTexture;
  brushedMetalBump: THREE.CanvasTexture;
  studioFloorMap: THREE.CanvasTexture;
  turntableRingMap: THREE.CanvasTexture;
  exhaustPerforatedBump: THREE.CanvasTexture;
}

let cached: VehicleTextureSet | null = null;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalize(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Lazily generates and caches crisp procedural PBR textures in memory (zero network latency). */
export function getVehicleTextures(): VehicleTextureSet {
  if (cached) return cached;

  // 1. All-Terrain Tyre Tread (color + deep chevron lug bumpMap)
  const [ttC, ttCtx] = makeCanvas(256, 512);
  const [ttB, tbCtx] = makeCanvas(256, 512);
  ttCtx.fillStyle = '#15181D';
  ttCtx.fillRect(0, 0, 256, 512);
  tbCtx.fillStyle = '#101010';
  tbCtx.fillRect(0, 0, 256, 512);

  const rows = 16;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    // Left shoulder lug
    ttCtx.fillStyle = '#232830';
    tbCtx.fillStyle = '#E8E8E8';
    ttCtx.fillRect(10, y + 4, 52, rowH * 0.62);
    tbCtx.fillRect(10, y + 4, 52, rowH * 0.62);
    // Right shoulder lug (staggered)
    const yOff = (y + rowH * 0.5) % 512;
    ttCtx.fillRect(194, yOff + 4, 52, rowH * 0.62);
    tbCtx.fillRect(194, yOff + 4, 52, rowH * 0.62);
    // Center angled chevron blocks
    ttCtx.save();
    tbCtx.save();
    ttCtx.translate(100, y + rowH * 0.5);
    tbCtx.translate(100, y + rowH * 0.5);
    ttCtx.rotate(-0.28);
    tbCtx.rotate(-0.28);
    ttCtx.fillStyle = '#252A33';
    tbCtx.fillStyle = '#F2F2F2';
    ttCtx.fillRect(-24, -rowH * 0.28, 48, rowH * 0.56);
    tbCtx.fillRect(-24, -rowH * 0.28, 48, rowH * 0.56);
    ttCtx.restore();
    tbCtx.restore();

    ttCtx.save();
    tbCtx.save();
    ttCtx.translate(156, yOff + rowH * 0.5);
    tbCtx.translate(156, yOff + rowH * 0.5);
    ttCtx.rotate(0.28);
    tbCtx.rotate(0.28);
    ttCtx.fillStyle = '#252A33';
    tbCtx.fillStyle = '#F2F2F2';
    ttCtx.fillRect(-24, -rowH * 0.28, 48, rowH * 0.56);
    tbCtx.fillRect(-24, -rowH * 0.28, 48, rowH * 0.56);
    ttCtx.restore();
    tbCtx.restore();
  }
  // Longitudinal water channels
  ttCtx.fillStyle = '#0D1014';
  tbCtx.fillStyle = '#050505';
  [66, 124, 182].forEach((x) => {
    ttCtx.fillRect(x, 0, 8, 512);
    tbCtx.fillRect(x, 0, 8, 512);
  });

  // 2. Radiator Honeycomb Grille Mesh
  const [grC, grCtx] = makeCanvas(128, 128);
  const [grB, gbCtx] = makeCanvas(128, 128);
  grCtx.fillStyle = '#0A0D12';
  grCtx.fillRect(0, 0, 128, 128);
  gbCtx.fillStyle = '#080808';
  gbCtx.fillRect(0, 0, 128, 128);
  grCtx.strokeStyle = '#3B424D';
  grCtx.lineWidth = 3;
  gbCtx.strokeStyle = '#DCDCDC';
  gbCtx.lineWidth = 3;
  const step = 16;
  for (let y = 0; y <= 128 + step; y += step) {
    for (let x = 0; x <= 128 + step; x += step) {
      const xo = ((y / step) % 2) * (step / 2);
      grCtx.beginPath();
      grCtx.moveTo(x + xo, y - step / 2);
      grCtx.lineTo(x + xo + step / 2, y);
      grCtx.lineTo(x + xo, y + step / 2);
      grCtx.lineTo(x + xo - step / 2, y);
      grCtx.closePath();
      grCtx.stroke();

      gbCtx.beginPath();
      gbCtx.moveTo(x + xo, y - step / 2);
      gbCtx.lineTo(x + xo + step / 2, y);
      gbCtx.lineTo(x + xo, y + step / 2);
      gbCtx.lineTo(x + xo - step / 2, y);
      gbCtx.closePath();
      gbCtx.stroke();
    }
  }

  // 3. Corrugated Container Steel (vertical ribs — Eicher high-cube!)
  const [cvB, cvCtx] = makeCanvas(512, 128);
  cvCtx.fillStyle = '#707070';
  cvCtx.fillRect(0, 0, 512, 128);
  for (let x = 0; x < 512; x += 24) {
    const grad = cvCtx.createLinearGradient(x, 0, x + 24, 0);
    grad.addColorStop(0.0, '#1C1C1C');
    grad.addColorStop(0.18, '#E6E6E6');
    grad.addColorStop(0.55, '#EBEBEB');
    grad.addColorStop(0.76, '#1C1C1C');
    grad.addColorStop(1.0, '#181818');
    cvCtx.fillStyle = grad;
    cvCtx.fillRect(x, 0, 24, 128);
  }

  // 4. Corrugated Cargo Bed (horizontal ribs — Bolero!)
  const [chB, chCtx] = makeCanvas(128, 256);
  chCtx.fillStyle = '#6E6E6E';
  chCtx.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y += 52) {
    const grad = chCtx.createLinearGradient(0, y, 0, y + 52);
    grad.addColorStop(0.0, '#1A1A1A');
    grad.addColorStop(0.22, '#DFDFDF');
    grad.addColorStop(0.5, '#EAEAEA');
    grad.addColorStop(0.72, '#1A1A1A');
    grad.addColorStop(1.0, '#4A4A4A');
    chCtx.fillStyle = grad;
    chCtx.fillRect(0, y, 128, 52);
  }

  // 5. Satin Automotive Paint Micro-Roughness
  const [prC, prCtx] = makeCanvas(256, 256);
  prCtx.fillStyle = '#585858';
  prCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const v = 78 + (i % 26);
    prCtx.fillStyle = `rgb(${v},${v},${v})`;
    prCtx.fillRect(x, y, 2, 2);
  }

  // 6. Cab B-Pillar Louver Vent
  const [vlB, vlCtx] = makeCanvas(64, 256);
  vlCtx.fillStyle = '#606060';
  vlCtx.fillRect(0, 0, 64, 256);
  for (let y = 14; y < 242; y += 18) {
    vlCtx.fillStyle = '#0D0D0D';
    vlCtx.fillRect(8, y, 48, 8);
    vlCtx.fillStyle = '#E0E0E0';
    vlCtx.fillRect(8, y + 8, 48, 4);
  }

  // 7. Crystal Multi-Reflector Headlamp Texture (Bolero)
  const [hlB, hbCtx] = makeCanvas(256, 160);
  hbCtx.fillStyle = '#1B2028';
  hbCtx.fillRect(0, 0, 256, 160);
  // Chrome reflector bowl
  const bGrad = hbCtx.createRadialGradient(118, 80, 12, 118, 80, 86);
  bGrad.addColorStop(0.0, '#FFF6E0');
  bGrad.addColorStop(0.28, '#FFFFFF');
  bGrad.addColorStop(0.55, '#9CA6B6');
  bGrad.addColorStop(0.85, '#3E4652');
  bGrad.addColorStop(1.0, '#1B2028');
  hbCtx.fillStyle = bGrad;
  hbCtx.fillRect(10, 10, 236, 140);
  // Subtle crystal lens fluting
  hbCtx.strokeStyle = 'rgba(255,255,255,0.22)';
  hbCtx.lineWidth = 2;
  for (let x = 20; x < 240; x += 14) {
    hbCtx.beginPath();
    hbCtx.moveTo(x, 12);
    hbCtx.lineTo(x, 148);
    hbCtx.stroke();
  }
  // Corner amber indicator strip
  hbCtx.fillStyle = '#F59F4E';
  hbCtx.fillRect(198, 22, 42, 116);
  // Inner bezel border
  hbCtx.strokeStyle = '#DCE3ED';
  hbCtx.lineWidth = 8;
  hbCtx.strokeRect(6, 6, 244, 148);

  // 8. Modern LED DRL Headlamp Texture (Eicher & Heavy Lorry)
  const [hlL, hlCtx] = makeCanvas(256, 160);
  hlCtx.fillStyle = '#14181F';
  hlCtx.fillRect(0, 0, 256, 160);
  // Dual projector lenses
  [82, 164].forEach((cx) => {
    const pGrad = hlCtx.createRadialGradient(cx, 72, 6, cx, 72, 34);
    pGrad.addColorStop(0.0, '#FFFFFF');
    pGrad.addColorStop(0.45, '#E4EEFF');
    pGrad.addColorStop(0.75, '#59677E');
    pGrad.addColorStop(1.0, '#1C222C');
    hlCtx.fillStyle = pGrad;
    hlCtx.beginPath();
    hlCtx.arc(cx, 72, 34, 0, Math.PI * 2);
    hlCtx.fill();
  });
  // Crisp white U-shaped LED DRL signature bar
  hlCtx.strokeStyle = '#FFFFFF';
  hlCtx.lineWidth = 10;
  hlCtx.lineJoin = 'round';
  hlCtx.beginPath();
  hlCtx.moveTo(18, 22);
  hlCtx.lineTo(18, 134);
  hlCtx.lineTo(234, 134);
  hlCtx.lineTo(234, 52);
  hlCtx.stroke();

  // 9. Brushed Stainless Fuel Tank Texture
  const [bmC, bmCtx] = makeCanvas(256, 128);
  bmCtx.fillStyle = '#A0A0A0';
  bmCtx.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y++) {
    const v = 135 + ((y * 29) % 34);
    bmCtx.fillStyle = `rgb(${v},${v},${v})`;
    bmCtx.fillRect(0, y, 256, 1);
  }

  // 10. Exhaust Stack Perforated Heat-Shield Texture (Heavy Lorry)
  const [exB, exCtx] = makeCanvas(128, 256);
  exCtx.fillStyle = '#C8C8C8';
  exCtx.fillRect(0, 0, 128, 256);
  exCtx.fillStyle = '#181818';
  for (let y = 8; y < 256; y += 16) {
    for (let x = 8; x < 128; x += 16) {
      const xo = ((y / 16) % 2) * 8;
      exCtx.beginPath();
      exCtx.arc(x + xo, y, 3.6, 0, Math.PI * 2);
      exCtx.fill();
    }
  }

  // 11. Smooth Dark Studio Cyclorama Floor Pool Map
  const [sfC, sfCtx] = makeCanvas(512, 512);
  const fGrad = sfCtx.createRadialGradient(256, 256, 16, 256, 256, 256);
  fGrad.addColorStop(0.0, '#2A303B');
  fGrad.addColorStop(0.28, '#1B2029');
  fGrad.addColorStop(0.58, '#0D131D');
  fGrad.addColorStop(0.85, '#070C17');
  fGrad.addColorStop(1.0, '#060B16');
  sfCtx.fillStyle = fGrad;
  sfCtx.fillRect(0, 0, 512, 512);
  // Subtle warm orange bounce pool toward left-rear rim
  const wGrad = sfCtx.createRadialGradient(195, 290, 6, 195, 290, 155);
  wGrad.addColorStop(0.0, 'rgba(244, 140, 72, 0.22)');
  wGrad.addColorStop(1.0, 'rgba(244, 140, 72, 0)');
  sfCtx.fillStyle = wGrad;
  sfCtx.fillRect(0, 0, 512, 512);

  // 12. Ultra-subtle Showroom Turntable Degree Ring
  const [trC, trCtx] = makeCanvas(512, 512);
  trCtx.clearRect(0, 0, 512, 512);
  trCtx.strokeStyle = 'rgba(244, 155, 90, 0.24)';
  trCtx.lineWidth = 2;
  trCtx.beginPath();
  trCtx.arc(256, 256, 232, 0, Math.PI * 2);
  trCtx.stroke();
  trCtx.strokeStyle = 'rgba(150, 165, 189, 0.14)';
  trCtx.lineWidth = 1;
  trCtx.beginPath();
  trCtx.arc(256, 256, 212, 0, Math.PI * 2);
  trCtx.stroke();
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const major = i % 6 === 0;
    const r0 = major ? 216 : 224;
    const r1 = 232;
    trCtx.strokeStyle = major ? 'rgba(248, 177, 124, 0.48)' : 'rgba(204, 213, 227, 0.18)';
    trCtx.lineWidth = major ? 2 : 1;
    trCtx.beginPath();
    trCtx.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0);
    trCtx.lineTo(256 + Math.cos(a) * r1, 256 + Math.sin(a) * r1);
    trCtx.stroke();
  }

  const tyreTreadColor = finalize(ttC, 1, 1, true);
  tyreTreadColor.center.set(0.5, 0.5);
  tyreTreadColor.rotation = Math.PI / 2;

  const tyreTreadBump = finalize(ttB, 1, 1, false);
  tyreTreadBump.center.set(0.5, 0.5);
  tyreTreadBump.rotation = Math.PI / 2;

  cached = {
    tyreTreadColor,
    tyreTreadBump,
    grilleColor: finalize(grC, 3, 2, true),
    grilleBump: finalize(grB, 3, 2, false),
    corrugatedVertBump: finalize(cvB, 2, 1, false),
    corrugatedHorizBump: finalize(chB, 1, 1, false),
    paintRoughness: finalize(prC, 2, 2, false),
    ventLouverBump: finalize(vlB, 1, 1, false),
    headlampBolero: finalize(hlB, 1, 1, true),
    headlampLED: finalize(hlL, 1, 1, true),
    brushedMetalBump: finalize(bmC, 1, 1, false),
    studioFloorMap: finalize(sfC, 1, 1, true),
    turntableRingMap: finalize(trC, 1, 1, true),
    exhaustPerforatedBump: finalize(exB, 1, 3, false),
  };

  return cached;
}
