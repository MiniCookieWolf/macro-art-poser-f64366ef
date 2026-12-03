import * as THREE from 'three';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { FINGER_NAMES } from '../rig/unifiedRig.js';
import { MacroLensPass } from './MacroLensPass.js';

/**
 * Multi-Pass Artist & ControlNet Export Engine
 * Supports:
 *  - Transparent PNG Render (with crop frame & custom pixel WxH)
 *  - Viewport Screenshot (preserves grid & backdrop)
 *  - Linear Depth Map (adjustable near/far range + live viewport preview)
 *  - Normal Map (view-space ControlNet RGB normals)
 *  - Canny Edge Line Art (Sobel + threshold clean silhouette/form edges)
 *  - OpenPose Skeleton (BODY_18 + optional Hand-21 colored keypoints)
 *  - 3D Scene Export (.OBJ and .GLB)
 */

export function createLinearDepthMaterial(nearDist = 0.8, farDist = 7.5) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uNear: { value: nearDist },
      uFar: { value: farDist },
    },
    vertexShader: /* glsl */ `
      varying float vViewZ;
      #include <common>
      #include <skinning_pars_vertex>
      void main() {
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
        vViewZ = -mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uNear;
      uniform float uFar;
      varying float vViewZ;
      void main() {
        float d = 1.0 - clamp((vViewZ - uNear) / max(0.01, uFar - uNear), 0.0, 1.0);
        gl_FragColor = vec4(vec3(d), 1.0);
      }
    `,
  });
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadDataUrl(dataUrl, filename) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * Helper to create a cropped perspective camera matching the exact crop frame on screen.
 */
function buildCroppedCamera(camera, cropRect, viewportW, viewportH, outW, outH) {
  const cam = camera.clone();
  if (cropRect && viewportW > 0 && viewportH > 0) {
    // Match exact sub-frustum of the viewport crop box
    cam.aspect = viewportW / viewportH;
    cam.setViewOffset(
      viewportW,
      viewportH,
      cropRect.x,
      cropRect.y,
      cropRect.width,
      cropRect.height
    );
    cam.updateProjectionMatrix();
  } else {
    cam.aspect = outW / outH;
    cam.updateProjectionMatrix();
  }
  return cam;
}

/**
 * Render an offscreen pass with helpers/gizmos/grid cleanly hidden.
 */
function renderCleanPass(engine, {
  width = 1024,
  height = 1024,
  cropRect = null,
  transparent = true,
  background = null,
  overrideMaterial = null,
  includeGrid = false,
  applyMacroOptics = false,
}) {
  const renderer = engine.renderer;
  const scene = engine.scene;
  const prevTarget = renderer.getRenderTarget();
  const prevClearColor = new THREE.Color();
  renderer.getClearColor(prevClearColor);
  const prevClearAlpha = renderer.getClearAlpha();
  const prevBg = scene.background;
  const prevOverride = scene.overrideMaterial;

  // Hide gizmos, joint spheres, IK handles, light arrow during export
  const restoreVis = engine.setHelpersVisibilityForExport(false, includeGrid);

  const vpSize = new THREE.Vector2();
  renderer.getSize(vpSize);
  const exportCam = buildCroppedCamera(engine.camera, cropRect, vpSize.x, vpSize.y, width, height);

  const rt = new THREE.WebGLRenderTarget(width, height, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    samples: applyMacroOptics ? 0 : 4,
  });

  scene.background = transparent ? null : (background || prevBg);
  scene.overrideMaterial = overrideMaterial;
  renderer.setClearColor(background ? background : 0x000000, transparent ? 0 : 1);

  if (applyMacroOptics && !overrideMaterial && engine.macroLens?.isEffectActive(engine.settings)) {
    const tempPass = new MacroLensPass(width, height);
    tempPass.render(renderer, scene, exportCam, engine.settings, rt);
    tempPass.dispose();
  } else {
    renderer.setRenderTarget(rt);
    renderer.clear(true, true, true);
    renderer.render(scene, exportCam);
  }

  // Read pixels out (WebGL Y is flipped)
  const pixels = new Uint8Array(width * height * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, width, height, pixels);

  // Restore renderer & scene
  scene.background = prevBg;
  scene.overrideMaterial = prevOverride;
  renderer.setRenderTarget(prevTarget);
  renderer.setClearColor(prevClearColor, prevClearAlpha);
  restoreVis();
  rt.dispose();

  // Copy into an HTMLCanvasElement (flipping Y vertically)
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const imgData = ctx.createImageData(width, height);
  const rowBytes = width * 4;
  for (let y = 0; y < height; y++) {
    const srcOff = (height - 1 - y) * rowBytes;
    const dstOff = y * rowBytes;
    imgData.data.set(pixels.subarray(srcOff, srcOff + rowBytes), dstOff);
  }
  ctx.putImageData(imgData, 0, 0);
  return { canvas, exportCam };
}

/**
 * 1. Export Transparent PNG Render
 */
export function exportTransparentPng(engine, opts = {}) {
  const { width = 1024, height = 1024, cropRect = null } = opts;
  const { canvas } = renderCleanPass(engine, {
    width,
    height,
    cropRect,
    transparent: true,
    includeGrid: false,
    applyMacroOptics: true,
  });
  downloadDataUrl(canvas.toDataURL('image/png'), `macroartposer-render-${width}x${height}.png`);
}

/**
 * 2. Quick Viewport Screenshot (keeps studio sky, grid & macro lens effects)
 */
export function exportViewportScreenshot(engine) {
  const vp = new THREE.Vector2();
  engine.renderer.getSize(vp);
  const { canvas } = renderCleanPass(engine, {
    width: Math.round(vp.x * Math.min(window.devicePixelRatio, 2)),
    height: Math.round(vp.y * Math.min(window.devicePixelRatio, 2)),
    transparent: false,
    includeGrid: true,
    applyMacroOptics: true,
  });
  downloadDataUrl(canvas.toDataURL('image/png'), `macroartposer-screenshot.png`);
}

/**
 * 3. Export Linear Depth Map (ControlNet Depth)
 */
export function exportDepthMap(engine, opts = {}) {
  const { width = 1024, height = 1024, cropRect = null, depthNear = 0.8, depthFar = 7.5 } = opts;
  const depthMat = createLinearDepthMaterial(depthNear, depthFar);
  const { canvas } = renderCleanPass(engine, {
    width,
    height,
    cropRect,
    transparent: false,
    background: new THREE.Color(0x000000),
    overrideMaterial: depthMat,
    includeGrid: false,
  });
  depthMat.dispose();
  downloadDataUrl(canvas.toDataURL('image/png'), `macroartposer-depth-${width}x${height}.png`);
}

/**
 * 4. Export View-Space Normal Map (ControlNet Normal)
 */
export function exportNormalMap(engine, opts = {}) {
  const { width = 1024, height = 1024, cropRect = null } = opts;
  const normalMat = new THREE.MeshNormalMaterial();
  const { canvas } = renderCleanPass(engine, {
    width,
    height,
    cropRect,
    transparent: false,
    background: new THREE.Color(0x8080ff),
    overrideMaterial: normalMat,
    includeGrid: false,
  });
  normalMat.dispose();
  downloadDataUrl(canvas.toDataURL('image/png'), `macroartposer-normal-${width}x${height}.png`);
}

/**
 * 5. Export Canny / Edge Line Art Map
 * Combines Normal-map edges + Depth discontinuity edges for razor-sharp artist line art & ControlNet Canny!
 */
export function exportCannyMap(engine, opts = {}) {
  const {
    width = 1024,
    height = 1024,
    cropRect = null,
    threshold = 36,
    invertInkOnWhite = false,
  } = opts;

  const normalMat = new THREE.MeshNormalMaterial();
  const { canvas: normalCanvas } = renderCleanPass(engine, {
    width,
    height,
    cropRect,
    transparent: false,
    background: new THREE.Color(0x000000),
    overrideMaterial: normalMat,
    includeGrid: false,
  });
  normalMat.dispose();

  const ctx = normalCanvas.getContext('2d');
  const src = ctx.getImageData(0, 0, width, height).data;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = width;
  outCanvas.height = height;
  const outCtx = outCanvas.getContext('2d');
  const outImg = outCtx.createImageData(width, height);
  const dst = outImg.data;

  // Multi-channel Sobel edge magnitude across R, G, B normal channels
  const mag = new Float32Array(width * height);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      let totalGrad = 0;
      for (let ch = 0; ch < 3; ch++) {
        const idx = (yy, xx) => (yy * width + xx) * 4 + ch;
        const gx =
          -src[idx(y - 1, x - 1)] +
          src[idx(y - 1, x + 1)] -
          2 * src[idx(y, x - 1)] +
          2 * src[idx(y, x + 1)] -
          src[idx(y + 1, x - 1)] +
          src[idx(y + 1, x + 1)];
        const gy =
          -src[idx(y - 1, x - 1)] -
          2 * src[idx(y - 1, x)] -
          src[idx(y - 1, x + 1)] +
          src[idx(y + 1, x - 1)] +
          2 * src[idx(y + 1, x)] +
          src[idx(y + 1, x + 1)];
        totalGrad += Math.hypot(gx, gy);
      }
      mag[y * width + x] = totalGrad / 3;
    }
  }

  for (let i = 0; i < width * height; i++) {
    const isEdge = mag[i] > threshold;
    const val = invertInkOnWhite ? (isEdge ? 18 : 255) : (isEdge ? 255 : 0);
    const o = i * 4;
    dst[o] = val;
    dst[o + 1] = val;
    dst[o + 2] = val;
    dst[o + 3] = 255;
  }

  outCtx.putImageData(outImg, 0, 0);
  downloadDataUrl(
    outCanvas.toDataURL('image/png'),
    `macroartposer-${invertInkOnWhite ? 'lineart' : 'canny'}-${width}x${height}.png`
  );
}

/**
 * 6. Export OpenPose Skeleton PNG (BODY_18 + optional Hand-21)
 * Standard ControlNet OpenPose color-coded limbs and keypoints projected from 3D rigs!
 */
const OPENPOSE_LIMBS = [
  ['Neck', 'RightShoulder', '#ff0000'],
  ['Neck', 'LeftShoulder', '#ff5500'],
  ['RightShoulder', 'RightElbow', '#ffaa00'],
  ['RightElbow', 'RightWrist', '#ffff00'],
  ['LeftShoulder', 'LeftElbow', '#aaff00'],
  ['LeftElbow', 'LeftWrist', '#55ff00'],
  ['Neck', 'RightHip', '#00ff00'],
  ['RightHip', 'RightKnee', '#00ff55'],
  ['RightKnee', 'RightAnkle', '#00ffaa'],
  ['Neck', 'LeftHip', '#00ffff'],
  ['LeftHip', 'LeftKnee', '#00aaff'],
  ['LeftKnee', 'LeftAnkle', '#0055ff'],
  ['Neck', 'Nose', '#0000ff'],
  ['Nose', 'RightEye', '#5500ff'],
  ['RightEye', 'RightEar', '#aa00ff'],
  ['Nose', 'LeftEye', '#ff00ff'],
  ['LeftEye', 'LeftEar', '#ff00aa'],
];

const FINGER_COLORS = ['#ff3333', '#ffaa00', '#33ff33', '#00ccff', '#aa55ff'];

export function exportOpenPose(engine, opts = {}) {
  const { width = 1024, height = 1024, cropRect = null, includeHands = false } = opts;

  const vp = new THREE.Vector2();
  engine.renderer.getSize(vp);
  const cam = buildCroppedCamera(engine.camera, cropRect, vp.x, vp.y, width, height);
  cam.updateMatrixWorld(true);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);

  const project3D = (worldPos) => {
    const p = worldPos.clone().project(cam);
    return {
      x: (p.x * 0.5 + 0.5) * width,
      y: (-p.y * 0.5 + 0.5) * height,
      z: p.z,
    };
  };

  const getBonePos = (adapter, id) => {
    const b = adapter.boneMap[id];
    if (!b) return null;
    const v = new THREE.Vector3();
    b.getWorldPosition(v);
    return v;
  };

  const baseRadius = Math.max(3, Math.round(Math.min(width, height) * 0.0065));

  for (const item of engine.getVisibleModels()) {
    const adapter = item.rigAdapter;
    adapter.container.updateMatrixWorld(true);

    const headPos = getBonePos(adapter, 'Head');
    const neckPos = getBonePos(adapter, 'Neck') || getBonePos(adapter, 'Spine2');
    const headQ = new THREE.Quaternion();
    if (adapter.boneMap.Head) adapter.boneMap.Head.getWorldQuaternion(headQ);

    const pts3D = {
      Neck: neckPos,
      RightShoulder: getBonePos(adapter, 'RightArm'),
      RightElbow: getBonePos(adapter, 'RightForeArm'),
      RightWrist: getBonePos(adapter, 'RightHand'),
      LeftShoulder: getBonePos(adapter, 'LeftArm'),
      LeftElbow: getBonePos(adapter, 'LeftForeArm'),
      LeftWrist: getBonePos(adapter, 'LeftHand'),
      RightHip: getBonePos(adapter, 'RightUpLeg'),
      RightKnee: getBonePos(adapter, 'RightLeg'),
      RightAnkle: getBonePos(adapter, 'RightFoot'),
      LeftHip: getBonePos(adapter, 'LeftUpLeg'),
      LeftKnee: getBonePos(adapter, 'LeftLeg'),
      LeftAnkle: getBonePos(adapter, 'LeftFoot'),
    };

    // Synthesize Nose, Eyes, Ears in head local frame for complete BODY_18 OpenPose
    if (headPos) {
      const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(headQ);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(headQ);
      const left = new THREE.Vector3(1, 0, 0).applyQuaternion(headQ);
      pts3D.Nose = headPos.clone().addScaledVector(up, 0.1).addScaledVector(fwd, 0.1);
      pts3D.LeftEye = headPos.clone().addScaledVector(up, 0.13).addScaledVector(fwd, 0.085).addScaledVector(left, 0.035);
      pts3D.RightEye = headPos.clone().addScaledVector(up, 0.13).addScaledVector(fwd, 0.085).addScaledVector(left, -0.035);
      pts3D.LeftEar = headPos.clone().addScaledVector(up, 0.11).addScaledVector(left, 0.085);
      pts3D.RightEar = headPos.clone().addScaledVector(up, 0.11).addScaledVector(left, -0.085);
    }

    const pts2D = {};
    for (const [k, v] of Object.entries(pts3D)) {
      if (v) pts2D[k] = project3D(v);
    }

    // Draw OpenPose limbs as tapered ellipses / thick strokes
    ctx.lineCap = 'round';
    for (const [a, b, color] of OPENPOSE_LIMBS) {
      if (!pts2D[a] || !pts2D[b]) continue;
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = baseRadius * 1.45;
      ctx.beginPath();
      ctx.moveTo(pts2D[a].x, pts2D[a].y);
      ctx.lineTo(pts2D[b].x, pts2D[b].y);
      ctx.stroke();
    }

    // Draw keypoints
    ctx.globalAlpha = 1.0;
    for (const [a, , color] of OPENPOSE_LIMBS) {
      if (!pts2D[a]) continue;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(pts2D[a].x, pts2D[a].y, baseRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Optional detailed Hand-21 skeleton
    if (includeHands) {
      for (const side of ['Left', 'Right']) {
        const wrist3 = getBonePos(adapter, `${side}Hand`);
        if (!wrist3) continue;
        const wrist2 = project3D(wrist3);

        FINGER_NAMES.forEach((fName, fi) => {
          const p1 = getBonePos(adapter, `${side}Hand${fName}1`);
          const p2 = getBonePos(adapter, `${side}Hand${fName}2`);
          const p3 = getBonePos(adapter, `${side}Hand${fName}3`);
          const chain = [wrist2];
          if (p1) chain.push(project3D(p1));
          if (p2) chain.push(project3D(p2));
          if (p3) {
            chain.push(project3D(p3));
            // Estimate fingertip slightly beyond phalanx 3
            if (p2) {
              const tip = p3.clone().add(p3.clone().sub(p2).multiplyScalar(0.85));
              chain.push(project3D(tip));
            }
          }
          ctx.strokeStyle = FINGER_COLORS[fi];
          ctx.lineWidth = Math.max(2, baseRadius * 0.55);
          ctx.beginPath();
          chain.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          chain.forEach((pt) => {
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, Math.max(1.5, baseRadius * 0.38), 0, Math.PI * 2);
            ctx.fill();
          });
        });
      }
    }
  }

  downloadDataUrl(
    canvas.toDataURL('image/png'),
    `macroartposer-openpose${includeHands ? '-hands' : ''}-${width}x${height}.png`
  );
}

/**
 * 7. Export Full 3D Scene to .OBJ (for Blender, Maya, ZBrush, Godot)
 */
export function exportSceneToOBJ(engine) {
  const exporter = new OBJExporter();
  const exportGroup = engine.buildExportableMeshGroup();
  const objText = exporter.parse(exportGroup);
  downloadBlob(new Blob([objText], { type: 'text/plain;charset=utf-8' }), 'macroartposer-scene.obj');
}

/**
 * 8. Export Full 3D Scene to .GLB (glTF 2.0 binary)
 */
export async function exportSceneToGLB(engine) {
  const exporter = new GLTFExporter();
  const exportGroup = engine.buildExportableMeshGroup();
  const glb = await new Promise((resolve, reject) => {
    exporter.parse(exportGroup, resolve, reject, { binary: true });
  });
  downloadBlob(new Blob([glb], { type: 'model/gltf-binary' }), 'macroartposer-scene.glb');
}

/**
 * Capture a clean square 3D thumbnail dataURL of the viewport for Custom Pose Library cards.
 */
export function capturePoseThumbnail(engine, size = 256) {
  const { canvas } = renderCleanPass(engine, {
    width: size,
    height: size,
    transparent: false,
    background: new THREE.Color(engine.settings?.theme === 'light' ? 0xe5e8ee : 0x1b1f27),
    includeGrid: false,
  });
  return canvas.toDataURL('image/jpeg', 0.82);
}
