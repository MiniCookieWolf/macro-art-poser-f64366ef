import * as THREE from 'three';
import { MACRO_POSES } from './macroPoses.js';
import { BUILTIN_POSES } from './builtinPoses.js';

/**
 * Premade Macro (Giant) & Micro (Tiny) Scenes + Standard Studio Scenes Library
 *
 * Researched across classic macro/micro art traditions:
 * - Studio Ghibli / The Borrowers / Arrietty (everyday objects as terrain)
 * - Tatsuya Tanaka Miniature Calendar & David Gilliver Miniature Worlds (food & desk dioramas)
 * - The Iron Giant / The BFG / Gentle Giant Companion art (palm lifts, shoulder rides, forest giants)
 * - Gulliver's Travels (sleeping giant landscape & tinies exploring giants)
 * - Playful Macro/Micro interactions (finger boops, hand elevators, foot swings, tabletop play, furry giant yawns)
 * - Shadow of the Colossus / Kaiju / 50-Foot Retro Sci-Fi (monumental scale & atmospheric haze)
 *
 * Every scene accepts optional reference model overrides via `opts`:
 *   opts.giantModel  ('default' | procedural presetId | 'open:<id>')
 *   opts.tinyModel   ('default' | procedural presetId | 'open:<id>')
 *   opts.spawnModel  async (role, fallbackPreset, spawnOpts) => modelItem
 */

const getMacro = (id) => MACRO_POSES.find((p) => p.id === id)?.pose;
const getPose = (id) => BUILTIN_POSES.find((p) => p.id === id)?.pose;

export const MACRO_SCENE_CATEGORIES = [
  'All',
  'Exploring Macros',
  'Playing with Tinies',
  'Hungry Giant',
  'Gentle & Companion',
  'Micro Adventures',
  'Resting & Slice-of-Life',
  'Towering & Looming',
  'Kaiju & Mythic',
];

function shouldApplyColorTint(modelItem, roleOverride) {
  if (!modelItem || modelItem.isExternal) return false;
  // Preserve multi-color palettes of furry/anthro presets unless default mannequin
  if (modelItem.presetId?.startsWith('anthro_')) return false;
  if (roleOverride && roleOverride !== 'default') return false;
  return true;
}

async function spawnGiantFigure(
  engine,
  opts = {},
  {
    preset = 'mannequin',
    name = 'Giant',
    position = [0, 0, 0],
    rotationY = 0,
    scale = 1,
    pose = null,
    mouthOpen = null,
    color = null,
    select = true,
  } = {}
) {
  let giant;
  if (typeof opts.spawnModel === 'function') {
    giant = await opts.spawnModel('giant', preset, {
      position,
      pose,
      select,
      recordHistory: false,
    });
  } else {
    const chosen = opts.giantModel && opts.giantModel !== 'default' ? opts.giantModel : preset;
    giant = engine.addProceduralModel(chosen, {
      position,
      pose,
      select,
      recordHistory: false,
    });
  }
  giant.name = name;
  if (scale !== 1) giant.object3D.scale.setScalar(scale);
  if (rotationY) giant.object3D.rotation.y = rotationY;
  if (color && shouldApplyColorTint(giant, opts.giantModel)) {
    engine.setItemColor(giant.id, color);
  }
  const targetMouth =
    typeof mouthOpen === 'number'
      ? mouthOpen
      : typeof pose?.mouthOpen === 'number'
        ? pose.mouthOpen
        : null;
  if (typeof targetMouth === 'number') {
    engine.setModelMouthOpen(giant.id, targetMouth, false);
  }
  return giant;
}

async function addTinyFigure(
  engine,
  opts = {},
  {
    preset = 'mannequin',
    name = 'Tiny Explorer',
    position = [0, 0, 0],
    rotationY = 0,
    scale = 0.095,
    poseId = 'pose_relaxed_stand',
    color = '#38bdf8',
  } = {}
) {
  const pose = getPose(poseId);
  let tiny;
  if (typeof opts.spawnModel === 'function') {
    tiny = await opts.spawnModel('tiny', preset, {
      position,
      pose,
      select: false,
      recordHistory: false,
    });
  } else {
    const chosen = opts.tinyModel && opts.tinyModel !== 'default' ? opts.tinyModel : preset;
    tiny = engine.addProceduralModel(chosen, {
      position,
      pose,
      select: false,
      recordHistory: false,
    });
  }
  tiny.name = name;
  tiny.object3D.scale.setScalar(scale);
  tiny.object3D.rotation.y = rotationY;
  if (color && shouldApplyColorTint(tiny, opts.tinyModel)) {
    engine.setItemColor(tiny.id, color);
  }
  return tiny;
}

function getBoneWorldPos(modelItem, boneId, offset = [0, 0, 0]) {
  modelItem.object3D.updateMatrixWorld(true);
  const bone = modelItem.rigAdapter?.boneMap?.[boneId];
  const wp = new THREE.Vector3();
  if (bone) {
    bone.getWorldPosition(wp);
  } else {
    wp.copy(modelItem.object3D.position);
  }
  return [wp.x + offset[0], wp.y + offset[1], wp.z + offset[2]];
}

function getJawMouthAnchor(modelItem, forwardDist = 0.14, upOffset = 0.01, sideOffset = 0) {
  modelItem.object3D.updateMatrixWorld(true);
  const head = modelItem.rigAdapter?.boneMap?.Head || modelItem.rigAdapter?.boneMap?.Neck;
  const jaw = modelItem.rigAdapter?.boneMap?.Jaw;
  const origin = new THREE.Vector3();
  if (jaw) {
    jaw.getWorldPosition(origin);
  } else if (head) {
    head.getWorldPosition(origin);
    origin.y += 0.03;
  } else {
    origin.copy(modelItem.object3D.position);
    origin.y += 1.5;
  }
  const quat = new THREE.Quaternion();
  if (head) {
    head.getWorldQuaternion(quat);
  } else {
    modelItem.object3D.getWorldQuaternion(quat);
  }
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(quat).normalize();
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quat).normalize();
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(quat).normalize();
  origin.addScaledVector(fwd, forwardDist);
  origin.addScaledVector(up, upOffset);
  origin.addScaledVector(right, sideOffset);
  return [origin.x, origin.y, origin.z];
}

export const PREMADE_MACRO_SCENES = [
  // =========================================================================
  // EXPLORING MACROS (Tinies Climbing, Hiking & Exploring Giant Bodies)
  // =========================================================================
  {
    id: 'macro_scene_climbing_knee',
    name: 'Climbing the Giant\'s Knee & Leg',
    theme: 'Exploring Macros',
    tags: ['climb', 'knee', 'leg', 'explore', 'macro', 'tiny', 'seated', 'adventure'],
    scaleBadge: '1:20 Macro Climb',
    desc: 'Two tiny adventurers scale a seated giant\'s shin and cheer from atop their knee while the giant watches fondly.',
    camera: { pos: [0.86, 0.7, 1.58], target: [0.02, 0.76, 0.16], fov: 60 },
    optics: { focusDistance: 1.32, focusRange: 0.9, macroBlur: 0.3, fisheyeStrength: 0.04, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const chair = engine.addProp('prop_chair', { position: [0, 0, -0.14], recordHistory: false });
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'athletic_male',
        name: 'Seated Giant',
        position: [0, 0, 0.04],
        pose: getPose('pose_sit_chair'),
      });

      const rightKneePos = getBoneWorldPos(giant, 'RightLeg', [0.0, 0.06, 0.02]);
      const leftFootPos = getBoneWorldPos(giant, 'LeftFoot', [0.08, 0.0, 0.14]);
      const climberTop = await addTinyFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Knee Summit Tiny',
        position: rightKneePos,
        rotationY: 0.45,
        scale: 0.095,
        poseId: 'pose_waving',
        color: '#f59e0b',
      });
      const climberBase = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Leg Climber',
        position: [leftFootPos[0], 0, leftFootPos[2]],
        rotationY: -2.4,
        scale: 0.095,
        poseId: 'pose_heroic_stance',
        color: '#38bdf8',
      });
      return [chair, giant, climberTop, climberBase];
    },
  },
  {
    id: 'macro_scene_exploring_hand',
    name: 'Exploring the Giant\'s Open Hand',
    theme: 'Exploring Macros',
    tags: ['hand', 'palm', 'fingers', 'explore', 'scoop', 'crouch', 'macro', 'tiny'],
    scaleBadge: '1:22 Hand Terrain',
    desc: 'Giant crouches low and lays an enormous open palm near the floor while tiny explorers climb aboard and inspect the fingers.',
    camera: { pos: [-0.62, 0.36, 1.18], target: [-0.14, 0.48, 0.28], fov: 62 },
    optics: { focusDistance: 0.88, focusRange: 0.68, macroBlur: 0.36, fisheyeStrength: 0.06, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Crouching Giant',
        position: [0, 0, -0.06],
        pose: getMacro('macro_scoop_ground'),
      });

      const palmPos = getBoneWorldPos(giant, 'RightHand', [-0.01, 0.03, 0.04]);
      const tiny1 = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Palm Explorer',
        position: palmPos,
        rotationY: -0.45,
        scale: 0.095,
        poseId: 'pose_hands_on_hips',
        color: '#38bdf8',
      });
      const tiny2 = await addTinyFigure(engine, opts, {
        preset: 'chibi',
        name: 'Finger Inspector',
        position: [palmPos[0] - 0.14, 0, palmPos[2] + 0.18],
        rotationY: 2.3,
        scale: 0.095,
        poseId: 'pose_waving',
        color: '#f472b6',
      });
      return [giant, tiny1, tiny2];
    },
  },
  {
    id: 'macro_scene_head_perch',
    name: 'Perched on the Giant\'s Head & Ears',
    theme: 'Exploring Macros',
    tags: ['head', 'ears', 'furry', 'fox', 'perch', 'lookout', 'explore', 'tiny', 'macro'],
    scaleBadge: '1:18 Head Lookout',
    desc: 'A tiny adventurer climbs all the way to the top of a giant furry fox\'s head for the best view in the room!',
    camera: { pos: [0.46, 1.7, 0.7], target: [0.0, 1.64, 0.04], fov: 52 },
    optics: { focusDistance: 0.72, focusRange: 0.56, macroBlur: 0.36, fisheyeStrength: 0.04, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'anthro_fox',
        name: 'Giant Fox',
        position: [0, 0, 0],
        pose: getPose('pose_relaxed_stand'),
      });

      const headPos = getBoneWorldPos(giant, 'Head', [0.0, 0.175, 0.01]);
      const tiny = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Head-Top Scout',
        position: headPos,
        rotationY: 0.25,
        scale: 0.095,
        poseId: 'pose_sit_chair',
        color: '#38bdf8',
      });
      return [giant, tiny];
    },
  },
  {
    id: 'macro_scene_sleeping_arm_hike',
    name: 'Hiking Across a Sleeping Giant\'s Arm',
    theme: 'Exploring Macros',
    tags: ['sleeping', 'arm', 'chest', 'hike', 'explore', 'trek', 'macro', 'tiny'],
    scaleBadge: '1:24 Body Trail',
    desc: 'Tiny hikers trek along a peacefully sleeping giant\'s massive outstretched arm and torso like a rolling hillside.',
    camera: { pos: [-0.82, 0.44, -0.02], target: [-0.14, 0.22, -0.42], fov: 58 },
    optics: { focusDistance: 0.78, focusRange: 0.65, macroBlur: 0.36, fisheyeStrength: 0.05, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Sleeping Giant',
        position: [0, 0, 0],
        pose: getMacro('macro_sleeping_back'),
      });

      const armPos = getBoneWorldPos(giant, 'RightForeArm', [0.0, 0.04, 0.02]);
      const chestPos = getBoneWorldPos(giant, 'Spine2', [0.0, 0.11, 0.0]);
      const hiker1 = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Arm Trail Hiker',
        position: armPos,
        rotationY: 0.95,
        scale: 0.095,
        poseId: 'pose_walk_stride',
        color: '#f59e0b',
      });
      const hiker2 = await addTinyFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Chest Lookout',
        position: chestPos,
        rotationY: -1.15,
        scale: 0.095,
        poseId: 'pose_waving',
        color: '#38bdf8',
      });
      return [giant, hiker1, hiker2];
    },
  },
  {
    id: 'macro_scene_under_desk_feet',
    name: 'Navigating Under the Giant\'s Desk & Feet',
    theme: 'Exploring Macros',
    tags: ['under desk', 'feet', 'shoes', 'chair', 'floor', 'explore', 'micro', 'macro'],
    scaleBadge: '1:26 Floor Level',
    desc: 'Worm\'s-eye expedition underneath a giant\'s study desk, weaving past colossal resting feet and chair legs.',
    camera: { pos: [0.46, 0.16, 1.24], target: [0.0, 0.28, 0.28], fov: 66 },
    optics: { focusDistance: 0.88, focusRange: 0.72, macroBlur: 0.34, fisheyeStrength: 0.08, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const chair = engine.addProp('prop_chair', { position: [0, 0, -0.14], recordHistory: false });
      const desk = engine.addProp('prop_desk', { position: [0, 0, 0.56], recordHistory: false });
      const books = engine.addProp('prop_giant_book', { position: [-0.42, 0.81, 0.52], recordHistory: false });
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'athletic_male',
        name: 'Studying Giant',
        position: [0, 0, 0.04],
        pose: getPose('pose_sit_chair'),
      });

      const footPos = getBoneWorldPos(giant, 'LeftFoot', [0.16, 0.0, 0.24]);
      const tiny1 = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Under-Desk Scout',
        position: [footPos[0], 0, footPos[2]],
        rotationY: -2.4,
        scale: 0.095,
        poseId: 'pose_walk_stride',
        color: '#38bdf8',
      });
      const tiny2 = await addTinyFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Foot-Side Explorer',
        position: [-0.26, 0, 0.58],
        rotationY: 0.85,
        scale: 0.095,
        poseId: 'pose_thinking',
        color: '#34d399',
      });
      return [chair, desk, books, giant, tiny1, tiny2];
    },
  },

  // =========================================================================
  // PLAYING WITH TINIES (Boops, Elevators, Tabletop Play, Swings, Big Yawn)
  // =========================================================================
  {
    id: 'macro_scene_finger_boop',
    name: 'Playful Giant Finger Boop',
    theme: 'Playing with Tinies',
    tags: ['boop', 'poke', 'finger', 'play', 'playful', 'kneel', 'macro', 'tiny'],
    scaleBadge: '1:24 Playful Poke',
    desc: 'Giant drops to one knee and reaches out with one colossal index finger to playfully boop their tiny friend!',
    camera: { pos: [0.58, 0.26, 1.12], target: [-0.04, 0.44, 0.34], fov: 64 },
    optics: { focusDistance: 0.82, focusRange: 0.65, macroBlur: 0.36, fisheyeStrength: 0.06, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Playful Giant',
        position: [0, 0, -0.05],
        pose: getMacro('macro_kneel_poke'),
      });

      const fingerPos = getBoneWorldPos(giant, 'RightHandIndex3', [0.02, 0, 0.1]);
      const tiny = await addTinyFigure(engine, opts, {
        preset: 'chibi',
        name: 'Booped Tiny',
        position: [fingerPos[0], 0, Math.max(0.56, fingerPos[2])],
        rotationY: Math.PI,
        scale: 0.1,
        poseId: 'pose_waving',
        color: '#f59e0b',
      });
      return [giant, tiny];
    },
  },
  {
    id: 'macro_scene_hand_elevator',
    name: 'Sky-High Hand Elevator Lift',
    theme: 'Playing with Tinies',
    tags: ['elevator', 'lift', 'high', 'hand', 'palm', 'play', 'sky', 'macro', 'tiny'],
    scaleBadge: '1:20 Sky Lift',
    desc: 'Giant raises their tiny buddy sky-high in an open palm elevator, turning the studio ceiling into a dizzying overlook!',
    camera: { pos: [0.96, 1.88, 0.92], target: [0.22, 1.72, 0.12], fov: 58 },
    optics: { focusDistance: 0.92, focusRange: 0.68, macroBlur: 0.34, fisheyeStrength: 0.05, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'athletic_male',
        name: 'Lifting Giant',
        position: [0, 0, 0],
        pose: getMacro('macro_hand_elevator'),
      });

      const palmPos = getBoneWorldPos(giant, 'LeftHand', [0.04, 0.03, 0.01]);
      const tiny = await addTinyFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Sky-High Passenger',
        position: palmPos,
        rotationY: 0.65,
        scale: 0.095,
        poseId: 'pose_heroic_stance',
        color: '#38bdf8',
      });
      return [giant, tiny];
    },
  },
  {
    id: 'macro_scene_tabletop_game',
    name: 'Giant Tabletop Miniature Play',
    theme: 'Playing with Tinies',
    tags: ['tabletop', 'game', 'play', 'coins', 'donut', 'arena', 'macro', 'tiny'],
    scaleBadge: '1:18 Tabletop Play',
    desc: 'Giant leans over a coffee table turned miniature playground while two tiny friends duel beside coin towers and books!',
    camera: { pos: [0.58, 0.78, 1.72], target: [0.0, 0.84, 0.52], fov: 62 },
    optics: { focusDistance: 1.0, focusRange: 0.74, macroBlur: 0.34, fisheyeStrength: 0.05, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const table = engine.addProp('prop_coffee_table', { position: [0, 0, 0.86], recordHistory: false });
      const coins = engine.addProp('prop_coin_stack', { position: [-0.34, 0.47, 0.82], recordHistory: false });
      const books = engine.addProp('prop_giant_book', { position: [0.42, 0.47, 0.78], recordHistory: false });
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Game-Master Giant',
        position: [0, 0, 0.02],
        pose: getMacro('macro_looming_hands_knees'),
      });

      const tiny1 = await addTinyFigure(engine, opts, {
        preset: 'athletic_male',
        name: 'Tiny Duelist A',
        position: [-0.12, 0.47, 0.92],
        rotationY: 1.45,
        scale: 0.095,
        poseId: 'pose_sword_slash',
        color: '#38bdf8',
      });
      const tiny2 = await addTinyFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Tiny Duelist B',
        position: [0.14, 0.47, 0.92],
        rotationY: -1.45,
        scale: 0.095,
        poseId: 'pose_boxing_guard',
        color: '#f472b6',
      });
      return [table, coins, books, giant, tiny1, tiny2];
    },
  },
  {
    id: 'macro_scene_foot_swing',
    name: 'Giant Foot Swing / Ankle Ride',
    theme: 'Playing with Tinies',
    tags: ['foot', 'swing', 'ankle', 'ride', 'play', 'seated', 'chair', 'macro', 'tiny'],
    scaleBadge: '1:20 Foot Ride',
    desc: 'Seated giant lifts one foot playfully off the floor to give a tiny buddy a breezy ride right atop their toes!',
    camera: { pos: [0.84, 0.56, 1.2], target: [0.06, 0.62, 0.36], fov: 58 },
    optics: { focusDistance: 1.0, focusRange: 0.74, macroBlur: 0.34, fisheyeStrength: 0.05, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const chair = engine.addProp('prop_chair', { position: [0, 0, -0.14], recordHistory: false });
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Playful Swinging Giant',
        position: [0, 0, 0.04],
        pose: getMacro('macro_foot_swing'),
      });

      const toePos = getBoneWorldPos(giant, 'LeftToeBase', [0.0, 0.032, 0.01]);
      const tiny = await addTinyFigure(engine, opts, {
        preset: 'chibi',
        name: 'Foot-Ride Tiny',
        position: toePos,
        rotationY: 0.35,
        scale: 0.095,
        poseId: 'pose_sit_chair',
        color: '#34d399',
      });
      return [chair, giant, tiny];
    },
  },
  {
    id: 'macro_scene_giant_yawn',
    name: 'Big Giant Yawn / "Say Ahh!" (Furry)',
    theme: 'Playing with Tinies',
    tags: ['furry', 'wolf', 'yawn', 'mouth', 'jaw', 'fangs', 'play', 'palm', 'macro', 'tiny'],
    scaleBadge: '1:20 Furry + Jaw',
    desc: 'Giant furry wolf opens wide in a massive yawn while holding up a tiny friend — test the Mouth Open/Close slider live!',
    camera: { pos: [0.74, 1.28, 1.32], target: [0.04, 1.16, 0.18], fov: 58 },
    optics: { focusDistance: 1.08, focusRange: 0.78, macroBlur: 0.32, fisheyeStrength: 0.05, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'anthro_wolf',
        name: 'Giant Wolf (Furry)',
        position: [0, 0, 0],
        pose: getMacro('macro_big_yawn'),
      });

      const palmPos = getBoneWorldPos(giant, 'LeftHand', [0.02, 0.03, 0.02]);
      const tiny = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Tiny Dentist / Explorer',
        position: palmPos,
        rotationY: 2.95,
        scale: 0.095,
        poseId: 'pose_hands_on_hips',
        color: '#f59e0b',
      });
      return [giant, tiny];
    },
  },

  // =========================================================================
  // HUNGRY GIANT (Giant Trying to Eat / Chomp / Spoon-Feed Tiny)
  // =========================================================================
  {
    id: 'macro_scene_dangle_over_mouth',
    name: 'Dangled Above the Giant\'s Open Mouth',
    theme: 'Hungry Giant',
    tags: ['eat', 'hungry', 'mouth', 'dangle', 'pinch', 'maw', 'bite', 'chomp', 'macro', 'tiny'],
    scaleBadge: '1:22 Bite Threat',
    desc: 'Giant tilts their head back with jaws opened wide and holds a kicking tiny right above their awaiting mouth.',
    camera: { pos: [0.56, 1.84, 0.68], target: [0.0, 1.6, -0.02], fov: 56 },
    optics: { focusDistance: 0.78, focusRange: 0.65, macroBlur: 0.28, fisheyeStrength: 0.0, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'athletic_male',
        name: 'Hungry Giant',
        position: [0, 0, 0],
        pose: getMacro('macro_dangle_above_mouth'),
        mouthOpen: 0.94,
      });

      const handPos = getBoneWorldPos(giant, 'RightHand', [0.0, -0.255, 0.015]);
      const tiny = await addTinyFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Dangled Tiny',
        position: handPos,
        rotationY: 0.65,
        scale: 0.095,
        poseId: 'pose_falling',
        color: '#f472b6',
      });
      return [giant, tiny];
    },
  },
  {
    id: 'macro_scene_bite_from_hand',
    name: 'Playful Chomp from Giant\'s Fingers (Furry)',
    theme: 'Hungry Giant',
    tags: ['eat', 'hungry', 'furry', 'wolf', 'bite', 'fangs', 'hand', 'mouth', 'chomp'],
    scaleBadge: '1:20 Furry Chomp',
    desc: 'Giant furry wolf opens wide with exposed fangs while holding a tiny explorer pinched right before their snout.',
    camera: { pos: [0.66, 1.54, 0.84], target: [0.0, 1.44, 0.16], fov: 54 },
    optics: { focusDistance: 0.76, focusRange: 0.62, macroBlur: 0.28, fisheyeStrength: 0.0, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'anthro_wolf',
        name: 'Hungry Wolf Giant',
        position: [0, 0, 0],
        pose: getMacro('macro_hand_to_mouth_bite'),
        mouthOpen: 0.94,
      });

      const handPos = getBoneWorldPos(giant, 'RightHand', [0.055, -0.02, 0.065]);
      const tiny = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Pinched Tiny',
        position: handPos,
        rotationY: -2.4,
        scale: 0.088,
        poseId: 'pose_boxing_guard',
        color: '#38bdf8',
      });
      return [giant, tiny];
    },
  },
  {
    id: 'macro_scene_spoon_scoop_eat',
    name: 'Scooped Up on a Giant Spoon',
    theme: 'Hungry Giant',
    tags: ['eat', 'spoon', 'bowl', 'soup', 'hungry', 'table', 'bite', 'chomp', 'tiny'],
    scaleBadge: '1:20 Spoon Rescue',
    desc: 'Seated giant raises a gleaming spoon toward an open mouth while a tiny rider clings inside the spoon bowl above dinner!',
    camera: { pos: [0.68, 1.28, 1.06], target: [0.02, 1.12, 0.28], fov: 54 },
    optics: { focusDistance: 0.9, focusRange: 0.72, macroBlur: 0.26, fisheyeStrength: 0.0, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const chair = engine.addProp('prop_chair', { position: [0, 0, -0.16], recordHistory: false });
      const desk = engine.addProp('prop_desk', { position: [0, 0, 0.64], recordHistory: false });
      const bowl = engine.addProp('prop_giant_bowl', { position: [0.04, 0.81, 0.5], recordHistory: false });

      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Seated Hungry Giant',
        position: [0, 0.04, 0.02],
        pose: getMacro('macro_spoon_feed_chomp'),
        mouthOpen: 0.9,
      });

      const handPos = getBoneWorldPos(giant, 'RightHand');
      const mouthArr = getJawMouthAnchor(giant, 0.17, -0.02, 0.0);
      const spoonTarget = new THREE.Vector3(mouthArr[0], mouthArr[1] - 0.02, mouthArr[2] + 0.05);
      const handleAnchor = new THREE.Vector3(handPos[0], handPos[1] - 0.042, handPos[2]);
      const spoonPos = spoonTarget.clone().lerp(handleAnchor, 0.56);

      const spoon = engine.addProp('prop_giant_spoon', {
        position: [spoonPos.x, spoonPos.y, spoonPos.z],
        recordHistory: false,
      });
      spoon.object3D.scale.setScalar(1.02);
      spoon.object3D.lookAt(spoonTarget);
      spoon.object3D.updateMatrixWorld(true);

      const scoopWorld = new THREE.Vector3(0, 0.016, 0.085);
      spoon.object3D.localToWorld(scoopWorld);

      const tiny = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Spoon Rider Tiny',
        position: [scoopWorld.x, scoopWorld.y, scoopWorld.z],
        rotationY: 1.9,
        scale: 0.09,
        poseId: 'pose_sit_huddled',
        color: '#f59e0b',
      });
      return [chair, desk, bowl, giant, spoon, tiny];
    },
  },
  {
    id: 'macro_scene_donut_snack_chomp',
    name: 'Caught on the Giant\'s Glazed Donut (Furry)',
    theme: 'Hungry Giant',
    tags: ['eat', 'donut', 'snack', 'furry', 'fox', 'table', 'hungry', 'chomp', 'sprint'],
    scaleBadge: '1:22 Snack Chase',
    desc: 'Giant furry fox swoops open-mouthed across the study desk toward a glazed donut as a tiny runner dashes off the frosting!',
    camera: { pos: [0.7, 1.24, 1.24], target: [0.04, 1.04, 0.42], fov: 56 },
    optics: { focusDistance: 0.92, focusRange: 0.72, macroBlur: 0.26, fisheyeStrength: 0.0, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const chair = engine.addProp('prop_chair', { position: [0, 0, -0.16], recordHistory: false });
      const desk = engine.addProp('prop_desk', { position: [0, 0, 0.64], recordHistory: false });
      const donut = engine.addProp('prop_donut', { position: [0.04, 0.81, 0.5], recordHistory: false });
      donut.object3D.scale.setScalar(1.05);

      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'anthro_fox',
        name: 'Snack-Hunting Fox',
        position: [0, 0.04, 0.0],
        pose: getMacro('macro_table_lean_chomp'),
        mouthOpen: 0.94,
      });

      const tiny = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Frosting Sprinter',
        position: [0.08, 0.942, 0.63],
        rotationY: 0.35,
        scale: 0.095,
        poseId: 'pose_sprint_run',
        color: '#38bdf8',
      });
      return [chair, desk, donut, giant, tiny];
    },
  },
  {
    id: 'macro_scene_dragon_jaws_ambush',
    name: 'Giant Dragon Looming with Open Jaws (Tiny POV)',
    theme: 'Hungry Giant',
    tags: ['eat', 'dragon', 'jaws', 'furry', 'scalie', 'kaiju', 'bite', 'ambush', 'tiny pov'],
    scaleBadge: '1:28 Jaws POV',
    desc: 'Street-level Tiny POV looking straight into a giant dragon\'s roaring, fanged jaws swooping down to floor height!',
    camera: { pos: [0.58, 0.3, 1.78], target: [0.02, 0.58, 0.24], fov: 66 },
    optics: { focusDistance: 1.05, focusRange: 0.78, macroBlur: 0.22, fisheyeStrength: 0.0, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'anthro_dragon',
        name: 'Hungry Dragon Giant',
        position: [0, 0, 0],
        scale: 1.25,
        pose: getMacro('macro_floor_lunge_chomp'),
        mouthOpen: 0.96,
      });

      const jawPos = getJawMouthAnchor(giant, 0.34, -0.1, 0.02);
      const tiny = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Escaping Tiny',
        position: [jawPos[0] + 0.02, 0, Math.max(0.76, jawPos[2] + 0.14)],
        rotationY: 0.18,
        scale: 0.09,
        poseId: 'pose_sprint_run',
        color: '#f59e0b',
      });
      return [giant, tiny];
    },
  },
  {
    id: 'macro_scene_mug_sip_escape',
    name: 'Trapped on the Giant\'s Coffee Mug Rim',
    theme: 'Hungry Giant',
    tags: ['eat', 'drink', 'mug', 'coffee', 'cup', 'sip', 'mouth', 'table', 'hungry'],
    scaleBadge: '1:20 Mug Perch',
    desc: 'Giant lifts a steaming coffee mug toward an open mouth while a tiny friend waves frantically from the ceramic rim!',
    camera: { pos: [0.66, 1.34, 1.12], target: [0.02, 1.16, 0.24], fov: 56 },
    optics: { focusDistance: 0.9, focusRange: 0.72, macroBlur: 0.26, fisheyeStrength: 0.0, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const chair = engine.addProp('prop_chair', { position: [0, 0, -0.16], recordHistory: false });
      const desk = engine.addProp('prop_desk', { position: [0, 0, 0.64], recordHistory: false });

      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'athletic_male',
        name: 'Coffee-Break Giant',
        position: [0, 0.04, 0.02],
        pose: getMacro('macro_spoon_feed_chomp'),
        mouthOpen: 0.88,
      });

      const handPos = getBoneWorldPos(giant, 'RightHand');
      const mug = engine.addProp('prop_giant_mug', {
        position: [handPos[0] - 0.01, handPos[1] - 0.072, handPos[2] + 0.02],
        recordHistory: false,
      });
      mug.object3D.scale.setScalar(1.04);
      mug.object3D.rotation.set(-0.14, 0.24, 0.14);
      mug.object3D.updateMatrixWorld(true);

      const rimWorld = new THREE.Vector3(0.045, 0.14, 0.045);
      mug.object3D.localToWorld(rimWorld);

      const tiny = await addTinyFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Mug-Rim Tiny',
        position: [rimWorld.x, rimWorld.y, rimWorld.z],
        rotationY: 0.72,
        scale: 0.088,
        poseId: 'pose_waving',
        color: '#f472b6',
      });
      return [chair, desk, giant, mug, tiny];
    },
  },
  {
    id: 'macro_scene_prying_open_jaws',
    name: 'Holding Back the Giant\'s Jaws (Furry)',
    theme: 'Hungry Giant',
    tags: ['eat', 'jaws', 'furry', 'wolf', 'mouth', 'teeth', 'fangs', 'escape', 'hungry'],
    scaleBadge: '1:18 Jaw Standoff',
    desc: 'Giant wolf opens wide over a tiny hero planted right in front of the tongue and fangs, bracing back against the chomp!',
    camera: { pos: [0.68, 1.3, 0.74], target: [0.02, 1.24, 0.3], fov: 48 },
    optics: { focusDistance: 0.78, focusRange: 0.64, macroBlur: 0.26, fisheyeStrength: 0.0, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'anthro_wolf',
        name: 'Snapping Wolf Giant',
        position: [0, 0, 0],
        pose: getMacro('macro_big_yawn'),
        mouthOpen: 0.96,
      });

      const jawPos = getJawMouthAnchor(giant, 0.195, -0.056, 0.015);
      const tiny = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Jaw-Bracing Hero',
        position: jawPos,
        rotationY: 2.85,
        scale: 0.064,
        poseId: 'pose_spell_cast',
        color: '#38bdf8',
      });
      return [giant, tiny];
    },
  },

  // =========================================================================
  // GENTLE & COMPANION (Iron Giant, BFG, Shoulder Ride, Palm Cradle)
  // =========================================================================
  {
    id: 'macro_scene_shoulder_ride',
    name: 'Shoulder Companion Ride',
    theme: 'Gentle & Companion',
    tags: ['shoulder', 'ride', 'companion', 'gentle', 'friend', 'tiny', 'giant', 'perch'],
    scaleBadge: '1:18 Companion',
    desc: 'Tiny companion perched happily on a gentle giant\'s shoulder as the giant turns to chat eye-to-eye.',
    camera: { pos: [0.64, 1.56, 0.56], target: [0.06, 1.56, 0.04], fov: 56 },
    optics: { focusDistance: 0.56, focusRange: 0.5, macroBlur: 0.48, fisheyeStrength: 0.06, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Gentle Giant',
        position: [0, 0, 0],
        pose: getMacro('macro_shoulder_perch'),
      });

      const perchPos = getBoneWorldPos(giant, 'LeftArm', [0.02, 0.055, 0.02]);
      const tiny = await addTinyFigure(engine, opts, {
        preset: 'chibi',
        name: 'Shoulder Rider',
        position: perchPos,
        rotationY: -1.15,
        scale: 0.105,
        poseId: 'pose_sit_chair',
        color: '#38bdf8',
      });
      return [giant, tiny];
    },
  },
  {
    id: 'macro_scene_palm_cradle',
    name: 'Gentle Palm Lift (Iron Giant Tribute)',
    theme: 'Gentle & Companion',
    tags: ['palm', 'hand', 'iron giant', 'gentle', 'lift', 'talking', 'tiny', 'friend'],
    scaleBadge: '1:20 Hand-Held',
    desc: 'Iconic gentle-giant moment: a tiny adventurer stands waving in a giant\'s open cupped palm at chest level.',
    camera: { pos: [0.62, 1.22, 1.02], target: [0.04, 1.28, 0.14], fov: 58 },
    optics: { focusDistance: 0.86, focusRange: 0.62, macroBlur: 0.36, fisheyeStrength: 0.06, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'blocky',
        name: 'Friendly Iron Giant',
        position: [0, 0, 0],
        pose: getMacro('macro_open_palm_gaze'),
        color: '#94a3b8',
      });

      const palmPos = getBoneWorldPos(giant, 'LeftHand', [0.0, 0.025, 0.02]);
      const tiny = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Tiny Friend',
        position: palmPos,
        rotationY: 2.85,
        scale: 0.095,
        poseId: 'pose_waving',
        color: '#f59e0b',
      });
      return [giant, tiny];
    },
  },
  {
    id: 'macro_scene_protective_cradle',
    name: 'Two-Hand Protective Shelter',
    theme: 'Gentle & Companion',
    tags: ['cradle', 'both hands', 'protect', 'cozy', 'gentle', 'macro', 'cupped'],
    scaleBadge: '1:22 Cozy Macro',
    desc: 'Giant cups both hands together near their chest to shelter a tiny traveler seated warmly inside.',
    camera: { pos: [0.08, 1.24, 0.98], target: [0.0, 1.26, 0.12], fov: 58 },
    optics: { focusDistance: 0.78, focusRange: 0.58, macroBlur: 0.38, fisheyeStrength: 0.06, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Cradling Giant',
        position: [0, 0, 0],
        pose: getMacro('macro_two_hand_cradle'),
      });

      const lPos = getBoneWorldPos(giant, 'LeftHand');
      const rPos = getBoneWorldPos(giant, 'RightHand');
      const midPos = [(lPos[0] + rPos[0]) * 0.5, Math.min(lPos[1], rPos[1]) + 0.02, (lPos[2] + rPos[2]) * 0.5 + 0.02];
      const tiny = await addTinyFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Sheltered Tiny',
        position: midPos,
        rotationY: Math.PI,
        scale: 0.09,
        poseId: 'pose_sit_crossed',
        color: '#34d399',
      });
      return [giant, tiny];
    },
  },
  {
    id: 'macro_scene_forest_giant',
    name: 'Forest Giant & Tiny Hiker',
    theme: 'Gentle & Companion',
    tags: ['forest', 'trees', 'woodland', 'hiker', 'kneel', 'poke', 'iron giant', 'nature'],
    scaleBadge: '1:45 Woodland',
    desc: 'Among towering pines, a quiet woodland giant drops to one knee to greet a tiny forest hiker.',
    camera: { pos: [0.42, 0.16, 1.38], target: [-0.02, 0.62, 0.12], fov: 70 },
    optics: { focusDistance: 1.05, focusRange: 0.92, macroBlur: 0.28, fisheyeStrength: 0.1, scaleHaze: 0.14 },
    async build(engine, opts = {}) {
      const t1 = engine.addProp('prop_tree_giant', { position: [-1.15, 0, -0.55], recordHistory: false });
      t1.object3D.scale.setScalar(1.35);
      const t2 = engine.addProp('prop_tree_giant', { position: [1.18, 0, -0.42], recordHistory: false });
      t2.object3D.scale.setScalar(1.15);
      const t3 = engine.addProp('prop_tree_giant', { position: [-0.72, 0, -1.25], recordHistory: false });
      t3.object3D.scale.setScalar(1.55);
      const t4 = engine.addProp('prop_tree_giant', { position: [0.82, 0, 0.68], recordHistory: false });
      t4.object3D.scale.setScalar(0.88);

      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'athletic_male',
        name: 'Woodland Giant',
        position: [0, 0, -0.05],
        pose: getMacro('macro_kneel_poke'),
        color: '#cbd5e1',
      });

      const tiny = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Tiny Hiker',
        position: [0.06, 0, 0.72],
        rotationY: Math.PI,
        scale: 0.1,
        poseId: 'pose_waving',
        color: '#f59e0b',
      });
      return [t1, t2, t3, t4, giant, tiny];
    },
  },
  {
    id: 'macro_scene_pickup_face',
    name: 'Picked Up to Giant\'s Face',
    theme: 'Gentle & Companion',
    tags: ['pickup', 'face', 'curious', 'hand', 'pinch', 'close-up', 'macro'],
    scaleBadge: '1:30 Hand-Sized',
    desc: 'Close-up macro lens POV from the giant\'s fingertips looking directly into their looming curious face!',
    camera: { pos: [-0.34, 1.46, 0.9], target: [-0.04, 1.46, 0.08], fov: 56 },
    optics: { focusDistance: 0.72, focusRange: 0.56, macroBlur: 0.4, fisheyeStrength: 0.08, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Curious Giant',
        position: [0, 0, 0],
        pose: getMacro('macro_pickup_to_face'),
      });
      const handPos = getBoneWorldPos(giant, 'RightHand', [0.02, -0.04, 0.04]);
      const tiny = await addTinyFigure(engine, opts, {
        preset: 'chibi',
        name: 'Picked-Up Tiny',
        position: handPos,
        rotationY: 2.6,
        scale: 0.09,
        poseId: 'pose_waving',
        color: '#38bdf8',
      });
      return [giant, tiny];
    },
  },
  {
    id: 'macro_scene_stomach_watching',
    name: 'Curious Giant Watching Floor Viewer',
    theme: 'Gentle & Companion',
    tags: ['stomach', 'elbows', 'floor', 'watching', 'curious', 'eye to eye', 'close-up'],
    scaleBadge: '1:30 Close-Up',
    desc: 'Giant lying on stomach propped on elbows, gazing intensely eye-to-eye with a tiny floor visitor.',
    camera: { pos: [0.14, 0.16, 1.42], target: [0.0, 0.34, 0.3], fov: 62 },
    optics: { focusDistance: 0.85, focusRange: 0.68, macroBlur: 0.38, fisheyeStrength: 0.08, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Curious Giant',
        position: [0, 0, 0],
        pose: getMacro('macro_stomach_chin_rest'),
      });
      const tiny = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Tiny Visitor',
        position: [-0.04, 0, 1.02],
        rotationY: Math.PI,
        scale: 0.095,
        poseId: 'pose_hands_on_hips',
        color: '#38bdf8',
      });
      return [giant, tiny];
    },
  },

  // =========================================================================
  // MICRO ADVENTURES (Borrowers / Arrietty, Tatsuya Tanaka, Everyday Objects)
  // =========================================================================
  {
    id: 'macro_scene_borrower_desk',
    name: 'Borrower Desk Expedition (Arrietty Style)',
    theme: 'Micro Adventures',
    tags: ['borrowers', 'arrietty', 'desk', 'laptop', 'pencil', 'books', 'mug', 'coins', 'micro', 'tiny'],
    scaleBadge: '1:16 Borrowers',
    desc: 'Two tiny adventurers cross a pencil bridge and climb towering books beside a glowing laptop and coffee mug!',
    camera: { pos: [0.36, 0.94, 1.1], target: [-0.06, 0.94, 0.42], fov: 56 },
    optics: { focusDistance: 0.64, focusRange: 0.52, macroBlur: 0.42, fisheyeStrength: 0.04, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const desk = engine.addProp('prop_desk', { position: [0, 0, 0.52], recordHistory: false });
      const laptop = engine.addProp('prop_laptop', { position: [-0.02, 0.81, 0.3], recordHistory: false });
      laptop.object3D.rotation.y = 0.15;
      const books = engine.addProp('prop_giant_book', { position: [-0.5, 0.81, 0.56], recordHistory: false });
      const mug = engine.addProp('prop_giant_mug', { position: [0.54, 0.81, 0.44], recordHistory: false });
      const coins = engine.addProp('prop_coin_stack', { position: [0.24, 0.81, 0.68], recordHistory: false });
      const pencil = engine.addProp('prop_pencil', { position: [-0.14, 0.85, 0.64], recordHistory: false });
      pencil.object3D.rotation.set(0, -0.22, -0.18);

      const scout = await addTinyFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Borrower Scout',
        position: [-0.46, 0.93, 0.58],
        rotationY: 0.95,
        scale: 0.095,
        poseId: 'pose_heroic_stance',
        color: '#f472b6',
      });
      const climber = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Borrower Climber',
        position: [-0.06, 0.865, 0.65],
        rotationY: -0.75,
        scale: 0.095,
        poseId: 'pose_walk_stride',
        color: '#38bdf8',
      });
      engine.selectItem(scout.id);
      return [desk, laptop, books, mug, coins, pencil, scout, climber];
    },
  },
  {
    id: 'macro_scene_smartphone_stage',
    name: 'Giant Smartphone Hangout',
    theme: 'Micro Adventures',
    tags: ['smartphone', 'phone', 'screen', 'table', 'modern', 'micro', 'tiny', 'giant', 'leaning'],
    scaleBadge: '1:18 Modern Micro',
    desc: 'Tiny figure hangs out on a glowing giant smartphone screen while their giant friend leans over the coffee table!',
    camera: { pos: [0.28, 0.64, 1.58], target: [0.0, 0.82, 0.36], fov: 64 },
    optics: { focusDistance: 0.72, focusRange: 0.62, macroBlur: 0.38, fisheyeStrength: 0.06, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const table = engine.addProp('prop_coffee_table', { position: [0, 0, 0.88], recordHistory: false });
      const phone = engine.addProp('prop_smartphone', { position: [0.0, 0.47, 0.92], recordHistory: false });
      phone.object3D.rotation.y = 0.22;
      const mug = engine.addProp('prop_giant_mug', { position: [-0.42, 0.47, 0.82], recordHistory: false });

      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Curious Roommate',
        position: [0, 0, 0.05],
        pose: getMacro('macro_looming_hands_knees'),
      });

      const tiny = await addTinyFigure(engine, opts, {
        preset: 'chibi',
        name: 'Screen Lounger',
        position: [0.01, 0.491, 0.92],
        rotationY: Math.PI,
        scale: 0.095,
        poseId: 'pose_sit_crossed',
        color: '#38bdf8',
      });
      return [table, phone, mug, giant, tiny];
    },
  },
  {
    id: 'macro_scene_sneaker_climb',
    name: 'Sneaker Mountain & Squatting Giant',
    theme: 'Micro Adventures',
    tags: ['sneaker', 'shoe', 'climb', 'squat', 'floor', 'bedroom', 'micro', 'giant'],
    scaleBadge: '1:24 Floor Micro',
    desc: 'A giant sneaker towers like a cliff beside a tiny climber while the giant squats right behind to watch.',
    camera: { pos: [0.46, 0.16, 1.4], target: [-0.02, 0.48, 0.38], fov: 66 },
    optics: { focusDistance: 0.92, focusRange: 0.68, macroBlur: 0.34, fisheyeStrength: 0.1, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const sneaker = engine.addProp('prop_sneaker', { position: [-0.24, 0, 0.78], recordHistory: false });
      sneaker.object3D.rotation.y = 0.42;
      const coins = engine.addProp('prop_coin_stack', { position: [0.34, 0, 0.92], recordHistory: false });

      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'athletic_male',
        name: 'Watching Giant',
        position: [0.06, 0, -0.05],
        pose: getMacro('macro_squat_eye_level'),
      });

      const tiny = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Tiny Climber',
        position: [0.06, 0, 0.88],
        rotationY: -0.65,
        scale: 0.09,
        poseId: 'pose_heroic_stance',
        color: '#f59e0b',
      });
      return [sneaker, coins, giant, tiny];
    },
  },
  {
    id: 'macro_scene_donut_picnic',
    name: 'Tiny Pastry Picnic (Tanaka Tribute)',
    theme: 'Micro Adventures',
    tags: ['donut', 'food', 'picnic', 'tatsuya tanaka', 'miniature', 'mug', 'tabletop', 'micro', 'cozy'],
    scaleBadge: '1:18 Miniature Life',
    desc: 'Inspired by Tatsuya Tanaka\'s Miniature Calendar: two tiny friends picnic atop and beside a colossal glazed donut!',
    camera: { pos: [0.42, 0.68, 1.54], target: [-0.02, 0.56, 0.84], fov: 50 },
    optics: { focusDistance: 0.7, focusRange: 0.5, macroBlur: 0.42, fisheyeStrength: 0.0, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const table = engine.addProp('prop_coffee_table', { position: [0, 0, 0.84], recordHistory: false });
      const donut = engine.addProp('prop_donut', { position: [-0.02, 0.47, 0.82], recordHistory: false });
      donut.object3D.scale.setScalar(1.32);
      const mug = engine.addProp('prop_giant_mug', { position: [0.4, 0.47, 0.72], recordHistory: false });
      const pencil = engine.addProp('prop_pencil', { position: [-0.36, 0.47, 0.96], recordHistory: false });
      pencil.object3D.rotation.y = 0.52;

      const sitter = await addTinyFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Donut Sitter',
        position: [0.12, 0.615, 0.92],
        rotationY: 0.45,
        scale: 0.09,
        poseId: 'pose_sit_chair',
        color: '#38bdf8',
      });
      const lounger = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Picnic Lounger',
        position: [-0.28, 0.47, 1.08],
        rotationY: 0.72,
        scale: 0.09,
        poseId: 'pose_waving',
        color: '#34d399',
      });
      engine.selectItem(sitter.id);
      return [table, donut, mug, pencil, sitter, lounger];
    },
  },
  {
    id: 'macro_scene_glass_jar',
    name: 'Terrarium Glass Jar Discovery',
    theme: 'Micro Adventures',
    tags: ['jar', 'glass', 'terrarium', 'bfg', 'fairy', 'desk', 'micro', 'giant', 'discovery'],
    scaleBadge: '1:20 Fairy Jar',
    desc: 'A giant peers closely at a translucent glass terrarium jar on their desk with a tiny visitor standing inside.',
    camera: { pos: [0.38, 0.96, 1.06], target: [0.0, 1.06, 0.24], fov: 62 },
    optics: { focusDistance: 0.58, focusRange: 0.5, macroBlur: 0.38, fisheyeStrength: 0.05, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const chair = engine.addProp('prop_chair', { position: [0, 0, -0.14], recordHistory: false });
      const desk = engine.addProp('prop_desk', { position: [0, 0, 0.56], recordHistory: false });
      const jar = engine.addProp('prop_glass_jar', { position: [0.04, 0.81, 0.62], recordHistory: false });
      const books = engine.addProp('prop_giant_book', { position: [-0.46, 0.81, 0.52], recordHistory: false });

      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Curious Collector',
        position: [0, 0, 0.04],
        pose: getPose('pose_sit_chair'),
      });

      const tiny = await addTinyFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Tiny Inside Jar',
        position: [0.04, 0.825, 0.62],
        rotationY: Math.PI,
        scale: 0.095,
        poseId: 'pose_waving',
        color: '#f59e0b',
      });
      return [chair, desk, jar, books, giant, tiny];
    },
  },

  // =========================================================================
  // RESTING & SLICE-OF-LIFE (Gulliver, Bedroom, Couch, Study Desk, Park Bench)
  // =========================================================================
  {
    id: 'macro_scene_sleeping_couch',
    name: 'Giant Sleeping on Couch (Tabletop POV)',
    theme: 'Resting & Slice-of-Life',
    tags: ['couch', 'sofa', 'sleeping', 'nap', 'tabletop', 'mug', 'books', 'living room'],
    scaleBadge: '1:25 Tabletop',
    desc: 'Giant sleeping peacefully on a big couch with feet stretched out while tiny viewer looks from the coffee table beside a huge mug!',
    camera: { pos: [0.22, 0.58, 1.56], target: [0.0, 0.76, -0.15], fov: 66 },
    optics: { focusDistance: 0.42, focusRange: 0.9, macroBlur: 0.32, fisheyeStrength: 0.08, scaleHaze: 0.04 },
    async build(engine, opts = {}) {
      const couch = engine.addProp('prop_couch', { position: [0, 0, -0.45], recordHistory: false });
      const table = engine.addProp('prop_coffee_table', { position: [0, 0, 1.25], recordHistory: false });
      const mug = engine.addProp('prop_giant_mug', { position: [-0.28, 0.47, 1.18], recordHistory: false });
      const books = engine.addProp('prop_giant_book', { position: [0.42, 0.47, 1.15], recordHistory: false });
      const tiny = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Tabletop Viewer',
        position: [0.08, 0.47, 1.26],
        rotationY: Math.PI,
        scale: 0.09,
        poseId: 'pose_relaxed_stand',
        color: '#38bdf8',
      });

      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Sleeping Giant',
        position: [0, 0.04, -0.15],
        pose: getMacro('macro_sleeping_couch'),
      });
      return [couch, table, mug, books, tiny, giant];
    },
  },
  {
    id: 'macro_scene_gulliver_nap',
    name: 'Gulliver\'s Sleeping Giant',
    theme: 'Resting & Slice-of-Life',
    tags: ['gulliver', 'sleeping', 'back', 'landscape', 'explorers', 'classic', 'giant', 'tiny'],
    scaleBadge: '1:30 Gulliver',
    desc: 'Inspired by Gulliver\'s Travels: a colossal traveler sleeps on their back while tiny explorers survey them like a mountain range.',
    camera: { pos: [0.88, 0.24, 1.38], target: [-0.04, 0.24, 0.02], fov: 64 },
    optics: { focusDistance: 1.05, focusRange: 0.92, macroBlur: 0.32, fisheyeStrength: 0.06, scaleHaze: 0.04 },
    async build(engine, opts = {}) {
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'athletic_male',
        name: 'Sleeping Gulliver',
        position: [0, 0, 0],
        pose: getMacro('macro_sleeping_back'),
      });

      const tiny1 = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Tiny Scout',
        position: [0.36, 0, 0.56],
        rotationY: -0.9,
        scale: 0.095,
        poseId: 'pose_hands_on_hips',
        color: '#f59e0b',
      });
      const chestPos = getBoneWorldPos(giant, 'Spine2', [0.0, 0.12, 0.02]);
      const tiny2 = await addTinyFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Tiny Climber',
        position: chestPos,
        rotationY: 0.7,
        scale: 0.095,
        poseId: 'pose_waving',
        color: '#38bdf8',
      });
      return [giant, tiny1, tiny2];
    },
  },
  {
    id: 'macro_scene_bedroom_morning',
    name: 'Morning Bedroom Giant',
    theme: 'Resting & Slice-of-Life',
    tags: ['bed', 'bedroom', 'pillow', 'sleeping', 'morning', 'wake up', 'phone', 'cozy'],
    scaleBadge: '1:25 Bedroom',
    desc: 'Giant sleeps across a huge bed beside a giant smartphone while a tiny roommate waves from the pillow to wake them!',
    camera: { pos: [0.76, 0.92, -0.12], target: [-0.08, 0.62, -0.52], fov: 60 },
    optics: { focusDistance: 0.85, focusRange: 0.68, macroBlur: 0.36, fisheyeStrength: 0.05, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const bed = engine.addProp('prop_giant_bed', { position: [0, 0, 0], recordHistory: false });
      const phone = engine.addProp('prop_smartphone', { position: [0.56, 0.48, -0.44], recordHistory: false });
      phone.object3D.rotation.y = -0.35;

      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Sleepy Giant',
        position: [-0.14, 0.48, -0.02],
        pose: getMacro('macro_sleeping_back'),
      });

      const tiny = await addTinyFigure(engine, opts, {
        preset: 'chibi',
        name: 'Alarm-Clock Tiny',
        position: [0.24, 0.58, -0.62],
        rotationY: -0.65,
        scale: 0.095,
        poseId: 'pose_waving',
        color: '#f59e0b',
      });
      return [bed, phone, giant, tiny];
    },
  },
  {
    id: 'macro_scene_desk_nap',
    name: 'Giant Napping at Study Desk',
    theme: 'Resting & Slice-of-Life',
    tags: ['desk', 'nap', 'sleeping', 'study', 'books', 'mug', 'student'],
    scaleBadge: '1:20 Desk Scale',
    desc: 'Giant asleep on folded arms at a desk while tiny viewer stands beside giant books & coffee mug.',
    camera: { pos: [0.64, 1.12, 1.04], target: [0.0, 0.94, 0.22], fov: 60 },
    optics: { focusDistance: 0.82, focusRange: 0.68, macroBlur: 0.38, fisheyeStrength: 0.05, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const chair = engine.addProp('prop_chair', { position: [0, 0, -0.18], recordHistory: false });
      const desk = engine.addProp('prop_desk', { position: [0, 0, 0.58], recordHistory: false });
      const books = engine.addProp('prop_giant_book', { position: [-0.46, 0.81, 0.52], recordHistory: false });
      const mug = engine.addProp('prop_giant_mug', { position: [0.46, 0.81, 0.58], recordHistory: false });
      const tiny = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Desk Tiny',
        position: [0.24, 0.81, 0.72],
        rotationY: -2.4,
        scale: 0.095,
        poseId: 'pose_thinking',
        color: '#38bdf8',
      });

      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Napping Giant',
        position: [0, 0.09, -0.06],
        pose: getMacro('macro_desk_nap'),
      });
      return [chair, desk, books, mug, tiny, giant];
    },
  },
  {
    id: 'macro_scene_park_bench',
    name: 'Park Bench Hangout (Giant & Tiny)',
    theme: 'Resting & Slice-of-Life',
    tags: ['park', 'bench', 'tree', 'sitting', 'slice of life', 'cozy', 'giant', 'tiny'],
    scaleBadge: '1:20 Slice-of-Life',
    desc: 'Wholesome afternoon in the park: giant relaxes on a wooden bench under a pine tree while a tiny friend sits right beside them.',
    camera: { pos: [0.92, 0.64, 0.96], target: [0.12, 0.86, 0.04], fov: 58 },
    optics: { focusDistance: 1.05, focusRange: 0.75, macroBlur: 0.4, fisheyeStrength: 0.04, scaleHaze: 0.04 },
    async build(engine, opts = {}) {
      const bench = engine.addProp('prop_park_bench', { position: [0, 0, 0], recordHistory: false });
      const tree = engine.addProp('prop_tree_giant', { position: [-1.18, 0, -0.72], recordHistory: false });
      tree.object3D.scale.setScalar(1.45);

      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Park Giant',
        position: [-0.18, 0, 0.06],
        pose: getPose('pose_sit_chair'),
      });

      const tiny = await addTinyFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Bench Companion',
        position: [0.54, 0.478, 0.08],
        rotationY: -0.75,
        scale: 0.1,
        poseId: 'pose_sit_chair',
        color: '#f472b6',
      });
      return [bench, tree, giant, tiny];
    },
  },

  // =========================================================================
  // TOWERING & LOOMING (Worm's-Eye, Accidental Step, 50-Foot Highway)
  // =========================================================================
  {
    id: 'macro_scene_towering_gaze',
    name: 'Towering Giant Looking Down',
    theme: 'Towering & Looming',
    tags: ['towering', 'looking down', 'worms eye', 'looming', 'wide', 'dominant'],
    scaleBadge: '1:40 Worm\'s-Eye',
    desc: 'Classic worm\'s-eye wide-angle composition looking straight up at a towering giant peering down at you.',
    camera: { pos: [0.16, 0.14, 1.4], target: [0.0, 1.04, 0.0], fov: 80 },
    optics: { focusDistance: 1.55, focusRange: 1.15, macroBlur: 0.24, fisheyeStrength: 0.22, scaleHaze: 0.14 },
    async build(engine, opts = {}) {
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Towering Giant',
        position: [0, 0, 0],
        pose: getMacro('macro_towering_lookdown'),
      });
      const tiny = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Tiny Onlooker',
        position: [0.02, 0, 0.78],
        rotationY: Math.PI,
        scale: 0.09,
        poseId: 'pose_relaxed_stand',
        color: '#38bdf8',
      });
      return [giant, tiny];
    },
  },
  {
    id: 'macro_scene_accidental_step',
    name: 'Accidental Giant Step (Ground POV)',
    theme: 'Towering & Looming',
    tags: ['step', 'foot', 'accidental', 'fisheye', 'underfoot', 'ground', 'looming'],
    scaleBadge: '1:50 Tiny POV',
    desc: 'Extreme ground-level Fisheye POV directly underneath an oblivious giant\'s descending foot!',
    camera: { pos: [-0.14, 0.09, 1.06], target: [-0.06, 0.84, 0.18], fov: 90 },
    optics: { focusDistance: 0.74, focusRange: 0.82, macroBlur: 0.3, fisheyeStrength: 0.42, scaleHaze: 0.12 },
    async build(engine, opts = {}) {
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'athletic_male',
        name: 'Striding Giant',
        position: [0, 0, 0],
        pose: getMacro('macro_accidental_step'),
      });
      const tiny = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Tiny Runner',
        position: [-0.12, 0, 0.56],
        rotationY: 0.35,
        scale: 0.09,
        poseId: 'pose_sprint_run',
        color: '#38bdf8',
      });
      return [giant, tiny];
    },
  },
  {
    id: 'macro_scene_highway_colossus',
    name: '50-Foot Highway Colossus (Retro Tribute)',
    theme: 'Towering & Looming',
    tags: ['highway', '50 foot', 'cars', 'traffic', 'street', 'retro', 'giant', 'towering'],
    scaleBadge: '1:80 Retro Giant',
    desc: 'Classic sci-fi poster framing: a 50-foot giant straddles a highway packed with miniature cars while a motorist looks up!',
    camera: { pos: [0.12, 0.12, 1.56], target: [0.0, 1.18, 0.0], fov: 84 },
    optics: { focusDistance: 1.75, focusRange: 1.35, macroBlur: 0.24, fisheyeStrength: 0.24, scaleHaze: 0.24 },
    async build(engine, opts = {}) {
      const car1 = engine.addProp('prop_mini_car', { position: [-0.28, 0, 0.86], color: '#ef4444', recordHistory: false });
      car1.object3D.rotation.y = 0.18;
      const car2 = engine.addProp('prop_mini_car', { position: [0.34, 0, 0.56], color: '#3b82f6', recordHistory: false });
      car2.object3D.rotation.y = -0.32;
      const car3 = engine.addProp('prop_mini_car', { position: [0.04, 0, 1.14], color: '#f59e0b', recordHistory: false });
      car3.object3D.rotation.y = 0.06;
      const tower = engine.addProp('prop_skyscraper', { position: [-1.18, 0, -0.78], recordHistory: false });
      tower.object3D.scale.setScalar(0.95);

      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'stylized_female',
        name: '50-Foot Colossus',
        position: [0, 0, 0],
        scale: 1.22,
        pose: getMacro('macro_towering_lookdown'),
      });

      const motorist = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Tiny Motorist',
        position: [-0.14, 0, 0.96],
        rotationY: Math.PI,
        scale: 0.08,
        poseId: 'pose_waving',
        color: '#f8fafc',
      });
      return [car1, car2, car3, tower, giant, motorist];
    },
  },

  // =========================================================================
  // KAIJU & MYTHIC (Godzilla, Shadow of the Colossus, Bridge Attack)
  // =========================================================================
  {
    id: 'macro_scene_godzilla_city',
    name: 'Kaiju / Godzilla Destroying City',
    theme: 'Kaiju & Mythic',
    tags: ['godzilla', 'kaiju', 'dragon', 'city', 'skyscrapers', 'roar', 'monster', 'destruction'],
    scaleBadge: '1:200 Kaiju',
    desc: 'Colossal roaring dragon/kaiju towering amidst miniature skyscrapers — street-level Wide POV with atmospheric scale haze!',
    camera: { pos: [0.62, 0.14, 1.88], target: [0.0, 1.12, 0.0], fov: 84 },
    optics: { focusDistance: 2.05, focusRange: 1.5, macroBlur: 0.22, fisheyeStrength: 0.22, scaleHaze: 0.38 },
    async build(engine, opts = {}) {
      const city = engine.addProp('prop_city_cluster', { position: [0, 0, 0], recordHistory: false });
      const tower1 = engine.addProp('prop_skyscraper', { position: [-0.88, 0, 0.32], recordHistory: false });
      tower1.object3D.rotation.z = 0.14;
      const tower2 = engine.addProp('prop_skyscraper', { position: [0.92, 0, -0.35], recordHistory: false });
      tower2.object3D.scale.setScalar(0.82);

      const kaiju = await spawnGiantFigure(engine, opts, {
        preset: 'anthro_dragon',
        name: 'Kaiju Dragon Colossus',
        position: [0, 0.03, 0],
        scale: 1.35,
        pose: getMacro('macro_kaiju_roar'),
      });

      const tiny = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Street Witness',
        position: [0.32, 0.03, 1.15],
        rotationY: Math.PI,
        scale: 0.08,
        poseId: 'pose_waving',
        color: '#f59e0b',
      });
      return [city, tower1, tower2, kaiju, tiny];
    },
  },
  {
    id: 'macro_scene_colossus_duel',
    name: 'Colossus vs Tiny Hero (Shadow of the Colossus)',
    theme: 'Kaiju & Mythic',
    tags: ['shadow of the colossus', 'titan', 'warrior', 'sword', 'hero', 'ruins', 'epic', 'fantasy'],
    scaleBadge: '1:150 Mythic',
    desc: 'A lone miniature sword hero faces down an ancient towering colossus amid ruined stone pillars and mythic mist.',
    camera: { pos: [0.22, 0.16, 1.72], target: [0.0, 1.18, -0.15], fov: 86 },
    optics: { focusDistance: 1.75, focusRange: 1.4, macroBlur: 0.22, fisheyeStrength: 0.2, scaleHaze: 0.42 },
    async build(engine, opts = {}) {
      const p1 = engine.addProp('prop_cylinder', { position: [-1.1, 0, 0.42], color: '#7c8aa0', recordHistory: false });
      p1.object3D.scale.set(0.85, 1.45, 0.85);
      const p2 = engine.addProp('prop_cylinder', { position: [1.12, 0, 0.18], color: '#7c8aa0', recordHistory: false });
      p2.object3D.scale.set(0.75, 1.1, 0.75);
      p2.object3D.rotation.z = -0.18;

      const colossus = await spawnGiantFigure(engine, opts, {
        preset: 'blocky',
        name: 'Ancient Colossus',
        position: [0, 0, -0.25],
        scale: 1.5,
        pose: getMacro('macro_titan_stomp'),
        color: '#8896ab',
      });

      const hero = await addTinyFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Tiny Hero',
        position: [0.06, 0, 1.24],
        rotationY: Math.PI,
        scale: 0.095,
        poseId: 'pose_sword_slash',
        color: '#f59e0b',
      });
      const sword = engine.addProp('prop_sword', { position: [0.11, 0.1, 1.22], recordHistory: false });
      sword.object3D.scale.setScalar(0.11);
      sword.object3D.rotation.set(0.5, 0.4, -0.8);
      return [p1, p2, colossus, hero, sword];
    },
  },
  {
    id: 'macro_scene_bridge_kaiju',
    name: 'Kaiju Suspension Bridge Attack',
    theme: 'Kaiju & Mythic',
    tags: ['bridge', 'golden gate', 'kaiju', 'pacific rim', 'cars', 'sweep', 'epic', 'monster'],
    scaleBadge: '1:220 Kaiju',
    desc: 'Bridge-deck POV as a colossal kaiju rises beside a suspension bridge packed with miniature traffic!',
    camera: { pos: [-0.92, 0.6, 1.28], target: [0.12, 1.02, -0.25], fov: 82 },
    optics: { focusDistance: 1.72, focusRange: 1.4, macroBlur: 0.22, fisheyeStrength: 0.2, scaleHaze: 0.36 },
    async build(engine, opts = {}) {
      const bridge = engine.addProp('prop_bridge', { position: [0, 0, 0.56], recordHistory: false });
      const car1 = engine.addProp('prop_mini_car', { position: [-0.62, 0.37, 0.52], color: '#f59e0b', recordHistory: false });
      car1.object3D.rotation.y = Math.PI / 2;
      car1.object3D.scale.setScalar(0.68);
      const car2 = engine.addProp('prop_mini_car', { position: [0.08, 0.37, 0.6], color: '#38bdf8', recordHistory: false });
      car2.object3D.rotation.y = Math.PI / 2 + 0.15;
      car2.object3D.scale.setScalar(0.68);
      const car3 = engine.addProp('prop_mini_car', { position: [0.58, 0.37, 0.54], color: '#e2e8f0', recordHistory: false });
      car3.object3D.rotation.y = -Math.PI / 2;
      car3.object3D.scale.setScalar(0.68);

      const kaiju = await spawnGiantFigure(engine, opts, {
        preset: 'athletic_male',
        name: 'Bridge Kaiju',
        position: [0.18, 0, -0.45],
        scale: 1.45,
        pose: getMacro('macro_kaiju_sweep'),
        color: '#7c8aa0',
      });
      return [bridge, car1, car2, car3, kaiju];
    },
  },
  {
    id: 'macro_scene_kaiju_smash',
    name: 'Kaiju City Smash (Rooftop POV)',
    theme: 'Kaiju & Mythic',
    tags: ['kaiju', 'smash', 'rooftop', 'city', 'titan', 'skyscrapers', 'action'],
    scaleBadge: '1:250 Colossus',
    desc: 'From a downtown skyscraper rooftop watching a towering titan slam down into the city streets!',
    camera: { pos: [-0.86, 0.72, 1.72], target: [0.0, 1.24, 0.0], fov: 84 },
    optics: { focusDistance: 1.92, focusRange: 1.45, macroBlur: 0.24, fisheyeStrength: 0.28, scaleHaze: 0.38 },
    async build(engine, opts = {}) {
      const city = engine.addProp('prop_city_cluster', { position: [0, 0, 0], recordHistory: false });
      const rooftop = engine.addProp('prop_skyscraper', { position: [-0.94, -0.78, 1.82], recordHistory: false });
      const giant = await spawnGiantFigure(engine, opts, {
        preset: 'athletic_male',
        name: 'Rampaging Titan',
        position: [0, 0.03, -0.05],
        scale: 1.4,
        pose: getMacro('macro_kaiju_smash'),
        color: '#8896ab',
      });
      return [city, rooftop, giant];
    },
  },
];

export const PREMADE_STANDARD_SCENES = [
  {
    id: 'scene_duel',
    name: 'Sword Duel Showdown',
    category: 'Standard Scenes',
    scaleBadge: '1:1 Action',
    desc: 'Two fighters facing off with longsword and katana.',
    camera: { pos: [0.0, 1.4, 3.2], target: [0, 0.95, 0], fov: 44 },
    optics: { focusDistance: 3.2, focusRange: 2.5, macroBlur: 0.0, fisheyeStrength: 0.0, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const m1 = await spawnGiantFigure(engine, opts, {
        preset: 'athletic_male',
        name: 'Fighter A',
        position: [-0.85, 0, 0],
        rotationY: Math.PI * 0.42,
        pose: getPose('pose_sword_slash'),
        color: '#94a3b8',
      });

      const m2 = await spawnGiantFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Fighter B',
        position: [0.85, 0, 0.15],
        rotationY: -Math.PI * 0.48,
        pose: getPose('pose_boxing_guard'),
        color: '#e2c4b9',
        select: false,
      });

      const sword = engine.addProp('prop_sword', { position: [-0.35, 1.15, 0.25], recordHistory: false });
      sword.object3D.rotation.set(0.5, 0, -0.7);
      const katana = engine.addProp('prop_katana', { position: [0.45, 1.1, 0.3], recordHistory: false });
      katana.object3D.rotation.set(0.3, 0, 0.8);
      return [m1, m2, sword, katana];
    },
  },
  {
    id: 'scene_studio_sit',
    name: 'Seated Portrait Study',
    category: 'Standard Scenes',
    scaleBadge: '1:1 Study',
    desc: 'Relaxed figure sitting on a studio chair for figure & lighting reference.',
    camera: { pos: [1.8, 1.35, 2.5], target: [0, 0.85, 0], fov: 40 },
    optics: { focusDistance: 2.8, focusRange: 2.5, macroBlur: 0.0, fisheyeStrength: 0.0, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const chair = engine.addProp('prop_chair', { position: [0, 0, -0.08], recordHistory: false });
      const m1 = await spawnGiantFigure(engine, opts, {
        preset: 'mannequin',
        name: 'Portrait Model',
        position: [0, 0, 0.04],
        pose: getPose('pose_sit_chair'),
      });
      return [chair, m1];
    },
  },
  {
    id: 'scene_hero_trio',
    name: 'Superhero Trio Group',
    category: 'Standard Scenes',
    scaleBadge: '1:1 Group',
    desc: 'Three distinct body types (Athletic Male, Anime Female, Blocky Bot) staged in depth.',
    camera: { pos: [0.2, 1.35, 3.7], target: [0, 0.95, 0], fov: 46 },
    optics: { focusDistance: 3.6, focusRange: 2.5, macroBlur: 0.0, fisheyeStrength: 0.0, scaleHaze: 0.0 },
    async build(engine, opts = {}) {
      const m1 = await spawnGiantFigure(engine, opts, {
        preset: 'athletic_male',
        name: 'Hero Center',
        position: [0, 0, 0.4],
        pose: getPose('pose_heroic_stance'),
        color: '#cbd5e1',
      });

      const m2 = await spawnGiantFigure(engine, opts, {
        preset: 'stylized_female',
        name: 'Hero Left',
        position: [-0.95, 0, -0.35],
        pose: getPose('pose_spell_cast'),
        color: '#e5d1cc',
        select: false,
      });

      const m3 = await spawnGiantFigure(engine, opts, {
        preset: 'blocky',
        name: 'Hero Right',
        position: [0.95, 0, -0.4],
        pose: getPose('pose_superhero_landing'),
        color: '#94a3b8',
        select: false,
      });
      return [m1, m2, m3];
    },
  },
];
