import { poseFromEulers, mirrorPose } from '../rig/unifiedRig.js';

/**
 * Procedural Motion-Cycle Animation Library
 * Every clip evaluates a canonical pose at normalized time `t` in [0, 1].
 * Supports In-Place anchoring, Left/Right Mirroring, and Freeze-to-Pose on any model.
 */

const TAU = Math.PI * 2;
const sin = Math.sin;
const cos = Math.cos;

export const BUILTIN_ANIMATIONS = [
  {
    id: 'anim_walk',
    name: 'Natural Walk Cycle',
    category: 'Locomotion',
    duration: 1.15,
    description: 'Balanced two-step walk cycle with counter-swinging shoulders and hip bounce.',
    evaluate(t, inPlace = true) {
      const p = t * TAU;
      const s = sin(p);
      const c = cos(p);
      const bounce = Math.abs(sin(p)) * 0.045 - 0.03;
      const travelZ = inPlace ? 0 : (t - 0.5) * 1.4;
      return poseFromEulers(
        {
          Hips: [4, -s * 9, c * 3.5],
          Spine: [3, s * 6, -c * 2.5],
          Spine1: [3, s * 7, -c * 2],
          Head: [-4, -s * 5, 0],
          LeftArm: [4, s * 28 - 4, -70],
          LeftForeArm: [0, -Math.max(10, 22 - s * 16), 0],
          RightArm: [4, s * 28 + 4, 70],
          RightForeArm: [0, Math.max(10, 22 + s * 16), 0],
          LeftUpLeg: [s * 30 - 4, 0, 2],
          LeftLeg: [Math.max(4, (1 - c) * 28 + (s > 0 ? 12 : 0)), 0, 0],
          LeftFoot: [c * 14, 0, 0],
          RightUpLeg: [-s * 30 - 4, 0, -2],
          RightLeg: [Math.max(4, (1 + c) * 28 + (s < 0 ? 12 : 0)), 0, 0],
          RightFoot: [-c * 14, 0, 0],
        },
        [0, bounce, travelZ]
      );
    },
  },
  {
    id: 'anim_run',
    name: 'Athletic Sprint Run',
    category: 'Locomotion',
    duration: 0.72,
    description: 'High-energy forward-leaning run cycle — pause at mid-stride for dynamic action art.',
    evaluate(t, inPlace = true) {
      const p = t * TAU;
      const s = sin(p);
      const c = cos(p);
      const bounce = Math.abs(sin(p)) * 0.095 - 0.09;
      const travelZ = inPlace ? 0 : (t - 0.5) * 2.6;
      return poseFromEulers(
        {
          Hips: [16, -s * 16, c * 5],
          Spine: [10, s * 11, -c * 3],
          Spine1: [10, s * 14, -c * 3],
          Neck: [-10, -s * 6, 0],
          Head: [-14, -s * 6, 0],
          LeftArm: [12, s * 52 - 6, -54],
          LeftForeArm: [0, -(84 + s * 22), 0],
          RightArm: [12, s * 52 + 6, 54],
          RightForeArm: [0, 84 - s * 22, 0],
          LeftUpLeg: [s * 54 - 14, 0, 3],
          LeftLeg: [Math.max(10, (1 - c) * 52 + 12), 0, 0],
          LeftFoot: [c * 24, 0, 0],
          RightUpLeg: [-s * 54 - 14, 0, -3],
          RightLeg: [Math.max(10, (1 + c) * 52 + 12), 0, 0],
          RightFoot: [-c * 24, 0, 0],
        },
        [0, bounce, travelZ]
      );
    },
  },
  {
    id: 'anim_jump',
    name: 'Action Leap & Land',
    category: 'Dynamic',
    duration: 1.25,
    description: 'Anticipation crouch, explosive mid-air peak, and superhero landing.',
    evaluate(t, inPlace = true) {
      // 0..0.25 crouch, 0.25..0.75 airborne arc, 0.75..1.0 land
      let hipY = 0;
      let kneeL = 12;
      let kneeR = 12;
      let thighL = -10;
      let thighR = -10;
      let spineX = 6;
      let armZ = -60;
      let armY = -20;

      if (t < 0.25) {
        const k = sin((t / 0.25) * (Math.PI / 2));
        hipY = -0.34 * k;
        thighL = -10 - 82 * k;
        thighR = -10 - 82 * k;
        kneeL = 12 + 98 * k;
        kneeR = 12 + 98 * k;
        spineX = 6 + 22 * k;
        armZ = -60 + 25 * k;
        armY = -20 + 55 * k;
      } else if (t < 0.75) {
        const u = (t - 0.25) / 0.5;
        const arc = sin(u * Math.PI);
        hipY = -0.34 * (1 - arc) + 0.48 * arc;
        thighL = -84 * arc - 14;
        thighR = 26 * arc - 14;
        kneeL = 96 * arc + 14;
        kneeR = 54 * arc + 14;
        spineX = -10 * arc + 8;
        armZ = -48 + 86 * arc;
        armY = -28 * arc;
      } else {
        const u = (t - 0.75) / 0.25;
        const k = sin(u * Math.PI);
        hipY = -0.36 * k;
        thighL = -12 - 86 * k;
        thighR = -12 - 76 * k;
        kneeL = 14 + 102 * k;
        kneeR = 14 + 92 * k;
        spineX = 8 + 22 * k;
        armZ = -58 + 20 * k;
        armY = -10 - 25 * k;
      }

      const travelZ = inPlace ? 0 : (t - 0.5) * 1.6;
      return poseFromEulers(
        {
          Hips: [spineX * 0.45, 8 * sin(t * TAU), 0],
          Spine: [spineX * 0.45, 0, 0],
          Spine1: [spineX * 0.35, 0, 0],
          Head: [-spineX * 0.5, 0, 0],
          LeftArm: [0, armY, armZ],
          LeftForeArm: [0, -52, 0],
          RightArm: [0, -armY, -armZ],
          RightForeArm: [0, 52, 0],
          LeftUpLeg: [thighL, 8, 10],
          LeftLeg: [kneeL, 0, 0],
          LeftFoot: [hipY > 0.1 ? 30 : -8, 0, 0],
          RightUpLeg: [thighR, -8, -10],
          RightLeg: [kneeR, 0, 0],
          RightFoot: [hipY > 0.1 ? 34 : -8, 0, 0],
        },
        [0, hipY, travelZ]
      );
    },
  },
  {
    id: 'anim_punch_combo',
    name: 'Jab-Cross Boxing Combo',
    category: 'Combat',
    duration: 1.2,
    description: 'Left jab into full-hip-rotation right cross — great for foreshortened fist references.',
    evaluate(t, inPlace = true) {
      const jab = Math.max(0, sin(t * TAU));
      const cross = Math.max(0, -sin(t * TAU));
      const twist = (jab - cross * 1.35) * 28;
      const stepZ = inPlace ? 0 : cross * 0.25;
      return poseFromEulers(
        {
          Hips: [10, 22 + twist * 0.8, 0],
          Spine: [8, -8 + twist * 0.5, 0],
          Spine1: [10, -10 + twist * 0.6, 0],
          Head: [-10, -(22 + twist * 1.4), 0],
          LeftArm: [12 * (1 - jab), -58 - jab * 28, -46 + jab * 46],
          LeftForeArm: [18 * (1 - jab), -(118 - jab * 106), 0],
          RightArm: [10 * (1 - cross), 54 + cross * 32, 52 - cross * 48],
          RightForeArm: [20 * (1 - cross), 120 - cross * 108, 0],
          LeftUpLeg: [-36 - cross * 12, 12, 10],
          LeftLeg: [42 + cross * 12, 0, 0],
          RightUpLeg: [16 + cross * 16, -22, -14],
          RightLeg: [26 - cross * 10, 0, 0],
        },
        [0, -0.14 - cross * 0.04, stepZ]
      );
    },
  },
  {
    id: 'anim_roundhouse_kick',
    name: 'Roundhouse Kick',
    category: 'Combat',
    duration: 1.1,
    description: 'Chamber, full-extension high kick, and chamber recovery.',
    evaluate(t) {
      const k = Math.pow(Math.max(0, sin(t * Math.PI)), 1.25);
      const ext = Math.pow(Math.max(0, sin(t * Math.PI)), 2.2);
      return poseFromEulers(
        {
          Hips: [-8 * k, -48 * k, 28 * k],
          Spine: [6 * k, 18 * k, -14 * k],
          Spine1: [8 * k, 20 * k, -14 * k],
          Head: [-6 * k, 22 * k, -8 * k],
          LeftArm: [10, -44 - 12 * k, -52 + 18 * k],
          LeftForeArm: [10, -102, 0],
          RightArm: [8, 38 - 64 * k, 52 - 22 * k],
          RightForeArm: [8, 92 - 20 * k, 0],
          LeftUpLeg: [-14 - 8 * k, 10, 6 - 24 * k],
          LeftLeg: [16, 0, 0],
          RightUpLeg: [-14 - 96 * k, -18 * k, -10 - 24 * k],
          RightLeg: [24 + 84 * (k - ext * 0.88), 0, 0],
          RightFoot: [38 * ext, 0, 0],
        },
        [0, -0.06, 0]
      );
    },
  },
  {
    id: 'anim_sword_slash',
    name: 'Overhead Sword Slash',
    category: 'Combat',
    duration: 1.35,
    description: 'Raise blade high overhead then cleave diagonally downward with body follow-through.',
    evaluate(t) {
      // 0..0.4 windup overhead, 0.4..0.75 cleave down, 0.75..1 return
      let raise = 0;
      let cleave = 0;
      if (t < 0.4) {
        raise = sin((t / 0.4) * (Math.PI / 2));
      } else if (t < 0.75) {
        const u = (t - 0.4) / 0.35;
        raise = cos(u * (Math.PI / 2));
        cleave = sin(u * (Math.PI / 2));
      } else {
        const u = (t - 0.75) / 0.25;
        cleave = cos(u * (Math.PI / 2));
      }

      return poseFromEulers(
        {
          Hips: [6 + cleave * 18 - raise * 8, 18 * raise - 34 * cleave, 0],
          Spine: [4 + cleave * 16 - raise * 10, 12 * raise - 16 * cleave, 0],
          Spine1: [4 + cleave * 14 - raise * 10, 14 * raise - 18 * cleave, 0],
          Head: [-10 * cleave + 8 * raise, -16 * raise + 38 * cleave, 0],
          RightArm: [-18 * raise + 24 * cleave, 46 + 26 * cleave - 18 * raise, 42 - 118 * raise + 22 * cleave],
          RightForeArm: [0, 52 + 34 * raise - 24 * cleave, 0],
          LeftArm: [-14 * raise + 20 * cleave, -52 - 22 * cleave + 16 * raise, -48 + 114 * raise - 18 * cleave],
          LeftForeArm: [0, -(54 + 34 * raise - 24 * cleave), 0],
          LeftUpLeg: [-24 - 28 * cleave, 12, 12],
          LeftLeg: [28 + 28 * cleave, 0, 0],
          RightUpLeg: [14 + 20 * cleave, -18, -14],
          RightLeg: [18 + 12 * cleave, 0, 0],
        },
        [0, -0.08 - 0.12 * cleave, 0]
      );
    },
  },
  {
    id: 'anim_idle_breathe',
    name: 'Relaxed Breathing Idle',
    category: 'Casual',
    duration: 2.6,
    description: 'Subtle weight shift, ribcage breathing, and relaxed arm sway.',
    evaluate(t) {
      const p = t * TAU;
      const b = sin(p);
      const sway = sin(p * 0.5);
      return poseFromEulers(
        {
          Hips: [0, 4 + sway * 5, 2 + sway * 3],
          Spine: [2 - b * 2, -2 - sway * 3, -2 - sway * 2],
          Spine1: [2 - b * 3, -2, -1],
          Head: [3 + b * 2, -4 + sway * 4, 2],
          LeftShoulder: [0, 0, -4 + b * 3],
          RightShoulder: [0, 0, 4 - b * 3],
          LeftArm: [8, -10 + b * 3, -74 + b * 2.5],
          LeftForeArm: [0, -20 + b * 4, 0],
          RightArm: [6, 10 - b * 3, 74 - b * 2.5],
          RightForeArm: [0, 22 - b * 4, 0],
          LeftUpLeg: [-4, 8, 5],
          LeftLeg: [8, 0, 0],
          RightUpLeg: [4, -10, -6],
          RightLeg: [4, 0, 0],
        },
        [sway * 0.015, -0.01, 0]
      );
    },
  },
  {
    id: 'anim_hover',
    name: 'Heroic Levitation',
    category: 'Dynamic',
    duration: 2.2,
    description: 'Weightless floating loop for fantasy, sci-fi, and anime flight scenes.',
    evaluate(t) {
      const p = t * TAU;
      const f = sin(p);
      const c = cos(p);
      return poseFromEulers(
        {
          Hips: [-16 + f * 4, 8 + c * 4, 4],
          Spine: [-8 - f * 3, -4, -3],
          Spine1: [-10 - f * 3, -4, -2],
          Head: [18 + f * 4, -6, 3],
          LeftArm: [12, 16 + c * 6, -40 + f * 8],
          LeftForeArm: [0, -28 + f * 6, 0],
          RightArm: [14, -14 - c * 6, 34 - f * 8],
          RightForeArm: [0, 40 - f * 6, 0],
          LeftUpLeg: [-50 + f * 7, 12, 8],
          LeftLeg: [74 - f * 8, 0, 0],
          LeftFoot: [42, 0, 0],
          RightUpLeg: [14 - f * 5, -8, -6],
          RightLeg: [24 + f * 6, 0, 0],
          RightFoot: [48, 0, 0],
        },
        [0, 0.42 + f * 0.09, 0]
      );
    },
  },
];

export function evaluateAnimationClip(clipId, normalizedTime, { inPlace = true, mirror = false } = {}) {
  const clip = BUILTIN_ANIMATIONS.find((a) => a.id === clipId);
  if (!clip) return null;
  const wrapped = ((normalizedTime % 1) + 1) % 1;
  const pose = clip.evaluate(wrapped, inPlace);
  return mirror ? mirrorPose(pose) : pose;
}
