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
  // --- FREE CC0 FURRY / ANTHRO RIGGED MODELS ---
  {
    id: 'pm_wolfman',
    name: 'Wolfman (Furry VRM)',
    author: 'PolygonalMind (CC0)',
    license: 'CC0',
    category: 'Furry / Anthro',
    description: 'Free CC0 public-domain furry wolfman VRM avatar with full 65-bone humanoid skeleton.',
    url: 'https://cdn.jsdelivr.net/gh/PolygonalMind/initiative-opensource-release@main/PolygonalMind_OpenSource/2003_100AvatarsR1AssetPack/35_Wolfman/35_Wolfman.vrm',
    previewAccent: '#94a3b8',
  },
  {
    id: 'pm_teddy',
    name: 'Teddy Bear (Furry • Mouth Rig)',
    author: 'PolygonalMind (CC0)',
    license: 'CC0',
    category: 'Furry / Anthro',
    supportsMouth: true,
    description: 'Free CC0 furry bear VRM with full Mixamo skeleton AND mouth open/close morph targets!',
    url: 'https://cdn.jsdelivr.net/gh/PolygonalMind/initiative-opensource-release@main/PolygonalMind_OpenSource/2003_100AvatarsR1AssetPack/11_Teddy/11_Teddy_Avatar.vrm',
    previewAccent: '#d97706',
  },
  {
    id: 'pm_rabbit',
    name: 'Anthro Rabbit (Furry VRM)',
    author: 'PolygonalMind (CC0)',
    license: 'CC0',
    category: 'Furry / Anthro',
    description: 'Free CC0 stylized furry rabbit VRM avatar with tall ears and full Mixamo rig.',
    url: 'https://cdn.jsdelivr.net/gh/PolygonalMind/initiative-opensource-release@main/PolygonalMind_OpenSource/2003_100AvatarsR1AssetPack/59_Rabbit/59_Rabbit.vrm',
    previewAccent: '#f472b6',
  },
  {
    id: 'pm_shark',
    name: 'Shark Person (Anthro VRM)',
    author: 'PolygonalMind (CC0)',
    license: 'CC0',
    category: 'Furry / Anthro',
    description: 'Free CC0 anthro shark character with dorsal silhouette and full 65-bone rig.',
    url: 'https://cdn.jsdelivr.net/gh/PolygonalMind/initiative-opensource-release@main/PolygonalMind_OpenSource/2103_100AvatarsR2AssetPack/120_SharkPerson/100Avatars_120_SharkPerson.vrm',
    previewAccent: '#38bdf8',
  },
  {
    id: 'pm_falcon',
    name: 'Falcon Anthro (Avian VRM)',
    author: 'PolygonalMind (CC0)',
    license: 'CC0',
    category: 'Furry / Anthro',
    description: 'Free CC0 anthropomorphic falcon character with full humanoid skeleton.',
    url: 'https://cdn.jsdelivr.net/gh/PolygonalMind/initiative-opensource-release@main/PolygonalMind_OpenSource/2103_100AvatarsR2AssetPack/130_FalconDude/100Avatars_130_FalconDude.vrm',
    previewAccent: '#fb923c',
  },
  {
    id: 'pm_dino',
    name: 'Dino Kid (Scalie VRM)',
    author: 'PolygonalMind (CC0)',
    license: 'CC0',
    category: 'Furry / Anthro',
    description: 'Free CC0 stylized dinosaur / reptile character avatar with full Mixamo skeleton.',
    url: 'https://cdn.jsdelivr.net/gh/PolygonalMind/initiative-opensource-release@main/PolygonalMind_OpenSource/2003_100AvatarsR1AssetPack/45_DinoKid/45_DinoKid.vrm',
    previewAccent: '#34d399',
  },

  // --- HUMANOID / STYLIZED / ANIME OPEN-LICENSE MODELS ---
  {
    id: 'three_rpm',
    name: 'ReadyPlayerMe (Mouth Rig)',
    author: 'Three.js / ReadyPlayerMe',
    license: 'MIT',
    category: 'Humanoid GLB',
    supportsMouth: true,
    description: 'Modern stylized human avatar with 67-bone skeleton + smooth mouthOpen morph target!',
    url: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/readyplayer.me.glb',
    previewAccent: '#818cf8',
  },
  {
    id: 'pm_shiro',
    name: 'Shiro Stylized (CC0 VRM)',
    author: 'PolygonalMind (CC0)',
    license: 'CC0',
    category: 'Humanoid GLB',
    description: 'Lightweight CC0 stylized anime-inspired VRM character with 65-bone Mixamo rig.',
    url: 'https://cdn.jsdelivr.net/gh/PolygonalMind/initiative-opensource-release@main/PolygonalMind_OpenSource/2003_100AvatarsR1AssetPack/58_Shiro/58_Shiro.vrm',
    previewAccent: '#e2e8f0',
  },
  {
    id: 'pm_astronaut',
    name: 'Astronaut (CC0 VRM)',
    author: 'PolygonalMind (CC0)',
    license: 'CC0',
    category: 'Humanoid GLB',
    description: 'CC0 rigged space explorer avatar — great for giant-planet & micro-explorer art.',
    url: 'https://cdn.jsdelivr.net/gh/PolygonalMind/initiative-opensource-release@main/PolygonalMind_OpenSource/2003_100AvatarsR1AssetPack/48_Astronaut/48_Astronaut.vrm',
    previewAccent: '#f8fafc',
  },
  {
    id: 'vrm_sample_1',
    name: 'VRM Anime Girl (Mouth Rig)',
    author: 'Pixiv three-vrm (MIT)',
    license: 'MIT',
    category: 'Anime VRM',
    supportsMouth: true,
    description: 'High-detail MIT VRM 1.0 anime model with full expression & mouth morph targets (~10 MB).',
    url: 'https://cdn.jsdelivr.net/gh/pixiv/three-vrm@dev/packages/three-vrm/examples/models/VRM1_Constraint_Twist_Sample.vrm',
    previewAccent: '#ec4899',
  },
  {
    id: 'three_xbot',
    name: 'X-Bot Articulated',
    author: 'Three.js / Mixamo Sample',
    license: 'MIT',
    category: 'Humanoid GLB',
    description: 'Clean humanoid robot mannequin with full Mixamo skeleton and fingers.',
    url: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/Xbot.glb',
    previewAccent: '#38bdf8',
  },
  {
    id: 'three_soldier',
    name: 'Tactical Soldier',
    author: 'Three.js Examples',
    license: 'MIT',
    category: 'Humanoid GLB',
    description: 'Realistic clothed human figure with full humanoid rig and props silhouette.',
    url: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/Soldier.glb',
    previewAccent: '#34d399',
  },
  {
    id: 'three_michelle',
    name: 'Michelle Character',
    author: 'Three.js / Mixamo Sample',
    license: 'MIT',
    category: 'Humanoid GLB',
    description: 'Stylized female character with complete body and finger rigging.',
    url: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/Michelle.glb',
    previewAccent: '#f59e0b',
  },
  {
    id: 'three_robot',
    name: 'Expressive Bot',
    author: 'Tomás Laulhé (CC0)',
    license: 'CC0',
    category: 'Stylized GLB',
    description: 'Cartoon/stylized CC0 character rig with exaggerated proportions.',
    url: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/RobotExpressive/RobotExpressive.glb',
    previewAccent: '#fb923c',
  },
  {
    id: 'khronos_cesium',
    name: 'Cesium Man',
    author: 'Khronos glTF Samples',
    license: 'CC-BY 4.0',
    category: 'Humanoid GLB',
    description: 'Classic lightweight rigged human test model from Khronos Group.',
    url: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/CesiumMan/glTF-Binary/CesiumMan.glb',
    previewAccent: '#60a5fa',
  },
  {
    id: 'khronos_rigged_figure',
    name: 'Khronos Figure',
    author: 'Khronos glTF Samples',
    license: 'CC-BY 4.0',
    category: 'Humanoid GLB',
    description: 'Minimalist rigged figure mesh for silhouette & structural studies.',
    url: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/RiggedFigure/glTF-Binary/RiggedFigure.glb',
    previewAccent: '#94a3b8',
  },
];

export const FREE_MODEL_REPOSITORIES = [
  {
    name: 'PolygonalMind 100+ Avatars (CC0 VRM)',
    license: 'CC0 Public Domain',
    desc: '150+ free CC0 VRM avatars including furry/anthro animals, monsters & sci-fi rigs',
    url: 'https://github.com/PolygonalMind/initiative-opensource-release',
  },
  {
    name: 'VRoid Hub — Free Furry / Anime VRM',
    license: 'Open / VRM',
    desc: 'Downloadable VRM models with mouth morphs (drop .vrm directly into MacroArtPoser!)',
    url: 'https://hub.vroid.com/en/models?is_downloadable=1',
  },
  {
    name: 'Booth.pm — Free Furry / Kemono VRM',
    license: 'Free / Creator Terms',
    desc: 'Search free downloadable Kemono & furry VRM/GLB avatars with jaw/mouth blendshapes',
    url: 'https://booth.pm/en/search/vrm%20furry?max_price=0',
  },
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
    desc: 'Filter by Downloadable + Rigged + glTF (.glb) — search furry, anthro, or humanoid',
    url: 'https://sketchfab.com/3d-models?features=downloadable&sort_by=-likeCount&q=rigged+furry+character',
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
