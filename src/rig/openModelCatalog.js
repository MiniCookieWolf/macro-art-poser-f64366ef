import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { createRigAdapter } from './boneMapper.js';

/**
 * Curated Catalog of Free Open-License Rigged 3D Humanoids (MIT / CC0 / CC-BY)
 * Plus universal loader for ANY local or remote .GLB / .GLTF / .VRM / .FBX file
 * automatically mapped onto MacroArtPoser's Unified Humanoid Rig.
 */

export const OPEN_LICENSE_MODELS = [
  {
    id: 'three_xbot',
    name: 'X-Bot Articulated',
    author: 'Three.js / Mixamo Sample',
    license: 'MIT',
    category: 'Open-License GLB',
    description: 'Clean humanoid robot mannequin with full Mixamo skeleton and fingers.',
    url: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/Xbot.glb',
    previewAccent: '#38bdf8',
  },
  {
    id: 'three_soldier',
    name: 'Tactical Soldier',
    author: 'Three.js Examples',
    license: 'MIT',
    category: 'Open-License GLB',
    description: 'Realistic clothed human figure with full humanoid rig and props silhouette.',
    url: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/Soldier.glb',
    previewAccent: '#34d399',
  },
  {
    id: 'three_michelle',
    name: 'Michelle Character',
    author: 'Three.js / Mixamo Sample',
    license: 'MIT',
    category: 'Open-License GLB',
    description: 'Stylized female character with complete body and finger rigging.',
    url: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/Michelle.glb',
    previewAccent: '#f59e0b',
  },
  {
    id: 'three_robot',
    name: 'Expressive Bot',
    author: 'Tomás Laulhé (CC0)',
    license: 'CC0',
    category: 'Open-License GLB',
    description: 'Cartoon/stylized CC0 character rig with exaggerated proportions.',
    url: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/RobotExpressive/RobotExpressive.glb',
    previewAccent: '#fb923c',
  },
  {
    id: 'khronos_cesium',
    name: 'Cesium Man',
    author: 'Khronos glTF Samples',
    license: 'CC-BY 4.0',
    category: 'Open-License GLB',
    description: 'Classic lightweight rigged human test model from Khronos Group.',
    url: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/CesiumMan/glTF-Binary/CesiumMan.glb',
    previewAccent: '#60a5fa',
  },
  {
    id: 'khronos_rigged_figure',
    name: 'Khronos Figure',
    author: 'Khronos glTF Samples',
    license: 'CC-BY 4.0',
    category: 'Open-License GLB',
    description: 'Minimalist rigged figure mesh for silhouette & structural studies.',
    url: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/RiggedFigure/glTF-Binary/RiggedFigure.glb',
    previewAccent: '#94a3b8',
  },
];

export const FREE_MODEL_REPOSITORIES = [
  {
    name: 'Quaternius CC0 Characters',
    license: 'CC0 Public Domain',
    desc: 'Universal Base Characters & Fantasy/Sci-Fi rigs in .GLB/.FBX',
    url: 'https://quaternius.com/packs/universalbasecharacters.html',
  },
  {
    name: 'Poly Pizza (CC0 & CC-BY)',
    license: 'CC0 / CC-BY',
    desc: 'Thousands of free low-poly characters & props in .GLB/.OBJ',
    url: 'https://poly.pizza/explore/People-and-Characters',
  },
  {
    name: 'Sketchfab Downloadable (CC0 / CC-BY)',
    license: 'Creative Commons',
    desc: 'Filter by Downloadable + Rigged + glTF (.glb)',
    url: 'https://sketchfab.com/3d-models?features=downloadable&sort_by=-likeCount&q=rigged+humanoid+character',
  },
  {
    name: 'VRoid Hub (Anime VRM)',
    license: 'Open / VRM',
    desc: 'Anime-style VRM models (drop .vrm directly into MacroArtPoser!)',
    url: 'https://hub.vroid.com/en/models?is_downloadable=1',
  },
  {
    name: 'Mixamo Free Characters',
    license: 'Free Royalty-Free',
    desc: 'Download as FBX or convert to GLB — auto-mapped instantly',
    url: 'https://www.mixamo.com/',
  },
];

const gltfLoader = new GLTFLoader();
const fbxLoader = new FBXLoader();

function prepareLoadedScene(root) {
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.frustumCulled = false; // Prevent skinned meshes from disappearing when posed far from bind pose
      obj.userData.isModelMesh = true;
    }
  });
}

/**
 * Load a rigged 3D model from a remote URL (.glb, .gltf, .vrm, .fbx)
 * and automatically map its skeleton to MacroArtPoser's Unified Rig.
 */
export async function loadExternalRiggedModelFromUrl(url, displayName = 'Custom Model', extraMeta = {}) {
  const lower = url.toLowerCase().split('?')[0];
  let root;
  let embeddedAnimations = [];

  if (lower.endsWith('.fbx')) {
    root = await fbxLoader.loadAsync(url);
    embeddedAnimations = root.animations || [];
  } else {
    // .glb, .gltf, and .vrm (VRM is glTF 2.0 binary!)
    const gltf = await gltfLoader.loadAsync(url);
    root = gltf.scene;
    embeddedAnimations = gltf.animations || [];
  }

  prepareLoadedScene(root);
  const adapter = createRigAdapter(root, null, false);
  adapter.presetId = extraMeta.id || `external_${Date.now()}`;
  adapter.modelName = displayName;
  adapter.sourceUrl = url;
  adapter.license = extraMeta.license || 'User Imported';
  adapter.embeddedAnimations = embeddedAnimations;
  adapter.modelColor = '#ffffff';
  return adapter;
}

/**
 * Load a rigged 3D model from a local File object (.glb, .gltf, .vrm, .fbx).
 */
export async function loadExternalRiggedModelFromFile(file) {
  const ext = file.name.split('.').pop()?.toLowerCase() || 'glb';
  const buffer = await file.arrayBuffer();
  let root;
  let embeddedAnimations = [];

  if (ext === 'fbx') {
    root = fbxLoader.parse(buffer, '');
    embeddedAnimations = root.animations || [];
  } else {
    const gltf = await new Promise((resolve, reject) => {
      gltfLoader.parse(buffer, '', resolve, reject);
    });
    root = gltf.scene;
    embeddedAnimations = gltf.animations || [];
  }

  prepareLoadedScene(root);
  const cleanName = file.name.replace(/\.[^.]+$/, '');
  const adapter = createRigAdapter(root, null, false);
  adapter.presetId = `file_${Date.now()}`;
  adapter.modelName = cleanName;
  adapter.license = 'Local File';
  adapter.embeddedAnimations = embeddedAnimations;
  adapter.modelColor = '#ffffff';
  return adapter;
}
