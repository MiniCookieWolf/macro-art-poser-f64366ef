import { MACRO_POSES } from './macroPoses.js';
import { BUILTIN_POSES } from './builtinPoses.js';

/**
 * Premade Macro Scenes & Standard Studio Scenes Library
 * Each Macro Scene configures giant/tiny models, scaled environment props,
 * Tiny-POV camera angle, Wide/Fisheye FOV, and Macro Depth-of-Field blur!
 */

const getMacro = (id) => MACRO_POSES.find((p) => p.id === id)?.pose;
const getPose = (id) => BUILTIN_POSES.find((p) => p.id === id)?.pose;

export const PREMADE_MACRO_SCENES = [
  {
    id: 'macro_scene_godzilla_city',
    name: 'Kaiju / Godzilla Destroying City',
    category: 'Macro Scenes',
    scaleBadge: '1:200 Kaiju',
    desc: 'Colossal roaring giant towering amidst miniature skyscrapers — street-level Wide POV with atmospheric scale haze!',
    camera: { pos: [0.62, 0.14, 1.88], target: [0.0, 1.12, 0.0], fov: 84 },
    optics: { focusDistance: 2.05, focusRange: 1.5, macroBlur: 0.25, fisheyeStrength: 0.22, scaleHaze: 0.42 },
    build(engine) {
      const city = engine.addProp('prop_city_cluster', { position: [0, 0, 0], recordHistory: false });
      const tower1 = engine.addProp('prop_skyscraper', { position: [-0.88, 0, 0.32], recordHistory: false });
      tower1.object3D.rotation.z = 0.14; // Tilted damaged skyscraper!
      const tower2 = engine.addProp('prop_skyscraper', { position: [0.92, 0, -0.35], recordHistory: false });
      tower2.object3D.scale.setScalar(0.82);

      const kaiju = engine.addProceduralModel('athletic_male', {
        position: [0, 0.03, 0],
        pose: getMacro('macro_kaiju_roar'),
        recordHistory: false,
      });
      kaiju.name = 'Kaiju Colossus';
      kaiju.object3D.scale.setScalar(1.35);
      engine.setItemColor(kaiju.id, '#64748b');

      const tiny = engine.addProp('prop_tiny_ref', { position: [0.32, 0.03, 1.15], recordHistory: false });
      tiny.object3D.scale.setScalar(0.55);
      return [city, tower1, tower2, kaiju, tiny];
    },
  },
  {
    id: 'macro_scene_sleeping_couch',
    name: 'Giant Sleeping on Couch (Tabletop POV)',
    category: 'Macro Scenes',
    scaleBadge: '1:25 Tabletop',
    desc: 'Giant sleeping peacefully on a big couch with feet stretched out while viewer looks from the coffee table beside a huge mug!',
    camera: { pos: [0.22, 0.56, 1.54], target: [0.0, 0.78, -0.15], fov: 68 },
    optics: { focusDistance: 1.02, focusRange: 0.85, macroBlur: 0.52, fisheyeStrength: 0.1, scaleHaze: 0.05 },
    build(engine) {
      const couch = engine.addProp('prop_couch', { position: [0, 0, -0.45], recordHistory: false });
      const table = engine.addProp('prop_coffee_table', { position: [0, 0, 1.25], recordHistory: false });
      const mug = engine.addProp('prop_giant_mug', { position: [-0.28, 0.47, 1.18], recordHistory: false });
      const books = engine.addProp('prop_giant_book', { position: [0.42, 0.47, 1.15], recordHistory: false });
      const tiny = engine.addProp('prop_tiny_ref', { position: [0.08, 0.47, 1.28], recordHistory: false });
      tiny.object3D.scale.setScalar(0.75);

      const giant = engine.addProceduralModel('stylized_female', {
        position: [0, 0.04, -0.15],
        pose: getMacro('macro_sleeping_couch'),
        recordHistory: false,
      });
      giant.name = 'Sleeping Giant';
      return [couch, table, mug, books, tiny, giant];
    },
  },
  {
    id: 'macro_scene_pickup_face',
    name: 'Picked Up to Giant\'s Face',
    category: 'Macro Scenes',
    scaleBadge: '1:30 Hand-Sized',
    desc: 'Close-up macro lens POV from the giant\'s fingertips looking directly into their looming curious face!',
    camera: { pos: [-0.12, 1.56, 0.62], target: [0.02, 1.6, 0.04], fov: 60 },
    optics: { focusDistance: 0.55, focusRange: 0.52, macroBlur: 0.58, fisheyeStrength: 0.12, scaleHaze: 0.0 },
    build(engine) {
      const giant = engine.addProceduralModel('mannequin', {
        position: [0, 0, 0],
        pose: getMacro('macro_pickup_to_face'),
        recordHistory: false,
      });
      giant.name = 'Curious Giant';
      return [giant];
    },
  },
  {
    id: 'macro_scene_accidental_step',
    name: 'Accidental Giant Step (Ground POV)',
    category: 'Macro Scenes',
    scaleBadge: '1:50 Tiny POV',
    desc: 'Extreme ground-level Fisheye POV directly underneath an oblivious giant\'s descending foot!',
    camera: { pos: [-0.14, 0.07, 0.88], target: [-0.08, 0.86, 0.18], fov: 92 },
    optics: { focusDistance: 0.62, focusRange: 0.72, macroBlur: 0.44, fisheyeStrength: 0.48, scaleHaze: 0.12 },
    build(engine) {
      const giant = engine.addProceduralModel('athletic_male', {
        position: [0, 0, 0],
        pose: getMacro('macro_accidental_step'),
        recordHistory: false,
      });
      giant.name = 'Striding Giant';
      const tiny = engine.addProp('prop_tiny_ref', { position: [-0.12, 0, 0.52], recordHistory: false });
      tiny.object3D.scale.setScalar(0.65);
      return [giant, tiny];
    },
  },
  {
    id: 'macro_scene_towering_gaze',
    name: 'Towering Giant Looking Down',
    category: 'Macro Scenes',
    scaleBadge: '1:40 Worm\'s-Eye',
    desc: 'Classic worm\'s-eye wide-angle composition looking straight up at a towering giant peering down at you.',
    camera: { pos: [0.08, 0.11, 1.18], target: [0.0, 1.24, 0.0], fov: 82 },
    optics: { focusDistance: 1.55, focusRange: 1.1, macroBlur: 0.3, fisheyeStrength: 0.25, scaleHaze: 0.15 },
    build(engine) {
      const giant = engine.addProceduralModel('stylized_female', {
        position: [0, 0, 0],
        pose: getMacro('macro_towering_lookdown'),
        recordHistory: false,
      });
      giant.name = 'Towering Giant';
      const tiny = engine.addProp('prop_tiny_ref', { position: [0.02, 0, 0.76], recordHistory: false });
      tiny.object3D.scale.setScalar(0.6);
      return [giant, tiny];
    },
  },
  {
    id: 'macro_scene_desk_nap',
    name: 'Giant Napping at Study Desk',
    category: 'Macro Scenes',
    scaleBadge: '1:20 Desk Scale',
    desc: 'Giant asleep on folded arms at a desk while tiny viewer stands beside giant books & coffee mug.',
    camera: { pos: [0.46, 0.89, 0.88], target: [0.0, 0.96, 0.05], fov: 64 },
    optics: { focusDistance: 0.72, focusRange: 0.62, macroBlur: 0.54, fisheyeStrength: 0.08, scaleHaze: 0.04 },
    build(engine) {
      const chair = engine.addProp('prop_chair', { position: [0, 0, -0.14], recordHistory: false });
      const desk = engine.addProp('prop_desk', { position: [0, 0, 0.58], recordHistory: false });
      const books = engine.addProp('prop_giant_book', { position: [-0.46, 0.81, 0.52], recordHistory: false });
      const mug = engine.addProp('prop_giant_mug', { position: [0.46, 0.81, 0.58], recordHistory: false });
      const tiny = engine.addProp('prop_tiny_ref', { position: [0.3, 0.81, 0.7], recordHistory: false });
      tiny.object3D.scale.setScalar(0.65);

      const giant = engine.addProceduralModel('mannequin', {
        position: [0, 0, 0],
        pose: getMacro('macro_desk_nap'),
        recordHistory: false,
      });
      giant.name = 'Napping Giant';
      return [chair, desk, books, mug, tiny, giant];
    },
  },
  {
    id: 'macro_scene_stomach_watching',
    name: 'Curious Giant Watching Floor Viewer',
    category: 'Macro Scenes',
    scaleBadge: '1:30 Close-Up',
    desc: 'Giant lying on stomach propped on elbows, gazing intensely eye-to-eye with shallow macro bokeh.',
    camera: { pos: [0.06, 0.16, 1.38], target: [0.0, 0.34, 0.32], fov: 62 },
    optics: { focusDistance: 0.85, focusRange: 0.65, macroBlur: 0.52, fisheyeStrength: 0.1, scaleHaze: 0.0 },
    build(engine) {
      const giant = engine.addProceduralModel('stylized_female', {
        position: [0, 0, 0],
        pose: getMacro('macro_stomach_chin_rest'),
        recordHistory: false,
      });
      giant.name = 'Curious Giant';
      const tiny = engine.addProp('prop_tiny_ref', { position: [0.02, 0, 1.05], recordHistory: false });
      tiny.object3D.scale.setScalar(0.68);
      return [giant, tiny];
    },
  },
  {
    id: 'macro_scene_kaiju_smash',
    name: 'Kaiju City Smash (Rooftop POV)',
    category: 'Macro Scenes',
    scaleBadge: '1:250 Colossus',
    desc: 'From a downtown skyscraper rooftop watching a towering titan slam down into the city streets!',
    camera: { pos: [-0.82, 0.62, 1.48], target: [0.0, 1.15, 0.0], fov: 86 },
    optics: { focusDistance: 1.75, focusRange: 1.35, macroBlur: 0.28, fisheyeStrength: 0.34, scaleHaze: 0.45 },
    build(engine) {
      const city = engine.addProp('prop_city_cluster', { position: [0, 0, 0], recordHistory: false });
      const rooftop = engine.addProp('prop_skyscraper', { position: [-0.92, -0.55, 1.55], recordHistory: false });
      const giant = engine.addProceduralModel('athletic_male', {
        position: [0, 0.03, -0.05],
        pose: getMacro('macro_kaiju_smash'),
        recordHistory: false,
      });
      giant.name = 'Rampaging Titan';
      giant.object3D.scale.setScalar(1.4);
      engine.setItemColor(giant.id, '#475569');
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
    build(engine) {
      const m1 = engine.addProceduralModel('athletic_male', {
        position: [-0.85, 0, 0],
        pose: getPose('pose_sword_slash'),
        recordHistory: false,
      });
      m1.object3D.rotation.y = Math.PI * 0.42;
      engine.setItemColor(m1.id, '#94a3b8');

      const m2 = engine.addProceduralModel('stylized_female', {
        position: [0.85, 0, 0.15],
        pose: getPose('pose_boxing_guard'),
        recordHistory: false,
      });
      m2.object3D.rotation.y = -Math.PI * 0.48;
      engine.setItemColor(m2.id, '#e2c4b9');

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
    build(engine) {
      const chair = engine.addProp('prop_chair', { position: [0, 0, -0.08], recordHistory: false });
      const m1 = engine.addProceduralModel('mannequin', {
        position: [0, 0, 0.04],
        pose: getPose('pose_sit_chair'),
        recordHistory: false,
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
    build(engine) {
      const m1 = engine.addProceduralModel('athletic_male', {
        position: [0, 0, 0.4],
        pose: getPose('pose_heroic_stance'),
        recordHistory: false,
      });
      engine.setItemColor(m1.id, '#cbd5e1');

      const m2 = engine.addProceduralModel('stylized_female', {
        position: [-0.95, 0, -0.35],
        pose: getPose('pose_spell_cast'),
        recordHistory: false,
      });
      engine.setItemColor(m2.id, '#e5d1cc');

      const m3 = engine.addProceduralModel('blocky', {
        position: [0.95, 0, -0.4],
        pose: getPose('pose_superhero_landing'),
        recordHistory: false,
      });
      engine.setItemColor(m3.id, '#94a3b8');
      return [m1, m2, m3];
    },
  },
];
