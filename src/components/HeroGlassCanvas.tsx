'use client';

import * as React from 'react';
import {
  AmbientLight,
  DirectionalLight,
  EdgesGeometry,
  ExtrudeGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Scene,
  Shape,
  WebGLRenderer,
} from 'three';

function roundedRectShape(w: number, h: number, r: number): Shape {
  const s = new Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

export default function HeroGlassCanvas({ className }: { className?: string }) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = React.useState(false);

  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: WebGLRenderer | null = null;
    try {
      renderer = new WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'low-power',
      });
    } catch {
      setFallback(true);
      return;
    }

    const scene = new Scene();
    const width = container.clientWidth || 360;
    const height = container.clientHeight || 280;

    const camera = new PerspectiveCamera(36, width / height, 0.1, 40);
    camera.position.set(0, 0, 6.2);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    // Subtle dark matte + #F5C400 rim lighting
    const ambient = new AmbientLight(0xffffff, 0.65);
    scene.add(ambient);

    const keyLight = new DirectionalLight(0xffffff, 1.15);
    keyLight.position.set(3, 4, 5);
    scene.add(keyLight);

    const goldRim = new PointLight(0xf5c400, 6.5, 16);
    goldRim.position.set(2.4, 1.6, 2.8);
    scene.add(goldRim);

    const backRim = new PointLight(0xf5c400, 2.8, 12);
    backRim.position.set(-2.5, -1.5, -1.6);
    scene.add(backRim);

    const group = new Group();
    scene.add(group);

    // Primary beveled 3D dark glass card
    const cardShape = roundedRectShape(3.15, 1.98, 0.24);
    const cardGeo = new ExtrudeGeometry(cardShape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.045,
      bevelThickness: 0.045,
    });
    cardGeo.center();

    const cardMat = new MeshPhysicalMaterial({
      color: 0x16161a,
      roughness: 0.18,
      metalness: 0.24,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      reflectivity: 0.9,
      transparent: true,
      opacity: 0.78,
    });

    const cardMesh = new Mesh(cardGeo, cardMat);
    group.add(cardMesh);

    // Glowing #F5C400 edge outline
    const edgesGeo = new EdgesGeometry(cardGeo, 28);
    const edgesMat = new LineBasicMaterial({
      color: 0xf5c400,
      transparent: true,
      opacity: 0.62,
    });
    const edgeLines = new LineSegments(edgesGeo, edgesMat);
    group.add(edgeLines);

    // Subtle floating gold accent bar inside card
    const barGeo = new ExtrudeGeometry(roundedRectShape(1.15, 0.1, 0.04), {
      depth: 0.03,
      bevelEnabled: true,
      bevelSize: 0.01,
      bevelThickness: 0.01,
      bevelSegments: 2,
    });
    barGeo.center();
    const barMat = new MeshStandardMaterial({
      color: 0xf5c400,
      emissive: 0xf5c400,
      emissiveIntensity: 0.38,
      metalness: 0.45,
      roughness: 0.25,
    });
    const barMesh = new Mesh(barGeo, barMat);
    barMesh.position.set(-0.62, 0.42, 0.12);
    group.add(barMesh);

    // Secondary muted frosted stripe bars
    const stripeGeo = new ExtrudeGeometry(roundedRectShape(1.75, 0.08, 0.03), {
      depth: 0.015,
      bevelEnabled: false,
    });
    stripeGeo.center();
    const stripeMat = new MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.16,
      roughness: 0.4,
    });
    const stripe1 = new Mesh(stripeGeo, stripeMat);
    stripe1.position.set(-0.32, 0.02, 0.11);
    group.add(stripe1);

    const stripe2 = new Mesh(stripeGeo, stripeMat);
    stripe2.scale.set(0.68, 1, 1);
    stripe2.position.set(-0.6, -0.22, 0.11);
    group.add(stripe2);

    // Small rear secondary tilted glass slab for layered depth
    const backGeo = new ExtrudeGeometry(roundedRectShape(2.55, 1.55, 0.2), {
      depth: 0.04,
      bevelEnabled: true,
      bevelSize: 0.02,
      bevelThickness: 0.02,
      bevelSegments: 2,
    });
    backGeo.center();
    const backMat = new MeshPhysicalMaterial({
      color: 0x0b0b0c,
      roughness: 0.35,
      metalness: 0.15,
      transparent: true,
      opacity: 0.42,
    });
    const backCard = new Mesh(backGeo, backMat);
    backCard.position.set(0.42, -0.28, -0.45);
    backCard.rotation.z = -0.1;
    group.add(backCard);

    const backEdges = new EdgesGeometry(backGeo, 28);
    const backEdgeMat = new LineBasicMaterial({
      color: 0x27272a,
      transparent: true,
      opacity: 0.85,
    });
    const backLines = new LineSegments(backEdges, backEdgeMat);
    backLines.position.copy(backCard.position);
    backLines.rotation.copy(backCard.rotation);
    group.add(backLines);

    // Base resting pose
    group.rotation.set(-0.1, -0.24, 0.04);

    let targetX = 0;
    let targetY = 0;
    let rafId = 0;
    const startTime = performance.now();

    const handlePointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      targetX = Math.max(-1, Math.min(1, nx));
      targetY = Math.max(-1, Math.min(1, ny));
    };

    const resizeObserver = new ResizeObserver((entries) => {
      if (!renderer) return;
      for (const entry of entries) {
        const w = entry.contentRect.width || 360;
        const h = entry.contentRect.height || 280;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    if (prefersReduced) {
      renderer.render(scene, camera);
    } else {
      window.addEventListener('pointermove', handlePointerMove, { passive: true });
      const animate = (now: number) => {
        rafId = requestAnimationFrame(animate);
        const t = (now - startTime) * 0.001;

        const desiredRotY = -0.24 + targetX * 0.34 + Math.sin(t * 0.7) * 0.04;
        const desiredRotX = -0.08 + targetY * 0.22 + Math.cos(t * 0.55) * 0.03;

        group.rotation.y += (desiredRotY - group.rotation.y) * 0.07;
        group.rotation.x += (desiredRotX - group.rotation.x) * 0.07;
        group.position.y = Math.sin(t * 0.9) * 0.08;

        goldRim.position.x += (2.1 * targetX + 1.1 - goldRim.position.x) * 0.08;
        goldRim.position.y += (-1.5 * targetY + 0.9 - goldRim.position.y) * 0.08;

        renderer?.render(scene, camera);
      };
      rafId = requestAnimationFrame(animate);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handlePointerMove);
      resizeObserver.disconnect();
      cardGeo.dispose();
      cardMat.dispose();
      edgesGeo.dispose();
      edgesMat.dispose();
      barGeo.dispose();
      barMat.dispose();
      stripeGeo.dispose();
      stripeMat.dispose();
      backGeo.dispose();
      backMat.dispose();
      backEdges.dispose();
      backEdgeMat.dispose();
      renderer?.dispose();
      if (renderer?.domElement && renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (fallback) {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none flex items-center justify-center ${className ?? ''}`}
      >
        <div className="h-48 w-72 -rotate-6 rounded-3xl border border-[#F5C400]/50 bg-[#16161A]/70 shadow-[0_0_64px_rgba(245,196,0,0.16)] backdrop-blur-xl" />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className ?? ''}`}
    />
  );
}
