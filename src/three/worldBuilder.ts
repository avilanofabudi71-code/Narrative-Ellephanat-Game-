import * as THREE from 'three';
import { LEVEL_CONFIGS } from '../data/questions';
import { LevelId } from '../types/game';
import { createAnimalStationMesh } from './characters';
import { ProceduralTextureSet } from './proceduralTextures';

export interface StationHandle {
  index: number;
  position: THREE.Vector3;
  group: THREE.Group;
  beacon: THREE.Mesh;
  ring: THREE.Mesh;
  actor: THREE.Group;
  completed: boolean;
  hitbox: THREE.Mesh;
}

export interface WorldBuildResult {
  worldGroup: THREE.Group;
  stations: StationHandle[];
  butterflies: THREE.Group[];
  floatingBlocks: THREE.Mesh[];
  waterMesh: THREE.Mesh | null;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  spawnPos: THREE.Vector3;
}

function addTropicalTrees(
  parent: THREE.Group,
  positions: [number, number, number][],
  isValley = false
): void {
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: isValley ? 0x22c55e : 0x16a34a,
    roughness: 0.72,
  });

  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.45, 3.6, 8);
  const crownGeo = new THREE.DodecahedronGeometry(1.7, 1);

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, positions.length);
  const crowns = new THREE.InstancedMesh(crownGeo, leafMat, positions.length * 2);
  trunks.castShadow = false;
  crowns.castShadow = false;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  positions.forEach(([x, z, scale], i) => {
    dummy.position.set(x, 1.8 * scale, z);
    dummy.rotation.set(0, (i * 1.1) % Math.PI, ((i % 3) - 1) * 0.04);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, 3.8 * scale, z);
    dummy.scale.set(scale * 1.1, scale * 0.85, scale * 1.1);
    dummy.updateMatrix();
    crowns.setMatrixAt(i * 2, dummy.matrix);

    dummy.position.set(x + 0.5 * scale, 4.6 * scale, z - 0.3 * scale);
    dummy.scale.set(scale * 0.8, scale * 0.72, scale * 0.8);
    dummy.updateMatrix();
    crowns.setMatrixAt(i * 2 + 1, dummy.matrix);

    tint.setHSL(0.34 + ((i % 5) - 2) * 0.018, 0.68, 0.42 + (i % 3) * 0.04);
    crowns.setColorAt(i * 2, tint);
    crowns.setColorAt(i * 2 + 1, tint);
  });

  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  parent.add(trunks);
  parent.add(crowns);
}

function addFlowers(parent: THREE.Group, count: number, radius: number, excludeCenter = false): void {
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
  const petalGeo = new THREE.SphereGeometry(0.18, 8, 8);
  const petalMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  const flowers = new THREE.InstancedMesh(petalGeo, petalMat, count);
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.04, 0.32, 6), stemMat, count);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const palette = [0xf43f5e, 0xfacc15, 0xc084fc, 0xfb923c, 0x38bdf8];

  let placed = 0;
  for (let i = 0; i < count * 2 && placed < count; i++) {
    const angle = i * 2.39996;
    const dist = 4 + ((i * 7.13) % radius);
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    if (excludeCenter && Math.abs(x) < 4.5) continue;

    dummy.position.set(x, 0.16, z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    stems.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(x, 0.34, z);
    dummy.scale.set(1.2, 0.65, 1.2);
    dummy.updateMatrix();
    flowers.setMatrixAt(placed, dummy.matrix);

    color.setHex(palette[placed % palette.length]);
    flowers.setColorAt(placed, color);
    placed++;
  }
  flowers.count = placed;
  stems.count = placed;
  flowers.computeBoundingSphere();
  stems.computeBoundingSphere();
  parent.add(stems);
  parent.add(flowers);
}

function addRocks(parent: THREE.Group, coords: [number, number, number][]): void {
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 });
  const mesh = new THREE.InstancedMesh(rockGeo, rockMat, coords.length);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  coords.forEach(([x, z, s], i) => {
    dummy.position.set(x, s * 0.4, z);
    dummy.rotation.set(i * 0.4, i * 0.8, 0.2);
    dummy.scale.set(s * 1.2, s * 0.75, s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.computeBoundingSphere();
  parent.add(mesh);
}

function createButterfly(colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const wingMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.2,
    roughness: 0.4,
    side: THREE.DoubleSide,
  });
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.03, 0.16, 4, 6),
    new THREE.MeshStandardMaterial({ color: 0x1f2937 })
  );
  body.rotation.x = Math.PI / 2;
  g.add(body);

  const wGeo = new THREE.CircleGeometry(0.18, 8);
  const wingL = new THREE.Mesh(wGeo, wingMat);
  wingL.rotation.x = -Math.PI / 2;
  wingL.position.set(-0.15, 0, 0);
  wingL.name = 'wingL';
  g.add(wingL);

  const wingR = new THREE.Mesh(wGeo, wingMat);
  wingR.rotation.x = -Math.PI / 2;
  wingR.position.set(0.15, 0, 0);
  wingR.name = 'wingR';
  g.add(wingR);

  return g;
}

export function buildLevelWorld(
  levelId: LevelId,
  textures: ProceduralTextureSet
): WorldBuildResult {
  const worldGroup = new THREE.Group();
  const stations: StationHandle[] = [];
  const butterflies: THREE.Group[] = [];
  const floatingBlocks: THREE.Mesh[] = [];
  let waterMesh: THREE.Mesh | null = null;

  const config = LEVEL_CONFIGS[levelId];

  // Natural perimeter ring of distant hills (so world never ends in an indoor box)
  const hillMat = new THREE.MeshStandardMaterial({
    color: levelId === 2 ? 0x3b6e52 : 0x3f8f4f,
    roughness: 0.92,
  });
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const dist = 48 + (i % 3) * 6;
    const hill = new THREE.Mesh(new THREE.SphereGeometry(14 + (i % 4) * 3, 14, 10), hillMat);
    hill.scale.set(1.4, 0.65, 1.1);
    hill.position.set(Math.cos(ang) * dist, -1.5, Math.sin(ang) * dist);
    worldGroup.add(hill);
  }

  let bounds = { minX: -22, maxX: 22, minZ: -24, maxZ: 22 };
  let spawnPos = new THREE.Vector3(0, 0, 12);

  if (levelId === 1) {
    // LEVEL 1: THE FOREST OF WORDS
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(58, 48),
      new THREE.MeshStandardMaterial({ map: textures.grass, roughness: 0.9 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    worldGroup.add(ground);

    // Winding tropical stream on the left-bottom side
    waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(7.5, 64),
      new THREE.MeshStandardMaterial({
        map: textures.water,
        roughness: 0.18,
        metalness: 0.15,
      })
    );
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.rotation.z = 0.25;
    waterMesh.position.set(-16, 0.025, 4);
    waterMesh.receiveShadow = true;
    worldGroup.add(waterMesh);

    // Crystal Pond near station 4 (Swan)
    const pond = new THREE.Mesh(
      new THREE.CircleGeometry(6.5, 28),
      new THREE.MeshStandardMaterial({ map: textures.water, roughness: 0.15, metalness: 0.2 })
    );
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(0, 0.03, -21);
    worldGroup.add(pond);

    // Sandy footpath connecting stations
    const pathMat = new THREE.MeshStandardMaterial({ color: 0xe7d2a8, roughness: 0.95 });
    const pathCenter = new THREE.Mesh(new THREE.CircleGeometry(4.2, 24), pathMat);
    pathCenter.rotation.x = -Math.PI / 2;
    pathCenter.position.set(0, 0.015, 2);
    worldGroup.add(pathCenter);

    // Perimeter tropical trees
    const treePositions: [number, number, number][] = [];
    for (let i = 0; i < 34; i++) {
      const ang = (i / 34) * Math.PI * 2;
      const r = 25 + (i % 4) * 3.5;
      treePositions.push([Math.cos(ang) * r, Math.sin(ang) * r, 0.95 + (i % 3) * 0.2]);
    }
    treePositions.push([-6, -11, 1.1], [7, -12, 1.0], [19, 0, 1.15], [-21, -14, 1.1]);
    addTropicalTrees(worldGroup, treePositions);
    addFlowers(worldGroup, 90, 22);
    addRocks(worldGroup, [
      [-12, 6, 0.8],
      [9, 14, 0.9],
      [-7, -15, 0.7],
      [17, -14, 1.1],
    ]);

    // Fluttering butterflies
    const bColors = [0xfacc15, 0xf472b6, 0x38bdf8, 0xfb923c, 0xc084fc, 0x4ade80];
    bColors.forEach((col, i) => {
      const bf = createButterfly(col);
      bf.position.set((i - 2.5) * 4.5, 2.1, (i % 2 === 0 ? -4 : 4));
      bf.userData.basePos = bf.position.clone();
      bf.userData.phase = i * 1.3;
      butterflies.push(bf);
      worldGroup.add(bf);
    });

    spawnPos = new THREE.Vector3(0, 0, 8);
  } else if (levelId === 2) {
    // LEVEL 2: THE GRAMMAR BRIDGE
    bounds = { minX: -4.2, maxX: 4.2, minZ: -24, maxZ: 24 };
    spawnPos = new THREE.Vector3(0, 0, 21);

    // Canyon grass banks on left and right
    const bankMat = new THREE.MeshStandardMaterial({ map: textures.grass, roughness: 0.92 });
    const leftBank = new THREE.Mesh(new THREE.BoxGeometry(45, 8, 90), bankMat);
    leftBank.position.set(-29.5, -4, 0);
    leftBank.receiveShadow = true;
    worldGroup.add(leftBank);

    const rightBank = new THREE.Mesh(new THREE.BoxGeometry(45, 8, 90), bankMat);
    rightBank.position.set(29.5, -4, 0);
    rightBank.receiveShadow = true;
    worldGroup.add(rightBank);

    // Wide sparkling river below canyon
    waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 95),
      new THREE.MeshStandardMaterial({ map: textures.water, roughness: 0.16, metalness: 0.2 })
    );
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(0, -3.2, 0);
    worldGroup.add(waterMesh);

    // Magical Wooden Bridge Deck (width 10, length 52)
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(10, 0.5, 52),
      new THREE.MeshStandardMaterial({ map: textures.wood, roughness: 0.8 })
    );
    deck.position.set(0, -0.25, 0);
    deck.receiveShadow = true;
    worldGroup.add(deck);

    // Start & End stone terraces
    const terraceMat = new THREE.MeshStandardMaterial({ map: textures.stone, roughness: 0.85 });
    const startTerrace = new THREE.Mesh(new THREE.BoxGeometry(16, 1.2, 10), terraceMat);
    startTerrace.position.set(0, -0.58, 28);
    startTerrace.receiveShadow = true;
    worldGroup.add(startTerrace);

    const endTerrace = new THREE.Mesh(new THREE.BoxGeometry(18, 1.2, 12), terraceMat);
    endTerrace.position.set(0, -0.58, -28);
    endTerrace.receiveShadow = true;
    worldGroup.add(endTerrace);

    // Wooden railing posts & ropes along bridge
    const postMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.75 });
    for (let z = -22; z <= 22; z += 4) {
      [-4.7, 4.7].forEach((x) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.35, 8), postMat);
        post.position.set(x, 0.65, z);
        post.castShadow = true;
        worldGroup.add(post);
      });
    }
    [-4.7, 4.7].forEach((x) => {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 50, 8), ropeMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(x, 1.15, 0);
      worldGroup.add(rail);
    });

    // Floating Grammar Word-Blocks shimmering beside the bridge
    const blockColors = [0x38bdf8, 0xfbbf24, 0x34d399, 0xa78bfa];
    for (let i = 0; i < 12; i++) {
      const blk = new THREE.Mesh(
        new THREE.BoxGeometry(1.0, 1.0, 1.0),
        new THREE.MeshStandardMaterial({
          color: blockColors[i % blockColors.length],
          roughness: 0.3,
          metalness: 0.2,
        })
      );
      const side = i % 2 === 0 ? -7.2 : 7.2;
      blk.position.set(side, 2.2 + (i % 3) * 0.8, 18 - i * 3.4);
      blk.userData.baseY = blk.position.y;
      blk.userData.phase = i * 0.9;
      floatingBlocks.push(blk);
      worldGroup.add(blk);
    }

    // Trees on canyon banks
    const bankTrees: [number, number, number][] = [];
    for (let i = -3; i <= 3; i++) {
      bankTrees.push([-14, i * 8, 1.1], [14, i * 8, 1.1]);
    }
    addTropicalTrees(worldGroup, bankTrees);
  } else if (levelId === 3) {
    // LEVEL 3: THE PAST TENSE VALLEY
    bounds = { minX: -22, maxX: 22, minZ: -24, maxZ: 22 };
    spawnPos = new THREE.Vector3(-15, 0, 19);

    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(60, 48),
      new THREE.MeshStandardMaterial({ map: textures.grass, color: 0xd9f99d, roughness: 0.9 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    worldGroup.add(ground);

    // Valley river flowing diagonally across center
    waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 68),
      new THREE.MeshStandardMaterial({ map: textures.water, roughness: 0.16, metalness: 0.18 })
    );
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.rotation.z = -0.32;
    waterMesh.position.set(0, 0.025, 0);
    worldGroup.add(waterMesh);

    // Wooden footbridge over the valley river at z = 1
    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(11, 0.35, 4.4),
      new THREE.MeshStandardMaterial({ map: textures.wood, roughness: 0.8 })
    );
    bridge.position.set(0, 0.25, 1);
    bridge.castShadow = true;
    bridge.receiveShadow = true;
    worldGroup.add(bridge);

    // Golden story path markers connecting the 5 Memory Stones
    const pathMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      roughness: 0.8,
    });
    config.stations.forEach((st, idx) => {
      if (idx < config.stations.length - 1) {
        const next = config.stations[idx + 1];
        for (let t = 0.2; t <= 0.8; t += 0.2) {
          const px = THREE.MathUtils.lerp(st.position[0], next.position[0], t);
          const pz = THREE.MathUtils.lerp(st.position[2], next.position[2], t);
          const step = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.65, 0.08, 10), pathMat);
          step.position.set(px, 0.05, pz);
          worldGroup.add(step);
        }
      }
    });

    const valleyTrees: [number, number, number][] = [];
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2;
      const r = 25 + (i % 3) * 4;
      valleyTrees.push([Math.cos(ang) * r, Math.sin(ang) * r, 1.0 + (i % 3) * 0.2]);
    }
    addTropicalTrees(worldGroup, valleyTrees, true);
    addFlowers(worldGroup, 80, 21, true);
    addRocks(worldGroup, [
      [-18, 2, 1.2],
      [18, 10, 1.0],
      [-9, -15, 1.1],
      [11, -18, 0.9],
    ]);
  } else {
    // LEVEL 4: THE STORY CASTLE
    bounds = { minX: -20, maxX: 20, minZ: -20, maxZ: 21 };
    spawnPos = new THREE.Vector3(0, 0, 17);

    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(60, 48),
      new THREE.MeshStandardMaterial({ map: textures.grass, roughness: 0.88 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    worldGroup.add(ground);

    // Royal Stone Courtyard Plaza
    const plaza = new THREE.Mesh(
      new THREE.BoxGeometry(36, 0.16, 36),
      new THREE.MeshStandardMaterial({ map: textures.stone, roughness: 0.82 })
    );
    plaza.position.set(0, 0.02, 0);
    plaza.receiveShadow = true;
    worldGroup.add(plaza);

    // Sparkly Castle Lake on the right & rear
    waterMesh = new THREE.Mesh(
      new THREE.CircleGeometry(14, 32),
      new THREE.MeshStandardMaterial({ map: textures.water, roughness: 0.14, metalness: 0.22 })
    );
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(22, 0.04, -4);
    worldGroup.add(waterMesh);

    // Grand Fantasy Castle Keep at z = -22
    const wallMat = new THREE.MeshStandardMaterial({ map: textures.stone, color: 0xe2e8f0, roughness: 0.78 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.75 });

    const keep = new THREE.Mesh(new THREE.BoxGeometry(16, 9, 6), wallMat);
    keep.position.set(0, 4.5, -22);
    keep.castShadow = true;
    keep.receiveShadow = true;
    worldGroup.add(keep);

    const centralTower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 13, 14), wallMat);
    centralTower.position.set(0, 6.5, -22);
    centralTower.castShadow = true;
    worldGroup.add(centralTower);

    const centralRoof = new THREE.Mesh(new THREE.ConeGeometry(3.3, 4.5, 14), roofMat);
    centralRoof.position.set(0, 15.2, -22);
    worldGroup.add(centralRoof);

    const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), goldMat);
    spire.position.set(0, 18.0, -22);
    worldGroup.add(spire);

    [-8.5, 8.5].forEach((tx) => {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 11, 12), wallMat);
      tower.position.set(tx, 5.5, -20.5);
      tower.castShadow = true;
      worldGroup.add(tower);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.7, 3.8, 12), roofMat);
      roof.position.set(tx, 12.8, -20.5);
      worldGroup.add(roof);
    });

    // Castle Arch Doorway
    const door = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.2, 0.6, 16, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 })
    );
    door.rotation.z = Math.PI / 2;
    door.rotation.y = Math.PI / 2;
    door.position.set(0, 2.2, -18.8);
    worldGroup.add(door);

    const castleTrees: [number, number, number][] = [];
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const r = 27 + (i % 3) * 3;
      if (Math.cos(ang) > 0.35 && Math.abs(Math.sin(ang)) < 0.5) continue; // Keep lake open
      castleTrees.push([Math.cos(ang) * r, Math.sin(ang) * r, 1.05]);
    }
    addTropicalTrees(worldGroup, castleTrees);
    addFlowers(worldGroup, 60, 23, true);
  }

  // Build Interactive Stations for this level
  config.stations.forEach((st) => {
    const { group, beacon, ring, actor } = createAnimalStationMesh(st.theme, textures.ringGlow);
    group.position.set(st.position[0], st.position[1], st.position[2]);

    // Invisible simplified hitbox for effortless click/tap raycasting
    const hitbox = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.1, 4.5, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitbox.position.y = 2.2;
    hitbox.userData.stationIndex = st.index;
    hitbox.layers.set(1);
    group.add(hitbox);

    worldGroup.add(group);
    stations.push({
      index: st.index,
      position: new THREE.Vector3(st.position[0], st.position[1], st.position[2]),
      group,
      beacon,
      ring,
      actor,
      completed: false,
      hitbox,
    });
  });

  return {
    worldGroup,
    stations,
    butterflies,
    floatingBlocks,
    waterMesh,
    bounds,
    spawnPos,
  };
}
