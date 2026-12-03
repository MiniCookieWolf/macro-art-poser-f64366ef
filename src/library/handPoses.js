import * as THREE from 'three';

/**
 * Dedicated Left/Right Hand Gesture Preset Library
 * Authored for Left Hand (where curling fingers into palm = negative Z rotation).
 * Automatically mirrored when applied to Right Hand via unifiedRig.applyHandPoseToCanonical().
 */

function makeHandPreset(id, name, desc, fingerCurlMap) {
  const bones = {};
  const e = new THREE.Euler(0, 0, 0, 'XYZ');
  const q = new THREE.Quaternion();

  const fingers = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
  for (const f of fingers) {
    const spec = fingerCurlMap[f] || [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    for (let i = 0; i < 3; i++) {
      const deg = spec[i] || [0, 0, 0];
      e.set(
        THREE.MathUtils.degToRad(deg[0]),
        THREE.MathUtils.degToRad(deg[1]),
        THREE.MathUtils.degToRad(deg[2]),
        'XYZ'
      );
      q.setFromEuler(e);
      bones[`Hand${f}${i + 1}`] = [q.x, q.y, q.z, q.w];
    }
  }
  return { id, name, desc, side: 'Left', bones };
}

export const HAND_POSE_PRESETS = [
  makeHandPreset('hand_relaxed', 'Relaxed', 'Natural resting finger curl', {
    Thumb: [[0, -18, -14], [0, 0, -18], [0, 0, -16]],
    Index: [[0, 4, -22], [0, 0, -26], [0, 0, -18]],
    Middle: [[0, 0, -28], [0, 0, -32], [0, 0, -22]],
    Ring: [[0, -4, -34], [0, 0, -38], [0, 0, -24]],
    Pinky: [[0, -8, -40], [0, 0, -42], [0, 0, -28]],
  }),
  makeHandPreset('hand_open', 'Open Spread', 'Wide stretched fingers', {
    Thumb: [[0, -35, 8], [0, 0, 4], [0, 0, 0]],
    Index: [[0, -14, 4], [0, 0, 0], [0, 0, 0]],
    Middle: [[0, 0, 4], [0, 0, 0], [0, 0, 0]],
    Ring: [[0, 12, 4], [0, 0, 0], [0, 0, 0]],
    Pinky: [[0, 22, 4], [0, 0, 0], [0, 0, 0]],
  }),
  makeHandPreset('hand_fist', 'Tight Fist', 'Closed punch grip', {
    Thumb: [[26, 20, -42], [0, 0, -52], [0, 0, -44]],
    Index: [[0, 0, -88], [0, 0, -96], [0, 0, -68]],
    Middle: [[0, 0, -90], [0, 0, -98], [0, 0, -70]],
    Ring: [[0, 0, -90], [0, 0, -96], [0, 0, -68]],
    Pinky: [[0, 0, -88], [0, 0, -92], [0, 0, -66]],
  }),
  makeHandPreset('hand_point', 'Pointing', 'Index extended, others curled', {
    Thumb: [[18, 12, -32], [0, 0, -40], [0, 0, -24]],
    Index: [[0, 0, 0], [0, 0, 0], [0, 0, 0]],
    Middle: [[0, 0, -84], [0, 0, -92], [0, 0, -60]],
    Ring: [[0, 0, -88], [0, 0, -94], [0, 0, -62]],
    Pinky: [[0, 0, -88], [0, 0, -90], [0, 0, -62]],
  }),
  makeHandPreset('hand_peace', 'Peace / V-Sign', 'Index & middle extended in V', {
    Thumb: [[20, 14, -36], [0, 0, -44], [0, 0, -32]],
    Index: [[0, -14, 2], [0, 0, 0], [0, 0, 0]],
    Middle: [[0, 12, 2], [0, 0, 0], [0, 0, 0]],
    Ring: [[0, 0, -86], [0, 0, -92], [0, 0, -62]],
    Pinky: [[0, 0, -88], [0, 0, -90], [0, 0, -62]],
  }),
  makeHandPreset('hand_sword_grip', 'Sword / Staff Grip', 'Hollow cylindrical weapon grip', {
    Thumb: [[18, 8, -32], [0, 0, -38], [0, 0, -30]],
    Index: [[0, 0, -64], [0, 0, -72], [0, 0, -48]],
    Middle: [[0, 0, -66], [0, 0, -74], [0, 0, -50]],
    Ring: [[0, 0, -68], [0, 0, -74], [0, 0, -50]],
    Pinky: [[0, 0, -70], [0, 0, -72], [0, 0, -48]],
  }),
  makeHandPreset('hand_pistol_grip', 'Pistol / Trigger', 'Index ready on trigger', {
    Thumb: [[10, -6, -18], [0, 0, -20], [0, 0, -14]],
    Index: [[0, 0, -18], [0, 0, -38], [0, 0, -28]],
    Middle: [[0, 0, -72], [0, 0, -80], [0, 0, -52]],
    Ring: [[0, 0, -76], [0, 0, -82], [0, 0, -54]],
    Pinky: [[0, 0, -78], [0, 0, -80], [0, 0, -52]],
  }),
  makeHandPreset('hand_pinch', 'Pinch / Hold Pen', 'Thumb & index meeting cleanly', {
    Thumb: [[14, 10, -28], [0, 0, -28], [0, 0, -22]],
    Index: [[0, -6, -42], [0, 0, -46], [0, 0, -28]],
    Middle: [[0, 0, -54], [0, 0, -58], [0, 0, -32]],
    Ring: [[0, 0, -66], [0, 0, -70], [0, 0, -44]],
    Pinky: [[0, 0, -74], [0, 0, -76], [0, 0, -48]],
  }),
  makeHandPreset('hand_thumbs_up', 'Thumbs Up', 'Thumb raised, fingers closed', {
    Thumb: [[-10, -28, 22], [0, 0, 8], [0, 0, 4]],
    Index: [[0, 0, -86], [0, 0, -94], [0, 0, -66]],
    Middle: [[0, 0, -88], [0, 0, -96], [0, 0, -68]],
    Ring: [[0, 0, -88], [0, 0, -94], [0, 0, -66]],
    Pinky: [[0, 0, -86], [0, 0, -90], [0, 0, -64]],
  }),
  makeHandPreset('hand_claw', 'Claw / Spell Cast', 'Tense curved energy fingers', {
    Thumb: [[10, -22, -16], [0, 0, -34], [0, 0, -34]],
    Index: [[0, -12, -18], [0, 0, -52], [0, 0, -46]],
    Middle: [[0, 0, -22], [0, 0, -58], [0, 0, -48]],
    Ring: [[0, 10, -24], [0, 0, -56], [0, 0, -46]],
    Pinky: [[0, 18, -22], [0, 0, -52], [0, 0, -44]],
  }),
  makeHandPreset('hand_ok', 'OK / Delicate', 'Thumb & index circle, others open', {
    Thumb: [[18, 12, -32], [0, 0, -38], [0, 0, -30]],
    Index: [[0, -8, -48], [0, 0, -64], [0, 0, -46]],
    Middle: [[0, 4, -8], [0, 0, -8], [0, 0, -6]],
    Ring: [[0, 10, -12], [0, 0, -10], [0, 0, -8]],
    Pinky: [[0, 16, -14], [0, 0, -12], [0, 0, -8]],
  }),
  makeHandPreset('hand_flat', 'Flat Chop', 'Straight flat hand blade', {
    Thumb: [[0, 4, -10], [0, 0, -6], [0, 0, -4]],
    Index: [[0, 2, 0], [0, 0, 0], [0, 0, 0]],
    Middle: [[0, 0, 0], [0, 0, 0], [0, 0, 0]],
    Ring: [[0, -2, 0], [0, 0, 0], [0, 0, 0]],
    Pinky: [[0, -4, 0], [0, 0, 0], [0, 0, 0]],
  }),
];
