import * as THREE from 'three';
import {
  ALL_CANONICAL_BONES,
  BONE_PARENT,
  CORE_BONES,
  FINGER_NAMES,
  createEmptyPose,
  clonePose,
} from './unifiedRig.js';

/**
 * Flexible Multi-Standard Humanoid Bone Mapper & Retargeting Engine
 * Automatically detects and maps bone hierarchies from:
 *  - Mixamo (mixamorig:Hips, mixamorigLeftArm, ...)
 *  - VRM / VRoid / Unity Humanoid (J_Bip_C_Hips, LeftUpperArm, ...)
 *  - Blender Rigify / Metarig (DEF-spine, upper_arm.L, thigh.R, ...)
 *  - Quaternius / Kenney / ReadyPlayerMe / Unreal Mannequin / Khronos glTF
 *  - Heuristic topology fallback for unnamed/custom rigs
 */

function stripNamespaces(name) {
  let s = (name || '').toLowerCase();
  // Strip Maya / VRM colon namespaces (e.g. "vis_char_059:mixamorig:LeftArm")
  if (s.includes(':')) {
    s = s.slice(s.lastIndexOf(':') + 1);
  }
  return s;
}

function normalizeName(name) {
  return stripNamespaces(name)
    .replace(/^mixamorig[:_]?/, '')
    .replace(/^def[-_.]?/, '')
    .replace(/^j_bip_[clr]_/, (m) => {
      if (m.includes('_l_')) return 'left_';
      if (m.includes('_r_')) return 'right_';
      return '';
    })
    .replace(/^bip001[\s_]?/, '')
    .replace(/^bip01[\s_]?/, '')
    .replace(/^valvebiped[._]/, '')
    .replace(/^cc_base_/, '')
    .replace(/^character1_/, '')
    .replace(/^armature[|/.]/, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function detectSide(rawName) {
  const s = stripNamespaces(rawName);
  if (/(^|[^a-z])(left|l)([^a-z]|$)/.test(s) || /[._-]l\d*$/.test(s) || /^l[_.-]/.test(s) || /_l_/.test(s) || /left/.test(s)) {
    if (!/right/.test(s)) return 'Left';
  }
  if (/(^|[^a-z])(right|r)([^a-z]|$)/.test(s) || /[._-]r\d*$/.test(s) || /^r[_.-]/.test(s) || /_r_/.test(s) || /right/.test(s)) {
    return 'Right';
  }
  return null;
}

const FINGER_PATTERNS = [
  { name: 'Thumb', rx: /thumb|pollex/ },
  { name: 'Index', rx: /index|point/ },
  { name: 'Middle', rx: /middle|mid/ },
  { name: 'Ring', rx: /ring/ },
  { name: 'Pinky', rx: /pinky|little/ },
];

/**
 * Score how well a bone name matches a canonical bone ID.
 */
function scoreBoneMatch(rawName, canonicalId) {
  const norm = normalizeName(rawName);
  const compact = norm.replace(/\s+/g, '');
  const side = detectSide(rawName);

  // Exact match
  if (compact === canonicalId.toLowerCase()) return 100;

  // Finger bones
  for (const f of FINGER_PATTERNS) {
    for (const seg of ['1', '2', '3']) {
      for (const s of ['Left', 'Right']) {
        if (canonicalId === `${s}Hand${f.name}${seg}`) {
          if (side !== s) return 0;
          if (!f.rx.test(norm)) return 0;
          if (norm.includes(seg) || (seg === '1' && /prox|01|meta/.test(norm)) || (seg === '2' && /inter|02/.test(norm)) || (seg === '3' && /dist|03|tip/.test(norm))) {
            return 85;
          }
          return 0;
        }
      }
    }
  }

  // Core side-specific bones
  if (canonicalId.startsWith('Left') && side !== 'Left') return 0;
  if (canonicalId.startsWith('Right') && side !== 'Right') return 0;
  if (!canonicalId.startsWith('Left') && !canonicalId.startsWith('Right') && side) return 0;

  const patterns = {
    Hips: [/^hips?$/, /pelvis/, /root.*hip/, /waist/, /hip$/],
    Spine: [/^spine$/, /^spine ?0?1$/, /lower ?spine/, /abdomen/, /torso$/],
    Spine1: [/^spine ?0?2$/, /^spine ?1$/, /mid ?spine/, /chest ?lower/, /ribcage/],
    Spine2: [/^spine ?0?3$/, /^spine ?2$/, /upper ?chest/, /^chest$/, /thorax/],
    Neck: [/^neck/, /cervical/],
    Head: [/^head$/, /^head ?0?1$/, /skull/, /cranium/],
    LeftShoulder: [/clavicle/, /collar/, /shoulder/],
    RightShoulder: [/clavicle/, /collar/, /shoulder/],
    LeftArm: [/upper ?arm/, /^arm$/, /humerus/, /upperarm/, /shldr/, /bicep/],
    RightArm: [/upper ?arm/, /^arm$/, /humerus/, /upperarm/, /shldr/, /bicep/],
    LeftForeArm: [/fore ?arm/, /lower ?arm/, /elbow/, /lowerarm/, /ulna/],
    RightForeArm: [/fore ?arm/, /lower ?arm/, /elbow/, /lowerarm/, /ulna/],
    LeftHand: [/^hand$/, /wrist/, /palm/, /hand ?0?1$/],
    RightHand: [/^hand$/, /wrist/, /palm/, /hand ?0?1$/],
    LeftUpLeg: [/up ?leg/, /upper ?leg/, /thigh/, /femur/, /hip ?l/],
    RightUpLeg: [/up ?leg/, /upper ?leg/, /thigh/, /femur/, /hip ?r/],
    LeftLeg: [/^leg$/, /lower ?leg/, /shin/, /calf/, /knee/, /tibia/],
    RightLeg: [/^leg$/, /lower ?leg/, /shin/, /calf/, /knee/, /tibia/],
    LeftFoot: [/foot/, /ankle/],
    RightFoot: [/foot/, /ankle/],
    LeftToeBase: [/toe/, /ball/],
    RightToeBase: [/toe/, /ball/],
  };

  const list = patterns[canonicalId];
  if (!list) return 0;
  for (let i = 0; i < list.length; i++) {
    if (list[i].test(norm) || list[i].test(compact)) {
      // Penalize finger bones matched as Hand
      if (canonicalId.endsWith('Hand') && /thumb|index|middle|ring|pinky|finger/.test(norm)) return 0;
      if (canonicalId.endsWith('Arm') && !canonicalId.endsWith('ForeArm') && /fore|lower/.test(norm)) return 0;
      if (canonicalId.endsWith('Leg') && !canonicalId.endsWith('UpLeg') && /up|thigh|upper/.test(norm)) return 0;
      if (canonicalId.endsWith('Foot') && /toe/.test(norm)) return 0;
      if (canonicalId === 'Head' && /end|top|tip|eye|jaw/.test(norm)) return 0;
      if (canonicalId.endsWith('Shoulder') && /upper|fore|lower/.test(norm)) return 0;
      return 90 - i * 8;
    }
  }
  return 0;
}

/**
 * Collect all unique THREE.Bone objects inside a loaded 3D model root.
 */
export function collectModelBones(root) {
  const boneSet = new Set();
  root.traverse((obj) => {
    if (obj.isBone) boneSet.add(obj);
    if (obj.isSkinnedMesh && obj.skeleton) {
      for (const b of obj.skeleton.bones) boneSet.add(b);
    }
  });
  return Array.from(boneSet);
}

/**
 * Auto-detect canonical bone map from any rigged 3D model.
 */
export function autoMapBones(root) {
  const bones = collectModelBones(root);
  const map = {}; // canonicalId -> THREE.Bone
  const used = new Set();

  // Pass 1: name-based greedy best match across all canonical bones
  const candidates = [];
  for (const canonicalId of ALL_CANONICAL_BONES) {
    for (const bone of bones) {
      const score = scoreBoneMatch(bone.name, canonicalId);
      if (score > 0) {
        candidates.push({ canonicalId, bone, score });
      }
    }
  }
  candidates.sort((a, b) => b.score - a.score);

  for (const c of candidates) {
    if (!map[c.canonicalId] && !used.has(c.bone)) {
      map[c.canonicalId] = c.bone;
      used.add(c.bone);
    }
  }

  // Fix common Mixamo/Blender case where Shoulder got matched to UpperArm when no clavicle exists
  for (const side of ['Left', 'Right']) {
    const sh = map[`${side}Shoulder`];
    const arm = map[`${side}Arm`];
    if (sh && !arm) {
      map[`${side}Arm`] = sh;
      delete map[`${side}Shoulder`];
    }
  }

  // Pass 2: Spatial/hierarchy fallback if Hips/Arms/Legs still missing (e.g. Khronos RiggedFigure)
  if (!map.Hips && bones.length >= 6) {
    root.updateMatrixWorld(true);
    const pos = new THREE.Vector3();
    const entries = bones.map((b) => {
      b.getWorldPosition(pos);
      return { bone: b, pos: pos.clone(), depth: getBoneDepth(b) };
    });
    // Root-most bone near center X with multiple children -> Hips
    const hipCand = entries
      .filter((e) => Math.abs(e.pos.x) < 0.25 && e.bone.children.length >= 2)
      .sort((a, b) => a.depth - b.depth)[0];
    if (hipCand) map.Hips = hipCand.bone;

    // Highest center bone -> Head
    const headCand = entries
      .filter((e) => !used.has(e.bone) && Math.abs(e.pos.x) < 0.2)
      .sort((a, b) => b.pos.y - a.pos.y)[0];
    if (!map.Head && headCand) map.Head = headCand.bone;
  }

  return { bones, map };
}

function getBoneDepth(obj) {
  let d = 0;
  let cur = obj.parent;
  while (cur) {
    d++;
    cur = cur.parent;
  }
  return d;
}

const MOUTH_MORPH_PATTERNS = [
  { rx: /^jaw[_ ]?open$/i, weight: 1.0, prio: 100 },
  { rx: /^mouth[_ ]?open$/i, weight: 1.0, prio: 98 },
  { rx: /fcl[_ .]?mth[_ .]?a$/i, weight: 1.0, prio: 95 },
  { rx: /mth[_ .]?a$/i, weight: 1.0, prio: 92 },
  { rx: /vrc[_ .]?v[_ .]?aa$/i, weight: 1.0, prio: 90 },
  { rx: /viseme[_ .]?aa$/i, weight: 1.0, prio: 88 },
  { rx: /vrc[_ .]?v[_ .]?oh$/i, weight: 1.0, prio: 84 },
  { rx: /vrc[_ .]?v[_ .]?ou$/i, weight: 0.9, prio: 80 },
  { rx: /mouth[_ ]?a$/i, weight: 1.0, prio: 78 },
  { rx: /^aa$/i, weight: 1.0, prio: 75 },
  { rx: /^a$/i, weight: 1.0, prio: 72 },
  { rx: /jawopen|mouthopen|open[_ ]?mouth/i, weight: 1.0, prio: 70 },
  { rx: /^oh$|viseme[_ .]?oh/i, weight: 0.9, prio: 60 },
];

function detectMouthControls(root, bones) {
  let jawBone = null;
  let bestJawScore = 0;

  for (const bone of bones) {
    const norm = normalizeName(bone.name);
    if (!norm) continue;
    if (/upper|top|end|tip|teeth|tongue|left|right/.test(norm)) continue;
    let score = 0;
    if (/^(lower )?jaw ?0?1?$/.test(norm)) score = 100;
    else if (/mandible|mouth lower|chin jaw/.test(norm)) score = 90;
    else if (/\bjaw\b/.test(norm)) score = 80;
    if (score > bestJawScore) {
      bestJawScore = score;
      jawBone = bone;
    }
  }

  const mouthMorphs = [];
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.morphTargetDictionary || !obj.morphTargetInfluences) return;
    let best = null;
    for (const [morphName, idx] of Object.entries(obj.morphTargetDictionary)) {
      const clean = stripNamespaces(morphName).replace(/^blendshape\d*\./i, '').trim();
      for (const pat of MOUTH_MORPH_PATTERNS) {
        if (pat.rx.test(clean) || pat.rx.test(morphName)) {
          if (!best || pat.prio > best.prio) {
            best = { mesh: obj, index: idx, name: morphName, weight: pat.weight, prio: pat.prio };
          }
          break;
        }
      }
    }
    if (best) {
      mouthMorphs.push(best);
    }
  });

  return { jawBone, mouthMorphs };
}

/**
 * Normalize an external imported rigged model:
 * - Scales uniformly to ~1.75m height
 * - Places lowest point at y = 0, centered on X/Z
 * - Orients facing +Z (checks LeftShoulder vs RightShoulder X sign)
 * - Captures rest pose world/local quaternions + A-pose -> T-pose alignment offset
 * - Auto-detects skeletal Jaw bone and/or Mouth Open morph targets
 */
export function createRigAdapter(root, customBoneMap = null, isProcedural = false) {
  // Wrap in clean normalized container
  const container = new THREE.Group();
  container.name = 'CharacterRoot';

  const modelWrapper = new THREE.Group();
  modelWrapper.name = 'ModelWrapper';
  modelWrapper.add(root);
  container.add(modelWrapper);

  container.updateMatrixWorld(true);

  const { bones, map: detectedMap } = autoMapBones(root);
  const boneMap = customBoneMap ? { ...detectedMap, ...customBoneMap } : detectedMap;

  if (!isProcedural) {
    // Compute world bounds for auto-scaling & grounding
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxY = Math.max(size.y, 0.001);
    const targetHeight = 1.75;
    const scale = targetHeight / maxY;
    modelWrapper.scale.setScalar(scale);
    modelWrapper.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    container.updateMatrixWorld(true);

    // Check facing direction: in character space +X = Left, -X = Right
    const lArm = boneMap.LeftArm || boneMap.LeftShoulder;
    const rArm = boneMap.RightArm || boneMap.RightShoulder;
    if (lArm && rArm) {
      const lp = new THREE.Vector3();
      const rp = new THREE.Vector3();
      lArm.getWorldPosition(lp);
      rArm.getWorldPosition(rp);
      // If LeftArm is on -X side, character faces -Z -> rotate 180 deg around Y
      if (lp.x < rp.x) {
        modelWrapper.rotation.y = Math.PI;
        container.updateMatrixWorld(true);
      }
    }
  }

  const { jawBone, mouthMorphs } = detectMouthControls(root, bones);
  const supportsMouth = Boolean(jawBone || mouthMorphs.length > 0);
  const mouthSupportLabel =
    jawBone && mouthMorphs.length > 0
      ? 'Jaw Rig + Morphs'
      : jawBone
        ? 'Jaw Rig'
        : mouthMorphs.length > 0
          ? 'Morph Targets'
          : 'None';

  const adapter = {
    isProcedural,
    container,
    modelWrapper,
    rawRoot: root,
    allBones: bones,
    boneMap, // canonicalId -> THREE.Bone
    restLocalQuat: {},
    restLocalPos: {},
    restWorldQuat: {},
    restWorldPos: {},
    hipsRestWorldY: 0.95,
    canonicalPose: createEmptyPose(),
    boneToCanonical: new Map(),
    // Mouth / Jaw controls
    jawBone,
    jawRestQuat: jawBone ? jawBone.quaternion.clone() : null,
    jawMaxAngle: root.userData?.jawMaxAngle || 0.62,
    mouthMorphs,
    supportsMouth,
    mouthSupportLabel,
    mouthOpen: 0,
  };

  rebuildRestCalibration(adapter);
  return adapter;
}

/**
 * Capture rest matrices and compute A-pose -> T-pose arm alignment offsets
 * so poses authored in T-Pose transfer cleanly onto A-Pose models too!
 */
export function rebuildRestCalibration(adapter) {
  adapter.boneToCanonical.clear();
  for (const [canonId, bone] of Object.entries(adapter.boneMap)) {
    if (bone) adapter.boneToCanonical.set(bone, canonId);
  }

  // Temporarily reset container world transform to identity while calibrating
  const savedPos = adapter.container.position.clone();
  const savedQuat = adapter.container.quaternion.clone();
  const savedScale = adapter.container.scale.clone();
  adapter.container.position.set(0, 0, 0);
  adapter.container.quaternion.identity();
  adapter.container.scale.set(1, 1, 1);
  adapter.container.updateMatrixWorld(true);

  const wq = new THREE.Quaternion();
  const wp = new THREE.Vector3();

  for (const canonId of ALL_CANONICAL_BONES) {
    const bone = adapter.boneMap[canonId];
    if (!bone) continue;
    adapter.restLocalQuat[canonId] = bone.quaternion.clone();
    adapter.restLocalPos[canonId] = bone.position.clone();
    bone.getWorldQuaternion(wq);
    bone.getWorldPosition(wp);
    adapter.restWorldQuat[canonId] = wq.clone();
    adapter.restWorldPos[canonId] = wp.clone();
  }

  if (adapter.restWorldPos.Hips) {
    adapter.hipsRestWorldY = Math.max(0.4, adapter.restWorldPos.Hips.y);
  }

  // Auto-detect A-pose arms on external models and compensate restWorldQuat
  if (!adapter.isProcedural) {
    const calibrateArmChain = (upperId, lowerId, targetDir) => {
      const upper = adapter.boneMap[upperId];
      const lower = adapter.boneMap[lowerId];
      if (!upper || !lower) return;
      const p1 = adapter.restWorldPos[upperId];
      const p2 = adapter.restWorldPos[lowerId];
      const actualDir = p2.clone().sub(p1).normalize();
      if (actualDir.lengthSq() < 0.1) return;
      const angle = actualDir.angleTo(targetDir);
      // If rest arm is angled down > 12° (classic A-pose), align virtual T-pose reference
      if (angle > 0.2 && angle < 1.25) {
        const alignQ = new THREE.Quaternion().setFromUnitVectors(actualDir, targetDir);
        adapter.restWorldQuat[upperId] = alignQ.clone().multiply(adapter.restWorldQuat[upperId]);
        if (adapter.restWorldQuat[lowerId]) {
          adapter.restWorldQuat[lowerId] = alignQ.clone().multiply(adapter.restWorldQuat[lowerId]);
        }
        const handId = upperId.startsWith('Left') ? 'LeftHand' : 'RightHand';
        if (adapter.restWorldQuat[handId]) {
          adapter.restWorldQuat[handId] = alignQ.clone().multiply(adapter.restWorldQuat[handId]);
        }
      }
    };
    calibrateArmChain('LeftArm', 'LeftForeArm', new THREE.Vector3(1, 0, 0));
    calibrateArmChain('RightArm', 'RightForeArm', new THREE.Vector3(-1, 0, 0));
  }

  // Restore container transform
  adapter.container.position.copy(savedPos);
  adapter.container.quaternion.copy(savedQuat);
  adapter.container.scale.copy(savedScale);
  adapter.container.updateMatrixWorld(true);
}

/**
 * Open or close the character's mouth (0 = closed, 1 = wide open)
 * using either a detected skeletal Jaw bone, mouth morph targets, or both.
 */
export function setRigMouthOpen(adapter, value01 = 0) {
  if (!adapter) return 0;
  const v = THREE.MathUtils.clamp(Number(value01) || 0, 0, 1);
  adapter.mouthOpen = v;
  if (adapter.canonicalPose) {
    adapter.canonicalPose.mouthOpen = v;
  }

  if (adapter.jawBone && adapter.jawRestQuat) {
    const angle = v * (adapter.jawMaxAngle || 0.62);
    const deltaQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), angle);
    adapter.jawBone.quaternion.copy(adapter.jawRestQuat).multiply(deltaQ);
    adapter.jawBone.updateMatrixWorld(true);
  }

  if (Array.isArray(adapter.mouthMorphs) && adapter.mouthMorphs.length > 0) {
    for (const m of adapter.mouthMorphs) {
      if (m.mesh?.morphTargetInfluences && m.index < m.mesh.morphTargetInfluences.length) {
        m.mesh.morphTargetInfluences[m.index] = v * (m.weight ?? 1.0);
      }
    }
  }

  return v;
}

/**
 * Apply a Canonical Pose to ANY RigAdapter (procedural OR external GLB/VRM/FBX).
 * Uses exact world-basis retargeting:
 *   TargetWorldQuat(bone) = ContainerWorldQuat * Q_canon_world(bone) * RestWorldQuat(bone)
 *   LocalQuat(bone) = inverse(CurrentParentWorldQuat) * TargetWorldQuat(bone)
 */
export function applyCanonicalPoseToRig(adapter, pose) {
  adapter.canonicalPose = clonePose(pose);

  // Fast path for procedural models (canonical rest = identity)
  if (adapter.isProcedural) {
    for (const id of ALL_CANONICAL_BONES) {
      const bone = adapter.boneMap[id];
      if (!bone) continue;
      const q = adapter.canonicalPose.bones[id];
      if (q) bone.quaternion.set(q[0], q[1], q[2], q[3]);
    }
    const hips = adapter.boneMap.Hips;
    if (hips && adapter.restLocalPos.Hips) {
      const off = adapter.canonicalPose.hipsOffset || [0, 0, 0];
      hips.position.set(
        adapter.restLocalPos.Hips.x + off[0],
        adapter.restLocalPos.Hips.y + off[1],
        adapter.restLocalPos.Hips.z + off[2]
      );
    }
    setRigMouthOpen(adapter, adapter.canonicalPose.mouthOpen ?? 0);
    adapter.container.updateMatrixWorld(true);
    return;
  }

  // Universal retargeting path for arbitrary external rigs
  adapter.container.updateMatrixWorld(true);
  const containerWorldQ = new THREE.Quaternion();
  adapter.container.getWorldQuaternion(containerWorldQ);

  const canonWorldQ = {};
  const qLocalCanon = new THREE.Quaternion();
  const parentWorldQ = new THREE.Quaternion();
  const targetWorldQ = new THREE.Quaternion();

  // Traverse in strict parent-before-child order (ALL_CANONICAL_BONES is topologically sorted)
  for (const id of ALL_CANONICAL_BONES) {
    const parentId = BONE_PARENT[id];
    const qArr = adapter.canonicalPose.bones[id] || [0, 0, 0, 1];
    qLocalCanon.set(qArr[0], qArr[1], qArr[2], qArr[3]);

    if (parentId && canonWorldQ[parentId]) {
      canonWorldQ[id] = canonWorldQ[parentId].clone().multiply(qLocalCanon);
    } else {
      canonWorldQ[id] = qLocalCanon.clone();
    }

    const bone = adapter.boneMap[id];
    const restWQ = adapter.restWorldQuat[id];
    if (!bone || !restWQ) continue;

    bone.parent.updateMatrixWorld(true);
    bone.parent.getWorldQuaternion(parentWorldQ);

    // Target world rotation of bone = containerQ * canonWorldQ * restWorldQ
    targetWorldQ.copy(containerWorldQ).multiply(canonWorldQ[id]).multiply(restWQ);
    bone.quaternion.copy(parentWorldQ).invert().multiply(targetWorldQ).normalize();
    bone.updateMatrixWorld(true);
  }

  // Apply hips vertical/positional offset scaled to model's hip height
  const hips = adapter.boneMap.Hips;
  if (hips && adapter.restLocalPos.Hips) {
    const off = adapter.canonicalPose.hipsOffset || [0, 0, 0];
    const worldScale = adapter.modelWrapper.scale.y || 1;
    // Transform character-space offset into hips parent local space
    const localDelta = new THREE.Vector3(off[0], off[1], off[2]);
    if (hips.parent) {
      const parentWorldMat = new THREE.Matrix4().copy(hips.parent.matrixWorld);
      const invRot = new THREE.Quaternion();
      const s = new THREE.Vector3();
      const p = new THREE.Vector3();
      parentWorldMat.decompose(p, invRot, s);
      invRot.invert();
      localDelta.applyQuaternion(invRot);
      localDelta.divide(new THREE.Vector3(s.x || worldScale, s.y || worldScale, s.z || worldScale));
    }
    hips.position.copy(adapter.restLocalPos.Hips).add(localDelta);
  }

  setRigMouthOpen(adapter, adapter.canonicalPose.mouthOpen ?? 0);
  adapter.container.updateMatrixWorld(true);
}

/**
 * Sync current Three.js bone rotations back into the adapter's canonicalPose
 * (called after manual FK gizmo rotation or IK dragging).
 */
export function syncRigToCanonicalPose(adapter) {
  adapter.canonicalPose.mouthOpen = adapter.mouthOpen || 0;
  if (adapter.isProcedural) {
    for (const id of ALL_CANONICAL_BONES) {
      const bone = adapter.boneMap[id];
      if (!bone) continue;
      adapter.canonicalPose.bones[id] = [
        bone.quaternion.x,
        bone.quaternion.y,
        bone.quaternion.z,
        bone.quaternion.w,
      ];
    }
    const hips = adapter.boneMap.Hips;
    if (hips && adapter.restLocalPos.Hips) {
      adapter.canonicalPose.hipsOffset = [
        hips.position.x - adapter.restLocalPos.Hips.x,
        hips.position.y - adapter.restLocalPos.Hips.y,
        hips.position.z - adapter.restLocalPos.Hips.z,
      ];
    }
    return clonePose(adapter.canonicalPose);
  }

  // External model inverse retargeting: extract Q_canon_local from current world bone quaternions
  adapter.container.updateMatrixWorld(true);
  const invContainerQ = new THREE.Quaternion();
  adapter.container.getWorldQuaternion(invContainerQ).invert();

  const canonWorldQ = {};
  const currWQ = new THREE.Quaternion();
  const invRestWQ = new THREE.Quaternion();
  const qLocal = new THREE.Quaternion();

  for (const id of ALL_CANONICAL_BONES) {
    const parentId = BONE_PARENT[id];
    const bone = adapter.boneMap[id];
    const restWQ = adapter.restWorldQuat[id];

    if (bone && restWQ) {
      bone.getWorldQuaternion(currWQ);
      invRestWQ.copy(restWQ).invert();
      // Q_canon_world = invContainerQ * currWQ * invRestWQ
      const cwq = invContainerQ.clone().multiply(currWQ).multiply(invRestWQ).normalize();
      canonWorldQ[id] = cwq;

      if (parentId && canonWorldQ[parentId]) {
        qLocal.copy(canonWorldQ[parentId]).invert().multiply(cwq).normalize();
      } else {
        qLocal.copy(cwq);
      }
      adapter.canonicalPose.bones[id] = [qLocal.x, qLocal.y, qLocal.z, qLocal.w];
    } else if (parentId && canonWorldQ[parentId]) {
      canonWorldQ[id] = canonWorldQ[parentId].clone();
    } else {
      canonWorldQ[id] = new THREE.Quaternion();
    }
  }

  return clonePose(adapter.canonicalPose);
}

export function getRigMappingSummary(adapter) {
  const mappedCore = CORE_BONES.filter((id) => Boolean(adapter.boneMap[id])).length;
  const totalMapped = ALL_CANONICAL_BONES.filter((id) => Boolean(adapter.boneMap[id])).length;
  return {
    mappedCore,
    totalCore: CORE_BONES.length,
    totalMapped,
    totalBonesInFile: adapter.allBones.length,
    supportsMouth: Boolean(adapter.supportsMouth),
    mouthSupportLabel: adapter.mouthSupportLabel || 'None',
  };
}
