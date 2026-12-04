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
  {
    id: 'anthro_wolf',
    name: 'Anthro Wolf (Furry)',
    category: 'Furry / Anthro',
    license: 'Built-in CC0',
    description: 'Sculpted furry wolf figure with canine snout, hinged jaw + fangs, pointed ears, chest ruff, and fluffy tail.',
    defaultColor: '#8e9eb2',
    jointColor: '#64748b',
    secondaryColor: '#e2e8f0',
    darkAccent: '#1e293b',
    innerColor: '#f472b6',
    eyeColor: '#f59e0b',
    jawMaxAngle: 0.88,
    proportions: {
      hipY: 0.95,
      hipWidth: 0.115,
      pelvisW: 0.255,
      pelvisH: 0.17,
      pelvisD: 0.18,
      waistW: 0.215,
      chestW: 0.34,
      chestH: 0.275,
      chestD: 0.22,
      shoulderX: 0.205,
      upperArmLen: 0.295,
      foreArmLen: 0.26,
      armRadius: 0.049,
      thighLen: 0.435,
      shinLen: 0.425,
      legRadius: 0.068,
      headScale: [0.105, 0.118, 0.115],
      neckLen: 0.095,
      handScale: 1.04,
      style: 'anthro_wolf',
    },
  },
  {
    id: 'anthro_fox',
    name: 'Anthro Fox (Furry)',
    category: 'Furry / Anthro',
    license: 'Built-in CC0',
    description: 'Agile furry fox character with large dark-tipped ears, tapered muzzle + hinged jaw, cheek fluff, and bushy white-tipped tail.',
    defaultColor: '#e07a3c',
    jointColor: '#3b2f2f',
    secondaryColor: '#f8fafc',
    darkAccent: '#292524',
    innerColor: '#fb7185',
    eyeColor: '#22c55e',
    jawMaxAngle: 0.84,
    proportions: {
      hipY: 0.92,
      hipWidth: 0.11,
      pelvisW: 0.25,
      pelvisH: 0.16,
      pelvisD: 0.17,
      waistW: 0.18,
      chestW: 0.275,
      chestH: 0.245,
      chestD: 0.19,
      shoulderX: 0.17,
      upperArmLen: 0.275,
      foreArmLen: 0.245,
      armRadius: 0.039,
      thighLen: 0.425,
      shinLen: 0.42,
      legRadius: 0.058,
      headScale: [0.1, 0.11, 0.108],
      neckLen: 0.09,
      handScale: 0.95,
      style: 'anthro_fox',
    },
  },
  {
    id: 'anthro_dragon',
    name: 'Anthro Dragon / Kaiju',
    category: 'Furry / Anthro',
    license: 'Built-in CC0',
    description: 'Powerful scalie dragon/kaiju rig with curved horns, wide roaring hinged jaw + fangs, dorsal spines, and long tail.',
    defaultColor: '#3d8b80',
    jointColor: '#295f58',
    secondaryColor: '#e7d8b1',
    darkAccent: '#1e293b',
    innerColor: '#e11d48',
    eyeColor: '#f59e0b',
    jawMaxAngle: 0.96,
    proportions: {
      hipY: 0.96,
      hipWidth: 0.12,
      pelvisW: 0.275,
      pelvisH: 0.175,
      pelvisD: 0.195,
      waistW: 0.235,
      chestW: 0.375,
      chestH: 0.29,
      chestD: 0.24,
      shoulderX: 0.225,
      upperArmLen: 0.305,
      foreArmLen: 0.27,
      armRadius: 0.055,
      thighLen: 0.44,
      shinLen: 0.43,
      legRadius: 0.075,
      headScale: [0.108, 0.115, 0.128],
      neckLen: 0.105,
      handScale: 1.08,
      style: 'anthro_dragon',
    },
  },
];

export const DEFAULT_BODY_SHAPE = {
  height: 1.0,
  weight: 0.0,
  hips: 1.0,
  thighs: 1.0,
  waist: 1.0,
  belly: 0.0,
  chest: 1.0,
  arms: 1.0,
  legLength: 1.0,
  headSize: 1.0,
};

export const BODY_SHAPE_RANGES = {
  height: [0.65, 1.4],
  weight: [-1.0, 1.0],
  hips: [0.65, 1.9],
  thighs: [0.65, 1.85],
  waist: [0.6, 1.65],
  belly: [0.0, 1.0],
  chest: [0.65, 1.65],
  arms: [0.6, 1.7],
  legLength: [0.72, 1.32],
  headSize: [0.7, 1.5],
};

export const BODY_SHAPE_PRESETS = [
  { id: 'default', name: 'Default', shape: { ...DEFAULT_BODY_SHAPE } },
  {
    id: 'curvy',
    name: 'Curvy / Pear',
    shape: { ...DEFAULT_BODY_SHAPE, hips: 1.56, thighs: 1.48, waist: 0.78, chest: 1.04, weight: 0.0, belly: 0.0 },
  },
  {
    id: 'hourglass',
    name: 'Hourglass',
    shape: { ...DEFAULT_BODY_SHAPE, hips: 1.48, thighs: 1.32, waist: 0.68, chest: 1.32, arms: 0.9 },
  },
  {
    id: 'thin',
    name: 'Thin / Slender',
    shape: { ...DEFAULT_BODY_SHAPE, weight: -0.75, hips: 0.86, thighs: 0.8, waist: 0.8, chest: 0.85, arms: 0.78 },
  },
  {
    id: 'chubby',
    name: 'Chubby / Plus',
    shape: { ...DEFAULT_BODY_SHAPE, weight: 0.75, belly: 0.58, hips: 1.32, thighs: 1.38, waist: 1.32, chest: 1.24, arms: 1.28 },
  },
  {
    id: 'petite',
    name: 'Short / Petite',
    shape: { ...DEFAULT_BODY_SHAPE, height: 0.76, legLength: 0.94, hips: 1.12, headSize: 1.14 },
  },
  {
    id: 'tall',
    name: 'Tall / Lanky',
    shape: { ...DEFAULT_BODY_SHAPE, height: 1.26, legLength: 1.15, weight: -0.35, waist: 0.88, headSize: 0.92 },
  },
  {
    id: 'muscular',
    name: 'Muscular / Broad',
    shape: { ...DEFAULT_BODY_SHAPE, chest: 1.42, arms: 1.46, thighs: 1.28, waist: 0.86, weight: 0.12 },
  },
];

export function isDefaultBodyShape(shape) {
  if (!shape) return true;
  return Object.keys(DEFAULT_BODY_SHAPE).every(
    (k) => Math.abs((shape[k] ?? DEFAULT_BODY_SHAPE[k]) - DEFAULT_BODY_SHAPE[k]) < 0.015
  );
}

function clampShapeValues(shape = {}) {
  const out = {};
  for (const [k, def] of Object.entries(DEFAULT_BODY_SHAPE)) {
    const [min, max] = BODY_SHAPE_RANGES[k];
    const raw = typeof shape[k] === 'number' && !Number.isNaN(shape[k]) ? shape[k] : def;
    out[k] = THREE.MathUtils.clamp(raw, min, max);
  }
  return out;
}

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
 * Build a complete articulated procedural humanoid or furry/anthro figure wrapped in a RigAdapter.
 */
export function buildProceduralModel(presetId = 'mannequin', customColor = null) {
  const preset =
    PROCEDURAL_MODEL_PRESETS.find((p) => p.id === presetId) || PROCEDURAL_MODEL_PRESETS[0];
  const P = preset.proportions;
  const style = P.style;
  const isAnthro = style.startsWith('anthro_');

  const mainMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(customColor || preset.defaultColor),
    roughness: style === 'blocky' ? 0.55 : isAnthro ? 0.68 : 0.62,
    metalness: 0.05,
  });

  const jointMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(preset.jointColor),
    roughness: 0.48,
    metalness: 0.12,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(preset.darkAccent || (style === 'stick' ? '#38bdf8' : '#334155')),
    roughness: 0.5,
    metalness: 0.1,
  });

  const secondaryMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(preset.secondaryColor || '#e2e8f0'),
    roughness: 0.72,
    metalness: 0.02,
  });

  const mouthInnerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2b0f18'),
    roughness: 0.8,
    metalness: 0.0,
  });

  const tongueMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(preset.innerColor || '#f472b6'),
    roughness: 0.55,
    metalness: 0.05,
  });

  const toothMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f8fafc'),
    roughness: 0.25,
    metalness: 0.05,
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(preset.eyeColor || '#f59e0b'),
    roughness: 0.25,
    metalness: 0.15,
  });

  const root = new THREE.Group();
  root.name = `Procedural_${preset.id}`;
  root.userData.mainMaterial = mainMat;
  root.userData.jointMaterial = jointMat;
  root.userData.jawMaxAngle = preset.jawMaxAngle || 0.58;

  const shapeRefs = {
    style,
    isAnthro,
    baseProportions: { ...P },
    bustContours: [],
    chestRuffs: [],
    dorsalSpines: [],
    hipContours: [],
    limbs: { Left: {}, Right: {} },
  };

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
    shapeRefs.pelvisBar = bar;
  } else if (style === 'blocky') {
    const pelv = makeMesh(new THREE.BoxGeometry(P.pelvisW, P.pelvisH, P.pelvisD), mainMat, 'Pelvis');
    Hips.add(pelv);
    shapeRefs.pelvis = pelv;
    // Centerline indicator strip on front
    const strip = makeMesh(new THREE.BoxGeometry(0.014, P.pelvisH * 0.9, 0.008), accentMat, 'PelvisCenter');
    strip.position.set(0, 0, P.pelvisD * 0.5);
    Hips.add(strip);
    shapeRefs.pelvisCenter = strip;
  } else {
    const pelv = makeMesh(new THREE.CylinderGeometry(P.waistW * 0.48, P.pelvisW * 0.5, P.pelvisH, 16), mainMat, 'Pelvis');
    pelv.scale.set(1, 1, P.pelvisD / P.pelvisW);
    Hips.add(pelv);
    shapeRefs.pelvis = pelv;

    const groin = makeMesh(new THREE.SphereGeometry(P.pelvisW * 0.43, 14, 10), mainMat, 'PelvisBase');
    groin.scale.set(1, 0.55, P.pelvisD / P.pelvisW);
    groin.position.y = -P.pelvisH * 0.45;
    Hips.add(groin);
    shapeRefs.pelvisBase = groin;

    // Soft sculpted hip & glute contour volumes (activated when hips/weight increase)
    for (const sx of [-1, 1]) {
      const hc = makeMesh(new THREE.SphereGeometry(1, 14, 12), mainMat, sx < 0 ? 'RightHipContour' : 'LeftHipContour');
      hc.visible = false;
      hc.scale.setScalar(0.001);
      Hips.add(hc);
      shapeRefs.hipContours.push({ mesh: hc, sx });
    }
  }

  // Abdomen (Spine -> Spine1)
  if (style === 'stick') {
    const rod = makeMesh(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 10), mainMat, 'SpineRod');
    rod.position.y = 0.07;
    Spine.add(rod);
    const rod2 = makeMesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 10), mainMat, 'Spine1Rod');
    rod2.position.y = 0.08;
    Spine1.add(rod2);
    shapeRefs.spineRod = rod;
    shapeRefs.spine1Rod = rod2;
  } else if (style === 'blocky') {
    const waist = makeMesh(new THREE.BoxGeometry(P.waistW, 0.12, P.pelvisD * 0.88), jointMat, 'Abdomen');
    waist.position.y = 0.055;
    Spine.add(waist);
    shapeRefs.abdomen = waist;

    const rib = makeMesh(new THREE.BoxGeometry(P.chestW, P.chestH, P.chestD), mainMat, 'Ribcage');
    rib.position.y = P.chestH * 0.45;
    Spine1.add(rib);
    shapeRefs.chest = rib;

    const centerLine = makeMesh(new THREE.BoxGeometry(0.014, P.chestH * 0.92, 0.008), accentMat, 'ChestCenter');
    centerLine.position.set(0, P.chestH * 0.45, P.chestD * 0.5);
    Spine1.add(centerLine);
    shapeRefs.chestCenter = centerLine;
  } else {
    const abdomen = makeMesh(
      new THREE.CylinderGeometry(P.waistW * 0.52, P.waistW * 0.46, 0.15, 16),
      mainMat,
      'Abdomen'
    );
    abdomen.scale.set(1, 1, 0.72);
    abdomen.position.y = 0.065;
    Spine.add(abdomen);
    shapeRefs.abdomen = abdomen;

    // Soft sculpted midsection volume (activated as Weight or Belly slider increases)
    const bellyVol = makeMesh(new THREE.SphereGeometry(1, 18, 14), mainMat, 'BellyVolume');
    bellyVol.visible = false;
    bellyVol.scale.setScalar(0.001);
    Spine.add(bellyVol);
    shapeRefs.bellyVolume = bellyVol;

    const chest = makeMesh(
      new THREE.CylinderGeometry(P.chestW * 0.52, P.waistW * 0.5, P.chestH, 18),
      mainMat,
      'Chest'
    );
    chest.scale.set(1, 1, P.chestD / P.chestW);
    chest.position.y = P.chestH * 0.46;
    Spine1.add(chest);
    shapeRefs.chest = chest;

    // Sculpted upper chest / clavicle mass
    const upperCap = makeMesh(new THREE.SphereGeometry(P.chestW * 0.48, 16, 12), mainMat, 'UpperTorso');
    upperCap.scale.set(1.02, 0.42, (P.chestD / P.chestW) * 0.95);
    upperCap.position.y = P.chestH * 0.88;
    Spine1.add(upperCap);
    shapeRefs.upperCap = upperCap;

    // Subtle bust volume for stylized female preset
    if (style === 'female') {
      for (const sx of [-1, 1]) {
        const b = makeMesh(new THREE.SphereGeometry(0.056, 14, 12), mainMat, 'ChestContour');
        b.scale.set(1.0, 0.92, 0.88);
        b.position.set(sx * 0.062, P.chestH * 0.52, P.chestD * 0.44);
        Spine1.add(b);
        shapeRefs.bustContours.push({ mesh: b, sx });
      }
    }

    // Furry / Anthro torso & tail details
    if (isAnthro) {
      // Lighter belly / chest fur patch or dragon underbelly plates
      const chestPatch = makeMesh(
        new THREE.SphereGeometry(P.chestW * 0.34, 14, 12),
        secondaryMat,
        'ChestPatch'
      );
      chestPatch.scale.set(0.86, 1.25, 0.55);
      chestPatch.position.set(0, P.chestH * 0.48, P.chestD * 0.35);
      Spine1.add(chestPatch);
      shapeRefs.chestPatch = chestPatch;

      if (style === 'anthro_wolf' || style === 'anthro_fox') {
        // Sleek layered downward chest fur ruff tufts
        for (const [tx, ty, tz, rx, rz, sc] of [
          [0, P.chestH * 0.72, P.chestD * 0.44, -0.22, 0, 1.05],
          [-0.055, P.chestH * 0.76, P.chestD * 0.4, -0.18, -0.26, 0.82],
          [0.055, P.chestH * 0.76, P.chestD * 0.4, -0.18, 0.26, 0.82],
        ]) {
          const ruff = makeMesh(new THREE.ConeGeometry(0.044 * sc, 0.11 * sc, 10), secondaryMat, 'ChestRuff');
          ruff.position.set(tx, ty, tz);
          ruff.rotation.set(Math.PI + rx, 0, rz);
          Spine1.add(ruff);
          shapeRefs.chestRuffs.push({ mesh: ruff, baseX: tx, yFrac: ty / P.chestH, zFrac: tz / P.chestD });
        }
      } else if (style === 'anthro_dragon') {
        // Dorsal ridge spines down back & neck
        for (let i = 0; i < 4; i++) {
          const yFrac = 0.2 + i * 0.22;
          const spineSpike = makeMesh(new THREE.ConeGeometry(0.022, 0.085, 6), accentMat, `DorsalSpine${i}`);
          spineSpike.rotation.x = -Math.PI * 0.42;
          spineSpike.position.set(0, P.chestH * yFrac, -P.chestD * 0.48);
          Spine1.add(spineSpike);
          shapeRefs.dorsalSpines.push({ mesh: spineSpike, yFrac });
        }
      }

      // Sculpted Tail attached to Hips
      const tailGroup = new THREE.Group();
      tailGroup.name = 'AnthroTail';
      tailGroup.position.set(0, -P.pelvisH * 0.12, -P.pelvisD * 0.46);
      Hips.add(tailGroup);
      shapeRefs.tailGroup = tailGroup;

      if (style === 'anthro_fox') {
        // Oversized lush bushy fox tail with crisp white tip
        const segs = [
          { y: -0.02, z: -0.1, rx: -0.25, r: 0.075, l: 0.22, mat: mainMat },
          { y: -0.09, z: -0.27, rx: -0.1, r: 0.108, l: 0.28, mat: mainMat },
          { y: -0.11, z: -0.46, rx: 0.18, r: 0.112, l: 0.28, mat: mainMat },
          { y: -0.05, z: -0.64, rx: 0.35, r: 0.085, l: 0.24, mat: secondaryMat },
        ];
        for (let i = 0; i < segs.length; i++) {
          const s = segs[i];
          const sm = makeMesh(new THREE.SphereGeometry(s.r, 14, 12), s.mat, `FoxTailSeg${i}`);
          sm.scale.set(0.95, 0.95, s.l / (s.r * 1.6));
          sm.position.set(0, s.y, s.z);
          sm.rotation.x = s.rx;
          tailGroup.add(sm);
        }
        const tip = makeMesh(new THREE.ConeGeometry(0.075, 0.18, 12), secondaryMat, 'FoxTailTip');
        tip.rotation.x = -Math.PI * 0.38;
        tip.position.set(0, 0.01, -0.76);
        tailGroup.add(tip);
      } else if (style === 'anthro_wolf') {
        // Curved athletic fluffy wolf tail
        const segs = [
          { y: -0.04, z: -0.09, r: 0.058, sx: 0.95, sz: 1.7, mat: mainMat },
          { y: -0.13, z: -0.24, r: 0.078, sx: 0.95, sz: 1.85, mat: mainMat },
          { y: -0.18, z: -0.4, r: 0.074, sx: 0.95, sz: 1.8, mat: mainMat },
          { y: -0.15, z: -0.54, r: 0.056, sx: 0.9, sz: 1.6, mat: secondaryMat },
        ];
        segs.forEach((s, i) => {
          const sm = makeMesh(new THREE.SphereGeometry(s.r, 12, 10), s.mat, `WolfTailSeg${i}`);
          sm.scale.set(s.sx, 1.0, s.sz);
          sm.position.set(0, s.y, s.z);
          tailGroup.add(sm);
        });
      } else if (style === 'anthro_dragon') {
        // Long tapering muscular dragon tail with dorsal spikes
        const segs = [
          { y: -0.04, z: -0.14, r1: 0.072, r2: 0.056, l: 0.28, rx: 1.38 },
          { y: -0.12, z: -0.38, r1: 0.056, r2: 0.04, l: 0.28, rx: 1.48 },
          { y: -0.17, z: -0.62, r1: 0.04, r2: 0.025, l: 0.28, rx: 1.65 },
          { y: -0.15, z: -0.84, r1: 0.025, r2: 0.008, l: 0.26, rx: 1.82 },
        ];
        segs.forEach((s, i) => {
          const sm = makeMesh(new THREE.CylinderGeometry(s.r2, s.r1, s.l, 12), mainMat, `DragonTailSeg${i}`);
          sm.rotation.x = -s.rx;
          sm.position.set(0, s.y, s.z);
          tailGroup.add(sm);

          const sp = makeMesh(new THREE.ConeGeometry(0.015, 0.055, 6), accentMat, `TailSpike${i}`);
          sp.position.set(0, s.y + s.r1 + 0.015, s.z);
          sp.rotation.x = -0.3;
          tailGroup.add(sp);
        });
      }
    }
  }

  // Stick shoulder bar
  if (style === 'stick') {
    const shBar = makeMesh(new THREE.CylinderGeometry(0.014, 0.014, P.shoulderX * 2, 10), mainMat, 'ShoulderBar');
    shBar.rotation.z = Math.PI / 2;
    shBar.position.y = P.chestH * 0.42;
    Spine2.add(shBar);
    shapeRefs.shoulderBar = shBar;
  }

  // Neck & Sculpted Head (with real hinged Jaw bone!)
  const neckMesh = makeMesh(
    new THREE.CylinderGeometry(style === 'stick' ? 0.012 : 0.045, style === 'stick' ? 0.014 : 0.052, P.neckLen * 1.15, 14),
    style === 'blocky' ? jointMat : mainMat,
    'NeckMesh'
  );
  neckMesh.position.y = P.neckLen * 0.5;
  Neck.add(neckMesh);
  shapeRefs.neckMesh = neckMesh;

  const [hx, hy, hz] = P.headScale;
  // Real hinged Jaw bone child of Head (local +X rotation opens mouth downward)
  const Jaw = createBone('Jaw', Head, 0, hy * (isAnthro ? 0.64 : 0.58), hz * (isAnthro ? 0.25 : 0.08));

  if (isAnthro) {
    // --- FURRY / ANTHRO SCULPTED HEAD + SNOUT + HINGED JAW ---
    const cranium = makeMesh(new THREE.SphereGeometry(1, 20, 16), mainMat, 'Cranium');
    cranium.scale.set(hx * 1.02, hy * 0.96, hz * 1.0);
    cranium.position.set(0, hy * 1.02, -hz * 0.02);
    Head.add(cranium);

    const snoutLen = style === 'anthro_dragon' ? hz * 1.38 : style === 'anthro_fox' ? hz * 1.24 : hz * 1.18;
    const snoutW = style === 'anthro_fox' ? hx * 0.58 : style === 'anthro_dragon' ? hx * 0.72 : hx * 0.68;
    const snoutH = hy * 0.34;

    // Upper muzzle / snout
    const upperMuzzle = makeMesh(
      new THREE.BoxGeometry(snoutW * 1.32, snoutH, snoutLen),
      style === 'anthro_fox' ? mainMat : mainMat,
      'UpperSnout'
    );
    upperMuzzle.position.set(0, hy * 0.78, hz * 0.72 + snoutLen * 0.24);
    Head.add(upperMuzzle);

    // Rounded snout bridge cap
    const bridge = makeMesh(new THREE.CylinderGeometry(snoutW * 0.52, snoutW * 0.72, snoutLen * 0.96, 12), mainMat, 'SnoutBridge');
    bridge.rotation.x = Math.PI / 2;
    bridge.position.set(0, hy * 0.86, hz * 0.72 + snoutLen * 0.22);
    Head.add(bridge);

    // Dark mouth ceiling / inner throat
    const mouthBack = makeMesh(
      new THREE.SphereGeometry(snoutW * 0.65, 12, 10),
      mouthInnerMat,
      'MouthCavity'
    );
    mouthBack.scale.set(1.0, 0.78, 1.35);
    mouthBack.position.set(0, hy * 0.62, hz * 0.68);
    Head.add(mouthBack);

    // Upper canines / fangs
    const fangLen = style === 'anthro_dragon' ? 0.028 : 0.02;
    for (const sx of [-1, 1]) {
      const fang = makeMesh(new THREE.ConeGeometry(0.0065, fangLen, 8), toothMat, `UpperFang_${sx > 0 ? 'L' : 'R'}`);
      fang.rotation.x = Math.PI;
      fang.position.set(sx * snoutW * 0.44, hy * 0.62 - fangLen * 0.35, hz * 0.72 + snoutLen * 0.56);
      Head.add(fang);
    }

    // Nose tip (canine/fox) or nostrils (dragon)
    if (style === 'anthro_dragon') {
      for (const sx of [-1, 1]) {
        const nostril = makeMesh(new THREE.SphereGeometry(0.009, 8, 8), accentMat, 'Nostril');
        nostril.position.set(sx * snoutW * 0.32, hy * 0.9, hz * 0.72 + snoutLen * 0.68);
        Head.add(nostril);
      }
    } else {
      const noseTip = makeMesh(new THREE.SphereGeometry(snoutW * 0.32, 12, 10), accentMat, 'NoseTip');
      noseTip.scale.set(1.15, 0.85, 0.9);
      noseTip.position.set(0, hy * 0.86, hz * 0.72 + snoutLen * 0.74);
      Head.add(noseTip);
    }

    // Expressive eyes & brow ridge
    for (const sx of [-1, 1]) {
      const eyeSocket = makeMesh(new THREE.SphereGeometry(hx * 0.21, 12, 10), accentMat, 'EyeSocket');
      eyeSocket.position.set(sx * hx * 0.48, hy * 1.12, hz * 0.78);
      Head.add(eyeSocket);

      const eye = makeMesh(new THREE.SphereGeometry(hx * 0.165, 12, 10), eyeMat, 'Eye');
      eye.position.set(sx * hx * 0.49, hy * 1.12, hz * 0.85);
      Head.add(eye);

      const brow = makeMesh(new THREE.BoxGeometry(hx * 0.42, hy * 0.09, hz * 0.18), accentMat, 'Brow');
      brow.position.set(sx * hx * 0.48, hy * 1.29, hz * 0.84);
      brow.rotation.z = sx * (style === 'anthro_dragon' ? 0.22 : 0.1);
      Head.add(brow);
    }

    // Cheek fluff (Wolf / Fox) OR Dragon Horns & Ears
    if (style === 'anthro_wolf' || style === 'anthro_fox') {
      const earH = style === 'anthro_fox' ? hy * 1.42 : hy * 1.05;
      const earR = style === 'anthro_fox' ? hx * 0.46 : hx * 0.38;
      for (const sx of [-1, 1]) {
        const earGroup = new THREE.Group();
        earGroup.position.set(sx * hx * 0.56, hy * 1.62, -hz * 0.04);
        earGroup.rotation.set(0.14, sx * 0.16, -sx * (style === 'anthro_fox' ? 0.28 : 0.18));
        Head.add(earGroup);

        const outerEar = makeMesh(new THREE.ConeGeometry(earR, earH, 10), mainMat, 'OuterEar');
        outerEar.scale.set(0.95, 1, 0.55);
        outerEar.position.y = earH * 0.42;
        earGroup.add(outerEar);

        const innerEar = makeMesh(new THREE.ConeGeometry(earR * 0.62, earH * 0.72, 8), tongueMat, 'InnerEar');
        innerEar.scale.set(0.9, 1, 0.35);
        innerEar.position.set(0, earH * 0.36, earR * 0.24);
        earGroup.add(innerEar);

        if (style === 'anthro_fox') {
          const earTip = makeMesh(new THREE.ConeGeometry(earR * 0.42, earH * 0.38, 10), accentMat, 'FoxEarTip');
          earTip.scale.set(0.95, 1, 0.55);
          earTip.position.y = earH * 0.76;
          earGroup.add(earTip);
        }

        // Swept-back cheek fur tufts
        const cheek = makeMesh(new THREE.ConeGeometry(hx * 0.34, hx * 0.68, 10), secondaryMat, 'CheekFluff');
        cheek.position.set(sx * hx * 0.88, hy * 0.72, hz * 0.14);
        cheek.rotation.z = -sx * (Math.PI * 0.64);
        cheek.rotation.y = -sx * 0.32;
        Head.add(cheek);
      }
    } else if (style === 'anthro_dragon') {
      // Swept-back curved dragon horns + frill fins
      for (const sx of [-1, 1]) {
        const horn1 = makeMesh(new THREE.CylinderGeometry(0.015, 0.026, 0.13, 10), accentMat, 'DragonHornBase');
        horn1.position.set(sx * hx * 0.55, hy * 1.66, -hz * 0.25);
        horn1.rotation.set(-0.78, 0, -sx * 0.25);
        Head.add(horn1);

        const horn2 = makeMesh(new THREE.ConeGeometry(0.015, 0.14, 10), accentMat, 'DragonHornTip');
        horn2.position.set(sx * hx * 0.74, hy * 1.98, -hz * 0.92);
        horn2.rotation.set(-1.05, 0, -sx * 0.22);
        Head.add(horn2);

        const cheekFin = makeMesh(new THREE.ConeGeometry(0.024, 0.095, 6), secondaryMat, 'DragonFin');
        cheekFin.position.set(sx * hx * 0.9, hy * 0.86, -hz * 0.12);
        cheekFin.rotation.set(-0.85, 0, -sx * 1.15);
        Head.add(cheekFin);
      }
    }

    // --- HINGED LOWER JAW (rotates smoothly with Mouth Open slider!) ---
    const lowerMuzzle = makeMesh(
      new THREE.BoxGeometry(snoutW * 1.08, snoutH * 0.62, snoutLen * 0.86),
      secondaryMat,
      'LowerJawMesh'
    );
    lowerMuzzle.position.set(0, -snoutH * 0.28, hz * 0.34 + snoutLen * 0.18);
    Jaw.add(lowerMuzzle);

    const chinRound = makeMesh(
      new THREE.SphereGeometry(snoutW * 0.46, 12, 10),
      secondaryMat,
      'LowerJawTip'
    );
    chinRound.scale.set(1.05, 0.52, 0.92);
    chinRound.position.set(0, -snoutH * 0.3, hz * 0.34 + snoutLen * 0.52);
    Jaw.add(chinRound);

    // Sculpted pink/crimson tongue resting inside lower jaw
    const tongue = makeMesh(
      new THREE.BoxGeometry(snoutW * 0.66, snoutH * 0.2, snoutLen * 0.72),
      tongueMat,
      'Tongue'
    );
    tongue.position.set(0, 0.0, hz * 0.32 + snoutLen * 0.18);
    Jaw.add(tongue);

    // Lower canines
    for (const sx of [-1, 1]) {
      const lFang = makeMesh(new THREE.ConeGeometry(0.0055, fangLen * 0.8, 8), toothMat, `LowerFang_${sx > 0 ? 'L' : 'R'}`);
      lFang.position.set(sx * snoutW * 0.35, snoutH * 0.12, hz * 0.32 + snoutLen * 0.44);
      Jaw.add(lFang);
    }
  } else {
    // --- HUMANOID HEADS + HINGED JAW ---
    if (style === 'blocky') {
      const headBox = makeMesh(new THREE.BoxGeometry(hx * 1.8, hy * 1.28, hz * 1.85), mainMat, 'HeadBox');
      headBox.position.y = hy * 1.2;
      Head.add(headBox);

      const mouthBox = makeMesh(new THREE.BoxGeometry(hx * 1.1, hy * 0.36, hz * 1.1), mouthInnerMat, 'MouthCavity');
      mouthBox.position.set(0, hy * 0.54, hz * 0.12);
      Head.add(mouthBox);

      const jawBox = makeMesh(new THREE.BoxGeometry(hx * 1.56, hy * 0.58, hz * 1.56), mainMat, 'LowerJawBox');
      jawBox.position.set(0, -hy * 0.25, hz * 0.04);
      Jaw.add(jawBox);
    } else {
      const cranium = makeMesh(new THREE.SphereGeometry(1, 20, 16), mainMat, 'Cranium');
      cranium.scale.set(hx, hy * 0.92, hz);
      cranium.position.set(0, hy * 1.08, -hz * 0.05);
      Head.add(cranium);

      // Subtle inner mouth cavity visible when Jaw hinges open
      const mouthCav = makeMesh(new THREE.SphereGeometry(hx * 0.54, 12, 10), mouthInnerMat, 'MouthCavity');
      mouthCav.scale.set(1.0, 0.72, 0.92);
      mouthCav.position.set(0, hy * 0.54, hz * 0.28);
      Head.add(mouthCav);

      // Hinged lower jaw / chin taper attached to Jaw bone!
      const jawMesh = makeMesh(new THREE.CylinderGeometry(hx * 0.76, hx * 0.44, hy * 0.76, 14), mainMat, 'LowerJawMesh');
      jawMesh.scale.set(1, 1, 0.92);
      jawMesh.position.set(0, -hy * 0.08, hz * 0.08);
      Jaw.add(jawMesh);

      const tongue = makeMesh(new THREE.SphereGeometry(hx * 0.34, 10, 8), tongueMat, 'Tongue');
      tongue.scale.set(1.0, 0.35, 1.2);
      tongue.position.set(0, hy * 0.06, hz * 0.32);
      Jaw.add(tongue);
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

    const faceLine = makeMesh(new THREE.BoxGeometry(hx * 0.06, hy * 0.82, hz * 0.06), accentMat, 'FaceCenterLine');
    faceLine.position.set(0, hy * 1.08, hz * 0.96);
    Head.add(faceLine);
  }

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
    const elbowSphere = makeMesh(
      new THREE.SphereGeometry(style === 'stick' ? 0.024 : P.armRadius * 0.86, 12, 10),
      jointMat,
      `${side}ElbowJoint`
    );
    ForeArm.add(elbowSphere);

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

    const wristSphere = makeMesh(
      new THREE.SphereGeometry(style === 'stick' ? 0.018 : P.armRadius * 0.6, 10, 8),
      jointMat,
      `${side}WristJoint`
    );
    Hand.add(wristSphere);
    const palm = makeMesh(new THREE.BoxGeometry(palmLen, palmD, palmW), mainMat, `${side}Palm`);
    palm.position.set(dir * (palmLen * 0.5), 0, 0);
    Hand.add(palm);

    shapeRefs.limbs[side].shoulderJoint = shSphere;
    shapeRefs.limbs[side].upperArmMesh = upperArmMesh;
    shapeRefs.limbs[side].elbowJoint = elbowSphere;
    shapeRefs.limbs[side].foreArmMesh = foreArmMesh;
    shapeRefs.limbs[side].wristJoint = wristSphere;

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
    const hipSphere = makeMesh(
      new THREE.SphereGeometry(style === 'stick' ? 0.028 : P.legRadius * 1.06, 14, 12),
      jointMat,
      `${side}HipJoint`
    );
    UpLeg.add(hipSphere);

    // Thigh mesh
    const thighMesh = makeMesh(
      createLimbGeo(style, P.legRadius * 1.08, P.legRadius * 0.78, P.thighLen * 0.92),
      mainMat,
      `${side}ThighMesh`
    );
    thighMesh.position.y = -P.thighLen * 0.5;
    UpLeg.add(thighMesh);

    // Knee joint
    const kneeSphere = makeMesh(
      new THREE.SphereGeometry(style === 'stick' ? 0.025 : P.legRadius * 0.78, 12, 10),
      jointMat,
      `${side}KneeJoint`
    );
    Leg.add(kneeSphere);

    // Shin / calf mesh
    const shinMesh = makeMesh(
      createLimbGeo(style, P.legRadius * 0.78, P.legRadius * 0.52, P.shinLen * 0.92),
      mainMat,
      `${side}ShinMesh`
    );
    shinMesh.position.y = -P.shinLen * 0.5;
    Leg.add(shinMesh);

    // Ankle & Foot wedge
    const ankleSphere = makeMesh(
      new THREE.SphereGeometry(style === 'stick' ? 0.02 : P.legRadius * 0.52, 10, 8),
      jointMat,
      `${side}AnkleJoint`
    );
    Foot.add(ankleSphere);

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

    shapeRefs.limbs[side].hipJoint = hipSphere;
    shapeRefs.limbs[side].thighMesh = thighMesh;
    shapeRefs.limbs[side].kneeJoint = kneeSphere;
    shapeRefs.limbs[side].shinMesh = shinMesh;
    shapeRefs.limbs[side].ankleJoint = ankleSphere;
  }

  root.userData.shapeRefs = shapeRefs;

  // Create normalized procedural rig adapter
  const adapter = createRigAdapter(root, null, true);
  adapter.presetId = preset.id;
  adapter.modelName = preset.name;
  adapter.modelColor = customColor || preset.defaultColor;
  adapter.bodyShape = { ...DEFAULT_BODY_SHAPE };
  return adapter;
}

function replaceMeshGeo(mesh, newGeo) {
  if (!mesh) return;
  if (mesh.geometry) mesh.geometry.dispose();
  mesh.geometry = newGeo;
}

/**
 * Reshape character body proportions in real time (height, weight, hips, thighs, waist, belly, chest, arms, legs, head).
 * Keeps FK rotations, IK solver geometry, and floor contact cleanly intact.
 */
export function applyModelBodyShape(adapter, shapePatch = {}) {
  if (!adapter) return null;
  const s = clampShapeValues({ ...(adapter.bodyShape || DEFAULT_BODY_SHAPE), ...shapePatch });
  adapter.bodyShape = s;

  const refs = adapter.rawRoot?.userData?.shapeRefs;
  if (!adapter.isProcedural || !refs) {
    // External GLB / VRM rig fallback: apply height, build width, and head scale
    if (adapter.modelWrapper) {
      if (!adapter._baseWrapperScale) {
        adapter._baseWrapperScale = adapter.modelWrapper.scale.clone();
      }
      const wPos = Math.max(0, s.weight);
      const wNeg = Math.max(0, -s.weight);
      const widthMul = THREE.MathUtils.clamp(1 + wPos * 0.36 - wNeg * 0.24 + (s.hips - 1) * 0.16, 0.65, 1.65);
      adapter.modelWrapper.scale.set(
        adapter._baseWrapperScale.x * widthMul,
        adapter._baseWrapperScale.y * s.height,
        adapter._baseWrapperScale.z * widthMul
      );
    }
    const headBone = adapter.boneMap?.Head;
    if (headBone) {
      if (!adapter._baseHeadScale) {
        adapter._baseHeadScale = headBone.scale.clone();
      }
      headBone.scale.copy(adapter._baseHeadScale).multiplyScalar(s.headSize);
    }
    adapter.container?.updateMatrixWorld(true);
    return s;
  }

  const base = refs.baseProportions;
  const style = refs.style;
  const boneMap = adapter.boneMap;

  // Preserve current dynamic pose offset (e.g., sitting / crouching) before updating rest bone positions
  const savedHipsOffset = new THREE.Vector3();
  if (boneMap.Hips && adapter.restLocalPos?.Hips) {
    savedHipsOffset.copy(boneMap.Hips.position).sub(adapter.restLocalPos.Hips);
  }

  const torsoY = s.height;
  const legY = s.height * s.legLength;
  const armLenScale = s.height;

  const pelvisH = base.pelvisH * torsoY;
  const chestH = base.chestH * torsoY;
  const neckLen = base.neckLen * torsoY;
  const spineH = 0.11 * torsoY;
  const spine1H = 0.14 * torsoY;
  const abdomenLen = 0.15 * torsoY;
  const thighLen = base.thighLen * legY;
  const shinLen = base.shinLen * legY;
  const upperArmLen = base.upperArmLen * armLenScale;
  const foreArmLen = base.foreArmLen * armLenScale;

  // Keep feet planted cleanly on the floor at any height or leg length
  const baseFootClearance = base.hipY - (base.pelvisH * 0.35 + base.thighLen + base.shinLen);
  const newHipY = pelvisH * 0.35 + thighLen + shinLen + baseFootClearance;

  const wPos = Math.max(0, s.weight);
  const wNeg = Math.max(0, -s.weight);
  const wTorsoW = Math.max(0.55, 1 + wPos * 0.52 - wNeg * 0.28);
  const wTorsoD = Math.max(0.55, 1 + wPos * 0.68 - wNeg * 0.28);
  const wPelvisW = Math.max(0.58, 1 + wPos * 0.42 - wNeg * 0.24);
  const wPelvisD = Math.max(0.58, 1 + wPos * 0.56 - wNeg * 0.24);
  const wLimbR = Math.max(0.52, 1 + wPos * 0.48 - wNeg * 0.32);

  const pelvisW = base.pelvisW * s.hips * wPelvisW;
  const pelvisD = base.pelvisD * (1 + (s.hips - 1) * 0.68) * wPelvisD;
  const waistW = base.waistW * s.waist * wTorsoW;
  const waistD = base.pelvisD * 0.78 * (1 + (s.waist - 1) * 0.72) * wTorsoD;
  const chestW = base.chestW * s.chest * (1 + wPos * 0.24 - wNeg * 0.22);
  const chestD = base.chestD * (1 + (s.chest - 1) * 0.65) * wTorsoD;
  const hipWidth = Math.min(pelvisW * 0.31, base.hipWidth * (1 + (s.hips - 1) * 0.38) * (1 + wPos * 0.20 - wNeg * 0.14));
  const shoulderX = base.shoulderX * (1 + (s.chest - 1) * 0.54) * (1 + wPos * 0.22 - wNeg * 0.14);

  const legStickMul = style === 'stick' ? 1 : 1;
  const thighTopMul = Math.min(1.42, (1 + (s.thighs - 1) * 0.72) * (1 + wPos * 0.28 - wNeg * 0.28));
  const thighTopR = Math.min(pelvisW * 0.32, base.legRadius * 1.08 * thighTopMul * legStickMul);
  const thighBotR = base.legRadius * 0.78 * (1 + (s.thighs - 1) * 0.54) * (1 + wPos * 0.34 - wNeg * 0.26);
  const shinTopR = thighBotR;
  const shinBotR = base.legRadius * 0.52 * (1 + (s.thighs - 1) * 0.26) * (1 + wPos * 0.28 - wNeg * 0.22);

  const armTopR = base.armRadius * 1.02 * s.arms * wLimbR;
  const armMidR = base.armRadius * 0.84 * (1 + (s.arms - 1) * 0.72) * (1 + wPos * 0.38 - wNeg * 0.28);
  const armWristR = base.armRadius * 0.62 * (1 + (s.arms - 1) * 0.42) * (1 + wPos * 0.24 - wNeg * 0.22);

  // 1. Update skeleton bone rest positions
  const setBoneRest = (id, x, y, z) => {
    const b = boneMap[id];
    if (!b) return;
    b.position.set(x, y, z);
    if (adapter.restLocalPos?.[id]) {
      adapter.restLocalPos[id].set(x, y, z);
    }
  };

  setBoneRest('Hips', 0, newHipY, 0);
  setBoneRest('Spine', 0, pelvisH * 0.55, 0);
  setBoneRest('Spine1', 0, spineH, 0);
  setBoneRest('Spine2', 0, spine1H, 0);
  setBoneRest('Neck', 0, chestH * 0.52, 0);
  setBoneRest('Head', 0, neckLen, 0);

  if (boneMap.Head) {
    const headUniform = s.headSize * (1 + (s.height - 1) * 0.22);
    boneMap.Head.scale.setScalar(headUniform);
  }

  for (const side of ['Left', 'Right']) {
    const dir = side === 'Left' ? 1 : -1;
    setBoneRest(`${side}Shoulder`, dir * (shoulderX * 0.38), chestH * 0.38, 0);
    setBoneRest(`${side}Arm`, dir * (shoulderX * 0.62), 0, 0);
    setBoneRest(`${side}ForeArm`, dir * upperArmLen, 0, 0);
    setBoneRest(`${side}Hand`, dir * foreArmLen, 0, 0);

    setBoneRest(`${side}UpLeg`, dir * hipWidth, -pelvisH * 0.35, 0);
    setBoneRest(`${side}Leg`, 0, -thighLen, 0);
    setBoneRest(`${side}Foot`, 0, -shinLen, 0);
  }

  // 2. Reshape Pelvis, Waist, Belly & Chest
  if (style === 'stick') {
    replaceMeshGeo(refs.pelvisBar, new THREE.CylinderGeometry(0.015, 0.015, hipWidth * 2, 10));
    replaceMeshGeo(refs.spineRod, new THREE.CylinderGeometry(0.015, 0.015, 0.14 * torsoY, 10));
    if (refs.spineRod) refs.spineRod.position.y = 0.07 * torsoY;
    replaceMeshGeo(refs.spine1Rod, new THREE.CylinderGeometry(0.015, 0.015, 0.16 * torsoY, 10));
    if (refs.spine1Rod) refs.spine1Rod.position.y = 0.08 * torsoY;
    replaceMeshGeo(refs.shoulderBar, new THREE.CylinderGeometry(0.014, 0.014, shoulderX * 2, 10));
    if (refs.shoulderBar) refs.shoulderBar.position.y = chestH * 0.42;
  } else if (style === 'blocky') {
    replaceMeshGeo(refs.pelvis, new THREE.BoxGeometry(pelvisW, pelvisH, pelvisD));
    if (refs.pelvisCenter) {
      replaceMeshGeo(refs.pelvisCenter, new THREE.BoxGeometry(0.014, pelvisH * 0.9, 0.008));
      refs.pelvisCenter.position.set(0, 0, pelvisD * 0.5);
    }
    replaceMeshGeo(refs.abdomen, new THREE.BoxGeometry(waistW, 0.12 * torsoY, Math.max(waistD, pelvisD * 0.88)));
    if (refs.abdomen) refs.abdomen.position.y = 0.055 * torsoY;
    replaceMeshGeo(refs.chest, new THREE.BoxGeometry(chestW, chestH, chestD));
    if (refs.chest) refs.chest.position.y = chestH * 0.45;
    if (refs.chestCenter) {
      replaceMeshGeo(refs.chestCenter, new THREE.BoxGeometry(0.014, chestH * 0.92, 0.008));
      refs.chestCenter.position.set(0, chestH * 0.45, chestD * 0.5);
    }
  } else {
    const bellyAmt = Math.max(0, s.belly * 0.9 + wPos * 0.62);
    const effWaistW = waistW * (1 + bellyAmt * 0.20);
    const effWaistD = waistD * (1 + bellyAmt * 0.34);

    if (refs.pelvis) {
      replaceMeshGeo(refs.pelvis, new THREE.CylinderGeometry(effWaistW * 0.49, pelvisW * 0.5, pelvisH, 16));
      refs.pelvis.scale.set(1, 1, pelvisD / Math.max(0.05, pelvisW));
    }
    if (refs.pelvisBase) {
      refs.pelvisBase.scale.set(pelvisW / base.pelvisW, 0.56 * torsoY, pelvisD / base.pelvisW);
      refs.pelvisBase.position.y = -pelvisH * 0.45;
    }

    const hipFull = Math.max(0, (s.hips - 1) * 0.85 + wPos * 0.35);
    for (const hc of refs.hipContours) {
      if (hipFull > 0.08) {
        hc.mesh.visible = true;
        hc.mesh.position.set(hc.sx * (pelvisW * 0.20), -pelvisH * 0.18, -pelvisD * 0.20);
        hc.mesh.scale.set(
          pelvisW * (0.20 + Math.min(0.06, hipFull * 0.04)),
          pelvisH * 0.62,
          pelvisD * (0.34 + Math.min(0.10, hipFull * 0.06))
        );
      } else {
        hc.mesh.visible = false;
        hc.mesh.scale.setScalar(0.001);
      }
    }

    if (refs.abdomen) {
      replaceMeshGeo(refs.abdomen, new THREE.CylinderGeometry(effWaistW * 0.52, effWaistW * 0.49, abdomenLen, 16));
      refs.abdomen.scale.set(1, 1, Math.min(1.32, effWaistD / Math.max(0.05, effWaistW)));
      refs.abdomen.position.y = 0.065 * torsoY;
    }

    if (refs.bellyVolume) {
      if (bellyAmt > 0.08) {
        refs.bellyVolume.visible = true;
        refs.bellyVolume.position.set(0, 0.052 * torsoY, effWaistD * 0.10 + bellyAmt * 0.018);
        refs.bellyVolume.scale.set(
          Math.min(effWaistW * 0.51, chestW * 0.49),
          (0.14 + bellyAmt * 0.052) * torsoY,
          effWaistD * 0.44 + bellyAmt * 0.044
        );
      } else {
        refs.bellyVolume.visible = false;
        refs.bellyVolume.scale.setScalar(0.001);
      }
    }

    if (refs.chest) {
      replaceMeshGeo(refs.chest, new THREE.CylinderGeometry(chestW * 0.49, effWaistW * 0.52, chestH, 18));
      refs.chest.scale.set(1, 1, chestD / Math.max(0.05, chestW));
      refs.chest.position.y = chestH * 0.46;
    }
    if (refs.upperCap) {
      refs.upperCap.scale.set(1.02 * (chestW / base.chestW), 0.42 * torsoY, (chestD / base.chestW) * 0.95);
      refs.upperCap.position.y = chestH * 0.88;
    }

    for (const bc of refs.bustContours) {
      const bScale = (0.75 + 0.25 * (chestW / base.chestW)) * (1 + Math.max(0, s.chest - 1) * 0.35 + wPos * 0.16 - wNeg * 0.28);
      bc.mesh.scale.set(1.0 * bScale, 0.92 * torsoY * bScale, 0.88 * bScale);
      bc.mesh.position.set(bc.sx * (0.062 * (chestW / base.chestW)), chestH * 0.52, chestD * 0.44);
    }

    if (refs.chestPatch) {
      refs.chestPatch.scale.set(0.82 * (chestW / base.chestW), 1.12 * torsoY, 0.38 * (chestD / base.chestD));
      refs.chestPatch.position.set(0, chestH * 0.48, chestD * 0.39);
    }
    for (const ruff of refs.chestRuffs) {
      ruff.mesh.position.set(ruff.baseX * (chestW / base.chestW), chestH * ruff.yFrac, chestD * ruff.zFrac + 0.015);
    }
    for (const sp of refs.dorsalSpines) {
      sp.mesh.position.set(0, chestH * sp.yFrac, -chestD * 0.48);
    }
    if (refs.tailGroup) {
      refs.tailGroup.position.set(0, -pelvisH * 0.12, -pelvisD * 0.46);
    }
  }

  // 3. Neck mesh
  if (refs.neckMesh) {
    const neckRScale = 1 + wPos * 0.22 - wNeg * 0.16;
    const nrTop = (style === 'stick' ? 0.012 : 0.045) * neckRScale;
    const nrBot = (style === 'stick' ? 0.014 : 0.052) * neckRScale;
    replaceMeshGeo(refs.neckMesh, new THREE.CylinderGeometry(nrTop, nrBot, neckLen * 1.15, 14));
    refs.neckMesh.position.y = neckLen * 0.5;
  }

  // 4. Arms & Legs meshes + joint spheres
  for (const side of ['Left', 'Right']) {
    const dir = side === 'Left' ? 1 : -1;
    const lm = refs.limbs[side];

    replaceMeshGeo(lm.upperArmMesh, createLimbGeo(style, armTopR, armMidR, upperArmLen * 0.92));
    if (lm.upperArmMesh) lm.upperArmMesh.position.x = dir * (upperArmLen * 0.5);
    replaceMeshGeo(lm.foreArmMesh, createLimbGeo(style, armMidR, armWristR, foreArmLen * 0.92));
    if (lm.foreArmMesh) lm.foreArmMesh.position.x = dir * (foreArmLen * 0.5);

    if (style !== 'stick') {
      const armRatio = armTopR / (base.armRadius * 1.02);
      const shoulderJScale = armRatio <= 1 ? armRatio : Math.min(1.24, 1 + (armRatio - 1) * 0.45);
      if (lm.shoulderJoint) lm.shoulderJoint.scale.setScalar(shoulderJScale);
      if (lm.elbowJoint) lm.elbowJoint.scale.setScalar(armMidR / (base.armRadius * 0.84));
      if (lm.wristJoint) lm.wristJoint.scale.setScalar(armWristR / (base.armRadius * 0.62));
    }

    replaceMeshGeo(lm.thighMesh, createLimbGeo(style, thighTopR, thighBotR, thighLen * 0.92));
    if (lm.thighMesh) lm.thighMesh.position.y = -thighLen * 0.5;
    replaceMeshGeo(lm.shinMesh, createLimbGeo(style, shinTopR, shinBotR, shinLen * 0.92));
    if (lm.shinMesh) lm.shinMesh.position.y = -shinLen * 0.5;

    if (style !== 'stick') {
      const thighRatio = thighTopR / (base.legRadius * 1.08);
      const hipJXZ = thighRatio <= 1 ? thighRatio : Math.min(1.38, thighRatio * 0.98);
      const hipJY = thighRatio <= 1 ? thighRatio : Math.min(1.06, 1 + (thighRatio - 1) * 0.14);
      if (lm.hipJoint) lm.hipJoint.scale.set(hipJXZ, hipJY, hipJXZ);
      if (lm.kneeJoint) lm.kneeJoint.scale.setScalar(thighBotR / (base.legRadius * 0.78));
      if (lm.ankleJoint) lm.ankleJoint.scale.setScalar(shinBotR / (base.legRadius * 0.52));
    }
  }

  // Reapply dynamic pose hipsOffset so crouching/seated poses maintain offset relative to new rest hipY
  if (boneMap.Hips && adapter.restLocalPos?.Hips) {
    boneMap.Hips.position.copy(adapter.restLocalPos.Hips).add(savedHipsOffset);
  }
  adapter.container?.updateMatrixWorld(true);
  return s;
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
