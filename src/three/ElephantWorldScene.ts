import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LevelId } from '../types/game';
import { createStylizedElephant, ElephantEmotion, ElephantRig } from './characters';
import { createProceduralTextures, ProceduralTextureSet } from './proceduralTextures';
import { buildLevelWorld, StationHandle, WorldBuildResult } from './worldBuilder';

export interface SceneCallbacks {
  onNearestStationChange: (stationIndex: number | null) => void;
  onStationSelect: (stationIndex: number) => void;
  onStepSound: () => void;
  onJumpSound: () => void;
  onFirstFrame?: () => void;
}

// Pre-allocated math helpers (zero GC inside animation loop)
const _moveVec = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _mouseNdc = new THREE.Vector2();

export class ElephantWorldScene {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private elephant: ElephantRig;
  private contactShadow: THREE.Mesh;
  private world: WorldBuildResult | null = null;
  private particlePoints: THREE.Points;
  private particleVelocities: Float32Array;
  private particleLife = 0;

  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  // Movement & input state
  private keys: Record<string, boolean> = {};
  private joystickInput = { x: 0, y: 0 };
  private velocityY = 0;
  private jumpHeight = 0;
  private isJumping = false;
  private walkSoundCooldown = 0;
  private emotion: ElephantEmotion = 'happy';
  private emotionTimer = 0;
  private autoWalkTarget: THREE.Vector3 | null = null;
  private autoWalkStationIdx: number | null = null;

  // Third-person camera orbit offset
  private cameraYaw = 0;
  private cameraPitch = 0.42;
  private cameraDist = 11.5;
  private isDraggingCamera = false;
  private lastPointer = { x: 0, y: 0 };
  private pointerDownPos = { x: 0, y: 0 };
  private currentNearest: number | null = null;
  private paused = false;
  private hasRenderedFirstFrame = false;

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xcce8f4);
    this.scene.fog = new THREE.FogExp2(0xcce8f4, 0.0115);

    const aspect =
      (container.clientWidth || window.innerWidth) /
      (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(54, aspect, 0.2, 180);

    // Studio environment reflection for metallic/crystal accents
    try {
      const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      pmremGenerator.dispose();
    } catch {
      // Fallback gracefully on restricted GPU drivers
    }

    // Warm/Cool 3-point outdoor lighting rig
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x3f6212, 0.85);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff5db, 1.65);
    sun.position.set(18, 32, 16);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 90;
    const d = 28;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x93c5fd, 0.45);
    rim.position.set(-16, 12, -18);
    this.scene.add(rim);

    // Textures & Elephant Hero
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    this.elephant = createStylizedElephant();
    this.scene.add(this.elephant.root);

    // Soft contact shadow directly under elephant
    this.contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.8),
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadow,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      })
    );
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.03;
    this.scene.add(this.contactShadow);

    // Celebration sparkle particle pool
    const pCount = 48;
    const positions = new Float32Array(pCount * 3);
    this.particleVelocities = new Float32Array(pCount * 3);
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xfacc15,
      size: 0.38,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.particlePoints = new THREE.Points(pGeo, pMat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);

    _raycaster.layers.set(1);

    this.bindEvents();
    this.loadLevel(1);
    this.startLoop();
  }

  public loadLevel(levelId: LevelId, completedStations: number[] = []): void {
    if (this.world) {
      this.scene.remove(this.world.worldGroup);
      this.world.worldGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });
    }

    const skyByLevel: Record<LevelId, number> = {
      1: 0xcbe8f4,
      2: 0xdbeafe,
      3: 0xdcfce7,
      4: 0xe0e7ff,
    };
    const skyColor = skyByLevel[levelId];
    this.scene.background = new THREE.Color(skyColor);
    (this.scene.fog as THREE.FogExp2).color.setHex(skyColor);

    this.world = buildLevelWorld(levelId, this.textures);
    this.scene.add(this.world.worldGroup);

    this.elephant.root.position.copy(this.world.spawnPos);
    this.elephant.root.rotation.y = Math.PI; // face toward world interior (-Z)
    this.autoWalkTarget = null;
    this.autoWalkStationIdx = null;
    this.cameraYaw = 0;
    this.jumpHeight = 0;
    this.isJumping = false;

    // Snap camera immediately on level switch
    this.camera.position.set(
      this.world.spawnPos.x,
      this.world.spawnPos.y + 5.8,
      this.world.spawnPos.z + 11
    );
    this.camera.lookAt(this.world.spawnPos.x, 1.5, this.world.spawnPos.z - 2);

    this.updateCompletedStations(completedStations);
    this.currentNearest = null;
    this.callbacks.onNearestStationChange(null);
  }

  public updateCompletedStations(completedIndices: number[]): void {
    if (!this.world) return;
    this.world.stations.forEach((st: StationHandle) => {
      const done = completedIndices.includes(st.index);
      st.completed = done;
      const ringMat = st.ring.material as THREE.MeshBasicMaterial;
      const beaconMat = st.beacon.material as THREE.MeshStandardMaterial;
      if (done) {
        ringMat.color.setHex(0x10b981);
        beaconMat.color.setHex(0x34d399);
        beaconMat.emissive.setHex(0x059669);
      } else {
        ringMat.color.setHex(0xfbbf24);
        beaconMat.color.setHex(0xfacc15);
        beaconMat.emissive.setHex(0xf59e0b);
      }
      // Open Level 2 bridge barrier smoothly if gate completed
      const barrier = st.actor.getObjectByName('gate-barrier');
      if (barrier) {
        barrier.position.y = done ? 3.85 : 1.45;
      }
    });
  }

  public triggerCelebration(emotion: ElephantEmotion = 'celebrate'): void {
    this.emotion = emotion;
    this.emotionTimer = 2.4;
    this.elephant.setEmotion(emotion);

    if (emotion === 'celebrate') {
      this.triggerJump(true);
      const posAttr = this.particlePoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const origin = this.elephant.root.position;
      for (let i = 0; i < posAttr.count; i++) {
        posAttr.setXYZ(i, origin.x, origin.y + 2.2, origin.z);
        const angle = (i / posAttr.count) * Math.PI * 2;
        const speed = 2.2 + (i % 5) * 0.7;
        this.particleVelocities[i * 3] = Math.cos(angle) * speed;
        this.particleVelocities[i * 3 + 1] = 3.2 + (i % 4) * 1.1;
        this.particleVelocities[i * 3 + 2] = Math.sin(angle) * speed;
      }
      posAttr.needsUpdate = true;
      this.particleLife = 1.25;
      (this.particlePoints.material as THREE.PointsMaterial).opacity = 1;
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public setJoystickInput(x: number, y: number): void {
    this.joystickInput.x = x;
    this.joystickInput.y = y;
    if (Math.abs(x) > 0.05 || Math.abs(y) > 0.05) {
      this.autoWalkTarget = null;
      this.autoWalkStationIdx = null;
    }
  }

  public triggerJump(silent = false): void {
    if (!this.isJumping) {
      this.isJumping = true;
      this.velocityY = 7.4;
      if (!silent) this.callbacks.onJumpSound();
    }
  }

  public resetCamera(): void {
    this.cameraYaw = 0;
    this.cameraPitch = 0.42;
    this.cameraDist = 11.5;
  }

  public walkToStation(stationIndex: number): void {
    if (!this.world) return;
    const st = this.world.stations.find((s) => s.index === stationIndex);
    if (!st) return;
    const dist = this.elephant.root.position.distanceTo(st.position);
    if (dist < 4.0) {
      this.callbacks.onStationSelect(stationIndex);
    } else {
      this.autoWalkTarget = st.position.clone();
      this.autoWalkStationIdx = stationIndex;
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (
      document.activeElement instanceof HTMLInputElement ||
      document.activeElement instanceof HTMLTextAreaElement
    ) {
      return;
    }
    this.keys[e.code] = true;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      this.autoWalkTarget = null;
      this.autoWalkStationIdx = null;
    }
    if (e.code === 'Space' && !this.paused) {
      e.preventDefault();
      this.triggerJump();
    }
    if ((e.code === 'KeyE' || e.code === 'Enter') && !this.paused && this.currentNearest !== null) {
      this.callbacks.onStationSelect(this.currentNearest);
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private onPointerDown = (e: PointerEvent) => {
    this.isDraggingCamera = true;
    this.lastPointer = { x: e.clientX, y: e.clientY };
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.isDraggingCamera || this.paused) return;
    const dx = e.clientX - this.lastPointer.x;
    const dy = e.clientY - this.lastPointer.y;
    this.lastPointer = { x: e.clientX, y: e.clientY };
    this.cameraYaw -= dx * 0.0065;
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + dy * 0.005, 0.18, 0.85);
  };

  private onPointerUp = (e: PointerEvent) => {
    this.isDraggingCamera = false;
    if (this.paused || !this.world) return;
    const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (moved > 8) return; // Was a camera drag, not a click/tap

    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_mouseNdc, this.camera);
    const hitboxes = this.world.stations.map((s) => s.hitbox);
    const hits = _raycaster.intersectObjects(hitboxes, false);
    if (hits.length > 0) {
      const idx = hits[0].object.userData.stationIndex as number;
      this.walkToStation(idx);
    }
  };

  private onWheel = (e: WheelEvent) => {
    this.cameraDist = THREE.MathUtils.clamp(this.cameraDist + e.deltaY * 0.008, 7.5, 18);
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    dom.addEventListener('webglcontextlost', this.onContextLost);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const delta = Math.min(this.clock.getDelta(), 0.08);
      const elapsed = this.clock.elapsedTime;

      this.update(delta, elapsed);
      this.renderer.render(this.scene, this.camera);

      if (!this.hasRenderedFirstFrame) {
        this.hasRenderedFirstFrame = true;
        this.callbacks.onFirstFrame?.();
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private update(delta: number, elapsed: number): void {
    if (!this.world) return;

    // Emotion decay
    if (this.emotionTimer > 0) {
      this.emotionTimer -= delta;
      if (this.emotionTimer <= 0) {
        this.emotion = 'happy';
        this.elephant.setEmotion('happy');
      }
    }

    // Input vector in camera yaw space
    let ix = this.joystickInput.x;
    let iz = this.joystickInput.y;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) ix -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) ix += 1;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) iz -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) iz += 1;

    let currentSpeed = 0;
    const moveSpeed = 7.8;

    if (!this.paused) {
      if (Math.abs(ix) > 0.05 || Math.abs(iz) > 0.05) {
        const len = Math.hypot(ix, iz);
        const nx = ix / Math.max(1, len);
        const nz = iz / Math.max(1, len);
        const cos = Math.cos(this.cameraYaw);
        const sin = Math.sin(this.cameraYaw);
        _moveVec.set(nx * cos + nz * sin, 0, -nx * sin + nz * cos).normalize();
        currentSpeed = moveSpeed * Math.min(1, len);
      } else if (this.autoWalkTarget) {
        _moveVec.copy(this.autoWalkTarget).sub(this.elephant.root.position);
        _moveVec.y = 0;
        const dist = _moveVec.length();
        if (dist < 2.8) {
          const targetIdx = this.autoWalkStationIdx;
          this.autoWalkTarget = null;
          this.autoWalkStationIdx = null;
          if (targetIdx !== null) {
            this.callbacks.onStationSelect(targetIdx);
          }
        } else {
          _moveVec.normalize();
          currentSpeed = moveSpeed;
        }
      }

      if (currentSpeed > 0.1) {
        this.elephant.root.position.x += _moveVec.x * currentSpeed * delta;
        this.elephant.root.position.z += _moveVec.z * currentSpeed * delta;

        // Clamp within level bounds
        const b = this.world.bounds;
        this.elephant.root.position.x = THREE.MathUtils.clamp(
          this.elephant.root.position.x,
          b.minX,
          b.maxX
        );
        this.elephant.root.position.z = THREE.MathUtils.clamp(
          this.elephant.root.position.z,
          b.minZ,
          b.maxZ
        );

        // Smooth rotation toward movement direction
        const desiredYaw = Math.atan2(_moveVec.x, _moveVec.z);
        let diff = desiredYaw - this.elephant.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.elephant.root.rotation.y += diff * Math.min(1, delta * 10);

        this.walkSoundCooldown -= delta;
        if (this.walkSoundCooldown <= 0 && !this.isJumping) {
          this.callbacks.onStepSound();
          this.walkSoundCooldown = 0.34;
        }
      }
    }

    // Jump physics
    if (this.isJumping) {
      this.jumpHeight += this.velocityY * delta;
      this.velocityY -= 20 * delta;
      if (this.jumpHeight <= 0) {
        this.jumpHeight = 0;
        this.velocityY = 0;
        this.isJumping = false;
      }
    }

    // Ground contact shadow follows elephant
    this.contactShadow.position.x = this.elephant.root.position.x;
    this.contactShadow.position.z = this.elephant.root.position.z;
    const shadowScale = Math.max(0.55, 1 - this.jumpHeight * 0.18);
    this.contactShadow.scale.set(shadowScale, shadowScale, 1);

    // Elephant procedural animation
    this.elephant.updateAnimation(elapsed, currentSpeed, this.isJumping, this.jumpHeight, this.emotion);

    // Animate stations, butterflies, floating blocks, water
    let nearestIdx: number | null = null;
    let nearestDist = 4.2;
    this.world.stations.forEach((st) => {
      st.beacon.rotation.y = elapsed * 1.4 + st.index;
      st.beacon.position.y = 3.55 + Math.sin(elapsed * 2.4 + st.index) * 0.25;
      st.ring.rotation.z = elapsed * 0.45;
      const dist = this.elephant.root.position.distanceTo(st.position);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestIdx = st.index;
      }
    });

    if (nearestIdx !== this.currentNearest) {
      this.currentNearest = nearestIdx;
      this.callbacks.onNearestStationChange(nearestIdx);
    }

    this.world.butterflies.forEach((bf) => {
      const base = bf.userData.basePos as THREE.Vector3;
      const p = bf.userData.phase as number;
      bf.position.x = base.x + Math.cos(elapsed * 0.8 + p) * 2.4;
      bf.position.z = base.z + Math.sin(elapsed * 1.1 + p) * 2.0;
      bf.position.y = base.y + Math.sin(elapsed * 2.8 + p) * 0.35;
      bf.rotation.y = -elapsed * 0.8 - p;
      const flap = Math.sin(elapsed * 16 + p) * 0.65;
      const wL = bf.getObjectByName('wingL');
      const wR = bf.getObjectByName('wingR');
      if (wL) wL.rotation.z = flap;
      if (wR) wR.rotation.z = -flap;
    });

    this.world.floatingBlocks.forEach((blk) => {
      blk.position.y = (blk.userData.baseY as number) + Math.sin(elapsed * 1.8 + (blk.userData.phase as number)) * 0.35;
      blk.rotation.y = elapsed * 0.6;
    });

    if (this.world.waterMesh) {
      const mat = this.world.waterMesh.material as THREE.MeshStandardMaterial;
      if (mat.map) {
        mat.map.offset.y = (elapsed * 0.08) % 1;
      }
    }

    // Celebration particles
    if (this.particleLife > 0) {
      this.particleLife -= delta;
      const posAttr = this.particlePoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const vx = this.particleVelocities[i * 3];
        const vy = this.particleVelocities[i * 3 + 1];
        const vz = this.particleVelocities[i * 3 + 2];
        posAttr.setXYZ(
          i,
          posAttr.getX(i) + vx * delta,
          posAttr.getY(i) + vy * delta,
          posAttr.getZ(i) + vz * delta
        );
        this.particleVelocities[i * 3 + 1] -= 7.5 * delta;
      }
      posAttr.needsUpdate = true;
      (this.particlePoints.material as THREE.PointsMaterial).opacity = Math.max(0, this.particleLife / 1.25);
    }

    // Smooth damped third-person camera
    const horizDist = Math.cos(this.cameraPitch) * this.cameraDist;
    const vertDist = Math.sin(this.cameraPitch) * this.cameraDist + 1.4;
    _camDesired.set(
      this.elephant.root.position.x + Math.sin(this.cameraYaw) * horizDist,
      this.elephant.root.position.y + vertDist,
      this.elephant.root.position.z + Math.cos(this.cameraYaw) * horizDist
    );
    const dampAlpha = 1 - Math.exp(-6.5 * delta);
    this.camera.position.lerp(_camDesired, dampAlpha);
    _camTarget.set(
      this.elephant.root.position.x,
      this.elephant.root.position.y + 1.65,
      this.elephant.root.position.z
    );
    this.camera.lookAt(_camTarget);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('webglcontextlost', this.onContextLost);

    this.textures.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
