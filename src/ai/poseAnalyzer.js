import * as THREE from 'three';
import { createEmptyPose, mirrorPose } from '../rig/unifiedRig.js';

/**
 * AI Image / Photo / Artwork Pose Analyzer
 * - Loads Google MediaPipe PoseLandmarker (@mediapipe/tasks-vision) in-browser
 * - Outputs both 2D normalized keypoints (editable by dragging over the image)
 *   and 3D metric world landmarks for depth-aware 3D pose reconstruction.
 * - Solves exact hierarchical canonical bone quaternions for MacroArtPoser's Unified Rig.
 */

export const ANALYZER_KEYPOINTS = [
  { id: 'nose', mpIdx: 0, label: 'Head / Nose', color: '#f59e0b' },
  { id: 'leftShoulder', mpIdx: 11, label: 'L Shoulder', color: '#38bdf8' },
  { id: 'rightShoulder', mpIdx: 12, label: 'R Shoulder', color: '#fb7185' },
  { id: 'leftElbow', mpIdx: 13, label: 'L Elbow', color: '#38bdf8' },
  { id: 'rightElbow', mpIdx: 14, label: 'R Elbow', color: '#fb7185' },
  { id: 'leftWrist', mpIdx: 15, label: 'L Wrist', color: '#7dd3fc' },
  { id: 'rightWrist', mpIdx: 16, label: 'R Wrist', color: '#fda4af' },
  { id: 'leftHip', mpIdx: 23, label: 'L Hip', color: '#34d399' },
  { id: 'rightHip', mpIdx: 24, label: 'R Hip', color: '#fbbf24' },
  { id: 'leftKnee', mpIdx: 25, label: 'L Knee', color: '#34d399' },
  { id: 'rightKnee', mpIdx: 26, label: 'R Knee', color: '#fbbf24' },
  { id: 'leftAnkle', mpIdx: 27, label: 'L Ankle', color: '#6ee7b7' },
  { id: 'rightAnkle', mpIdx: 28, label: 'R Ankle', color: '#fde68a' },
  { id: 'leftFoot', mpIdx: 31, label: 'L Toe', color: '#a7f3d0' },
  { id: 'rightFoot', mpIdx: 32, label: 'R Toe', color: '#fef08a' },
];

export const ANALYZER_EDGES = [
  ['leftShoulder', 'rightShoulder', '#e2e8f0'],
  ['leftHip', 'rightHip', '#e2e8f0'],
  ['leftShoulder', 'leftHip', '#94a3b8'],
  ['rightShoulder', 'rightHip', '#94a3b8'],
  ['leftShoulder', 'leftElbow', '#38bdf8'],
  ['leftElbow', 'leftWrist', '#7dd3fc'],
  ['rightShoulder', 'rightElbow', '#fb7185'],
  ['rightElbow', 'rightWrist', '#fda4af'],
  ['leftHip', 'leftKnee', '#34d399'],
  ['leftKnee', 'leftAnkle', '#6ee7b7'],
  ['leftAnkle', 'leftFoot', '#a7f3d0'],
  ['rightHip', 'rightKnee', '#fbbf24'],
  ['rightKnee', 'rightAnkle', '#fde68a'],
  ['rightAnkle', 'rightFoot', '#fef08a'],
];

let landmarkerPromise = null;

async function getPoseLandmarker(onStatus) {
  if (landmarkerPromise) return landmarkerPromise;

  landmarkerPromise = (async () => {
    onStatus?.('Loading MediaPipe AI Pose Engine (first run downloads WASM + model)...');
    const mp = await import(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/vision_bundle.mjs'
    );
    const { FilesetResolver, PoseLandmarker } = mp;
    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm'
    );

    const modelUrls = [
      'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task',
      'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
    ];

    let lastErr;
    for (const modelAssetPath of modelUrls) {
      try {
        const landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath,
            delegate: 'GPU',
          },
          runningMode: 'IMAGE',
          numPoses: 1,
          minPoseDetectionConfidence: 0.25,
          minPosePresenceConfidence: 0.25,
        });
        return landmarker;
      } catch (err) {
        lastErr = err;
        try {
          const landmarkerCpu = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath, delegate: 'CPU' },
            runningMode: 'IMAGE',
            numPoses: 1,
            minPoseDetectionConfidence: 0.25,
            minPosePresenceConfidence: 0.25,
          });
          return landmarkerCpu;
        } catch (cpuErr) {
          lastErr = cpuErr;
        }
      }
    }
    throw lastErr || new Error('Failed to initialize MediaPipe PoseLandmarker');
  })().catch((err) => {
    landmarkerPromise = null;
    throw err;
  });

  return landmarkerPromise;
}

/**
 * Default manual starter skeleton (normalized 0..1 image coords) for drawings/abstract art
 * where the artist wants to trace/place joints manually.
 */
export function createStarterKeypoints() {
  return {
    nose: { x: 0.5, y: 0.16, z: 0.05, score: 1 },
    leftShoulder: { x: 0.59, y: 0.28, z: 0, score: 1 },
    rightShoulder: { x: 0.41, y: 0.28, z: 0, score: 1 },
    leftElbow: { x: 0.67, y: 0.42, z: -0.02, score: 1 },
    rightElbow: { x: 0.33, y: 0.42, z: -0.02, score: 1 },
    leftWrist: { x: 0.72, y: 0.55, z: -0.04, score: 1 },
    rightWrist: { x: 0.28, y: 0.55, z: -0.04, score: 1 },
    leftHip: { x: 0.56, y: 0.54, z: 0, score: 1 },
    rightHip: { x: 0.44, y: 0.54, z: 0, score: 1 },
    leftKnee: { x: 0.58, y: 0.73, z: -0.02, score: 1 },
    rightKnee: { x: 0.42, y: 0.73, z: -0.02, score: 1 },
    leftAnkle: { x: 0.59, y: 0.90, z: 0, score: 1 },
    rightAnkle: { x: 0.41, y: 0.90, z: 0, score: 1 },
    leftFoot: { x: 0.62, y: 0.93, z: -0.08, score: 1 },
    rightFoot: { x: 0.38, y: 0.93, z: -0.08, score: 1 },
  };
}

/**
 * Run AI pose detection on an HTMLImageElement or HTMLCanvasElement.
 * Returns { detected, keypoints, avgConfidence, usedWorld3D, message }
 */
export async function analyzeImagePose(imageEl, onStatus) {
  try {
    const landmarker = await getPoseLandmarker(onStatus);
    onStatus?.('Analyzing human pose landmarks from image...');
    const res = landmarker.detect(imageEl);

    if (!res?.landmarks?.length) {
      return {
        detected: false,
        keypoints: createStarterKeypoints(),
        avgConfidence: 0,
        usedWorld3D: false,
        message:
          'No automatic person detected (common on rough sketches or partial crops). A starter skeleton has been placed — drag the joints onto your artwork and click Apply!',
      };
    }

    const lm2d = res.landmarks[0];
    const lm3d = res.worldLandmarks?.[0] || null;
    const keypoints = {};
    let scoreSum = 0;

    for (const spec of ANALYZER_KEYPOINTS) {
      const p2 = lm2d[spec.mpIdx];
      const p3 = lm3d ? lm3d[spec.mpIdx] : null;
      const score = p2?.visibility ?? 0.9;
      scoreSum += score;
      keypoints[spec.id] = {
        x: THREE.MathUtils.clamp(p2?.x ?? 0.5, 0.01, 0.99),
        y: THREE.MathUtils.clamp(p2?.y ?? 0.5, 0.01, 0.99),
        z: p3 ? p3.z : (p2?.z ?? 0) * 0.5,
        wx: p3 ? p3.x : null,
        wy: p3 ? p3.y : null,
        wz: p3 ? p3.z : null,
        score,
        manuallyEdited: false,
      };
    }

    const avgConfidence = scoreSum / ANALYZER_KEYPOINTS.length;
    return {
      detected: true,
      keypoints,
      avgConfidence,
      usedWorld3D: Boolean(lm3d),
      message: `Detected 15 key joints (${Math.round(avgConfidence * 100)}% avg confidence). You can drag any joint on the image to refine stylized proportions before applying.`,
    };
  } catch (err) {
    console.warn('MediaPipe PoseLandmarker unavailable, falling back to manual editor:', err);
    return {
      detected: false,
      keypoints: createStarterKeypoints(),
      avgConfidence: 0,
      usedWorld3D: false,
      message:
        'AI model could not be fetched (offline/CDN blocked). Manual 2D-to-3D Skeleton Editor is ready — drag the joints onto your image to reconstruct the 3D pose!',
    };
  }
}

/**
 * Convert editable keypoints (2D image coords + optional 3D world depth)
 * into a full Canonical Pose for MacroArtPoser's Unified Humanoid Rig.
 *
 * Coordinate convention:
 *   MediaPipe image: +x right, +y down, -z toward camera
 *   Canonical 3D Rig (+Z facing camera, +Y up, +X character's left):
 *     3D X =  (x - hipMid.x)
 *     3D Y = -(y - hipMid.y)
 *     3D Z = -z * depthScale
 */
export function solveCanonicalPoseFromKeypoints(keypoints, options = {}) {
  const {
    aspect = 1.0,
    depthStrength = 0.75,
    facingBack = false,
    mirrorResult = false,
  } = options;

  const hipL2 = keypoints.leftHip;
  const hipR2 = keypoints.rightHip;
  const hipMidX = (hipL2.x + hipR2.x) * 0.5;
  const hipMidY = (hipL2.y + hipR2.y) * 0.5;
  const hipMidZ = ((hipL2.z || 0) + (hipR2.z || 0)) * 0.5;

  // Compute reference torso scale in image space so 2D coords match metric scale (~0.52m torso)
  const shMidX = (keypoints.leftShoulder.x + keypoints.rightShoulder.x) * 0.5;
  const shMidY = (keypoints.leftShoulder.y + keypoints.rightShoulder.y) * 0.5;
  const torso2DLen = Math.max(0.05, Math.hypot((shMidX - hipMidX) * aspect, shMidY - hipMidY));
  const metricScale = 0.52 / torso2DLen;

  // Build 3D points in canonical character space
  const pts = {};
  for (const spec of ANALYZER_KEYPOINTS) {
    const k = keypoints[spec.id];
    const x2 = (k.x - hipMidX) * aspect * metricScale;
    const y2 = -(k.y - hipMidY) * metricScale;

    // Blend AI world Z with edited 2D coords cleanly
    let zVal = -(k.z - hipMidZ) * depthStrength;
    if (k.manuallyEdited) {
      zVal *= 0.45; // Keep manually dragged joints closer to the visual plane
    }
    if (facingBack) {
      zVal = -zVal;
    }

    pts[spec.id] = new THREE.Vector3(x2, y2, zVal);
  }

  const hipMid = pts.leftHip.clone().add(pts.rightHip).multiplyScalar(0.5);
  const shMid = pts.leftShoulder.clone().add(pts.rightShoulder).multiplyScalar(0.5);

  const pose = createEmptyPose();

  // Helper: construct orthonormal right-handed rotation matrix from (xAxis, yAxis)
  const quatFromAxes = (xHint, yHint) => {
    const y = yHint.clone().normalize();
    const x = xHint.clone();
    x.addScaledVector(y, -x.dot(y));
    if (x.lengthSq() < 1e-5) x.set(1, 0, 0);
    x.normalize();
    const z = new THREE.Vector3().crossVectors(x, y).normalize();
    const xOrtho = new THREE.Vector3().crossVectors(y, z).normalize();
    const mat = new THREE.Matrix4().makeBasis(xOrtho, y, z);
    return new THREE.Quaternion().setFromRotationMatrix(mat);
  };

  // 1. Pelvis / Hips orientation
  const hipLeftVec = pts.leftHip.clone().sub(pts.rightHip);
  if (hipLeftVec.lengthSq() < 1e-5) hipLeftVec.set(1, 0, 0);
  const spineUpVec = shMid.clone().sub(hipMid);
  if (spineUpVec.lengthSq() < 1e-5) spineUpVec.set(0, 1, 0);

  let qHips = quatFromAxes(hipLeftVec, spineUpVec);
  // Keep pelvis roll/pitch sensible on noisy 2D inputs
  const eHips = new THREE.Euler().setFromQuaternion(qHips, 'YXZ');
  eHips.x = THREE.MathUtils.clamp(eHips.x, -1.1, 1.1);
  eHips.z = THREE.MathUtils.clamp(eHips.z, -0.75, 0.75);
  qHips.setFromEuler(eHips);

  pose.bones.Hips = [qHips.x, qHips.y, qHips.z, qHips.w];

  // 2. Chest / Spine distributed smoothly across Spine -> Spine1 -> Spine2
  const shLeftVec = pts.leftShoulder.clone().sub(pts.rightShoulder);
  if (shLeftVec.lengthSq() < 1e-5) shLeftVec.copy(hipLeftVec);
  const qChestWorld = quatFromAxes(shLeftVec, spineUpVec);
  const qTorsoDelta = qHips.clone().invert().multiply(qChestWorld).normalize();
  const idQ = new THREE.Quaternion();

  const qSpine = new THREE.Quaternion().slerpQuaternions(idQ, qTorsoDelta, 0.34);
  const qSpine1 = new THREE.Quaternion().slerpQuaternions(idQ, qTorsoDelta, 0.34);
  const qSpine2 = new THREE.Quaternion().slerpQuaternions(idQ, qTorsoDelta, 0.32);

  pose.bones.Spine = [qSpine.x, qSpine.y, qSpine.z, qSpine.w];
  pose.bones.Spine1 = [qSpine1.x, qSpine1.y, qSpine1.z, qSpine1.w];
  pose.bones.Spine2 = [qSpine2.x, qSpine2.y, qSpine2.z, qSpine2.w];

  const qUpperChestWorld = qHips
    .clone()
    .multiply(qSpine)
    .multiply(qSpine1)
    .multiply(qSpine2)
    .normalize();

  // 3. Neck & Head orientation from ShoulderMid -> Nose
  const neckVec = pts.nose.clone().sub(shMid);
  if (neckVec.lengthSq() > 1e-4) {
    const neckLocal = neckVec.clone().applyQuaternion(qUpperChestWorld.clone().invert()).normalize();
    // Slight forward bias because nose is anterior to neck center
    const headDir = new THREE.Vector3(neckLocal.x, Math.max(0.25, neckLocal.y), neckLocal.z * 0.5).normalize();
    const qHeadTotal = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), headDir);
    const qNeck = new THREE.Quaternion().slerpQuaternions(idQ, qHeadTotal, 0.45);
    const qHead = new THREE.Quaternion().slerpQuaternions(idQ, qHeadTotal, 0.55);
    pose.bones.Neck = [qNeck.x, qNeck.y, qNeck.z, qNeck.w];
    pose.bones.Head = [qHead.x, qHead.y, qHead.z, qHead.w];
  }

  // 4. Helper for 2-segment limb solving (Arms and Legs)
  const solveLimbChain = (
    parentWorldQ,
    restAxis,
    pStart,
    pMid,
    pEnd,
    upperId,
    lowerId
  ) => {
    const v1World = pMid.clone().sub(pStart);
    if (v1World.lengthSq() < 1e-5) return parentWorldQ;
    v1World.normalize();

    const v1Local = v1World.clone().applyQuaternion(parentWorldQ.clone().invert()).normalize();
    const qUpperLocal = new THREE.Quaternion().setFromUnitVectors(restAxis, v1Local);
    pose.bones[upperId] = [qUpperLocal.x, qUpperLocal.y, qUpperLocal.z, qUpperLocal.w];

    const upperWorldQ = parentWorldQ.clone().multiply(qUpperLocal).normalize();

    const v2World = pEnd.clone().sub(pMid);
    if (v2World.lengthSq() < 1e-5) return upperWorldQ;
    v2World.normalize();

    const v2Local = v2World.clone().applyQuaternion(upperWorldQ.clone().invert()).normalize();
    const qLowerLocal = new THREE.Quaternion().setFromUnitVectors(restAxis, v2Local);
    pose.bones[lowerId] = [qLowerLocal.x, qLowerLocal.y, qLowerLocal.z, qLowerLocal.w];

    return upperWorldQ.clone().multiply(qLowerLocal).normalize();
  };

  // Arms: canonical LeftArm rests along (+1, 0, 0), RightArm along (-1, 0, 0)
  solveLimbChain(
    qUpperChestWorld,
    new THREE.Vector3(1, 0, 0),
    pts.leftShoulder,
    pts.leftElbow,
    pts.leftWrist,
    'LeftArm',
    'LeftForeArm'
  );
  solveLimbChain(
    qUpperChestWorld,
    new THREE.Vector3(-1, 0, 0),
    pts.rightShoulder,
    pts.rightElbow,
    pts.rightWrist,
    'RightArm',
    'RightForeArm'
  );

  // Legs: canonical UpLeg & Leg rest along (0, -1, 0)
  const leftAnkleWorldQ = solveLimbChain(
    qHips,
    new THREE.Vector3(0, -1, 0),
    pts.leftHip,
    pts.leftKnee,
    pts.leftAnkle,
    'LeftUpLeg',
    'LeftLeg'
  );
  const rightAnkleWorldQ = solveLimbChain(
    qHips,
    new THREE.Vector3(0, -1, 0),
    pts.rightHip,
    pts.rightKnee,
    pts.rightAnkle,
    'RightUpLeg',
    'RightLeg'
  );

  // Subtle foot pitch from Ankle -> Toe
  const solveFoot = (ankleWorldQ, pAnkle, pFoot, footId) => {
    const vf = pFoot.clone().sub(pAnkle);
    if (vf.lengthSq() < 1e-4) return;
    vf.normalize();
    const localDir = vf.applyQuaternion(ankleWorldQ.clone().invert()).normalize();
    const qf = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -0.2, 0.98).normalize(), localDir);
    const ef = new THREE.Euler().setFromQuaternion(qf, 'XYZ');
    ef.x = THREE.MathUtils.clamp(ef.x, -0.8, 0.9);
    ef.y = THREE.MathUtils.clamp(ef.y, -0.45, 0.45);
    ef.z = THREE.MathUtils.clamp(ef.z, -0.4, 0.4);
    qf.setFromEuler(ef);
    pose.bones[footId] = [qf.x, qf.y, qf.z, qf.w];
  };

  solveFoot(leftAnkleWorldQ, pts.leftAnkle, pts.leftFoot, 'LeftFoot');
  solveFoot(rightAnkleWorldQ, pts.rightAnkle, pts.rightFoot, 'RightFoot');

  // Estimate vertical hip offset if crouched/sitting/jumping
  const legDrop = Math.max(
    hipMid.y - pts.leftAnkle.y,
    hipMid.y - pts.rightAnkle.y
  );
  const clampedHipOffsetY = THREE.MathUtils.clamp(legDrop - 0.85, -0.65, 0.45);
  pose.hipsOffset = [0, clampedHipOffsetY, 0];

  return mirrorResult ? mirrorPose(pose) : pose;
}

/**
 * Generate a clean built-in sample reference figure illustration on an offscreen canvas
 * so users can test the AI Photo/Art Pose Analyzer with one click.
 */
export function generateSampleReferenceArt(variant = 'action') {
  const c = document.createElement('canvas');
  c.width = 480;
  c.height = 600;
  const ctx = c.getContext('2d');

  // Studio warm paper backdrop
  const grad = ctx.createLinearGradient(0, 0, 0, 600);
  grad.addColorStop(0, '#f3efe6');
  grad.addColorStop(1, '#dfd8ca');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 480, 600);

  // Subtle floor horizon
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(40, 520);
  ctx.lineTo(440, 520);
  ctx.stroke();

  const drawLimb = (x1, y1, x2, y2, r1, r2) => {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const nx = -Math.sin(angle);
    const ny = Math.cos(angle);
    ctx.beginPath();
    ctx.moveTo(x1 + nx * r1, y1 + ny * r1);
    ctx.lineTo(x2 + nx * r2, y2 + ny * r2);
    ctx.arc(x2, y2, r2, angle + Math.PI / 2, angle - Math.PI / 2, true);
    ctx.lineTo(x1 - nx * r1, y1 - ny * r1);
    ctx.arc(x1, y1, r1, angle - Math.PI / 2, angle + Math.PI / 2, true);
    ctx.closePath();
    ctx.fill();
  };

  ctx.fillStyle = '#252a34';

  if (variant === 'kick') {
    // High kick silhouette artwork
    const kp = {
      head: [215, 118],
      neck: [220, 152],
      lSh: [252, 178],
      rSh: [188, 172],
      lEl: [288, 224],
      lWr: [256, 256],
      rEl: [148, 198],
      rWr: [122, 162],
      lHip: [248, 294],
      rHip: [204, 286],
      lKn: [242, 405],
      lAnk: [236, 512],
      rKn: [315, 240],
      rAnk: [406, 178],
    };
    ctx.beginPath();
    ctx.ellipse(kp.head[0], kp.head[1], 24, 30, -0.15, 0, Math.PI * 2);
    ctx.fill();
    drawLimb(...kp.neck, (kp.lHip[0] + kp.rHip[0]) / 2, (kp.lHip[1] + kp.rHip[1]) / 2, 32, 26);
    drawLimb(...kp.lSh, ...kp.lEl, 15, 12);
    drawLimb(...kp.lEl, ...kp.lWr, 12, 9);
    drawLimb(...kp.rSh, ...kp.rEl, 15, 12);
    drawLimb(...kp.rEl, ...kp.rWr, 12, 9);
    drawLimb(...kp.lHip, ...kp.lKn, 21, 15);
    drawLimb(...kp.lKn, ...kp.lAnk, 15, 10);
    drawLimb(...kp.rHip, ...kp.rKn, 21, 15);
    drawLimb(...kp.rKn, ...kp.rAnk, 15, 10);
  } else {
    // Heroic action stance artwork
    const kp = {
      head: [244, 104],
      neck: [242, 144],
      lSh: [292, 168],
      rSh: [194, 174],
      lEl: [345, 132],
      lWr: [388, 84],
      rEl: [152, 236],
      rWr: [188, 268],
      lHip: [272, 302],
      rHip: [212, 300],
      lKn: [314, 412],
      lAnk: [324, 516],
      rKn: [176, 412],
      rAnk: [158, 516],
    };
    ctx.beginPath();
    ctx.ellipse(kp.head[0], kp.head[1], 25, 31, 0.06, 0, Math.PI * 2);
    ctx.fill();
    drawLimb(...kp.neck, (kp.lHip[0] + kp.rHip[0]) / 2, (kp.lHip[1] + kp.rHip[1]) / 2, 36, 28);
    drawLimb(...kp.lSh, ...kp.lEl, 16, 13);
    drawLimb(...kp.lEl, ...kp.lWr, 13, 9);
    drawLimb(...kp.rSh, ...kp.rEl, 16, 13);
    drawLimb(...kp.rEl, ...kp.rWr, 13, 9);
    drawLimb(...kp.lHip, ...kp.lKn, 22, 15);
    drawLimb(...kp.lKn, ...kp.lAnk, 15, 10);
    drawLimb(...kp.rHip, ...kp.rKn, 22, 15);
    drawLimb(...kp.rKn, ...kp.rAnk, 15, 10);
  }

  return c.toDataURL('image/png');
}
