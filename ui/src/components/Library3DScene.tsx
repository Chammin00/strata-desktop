import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { playBrassClick } from '../utils/soundFx';

export interface SceneBookSpec {
  id: string;
  volNum: string;
  shortTitle: string;
  title: string;
  color: string;
  shelfRow: number;
  count: number;
}

interface Library3DSceneProps {
  books: SceneBookSpec[];
  openBookIds: string[];
  onSelectBook: (bookId: string) => void;
  onSelectObject: (target: 'tv' | 'camera' | 'lamp') => void;
}

function makeSpineTexture(volNum: string, title: string, colorHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Leather spine base
    const grad = ctx.createLinearGradient(0, 0, canvas.width, 0);
    grad.addColorStop(0, '#120e0b');
    grad.addColorStop(0.16, colorHex);
    grad.addColorStop(0.84, colorHex);
    grad.addColorStop(1, '#0d0a08');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Gold foil bands
    ctx.fillStyle = '#D9B66B';
    ctx.fillRect(14, 34, canvas.width - 28, 7);
    ctx.fillRect(14, 50, canvas.width - 28, 3);
    ctx.fillRect(14, canvas.height - 46, canvas.width - 28, 7);
    ctx.fillRect(14, canvas.height - 58, canvas.width - 28, 3);

    // Volume label
    ctx.fillStyle = '#E8CA82';
    ctx.font = 'bold 26px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`VOL ${volNum}`, canvas.width / 2, 102);

    // Title (rotated vertically along spine)
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2 + 24);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#F7F3E8';
    ctx.font = 'bold 34px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title.slice(0, 14), 0, 0);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function Library3DScene({
  books,
  openBookIds,
  onSelectBook,
  onSelectObject,
}: Library3DSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);
  const [lampOn, setLampOn] = useState(true);

  const openIdsRef = useRef<string[]>(openBookIds);
  openIdsRef.current = openBookIds;

  const callbacksRef = useRef({ onSelectBook, onSelectObject });
  callbacksRef.current = { onSelectBook, onSelectObject };

  const lampOnRef = useRef(lampOn);
  lampOnRef.current = lampOn;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#131110');
    scene.fog = new THREE.Fog('#131110', 9, 20);

    const camera = new THREE.PerspectiveCamera(
      40,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      40
    );
    camera.position.set(0.15, 2.55, 6.2);
    camera.lookAt(0, 0.95, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'default',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    // Studio Lighting
    const ambient = new THREE.AmbientLight('#d8c8b4', 0.65);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#fff2dc', 1.25);
    keyLight.position.set(3.2, 6.2, 4.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const lampLight = new THREE.PointLight('#ffbe66', 3.4, 9, 1.6);
    lampLight.position.set(-1.35, 1.85, -0.55);
    lampLight.castShadow = true;
    scene.add(lampLight);

    const shelfGlow = new THREE.PointLight('#ffcb82', 1.4, 6, 1.8);
    shelfGlow.position.set(-2.35, 2.2, 0.8);
    scene.add(shelfGlow);

    // Materials
    const walnutMat = new THREE.MeshStandardMaterial({ color: '#3e291b', roughness: 0.58, metalness: 0.08 });
    const darkWalnutMat = new THREE.MeshStandardMaterial({ color: '#261810', roughness: 0.68, metalness: 0.05 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.78, metalness: 0.05 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#c9a45c', roughness: 0.32, metalness: 0.78 });
    const paperMat = new THREE.MeshStandardMaterial({ color: '#f1ead8', roughness: 0.88, metalness: 0.0 });
    const gunmetalMat = new THREE.MeshStandardMaterial({ color: '#22262e', roughness: 0.42, metalness: 0.62 });
    const emeraldGlassMat = new THREE.MeshStandardMaterial({
      color: '#1b6b4b',
      emissive: '#0e4730',
      emissiveIntensity: 0.85,
      roughness: 0.22,
      metalness: 0.1,
    });

    // Back studio wall
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 12),
      new THREE.MeshStandardMaterial({ color: '#181513', roughness: 0.92 })
    );
    wall.position.set(0, 3.2, -2.2);
    wall.receiveShadow = true;
    scene.add(wall);

    // Walnut Desk Top
    const desk = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.24, 3.8), walnutMat);
    desk.position.set(0, -0.12, 0.35);
    desk.receiveShadow = true;
    scene.add(desk);

    // Stitched Leather Desk Mat
    const mat = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.03, 2.2), leatherMat);
    mat.position.set(0.1, 0.015, 0.65);
    mat.receiveShadow = true;
    scene.add(mat);

    const pickables: THREE.Object3D[] = [];
    const bookMeshes: {
      id: string;
      group: THREE.Group;
      baseZ: number;
      currentPull: number;
      textures: THREE.Texture[];
    }[] = [];

    // 1. 3D Wooden Bookcase (Left of Desk)
    const bookcaseGroup = new THREE.Group();
    bookcaseGroup.position.set(-2.95, 0, -0.55);
    bookcaseGroup.rotation.y = 0.24;
    scene.add(bookcaseGroup);

    const caseW = 2.05;
    const caseH = 3.15;
    const caseD = 0.72;

    // Back panel & side walls
    const backPanel = new THREE.Mesh(new THREE.BoxGeometry(caseW, caseH, 0.08), darkWalnutMat);
    backPanel.position.set(0, caseH / 2, -caseD / 2);
    backPanel.receiveShadow = true;
    bookcaseGroup.add(backPanel);

    const leftSide = new THREE.Mesh(new THREE.BoxGeometry(0.1, caseH, caseD), walnutMat);
    leftSide.position.set(-caseW / 2 + 0.05, caseH / 2, 0);
    leftSide.castShadow = true;
    leftSide.receiveShadow = true;
    bookcaseGroup.add(leftSide);

    const rightSide = new THREE.Mesh(new THREE.BoxGeometry(0.1, caseH, caseD), walnutMat);
    rightSide.position.set(caseW / 2 - 0.05, caseH / 2, 0);
    rightSide.castShadow = true;
    rightSide.receiveShadow = true;
    bookcaseGroup.add(rightSide);

    // Crown & 3 Shelves
    const shelfYs = [0.06, 1.08, 2.08, 3.1];
    shelfYs.forEach((sy, idx) => {
      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(idx === 3 ? caseW + 0.14 : caseW, idx === 3 ? 0.14 : 0.09, idx === 3 ? caseD + 0.1 : caseD),
        walnutMat
      );
      plank.position.set(0, sy, 0.02);
      plank.castShadow = true;
      plank.receiveShadow = true;
      bookcaseGroup.add(plank);
    });

    // Place 9 3D Hardcover Books on the 3 shelves (3 per shelf)
    const rowYBase = [2.14, 1.14, 0.12]; // Row 0 = top shelf, Row 1 = mid, Row 2 = bottom
    const rows = [0, 1, 2];
    rows.forEach((rowIdx) => {
      const rowBooks = books.filter((b) => b.shelfRow === rowIdx);
      rowBooks.forEach((b, colIdx) => {
        const bGroup = new THREE.Group();
        const spineTex = makeSpineTexture(b.volNum, b.shortTitle, b.color);
        const coverMat = new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.55, metalness: 0.08 });
        const spineMat = new THREE.MeshStandardMaterial({ map: spineTex, roughness: 0.48, metalness: 0.12 });

        const bookGeo = new THREE.BoxGeometry(0.46, 0.78, 0.54);
        const materials = [
          coverMat, // right
          coverMat, // left
          paperMat, // top (cream pages!)
          paperMat, // bottom
          spineMat, // front spine facing user
          paperMat, // back
        ];
        const mesh = new THREE.Mesh(bookGeo, materials);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData = { kind: 'book', id: b.id, label: `VOL ${b.volNum} · ${b.title} (${b.count})` };
        bGroup.add(mesh);
        pickables.push(mesh);

        const xPos = -0.56 + colIdx * 0.56;
        const yPos = (rowYBase[rowIdx] ?? 0.12) + 0.39;
        const baseZ = 0.04;
        bGroup.position.set(xPos, yPos, baseZ);
        bookcaseGroup.add(bGroup);

        bookMeshes.push({
          id: b.id,
          group: bGroup,
          baseZ,
          currentPull: 0,
          textures: [spineTex],
        });
      });
    });

    // 2. 3D Brass Banker's Desk Lamp (Back-left of desk)
    const lampGroup = new THREE.Group();
    lampGroup.position.set(-1.35, 0, -0.7);
    scene.add(lampGroup);

    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.08, 24), brassMat);
    lampBase.position.y = 0.04;
    lampBase.castShadow = true;
    lampGroup.add(lampBase);

    const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 1.35, 16), brassMat);
    lampStem.position.y = 0.72;
    lampStem.castShadow = true;
    lampGroup.add(lampStem);

    const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.36, 0.28, 24), emeraldGlassMat);
    lampShade.position.set(0.12, 1.42, 0.12);
    lampShade.rotation.z = -0.22;
    lampShade.castShadow = true;
    lampShade.userData = { kind: 'object', target: 'lamp', label: 'Desk Lamp — Click to toggle light' };
    lampGroup.add(lampShade);
    pickables.push(lampShade);

    // 3. 3D Retro Mini TV (Right-back desk corner)
    const tvGroup = new THREE.Group();
    tvGroup.position.set(2.55, 0, -0.35);
    tvGroup.rotation.y = -0.32;
    scene.add(tvGroup);

    const tvBody = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.02, 0.78), gunmetalMat);
    tvBody.position.y = 0.56;
    tvBody.castShadow = true;
    tvBody.receiveShadow = true;
    tvBody.userData = { kind: 'object', target: 'tv', label: 'Strata Mini TV — Click for Media Channels' };
    tvGroup.add(tvBody);
    pickables.push(tvBody);

    const tvScreenMat = new THREE.MeshStandardMaterial({
      color: '#1b3554',
      emissive: '#1e4a7a',
      emissiveIntensity: 0.9,
      roughness: 0.18,
      metalness: 0.2,
    });
    const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.72), tvScreenMat);
    tvScreen.position.set(-0.04, 0.58, 0.4);
    tvScreen.userData = tvBody.userData;
    tvGroup.add(tvScreen);
    pickables.push(tvScreen);

    // Twin antennas
    const ant1 = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.75, 8), brassMat);
    ant1.position.set(-0.18, 1.38, -0.05);
    ant1.rotation.z = 0.32;
    tvGroup.add(ant1);
    const ant2 = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.75, 8), brassMat);
    ant2.position.set(0.18, 1.38, -0.05);
    ant2.rotation.z = -0.32;
    tvGroup.add(ant2);

    // 4. 3D Security Camera Monitor (Right-front desk)
    const camGroup = new THREE.Group();
    camGroup.position.set(2.5, 0, 0.92);
    camGroup.rotation.y = -0.42;
    scene.add(camGroup);

    const camStand = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.34), gunmetalMat);
    camStand.position.y = 0.03;
    camGroup.add(camStand);

    const camNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.28, 12), gunmetalMat);
    camNeck.position.y = 0.18;
    camGroup.add(camNeck);

    const camBody = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.68, 0.12), gunmetalMat);
    camBody.position.y = 0.56;
    camBody.castShadow = true;
    camBody.userData = { kind: 'object', target: 'camera', label: 'Security Monitor — Nest Doorbell & Cameras' };
    camGroup.add(camBody);
    pickables.push(camBody);

    const camScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.94, 0.56),
      new THREE.MeshStandardMaterial({
        color: '#112a21',
        emissive: '#144d38',
        emissiveIntensity: 0.75,
        roughness: 0.2,
      })
    );
    camScreen.position.set(0, 0.56, 0.065);
    camScreen.userData = camBody.userData;
    camGroup.add(camScreen);
    pickables.push(camScreen);

    // 5. 3D Open Hardcover Book resting on the Leather Mat
    const deskBookGroup = new THREE.Group();
    deskBookGroup.position.set(0.05, 0.04, 0.72);
    scene.add(deskBookGroup);

    const openCover = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 0.04, 1.38),
      new THREE.MeshStandardMaterial({ color: '#1F5B43', roughness: 0.55 })
    );
    openCover.castShadow = true;
    openCover.receiveShadow = true;
    deskBookGroup.add(openCover);

    const leftPageMesh = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.07, 1.28), paperMat);
    leftPageMesh.position.set(-0.51, 0.055, 0);
    leftPageMesh.rotation.z = -0.03;
    deskBookGroup.add(leftPageMesh);

    const rightPageMesh = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.07, 1.28), paperMat);
    rightPageMesh.position.set(0.51, 0.055, 0);
    rightPageMesh.rotation.z = 0.03;
    deskBookGroup.add(rightPageMesh);

    // Raycasting & On-Demand Render Loop (0% idle GPU!)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(-99, -99);
    let hoveredId: string | null = null;
    let targetCamX = 0.15;
    let targetCamY = 2.55;
    let rafId: number | null = null;
    let activeFrames = 30;

    const wake = (frames = 35) => {
      activeFrames = Math.max(activeFrames, frames);
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const tick = () => {
      rafId = null;

      camera.position.x += (targetCamX - camera.position.x) * 0.08;
      camera.position.y += (targetCamY - camera.position.y) * 0.08;
      camera.lookAt(0, 0.95, 0);

      lampLight.intensity += ((lampOnRef.current ? 3.4 : 0.15) - lampLight.intensity) * 0.15;
      emeraldGlassMat.emissiveIntensity = lampOnRef.current ? 0.85 : 0.05;

      const openSet = new Set(openIdsRef.current);
      for (const bm of bookMeshes) {
        const wantPull = bm.id === hoveredId ? 0.34 : openSet.has(bm.id) ? 0.18 : 0;
        bm.currentPull += (wantPull - bm.currentPull) * 0.18;
        bm.group.position.z = bm.baseZ + bm.currentPull;
        bm.group.rotation.x = bm.id === hoveredId ? -0.14 : 0;
      }

      deskBookGroup.visible = openIdsRef.current.length > 0;
      renderer.render(scene, camera);

      activeFrames -= 1;
      if (activeFrames > 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const updatePointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      targetCamX = 0.15 + pointer.x * 0.38;
      targetCamY = 2.55 + pointer.y * 0.18;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length > 0) {
        const ud = hits[0].object.userData as { kind?: string; id?: string; label?: string };
        hoveredId = ud.kind === 'book' ? ud.id ?? null : null;
        renderer.domElement.style.cursor = 'pointer';
        setHoveredLabel(ud.label ?? null);
      } else {
        hoveredId = null;
        renderer.domElement.style.cursor = 'default';
        setHoveredLabel(null);
      }
      wake(30);
    };

    const handleClick = () => {
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length === 0) return;
      const ud = hits[0].object.userData as {
        kind?: string;
        id?: string;
        target?: 'tv' | 'camera' | 'lamp';
      };
      if (ud.kind === 'book' && ud.id) {
        callbacksRef.current.onSelectBook(ud.id);
        wake(40);
      } else if (ud.kind === 'object' && ud.target) {
        if (ud.target === 'lamp') {
          playBrassClick();
          setLampOn((prev) => !prev);
        }
        callbacksRef.current.onSelectObject(ud.target);
        wake(40);
      }
    };

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
      wake(10);
    };

    renderer.domElement.addEventListener('pointermove', updatePointer);
    renderer.domElement.addEventListener('click', handleClick);
    window.addEventListener('resize', handleResize);
    wake(45);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointermove', updatePointer);
      renderer.domElement.removeEventListener('click', handleClick);
      window.removeEventListener('resize', handleResize);
      bookMeshes.forEach((bm) => bm.textures.forEach((t) => t.dispose()));
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [books]);

  return (
    <div className="pc-3d-room-wrap">
      <div ref={mountRef} className="pc-3d-canvas-mount" />
      {hoveredLabel && <div className="pc-3d-tooltip">{hoveredLabel}</div>}
    </div>
  );
}
