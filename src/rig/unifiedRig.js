import * as THREE from 'three';

/**
 * Canonical Unified Humanoid Rig Specification
 * Coordinates in character rest pose (T-Pose):
 *   +Y = Up, +Z = Forward (facing camera), +X = Character's Left, -X = Character's Right
 * Every canonical bone has identity local quaternion in rest T-Pose.
 */

export const CORE_BONES = [
  'Hips',
  'Spine',
  'Spine1',
  'Spine2',
  'Neck',
  'Head',
  'LeftShoulder',
  'LeftArm',
  'LeftForeArm',
  'LeftHand',
  'RightShoulder',
  'RightArm',
  'RightForeArm',
  'RightHand',
  'LeftUpLeg',
  'LeftLeg',
  'LeftFoot',
  'LeftToeBase',
  'RightUpLeg',
  'RightLeg',
  'RightFoot',
  'RightToeBase',
];

export const FINGER_NAMES = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];

export const LEFT_HAND_BONES = FINGER_NAMES.flatMap((f) => [
  `LeftHand${f}1`,
  `LeftHand${f}2`,
  `LeftHand${f}3`,
]);

export const RIGHT_HAND_BONES = FINGER_NAMES.flatMap((f) => [
  `RightHand${f}1`,
  `RightHand${f}2`,
  `RightHand${f}3`,
]);

export const ALL_CANONICAL_BONES = [
  ...CORE_BONES,
  ...LEFT_HAND_BONES,
  ...RIGHT_HAND_BONES,
];

export const BONE_PARENT = {
  Hips: null,
  Spine: 'Hips',
  Spine1: 'Spine',
  Spine2: 'Spine1',
  Neck: 'Spine2',
  Head: 'Neck',
  LeftShoulder: 'Spine2',
  LeftArm: 'LeftShoulder',
  LeftForeArm: 'LeftArm',
  LeftHand: 'LeftForeArm',
  RightShoulder: 'Spine2',
  RightArm: 'RightShoulder',
  RightForeArm: 'RightArm',
  RightHand: 'RightForeArm',
  LeftUpLeg: 'Hips',
  LeftLeg: 'LeftUpLeg',
  LeftFoot: 'LeftLeg',
  LeftToeBase: 'LeftFoot',
  RightUpLeg: 'Hips',
  RightLeg: 'RightUpLeg',
  RightFoot: 'RightLeg',
  RightToeBase: 'RightFoot',
};

for (const side of ['Left', 'Right']) {
  for (const f of FINGER_NAMES) {
    BONE_PARENT[`${side}Hand${f}1`] = `${side}Hand`;
    BONE_PARENT[`${side}Hand${f}2`] = `${side}Hand${f}1`;
    BONE_PARENT[`${side}Hand${f}3`] = `${side}Hand${f}2`;
  }
}

/**
 * Canonical rest bone direction vector in character space (+Y up, +Z forward, +X left).
 */
export const CANONICAL_BONE_DIR = {
  Hips: new THREE.Vector3(0, 1, 0),
  Spine: new THREE.Vector3(0, 1, 0),
  Spine1: new THREE.Vector3(0, 1, 0),
  Spine2: new THREE.Vector3(0, 1, 0),
  Neck: new THREE.Vector3(0, 1, 0),
  Head: new THREE.Vector3(0, 1, 0),
  LeftShoulder: new THREE.Vector3(1, 0, 0),
  LeftArm: new THREE.Vector3(1, 0, 0),
  LeftForeArm: new THREE.Vector3(1, 0, 0),
  LeftHand: new THREE.Vector3(1, 0, 0),
  RightShoulder: new THREE.Vector3(-1, 0, 0),
  RightArm: new THREE.Vector3(-1, 0, 0),
  RightForeArm: new THREE.Vector3(-1, 0, 0),
  RightHand: new THREE.Vector3(-1, 0, 0),
  LeftUpLeg: new THREE.Vector3(0, -1, 0),
  LeftLeg: new THREE.Vector3(0, -1, 0),
  LeftFoot: new THREE.Vector3(0, -0.25, 0.97).normalize(),
  LeftToeBase: new THREE.Vector3(0, 0, 1),
  RightUpLeg: new THREE.Vector3(0, -1, 0),
  RightLeg: new THREE.Vector3(0, -1, 0),
  RightFoot: new THREE.Vector3(0, -0.25, 0.97).normalize(),
  RightToeBase: new THREE.Vector3(0, 0, 1),
};

/**
 * Friendly display labels for joints in the UI.
 */
export const BONE_LABELS = {
  Hips: 'Hips / Pelvis',
  Spine: 'Lower Spine',
  Spine1: 'Mid Spine',
  Spine2: 'Upper Chest',
  Neck: 'Neck',
  Head: 'Head',
  LeftShoulder: 'L Clavicle',
  LeftArm: 'L Shoulder',
  LeftForeArm: 'L Elbow',
  LeftHand: 'L Wrist',
  RightShoulder: 'R Clavicle',
  RightArm: 'R Shoulder',
  RightForeArm: 'R Elbow',
  RightHand: 'R Wrist',
  LeftUpLeg: 'L Hip',
  LeftLeg: 'L Knee',
  LeftFoot: 'L Ankle',
  LeftToeBase: 'L Toes',
  RightUpLeg: 'R Hip',
  RightLeg: 'R Knee',
  RightFoot: 'R Ankle',
  RightToeBase: 'R Toes',
};

/**
 * Anatomical joint Euler limits (XYZ radians) when Joint Limits are enabled.
 */
export const JOINT_LIMITS = {
  Spine: { x: [-0.7, 0.85], y: [-0.6, 0.6], z: [-0.55, 0.55] },
  Spine1: { x: [-0.6, 0.75], y: [-0.6, 0.6], z: [-0.5, 0.5] },
  Spine2: { x: [-0.55, 0.65], y: [-0.6, 0.6], z: [-0.5, 0.5] },
  Neck: { x: [-0.8, 0.9], y: [-1.1, 1.1], z: [-0.6, 0.6] },
  Head: { x: [-0.75, 0.85], y: [-1.2, 1.2], z: [-0.65, 0.65] },
  LeftShoulder: { x: [-0.45, 0.45], y: [-0.5, 0.5], z: [-0.4, 0.65] },
  RightShoulder: { x: [-0.45, 0.45], y: [-0.5, 0.5], z: [-0.65, 0.4] },
  LeftArm: { x: [-2.4, 2.4], y: [-1.9, 1.9], z: [-1.7, 1.7] },
  RightArm: { x: [-2.4, 2.4], y: [-1.9, 1.9], z: [-1.7, 1.7] },
  LeftForeArm: { x: [-0.45, 0.45], y: [-2.65, 0.2], z: [-0.35, 0.35] },
  RightForeArm: { x: [-0.45, 0.45], y: [-0.2, 2.65], z: [-0.35, 0.35] },
  LeftHand: { x: [-1.2, 1.2], y: [-1.1, 1.1], z: [-1.1, 1.1] },
  RightHand: { x: [-1.2, 1.2], y: [-1.1, 1.1], z: [-1.1, 1.1] },
  LeftUpLeg: { x: [-2.35, 1.1], y: [-1.1, 1.1], z: [-0.75, 1.4] },
  RightUpLeg: { x: [-2.35, 1.1], y: [-1.1, 1.1], z: [-1.4, 0.75] },
  LeftLeg: { x: [-0.08, 2.6], y: [-0.35, 0.35], z: [-0.2, 0.2] },
  RightLeg: { x: [-0.08, 2.6], y: [-0.35, 0.35], z: [-0.2, 0.2] },
  LeftFoot: { x: [-1.0, 1.2], y: [-0.6, 0.6], z: [-0.6, 0.6] },
  RightFoot: { x: [-1.0, 1.2], y: [-0.6, 0.6], z: [-0.6, 0.6] },
};

export function createEmptyPose() {
  const bones = {};
  for (const id of ALL_CANONICAL_BONES) {
    bones[id] = [0, 0, 0, 1];
  }
  return {
    bones,
    hipsOffset: [0, 0, 0],
    mouthOpen: 0,
  };
}

export function clonePose(pose) {
  const bones = {};
  for (const id of ALL_CANONICAL_BONES) {
    const q = pose?.bones?.[id];
    bones[id] = q ? [q[0], q[1], q[2], q[3]] : [0, 0, 0, 1];
  }
  const h = pose?.hipsOffset || [0, 0, 0];
  const mouthOpen = typeof pose?.mouthOpen === 'number' ? THREE.MathUtils.clamp(pose.mouthOpen, 0, 1) : 0;
  return { bones, hipsOffset: [h[0], h[1], h[2]], mouthOpen };
}

/**
 * Helper to create a canonical pose from friendly Euler degree tables.
 * Example: poseFromEulers({ LeftArm: [0, 0, -75], RightArm: [0, 0, 75] }, [0, -0.05, 0], 0.5)
 */
export function poseFromEulers(eulerDegMap = {}, hipsOffset = [0, 0, 0], mouthOpen = 0) {
  const pose = createEmptyPose();
  pose.hipsOffset = [...hipsOffset];
  pose.mouthOpen = THREE.MathUtils.clamp(mouthOpen || 0, 0, 1);
  const e = new THREE.Euler(0, 0, 0, 'XYZ');
  const q = new THREE.Quaternion();
  for (const [boneId, degs] of Object.entries(eulerDegMap)) {
    if (!degs || degs.length < 3) continue;
    e.set(
      THREE.MathUtils.degToRad(degs[0]),
      THREE.MathUtils.degToRad(degs[1]),
      THREE.MathUtils.degToRad(degs[2]),
      'XYZ'
    );
    q.setFromEuler(e);
    pose.bones[boneId] = [q.x, q.y, q.z, q.w];
  }
  return pose;
}

/**
 * Mirror a quaternion across the YZ plane (X -> -X).
 * Reflection across X flips qy and qz while preserving qx and qw.
 */
export function mirrorQuaternionArray(q) {
  return [q[0], -q[1], -q[2], q[3]];
}

export function getMirroredBoneName(boneId) {
  if (boneId.startsWith('Left')) return 'Right' + boneId.slice(4);
  if (boneId.startsWith('Right')) return 'Left' + boneId.slice(5);
  return boneId;
}

/**
 * Mirror an entire canonical pose left <-> right.
 */
export function mirrorPose(pose) {
  const src = clonePose(pose);
  const dst = createEmptyPose();
  dst.hipsOffset = [-src.hipsOffset[0], src.hipsOffset[1], src.hipsOffset[2]];
  dst.mouthOpen = src.mouthOpen;

  for (const id of ALL_CANONICAL_BONES) {
    const opposite = getMirroredBoneName(id);
    dst.bones[opposite] = mirrorQuaternionArray(src.bones[id]);
  }
  return dst;
}

/**
 * Mirror a single limb (arm or leg) from one side to the other.
 */
export function mirrorLimbInPose(pose, sourceBoneId) {
  const dst = clonePose(pose);
  const isLeft = sourceBoneId.startsWith('Left');
  const isRight = sourceBoneId.startsWith('Right');
  if (!isLeft && !isRight) {
    dst.bones[sourceBoneId] = mirrorQuaternionArray(dst.bones[sourceBoneId]);
    return dst;
  }

  const fromSide = isLeft ? 'Left' : 'Right';
  const toSide = isLeft ? 'Right' : 'Left';
  const isLeg = sourceBoneId.includes('Leg') || sourceBoneId.includes('Foot') || sourceBoneId.includes('Toe');

  const suffixes = isLeg
    ? ['UpLeg', 'Leg', 'Foot', 'ToeBase']
    : ['Shoulder', 'Arm', 'ForeArm', 'Hand', ...FINGER_NAMES.flatMap((f) => [`Hand${f}1`, `Hand${f}2`, `Hand${f}3`])];

  for (const sfx of suffixes) {
    const srcId = `${fromSide}${sfx}`;
    const dstId = `${toSide}${sfx}`;
    if (dst.bones[srcId]) {
      dst.bones[dstId] = mirrorQuaternionArray(dst.bones[srcId]);
    }
  }
  return dst;
}

/**
 * Extract or apply hand-only bone rotations (supports optional mirroring L <-> R).
 */
export function extractHandPose(pose, side = 'Left') {
  const boneList = side === 'Left' ? LEFT_HAND_BONES : RIGHT_HAND_BONES;
  const out = {};
  for (const id of boneList) {
    const suffix = id.slice(side.length); // e.g., HandIndex1
    out[suffix] = pose?.bones?.[id] ? [...pose.bones[id]] : [0, 0, 0, 1];
  }
  return { side, bones: out };
}

export function applyHandPoseToCanonical(pose, handPose, targetSide = 'Left') {
  const dst = clonePose(pose);
  const needsMirror = handPose.side && handPose.side !== targetSide;
  for (const [suffix, q] of Object.entries(handPose.bones || {})) {
    const boneId = `${targetSide}${suffix}`;
    if (dst.bones[boneId]) {
      dst.bones[boneId] = needsMirror ? mirrorQuaternionArray(q) : [...q];
    }
  }
  return dst;
}

export function clampBoneQuaternion(boneId, quat) {
  const lim = JOINT_LIMITS[boneId];
  if (!lim) return quat;
  const e = new THREE.Euler().setFromQuaternion(quat, 'XYZ');
  e.x = THREE.MathUtils.clamp(e.x, lim.x[0], lim.x[1]);
  e.y = THREE.MathUtils.clamp(e.y, lim.y[0], lim.y[1]);
  e.z = THREE.MathUtils.clamp(e.z, lim.z[0], lim.z[1]);
  return new THREE.Quaternion().setFromEuler(e);
}

/**
 * Smoothly interpolate between two canonical poses.
 */
export function blendPoses(poseA, poseB, t) {
  const out = createEmptyPose();
  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();
  const qRes = new THREE.Quaternion();
  for (const id of ALL_CANONICAL_BONES) {
    const a = poseA.bones[id] || [0, 0, 0, 1];
    const b = poseB.bones[id] || [0, 0, 0, 1];
    qa.set(a[0], a[1], a[2], a[3]);
    qb.set(b[0], b[1], b[2], b[3]);
    qRes.slerpQuaternions(qa, qb, t);
    out.bones[id] = [qRes.x, qRes.y, qRes.z, qRes.w];
  }
  const ha = poseA.hipsOffset || [0, 0, 0];
  const hb = poseB.hipsOffset || [0, 0, 0];
  out.hipsOffset = [
    THREE.MathUtils.lerp(ha[0], hb[0], t),
    THREE.MathUtils.lerp(ha[1], hb[1], t),
    THREE.MathUtils.lerp(ha[2], hb[2], t),
  ];
  out.mouthOpen = THREE.MathUtils.lerp(poseA.mouthOpen || 0, poseB.mouthOpen || 0, t);
  return out;
}
