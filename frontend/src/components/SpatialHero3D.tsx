import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";

interface SpatialHero3DProps {
  schoolShortName: string;
  schoolLogoUrl: string;
}

function makeBlockTexture(letter: string, bg: string, fg = "#ffffff"): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 112, 112);
    ctx.fillStyle = fg;
    ctx.font = "900 68px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(letter, 64, 68);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCutePerson(
  shirtHex: number,
  hairHex: number,
  scale = 1,
  skinHex = 0xffd1b3
): THREE.Group {
  const group = new THREE.Group();

  // Body
  const bodyGeo = new THREE.CapsuleGeometry(0.24 * scale, 0.34 * scale, 6, 12);
  const bodyMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.45 });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 0.48 * scale;
  body.castShadow = true;
  group.add(body);

  // Head
  const headGeo = new THREE.SphereGeometry(0.25 * scale, 16, 16);
  const headMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.55 });
  const head = new THREE.Mesh(headGeo, headMat);
  head.position.y = 1.02 * scale;
  head.castShadow = true;
  group.add(head);

  // Hair cap
  const hairGeo = new THREE.SphereGeometry(0.26 * scale, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.6 });
  const hair = new THREE.Mesh(hairGeo, hairMat);
  hair.position.y = 1.04 * scale;
  hair.rotation.x = -0.15;
  group.add(hair);

  // Cheerful eyes
  const eyeGeo = new THREE.SphereGeometry(0.032 * scale, 8, 8);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.08 * scale, 1.04 * scale, 0.22 * scale);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.08 * scale;
  group.add(eyeL, eyeR);

  // Waving Arms
  const armGeo = new THREE.CapsuleGeometry(0.065 * scale, 0.22 * scale, 4, 8);
  const armL = new THREE.Mesh(armGeo, bodyMat);
  armL.position.set(-0.3 * scale, 0.66 * scale, 0);
  armL.rotation.z = 0.65;
  armL.name = "armL";
  const armR = new THREE.Mesh(armGeo, bodyMat);
  armR.position.set(0.3 * scale, 0.72 * scale, 0);
  armR.rotation.z = -1.0;
  armR.name = "armR";
  group.add(armL, armR);

  return group;
}

export const SpatialHero3D: React.FC<SpatialHero3DProps> = ({
  schoolShortName,
  schoolLogoUrl,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setFallbackMode(true);
      return;
    }

    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      setFallbackMode(true);
      return;
    }

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 420;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xe0f2fe, 0.022);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0.4, 3.6, 10.6);
    camera.lookAt(0, 1.3, 0);

    // Bright Sunny Preschool Lighting
    const hemiLight = new THREE.HemisphereLight(0xf0f9ff, 0x86efac, 1.25);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff7ed, 1.65);
    sunLight.position.set(6, 10, 7);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 28;
    sunLight.shadow.camera.left = -8;
    sunLight.shadow.camera.right = 8;
    sunLight.shadow.camera.top = 8;
    sunLight.shadow.camera.bottom = -8;
    scene.add(sunLight);

    const world = new THREE.Group();
    scene.add(world);

    // 1. Lush Mint Lawn Mound & Sunny Play Ground
    const groundGeo = new THREE.CylinderGeometry(5.6, 6.2, 0.9, 48);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x6ee7b7, roughness: 0.78 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.y = -0.45;
    ground.receiveShadow = true;
    world.add(ground);

    const grassRing = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.5, 0.08, 36),
      new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.8 })
    );
    grassRing.position.set(0, 0.02, 1.6);
    grassRing.receiveShadow = true;
    world.add(grassRing);

    // 2. Preschool Campus Building
    const building = new THREE.Group();
    building.position.set(0, 0, -1.1);

    const mainHall = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 2.0, 2.2),
      new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.55 })
    );
    mainHall.position.y = 1.0;
    mainHall.castShadow = true;
    mainHall.receiveShadow = true;
    building.add(mainHall);

    // Side Pastel Classroom Wings
    const wingL = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 1.45, 1.8),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.55 })
    );
    wingL.position.set(-2.4, 0.72, 0.1);
    wingL.castShadow = true;
    building.add(wingL);

    const wingR = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 1.45, 1.8),
      new THREE.MeshStandardMaterial({ color: 0xf3e8ff, roughness: 0.55 })
    );
    wingR.position.set(2.4, 0.72, 0.1);
    wingR.castShadow = true;
    building.add(wingR);

    // Pitched Rainbow Roofs
    const mainRoof = new THREE.Mesh(
      new THREE.ConeGeometry(2.8, 1.4, 4),
      new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.42 })
    );
    mainRoof.position.set(0, 2.7, 0);
    mainRoof.rotation.y = Math.PI / 4;
    mainRoof.castShadow = true;
    building.add(mainRoof);

    const roofL = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.25, 2.05),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.45 })
    );
    roofL.position.set(-2.4, 1.54, 0.1);
    roofL.castShadow = true;
    building.add(roofL);

    const roofR = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.25, 2.05),
      new THREE.MeshStandardMaterial({ color: 0xa78bfa, roughness: 0.45 })
    );
    roofR.position.set(2.4, 1.54, 0.1);
    roofR.castShadow = true;
    building.add(roofR);

    // Golden Roof Star Finial
    const starFinial = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.35 })
    );
    starFinial.position.set(0, 3.65, 0);
    building.add(starFinial);

    // Sunny Double Arch Entrance & Windows
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 1.15, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 })
    );
    door.position.set(0, 0.58, 1.08);
    building.add(door);

    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.18, 0.55),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.4 })
    );
    awning.position.set(0, 1.24, 1.26);
    awning.rotation.x = 0.2;
    building.add(awning);

    const winMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0xbae6fd,
      emissiveIntensity: 0.3,
      roughness: 0.15,
    });
    [-1.15, 1.15].forEach((wx) => {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.12), winMat);
      win.position.set(wx, 1.25, 1.08);
      building.add(win);
    });
    [-2.4, 2.4].forEach((wx) => {
      const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.12), winMat);
      sideWin.position.set(wx, 0.85, 0.98);
      building.add(sideWin);
    });

    world.add(building);

    // 3. Playground Slide + Trees + Colourful Flowers
    const slideBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.14, 1.7),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.35 })
    );
    slideBase.position.set(3.2, 0.42, 1.2);
    slideBase.rotation.x = 0.42;
    slideBase.castShadow = true;
    world.add(slideBase);

    const treePositions: [number, number, number][] = [
      [-4.1, 0, -1.6],
      [-3.7, 0, 1.2],
      [4.1, 0, -1.4],
    ];
    treePositions.forEach(([tx, ty, tz], idx) => {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.2, 1.0, 10),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 })
      );
      trunk.position.y = 0.5;
      trunk.castShadow = true;
      const crown = new THREE.Mesh(
        new THREE.SphereGeometry(0.75, 16, 16),
        new THREE.MeshStandardMaterial({ color: idx % 2 === 0 ? 0x10b981 : 0x34d399, roughness: 0.65 })
      );
      crown.position.y = 1.35;
      crown.castShadow = true;
      tree.add(trunk, crown);
      tree.position.set(tx, ty, tz);
      world.add(tree);
    });

    const flowerColors = [0xf472b6, 0xfacc15, 0x38bdf8, 0xc084fc, 0xfb923c];
    for (let i = 0; i < 10; i += 1) {
      const angle = (i / 10) * Math.PI * 2;
      const flower = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 10),
        new THREE.MeshStandardMaterial({ color: flowerColors[i % flowerColors.length] })
      );
      flower.position.set(Math.cos(angle) * 4.5, 0.08, Math.sin(angle) * 3.1 + 0.5);
      world.add(flower);
    }

    // 4. Cartoon Children & Caring Teacher Figures
    const teacher = createCutePerson(0x0ea5e9, 0x1e293b, 1.05);
    teacher.position.set(-1.35, 0.05, 1.45);
    teacher.rotation.y = 0.35;
    world.add(teacher);

    const kid1 = createCutePerson(0xfb7185, 0x451a03, 0.72);
    kid1.position.set(-0.2, 0.05, 2.05);
    world.add(kid1);

    const kid2 = createCutePerson(0xfbbf24, 0x1e1b4b, 0.74);
    kid2.position.set(1.05, 0.05, 1.85);
    kid2.rotation.y = -0.3;
    world.add(kid2);

    const kid3 = createCutePerson(0xa78bfa, 0x312e81, 0.68);
    kid3.position.set(2.1, 0.05, 2.15);
    kid3.rotation.y = -0.45;
    world.add(kid3);

    const characters = [teacher, kid1, kid2, kid3];

    // 5. Toy Alphabet & Number Wooden Blocks (A, B, C, 1, 2, 3)
    const blockSpecs: { ch: string; color: string; pos: [number, number, number]; rotY: number }[] = [
      { ch: "A", color: "#ef4444", pos: [-2.6, 0.32, 2.55], rotY: 0.22 },
      { ch: "B", color: "#3b82f6", pos: [-1.95, 0.32, 2.7], rotY: -0.18 },
      { ch: "C", color: "#10b981", pos: [-2.28, 0.94, 2.62], rotY: 0.1 },
      { ch: "1", color: "#f59e0b", pos: [3.2, 0.28, 2.65], rotY: -0.25 },
      { ch: "2", color: "#8b5cf6", pos: [3.78, 0.28, 2.52], rotY: 0.28 },
    ];
    const blocks: THREE.Mesh[] = [];
    const blockTextures: THREE.Texture[] = [];
    blockSpecs.forEach((b) => {
      const tex = makeBlockTexture(b.ch, b.color);
      blockTextures.push(tex);
      const cube = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.56, 0.56),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 })
      );
      cube.position.set(...b.pos);
      cube.rotation.y = b.rotY;
      cube.castShadow = true;
      world.add(cube);
      blocks.push(cube);
    });

    // 6. Floating Glossy Balloons
    const balloonSpecs: { color: number; x: number; y: number; z: number; phase: number }[] = [
      { color: 0xfb7185, x: -3.2, y: 3.1, z: 0.8, phase: 0 },
      { color: 0x38bdf8, x: -2.4, y: 3.6, z: 1.4, phase: 1.4 },
      { color: 0xfacc15, x: 2.6, y: 3.3, z: 1.1, phase: 2.3 },
      { color: 0x34d399, x: 3.35, y: 2.85, z: 0.7, phase: 3.1 },
      { color: 0xc084fc, x: 1.5, y: 3.9, z: -0.4, phase: 4.0 },
    ];
    const balloons: { mesh: THREE.Group; baseY: number; phase: number }[] = [];
    balloonSpecs.forEach((spec) => {
      const bGroup = new THREE.Group();
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 20, 20),
        new THREE.MeshPhysicalMaterial({
          color: spec.color,
          roughness: 0.16,
          metalness: 0.05,
          clearcoat: 0.85,
        })
      );
      sphere.scale.y = 1.18;
      sphere.castShadow = true;
      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, -0.36, 0),
        new THREE.Vector3(0, -1.45, 0),
      ]);
      const stringLine = new THREE.Line(
        lineGeo,
        new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 })
      );
      bGroup.add(sphere, stringLine);
      bGroup.position.set(spec.x, spec.y, spec.z);
      world.add(bGroup);
      balloons.push({ mesh: bGroup, baseY: spec.y, phase: spec.phase });
    });

    // 7. Warm Golden Sunshine + Drifting Clouds
    const sunSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.65, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    sunSphere.position.set(4.5, 4.7, -3.8);
    world.add(sunSphere);

    const clouds: { group: THREE.Group; baseX: number; speed: number }[] = [];
    [
      { x: -4.2, y: 4.3, z: -3.2, s: 0.85, speed: 0.22 },
      { x: 1.4, y: 4.8, z: -4.2, s: 1.0, speed: 0.16 },
      { x: 4.8, y: 4.1, z: -2.9, s: 0.75, speed: 0.2 },
    ].forEach((c) => {
      const cg = new THREE.Group();
      const cMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
      [
        [0, 0, 0, 0.5],
        [-0.45, -0.08, 0, 0.36],
        [0.45, -0.06, 0, 0.38],
      ].forEach(([cx, cy, cz, cr]) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(cr, 14, 14), cMat);
        puff.position.set(cx, cy, cz);
        cg.add(puff);
      });
      cg.scale.setScalar(c.s);
      cg.position.set(c.x, c.y, c.z);
      world.add(cg);
      clouds.push({ group: cg, baseX: c.x, speed: c.speed });
    });

    // Pointer parallax & touch drag state
    let targetRotY = 0;
    let targetRotX = 0;
    let isDragging = false;
    let lastClientX = 0;
    let bounceImpulse = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (isDragging) {
        const dx = e.clientX - lastClientX;
        lastClientX = e.clientX;
        targetRotY = Math.max(-0.55, Math.min(0.55, targetRotY + dx * 0.006));
        return;
      }
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
      targetRotY = nx * 0.28;
      targetRotX = -ny * 0.1;
    };

    const handlePointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastClientX = e.clientX;
      bounceImpulse = 1.0;
    };

    const handlePointerUp = () => {
      isDragging = false;
    };

    container.addEventListener("pointermove", handlePointerMove);
    container.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("pointerup", handlePointerUp);

    const handleResize = () => {
      const w = container.clientWidth || 560;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    const clock = new THREE.Clock();
    let rafId = 0;
    const animate = () => {
      const t = clock.getElapsedTime();
      bounceImpulse *= 0.93;

      // Smooth spatial camera & campus orbit sway
      world.rotation.y += (targetRotY + Math.sin(t * 0.35) * 0.06 - world.rotation.y) * 0.06;
      world.rotation.x += (targetRotX - world.rotation.x) * 0.06;

      // Star finial gentle spin
      starFinial.rotation.y = t * 1.4;

      // Children & teacher joyful bounce and waving
      characters.forEach((ch, idx) => {
        ch.position.y = 0.05 + Math.abs(Math.sin(t * 2.5 + idx * 1.1)) * (0.08 + bounceImpulse * 0.18);
        const armR = ch.getObjectByName("armR");
        if (armR) {
          armR.rotation.z = -1.0 + Math.sin(t * 5 + idx) * 0.32;
        }
      });

      // Balloons float smoothly
      balloons.forEach((b) => {
        b.mesh.position.y = b.baseY + Math.sin(t * 1.6 + b.phase) * 0.24 + bounceImpulse * 0.25;
        b.mesh.rotation.z = Math.sin(t * 1.2 + b.phase) * 0.08;
      });

      // Toy blocks subtle playful tilt
      blocks.forEach((blk, idx) => {
        blk.position.y =
          (idx === 2 ? 0.94 : 0.3) + Math.max(0, Math.sin(t * 2.2 + idx)) * bounceImpulse * 0.18;
      });

      // Drifting clouds & sunshine pulse
      clouds.forEach((c) => {
        const span = 12;
        c.group.position.x = ((c.baseX + t * c.speed + 6) % span) - 6;
      });
      sunSphere.scale.setScalar(1 + Math.sin(t * 1.8) * 0.04);

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      container.removeEventListener("pointermove", handlePointerMove);
      container.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointerup", handlePointerUp);
      blockTextures.forEach((tx) => tx.dispose());
      renderer.dispose();
    };
  }, []);

  if (fallbackMode) {
    return (
      <div className="relative h-[340px] sm:h-[420px] rounded-[2rem] overflow-hidden bg-gradient-to-b from-sky-200 via-sky-100 to-emerald-100 border-2 border-white shadow-inner flex flex-col items-center justify-center p-6 text-center">
        <img
          src="/samples/classroom-learning.jpg"
          alt={schoolShortName}
          className="absolute inset-0 h-full w-full object-cover opacity-85"
        />
        <div className="relative z-10 liquid-hero-chip rounded-3xl px-5 py-3 flex items-center gap-3">
          <img src={schoolLogoUrl} alt={schoolShortName} className="h-10 w-10 rounded-full object-cover" />
          <div className="text-left">
            <p className="school-brand-font text-xl text-blue-950 leading-none">{schoolShortName}</p>
            <p className="text-[11px] font-bold text-sky-800">Joyful Campus World</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-[340px] sm:h-[430px] rounded-[2rem] overflow-hidden bg-gradient-to-b from-sky-300/70 via-sky-100/80 to-emerald-100/75 border-2 border-white/90 shadow-inner">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-full bg-white/88 backdrop-blur-md border border-white px-3 py-1 shadow-xs">
        <img src={schoolLogoUrl} alt={schoolShortName} className="h-6 w-6 rounded-full object-cover" />
        <span className="school-brand-font text-base text-blue-950">{schoolShortName}</span>
      </div>
      <div className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-white/80 backdrop-blur-md border border-white px-3 py-1 text-[10px] font-extrabold text-sky-900 shadow-xs">
        Interactive 3D Campus · Move mouse or tap to bounce
      </div>
    </div>
  );
};
