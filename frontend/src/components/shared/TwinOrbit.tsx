import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { cn } from '@/utils';

/**
 * TwinOrbit — the NiyamSetu X signature visual.
 * A live regulatory constellation rendered with Three.js: the business core
 * (wireframe icosahedron) linked to orbiting fact, document, evidence and rule
 * nodes. Pointer-reactive, pauses off-screen, and respects reduced motion.
 */
export function TwinOrbit({
  className,
  tone = 'conditional',
  compact = false,
}: {
  className?: string;
  tone?: 'determined' | 'conditional' | 'needs_clarification';
  compact?: boolean;
}) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 0, 7.4);

    const root = new THREE.Group();
    scene.add(root);

    const accent = new THREE.Color(tone === 'determined' ? '#c8f065' : tone === 'conditional' ? '#c8f065' : '#f0b14a');
    const ivory = new THREE.Color('#f3f1ea');
    const gold = new THREE.Color('#e7b45a');
    const dim = new THREE.Color('#3a3e38');

    /* ---- soft round sprite for points ---- */
    const spriteCanvas = document.createElement('canvas');
    spriteCanvas.width = 64;
    spriteCanvas.height = 64;
    const sctx = spriteCanvas.getContext('2d')!;
    const grad = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.28, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.28)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 64, 64);
    const sprite = new THREE.CanvasTexture(spriteCanvas);

    /* ---- core: wireframe icosahedron + inner solid ---- */
    const coreGeo = new THREE.IcosahedronGeometry(1.02, 1);
    const coreWire = new THREE.LineSegments(
      new THREE.WireframeGeometry(coreGeo),
      new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: 0.55 }),
    );
    root.add(coreWire);

    const innerGeo = new THREE.IcosahedronGeometry(0.62, 1);
    const inner = new THREE.Mesh(
      innerGeo,
      new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.09 }),
    );
    root.add(inner);

    const corePts = new THREE.Points(
      new THREE.BufferGeometry().setFromPoints(
        Array.from({ length: 42 }, () => new THREE.Vector3().setFromSphericalCoords(1.02, Math.acos(2 * Math.random() - 1), Math.random() * Math.PI * 2)),
      ),
      new THREE.PointsMaterial({ size: 0.085, map: sprite, color: accent, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    root.add(corePts);

    /* ---- orbiting nodes + links ---- */
    const NODE_COUNT = compact ? 12 : 18;
    const RINGS = 3;
    const orbitGroup = new THREE.Group();
    root.add(orbitGroup);

    const nodes: { pos: THREE.Vector3; ring: number; mesh: THREE.Points; speed: number; phase: number; baseSize: number }[] = [];
    const linkPositions: number[] = [];

    for (let i = 0; i < NODE_COUNT; i += 1) {
      const ring = i % RINGS;
      const radius = 2.05 + ring * 0.62;
      const theta = (i / NODE_COUNT) * Math.PI * 2 + ring * 0.7;
      const tilt = (ring - 1) * 0.52;
      const pos = new THREE.Vector3(Math.cos(theta) * radius, Math.sin(tilt) * Math.cos(theta) * radius * 0.34, Math.sin(theta) * radius);
      const color = i % 5 === 0 ? gold : i % 3 === 0 ? ivory : accent;
      const size = i % 4 === 0 ? 0.19 : 0.11;
      const mat = new THREE.PointsMaterial({ size, map: sprite, color, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
      const pts = new THREE.Points(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3()]), mat);
      pts.position.copy(pos);
      orbitGroup.add(pts);
      nodes.push({ pos, ring, mesh: pts, speed: 0.055 + ring * 0.018, phase: theta, baseSize: size });
      linkPositions.push(0, 0, 0, pos.x, pos.y, pos.z);
    }

    // Faint orbital rings
    for (let r = 0; r < RINGS; r += 1) {
      const radius = 2.05 + r * 0.62;
      const pts: THREE.Vector3[] = [];
      const segs = 96;
      for (let s = 0; s <= segs; s += 1) {
        const a = (s / segs) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin((r - 1) * 0.52) * Math.cos(a) * radius * 0.34, Math.sin(a) * radius));
      }
      const ringLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: dim, transparent: true, opacity: 0.55 }),
      );
      orbitGroup.add(ringLine);
    }

    // Links from core to each node, stored as a dynamic line buffer
    const linkGeo = new THREE.BufferGeometry();
    linkGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(linkPositions), 3));
    const links = new THREE.LineSegments(linkGeo, new THREE.LineBasicMaterial({ color: ivory, transparent: true, opacity: 0.12 }));
    orbitGroup.add(links);

    // A tilted static plane of dust for depth
    const dustPositions: number[] = [];
    for (let i = 0; i < (compact ? 120 : 260); i += 1) {
      const r = 2.6 + Math.random() * 4.2;
      const a = Math.random() * Math.PI * 2;
      dustPositions.push(Math.cos(a) * r, (Math.random() - 0.5) * 3.4, Math.sin(a) * r);
    }
    const dust = new THREE.Points(
      new THREE.BufferGeometry().setFromPoints(Array.from({ length: dustPositions.length / 3 }, (_, i) => new THREE.Vector3(dustPositions[i * 3], dustPositions[i * 3 + 1], dustPositions[i * 3 + 2]))),
      new THREE.PointsMaterial({ size: 0.045, map: sprite, color: ivory, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    scene.add(dust);

    root.rotation.x = -0.32;
    orbitGroup.rotation.x = 0.24;

    /* ---- interaction ---- */
    const pointer = { x: 0, y: 0 };
    const target = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      target.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      target.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    const onLeave = () => {
      target.x = 0;
      target.y = 0;
    };
    host.addEventListener('pointermove', onMove);
    host.addEventListener('pointerleave', onLeave);

    /* ---- resize ---- */
    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    /* ---- animation loop ---- */
    let raf = 0;
    let visible = true;
    const io = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
    });
    io.observe(host);

    let t = 0;
    const clock = new THREE.Clock();
    const tmp = new THREE.Vector3();
    const breathe = (ring: number) => Math.cos(t * (0.6 + ring * 0.12) + ring) * 0.5 + 0.5;

    const frame = () => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(clock.getDelta(), 0.05);
      if (!visible) return;
      t += dt;
      pointer.x += (target.x - pointer.x) * 0.045;
      pointer.y += (target.y - pointer.y) * 0.045;

      if (!reduce) {
        root.rotation.y += dt * 0.12;
        orbitGroup.rotation.y -= dt * 0.055;
        coreWire.rotation.y += dt * 0.18;
        coreWire.rotation.z += dt * 0.05;
        inner.rotation.y -= dt * 0.22;
        dust.rotation.y += dt * 0.012;
      }
      root.rotation.x = -0.32 + pointer.y * 0.16;
      root.position.y = Math.sin(t * 0.6) * 0.05;

      const attr = linkGeo.getAttribute('position') as THREE.BufferAttribute;
      nodes.forEach((n, i) => {
        n.pos.y += Math.sin(t * n.speed * 18 + n.phase * 3 + i) * 0.0009;
        n.mesh.position.copy(n.pos);
        const size = n.baseSize * (0.72 + breathe(n.ring) * 0.5);
        (n.mesh.material as THREE.PointsMaterial).size = size;
        tmp.set(0, 0, 0);
        attr.setXYZ(i * 2, tmp.x, tmp.y, tmp.z);
        attr.setXYZ(i * 2 + 1, n.pos.x, n.pos.y, n.pos.z);
      });
      attr.needsUpdate = true;
      (links.material as THREE.LineBasicMaterial).opacity = 0.1 + (Math.sin(t * 0.8) * 0.5 + 0.5) * 0.08;

      renderer.render(scene, camera);
    };
    frame();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = (mesh as unknown as { material?: THREE.Material | THREE.Material[] }).material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
      sprite.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === host) host.removeChild(renderer.domElement);
    };
  }, [tone, compact]);

  return (
    <div
      ref={hostRef}
      className={cn('relative h-full w-full', className)}
      role="img"
      aria-label="Interactive regulatory constellation: the business core linked to fact, document, evidence and rule nodes."
    />
  );
}
