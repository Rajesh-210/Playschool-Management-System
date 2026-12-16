import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";

/**
 * Interactive 3D Digital Universe background (Three.js) with rotating glass polyhedra,
 * connected cybernetic network nodes, floating digital particles, and mouse parallax.
 * Pauses rendering automatically when scrolled out of viewport.
 */
export const CreatorUniverse3D: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setFallback(true);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      setFallback(true);
      return;
    }

    const width = container.clientWidth || 1200;
    const height = container.clientHeight || 800;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 100);
    camera.position.set(0, 0, 14);

    const ambient = new THREE.AmbientLight(0x94a3b8, 0.9);
    const blueLight = new THREE.PointLight(0x38bdf8, 40, 40);
    blueLight.position.set(-7, 5, 8);
    const violetLight = new THREE.PointLight(0x8b5cf6, 42, 40);
    violetLight.position.set(7, -4, 7);
    scene.add(ambient, blueLight, violetLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // 1. Translucent Glass Spheres & Wireframe Geometric Polyhedra
    const shapes: THREE.Mesh[] = [];
    const wireCubes: THREE.Mesh[] = [];

    const sphereMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.34,
      clearcoat: 1.0,
    });
    const violetSphereMat = new THREE.MeshPhysicalMaterial({
      color: 0x8b5cf6,
      roughness: 0.15,
      metalness: 0.12,
      transparent: true,
      opacity: 0.3,
      clearcoat: 1.0,
    });

    [
      { pos: [-7.2, 3.2, -2.5], r: 1.1, mat: sphereMat },
      { pos: [6.8, -2.6, -1.8], r: 1.35, mat: violetSphereMat },
      { pos: [2.2, 4.4, -4.5], r: 0.8, mat: sphereMat },
    ].forEach((s) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(s.r, 24, 24), s.mat);
      m.position.set(s.pos[0], s.pos[1], s.pos[2]);
      rootGroup.add(m);
      shapes.push(m);
    });

    const wireMatCyan = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      wireframe: true,
      transparent: true,
      opacity: 0.38,
    });
    const wireMatViolet = new THREE.MeshBasicMaterial({
      color: 0xa78bfa,
      wireframe: true,
      transparent: true,
      opacity: 0.34,
    });

    [
      { geo: new THREE.BoxGeometry(1.7, 1.7, 1.7), pos: [5.5, 2.8, -1.2], mat: wireMatCyan },
      { geo: new THREE.IcosahedronGeometry(1.25, 0), pos: [-5.8, -3.1, -1.5], mat: wireMatViolet },
      { geo: new THREE.OctahedronGeometry(0.95, 0), pos: [-0.8, -4.1, -3.2], mat: wireMatCyan },
    ].forEach((c) => {
      const mesh = new THREE.Mesh(c.geo, c.mat);
      mesh.position.set(c.pos[0], c.pos[1], c.pos[2]);
      rootGroup.add(mesh);
      wireCubes.push(mesh);
    });

    // 2. Connected Digital Network Nodes
    const nodeCount = 24;
    const nodes: { mesh: THREE.Mesh; base: THREE.Vector3; speed: number; phase: number }[] = [];
    const nodeGeo = new THREE.SphereGeometry(0.085, 10, 10);
    const nodeMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });

    for (let i = 0; i < nodeCount; i += 1) {
      const mesh = new THREE.Mesh(nodeGeo, nodeMat);
      const bx = ((i * 37) % 16) - 8;
      const by = ((i * 53) % 10) - 5;
      const bz = -1.5 - (i % 5) * 1.1;
      mesh.position.set(bx, by, bz);
      rootGroup.add(mesh);
      nodes.push({
        mesh,
        base: new THREE.Vector3(bx, by, bz),
        speed: 0.6 + (i % 4) * 0.25,
        phase: i * 0.7,
      });
    }

    const linePositions = new Float32Array(nodeCount * nodeCount * 6);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", new THREE.BufferAttribute(linePositions, 3));
    const lineMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.2,
    });
    const networkLines = new THREE.LineSegments(lineGeo, lineMat);
    rootGroup.add(networkLines);

    // 3. Floating Digital Particle Field
    const particleCount = 160;
    const pPositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      pPositions[i * 3] = (Math.random() - 0.5) * 22;
      pPositions[i * 3 + 1] = (Math.random() - 0.5) * 14;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 10 - 2;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xa5f3fc,
      size: 0.06,
      transparent: true,
      opacity: 0.68,
    });
    const particles = new THREE.Points(pGeo, pMat);
    rootGroup.add(particles);

    let targetX = 0;
    let targetY = 0;
    let isVisible = true;

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
      targetX = nx * 0.22;
      targetY = -ny * 0.14;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth || 1200;
      const h = container.clientHeight || 800;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.01 }
    );
    io.observe(container);

    const clock = new THREE.Clock();
    let rafId = 0;
    const renderLoop = () => {
      rafId = requestAnimationFrame(renderLoop);
      if (!isVisible) return;

      const t = clock.getElapsedTime();
      rootGroup.rotation.y += (targetX - rootGroup.rotation.y) * 0.04;
      rootGroup.rotation.x += (targetY - rootGroup.rotation.x) * 0.04;

      shapes.forEach((m, idx) => {
        m.position.y += Math.sin(t * 0.9 + idx) * 0.0025;
        m.rotation.y = t * 0.18;
      });
      wireCubes.forEach((m, idx) => {
        m.rotation.x = t * (0.2 + idx * 0.06);
        m.rotation.y = t * (0.26 + idx * 0.05);
      });
      particles.rotation.y = t * 0.025;

      let ptr = 0;
      nodes.forEach((n) => {
        n.mesh.position.x = n.base.x + Math.sin(t * n.speed + n.phase) * 0.35;
        n.mesh.position.y = n.base.y + Math.cos(t * n.speed + n.phase) * 0.32;
      });
      for (let i = 0; i < nodeCount; i += 1) {
        for (let j = i + 1; j < nodeCount; j += 1) {
          const a = nodes[i].mesh.position;
          const b = nodes[j].mesh.position;
          if (a.distanceToSquared(b) < 12.2) {
            linePositions[ptr++] = a.x;
            linePositions[ptr++] = a.y;
            linePositions[ptr++] = a.z;
            linePositions[ptr++] = b.x;
            linePositions[ptr++] = b.y;
            linePositions[ptr++] = b.z;
          }
        }
      }
      lineGeo.setDrawRange(0, ptr / 3);
      lineGeo.attributes.position.needsUpdate = true;

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(renderLoop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      ro.disconnect();
      io.disconnect();
      sphereMat.dispose();
      violetSphereMat.dispose();
      wireMatCyan.dispose();
      wireMatViolet.dispose();
      nodeMat.dispose();
      lineMat.dispose();
      pMat.dispose();
      renderer.dispose();
    };
  }, []);

  if (fallback) return null;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden opacity-90"
    />
  );
};
