import * as THREE from 'three';
import { StationVisualTheme } from '../types/game';

export type ElephantEmotion = 'happy' | 'curious' | 'celebrate' | 'sad';

export interface ElephantRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  earL: THREE.Group;
  earR: THREE.Group;
  trunkSeg1: THREE.Group;
  trunkSeg2: THREE.Group;
  trunkTip: THREE.Group;
  legFL: THREE.Group;
  legFR: THREE.Group;
  legBL: THREE.Group;
  legBR: THREE.Group;
  tailGroup: THREE.Group;
  browL: THREE.Mesh;
  browR: THREE.Mesh;
  setEmotion: (emotion: ElephantEmotion) => void;
  updateAnimation: (time: number, speed: number, isJumping: boolean, jumpHeight: number, emotion: ElephantEmotion) => void;
}

export function createStylizedElephant(): ElephantRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0x7c8ea6,
    roughness: 0.72,
    metalness: 0.04,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0x9fb0c5,
    roughness: 0.78,
    metalness: 0.02,
  });
  const innerEarMat = new THREE.MeshStandardMaterial({
    color: 0xf4a8b8,
    roughness: 0.85,
    metalness: 0.0,
  });
  const tuskMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e7,
    roughness: 0.28,
    metalness: 0.08,
  });
  const toenailMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.4,
    metalness: 0.05,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.15 });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.65,
    metalness: 0.05,
  });

  // 1. Primary Torso
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.95, 24, 18), skinMat);
  torso.scale.set(0.95, 0.92, 1.28);
  torso.position.set(0, 1.32, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Belly patch
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.74, 18, 14), bellyMat);
  belly.scale.set(0.85, 0.7, 1.05);
  belly.position.set(0, 1.12, 0.05);
  bodyPivot.add(belly);

  // Adventurer kindness scarf around neck
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.11, 12, 24), scarfMat);
  scarf.rotation.x = Math.PI / 2 - 0.22;
  scarf.position.set(0, 1.62, 0.72);
  scarf.castShadow = true;
  bodyPivot.add(scarf);

  const scarfKnot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.12), scarfMat);
  scarfKnot.position.set(0.28, 1.38, 1.18);
  scarfKnot.rotation.z = -0.35;
  bodyPivot.add(scarfKnot);

  // 2. Four Articulated Legs (bottom-center grounded at y = 0)
  function makeLeg(x: number, z: number): THREE.Group {
    const hip = new THREE.Group();
    hip.position.set(x, 0.9, z);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.85, 16), skinMat);
    col.position.y = -0.42;
    col.castShadow = true;
    hip.add(col);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.29, 0.14, 16), skinMat);
    pad.position.y = -0.83;
    pad.castShadow = true;
    hip.add(pad);
    // 3 cute toenails
    for (let n = -1; n <= 1; n++) {
      const nail = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), toenailMat);
      nail.position.set(n * 0.1, -0.86, 0.25);
      hip.add(nail);
    }
    bodyPivot.add(hip);
    return hip;
  }

  const legFL = makeLeg(-0.48, 0.62);
  const legFR = makeLeg(0.48, 0.62);
  const legBL = makeLeg(-0.48, -0.58);
  const legBR = makeLeg(0.48, -0.58);

  // 3. Tail with tuft
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 1.4, -1.16);
  const tailCord = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.68, 10), skinMat);
  tailCord.position.set(0, -0.28, -0.1);
  tailCord.rotation.x = 0.35;
  tailGroup.add(tailCord);
  const tailTuft = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 10), pupilMat);
  tailTuft.position.set(0, -0.62, -0.22);
  tailTuft.rotation.x = Math.PI + 0.35;
  tailGroup.add(tailTuft);
  bodyPivot.add(tailGroup);

  // 4. Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.92, 0.96);
  bodyPivot.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.7, 24, 18), skinMat);
  cranium.scale.set(1.02, 0.98, 0.98);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Cheeks
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xf497a9, roughness: 0.9 });
  const cheekL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), cheekMat);
  cheekL.scale.set(1, 0.7, 0.5);
  cheekL.position.set(-0.46, -0.15, 0.48);
  headGroup.add(cheekL);
  const cheekR = cheekL.clone();
  cheekR.position.x = 0.46;
  headGroup.add(cheekR);

  // Eyes + Eyebrows
  function makeEye(side: number): THREE.Mesh {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.34, 0.14, 0.56);
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 14), eyeWhiteMat);
    white.scale.set(0.9, 1.1, 0.55);
    eyeGroup.add(white);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), pupilMat);
    pupil.position.set(0, 0, 0.05);
    eyeGroup.add(pupil);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeWhiteMat);
    glint.position.set(0.025, 0.03, 0.11);
    eyeGroup.add(glint);
    headGroup.add(eyeGroup);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.05), pupilMat);
    brow.position.set(side * 0.34, 0.31, 0.58);
    headGroup.add(brow);
    return brow;
  }

  const browL = makeEye(-1);
  const browR = makeEye(1);

  // Floppy Ears
  function makeEar(side: number): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.62, 0.1, -0.05);
    const outer = new THREE.Mesh(new THREE.SphereGeometry(0.56, 18, 14), skinMat);
    outer.scale.set(0.24, 1.05, 0.85);
    outer.position.set(side * 0.16, -0.06, -0.1);
    outer.rotation.y = side * -0.25;
    outer.castShadow = true;
    pivot.add(outer);

    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.41, 14, 12), innerEarMat);
    inner.scale.set(0.18, 0.9, 0.72);
    inner.position.set(side * 0.19, -0.06, -0.04);
    inner.rotation.y = side * -0.25;
    pivot.add(inner);

    headGroup.add(pivot);
    return pivot;
  }

  const earL = makeEar(-1);
  const earR = makeEar(1);

  // Ivory Tusks
  function makeTusk(side: number): void {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.24, -0.26, 0.45),
      new THREE.Vector3(side * 0.32, -0.34, 0.72),
      new THREE.Vector3(side * 0.28, -0.18, 0.95),
    ]);
    const tuskGeo = new THREE.TubeGeometry(curve, 12, 0.065, 10, false);
    const tusk = new THREE.Mesh(tuskGeo, tuskMat);
    tusk.castShadow = true;
    headGroup.add(tusk);
  }
  makeTusk(-1);
  makeTusk(1);

  // Multi-segment Articulated Trunk
  const trunkSeg1 = new THREE.Group();
  trunkSeg1.position.set(0, -0.16, 0.62);
  headGroup.add(trunkSeg1);
  const tMesh1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.52, 14), skinMat);
  tMesh1.position.set(0, -0.2, 0.1);
  tMesh1.rotation.x = -0.35;
  tMesh1.castShadow = true;
  trunkSeg1.add(tMesh1);

  const trunkSeg2 = new THREE.Group();
  trunkSeg2.position.set(0, -0.44, 0.18);
  trunkSeg1.add(trunkSeg2);
  const tMesh2 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.48, 14), skinMat);
  tMesh2.position.set(0, -0.2, 0.08);
  tMesh2.rotation.x = -0.35;
  tMesh2.castShadow = true;
  trunkSeg2.add(tMesh2);

  const trunkTip = new THREE.Group();
  trunkTip.position.set(0, -0.42, 0.16);
  trunkSeg2.add(trunkTip);
  const tipMesh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), skinMat);
  tipMesh.scale.set(1, 1.1, 1.25);
  trunkTip.add(tipMesh);

  const setEmotion = (emotion: ElephantEmotion) => {
    if (emotion === 'happy' || emotion === 'celebrate') {
      browL.rotation.z = 0.14;
      browR.rotation.z = -0.14;
      browL.position.y = 0.33;
      browR.position.y = 0.33;
    } else if (emotion === 'curious') {
      browL.rotation.z = 0.22;
      browR.rotation.z = 0.05;
      browL.position.y = 0.35;
      browR.position.y = 0.3;
    } else {
      browL.rotation.z = -0.25;
      browR.rotation.z = 0.25;
      browL.position.y = 0.29;
      browR.position.y = 0.29;
    }
  };

  const updateAnimation = (
    time: number,
    speed: number,
    isJumping: boolean,
    jumpHeight: number,
    emotion: ElephantEmotion
  ) => {
    const moving = speed > 0.25;
    const strideFreq = moving ? 8.5 : 2.2;
    const strideAmp = moving ? Math.min(0.55, speed * 0.08) : 0.0;

    // Legs alternating gait
    legFL.rotation.x = Math.sin(time * strideFreq) * strideAmp;
    legBR.rotation.x = Math.sin(time * strideFreq) * strideAmp;
    legFR.rotation.x = -Math.sin(time * strideFreq) * strideAmp;
    legBL.rotation.x = -Math.sin(time * strideFreq) * strideAmp;

    // Body bounce & breathing
    const walkBob = moving ? Math.abs(Math.sin(time * strideFreq)) * 0.09 : Math.sin(time * 2.1) * 0.025;
    bodyPivot.position.y = jumpHeight + walkBob;
    bodyPivot.rotation.z = moving ? Math.sin(time * strideFreq) * 0.04 : 0;

    // Ears flap gently or enthusiastically on celebrate
    const earAmp = emotion === 'celebrate' ? 0.32 : moving ? 0.18 : 0.08;
    const earSpeed = emotion === 'celebrate' ? 8 : 2.5;
    earL.rotation.y = Math.sin(time * earSpeed) * earAmp;
    earR.rotation.y = -Math.sin(time * earSpeed) * earAmp;

    // Trunk wave / celebration curl
    if (emotion === 'celebrate') {
      trunkSeg1.rotation.x = -1.2 + Math.sin(time * 7) * 0.2;
      trunkSeg2.rotation.x = -0.6;
      headGroup.rotation.x = -0.18 + Math.sin(time * 5) * 0.08;
    } else if (emotion === 'sad') {
      trunkSeg1.rotation.x = 0.32;
      trunkSeg2.rotation.x = 0.25;
      headGroup.rotation.x = 0.16;
    } else {
      trunkSeg1.rotation.x = Math.sin(time * 2.2) * 0.12 - (isJumping ? 0.4 : 0.05);
      trunkSeg2.rotation.x = Math.sin(time * 2.2 + 0.6) * 0.16 - 0.15;
      headGroup.rotation.x = Math.sin(time * 1.6) * 0.04;
    }

    // Tail wag
    tailGroup.rotation.z = Math.sin(time * (moving ? 7 : 3)) * 0.18;
  };

  setEmotion('happy');

  return {
    root,
    bodyPivot,
    headGroup,
    earL,
    earR,
    trunkSeg1,
    trunkSeg2,
    trunkTip,
    legFL,
    legFR,
    legBL,
    legBR,
    tailGroup,
    browL,
    browR,
    setEmotion,
    updateAnimation,
  };
}

export function createAnimalStationMesh(
  theme: StationVisualTheme,
  ringTexture: THREE.Texture
): { group: THREE.Group; beacon: THREE.Mesh; ring: THREE.Mesh; actor: THREE.Group } {
  const group = new THREE.Group();

  // Pedestal / glowing ring on the ground
  const ringMat = new THREE.MeshBasicMaterial({
    map: ringTexture,
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  group.add(ring);

  // Floating star beacon above station
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.5,
  });
  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), beaconMat);
  beacon.position.y = 3.6;
  group.add(beacon);

  const actor = new THREE.Group();
  group.add(actor);

  if (theme === 'animal-rabbit') {
    const fur = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 });
    const pink = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.8 });
    const eye = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.2 });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 14), fur);
    body.scale.set(0.95, 1.1, 1.15);
    body.position.y = 0.55;
    body.castShadow = true;
    actor.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), fur);
    head.position.set(0, 1.15, 0.25);
    head.castShadow = true;
    actor.add(head);

    [-0.14, 0.14].forEach((x) => {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.45, 6, 10), fur);
      ear.position.set(x, 1.65, 0.18);
      ear.rotation.z = x > 0 ? -0.15 : 0.15;
      ear.castShadow = true;
      actor.add(ear);

      const eMesh = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eye);
      eMesh.position.set(x * 1.1, 1.2, 0.56);
      actor.add(eMesh);
    });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), pink);
    nose.position.set(0, 1.1, 0.61);
    actor.add(nose);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), fur);
    tail.position.set(0, 0.42, -0.55);
    actor.add(tail);
  } else if (theme === 'animal-monkey') {
    const brown = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });
    const tan = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.85 });
    const eye = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.2 });
    const bananaMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.55, 8, 14), brown);
    body.position.y = 0.72;
    body.castShadow = true;
    actor.add(body);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), tan);
    belly.position.set(0, 0.7, 0.2);
    actor.add(belly);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), brown);
    head.position.set(0, 1.38, 0.05);
    head.castShadow = true;
    actor.add(head);

    const face = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), tan);
    face.position.set(0, 1.34, 0.22);
    actor.add(face);

    [-0.35, 0.35].forEach((x) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), tan);
      ear.scale.set(0.5, 1, 0.8);
      ear.position.set(x, 1.4, 0);
      actor.add(ear);
    });
    [-0.1, 0.1].forEach((x) => {
      const eMesh = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eye);
      eMesh.position.set(x, 1.42, 0.46);
      actor.add(eMesh);
    });

    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.45, -0.32),
      new THREE.Vector3(0, 0.75, -0.75),
      new THREE.Vector3(0.25, 1.25, -0.65),
    ]);
    const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 12, 0.05, 8, false), brown);
    actor.add(tail);

    const banana = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.35, 8), bananaMat);
    banana.position.set(0.45, 0.9, 0.25);
    banana.rotation.z = 0.6;
    actor.add(banana);
  } else if (theme === 'animal-frog') {
    const green = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.45 });
    const lightGreen = new THREE.MeshStandardMaterial({ color: 0xbef264, roughness: 0.65 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7 });
    const eye = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.15 });

    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.08, 24), padMat);
    pad.position.y = 0.05;
    actor.add(pad);

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 14), green);
    body.scale.set(1.15, 0.85, 1.1);
    body.position.y = 0.48;
    body.castShadow = true;
    actor.add(body);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 12), lightGreen);
    belly.position.set(0, 0.42, 0.22);
    actor.add(belly);

    [-0.22, 0.22].forEach((x) => {
      const bump = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), green);
      bump.position.set(x, 0.88, 0.24);
      actor.add(bump);
      const eMesh = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), eye);
      eMesh.position.set(x, 0.9, 0.36);
      actor.add(eMesh);
    });
  } else if (theme === 'animal-fox-tiger') {
    const orange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.65 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
    const white = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 });

    // Stylized Tiger
    const tBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.85, 8, 14), orange);
    tBody.rotation.x = Math.PI / 2;
    tBody.position.set(-0.55, 0.72, 0);
    tBody.castShadow = true;
    actor.add(tBody);

    const tHead = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), orange);
    tHead.position.set(-0.55, 1.08, 0.62);
    tHead.castShadow = true;
    actor.add(tHead);

    [-0.18, 0, 0.18].forEach((zOff) => {
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.045, 8, 18), stripeMat);
      stripe.position.set(-0.55, 0.74, zOff);
      actor.add(stripe);
    });
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), white);
    muzzle.position.set(-0.55, 0.98, 0.96);
    actor.add(muzzle);

    // Stylized Fox beside tiger
    const foxRed = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.7 });
    const fBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.55, 8, 12), foxRed);
    fBody.rotation.x = Math.PI / 2;
    fBody.position.set(0.7, 0.5, 0);
    fBody.castShadow = true;
    actor.add(fBody);
    const fHead = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.45, 12), foxRed);
    fHead.rotation.x = Math.PI / 2;
    fHead.position.set(0.7, 0.82, 0.48);
    actor.add(fHead);
    const fTail = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.6, 10), white);
    fTail.rotation.x = -Math.PI / 3;
    fTail.position.set(0.7, 0.62, -0.55);
    actor.add(fTail);
  } else if (theme === 'animal-duck-swan') {
    const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
    const beak = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
    const scrollMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xd97706,
      emissiveIntensity: 0.25,
      roughness: 0.5,
    });

    const swanBody = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 14), white);
    swanBody.scale.set(0.9, 0.78, 1.35);
    swanBody.position.set(0, 0.52, 0);
    swanBody.castShadow = true;
    actor.add(swanBody);

    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.7, 0.4),
      new THREE.Vector3(0, 1.25, 0.58),
      new THREE.Vector3(0, 1.55, 0.42),
      new THREE.Vector3(0, 1.52, 0.62),
    ]);
    const neck = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 16, 0.11, 10, false), white);
    neck.castShadow = true;
    actor.add(neck);

    const sHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), white);
    sHead.position.set(0, 1.52, 0.64);
    actor.add(sHead);
    const sBeak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 10), beak);
    sBeak.rotation.x = Math.PI / 2;
    sBeak.position.set(0, 1.48, 0.82);
    actor.add(sBeak);

    // Floating scroll pedestal beside swan
    const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.65, 12), scrollMat);
    scroll.rotation.z = Math.PI / 4;
    scroll.position.set(1.0, 1.15, 0.2);
    actor.add(scroll);
  } else if (theme === 'bridge-gate') {
    const timber = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.75 });
    const crystal = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.5,
      roughness: 0.2,
    });

    [-2.8, 2.8].forEach((x) => {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 4.2, 12), timber);
      pillar.position.set(x, 2.1, 0);
      pillar.castShadow = true;
      actor.add(pillar);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 12), gold);
      cap.position.set(x, 4.3, 0);
      actor.add(cap);
    });
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.55, 0.6), timber);
    lintel.position.set(0, 4.15, 0);
    lintel.castShadow = true;
    actor.add(lintel);

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), crystal);
    gem.position.set(0, 4.85, 0);
    gem.name = 'gate-gem';
    actor.add(gem);

    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 5.2, 12), gold);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.45, 0);
    bar.name = 'gate-barrier';
    actor.add(bar);
  } else if (theme === 'valley-stone') {
    const stone = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
    const rune = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x059669,
      emissiveIntensity: 0.45,
      roughness: 0.25,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 0.45, 8), stone);
    base.position.y = 0.22;
    base.castShadow = true;
    actor.add(base);

    const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 2.5, 6), stone);
    obelisk.position.y = 1.65;
    obelisk.castShadow = true;
    actor.add(obelisk);

    const orb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), rune);
    orb.position.y = 3.25;
    actor.add(orb);
  } else {
    // Castle Reading Shrine (Mission A or B)
    const isMissionA = theme === 'castle-elephant-friends';
    const marble = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 });
    const bannerMat = new THREE.MeshStandardMaterial({
      color: isMissionA ? 0x059669 : 0x0284c7,
      roughness: 0.7,
    });
    const gold = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.75 });

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.45, 0.5, 12), marble);
    plinth.position.y = 0.25;
    plinth.castShadow = true;
    actor.add(plinth);

    const lectern = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 1.35, 10), marble);
    lectern.position.y = 1.1;
    lectern.castShadow = true;
    actor.add(lectern);

    const bookCover = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.68), bannerMat);
    bookCover.position.y = 1.82;
    bookCover.rotation.x = 0.35;
    actor.add(bookCover);

    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.16, 0.6), marble);
    pages.position.y = 1.85;
    pages.rotation.x = 0.35;
    actor.add(pages);

    [-1.1, 1.1].forEach((x) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.0, 8), gold);
      pole.position.set(x, 1.6, -0.7);
      actor.add(pole);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.9, 0.05), bannerMat);
      flag.position.set(x, 2.5, -0.7);
      actor.add(flag);
    });
  }

  return { group, beacon, ring, actor };
}
