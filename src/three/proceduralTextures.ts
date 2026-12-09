import * as THREE from 'three';

export interface ProceduralTextureSet {
  grass: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  stone: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  ringGlow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Lush tropical grass texture
  const [grassC, gCtx] = makeCanvas(256);
  gCtx.fillStyle = '#4f9d52';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const shade = i % 3 === 0 ? '#5fb462' : i % 3 === 1 ? '#418944' : '#6cc26e';
    gCtx.fillStyle = shade;
    gCtx.fillRect(x, y, 3, 7);
  }
  for (let i = 0; i < 45; i++) {
    const x = (i * 53 + 17) % 256;
    const y = (i * 89 + 29) % 256;
    gCtx.fillStyle = i % 2 === 0 ? '#fde047' : '#f9a8d4';
    gCtx.beginPath();
    gCtx.arc(x, y, 2.2, 0, Math.PI * 2);
    gCtx.fill();
  }
  const grass = new THREE.CanvasTexture(grassC);
  grass.colorSpace = THREE.SRGBColorSpace;
  grass.wrapS = THREE.RepeatWrapping;
  grass.wrapT = THREE.RepeatWrapping;
  grass.repeat.set(16, 16);
  grass.anisotropy = maxAnisotropy;

  // 2. Warm timber planks texture
  const [woodC, wCtx] = makeCanvas(256);
  wCtx.fillStyle = '#8b5a2b';
  wCtx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 8; p++) {
    const y = p * 32;
    wCtx.fillStyle = p % 2 === 0 ? '#9c6633' : '#855528';
    wCtx.fillRect(0, y + 1, 256, 30);
    wCtx.fillStyle = '#5c3818';
    wCtx.fillRect(0, y, 256, 2);
    for (let g = 0; g < 14; g++) {
      wCtx.fillStyle = 'rgba(70, 40, 15, 0.25)';
      wCtx.fillRect((g * 37 + p * 19) % 256, y + 6 + (g % 18), 28, 1.5);
    }
  }
  const wood = new THREE.CanvasTexture(woodC);
  wood.colorSpace = THREE.SRGBColorSpace;
  wood.wrapS = THREE.RepeatWrapping;
  wood.wrapT = THREE.RepeatWrapping;
  wood.repeat.set(2, 10);
  wood.anisotropy = maxAnisotropy;

  // 3. Castle / monument stone texture
  const [stoneC, sCtx] = makeCanvas(256);
  sCtx.fillStyle = '#cbd5e1';
  sCtx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 32;
    for (let c = -1; c < 5; c++) {
      const bx = c * 64 + offset;
      const by = r * rowH;
      const tone = (r + c) % 3 === 0 ? '#d8e0ea' : (r + c) % 3 === 1 ? '#bfc9d6' : '#cfd8e3';
      sCtx.fillStyle = tone;
      sCtx.fillRect(bx + 2, by + 2, 60, rowH - 4);
    }
  }
  const stone = new THREE.CanvasTexture(stoneC);
  stone.colorSpace = THREE.SRGBColorSpace;
  stone.wrapS = THREE.RepeatWrapping;
  stone.wrapT = THREE.RepeatWrapping;
  stone.repeat.set(4, 4);
  stone.anisotropy = maxAnisotropy;

  // 4. Sparkling river water texture
  const [waterC, waCtx] = makeCanvas(256);
  waCtx.fillStyle = '#14b8a6';
  waCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 65; i++) {
    const x = (i * 41) % 256;
    const y = (i * 67) % 256;
    waCtx.strokeStyle = 'rgba(204, 251, 241, 0.4)';
    waCtx.lineWidth = 2;
    waCtx.beginPath();
    waCtx.arc(x, y, 8 + (i % 12), 0.2, Math.PI - 0.2);
    waCtx.stroke();
  }
  const water = new THREE.CanvasTexture(waterC);
  water.colorSpace = THREE.SRGBColorSpace;
  water.wrapS = THREE.RepeatWrapping;
  water.wrapT = THREE.RepeatWrapping;
  water.repeat.set(4, 12);
  water.anisotropy = maxAnisotropy;

  // 5. Soft radial contact shadow
  const [shadC, shCtx] = makeCanvas(128);
  const grad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 20, 0.55)');
  grad.addColorStop(0.6, 'rgba(15, 23, 20, 0.22)');
  grad.addColorStop(1, 'rgba(15, 23, 20, 0.0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadC);

  // 6. Glowing station ring
  const [ringC, rCtx] = makeCanvas(128);
  rCtx.clearRect(0, 0, 128, 128);
  rCtx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  rCtx.lineWidth = 8;
  rCtx.beginPath();
  rCtx.arc(64, 64, 52, 0, Math.PI * 2);
  rCtx.stroke();
  rCtx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  rCtx.lineWidth = 3;
  rCtx.beginPath();
  rCtx.arc(64, 64, 38, 0, Math.PI * 2);
  rCtx.stroke();
  const ringGlow = new THREE.CanvasTexture(ringC);
  ringGlow.colorSpace = THREE.SRGBColorSpace;

  return {
    grass,
    wood,
    stone,
    water,
    contactShadow,
    ringGlow,
    dispose: () => {
      grass.dispose();
      wood.dispose();
      stone.dispose();
      water.dispose();
      contactShadow.dispose();
      ringGlow.dispose();
    },
  };
}
