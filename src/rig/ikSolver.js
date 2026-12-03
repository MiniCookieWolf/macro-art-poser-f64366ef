import * as THREE from 'three';
import { syncRigToCanonicalPose } from './boneMapper.js';

/**
 * Analytical 2-Bone Inverse Kinematics Solver
 * Works uniformly on BOTH procedural rigs and external GLB/VRM/FBX rigs.
 * Supports:
 *  - LeftHand  (LeftArm -> LeftForeArm -> LeftHand)
 *  - RightHand (RightArm -> RightForeArm -> RightHand)
 *  - LeftFoot  (LeftUpLeg -> LeftLeg -> LeftFoot)
 *  - RightFoot (RightUpLeg -> RightLeg -> RightFoot)
 *  - Hips      (Root body translation)
 */

export const IK_CHAINS = {
  LeftHand: {
    upper: 'LeftArm',
    lower: 'LeftForeArm',
    end: 'LeftHand',
    poleLocal: new THREE.Vector3(0, -0.35, -1).normalize(), // Elbow points back & slightly down
    color: 0x38bdf8,
    label: 'L Hand IK',
  },
  RightHand: {
    upper: 'RightArm',
    lower: 'RightForeArm',
    end: 'RightHand',
    poleLocal: new THREE.Vector3(0, -0.35, -1).normalize(),
    color: 0x38bdf8,
    label: 'R Hand IK',
  },
  LeftFoot: {
    upper: 'LeftUpLeg',
    lower: 'LeftLeg',
    end: 'LeftFoot',
    poleLocal: new THREE.Vector3(0, 0.1, 1).normalize(), // Knee points forward
    color: 0xf59e0b,
    label: 'L Foot IK',
  },
  RightFoot: {
    upper: 'RightUpLeg',
    lower: 'RightLeg',
    end: 'RightFoot',
    poleLocal: new THREE.Vector3(0, 0.1, 1).normalize(),
    color: 0xf59e0b,
    label: 'R Foot IK',
  },
};

const _pA = new THREE.Vector3();
const _pB = new THREE.Vector3();
const _pC = new THREE.Vector3();
const _dirAT = new THREE.Vector3();
const _poleWorld = new THREE.Vector3();
const _bendDir = new THREE.Vector3();
const _bTarget = new THREE.Vector3();
const _currDir = new THREE.Vector3();
const _wantDir = new THREE.Vector3();
const _deltaWorldQ = new THREE.Quaternion();
const _parentWorldQ = new THREE.Quaternion();
const _boneWorldQ = new THREE.Quaternion();
const _newWorldQ = new THREE.Quaternion();
const _containerQ = new THREE.Quaternion();

/**
 * Rotate a bone in world space by a world-space delta quaternion.
 */
function rotateBoneWorld(bone, deltaWorldQuat) {
  bone.parent.updateMatrixWorld(true);
  bone.parent.getWorldQuaternion(_parentWorldQ);
  bone.getWorldQuaternion(_boneWorldQ);
  _newWorldQ.copy(deltaWorldQuat).multiply(_boneWorldQ).normalize();
  bone.quaternion.copy(_parentWorldQ).invert().multiply(_newWorldQ).normalize();
  bone.updateMatrixWorld(true);
}

/**
 * Solve 2-bone IK chain to move end-effector toward `targetWorldPos`.
 */
export function solveTwoBoneIK(adapter, chainKey, targetWorldPos) {
  const chain = IK_CHAINS[chainKey];
  if (!chain) return false;

  const upperBone = adapter.boneMap[chain.upper];
  const lowerBone = adapter.boneMap[chain.lower];
  const endBone = adapter.boneMap[chain.end];
  if (!upperBone || !lowerBone || !endBone) return false;

  adapter.container.updateMatrixWorld(true);
  upperBone.getWorldPosition(_pA);
  lowerBone.getWorldPosition(_pB);
  endBone.getWorldPosition(_pC);

  const L1 = _pA.distanceTo(_pB);
  const L2 = _pB.distanceTo(_pC);
  if (L1 < 1e-4 || L2 < 1e-4) return false;

  _dirAT.copy(targetWorldPos).sub(_pA);
  let dist = _dirAT.length();
  if (dist < 1e-4) return false;
  _dirAT.divideScalar(dist);

  // Clamp target distance to reachable spherical shell
  const minDist = Math.abs(L1 - L2) + 0.015;
  const maxDist = L1 + L2 - 0.004;
  dist = THREE.MathUtils.clamp(dist, minDist, maxDist);

  // Law of cosines for interior angle at upper joint
  const cosAlpha = THREE.MathUtils.clamp(
    (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist),
    -1,
    1
  );
  const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));

  // Pole hint transformed by hips/container orientation so elbow/knee bends naturally
  const hipsBone = adapter.boneMap.Hips;
  if (hipsBone) {
    hipsBone.getWorldQuaternion(_containerQ);
    if (!adapter.isProcedural && adapter.restWorldQuat.Hips) {
      _containerQ.multiply(adapter.restWorldQuat.Hips.clone().invert());
    }
  } else {
    adapter.container.getWorldQuaternion(_containerQ);
  }
  _poleWorld.copy(chain.poleLocal).applyQuaternion(_containerQ).normalize();

  // Also blend in a bit of the current bend plane to avoid sudden flips
  const currBend = _pB.clone().sub(_pA);
  currBend.addScaledVector(_dirAT, -currBend.dot(_dirAT));
  if (currBend.lengthSq() > 1e-5) {
    currBend.normalize();
    _poleWorld.multiplyScalar(0.72).addScaledVector(currBend, 0.28).normalize();
  }

  // Orthogonalize pole direction perpendicular to A -> Target
  _bendDir.copy(_poleWorld).addScaledVector(_dirAT, -_poleWorld.dot(_dirAT));
  if (_bendDir.lengthSq() < 1e-5) {
    _bendDir.set(0, 0, 1).cross(_dirAT);
    if (_bendDir.lengthSq() < 1e-5) _bendDir.set(1, 0, 0);
  }
  _bendDir.normalize();

  // Desired world position of mid joint (elbow / knee)
  _bTarget
    .copy(_pA)
    .addScaledVector(_dirAT, L1 * cosAlpha)
    .addScaledVector(_bendDir, L1 * sinAlpha);

  // Step 1: Rotate upper bone so A->B aligns with A->bTarget
  _currDir.copy(_pB).sub(_pA).normalize();
  _wantDir.copy(_bTarget).sub(_pA).normalize();
  _deltaWorldQ.setFromUnitVectors(_currDir, _wantDir);
  rotateBoneWorld(upperBone, _deltaWorldQ);

  // Step 2: Recompute world positions and rotate lower bone so B->C aligns with B->Target
  lowerBone.getWorldPosition(_pB);
  endBone.getWorldPosition(_pC);
  _currDir.copy(_pC).sub(_pB).normalize();
  _wantDir.copy(targetWorldPos).sub(_pB);
  if (_wantDir.lengthSq() > 1e-6) {
    _wantDir.normalize();
    _deltaWorldQ.setFromUnitVectors(_currDir, _wantDir);
    rotateBoneWorld(lowerBone, _deltaWorldQ);
  }

  syncRigToCanonicalPose(adapter);
  return true;
}

/**
 * Translate character hips in world space via Pelvis IK handle.
 */
export function solveHipsIK(adapter, targetWorldPos) {
  const hips = adapter.boneMap.Hips;
  if (!hips || !adapter.restLocalPos.Hips) return false;

  adapter.container.updateMatrixWorld(true);
  const parent = hips.parent || adapter.container;
  const localTarget = targetWorldPos.clone();
  parent.worldToLocal(localTarget);
  hips.position.copy(localTarget);
  adapter.container.updateMatrixWorld(true);
  syncRigToCanonicalPose(adapter);
  return true;
}
