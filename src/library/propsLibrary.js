import * as THREE from 'three';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Built-in 3D Props Library (Weapons, Furniture, Macro Scale Environment Props & Primitives)
 * Plus Custom .OBJ / .GLB Prop Loader.
 */

export const PROP_PRESETS = [
  // Macro Environment & Scale Anchors
  { id: 'prop_couch', name: 'Giant Couch / Sofa', category: 'Macro Scenes', defaultColor: '#475569' },
  { id: 'prop_coffee_table', name: 'Coffee Table', category: 'Macro Scenes', defaultColor: '#785a40' },
  { id: 'prop_desk', name: 'Study Desk', category: 'Macro Scenes', defaultColor: '#8c6b4f' },
  { id: 'prop_giant_mug', name: 'Coffee Mug', category: 'Macro Scenes', defaultColor: '#e2e8f0' },
  { id: 'prop_giant_book', name: 'Stack of Books', category: 'Macro Scenes', defaultColor: '#9f1239' },
  { id: 'prop_skyscraper', name: 'Mini Skyscraper', category: 'Macro Scenes', defaultColor: '#64748b' },
  { id: 'prop_city_cluster', name: 'Mini City Block', category: 'Macro Scenes', defaultColor: '#475569' },
  { id: 'prop_tiny_ref', name: 'Tiny Viewer Scale Ref', category: 'Macro Scenes', defaultColor: '#38bdf8' },
  // Weapons
  { id: 'prop_sword', name: 'Longsword', category: 'Weapons', defaultColor: '#94a3b8' },
  { id: 'prop_katana', name: 'Katana', category: 'Weapons', defaultColor: '#cbd5e1' },
  { id: 'prop_staff', name: 'Magic Staff', category: 'Weapons', defaultColor: '#a16207' },
  { id: 'prop_shield', name: 'Kite Shield', category: 'Weapons', defaultColor: '#64748b' },
  { id: 'prop_pistol', name: 'Handgun', category: 'Weapons', defaultColor: '#334155' },
  { id: 'prop_bow', name: 'Recurve Bow', category: 'Weapons', defaultColor: '#92400e' },
  // Furniture & Primitives
  { id: 'prop_chair', name: 'Studio Chair', category: 'Furniture', defaultColor: '#78716c' },
  { id: 'prop_stool', name: 'Posing Stool', category: 'Furniture', defaultColor: '#8c6d53' },
  { id: 'prop_barrel', name: 'Wood Barrel', category: 'Furniture', defaultColor: '#854d0e' },
  { id: 'prop_box', name: 'Cube / Crate', category: 'Primitives', defaultColor: '#94a3b8' },
  { id: 'prop_cylinder', name: 'Pillar / Cylinder', category: 'Primitives', defaultColor: '#94a3b8' },
  { id: 'prop_sphere', name: 'Sphere / Orb', category: 'Primitives', defaultColor: '#38bdf8' },
];

function m(geo, mat) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.isPropMesh = true;
  return mesh;
}

export function buildProceduralProp(propId, colorHex = null) {
  const preset = PROP_PRESETS.find((p) => p.id === propId) || PROP_PRESETS[0];
  const primaryMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex || preset.defaultColor),
    roughness: 0.48,
    metalness: preset.category === 'Weapons' ? 0.55 : 0.08,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x262930,
    roughness: 0.72,
    metalness: 0.18,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.35,
    metalness: 0.5,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0x0284c7,
    emissiveIntensity: 0.22,
    roughness: 0.25,
    metalness: 0.4,
  });

  const group = new THREE.Group();
  group.name = preset.name;
  group.userData.primaryMaterial = primaryMat;

  switch (preset.id) {
    // ================= MACRO SCENE PROPS =================
    case 'prop_couch': {
      const base = m(new THREE.BoxGeometry(2.15, 0.34, 0.92), primaryMat);
      base.position.set(0, 0.24, 0);
      const back = m(new THREE.BoxGeometry(2.15, 0.62, 0.24), primaryMat);
      back.position.set(0, 0.68, -0.35);
      const armL = m(new THREE.BoxGeometry(0.22, 0.52, 0.92), primaryMat);
      armL.position.set(0.98, 0.48, 0);
      const armR = armL.clone();
      armR.position.x = -0.98;
      // Cushions
      for (const cx of [-0.56, 0, 0.56]) {
        const cush = m(new THREE.BoxGeometry(0.54, 0.14, 0.68), primaryMat);
        cush.position.set(cx, 0.46, 0.08);
        group.add(cush);
      }
      // Legs
      for (const lx of [-0.95, 0.95]) {
        for (const lz of [-0.36, 0.36]) {
          const leg = m(new THREE.CylinderGeometry(0.03, 0.024, 0.12, 8), darkMat);
          leg.position.set(lx, 0.06, lz);
          group.add(leg);
        }
      }
      group.add(base, back, armL, armR);
      break;
    }
    case 'prop_coffee_table': {
      const top = m(new THREE.BoxGeometry(1.35, 0.06, 0.72), primaryMat);
      top.position.y = 0.44;
      const shelf = m(new THREE.BoxGeometry(1.18, 0.035, 0.58), darkMat);
      shelf.position.y = 0.18;
      group.add(top, shelf);
      for (const lx of [-0.58, 0.58]) {
        for (const lz of [-0.28, 0.28]) {
          const leg = m(new THREE.BoxGeometry(0.055, 0.44, 0.055), darkMat);
          leg.position.set(lx, 0.22, lz);
          group.add(leg);
        }
      }
      break;
    }
    case 'prop_desk': {
      const top = m(new THREE.BoxGeometry(1.65, 0.06, 0.85), primaryMat);
      top.position.y = 0.78;
      group.add(top);
      for (const lx of [-0.74, 0.74]) {
        const panel = m(new THREE.BoxGeometry(0.06, 0.76, 0.76), darkMat);
        panel.position.set(lx, 0.38, 0);
        group.add(panel);
      }
      break;
    }
    case 'prop_giant_mug': {
      const cup = m(new THREE.CylinderGeometry(0.068, 0.062, 0.14, 20), primaryMat);
      cup.position.y = 0.07;
      const coffee = m(new THREE.CylinderGeometry(0.06, 0.06, 0.01, 18), new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.2 }));
      coffee.position.y = 0.136;
      const handle = m(new THREE.TorusGeometry(0.042, 0.01, 8, 16, Math.PI), primaryMat);
      handle.rotation.z = -Math.PI / 2;
      handle.position.set(0.068, 0.072, 0);
      group.add(cup, coffee, handle);
      break;
    }
    case 'prop_giant_book': {
      const b1 = m(new THREE.BoxGeometry(0.24, 0.045, 0.32), primaryMat);
      b1.position.y = 0.022;
      const b2 = m(new THREE.BoxGeometry(0.22, 0.04, 0.30), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.6 }));
      b2.position.set(0.01, 0.064, -0.01);
      b2.rotation.y = 0.18;
      const b3 = m(new THREE.BoxGeometry(0.20, 0.036, 0.27), new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.6 }));
      b3.position.set(-0.01, 0.102, 0.01);
      b3.rotation.y = -0.24;
      group.add(b1, b2, b3);
      break;
    }
    case 'prop_skyscraper': {
      const tower = m(new THREE.BoxGeometry(0.32, 1.15, 0.32), primaryMat);
      tower.position.y = 0.575;
      const crown = m(new THREE.BoxGeometry(0.22, 0.16, 0.22), darkMat);
      crown.position.y = 1.23;
      const spire = m(new THREE.CylinderGeometry(0.008, 0.016, 0.26, 8), accentMat);
      spire.position.y = 1.44;
      // Glowing window strips for unmistakable city scale!
      for (let row = 0; row < 8; row++) {
        const wy = 0.14 + row * 0.125;
        const band = m(new THREE.BoxGeometry(0.33, 0.048, 0.33), windowMat);
        band.position.y = wy;
        group.add(band);
      }
      group.add(tower, crown, spire);
      break;
    }
    case 'prop_city_cluster': {
      // Miniature Kaiju-scale downtown block with varied buildings & street base
      const road = m(new THREE.BoxGeometry(2.8, 0.03, 2.8), darkMat);
      road.position.y = 0.015;
      group.add(road);

      const buildings = [
        [-1.02, -0.92, 0.36, 0.88, 0.36],
        [-0.45, -1.05, 0.32, 1.18, 0.34],
        [0.52, -1.02, 0.38, 1.05, 0.38],
        [1.06, -0.82, 0.32, 0.72, 0.34],
        [-1.08, -0.24, 0.34, 0.62, 0.38],
        [1.08, -0.18, 0.36, 0.94, 0.36],
        [-0.98, 0.62, 0.32, 0.54, 0.32],
        [0.98, 0.68, 0.34, 0.66, 0.34],
        [-0.44, 0.95, 0.28, 0.38, 0.28],
        [0.54, 0.98, 0.26, 0.46, 0.26],
      ];
      for (const [bx, bz, bw, bh, bd] of buildings) {
        const b = m(new THREE.BoxGeometry(bw, bh, bd), primaryMat);
        b.position.set(bx, bh * 0.5 + 0.03, bz);
        group.add(b);

        const rows = Math.max(2, Math.floor(bh / 0.13));
        for (let r = 0; r < rows; r++) {
          const strip = m(new THREE.BoxGeometry(bw + 0.012, 0.038, bd + 0.012), windowMat);
          strip.position.set(bx, 0.11 + r * 0.125, bz);
          group.add(strip);
        }
      }
      break;
    }
    case 'prop_tiny_ref': {
      // Tiny glowing scale-reference human silhouette (~12cm tall compared to 1.75m giant = 1:15 scale!)
      const refMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(colorHex || '#38bdf8'),
        emissive: 0x0284c7,
        emissiveIntensity: 0.45,
        roughness: 0.3,
      });
      const h = 0.11;
      const head = m(new THREE.SphereGeometry(0.012, 10, 8), refMat);
      head.position.y = h * 0.88;
      const torso = m(new THREE.CylinderGeometry(0.015, 0.012, h * 0.38, 10), refMat);
      torso.position.y = h * 0.58;
      const legL = m(new THREE.CylinderGeometry(0.006, 0.005, h * 0.42, 8), refMat);
      legL.position.set(0.008, h * 0.21, 0);
      const legR = legL.clone();
      legR.position.x = -0.008;
      const baseRing = m(new THREE.TorusGeometry(0.034, 0.004, 6, 20), accentMat);
      baseRing.rotation.x = Math.PI / 2;
      baseRing.position.y = 0.004;
      group.add(head, torso, legL, legR, baseRing);
      break;
    }

    // ================= WEAPONS =================
    case 'prop_sword': {
      const handle = m(new THREE.CylinderGeometry(0.015, 0.017, 0.22, 10), darkMat);
      const pommel = m(new THREE.SphereGeometry(0.025, 10, 8), accentMat);
      pommel.position.y = -0.12;
      const guard = m(new THREE.BoxGeometry(0.22, 0.024, 0.036), accentMat);
      guard.position.y = 0.11;
      const blade = m(new THREE.BoxGeometry(0.048, 0.86, 0.012), primaryMat);
      blade.position.y = 0.55;
      const tip = m(new THREE.ConeGeometry(0.034, 0.12, 4), primaryMat);
      tip.rotation.y = Math.PI / 4;
      tip.scale.set(1, 1, 0.26);
      tip.position.y = 1.04;
      group.add(handle, pommel, guard, blade, tip);
      break;
    }
    case 'prop_katana': {
      const handle = m(new THREE.CylinderGeometry(0.014, 0.016, 0.28, 10), darkMat);
      const tsuba = m(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 16), accentMat);
      tsuba.position.y = 0.14;
      const blade = m(new THREE.BoxGeometry(0.03, 0.94, 0.008), primaryMat);
      blade.position.set(0.01, 0.61, 0);
      blade.rotation.z = -0.025;
      group.add(handle, tsuba, blade);
      break;
    }
    case 'prop_staff': {
      const shaft = m(new THREE.CylinderGeometry(0.018, 0.02, 1.85, 12), primaryMat);
      shaft.position.y = 0.55;
      const ring = m(new THREE.TorusGeometry(0.09, 0.015, 10, 20), accentMat);
      ring.position.y = 1.54;
      const orb = m(
        new THREE.OctahedronGeometry(0.052),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.45,
          roughness: 0.2,
        })
      );
      orb.position.y = 1.54;
      group.add(shaft, ring, orb);
      break;
    }
    case 'prop_shield': {
      const body = m(new THREE.BoxGeometry(0.54, 0.72, 0.04), primaryMat);
      const boss = m(new THREE.SphereGeometry(0.08, 14, 10), accentMat);
      boss.scale.set(1, 1, 0.45);
      boss.position.z = 0.025;
      group.add(body, boss);
      break;
    }
    case 'prop_pistol': {
      const grip = m(new THREE.BoxGeometry(0.032, 0.11, 0.05), darkMat);
      grip.rotation.x = 0.22;
      const slide = m(new THREE.BoxGeometry(0.034, 0.046, 0.22), primaryMat);
      slide.position.set(0, 0.068, 0.06);
      group.add(grip, slide);
      break;
    }
    case 'prop_bow': {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.68, -0.14),
        new THREE.Vector3(0, -0.35, 0.08),
        new THREE.Vector3(0, 0, 0.12),
        new THREE.Vector3(0, 0.35, 0.08),
        new THREE.Vector3(0, 0.68, -0.14),
      ]);
      const limb = m(new THREE.TubeGeometry(curve, 24, 0.016, 8, false), primaryMat);
      const string = m(
        new THREE.CylinderGeometry(0.003, 0.003, 1.36, 6),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0 })
      );
      string.position.set(0, 0, -0.14);
      group.add(limb, string);
      break;
    }

    // ================= FURNITURE & PRIMITIVES =================
    case 'prop_chair': {
      const seat = m(new THREE.BoxGeometry(0.46, 0.045, 0.46), primaryMat);
      seat.position.y = 0.48;
      const back = m(new THREE.BoxGeometry(0.46, 0.48, 0.04), primaryMat);
      back.position.set(0, 0.74, -0.21);
      group.add(seat, back);
      for (const lx of [-0.19, 0.19]) {
        for (const lz of [-0.19, 0.19]) {
          const leg = m(new THREE.BoxGeometry(0.042, 0.48, 0.042), darkMat);
          leg.position.set(lx, 0.24, lz);
          group.add(leg);
        }
      }
      break;
    }
    case 'prop_stool': {
      const top = m(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 18), primaryMat);
      top.position.y = 0.5;
      group.add(top);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const leg = m(new THREE.CylinderGeometry(0.018, 0.014, 0.52, 8), darkMat);
        leg.position.set(Math.cos(a) * 0.14, 0.25, Math.sin(a) * 0.14);
        leg.rotation.z = Math.cos(a) * 0.08;
        leg.rotation.x = -Math.sin(a) * 0.08;
        group.add(leg);
      }
      break;
    }
    case 'prop_barrel': {
      const body = m(new THREE.CylinderGeometry(0.27, 0.27, 0.72, 18), primaryMat);
      body.position.y = 0.36;
      const band1 = m(new THREE.TorusGeometry(0.272, 0.012, 8, 22), darkMat);
      band1.rotation.x = Math.PI / 2;
      band1.position.y = 0.18;
      const band2 = band1.clone();
      band2.position.y = 0.54;
      group.add(body, band1, band2);
      break;
    }
    case 'prop_cylinder': {
      const cyl = m(new THREE.CylinderGeometry(0.24, 0.24, 0.9, 20), primaryMat);
      cyl.position.y = 0.45;
      group.add(cyl);
      break;
    }
    case 'prop_sphere': {
      const sph = m(new THREE.SphereGeometry(0.22, 24, 18), primaryMat);
      sph.position.y = 0.22;
      group.add(sph);
      break;
    }
    case 'prop_box':
    default: {
      const box = m(new THREE.BoxGeometry(0.5, 0.5, 0.5), primaryMat);
      box.position.y = 0.25;
      group.add(box);
      break;
    }
  }

  return { group, preset };
}

const objLoader = new OBJLoader();
const gltfLoader = new GLTFLoader();

export async function loadCustomPropFile(file) {
  const ext = file.name.split('.').pop()?.toLowerCase() || 'obj';
  let root;

  if (ext === 'obj') {
    const text = await file.text();
    root = objLoader.parse(text);
    const mat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.55, metalness: 0.1 });
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.material = mat;
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.userData.isPropMesh = true;
      }
    });
  } else {
    const buf = await file.arrayBuffer();
    const gltf = await new Promise((resolve, reject) => gltfLoader.parse(buf, '', resolve, reject));
    root = gltf.scene;
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.userData.isPropMesh = true;
      }
    });
  }

  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = 0.75 / maxDim;

  const wrapper = new THREE.Group();
  wrapper.name = file.name.replace(/\.[^.]+$/, '');
  root.scale.setScalar(scale);
  root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  wrapper.add(root);
  return wrapper;
}
