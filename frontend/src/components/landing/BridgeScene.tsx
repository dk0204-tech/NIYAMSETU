import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface BridgeSceneProps {
  onReady?: () => void;
  onError?: () => void;
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}

function easeOutCubic(value: number) {
  return 1 - Math.pow(1 - clamp(value), 3);
}

function easeInOutCubic(value: number) {
  const x = clamp(value);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function makeRadialTexture(size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.78)');
  g.addColorStop(0.48, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeDocumentTexture(kind: 'business' | 'regulation', variant: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 340;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const warm = kind === 'business';
  const ink = warm ? '244,239,228' : '216,178,110';

  ctx.clearRect(0, 0, 256, 340);
  ctx.fillStyle = warm ? 'rgba(244,239,228,0.045)' : 'rgba(216,178,110,0.055)';
  ctx.fillRect(0, 0, 256, 340);

  // Fine double rule frame.
  ctx.strokeStyle = `rgba(${ink},0.48)`;
  ctx.lineWidth = 2;
  ctx.strokeRect(7, 7, 242, 326);
  ctx.strokeStyle = `rgba(${ink},0.16)`;
  ctx.lineWidth = 1;
  ctx.strokeRect(13, 13, 230, 314);

  // Header mark + title block.
  ctx.fillStyle = `rgba(${ink},0.82)`;
  ctx.fillRect(24, 28, 10, 10);
  ctx.fillStyle = `rgba(${ink},0.64)`;
  ctx.fillRect(42, 29, 104 + (variant % 3) * 18, 7);
  ctx.fillStyle = `rgba(${ink},0.2)`;
  ctx.fillRect(24, 48, 208, 1);

  // Body copy as fine lines.
  ctx.fillStyle = `rgba(${ink},0.4)`;
  for (let i = 0; i < 9; i += 1) {
    const width = 72 + ((variant * 17 + i * 29) % 126);
    ctx.fillRect(24, 66 + i * 17, width, 3);
  }

  // Structured field boxes.
  ctx.strokeStyle = `rgba(${ink},0.26)`;
  ctx.lineWidth = 1;
  ctx.strokeRect(24, 230, 132 + (variant % 2) * 20, 30);
  ctx.fillStyle = `rgba(${ink},0.4)`;
  ctx.fillRect(32, 239, 72, 3);
  ctx.fillRect(32, 248, 106, 3);

  if (kind === 'regulation') {
    ctx.strokeStyle = `rgba(${ink},0.82)`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(198, 286, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(${ink},0.78)`;
    ctx.font = '600 18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('§', 198, 288);
  } else {
    ctx.fillStyle = `rgba(${ink},0.55)`;
    ctx.fillRect(168, 276, 60, 3);
    ctx.fillRect(184, 286, 44, 3);
  }

  ctx.fillStyle = `rgba(${ink},0.28)`;
  ctx.fillRect(24, 310, 74, 2);
  ctx.fillRect(108, 310, 46, 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

interface FloatingDoc {
  group: THREE.Group;
  base: THREE.Vector3;
  align: THREE.Vector3;
  rotation: THREE.Vector3;
  phase: number;
  speed: number;
}

/**
 * The hero centrepiece: a bridge between a business world (left) and a regulatory world
 * (right). It is an original scene made from thin architectural ribs, glass-like paper
 * planes and a single illuminated route through the middle.
 */
export default function BridgeScene({ onReady, onError }: BridgeSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const compact = window.matchMedia('(max-width: 820px)').matches;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (error) {
      onError?.();
      return undefined;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#06070a');
    scene.fog = new THREE.FogExp2('#06070a', compact ? 0.05 : 0.04);

    const camera = new THREE.PerspectiveCamera(41, 1, 0.1, 90);
    camera.position.set(0, 1.24, compact ? 12.4 : 11.3);
    camera.lookAt(0, 0.45, -6);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 1.85));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const root = new THREE.Group();
    root.position.x = compact ? 0 : 1.82;
    scene.add(root);

    const textures: THREE.Texture[] = [];
    const materials: THREE.Material[] = [];
    const geometries: THREE.BufferGeometry[] = [];
    const trackMaterial = <T extends THREE.Material>(material: T): T => {
      materials.push(material);
      return material;
    };
    const trackGeometry = <T extends THREE.BufferGeometry>(geometry: T): T => {
      geometries.push(geometry);
      return geometry;
    };

    const radialTexture = makeRadialTexture();
    if (radialTexture) textures.push(radialTexture);
    const docTextures = {
      business: [makeDocumentTexture('business', 1), makeDocumentTexture('business', 2)],
      regulation: [makeDocumentTexture('regulation', 3), makeDocumentTexture('regulation', 4)],
    };
    docTextures.business.forEach((t) => t && textures.push(t));
    docTextures.regulation.forEach((t) => t && textures.push(t));

    /* ---------------------------------- Light --------------------------------- */
    const ambient = new THREE.AmbientLight(0x9c8f7a, 0.42);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xe2c595, 0x06070a, 0.72);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe2b2, 2.4);
    key.position.set(5.5, 8, 5);
    scene.add(key);

    const goldLight = new THREE.PointLight(0xe7b45a, 18, 24, 2);
    goldLight.position.set(0, 1.2, -4.5);
    root.add(goldLight);

    const rim = new THREE.PointLight(0xbfc9d6, 6, 18, 2);
    rim.position.set(-4.5, 3.4, 2.5);
    root.add(rim);

    /* ---------------------------------- Floor --------------------------------- */
    const groundGeo = trackGeometry(new THREE.PlaneGeometry(90, 90));
    const groundMat = trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x07080b, metalness: 0.55, roughness: 0.28 }),
    );
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -1.25, -10);
    root.add(ground);

    const grid = new THREE.GridHelper(88, 88, 0x4a3d28, 0x1e1a13);
    grid.position.set(0, -1.22, -12);
    const gridMaterial = grid.material as THREE.Material;
    gridMaterial.transparent = true;
    gridMaterial.opacity = 0.2;
    root.add(grid);

    /* ---------------------------------- Bridge -------------------------------- */
    const bridge = new THREE.Group();
    root.add(bridge);

    const deckGeo = trackGeometry(new THREE.BoxGeometry(3.6, 0.16, 38));
    const deckMat = trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x111419,
        metalness: 0.86,
        roughness: 0.34,
        emissive: 0x2a2114,
        emissiveIntensity: 0.14,
      }),
    );
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.set(0, -0.9, -7.5);
    bridge.add(deck);

    // Rails and glowing inner edges.
    const railGeo = trackGeometry(new THREE.BoxGeometry(0.055, 0.07, 38));
    const railMat = trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x8d7447, metalness: 0.95, roughness: 0.2, emissive: 0x3b2a12, emissiveIntensity: 0.35 }),
    );
    [-1.78, 1.78].forEach((x) => {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(x, -0.56, -7.5);
      bridge.add(rail);

      const second = new THREE.Mesh(railGeo, railMat);
      second.position.set(x, -0.8, -7.5);
      bridge.add(second);
    });

    const edgeGlowGeo = trackGeometry(new THREE.BoxGeometry(0.018, 0.012, 37));
    const edgeGlowMat = trackMaterial(
      new THREE.MeshBasicMaterial({ color: 0xe0b56e, transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    [-1.66, 1.66].forEach((x) => {
      const edge = new THREE.Mesh(edgeGlowGeo, edgeGlowMat);
      edge.position.set(x, -0.805, -7.5);
      bridge.add(edge);
    });

    // Cross ties give the deck a constructed, physical rhythm.
    const tieGeo = trackGeometry(new THREE.BoxGeometry(3.38, 0.022, 0.045));
    const tieMat = trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x665436, metalness: 0.92, roughness: 0.26, emissive: 0x261b0c, emissiveIntensity: 0.3 }),
    );
    for (let i = 0; i < 32; i += 1) {
      const tie = new THREE.Mesh(tieGeo, tieMat);
      tie.position.set(0, -0.805, 9.5 - i * 1.12);
      bridge.add(tie);
    }

    // Architectural ribs receding into the haze.
    const archGeo = trackGeometry(new THREE.TorusGeometry(1.78, 0.018, 5, 54, Math.PI));
    const archMat = trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x6e5c3d, metalness: 0.95, roughness: 0.22, emissive: 0x3b2b12, emissiveIntensity: 0.5 }),
    );
    const archGlowGeo = trackGeometry(new THREE.TorusGeometry(1.69, 0.011, 4, 54, Math.PI));
    const archGlowMat = trackMaterial(
      new THREE.MeshBasicMaterial({ color: 0xd8b26e, transparent: true, opacity: 0.33, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    for (let i = 0; i < 16; i += 1) {
      const z = 8.5 - i * 2.15;
      const arch = new THREE.Mesh(archGeo, archMat);
      arch.position.set(0, -0.92, z);
      bridge.add(arch);

      if (i % 2 === 0) {
        const glow = new THREE.Mesh(archGlowGeo, archGlowMat);
        glow.position.set(0, -0.92, z);
        bridge.add(glow);
      }
    }

    // Fin-like vertical supports give the ribs a little height variation.
    const finGeo = trackGeometry(new THREE.BoxGeometry(0.03, 0.52, 0.05));
    const finMat = trackMaterial(new THREE.MeshStandardMaterial({ color: 0x3d3425, metalness: 0.9, roughness: 0.28 }));
    for (let i = 0; i < 16; i += 1) {
      const z = 8.5 - i * 2.15;
      [-1.78, 1.78].forEach((x) => {
        const fin = new THREE.Mesh(finGeo, finMat);
        fin.position.set(x, -0.5, z);
        bridge.add(fin);
      });
    }

    /* ------------------------------- Illuminated route ------------------------ */
    const routeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.77, 11),
      new THREE.Vector3(-0.28, -0.765, 6.2),
      new THREE.Vector3(0.2, -0.76, 1.4),
      new THREE.Vector3(-0.16, -0.76, -3.6),
      new THREE.Vector3(0.24, -0.755, -8.8),
      new THREE.Vector3(-0.1, -0.75, -13.8),
      new THREE.Vector3(0, -0.74, -19.5),
      new THREE.Vector3(0, -0.72, -25),
    ]);

    const routeGeo = trackGeometry(new THREE.TubeGeometry(routeCurve, 260, 0.019, 5, false));
    const routeMat = trackMaterial(new THREE.MeshBasicMaterial({ color: 0xf2c97e }));
    const route = new THREE.Mesh(routeGeo, routeMat);
    bridge.add(route);

    const routeGlowGeo = trackGeometry(new THREE.TubeGeometry(routeCurve, 140, 0.095, 5, false));
    const routeGlowMat = trackMaterial(
      new THREE.MeshBasicMaterial({ color: 0xe0a85a, transparent: true, opacity: 0.075, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    const routeGlow = new THREE.Mesh(routeGlowGeo, routeGlowMat);
    bridge.add(routeGlow);

    // Light at the far end of the bridge.
    if (radialTexture) {
      const haloMat = trackMaterial(
        new THREE.SpriteMaterial({ map: radialTexture, color: 0xf0c274, transparent: true, opacity: 0.46, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }),
      );
      const halo = new THREE.Sprite(haloMat);
      halo.scale.set(15, 11, 1);
      halo.position.set(0, 0.35, -20);
      bridge.add(halo);

      const coreMat = trackMaterial(
        new THREE.SpriteMaterial({ map: radialTexture, color: 0xffe6bb, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }),
      );
      const core = new THREE.Sprite(coreMat);
      core.scale.set(4.6, 4.6, 1);
      core.position.set(0, 0.05, -19.8);
      bridge.add(core);
    }

    /* --------------------------- Data moving on the bridge -------------------- */
    const travelCount = compact ? 44 : 72;
    const travelPositions = new Float32Array(travelCount * 3);
    const travelPhase = new Float32Array(travelCount);
    const travelSpeed = new Float32Array(travelCount);
    const rng = mulberry32(4242);
    for (let i = 0; i < travelCount; i += 1) {
      travelPhase[i] = rng();
      travelSpeed[i] = 0.55 + rng() * 0.9;
    }
    const travelGeo = trackGeometry(new THREE.BufferGeometry());
    travelGeo.setAttribute('position', new THREE.BufferAttribute(travelPositions, 3));
    const travelMat = trackMaterial(
      new THREE.PointsMaterial({
        map: radialTexture ?? undefined,
        color: 0xffe0a8,
        size: compact ? 0.11 : 0.14,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    );
    const travel = new THREE.Points(travelGeo, travelMat);
    travel.frustumCulled = false;
    bridge.add(travel);

    /* ----------------------------- Floating documents ------------------------- */
    const docs: FloatingDoc[] = [];
    const docsPerSide = compact ? 6 : 9;
    const planeGeometryCache: Record<string, THREE.PlaneGeometry> = {};
    const edgeGeometryCache: Record<string, THREE.EdgesGeometry> = {};

    const addDocument = (side: -1 | 1, index: number) => {
      const kind: 'business' | 'regulation' = side < 0 ? 'business' : 'regulation';
      const width = 0.62 + rng() * 0.38;
      const height = width * 1.3;
      const key = `${width.toFixed(2)}-${height.toFixed(2)}`;
      if (!planeGeometryCache[key]) {
        planeGeometryCache[key] = trackGeometry(new THREE.PlaneGeometry(width, height));
        edgeGeometryCache[key] = trackGeometry(new THREE.EdgesGeometry(planeGeometryCache[key]));
      }
      const planeGeo = planeGeometryCache[key];
      const edgeGeo = edgeGeometryCache[key];
      const texture = docTextures[kind][index % 2];
      const planeMat = trackMaterial(
        new THREE.MeshBasicMaterial({
          map: texture ?? undefined,
          transparent: true,
          opacity: 0.88,
          side: THREE.DoubleSide,
          depthWrite: false,
          color: 0xffffff,
        }),
      );
      const plane = new THREE.Mesh(planeGeo, planeMat);
      const edgeMat = trackMaterial(
        new THREE.LineBasicMaterial({
          color: kind === 'business' ? 0xf4efe4 : 0xd8b26e,
          transparent: true,
          opacity: kind === 'business' ? 0.28 : 0.4,
          depthWrite: false,
        }),
      );
      const edges = new THREE.LineSegments(edgeGeo, edgeMat);
      const group = new THREE.Group();
      group.add(plane, edges);

      const baseX = side * (compact ? 2.35 + rng() * 1.65 : 2.75 + rng() * 2.55);
      const baseY = 0.05 + rng() * (compact ? 3.2 : 3.9);
      const baseZ = 7.2 - rng() * 22.5;
      const alignX = side * (compact ? 1.1 + (index % 2) * 0.32 : 1.42 + (index % 2) * 0.44);
      const alignY = 0.12 + (index % 4) * 0.58;
      const rotation = new THREE.Vector3((rng() - 0.5) * 0.55, -side * (0.26 + rng() * 0.46), (rng() - 0.5) * 0.42);

      group.position.set(baseX, baseY, baseZ);
      group.rotation.set(rotation.x, rotation.y, rotation.z);
      root.add(group);

      docs.push({
        group,
        base: new THREE.Vector3(baseX, baseY, baseZ),
        align: new THREE.Vector3(alignX, alignY, baseZ),
        rotation,
        phase: rng() * Math.PI * 2,
        speed: 0.34 + rng() * 0.35,
      });
    };
    for (let i = 0; i < docsPerSide; i += 1) {
      addDocument(-1, i);
      addDocument(1, i);
    }

    /* --------------------------------- Dust ---------------------------------- */
    const dustCount = compact ? 170 : 340;
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i += 1) {
      dustPositions[i * 3] = (rng() - 0.5) * 22;
      dustPositions[i * 3 + 1] = -0.8 + rng() * 9.5;
      dustPositions[i * 3 + 2] = 10 - rng() * 40;
    }
    const dustGeo = trackGeometry(new THREE.BufferGeometry());
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMat = trackMaterial(
      new THREE.PointsMaterial({
        map: radialTexture ?? undefined,
        color: 0xdccaa7,
        size: compact ? 0.05 : 0.065,
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    );
    const dust = new THREE.Points(dustGeo, dustMat);
    root.add(dust);

    /* --------------------------------- State --------------------------------- */
    let pointerX = 0;
    let pointerY = 0;
    let smoothX = 0;
    let smoothY = 0;
    const lookAt = new THREE.Vector3();
    const tempPoint = new THREE.Vector3();
    let width = 1;
    let height = 1;

    const resize = () => {
      width = Math.max(1, container.clientWidth);
      height = Math.max(1, container.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      if (!rafId) render(elapsed);
    };

    const render = (time: number) => {
      const scrollProgress = clamp(window.scrollY / Math.max(1, window.innerHeight), 0, 1.35);
      const converge = easeInOutCubic(clamp(scrollProgress * 1.15));
      const intro = reduced ? 1 : easeOutCubic(clamp(time / 2.5));

      smoothX += (pointerX - smoothX) * 0.045;
      smoothY += (pointerY - smoothY) * 0.045;

      const targetZ = compact
        ? THREE.MathUtils.lerp(12.4, 9.7, intro) - scrollProgress * 0.85
        : THREE.MathUtils.lerp(11.3, 8.7, intro) - scrollProgress * 1.05;
      const targetX = smoothX * (compact ? 0.28 : 0.62);
      const targetY = (compact ? 1.22 : 1.2) - smoothY * 0.2 + scrollProgress * 0.12;

      camera.position.x += (targetX - camera.position.x) * 0.055;
      camera.position.y += (targetY - camera.position.y) * 0.055;
      camera.position.z += (targetZ - camera.position.z) * 0.055;

      lookAt.set(
        (compact ? 0 : 0.22) + smoothX * (compact ? 0.16 : 0.34),
        0.44 - smoothY * 0.1 + scrollProgress * 0.04,
        -6.3,
      );
      camera.lookAt(lookAt);

      // Moving light inside the route.
      const positions = travelGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < travelCount; i += 1) {
        const t = (travelPhase[i] + time * 0.035 * travelSpeed[i]) % 1;
        routeCurve.getPointAt(t, tempPoint);
        tempPoint.y += 0.025;
        positions.setXYZ(i, tempPoint.x, tempPoint.y, tempPoint.z);
      }
      positions.needsUpdate = true;

      // Floating pages drift and settle toward the bridge as the page scrolls.
      for (const doc of docs) {
        const side = doc.base.x < 0 ? -1 : 1;
        const x = THREE.MathUtils.lerp(doc.base.x, doc.align.x, converge) + Math.sin(time * doc.speed + doc.phase) * (0.2 - converge * 0.1);
        const y = THREE.MathUtils.lerp(doc.base.y, doc.align.y, converge) + Math.sin(time * doc.speed * 0.75 + doc.phase) * 0.12;
        const z = doc.base.z + Math.sin(time * 0.22 + doc.phase) * 0.16;
        doc.group.position.set(x, y, z);
        doc.group.rotation.x = doc.rotation.x * (1 - converge) + Math.sin(time * 0.26 + doc.phase) * 0.055;
        doc.group.rotation.y = doc.rotation.y * (1 - converge) + Math.sin(time * 0.22 + doc.phase) * 0.07;
        doc.group.rotation.z = doc.rotation.z * (1 - converge) + Math.sin(time * 0.18 + doc.phase) * 0.025 * side;
      }

      goldLight.intensity = 17 + Math.sin(time * 0.8) * 2.4;
      goldLight.position.x = Math.sin(time * 0.32) * 0.55;
      dust.rotation.y = time * 0.008;
      root.position.y = Math.sin(time * 0.24) * 0.035;

      renderer.render(scene, camera);
    };

    /* --------------------------------- Loop ---------------------------------- */
    let rafId = 0;
    let elapsed = reduced ? 2.5 : 0;
    let lastTime = performance.now();
    let inView = true;

    const loop = () => {
      rafId = 0;
      if (!inView || document.hidden) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;
      render(elapsed);
      rafId = window.requestAnimationFrame(loop);
    };

    const start = () => {
      if (rafId || !inView || document.hidden) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(loop);
    };

    const stop = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = 0;
    };

    const onPointerMove = (event: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      pointerX = clamp(((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1, -1, 1);
      pointerY = clamp(((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1, -1, 1);
    };
    const onPointerLeave = () => {
      pointerX = 0;
      pointerY = 0;
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);
    document.addEventListener('visibilitychange', onVisibility);

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        if (inView) start();
        else stop();
      },
      { threshold: 0.01 },
    );
    intersectionObserver.observe(container);

    resize();
    render(elapsed);
    container.classList.add('is-ready');
    onReady?.();

    // A small delayed paint helps when the page is restored from a hidden tab.
    const kick = window.setTimeout(() => {
      render(elapsed);
      start();
    }, 120);

    return () => {
      window.clearTimeout(kick);
      stop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
      textures.forEach((texture) => texture.dispose());
      renderer.dispose();
      if (renderer.domElement.parentElement === container) container.removeChild(renderer.domElement);
      container.classList.remove('is-ready');
    };
  }, [onError, onReady]);

  return <div ref={mountRef} className="lp-bridge" aria-hidden="true" />;
}
