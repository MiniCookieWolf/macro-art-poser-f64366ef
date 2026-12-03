import * as THREE from 'three';
import { FINGER_NAMES } from './unifiedRig.js';
import { createRigAdapter } from './boneMapper.js';

/**
 * Procedural Sculpted Rigged Humanoid Models
 * Every preset builds a true THREE.Bone hierarchy matching ALL_CANONICAL_BONES
 * with canonical T-Pose rest orientation (+Y up, +Z forward, +X left).
 */

export const PROCEDURAL_MODEL_PRESETS = [
  {
    id: 'mannequin',
    name: 'Artist Mannequin',
    category: 'Structural',
    license: 'Built-in CC0',
    description: 'Sculpted wooden/clay studio mannequin with anatomical ribcage, pelvis, and Loomis head planes.',
    defaultColor: '#d4c3b0',
    jointColor: '#9c8671',
    proportions: {
      hipY: 0.94,
      hipWidth: 0.115,
      pelvisW: 0.25,
      pelvisH: 0.17,
      pelvisD: 0.17,
      waistW: 0.20,
      chestW: 0.30,
      chestH: 0.26,
      chestD: 0.20,
      shoulderX: 0.185,
      upperArmLen: 0.285,
      foreArmLen: 0.255,
      armRadius: 0.044,
      thighLen: 0.43,
      shinLen: 0.42,
      legRadius: 0.064,
      headScale: [0.095, 0.125, 0.105],
      neckLen: 0.09,
      handScale: 1.0,
      style: 'mannequin',
    },
  },
  {
    id: 'athletic_male',
    name: 'Athletic Male',
    category: 'Realistic',
    license: 'Built-in CC0',
    description: '8-head heroic male proportions with broad shoulders, tapered waist, and defined limb volumes.',
    defaultColor: '#c9d2dc',
    jointColor: '#a2aebc',
    proportions: {
      hipY: 0.96,
      hipWidth: 0.11,
      pelvisW: 0.26,
      pelvisH: 0.17,
      pelvisD: 0.18,
      waistW: 0.23,
      chestW: 0.36,
      chestH: 0.28,
      chestD: 0.225,
      shoulderX: 0.215,
      upperArmLen: 0.30,
      foreArmLen: 0.265,
      armRadius: 0.052,
      thighLen: 0.44,
      shinLen: 0.43,
      legRadius: 0.072,
      headScale: [0.095, 0.126, 0.108],
      neckLen: 0.095,
      handScale: 1.05,
      style: 'sculpted',
    },
  },
  {
    id: 'stylized_female',
    name: 'Anime / Female',
    category: 'Anime',
    license: 'Built-in CC0',
    description: 'Slender 7.5-head stylized female/anime proportions with narrow shoulders and graceful limb taper.',
    defaultColor: '#e2d7d5',
    jointColor: '#c4b4b2',
    proportions: {
      hipY: 0.91,
      hipWidth: 0.115,
      pelvisW: 0.27,
      pelvisH: 0.16,
      pelvisD: 0.175,
      waistW: 0.175,
      chestW: 0.255,
      chestH: 0.235,
      chestD: 0.18,
      shoulderX: 0.155,
      upperArmLen: 0.265,
      foreArmLen: 0.24,
      armRadius: 0.036,
      thighLen: 0.42,
      shinLen: 0.415,
      legRadius: 0.056,
      headScale: [0.098, 0.122, 0.104],
      neckLen: 0.088,
      handScale: 0.92,
      style: 'female',
    },
  },
  {
    id: 'blocky',
    name: 'Blocky Form Bot',
    category: 'Structural',
    license: 'Built-in CC0',
    description: 'Planar Loomis construction boxes to study perspective, foreshortening, and light planes.',
    defaultColor: '#cbd5e1',
    jointColor: '#64748b',
    proportions: {
      hipY: 0.94,
      hipWidth: 0.115,
      pelvisW: 0.25,
      pelvisH: 0.16,
      pelvisD: 0.16,
      waistW: 0.20,
      chestW: 0.31,
      chestH: 0.27,
      chestD: 0.19,
      shoulderX: 0.19,
      upperArmLen: 0.285,
      foreArmLen: 0.255,
      armRadius: 0.044,
      thighLen: 0.43,
      shinLen: 0.42,
      legRadius: 0.062,
      headScale: [0.096, 0.125, 0.106],
      neckLen: 0.085,
      handScale: 1.0,
      style: 'blocky',
    },
  },
  {
    id: 'chibi',
    name: 'Chibi Figure',
    category: 'Stylized',
    license: 'Built-in CC0',
    description: 'Expressive 3-head chibi proportions with oversized head and compact limbs.',
    defaultColor: '#f0dfd8',
    jointColor: '#d0b6ab',
    proportions: {
      hipY: 0.56,
      hipWidth: 0.095,
      pelvisW: 0.21,
      pelvisH: 0.12,
      pelvisD: 0.15,
      waistW: 0.18,
      chestW: 0.22,
      chestH: 0.17,
      chestD: 0.16,
      shoulderX: 0.14,
      upperArmLen: 0.17,
      foreArmLen: 0.15,
      armRadius: 0.038,
      thighLen: 0.24,
      shinLen: 0.24,
      legRadius: 0.054,
      headScale: [0.165, 0.185, 0.168],
      neckLen: 0.055,
      handScale: 0.85,
      style: 'mannequin',
    },
  },
  {
    id: 'stick',
    name: 'Stick / Gesture Rig',
    category: 'Structural',
    license: 'Built-in CC0',
    description: 'Minimalist skeleton rods and joint spheres for fast gesture & line-of-action studies.',
    defaultColor: '#e2e8f0',
    jointColor: '#f59e0b',
    proportions: {
      hipY: 0.94,
      hipWidth: 0.115,
      pelvisW: 0.24,
      pelvisH: 0.15,
      pelvisD: 0.14,
      waistW: 0.18,
      chestW: 0.30,
      chestH: 0.26,
      chestD: 0.18,
      shoulderX: 0.185,
      upperArmLen: 0.285,
      foreArmLen: 0.255,
      armRadius: 0.016,
      thighLen: 0.43,
      shinLen: 0.42,
      legRadius: 0.02,
      headScale: [0.09, 0.118, 0.098],
      neckLen: 0.09,
      handScale: 0.95,
      style: 'stick',
    },
  },
];

function createBone(name, parent, x = 0, y = 0, z = 0) {
  const b = new THREE.Bone();
  b.name = name;
  b.position.set(x, y, z);
  if (parent) parent.add(b);
  return b;
}

function makeMesh(geo, mat, name = '') {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  m.name = name;
  m.userData.isModelMesh = true;
  return m;
}

function createLimbGeo(style, rTop, rBot, len) {
  if (style === 'blocky') {
    return new THREE.BoxGeometry(rTop * 1.9, len, rTop * 1.7);
  }
  if (style === 'stick') {
    return new THREE.CylinderGeometry(rTop, rBot, len, 10);
  }
  return new THREE.CylinderGeometry(rTop, rBot, len, 16);
}

/**
 * Build a complete articulated procedural humanoid figure wrapped in a RigAdapter.
 */
export function buildProceduralModel(presetId = 'mannequin', customColor = null) {
  const preset =
    PROCEDURAL_MODEL_PRESETS.find((p) => p.id === presetId) || PROCEDURAL_MODEL_PRESETS[0];
  const P = preset.proportions;
  const style = P.style;

  const mainMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(customColor || preset.defaultColor),
    roughness: style === 'blocky' ? 0.55 : 0.62,
    metalness: 0.05,
  });

  const jointMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(preset.jointColor),
    roughness: 0.48,
    metalness: 0.12,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(style === 'stick' ? '#38bdf8' : '#334155'),
    roughness: 0.5,
    metalness: 0.1,
  });

  const root = new THREE.Group();
  root.name = `Procedural_${preset.id}`;
  root.userData.mainMaterial = mainMat;
  root.userData.jointMaterial = jointMat;

  // --- SPINE & HEAD HIERARCHY ---
  const Hips = createBone('Hips', root, 0, P.hipY, 0);
  const Spine = createBone('Spine', Hips, 0, P.pelvisH * 0.55, 0);
  const Spine1 = createBone('Spine1', Spine, 0, 0.11, 0);
  const Spine2 = createBone('Spine2', Spine1, 0, 0.14, 0);
  const Neck = createBone('Neck', Spine2, 0, P.chestH * 0.52, 0);
  const Head = createBone('Head', Neck, 0, P.neckLen, 0);

  // Pelvis geometry
  if (style === 'stick') {
    const bar = makeMesh(new THREE.CylinderGeometry(0.015, 0.015, P.hipWidth * 2, 10), mainMat, 'PelvisBar');
    bar.rotation.z = Math.PI / 2;
    Hips.add(bar);
    Hips.add(makeMesh(new THREE.SphereGeometry(0.032, 12, 10), jointMat, 'HipJoint'));
  } else if (style === 'blocky') {
    const pelv = makeMesh(new THREE.BoxGeometry(P.pelvisW, P.pelvisH, P.pelvisD), mainMat, 'Pelvis');
    Hips.add(pelv);
    // Centerline indicator strip on front
    const strip = makeMesh(new THREE.BoxGeometry(0.014, P.pelvisH * 0.9, 0.008), accentMat, 'PelvisCenter');
    strip.position.set(0, 0, P.pelvisD * 0.5);
    Hips.add(strip);
  } else {
    const pelv = makeMesh(new THREE.CylinderGeometry(P.waistW * 0.48, P.pelvisW * 0.5, P.pelvisH, 16), mainMat, 'Pelvis');
    pelv.scale.set(1, 1, P.pelvisD / P.pelvisW);
    Hips.add(pelv);
    const groin = makeMesh(new THREE.SphereGeometry(P.pelvisW * 0.43, 14, 10), mainMat, 'PelvisBase');
    groin.scale.set(1, 0.55, P.pelvisD / P.pelvisW);
    groin.position.y = -P.pelvisH * 0.45;
    Hips.add(groin);
  }

  // Abdomen (Spine -> Spine1)
  if (style === 'stick') {
    const rod = makeMesh(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 10), mainMat, 'SpineRod');
    rod.position.y = 0.07;
    Spine.add(rod);
    const rod2 = makeMesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 10), mainMat, 'Spine1Rod');
    rod2.position.y = 0.08;
    Spine1.add(rod2);
  } else if (style === 'blocky') {
    const waist = makeMesh(new THREE.BoxGeometry(P.waistW, 0.12, P.pelvisD * 0.88), jointMat, 'Abdomen');
    waist.position.y = 0.055;
    Spine.add(waist);
    const rib = makeMesh(new THREE.BoxGeometry(P.chestW, P.chestH, P.chestD), mainMat, 'Ribcage');
    rib.position.y = P.chestH * 0.45;
    Spine1.add(rib);
    const centerLine = makeMesh(new THREE.BoxGeometry(0.014, P.chestH * 0.92, 0.008), accentMat, 'ChestCenter');
    centerLine.position.set(0, P.chestH * 0.45, P.chestD * 0.5);
    Spine1.add(centerLine);
  } else {
    const abdomen = makeMesh(
      new THREE.CylinderGeometry(P.waistW * 0.52, P.waistW * 0.46, 0.15, 16),
      mainMat,
      'Abdomen'
    );
    abdomen.scale.set(1, 1, 0.72);
    abdomen.position.y = 0.065;
    Spine.add(abdomen);

    const chest = makeMesh(
      new THREE.CylinderGeometry(P.chestW * 0.52, P.waistW * 0.5, P.chestH, 18),
      mainMat,
      'Chest'
    );
    chest.scale.set(1, 1, P.chestD / P.chestW);
    chest.position.y = P.chestH * 0.46;
    Spine1.add(chest);

    // Sculpted upper chest / clavicle mass
    const upperCap = makeMesh(new THREE.SphereGeometry(P.chestW * 0.48, 16, 12), mainMat, 'UpperTorso');
    upperCap.scale.set(1.02, 0.42, (P.chestD / P.chestW) * 0.95);
    upperCap.position.y = P.chestH * 0.88;
    Spine1.add(upperCap);

    // Subtle bust volume for stylized female preset
    if (style === 'female') {
      for (const sx of [-1, 1]) {
        const b = makeMesh(new THREE.SphereGeometry(0.056, 14, 12), mainMat, 'ChestContour');
        b.scale.set(1.0, 0.92, 0.88);
        b.position.set(sx * 0.062, P.chestH * 0.52, P.chestD * 0.44);
        Spine1.add(b);
      }
    }
  }

  // Stick shoulder bar
  if (style === 'stick') {
    const shBar = makeMesh(new THREE.CylinderGeometry(0.014, 0.014, P.shoulderX * 2, 10), mainMat, 'ShoulderBar');
    shBar.rotation.z = Math.PI / 2;
    shBar.position.y = P.chestH * 0.42;
    Spine2.add(shBar);
  }

  // Neck & Sculpted Loomis Head
  const neckMesh = makeMesh(
    new THREE.CylinderGeometry(style === 'stick' ? 0.012 : 0.045, style === 'stick' ? 0.014 : 0.052, P.neckLen * 1.15, 14),
    style === 'blocky' ? jointMat : mainMat,
    'NeckMesh'
  );
  neckMesh.position.y = P.neckLen * 0.5;
  Neck.add(neckMesh);

  const [hx, hy, hz] = P.headScale;
  if (style === 'blocky') {
    const headBox = makeMesh(new THREE.BoxGeometry(hx * 1.8, hy * 1.85, hz * 1.85), mainMat, 'HeadBox');
    headBox.position.y = hy * 0.92;
    Head.add(headBox);
  } else {
    const cranium = makeMesh(new THREE.SphereGeometry(1, 20, 16), mainMat, 'Cranium');
    cranium.scale.set(hx, hy * 0.92, hz);
    cranium.position.set(0, hy * 1.05, -hz * 0.05);
    Head.add(cranium);

    // Jaw / chin taper
    const jaw = makeMesh(new THREE.CylinderGeometry(hx * 0.82, hx * 0.44, hy * 0.85, 14), mainMat, 'Jaw');
    jaw.scale.set(1, 1, 0.92);
    jaw.position.set(0, hy * 0.52, hz * 0.14);
    Head.add(jaw);
  }

  // Facial orientation landmarks (brow ridge + nose wedge + vertical center line)
  // Critical for artists to read head pitch, yaw, and tilt!
  const brow = makeMesh(new THREE.BoxGeometry(hx * 1.42, hy * 0.075, hz * 0.16), accentMat, 'BrowLine');
  brow.position.set(0, hy * 1.02, hz * 0.92);
  Head.add(brow);

  const nose = makeMesh(new THREE.ConeGeometry(hx * 0.16, hy * 0.36, 4), accentMat, 'NoseGuide');
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, hy * 0.78, hz * 1.04);
  Head.add(nose);

  const faceLine = makeMesh(new THREE.BoxGeometry(hx * 0.06, hy * 1.35, hz * 0.06), accentMat, 'FaceCenterLine');
  faceLine.position.set(0, hy * 0.85, hz * 0.96);
  Head.add(faceLine);

  // --- ARMS & ARTICULATED HANDS ---
  for (const side of ['Left', 'Right']) {
    const dir = side === 'Left' ? 1 : -1;
    const Shoulder = createBone(`${side}Shoulder`, Spine2, dir * (P.shoulderX * 0.38), P.chestH * 0.38, 0);
    const Arm = createBone(`${side}Arm`, Shoulder, dir * (P.shoulderX * 0.62), 0, 0);
    const ForeArm = createBone(`${side}ForeArm`, Arm, dir * P.upperArmLen, 0, 0);
    const Hand = createBone(`${side}Hand`, ForeArm, dir * P.foreArmLen, 0, 0);

    // Deltoid / shoulder joint sphere
    const shSphere = makeMesh(
      new THREE.SphereGeometry(style === 'stick' ? 0.028 : P.armRadius * 1.18, 14, 12),
      jointMat,
      `${side}ShoulderJoint`
    );
    Arm.add(shSphere);

    // Upper Arm mesh
    const upperArmMesh = makeMesh(
      createLimbGeo(style, P.armRadius * 1.02, P.armRadius * 0.84, P.upperArmLen * 0.92),
      mainMat,
      `${side}UpperArmMesh`
    );
    upperArmMesh.rotation.z = -dir * (Math.PI / 2);
    upperArmMesh.position.x = dir * (P.upperArmLen * 0.5);
    Arm.add(upperArmMesh);

    // Elbow joint sphere
    ForeArm.add(
      makeMesh(
        new THREE.SphereGeometry(style === 'stick' ? 0.024 : P.armRadius * 0.86, 12, 10),
        jointMat,
        `${side}ElbowJoint`
      )
    );

    // ForeArm mesh
    const foreArmMesh = makeMesh(
      createLimbGeo(style, P.armRadius * 0.84, P.armRadius * 0.62, P.foreArmLen * 0.92),
      mainMat,
      `${side}ForeArmMesh`
    );
    foreArmMesh.rotation.z = -dir * (Math.PI / 2);
    foreArmMesh.position.x = dir * (P.foreArmLen * 0.5);
    ForeArm.add(foreArmMesh);

    // Wrist & Palm
    const hs = P.handScale;
    const palmLen = 0.088 * hs;
    const palmW = 0.078 * hs;
    const palmD = 0.026 * hs;

    Hand.add(
      makeMesh(
        new THREE.SphereGeometry(style === 'stick' ? 0.018 : P.armRadius * 0.6, 10, 8),
        jointMat,
        `${side}WristJoint`
      )
    );
    const palm = makeMesh(new THREE.BoxGeometry(palmLen, palmD, palmW), mainMat, `${side}Palm`);
    palm.position.set(dir * (palmLen * 0.5), 0, 0);
    Hand.add(palm);

    // Articulated 5 Fingers (3 phalanges each!)
    const fingerSpecs = [
      { name: 'Thumb', zOff: palmW * 0.45, xOff: palmLen * 0.45, len: [0.032, 0.026, 0.022], r: 0.0085 },
      { name: 'Index', zOff: palmW * 0.34, xOff: palmLen, len: [0.036, 0.026, 0.02], r: 0.0075 },
      { name: 'Middle', zOff: palmW * 0.11, xOff: palmLen * 1.03, len: [0.04, 0.029, 0.022], r: 0.0078 },
      { name: 'Ring', zOff: -palmW * 0.13, xOff: palmLen, len: [0.036, 0.026, 0.02], r: 0.0073 },
      { name: 'Pinky', zOff: -palmW * 0.36, xOff: palmLen * 0.94, len: [0.028, 0.021, 0.017], r: 0.0065 },
    ];

    for (const fs of fingerSpecs) {
      let parentBone = Hand;
      for (let seg = 0; seg < 3; seg++) {
        const segLen = fs.len[seg] * hs;
        const posX = seg === 0 ? dir * fs.xOff : dir * (fs.len[seg - 1] * hs);
        const posZ = seg === 0 ? fs.zOff : 0;
        const fBone = createBone(`${side}Hand${fs.name}${seg + 1}`, parentBone, posX, 0, posZ);
        if (seg === 0 && fs.name === 'Thumb') {
          fBone.rotation.y = -dir * 0.48;
        }
        const fMesh = makeMesh(
          new THREE.CylinderGeometry(fs.r * hs * (1 - seg * 0.12), fs.r * hs * (0.9 - seg * 0.12), segLen * 0.92, 8),
          mainMat,
          `${side}${fs.name}${seg + 1}Mesh`
        );
        fMesh.rotation.z = -dir * (Math.PI / 2);
        fMesh.position.x = dir * (segLen * 0.5);
        fBone.add(fMesh);
        parentBone = fBone;
      }
    }
  }

  // --- LEGS & FEET ---
  for (const side of ['Left', 'Right']) {
    const dir = side === 'Left' ? 1 : -1;
    const UpLeg = createBone(`${side}UpLeg`, Hips, dir * P.hipWidth, -P.pelvisH * 0.35, 0);
    const Leg = createBone(`${side}Leg`, UpLeg, 0, -P.thighLen, 0);
    const Foot = createBone(`${side}Foot`, Leg, 0, -P.shinLen, 0);
    const ToeBase = createBone(`${side}ToeBase`, Foot, 0, -0.055, 0.125);

    // Hip joint sphere
    UpLeg.add(
      makeMesh(
        new THREE.SphereGeometry(style === 'stick' ? 0.028 : P.legRadius * 1.06, 14, 12),
        jointMat,
        `${side}HipJoint`
      )
    );

    // Thigh mesh
    const thighMesh = makeMesh(
      createLimbGeo(style, P.legRadius * 1.08, P.legRadius * 0.78, P.thighLen * 0.92),
      mainMat,
      `${side}ThighMesh`
    );
    thighMesh.position.y = -P.thighLen * 0.5;
    UpLeg.add(thighMesh);

    // Knee joint
    Leg.add(
      makeMesh(
        new THREE.SphereGeometry(style === 'stick' ? 0.025 : P.legRadius * 0.78, 12, 10),
        jointMat,
        `${side}KneeJoint`
      )
    );

    // Shin / calf mesh
    const shinMesh = makeMesh(
      createLimbGeo(style, P.legRadius * 0.78, P.legRadius * 0.52, P.shinLen * 0.92),
      mainMat,
      `${side}ShinMesh`
    );
    shinMesh.position.y = -P.shinLen * 0.5;
    Leg.add(shinMesh);

    // Ankle & Foot wedge
    Foot.add(
      makeMesh(
        new THREE.SphereGeometry(style === 'stick' ? 0.02 : P.legRadius * 0.52, 10, 8),
        jointMat,
        `${side}AnkleJoint`
      )
    );

    const footMesh = makeMesh(
      new THREE.BoxGeometry(0.088, 0.058, 0.155),
      mainMat,
      `${side}FootMesh`
    );
    footMesh.position.set(0, -0.032, 0.045);
    Foot.add(footMesh);

    const toeMesh = makeMesh(
      new THREE.BoxGeometry(0.084, 0.036, 0.075),
      mainMat,
      `${side}ToeMesh`
    );
    toeMesh.position.set(0, 0.015, 0.035);
    ToeBase.add(toeMesh);
  }

  // Create normalized procedural rig adapter
  const adapter = createRigAdapter(root, null, true);
  adapter.presetId = preset.id;
  adapter.modelName = preset.name;
  adapter.modelColor = customColor || preset.defaultColor;
  return adapter;
}

/**
 * Update surface color on either a procedural or imported model.
 */
export function setModelColor(adapter, hexColor) {
  adapter.modelColor = hexColor;
  const col = new THREE.Color(hexColor);
  if (adapter.isProcedural && adapter.rawRoot.userData.mainMaterial) {
    adapter.rawRoot.userData.mainMaterial.color.copy(col);
    return;
  }
  adapter.rawRoot.traverse((obj) => {
    if (obj.isMesh && obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m.color) m.color.copy(col);
      }
    }
  });
}
