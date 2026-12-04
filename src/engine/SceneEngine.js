import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import {
  CORE_BONES,
  ALL_CANONICAL_BONES,
  clonePose,
  createEmptyPose,
  mirrorPose,
  mirrorLimbInPose,
  clampBoneQuaternion,
  getMirroredBoneName,
  mirrorQuaternionArray,
  applyHandPoseToCanonical,
} from '../rig/unifiedRig.js';
import {
  applyCanonicalPoseToRig,
  syncRigToCanonicalPose,
  rebuildRestCalibration,
  setRigMouthOpen,
} from '../rig/boneMapper.js';
import {
  buildProceduralModel,
  setModelColor,
  DEFAULT_BODY_SHAPE,
  applyModelBodyShape,
  isDefaultBodyShape,
} from '../rig/proceduralModels.js';
import { loadExternalRiggedModelFromUrl } from '../rig/openModelCatalog.js';
import { IK_CHAINS, solveTwoBoneIK, solveHipsIK } from '../rig/ikSolver.js';
import { buildProceduralProp } from '../library/propsLibrary.js';
import { BUILTIN_ANIMATIONS, evaluateAnimationClip } from '../library/animations.js';
import { createLinearDepthMaterial } from './ExportEngine.js';
import { MacroLensPass } from './MacroLensPass.js';

let _uidCounter = 1;
const uid = (prefix) => `${prefix}_${_uidCounter++}_${Math.random().toString(36).slice(2, 5)}`;

export class SceneEngine {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.items = new Map(); // id -> SceneItem (model | prop | image | group | light)
    this.selectedId = null;
    this.selectedJoint = null; // canonical bone ID when in FK joint mode
    this.selectedIK = null; // 'LeftHand' | 'RightHand' | 'LeftFoot' | 'RightFoot' | 'Hips'
    this.transformMode = 'translate'; // 'translate' | 'rotate' | 'scale'

    // Attach-to-Joint workflow state
    this.attachMode = {
      active: false,
      propId: null,
      targetModelId: null,
    };

    // Settings
    this.settings = {
      theme: 'light',
      showGrid: true,
      showFloor: true,
      shadows: true,
      showFK: true,
      showIK: true,
      jointLimits: true,
      liveSymmetry: false,
      silhouetteMode: false,
      compositionGuides: false,
      depthPreview: false,
      depthNear: 0.8,
      depthFar: 7.5,
      cameraLocked: false,
      fov: 42,
      ambientIntensity: 0.65,
      rimLightIntensity: 0.35,
      loadDefaultModel: true,
      // Macro Scale & Optical Lens Settings
      blurEnabled: false,
      focusDistance: 1.45,
      focusRange: 1.15,
      macroBlur: 0.0,
      fisheyeStrength: 0.0,
      scaleHaze: 0.0,
      scalePreset: 'normal',
      pickFocusMode: false,
      hideGizmos: false,
    };

    // Saved cameras
    this.savedCameras = [
      { id: 'cam_default', name: 'Studio 3/4', pos: [2.1, 1.55, 3.1], target: [0, 0.95, 0], fov: 42 },
      { id: 'cam_tiny_up', name: 'Tiny POV (Looking Up)', pos: [0.1, 0.11, 1.15], target: [0, 1.2, 0], fov: 82 },
    ];

    // Active animation state per selected model
    this.activeAnim = {
      modelId: null,
      clipId: null,
      playing: false,
      time: 0, // normalized 0..1
      duration: 1.2,
      inPlace: true,
      mirror: false,
    };

    // Undo / Redo history
    this.history = [];
    this.historyIndex = -1;
    this._isRestoringHistory = false;

    // Clipboard for pose copy/paste
    this.copiedPose = null;
    this.copiedHandPose = null;

    // Helper visual containers
    this.fkMarkers = []; // { mesh, boneId }
    this.ikMarkers = []; // { mesh, chainKey }
    this._raycaster = new THREE.Raycaster();
    this._pointer = new THREE.Vector2();
    this._pointerDownPos = { x: 0, y: 0 };
    this._activePointers = new Set();
    this._hadMultiTouch = false;
    this._isDraggingGizmo = false;
    this._markerBaseScale = 1.0;
    this.viewportProfile = null;
    this.activePremadeSceneId = null;
    this._ikProxy = new THREE.Object3D();
    this._ikProxy.name = 'IKProxy';

    this._initThree();
    this._initLights();
    this._initEnvironment();
    this._initControls();
    this._bindViewportEvents();

    // Start render loop
    this._clock = new THREE.Clock();
    this._animate = this._animate.bind(this);
    this._rafId = requestAnimationFrame(this._animate);
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    const dpr = Math.min(window.devicePixelRatio, 2);
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.settings.theme === 'light' ? 0xe5e8ee : 0x171a20);
    this.scene.add(this._ikProxy);

    this.camera = new THREE.PerspectiveCamera(
      this.settings.fov,
      w / Math.max(1, h),
      0.02,
      120
    );
    this.camera.position.set(2.1, 1.55, 3.1);

    this.macroLens = new MacroLensPass(w * dpr, h * dpr);

    // Groups for clean organization
    this.contentRoot = new THREE.Group();
    this.contentRoot.name = 'SceneContent';
    this.scene.add(this.contentRoot);

    this.helperRoot = new THREE.Group();
    this.helperRoot.name = 'StudioHelpers';
    this.scene.add(this.helperRoot);

    this.fkGroup = new THREE.Group();
    this.fkGroup.name = 'FKJointMarkers';
    this.helperRoot.add(this.fkGroup);

    this.ikGroup = new THREE.Group();
    this.ikGroup.name = 'IKHandles';
    this.helperRoot.add(this.ikGroup);
  }

  _initLights() {
    // Ambient / Hemisphere fill
    this.hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x334155, this.settings.ambientIntensity);
    this.hemiLight.position.set(0, 10, 0);
    this.scene.add(this.hemiLight);

    // Subtle studio rim light from back-left
    this.rimLight = new THREE.DirectionalLight(0x93c5fd, this.settings.rimLightIntensity);
    this.rimLight.position.set(-3.5, 3.2, -3.5);
    this.scene.add(this.rimLight);

    // Selectable Primary Directional Light with PoseMy.Art-style 3D arrow gizmo
    this.dirLightRig = new THREE.Group();
    this.dirLightRig.name = 'DirectionalLightRig';
    this.dirLightRig.position.set(2.4, 3.8, 2.6);

    this.dirLight = new THREE.DirectionalLight(0xfffbeb, 1.65);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.camera.near = 0.5;
    this.dirLight.shadow.camera.far = 20;
    const d = 4.5;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;

    this.dirLightTarget = new THREE.Object3D();
    this.dirLightTarget.position.set(0, 0.85, 0);
    this.scene.add(this.dirLightTarget);
    this.dirLight.target = this.dirLightTarget;

    // 3 yellow directional arrows gizmo (classic PoseMy.Art light handle!)
    this.lightGizmo = new THREE.Group();
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), arrowMat);
    bulb.userData.lightGizmo = true;
    this.lightGizmo.add(bulb);

    for (const offset of [
      [0, 0, 0],
      [0.14, 0.08, 0],
      [-0.14, -0.08, 0],
    ]) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.45, 8), arrowMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(offset[0], offset[1], 0.25);
      shaft.userData.lightGizmo = true;
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.12, 8), arrowMat);
      head.rotation.x = Math.PI / 2;
      head.position.set(offset[0], offset[1], 0.52);
      head.userData.lightGizmo = true;
      this.lightGizmo.add(shaft, head);
    }

    this.dirLightRig.add(this.dirLight);
    this.dirLightRig.add(this.lightGizmo);
    this.dirLightRig.lookAt(this.dirLightTarget.position);
    this.scene.add(this.dirLightRig);

    // Register primary directional light as persistent scene item
    this.items.set('light_main', {
      id: 'light_main',
      type: 'light',
      name: 'Key Light',
      object3D: this.dirLightRig,
      light: this.dirLight,
      intensity: 1.65,
      color: '#fffbeb',
      visible: true,
      gizmoVisible: true,
      locked: false,
      groupId: null,
    });
  }

  _initEnvironment() {
    const floorGeo = new THREE.PlaneGeometry(24, 24);
    const floorMat = new THREE.ShadowMaterial({
      opacity: this.settings.theme === 'light' ? 0.24 : 0.34,
    });
    this.floorMesh = new THREE.Mesh(floorGeo, floorMat);
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.receiveShadow = true;
    this.scene.add(this.floorMesh);

    this._rebuildGridForTheme();

    this.silhouetteMat = new THREE.MeshBasicMaterial({ color: 0x0b0d11 });
    this.depthPreviewMat = createLinearDepthMaterial(this.settings.depthNear, this.settings.depthFar);
  }

  _rebuildGridForTheme() {
    if (this.gridHelper) {
      this.scene.remove(this.gridHelper);
      this.gridHelper.geometry?.dispose();
      const mats = Array.isArray(this.gridHelper.material)
        ? this.gridHelper.material
        : [this.gridHelper.material];
      mats.forEach((m) => m?.dispose());
    }
    const isLight = this.settings.theme === 'light';
    this.gridHelper = isLight
      ? new THREE.GridHelper(16, 32, 0x94a3b8, 0xcbd5e1)
      : new THREE.GridHelper(16, 32, 0x3b4455, 0x252b36);
    this.gridHelper.position.y = 0.001;
    this.gridHelper.visible = this.settings.showGrid && !this.settings.silhouetteMode;
    this.scene.add(this.gridHelper);

    if (this.floorMesh?.material) {
      this.floorMesh.material.opacity = isLight ? 0.24 : 0.34;
    }
    this._gridTheme = this.settings.theme;
  }

  _getDefaultStudioCamera() {
    const aspect = this.camera?.aspect || window.innerWidth / Math.max(1, window.innerHeight);
    if (aspect < 0.85) {
      // Portrait phone / tablet: pull camera back so full figure + arms fit comfortably
      // and sit centered in the visible area above the bottom dock.
      const distScale = Math.min(1.62, 0.92 / Math.max(0.38, aspect));
      return {
        pos: [2.1 * distScale, 1.48 * Math.min(1.25, distScale), 3.1 * distScale],
        target: [0, 0.82, 0],
        fov: 44,
      };
    }
    return {
      pos: [2.1, 1.55, 3.1],
      target: [0, 0.95, 0],
      fov: 42,
    };
  }

  _initControls() {
    const defCam = this._getDefaultStudioCamera();
    this.camera.position.fromArray(defCam.pos);
    this.camera.fov = defCam.fov;
    this.settings.fov = defCam.fov;
    this.camera.updateProjectionMatrix();

    this.orbit = new OrbitControls(this.camera, this.canvas);
    this.orbit.enableDamping = true;
    this.orbit.dampingFactor = 0.075;
    this.orbit.target.fromArray(defCam.target);
    this.orbit.minDistance = 0.14;
    this.orbit.maxDistance = 24;
    this.orbit.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    this.orbit.update();

    this.transform = new TransformControls(this.camera, this.canvas);
    this.transform.setSize(0.78);
    this.transform.setSpace('local');
    this.scene.add(this.transform.getHelper());

    this.transform.addEventListener('dragging-changed', (e) => {
      this._isDraggingGizmo = e.value;
      this.orbit.enabled = !e.value && !this.settings.cameraLocked;
      if (!e.value) {
        // Drag finished -> commit to Undo history!
        this._finalizeGizmoDrag();
      }
    });

    this.transform.addEventListener('objectChange', () => {
      this._handleGizmoObjectChange();
    });
  }

  _bindViewportEvents() {
    window.addEventListener('resize', () => this.resize());

    this.canvas.addEventListener('pointerdown', (e) => {
      this._activePointers.add(e.pointerId);
      if (this._activePointers.size > 1) {
        this._hadMultiTouch = true;
      } else {
        this._hadMultiTouch = false;
        this._pointerDownPos = { x: e.clientX, y: e.clientY };
      }
    });

    const clearPointer = (e) => {
      this._activePointers.delete(e.pointerId);
      if (this._activePointers.size === 0) {
        // Reset multi-touch flag on next tick so pointerup below sees it
        setTimeout(() => {
          this._hadMultiTouch = false;
        }, 0);
      }
    };

    this.canvas.addEventListener('pointerup', (e) => {
      const wasMultiTouch = this._hadMultiTouch || this._activePointers.size > 1;
      clearPointer(e);
      if (wasMultiTouch || this._isDraggingGizmo) return;
      if (e.pointerType !== 'touch' && e.button !== 0) return;
      const dist = Math.hypot(e.clientX - this._pointerDownPos.x, e.clientY - this._pointerDownPos.y);
      const maxSlop = e.pointerType === 'touch' ? 14 : 6;
      if (dist > maxSlop) return; // Was an orbit drag, not a tap/click
      this._handleViewportClick(e);
    });

    this.canvas.addEventListener('pointercancel', clearPointer);
  }

  applyViewportProfile(profile) {
    if (!profile) return;
    this.viewportProfile = profile;
    const gizmoSize = profile.isTouch
      ? profile.isMobile
        ? 1.12
        : 0.96
      : 0.78;
    this.transform.setSize(gizmoSize);
    this.orbit.rotateSpeed = profile.isTouch ? 0.78 : 1.0;
    this.orbit.panSpeed = profile.isTouch ? 0.85 : 1.0;
    this._markerBaseScale = profile.isTouch ? (profile.isMobile ? 1.38 : 1.24) : 1.0;
    this._highlightMarkers();
    this.resize();
  }

  resize() {
    const w = this.canvas.parentElement?.clientWidth || window.innerWidth;
    const h = this.canvas.parentElement?.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio, 2);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.macroLens?.setSize(w * dpr, h * dpr);
  }

  _notify() {
    this.callbacks.onStateChange?.();
  }

  // =========================================================================
  // Selection, Raycasting & FK/IK Gizmo Interaction
  // =========================================================================

  _findClosestMarkerInScreenSpace(markers, clientX, clientY, rect, maxRadiusPx) {
    let best = null;
    let bestDist = maxRadiusPx;
    const proj = new THREE.Vector3();

    for (const m of markers) {
      if (!m.mesh.visible) continue;
      m.mesh.getWorldPosition(proj);
      proj.project(this.camera);
      if (proj.z < -1 || proj.z > 1) continue;
      const sx = rect.left + (proj.x * 0.5 + 0.5) * rect.width;
      const sy = rect.top + (-proj.y * 0.5 + 0.5) * rect.height;
      const d = Math.hypot(clientX - sx, clientY - sy);
      if (d < bestDist) {
        bestDist = d;
        best = m;
      }
    }
    return best;
  }

  _handleViewportClick(e) {
    const rect = this.canvas.getBoundingClientRect();
    const isTouchTap = e.pointerType === 'touch' || Boolean(this.viewportProfile?.isTouch);
    this._pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this._pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera(this._pointer, this.camera);

    // 0. Click-to-Focus Mode (Macro Depth-of-Field)
    if (this.settings.pickFocusMode) {
      const hits = this._raycaster.intersectObjects(this.contentRoot.children, true);
      if (hits.length > 0) {
        const dist = Number(hits[0].distance.toFixed(2));
        this.updateSettings({
          blurEnabled: true,
          focusDistance: Math.max(0.15, Math.min(14, dist)),
          macroBlur: Math.max(this.settings.macroBlur, 0.42),
          pickFocusMode: false,
        });
        this.callbacks.onFocusPicked?.(dist);
        return;
      }
      this.updateSettings({ pickFocusMode: false });
      return;
    }

    // 1. Attach-to-Joint Mode takes priority
    if (this.attachMode.active) {
      this._handleAttachClick(e, rect, isTouchTap);
      return;
    }

    // 2. Check IK Handles first (direct raycast, then forgiving touch radius)
    if (!this.settings.hideGizmos && this.settings.showIK && this.ikMarkers.length > 0) {
      const ikHits = this._raycaster.intersectObjects(this.ikMarkers.map((m) => m.mesh), false);
      if (ikHits.length > 0) {
        const hitMesh = ikHits[0].object;
        const chainKey = hitMesh.userData.ikChain;
        this.selectIKHandle(chainKey);
        return;
      }
      if (isTouchTap) {
        const nearIK = this._findClosestMarkerInScreenSpace(this.ikMarkers, e.clientX, e.clientY, rect, 32);
        if (nearIK) {
          this.selectIKHandle(nearIK.chainKey);
          return;
        }
      }
    }

    // 3. Check FK Joint Spheres next (direct raycast, then forgiving touch radius)
    if (!this.settings.hideGizmos && this.settings.showFK && this.fkMarkers.length > 0) {
      const fkHits = this._raycaster.intersectObjects(this.fkMarkers.map((m) => m.mesh), false);
      if (fkHits.length > 0) {
        const boneId = fkHits[0].object.userData.boneId;
        this.selectJoint(boneId);
        return;
      }
      if (isTouchTap) {
        const nearFK = this._findClosestMarkerInScreenSpace(this.fkMarkers, e.clientX, e.clientY, rect, 26);
        if (nearFK) {
          this.selectJoint(nearFK.boneId);
          return;
        }
      }
    }

    // 4. Check Directional Light Gizmo
    const lightItem = this.items.get('light_main');
    if (!this.settings.hideGizmos && lightItem?.gizmoVisible) {
      const lightHits = this._raycaster.intersectObject(this.lightGizmo, true);
      if (lightHits.length > 0) {
        this.selectItem('light_main');
        return;
      }
    }

    // 5. Check Scene Content (Models, Props, Reference Images)
    const contentHits = this._raycaster.intersectObjects(this.contentRoot.children, true);
    if (contentHits.length > 0) {
      const hitObj = contentHits[0].object;
      const itemId = this._findOwnerItemId(hitObj);
      if (itemId) {
        const item = this.items.get(itemId);
        if (item && !item.locked) {
          // Clicking already-selected object without a joint selected cycles Move/Rotate/Scale (PoseMy.Art UX!)
          if (this.selectedId === itemId && !this.selectedJoint && !this.selectedIK) {
            const order = ['translate', 'rotate', 'scale'];
            const nextMode = order[(order.indexOf(this.transformMode) + 1) % order.length];
            this.setTransformMode(nextMode);
          } else {
            this.selectItem(itemId);
          }
          return;
        }
      }
    }

    // 6. Empty click -> exit joint/IK sub-selection first, or deselect
    if (this.selectedJoint || this.selectedIK) {
      this.selectedJoint = null;
      this.selectedIK = null;
      this._attachGizmoToSelection();
      this._notify();
    }
  }

  _findOwnerItemId(obj) {
    let cur = obj;
    while (cur) {
      if (cur.userData?.itemId && this.items.has(cur.userData.itemId)) {
        return cur.userData.itemId;
      }
      cur = cur.parent;
    }
    return null;
  }

  selectItem(id) {
    this.selectedId = id;
    this.selectedJoint = null;
    this.selectedIK = null;
    this._rebuildJointAndIKMarkers();
    this._attachGizmoToSelection();
    this._notify();
  }

  selectJoint(boneId) {
    const item = this.getSelectedItem();
    if (!item || item.type !== 'model' || item.locked) return;
    const bone = item.rigAdapter.boneMap[boneId];
    if (!bone) return;

    this.selectedJoint = boneId;
    this.selectedIK = null;
    this.transform.setMode('rotate');
    this.transform.setSpace('local');
    this.transform.attach(bone);
    this._applyViewportHelperVisibility();
    this._highlightMarkers();
    this._notify();
  }

  selectIKHandle(chainKey) {
    const item = this.getSelectedItem();
    if (!item || item.type !== 'model' || item.locked) return;
    const targetBoneId = chainKey === 'Hips' ? 'Hips' : IK_CHAINS[chainKey]?.end;
    const bone = item.rigAdapter.boneMap[targetBoneId];
    if (!bone) return;

    this.selectedIK = chainKey;
    this.selectedJoint = null;
    bone.getWorldPosition(this._ikProxy.position);
    this._ikProxy.quaternion.identity();
    this.transform.setMode('translate');
    this.transform.setSpace('world');
    this.transform.attach(this._ikProxy);
    this._applyViewportHelperVisibility();
    this._highlightMarkers();
    this._notify();
  }

  deselectSubControl() {
    this.selectedJoint = null;
    this.selectedIK = null;
    this._attachGizmoToSelection();
    this._highlightMarkers();
    this._notify();
  }

  setTransformMode(mode) {
    this.transformMode = mode;
    if (this.selectedJoint) {
      this.selectedJoint = null;
    }
    if (this.selectedIK) {
      this.selectedIK = null;
    }
    this._attachGizmoToSelection();
    this._highlightMarkers();
    this._notify();
  }

  _applyViewportHelperVisibility() {
    const hideAllGizmos = Boolean(this.settings.hideGizmos);
    if (hideAllGizmos) {
      this.helperRoot.visible = false;
      this.transform.enabled = false;
      this.transform.getHelper().visible = false;
      this.lightGizmo.visible = false;
      return;
    }
    this.helperRoot.visible = true;
    this.transform.enabled = true;
    this.transform.getHelper().visible = Boolean(this.transform.object);
    const lightItem = this.items.get('light_main');
    this.lightGizmo.visible = lightItem ? Boolean(lightItem.gizmoVisible) : true;
  }

  _attachGizmoToSelection() {
    const item = this.getSelectedItem();
    if (!item || item.locked || !item.visible) {
      this.transform.detach();
      this._applyViewportHelperVisibility();
      return;
    }
    this.transform.setMode(this.transformMode);
    this.transform.setSpace(this.transformMode === 'scale' ? 'local' : 'world');
    this.transform.attach(item.object3D);
    this._applyViewportHelperVisibility();
  }

  _handleGizmoObjectChange() {
    const item = this.getSelectedItem();
    if (!item) return;

    // 1. Directional Light aiming
    if (item.type === 'light') {
      if (this.transformMode === 'translate') {
        this.dirLightRig.lookAt(this.dirLightTarget.position);
      } else if (this.transformMode === 'rotate') {
        // Update target along forward axis of rotated light rig
        const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(this.dirLightRig.quaternion);
        this.dirLightTarget.position.copy(this.dirLightRig.position).addScaledVector(fwd, 3.5);
      }
      return;
    }

    // 2. IK Proxy drag -> live 2-bone IK solve!
    if (item.type === 'model' && this.selectedIK) {
      if (this.selectedIK === 'Hips') {
        solveHipsIK(item.rigAdapter, this._ikProxy.position);
      } else {
        solveTwoBoneIK(item.rigAdapter, this.selectedIK, this._ikProxy.position);
      }
      this._updateMarkerPositions();
      return;
    }

    // 3. FK Bone rotation -> optional joint limits & live symmetry!
    if (item.type === 'model' && this.selectedJoint) {
      const adapter = item.rigAdapter;
      const bone = adapter.boneMap[this.selectedJoint];
      if (!bone) return;

      if (adapter.isProcedural && this.settings.jointLimits) {
        bone.quaternion.copy(clampBoneQuaternion(this.selectedJoint, bone.quaternion));
      }

      syncRigToCanonicalPose(adapter);

      // Live Mirror Symmetry Mode
      if (this.settings.liveSymmetry) {
        const opp = getMirroredBoneName(this.selectedJoint);
        if (opp !== this.selectedJoint && adapter.canonicalPose.bones[this.selectedJoint]) {
          adapter.canonicalPose.bones[opp] = mirrorQuaternionArray(
            adapter.canonicalPose.bones[this.selectedJoint]
          );
          applyCanonicalPoseToRig(adapter, adapter.canonicalPose);
        }
      }
      this._updateMarkerPositions();
    }
  }

  _finalizeGizmoDrag() {
    const item = this.getSelectedItem();
    if (item?.type === 'model') {
      syncRigToCanonicalPose(item.rigAdapter);
      this._updateMarkerPositions();
    }
    this.pushHistory('Transform / Pose Edit');
    this._notify();
  }

  // =========================================================================
  // FK Joint Spheres & IK Handle Visuals
  // =========================================================================

  _clearMarkers() {
    for (const m of this.fkMarkers) {
      this.fkGroup.remove(m.mesh);
      m.mesh.geometry.dispose();
      m.mesh.material.dispose();
    }
    for (const m of this.ikMarkers) {
      this.ikGroup.remove(m.mesh);
      m.mesh.geometry.dispose();
      m.mesh.material.dispose();
    }
    this.fkMarkers = [];
    this.ikMarkers = [];
  }

  _rebuildJointAndIKMarkers() {
    this._clearMarkers();
    const targetModel = this.attachMode.active && this.attachMode.targetModelId
      ? this.items.get(this.attachMode.targetModelId)
      : this.getSelectedItem();

    if (!targetModel || targetModel.type !== 'model' || !targetModel.visible) return;
    const adapter = targetModel.rigAdapter;

    // Build FK joint spheres for all mapped core bones
    const sphereGeo = new THREE.SphereGeometry(0.028, 12, 10);
    for (const boneId of CORE_BONES) {
      if (!adapter.boneMap[boneId]) continue;
      let baseColor = 0xf59e0b; // Spine / Center
      if (boneId.startsWith('Left')) baseColor = 0x38bdf8;
      if (boneId.startsWith('Right')) baseColor = 0xfb7185;
      if (this.attachMode.active) baseColor = 0xf472b6; // Glowing pink in Attach mode!

      const mat = new THREE.MeshBasicMaterial({
        color: baseColor,
        depthTest: false,
        transparent: true,
        opacity: 0.9,
      });
      const mesh = new THREE.Mesh(sphereGeo.clone(), mat);
      mesh.renderOrder = 999;
      mesh.userData.boneId = boneId;
      mesh.userData.baseColor = baseColor;
      this.fkGroup.add(mesh);
      this.fkMarkers.push({ mesh, boneId });
    }
    sphereGeo.dispose();

    // Build IK End-Effector Cubes (Hands, Feet, Hips)
    if (!this.attachMode.active) {
      const boxGeo = new THREE.BoxGeometry(0.056, 0.056, 0.056);
      const ikKeys = ['LeftHand', 'RightHand', 'LeftFoot', 'RightFoot', 'Hips'];
      for (const chainKey of ikKeys) {
        const boneId = chainKey === 'Hips' ? 'Hips' : IK_CHAINS[chainKey].end;
        if (!adapter.boneMap[boneId]) continue;
        const baseColor = chainKey === 'Hips' ? 0xe2e8f0 : IK_CHAINS[chainKey].color;
        const mat = new THREE.MeshBasicMaterial({
          color: baseColor,
          wireframe: false,
          depthTest: false,
          transparent: true,
          opacity: 0.84,
        });
        const mesh = new THREE.Mesh(boxGeo.clone(), mat);
        mesh.renderOrder = 1000;
        mesh.userData.ikChain = chainKey;
        mesh.userData.baseColor = baseColor;
        this.ikGroup.add(mesh);
        this.ikMarkers.push({ mesh, chainKey, boneId });
      }
      boxGeo.dispose();
    }

    this._highlightMarkers();
    this._updateMarkerPositions();
  }

  _highlightMarkers() {
    const base = this._markerBaseScale || 1.0;
    for (const m of this.fkMarkers) {
      const isSel = m.boneId === this.selectedJoint;
      m.mesh.material.color.setHex(isSel ? 0xffffff : m.mesh.userData.baseColor);
      m.mesh.scale.setScalar((isSel ? 1.45 : 1.0) * base);
    }
    for (const m of this.ikMarkers) {
      const isSel = m.chainKey === this.selectedIK;
      m.mesh.material.color.setHex(isSel ? 0xffffff : m.mesh.userData.baseColor);
      m.mesh.scale.setScalar((isSel ? 1.35 : 1.0) * base);
    }
  }

  _updateMarkerPositions() {
    const targetModel = this.attachMode.active && this.attachMode.targetModelId
      ? this.items.get(this.attachMode.targetModelId)
      : this.getSelectedItem();

    if (!targetModel || targetModel.type !== 'model') {
      this.fkGroup.visible = false;
      this.ikGroup.visible = false;
      return;
    }

    this.fkGroup.visible = this.attachMode.active ? true : this.settings.showFK;
    this.ikGroup.visible = this.attachMode.active ? false : this.settings.showIK;

    const adapter = targetModel.rigAdapter;
    adapter.container.updateMatrixWorld(true);
    const wp = new THREE.Vector3();

    for (const m of this.fkMarkers) {
      const b = adapter.boneMap[m.boneId];
      if (!b) continue;
      b.getWorldPosition(wp);
      m.mesh.position.copy(wp);
    }

    for (const m of this.ikMarkers) {
      const b = adapter.boneMap[m.boneId];
      if (!b) continue;
      b.getWorldPosition(wp);
      if (m.chainKey === 'Hips') wp.z += 0.14; // Offset Pelvis IK handle slightly forward for easy grabbing
      m.mesh.position.copy(wp);
    }
  }

  // =========================================================================
  // Scene Item CRUD: Models, Props, Reference Images, Groups
  // =========================================================================

  getSelectedItem() {
    return this.selectedId ? this.items.get(this.selectedId) || null : null;
  }

  getVisibleModels() {
    return Array.from(this.items.values()).filter((i) => i.type === 'model' && i.visible);
  }

  getAllItems() {
    return Array.from(this.items.values());
  }

  addProceduralModel(presetId = 'mannequin', { select = true, position = null, pose = null, recordHistory = true } = {}) {
    const adapter = buildProceduralModel(presetId);
    return this._registerModelAdapter(adapter, { select, position, pose, recordHistory });
  }

  addExternalModelAdapter(adapter, { select = true, position = null, pose = null, recordHistory = true } = {}) {
    return this._registerModelAdapter(adapter, { select, position, pose, recordHistory });
  }

  _registerModelAdapter(adapter, { select = true, position = null, pose = null, recordHistory = true } = {}) {
    const id = uid('model');
    const existingModels = Array.from(this.items.values()).filter((i) => i.type === 'model');
    const spawnPos = position || [existingModels.length * 0.9, 0, 0];
    adapter.container.position.set(spawnPos[0], spawnPos[1], spawnPos[2]);
    this._tagHierarchy(adapter.container, id);

    this.contentRoot.add(adapter.container);

    const item = {
      id,
      type: 'model',
      name: `${adapter.modelName}${existingModels.length > 0 ? ` ${existingModels.length + 1}` : ''}`,
      presetId: adapter.presetId,
      isExternal: !adapter.isProcedural,
      sourceUrl: adapter.sourceUrl || null,
      license: adapter.license || 'Built-in CC0',
      object3D: adapter.container,
      rigAdapter: adapter,
      color: adapter.modelColor || '#d4c3b0',
      visible: true,
      locked: false,
      groupId: null,
    };

    if (pose) {
      applyCanonicalPoseToRig(adapter, pose);
    }

    this.items.set(id, item);
    if (select) this.selectItem(id);
    if (recordHistory) this.pushHistory(`Add ${item.name}`);
    this._notify();
    return item;
  }

  /**
   * "Change Model" — swaps the selected model's mesh/rig while preserving
   * its exact current pose, world transform, and attached props!
   */
  swapSelectedModel(newAdapter) {
    const item = this.getSelectedItem();
    if (!item || item.type !== 'model') return null;

    const oldAdapter = item.rigAdapter;
    const savedPose = syncRigToCanonicalPose(oldAdapter);
    const savedPos = oldAdapter.container.position.clone();
    const savedQuat = oldAdapter.container.quaternion.clone();
    const savedScale = oldAdapter.container.scale.clone();
    const parentObj = oldAdapter.container.parent || this.contentRoot;

    // Collect any props attached to the old model's joints
    const attachedProps = Array.from(this.items.values()).filter(
      (p) => p.type === 'prop' && p.attachedTo?.modelId === item.id
    );
    const propLocalStates = attachedProps.map((p) => ({
      prop: p,
      boneId: p.attachedTo.boneId,
      pos: p.object3D.position.clone(),
      quat: p.object3D.quaternion.clone(),
      scale: p.object3D.scale.clone(),
    }));

    // Remove old model
    parentObj.remove(oldAdapter.container);

    // Install new model
    newAdapter.container.position.copy(savedPos);
    newAdapter.container.quaternion.copy(savedQuat);
    newAdapter.container.scale.copy(savedScale);
    this._tagHierarchy(newAdapter.container, item.id);
    parentObj.add(newAdapter.container);

    if (!isDefaultBodyShape(oldAdapter.bodyShape)) {
      applyModelBodyShape(newAdapter, oldAdapter.bodyShape);
    }

    applyCanonicalPoseToRig(newAdapter, savedPose);

    item.object3D = newAdapter.container;
    item.rigAdapter = newAdapter;
    item.presetId = newAdapter.presetId;
    item.isExternal = !newAdapter.isProcedural;
    item.sourceUrl = newAdapter.sourceUrl || null;
    item.license = newAdapter.license || 'Built-in CC0';
    item.name = newAdapter.modelName;
    item.color = newAdapter.modelColor || '#ffffff';

    // Re-attach props to equivalent joints on new model
    for (const ps of propLocalStates) {
      const targetBone = newAdapter.boneMap[ps.boneId];
      if (targetBone) {
        targetBone.add(ps.prop.object3D);
        ps.prop.object3D.position.copy(ps.pos);
        ps.prop.object3D.quaternion.copy(ps.quat);
        ps.prop.object3D.scale.copy(ps.scale);
      } else {
        this.contentRoot.add(ps.prop.object3D);
        ps.prop.attachedTo = null;
      }
    }

    this.selectedJoint = null;
    this.selectedIK = null;
    this._rebuildJointAndIKMarkers();
    this._attachGizmoToSelection();
    this.pushHistory(`Change Model to ${item.name}`);
    this._notify();
    return item;
  }

  /**
   * Apply a canonical pose to the currently selected model (or specific modelId).
   */
  applyPose(pose, modelId = null, recordHistory = true) {
    const item = modelId ? this.items.get(modelId) : this.getSelectedItem();
    if (!item || item.type !== 'model') return;
    if (this.activeAnim.modelId === item.id) {
      this.stopAnimation();
    }
    applyCanonicalPoseToRig(item.rigAdapter, pose);
    this._updateMarkerPositions();
    if (recordHistory) this.pushHistory('Apply Pose');
    this._notify();
  }

  applyHandPose(handPreset, targetSide = 'Left') {
    const item = this.getSelectedItem();
    if (!item || item.type !== 'model') return;
    const curr = syncRigToCanonicalPose(item.rigAdapter);
    const updated = applyHandPoseToCanonical(curr, handPreset, targetSide);
    this.applyPose(updated, item.id, true);
  }

  setModelMouthOpen(modelId, amount01, recordHistory = false) {
    const item = modelId ? this.items.get(modelId) : this.getSelectedItem();
    if (!item || item.type !== 'model' || !item.rigAdapter?.supportsMouth) return 0;
    const v = setRigMouthOpen(item.rigAdapter, amount01);
    if (recordHistory) this.pushHistory('Mouth Pose');
    this._notify();
    return v;
  }

  setModelBodyShape(modelId, shapePatch = {}, recordHistory = false) {
    const item = modelId ? this.items.get(modelId) : this.getSelectedItem();
    if (!item || item.type !== 'model' || !item.rigAdapter) return null;
    const next = applyModelBodyShape(item.rigAdapter, shapePatch);
    this._updateMarkerPositions();
    this._attachGizmoToSelection();
    if (recordHistory) this.pushHistory('Body Shape');
    this._notify();
    return next;
  }

  resetModelBodyShape(modelId = null, recordHistory = true) {
    return this.setModelBodyShape(modelId, { ...DEFAULT_BODY_SHAPE }, recordHistory);
  }

  mirrorSelectedPose() {
    const item = this.getSelectedItem();
    if (!item || item.type !== 'model') return;
    const curr = syncRigToCanonicalPose(item.rigAdapter);
    this.applyPose(mirrorPose(curr), item.id, true);
  }

  mirrorSelectedLimb() {
    const item = this.getSelectedItem();
    if (!item || item.type !== 'model' || !this.selectedJoint) return;
    const curr = syncRigToCanonicalPose(item.rigAdapter);
    this.applyPose(mirrorLimbInPose(curr, this.selectedJoint), item.id, true);
  }

  resetSelectedJoint() {
    const item = this.getSelectedItem();
    if (!item || item.type !== 'model' || !this.selectedJoint) return;
    const curr = syncRigToCanonicalPose(item.rigAdapter);
    curr.bones[this.selectedJoint] = [0, 0, 0, 1];
    this.applyPose(curr, item.id, true);
  }

  addProp(propId, { position = [0.7, 0, 0.3], color = null, recordHistory = true } = {}) {
    const { group, preset } = buildProceduralProp(propId, color);
    return this._registerPropGroup(group, preset.name, propId, color || preset.defaultColor, position, recordHistory);
  }

  addCustomPropGroup(group, name, recordHistory = true) {
    return this._registerPropGroup(group, name, 'custom_prop', '#cbd5e1', [0.7, 0, 0.3], recordHistory);
  }

  _registerPropGroup(group, name, propId, color, position, recordHistory) {
    const id = uid('prop');
    group.position.set(position[0], position[1], position[2]);
    this._tagHierarchy(group, id);
    this.contentRoot.add(group);

    const item = {
      id,
      type: 'prop',
      propId,
      name,
      object3D: group,
      color,
      visible: true,
      locked: false,
      groupId: null,
      attachedTo: null, // { modelId, boneId }
    };
    this.items.set(id, item);
    this.selectItem(id);
    if (recordHistory) this.pushHistory(`Add ${name}`);
    this._notify();
    return item;
  }

  /**
   * Add a 2D Reference Image plane inside the 3D scene (for composition / tracing / background).
   */
  addReferenceImage(dataUrl, name = 'Reference Image', recordHistory = true) {
    const id = uid('image');
    const loader = new THREE.TextureLoader();
    const tex = loader.load(dataUrl, (loadedTex) => {
      const aspect = (loadedTex.image?.width || 1) / Math.max(1, loadedTex.image?.height || 1);
      mesh.scale.set(aspect * 1.8, 1.8, 1);
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 1.0, -1.2);
    mesh.scale.set(1.8, 1.8, 1);
    this._tagHierarchy(mesh, id);
    this.contentRoot.add(mesh);

    const item = {
      id,
      type: 'image',
      name,
      dataUrl,
      opacity: 0.92,
      object3D: mesh,
      visible: true,
      locked: false,
      groupId: null,
    };
    this.items.set(id, item);
    this.selectItem(id);
    if (recordHistory) this.pushHistory(`Add ${name}`);
    this._notify();
    return item;
  }

  setImageOpacity(id, opacity) {
    const item = this.items.get(id);
    if (!item || item.type !== 'image') return;
    item.opacity = opacity;
    item.object3D.material.opacity = opacity;
    this._notify();
  }

  // =========================================================================
  // Attach Prop to Model Joint Workflow (Cyan models -> Pink joints!)
  // =========================================================================

  startAttachPropToJoint(propId) {
    const prop = this.items.get(propId);
    if (!prop || prop.type !== 'prop') return;
    this.transform.detach();
    this.attachMode = { active: true, propId, targetModelId: null };
    this._setModelCyanHighlight(true);
    this._notify();
  }

  cancelAttachMode() {
    this._setModelCyanHighlight(false);
    this.attachMode = { active: false, propId: null, targetModelId: null };
    this._rebuildJointAndIKMarkers();
    this._attachGizmoToSelection();
    this._notify();
  }

  _setModelCyanHighlight(enable) {
    for (const item of this.items.values()) {
      if (item.type !== 'model') continue;
      item.object3D.traverse((obj) => {
        if (obj.isMesh && obj.material && obj.material.emissive) {
          obj.material.emissive.setHex(enable ? 0x06b6d4 : 0x000000);
          obj.material.emissiveIntensity = enable ? 0.35 : 0;
        }
      });
    }
  }

  _handleAttachClick(e = null, rect = null, isTouchTap = false) {
    // Step 2: If a model is already chosen, check pink joint spheres
    if (this.attachMode.targetModelId) {
      const fkHits = this._raycaster.intersectObjects(this.fkMarkers.map((m) => m.mesh), false);
      if (fkHits.length > 0) {
        const boneId = fkHits[0].object.userData.boneId;
        this.attachPropToJoint(this.attachMode.propId, this.attachMode.targetModelId, boneId);
        this.cancelAttachMode();
        return;
      }
      if (isTouchTap && e && rect) {
        const nearFK = this._findClosestMarkerInScreenSpace(this.fkMarkers, e.clientX, e.clientY, rect, 28);
        if (nearFK) {
          this.attachPropToJoint(this.attachMode.propId, this.attachMode.targetModelId, nearFK.boneId);
          this.cancelAttachMode();
          return;
        }
      }
    }

    // Step 1: Pick target model
    const hits = this._raycaster.intersectObjects(this.contentRoot.children, true);
    if (hits.length > 0) {
      const id = this._findOwnerItemId(hits[0].object);
      const item = id ? this.items.get(id) : null;
      if (item?.type === 'model') {
        this.attachMode.targetModelId = item.id;
        this._setModelCyanHighlight(false);
        this._rebuildJointAndIKMarkers();
        this._notify();
      }
    }
  }

  attachPropToJoint(propId, modelId, boneId) {
    const prop = this.items.get(propId);
    const model = this.items.get(modelId);
    if (!prop || !model || prop.type !== 'prop' || model.type !== 'model') return;
    const bone = model.rigAdapter.boneMap[boneId];
    if (!bone) return;

    // Attach preserving current world transform!
    bone.attach(prop.object3D);
    prop.attachedTo = { modelId, boneId };
    this.selectItem(propId);
    this.pushHistory(`Attach ${prop.name} to ${boneId}`);
    this._notify();
  }

  detachPropFromJoint(propId) {
    const prop = this.items.get(propId);
    if (!prop || prop.type !== 'prop' || !prop.attachedTo) return;
    const targetParent = prop.groupId ? this.items.get(prop.groupId)?.object3D || this.contentRoot : this.contentRoot;
    targetParent.attach(prop.object3D);
    prop.attachedTo = null;
    this.pushHistory(`Detach ${prop.name}`);
    this._notify();
  }

  // =========================================================================
  // Groups Management
  // =========================================================================

  createGroup(name = 'Group') {
    const id = uid('group');
    const g = new THREE.Group();
    g.name = name;
    this._tagHierarchy(g, id);
    this.contentRoot.add(g);

    const item = {
      id,
      type: 'group',
      name,
      object3D: g,
      visible: true,
      locked: false,
      collapsed: false,
    };
    this.items.set(id, item);
    this.pushHistory(`Create Group ${name}`);
    this._notify();
    return item;
  }

  assignItemToGroup(itemId, groupId) {
    const item = this.items.get(itemId);
    if (!item || item.type === 'light' || item.type === 'group') return;
    if (item.attachedTo) return; // Attached props follow their joint

    const newParent = groupId ? this.items.get(groupId)?.object3D : this.contentRoot;
    if (!newParent) return;
    newParent.attach(item.object3D);
    item.groupId = groupId || null;
    this.pushHistory('Update Group');
    this._notify();
  }

  renameGroup(groupId, newName) {
    const g = this.items.get(groupId);
    if (!g || g.type !== 'group') return;
    g.name = newName.trim() || g.name;
    this._notify();
  }

  toggleGroupCollapse(groupId) {
    const g = this.items.get(groupId);
    if (!g || g.type !== 'group') return;
    g.collapsed = !g.collapsed;
    this._notify();
  }

  // =========================================================================
  // Common Item Actions: Color, Show/Hide, Lock, Duplicate, Delete
  // =========================================================================

  setItemColor(id, hex) {
    const item = this.items.get(id);
    if (!item) return;
    item.color = hex;
    if (item.type === 'model') {
      setModelColor(item.rigAdapter, hex);
    } else if (item.type === 'prop') {
      if (item.object3D.userData.primaryMaterial) {
        item.object3D.userData.primaryMaterial.color.set(hex);
      } else {
        item.object3D.traverse((o) => {
          if (o.isMesh && o.material?.color) o.material.color.set(hex);
        });
      }
    } else if (item.type === 'light') {
      item.light.color.set(hex);
    }
    this._notify();
  }

  setLightIntensity(val) {
    const lightItem = this.items.get('light_main');
    if (!lightItem) return;
    lightItem.intensity = val;
    lightItem.light.intensity = val;
    this._notify();
  }

  toggleItemVisibility(id) {
    const item = this.items.get(id);
    if (!item) return;
    if (item.type === 'light') {
      // PoseMy.Art behavior: Hide toggles light gizmo arrows while keeping illumination active!
      item.gizmoVisible = !item.gizmoVisible;
      this.lightGizmo.visible = item.gizmoVisible;
      if (!item.gizmoVisible && this.selectedId === id) this.transform.detach();
      else if (item.gizmoVisible && this.selectedId === id) this._attachGizmoToSelection();
      this._applyViewportHelperVisibility();
    } else {
      item.visible = !item.visible;
      item.object3D.visible = item.visible;
      if (!item.visible && this.selectedId === id) this.transform.detach();
      else if (item.visible && this.selectedId === id) this._attachGizmoToSelection();
      this._rebuildJointAndIKMarkers();
    }
    this._notify();
  }

  toggleItemLock(id) {
    const item = this.items.get(id);
    if (!item) return;
    item.locked = !item.locked;
    if (this.selectedId === id) this._attachGizmoToSelection();
    this._notify();
  }

  duplicateSelected() {
    const item = this.getSelectedItem();
    if (!item || item.type === 'light') return;

    if (item.type === 'model') {
      const pose = syncRigToCanonicalPose(item.rigAdapter);
      const shape = item.rigAdapter.bodyShape ? { ...item.rigAdapter.bodyShape } : null;
      const p = item.object3D.position;
      if (item.rigAdapter.isProcedural) {
        const dup = this.addProceduralModel(item.presetId, {
          position: [p.x + 0.65, p.y, p.z],
          pose: null,
          recordHistory: false,
        });
        if (shape && !isDefaultBodyShape(shape)) {
          applyModelBodyShape(dup.rigAdapter, shape);
        }
        applyCanonicalPoseToRig(dup.rigAdapter, pose);
        dup.object3D.quaternion.copy(item.object3D.quaternion);
        dup.object3D.scale.copy(item.object3D.scale);
        this.setItemColor(dup.id, item.color);
        this.pushHistory(`Duplicate ${item.name}`);
      } else if (item.sourceUrl) {
        loadExternalRiggedModelFromUrl(item.sourceUrl, item.name, {
          id: item.presetId,
          license: item.license,
        }).then((adapter) => {
          const dup = this.addExternalModelAdapter(adapter, {
            position: [p.x + 0.65, p.y, p.z],
            pose: null,
            recordHistory: true,
          });
          if (shape && !isDefaultBodyShape(shape)) {
            applyModelBodyShape(dup.rigAdapter, shape);
          }
          applyCanonicalPoseToRig(dup.rigAdapter, pose);
          dup.object3D.quaternion.copy(item.object3D.quaternion);
          dup.object3D.scale.copy(item.object3D.scale);
        });
      }
    } else if (item.type === 'prop') {
      const p = item.object3D.position;
      if (item.propId && item.propId !== 'custom_prop') {
        const dup = this.addProp(item.propId, {
          position: [p.x + 0.45, p.y, p.z],
          color: item.color,
          recordHistory: true,
        });
        dup.object3D.quaternion.copy(item.object3D.quaternion);
        dup.object3D.scale.copy(item.object3D.scale);
      } else {
        const cloned = item.object3D.clone(true);
        this.addCustomPropGroup(cloned, `${item.name} Copy`, true);
      }
    } else if (item.type === 'image') {
      const dup = this.addReferenceImage(item.dataUrl, `${item.name} Copy`, true);
      dup.object3D.position.copy(item.object3D.position).add(new THREE.Vector3(0.4, 0, 0.2));
      dup.object3D.quaternion.copy(item.object3D.quaternion);
      dup.object3D.scale.copy(item.object3D.scale);
    }
  }

  deleteItem(id) {
    const item = this.items.get(id);
    if (!item || item.type === 'light') return;

    if (item.type === 'group') {
      // Unassign children before deleting group
      for (const child of this.items.values()) {
        if (child.groupId === id) {
          this.contentRoot.attach(child.object3D);
          child.groupId = null;
        }
      }
    }

    if (item.type === 'model') {
      // Detach any attached props back to scene
      for (const p of this.items.values()) {
        if (p.attachedTo?.modelId === id) this.detachPropFromJoint(p.id);
      }
      if (this.activeAnim.modelId === id) this.stopAnimation();
    }

    if (this.selectedId === id) {
      this.transform.detach();
      this.selectedId = null;
      this.selectedJoint = null;
      this.selectedIK = null;
      this._clearMarkers();
    }

    item.object3D.parent?.remove(item.object3D);
    this.items.delete(id);
    this.pushHistory(`Delete ${item.name}`);
    this._notify();
  }

  // =========================================================================
  // Animations Playback & Timeline Scrubber
  // =========================================================================

  startAnimation(clipId) {
    const item = this.getSelectedItem();
    if (!item || item.type !== 'model') return;
    const clip = BUILTIN_ANIMATIONS.find((a) => a.id === clipId);
    if (!clip) return;

    this.activeAnim = {
      modelId: item.id,
      clipId: clip.id,
      name: clip.name,
      playing: true,
      time: 0,
      duration: clip.duration,
      inPlace: this.activeAnim.inPlace,
      mirror: this.activeAnim.mirror,
    };
    this._applyCurrentAnimFrame();
    this._notify();
  }

  toggleAnimationPlay() {
    if (!this.activeAnim.clipId) return;
    this.activeAnim.playing = !this.activeAnim.playing;
    this._notify();
  }

  scrubAnimation(normalizedTime) {
    if (!this.activeAnim.clipId) return;
    this.activeAnim.time = THREE.MathUtils.clamp(normalizedTime, 0, 1);
    this.activeAnim.playing = false;
    this._applyCurrentAnimFrame();
    this._notify();
  }

  setAnimationOptions({ inPlace, mirror }) {
    if (typeof inPlace === 'boolean') this.activeAnim.inPlace = inPlace;
    if (typeof mirror === 'boolean') this.activeAnim.mirror = mirror;
    if (this.activeAnim.clipId) this._applyCurrentAnimFrame();
    this._notify();
  }

  freezeAnimationToPose() {
    if (!this.activeAnim.clipId) return;
    this._applyCurrentAnimFrame();
    this.activeAnim.playing = false;
    this.activeAnim.clipId = null;
    this.activeAnim.modelId = null;
    this.pushHistory('Freeze Animation Pose');
    this._notify();
  }

  stopAnimation() {
    this.activeAnim.playing = false;
    this.activeAnim.clipId = null;
    this.activeAnim.modelId = null;
    this._notify();
  }

  _applyCurrentAnimFrame() {
    const item = this.items.get(this.activeAnim.modelId);
    if (!item || item.type !== 'model') return;
    const pose = evaluateAnimationClip(this.activeAnim.clipId, this.activeAnim.time, {
      inPlace: this.activeAnim.inPlace,
      mirror: this.activeAnim.mirror,
    });
    if (pose) {
      applyCanonicalPoseToRig(item.rigAdapter, pose);
      this._updateMarkerPositions();
    }
  }

  // =========================================================================
  // Camera & Studio Settings
  // =========================================================================

  setFOV(fov) {
    this.settings.fov = fov;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    this._notify();
  }

  setCameraPreset(view) {
    const t = this.orbit.target.clone();
    const dist = this.camera.position.distanceTo(t) || 3.4;
    if (view === 'front') this.camera.position.set(t.x, t.y, t.z + dist);
    if (view === 'side') this.camera.position.set(t.x + dist, t.y, t.z);
    if (view === 'top') this.camera.position.set(t.x, t.y + dist, t.z + 0.01);
    if (view === 'threequarter') {
      const defCam = this._getDefaultStudioCamera();
      this.orbit.target.fromArray(defCam.target);
      this.camera.position.fromArray(defCam.pos);
    }
    this.orbit.update();
  }

  resetCamera() {
    const defCam = this._getDefaultStudioCamera();
    this.orbit.target.fromArray(defCam.target);
    this.camera.position.fromArray(defCam.pos);
    this.setFOV(defCam.fov);
    this.updateSettings({
      blurEnabled: false,
      macroBlur: 0,
      fisheyeStrength: 0,
      scaleHaze: 0,
      scalePreset: 'normal',
      focusDistance: 1.45,
      focusRange: 1.15,
      cameraLocked: false,
      pickFocusMode: false,
    });
    this.orbit.update();
  }

  /**
   * Remove all models, props, reference images, and groups without pushing
   * per-item undo entries. Optionally resets studio lighting to defaults.
   */
  clearSceneItems({ resetLight = false } = {}) {
    if (this.attachMode.active) {
      this._setModelCyanHighlight(false);
      this.attachMode = { active: false, propId: null, targetModelId: null };
    }
    if (this.activeAnim.clipId) {
      this.activeAnim.playing = false;
      this.activeAnim.clipId = null;
      this.activeAnim.modelId = null;
    }

    this.transform.detach();
    this.selectedId = null;
    this.selectedJoint = null;
    this.selectedIK = null;
    this._clearMarkers();

    for (const [id, item] of Array.from(this.items.entries())) {
      if (id === 'light_main') continue;
      item.object3D.parent?.remove(item.object3D);
      this.items.delete(id);
    }

    if (resetLight) {
      const lightItem = this.items.get('light_main');
      if (lightItem) {
        this.dirLightRig.position.set(2.4, 3.8, 2.6);
        this.dirLightTarget.position.set(0, 0.85, 0);
        this.dirLightRig.lookAt(this.dirLightTarget.position);
        lightItem.intensity = 1.65;
        this.dirLight.intensity = 1.65;
        lightItem.color = '#fffbeb';
        this.dirLight.color.set('#fffbeb');
        lightItem.gizmoVisible = true;
        this.lightGizmo.visible = true;
        lightItem.locked = false;
      }
      this.settings.ambientIntensity = 0.65;
      this.settings.rimLightIntensity = 0.35;
      this.hemiLight.intensity = 0.65;
      this.rimLight.intensity = 0.35;
      this._applyViewportHelperVisibility();
    }
  }

  /**
   * Reset the entire scene cleanly (undoable in a single history step).
   * - empty: false -> resets to default studio mannequin + default lighting + default camera
   * - empty: true  -> clears all figures/props/images to an empty stage + default lighting + default camera
   */
  resetScene({ empty = false, defaultPose = null, defaultPreset = 'mannequin', recordHistory = true } = {}) {
    const prevRestoring = this._isRestoringHistory;
    this._isRestoringHistory = true;

    this.activePremadeSceneId = null;
    this.clearSceneItems({ resetLight: true });
    this.resetCamera();

    if (!empty) {
      this.addProceduralModel(defaultPreset, {
        position: [0, 0, 0],
        pose: defaultPose,
        select: true,
        recordHistory: false,
      });
    }

    this._isRestoringHistory = prevRestoring;
    if (recordHistory) {
      this.pushHistory(empty ? 'Clear Scene' : 'Reset Scene');
    }
    this._notify();
  }

  /**
   * Apply a Tiny-POV / Macro Lens camera framing + optical preset.
   */
  applyMacroCameraPreset({
    pos,
    target,
    fov = 72,
    focusDistance,
    focusRange,
    macroBlur,
    fisheyeStrength,
    scaleHaze,
    scalePreset,
  } = {}) {
    if (pos) this.camera.position.fromArray(pos);
    if (target) this.orbit.target.fromArray(target);
    if (typeof fov === 'number') {
      this.settings.fov = fov;
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    const patch = {};
    if (typeof focusDistance === 'number') patch.focusDistance = focusDistance;
    if (typeof focusRange === 'number') patch.focusRange = focusRange;
    if (typeof macroBlur === 'number') {
      patch.macroBlur = macroBlur;
      patch.blurEnabled = macroBlur > 0.01;
    }
    if (typeof fisheyeStrength === 'number') patch.fisheyeStrength = fisheyeStrength;
    if (typeof scaleHaze === 'number') patch.scaleHaze = scaleHaze;
    if (scalePreset) patch.scalePreset = scalePreset;
    if (Object.keys(patch).length > 0) this.updateSettings(patch);
    else this._notify();
    this.orbit.update();
  }

  /**
   * Toggle the Camera Blur Distance (Macro Depth-of-Field) effect On/Off
   * while preserving the user's saved blur strength and focus distance.
   */
  toggleBlurDistance(forceState = null) {
    const currentlyActive = Boolean(this.settings.blurEnabled && this.settings.macroBlur > 0.01);
    const next = typeof forceState === 'boolean' ? forceState : !currentlyActive;
    if (next) {
      this.updateSettings({
        blurEnabled: true,
        macroBlur: this.settings.macroBlur > 0.05 ? this.settings.macroBlur : 0.45,
      });
    } else {
      this.updateSettings({
        blurEnabled: false,
        pickFocusMode: false,
      });
    }
    return next;
  }

  saveCameraPosition(name = null) {
    const idx = this.savedCameras.length;
    const cam = {
      id: uid('cam'),
      name: name || `Position ${idx}`,
      pos: this.camera.position.toArray(),
      target: this.orbit.target.toArray(),
      fov: this.camera.fov,
    };
    this.savedCameras.push(cam);
    this._notify();
    return cam;
  }

  loadCameraPosition(camId) {
    const c = this.savedCameras.find((x) => x.id === camId);
    if (!c) return;
    this.camera.position.fromArray(c.pos);
    this.orbit.target.fromArray(c.target);
    this.setFOV(c.fov || 42);
    this.orbit.update();
  }

  renameCameraPosition(camId, newName) {
    const c = this.savedCameras.find((x) => x.id === camId);
    if (c && newName.trim()) {
      c.name = newName.trim();
      this._notify();
    }
  }

  deleteCameraPosition(camId) {
    this.savedCameras = this.savedCameras.filter((x) => x.id !== camId);
    this._notify();
  }

  updateSettings(patch) {
    Object.assign(this.settings, patch);

    // Apply visual updates
    document.documentElement.setAttribute('data-theme', this.settings.theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', this.settings.theme === 'light' ? '#e5e8ee' : '#171a20');
    }
    const bgHex = this.settings.silhouetteMode
      ? 0xe2e8f0
      : this.settings.theme === 'light'
        ? 0xe5e8ee
        : 0x171a20;
    this.scene.background = new THREE.Color(bgHex);

    if (this._gridTheme !== this.settings.theme) {
      this._rebuildGridForTheme();
    }
    this.gridHelper.visible = this.settings.showGrid && !this.settings.silhouetteMode;
    this.floorMesh.visible = this.settings.showFloor && !this.settings.silhouetteMode;
    this.renderer.shadowMap.enabled = this.settings.shadows;
    this.dirLight.castShadow = this.settings.shadows;
    this.hemiLight.intensity = this.settings.ambientIntensity;
    this.rimLight.intensity = this.settings.rimLightIntensity;
    this.orbit.enabled = !this.settings.cameraLocked && !this._isDraggingGizmo;

    // Depth preview or Silhouette override material
    this.depthPreviewMat.uniforms.uNear.value = this.settings.depthNear;
    this.depthPreviewMat.uniforms.uFar.value = this.settings.depthFar;
    if (this.settings.depthPreview) {
      this.scene.overrideMaterial = this.depthPreviewMat;
      this.scene.background = new THREE.Color(0x000000);
    } else if (this.settings.silhouetteMode) {
      this.scene.overrideMaterial = this.silhouetteMat;
    } else {
      this.scene.overrideMaterial = null;
    }

    this._updateMarkerPositions();
    this._applyViewportHelperVisibility();
    this._notify();
  }

  // =========================================================================
  // Export Helpers & Scene Serialization + Undo/Redo
  // =========================================================================

  setHelpersVisibilityForExport(visible, includeGrid = false) {
    const prevHelperVis = this.helperRoot.visible;
    const prevTransformVis = this.transform.getHelper().visible;
    const prevLightGizmoVis = this.lightGizmo.visible;
    const prevGridVis = this.gridHelper.visible;
    const prevFloorVis = this.floorMesh.visible;

    this.helperRoot.visible = visible;
    this.transform.getHelper().visible = visible;
    this.lightGizmo.visible = visible;
    this.gridHelper.visible = includeGrid ? this.settings.showGrid : false;
    this.floorMesh.visible = includeGrid ? this.settings.showFloor : false;

    return () => {
      this.helperRoot.visible = prevHelperVis;
      this.transform.getHelper().visible = prevTransformVis;
      this.lightGizmo.visible = prevLightGizmoVis;
      this.gridHelper.visible = prevGridVis;
      this.floorMesh.visible = prevFloorVis;
    };
  }

  buildExportableMeshGroup() {
    const exportGroup = new THREE.Group();
    this.contentRoot.updateMatrixWorld(true);
    this.contentRoot.traverse((obj) => {
      if (!obj.isMesh || !obj.visible) return;
      // Check ancestor visibility
      let p = obj.parent;
      while (p) {
        if (!p.visible) return;
        p = p.parent;
      }
      const clonedGeo = obj.geometry.clone();
      if (obj.isSkinnedMesh) {
        // Bake current skinned vertex positions into geometry for clean OBJ/GLB export
        const posAttr = clonedGeo.attributes.position;
        const v = new THREE.Vector3();
        for (let i = 0; i < posAttr.count; i++) {
          v.fromBufferAttribute(posAttr, i);
          obj.applyBoneTransform(i, v);
          v.applyMatrix4(obj.matrixWorld);
          posAttr.setXYZ(i, v.x, v.y, v.z);
        }
        posAttr.needsUpdate = true;
        clonedGeo.computeVertexNormals();
      } else {
        clonedGeo.applyMatrix4(obj.matrixWorld);
      }
      const m = new THREE.Mesh(clonedGeo, obj.material);
      exportGroup.add(m);
    });
    return exportGroup;
  }

  serializeScene() {
    const serializedItems = [];
    for (const item of this.items.values()) {
      if (item.type === 'light') {
        serializedItems.push({
          id: item.id,
          type: 'light',
          pos: item.object3D.position.toArray(),
          target: this.dirLightTarget.position.toArray(),
          intensity: item.intensity,
          color: item.color,
          gizmoVisible: item.gizmoVisible,
          locked: item.locked,
        });
      } else if (item.type === 'model') {
        serializedItems.push({
          id: item.id,
          type: 'model',
          name: item.name,
          presetId: item.presetId,
          isExternal: item.isExternal,
          sourceUrl: item.sourceUrl,
          license: item.license,
          color: item.color,
          pos: item.object3D.position.toArray(),
          quat: item.object3D.quaternion.toArray(),
          scale: item.object3D.scale.toArray(),
          visible: item.visible,
          locked: item.locked,
          groupId: item.groupId,
          bodyShape: { ...(item.rigAdapter.bodyShape || DEFAULT_BODY_SHAPE) },
          pose: syncRigToCanonicalPose(item.rigAdapter),
        });
      } else if (item.type === 'prop') {
        serializedItems.push({
          id: item.id,
          type: 'prop',
          propId: item.propId,
          name: item.name,
          color: item.color,
          pos: item.object3D.position.toArray(),
          quat: item.object3D.quaternion.toArray(),
          scale: item.object3D.scale.toArray(),
          visible: item.visible,
          locked: item.locked,
          groupId: item.groupId,
          attachedTo: item.attachedTo,
        });
      } else if (item.type === 'group') {
        serializedItems.push({
          id: item.id,
          type: 'group',
          name: item.name,
          pos: item.object3D.position.toArray(),
          quat: item.object3D.quaternion.toArray(),
          scale: item.object3D.scale.toArray(),
          visible: item.visible,
          locked: item.locked,
          collapsed: item.collapsed,
        });
      }
    }

    return {
      format: 'macroartposer-scene',
      version: 1,
      camera: {
        pos: this.camera.position.toArray(),
        target: this.orbit.target.toArray(),
        fov: this.camera.fov,
      },
      savedCameras: this.savedCameras,
      items: serializedItems,
    };
  }

  async loadSceneData(data, { replace = true, addAsGroup = false, recordHistory = true } = {}) {
    if (!data?.items) return;
    this._isRestoringHistory = true;

    if (replace) {
      this.transform.detach();
      this.selectedId = null;
      this.selectedJoint = null;
      this.selectedIK = null;
      this._clearMarkers();
      for (const [id, item] of Array.from(this.items.entries())) {
        if (id === 'light_main') continue;
        item.object3D.parent?.remove(item.object3D);
        this.items.delete(id);
      }
    }

    let wrapperGroup = null;
    if (!replace && addAsGroup) {
      wrapperGroup = this.createGroup('Imported Scene');
    }

    const idMap = new Map();

    // Pass 1: Light & Groups
    for (const s of data.items) {
      if (s.type === 'light' && replace) {
        const l = this.items.get('light_main');
        if (l) {
          l.object3D.position.fromArray(s.pos);
          if (s.target) this.dirLightTarget.position.fromArray(s.target);
          l.object3D.lookAt(this.dirLightTarget.position);
          this.setLightIntensity(s.intensity ?? 1.65);
          if (s.color) this.setItemColor('light_main', s.color);
        }
      } else if (s.type === 'group') {
        const g = this.createGroup(s.name);
        g.object3D.position.fromArray(s.pos);
        g.object3D.quaternion.fromArray(s.quat);
        g.object3D.scale.fromArray(s.scale);
        idMap.set(s.id, g.id);
      }
    }

    // Pass 2: Models
    for (const s of data.items) {
      if (s.type !== 'model') continue;
      let modelItem = null;
      if (s.isExternal && s.sourceUrl) {
        try {
          const adapter = await loadExternalRiggedModelFromUrl(s.sourceUrl, s.name, {
            id: s.presetId,
            license: s.license,
          });
          modelItem = this.addExternalModelAdapter(adapter, {
            select: false,
            position: s.pos,
            pose: null,
            recordHistory: false,
          });
        } catch {
          modelItem = this.addProceduralModel('mannequin', {
            select: false,
            position: s.pos,
            pose: null,
            recordHistory: false,
          });
        }
      } else {
        modelItem = this.addProceduralModel(s.presetId || 'mannequin', {
          select: false,
          position: s.pos,
          pose: null,
          recordHistory: false,
        });
      }
      modelItem.name = s.name;
      modelItem.object3D.quaternion.fromArray(s.quat);
      modelItem.object3D.scale.fromArray(s.scale);
      if (s.color && !modelItem.isExternal) this.setItemColor(modelItem.id, s.color);
      if (s.bodyShape) {
        applyModelBodyShape(modelItem.rigAdapter, s.bodyShape);
      }
      if (s.pose) {
        applyCanonicalPoseToRig(modelItem.rigAdapter, s.pose);
      }
      modelItem.visible = s.visible !== false;
      modelItem.object3D.visible = modelItem.visible;
      modelItem.locked = Boolean(s.locked);
      if (wrapperGroup) this.assignItemToGroup(modelItem.id, wrapperGroup.id);
      else if (s.groupId && idMap.has(s.groupId)) this.assignItemToGroup(modelItem.id, idMap.get(s.groupId));
      idMap.set(s.id, modelItem.id);
    }

    // Pass 3: Props
    for (const s of data.items) {
      if (s.type !== 'prop' || !s.propId || s.propId === 'custom_prop') continue;
      const prop = this.addProp(s.propId, { position: s.pos, color: s.color, recordHistory: false });
      prop.name = s.name;
      prop.object3D.quaternion.fromArray(s.quat);
      prop.object3D.scale.fromArray(s.scale);
      prop.visible = s.visible !== false;
      prop.object3D.visible = prop.visible;
      prop.locked = Boolean(s.locked);
      if (s.attachedTo && idMap.has(s.attachedTo.modelId)) {
        const targetModel = this.items.get(idMap.get(s.attachedTo.modelId));
        const bone = targetModel?.rigAdapter?.boneMap?.[s.attachedTo.boneId];
        if (bone) {
          bone.add(prop.object3D);
          prop.object3D.position.fromArray(s.pos);
          prop.object3D.quaternion.fromArray(s.quat);
          prop.object3D.scale.fromArray(s.scale);
          prop.attachedTo = { modelId: targetModel.id, boneId: s.attachedTo.boneId };
        }
      } else if (wrapperGroup) {
        this.assignItemToGroup(prop.id, wrapperGroup.id);
      } else if (s.groupId && idMap.has(s.groupId)) {
        this.assignItemToGroup(prop.id, idMap.get(s.groupId));
      }
    }

    if (replace && data.camera) {
      this.camera.position.fromArray(data.camera.pos);
      this.orbit.target.fromArray(data.camera.target);
      this.setFOV(data.camera.fov || 42);
      this.orbit.update();
    }
    if (replace && Array.isArray(data.savedCameras)) {
      this.savedCameras = data.savedCameras;
    }

    const firstModel = Array.from(this.items.values()).find((i) => i.type === 'model');
    if (firstModel) this.selectItem(firstModel.id);

    this._isRestoringHistory = false;
    if (recordHistory) this.pushHistory('Load Scene');
    this._notify();
  }

  pushHistory(label = 'Edit') {
    if (this._isRestoringHistory) return;
    // Fast lightweight snapshot of poses & transforms
    const snap = JSON.stringify(this.serializeScene());
    if (this.history[this.historyIndex]?.snap === snap) return;
    this.history = this.history.slice(0, this.historyIndex + 1);
    this.history.push({ label, snap });
    if (this.history.length > 40) this.history.shift();
    this.historyIndex = this.history.length - 1;
    // Auto-save latest scene to localStorage
    try {
      localStorage.setItem('macroartposer_autosave_v1', snap);
    } catch {
      // Ignore quota errors
    }
  }

  canUndo() {
    return this.historyIndex > 0;
  }

  canRedo() {
    return this.historyIndex < this.history.length - 1;
  }

  async undo() {
    if (!this.canUndo()) return;
    this.historyIndex--;
    await this.loadSceneData(JSON.parse(this.history[this.historyIndex].snap), {
      replace: true,
      recordHistory: false,
    });
  }

  async redo() {
    if (!this.canRedo()) return;
    this.historyIndex++;
    await this.loadSceneData(JSON.parse(this.history[this.historyIndex].snap), {
      replace: true,
      recordHistory: false,
    });
  }

  // Re-bind bone mapping after user edits the Flexible Bone Mapper Inspector
  applyCustomBoneMap(modelId, newCanonicalToBoneNameMap) {
    const item = this.items.get(modelId);
    if (!item || item.type !== 'model') return;
    const adapter = item.rigAdapter;
    const savedPose = clonePose(adapter.canonicalPose);

    // Reset current bones to rest before re-mapping
    for (const [cid, restQ] of Object.entries(adapter.restLocalQuat)) {
      const b = adapter.boneMap[cid];
      if (b && restQ) b.quaternion.copy(restQ);
    }

    const byName = new Map(adapter.allBones.map((b) => [b.name, b]));
    const updatedMap = {};
    for (const [cid, bName] of Object.entries(newCanonicalToBoneNameMap)) {
      if (bName && byName.has(bName)) {
        updatedMap[cid] = byName.get(bName);
      }
    }
    adapter.boneMap = updatedMap;
    rebuildRestCalibration(adapter);
    applyCanonicalPoseToRig(adapter, savedPose);
    this._rebuildJointAndIKMarkers();
    this._notify();
  }

  _tagHierarchy(obj, itemId) {
    obj.userData.itemId = itemId;
    obj.traverse((child) => {
      child.userData.itemId = itemId;
    });
  }

  _animate() {
    this._rafId = requestAnimationFrame(this._animate);
    const dt = Math.min(this._clock.getDelta(), 0.05);

    if (this.activeAnim.playing && this.activeAnim.clipId) {
      this.activeAnim.time = (this.activeAnim.time + dt / this.activeAnim.duration) % 1;
      this._applyCurrentAnimFrame();
      this.callbacks.onAnimTick?.(this.activeAnim.time, this.activeAnim.duration);
    }

    this.orbit.update();
    if (this.macroLens && this.macroLens.isEffectActive(this.settings)) {
      this.macroLens.render(this.renderer, this.scene, this.camera, this.settings, null);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }
}
