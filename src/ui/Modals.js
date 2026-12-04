import { ICONS } from './icons.js';
import { LAYOUT_OPTIONS } from './ViewportLayout.js';
import {
  PROCEDURAL_MODEL_PRESETS,
  buildProceduralModel,
  DEFAULT_BODY_SHAPE,
  BODY_SHAPE_PRESETS,
  BODY_SHAPE_RANGES,
  isDefaultBodyShape,
} from '../rig/proceduralModels.js';
import {
  OPEN_LICENSE_MODELS,
  FREE_MODEL_REPOSITORIES,
  loadExternalRiggedModelFromUrl,
} from '../rig/openModelCatalog.js';
import { CORE_BONES, BONE_LABELS, extractHandPose } from '../rig/unifiedRig.js';
import { syncRigToCanonicalPose, getRigMappingSummary } from '../rig/boneMapper.js';
import { BUILTIN_POSES, POSE_CATEGORIES } from '../library/builtinPoses.js';
import { MACRO_POSES, MACRO_POSE_CATEGORIES } from '../library/macroPoses.js';
import {
  PREMADE_MACRO_SCENES,
  PREMADE_STANDARD_SCENES,
  MACRO_SCENE_CATEGORIES,
} from '../library/macroScenes.js';
import { HAND_POSE_PRESETS } from '../library/handPoses.js';
import { BUILTIN_ANIMATIONS } from '../library/animations.js';
import {
  loadCustomPoses,
  addCustomPose,
  updateCustomPose,
  deleteCustomPose,
  exportCustomLibraryJson,
} from '../library/customLibrary.js';
import { PROP_PRESETS } from '../library/propsLibrary.js';
import {
  exportTransparentPng,
  exportViewportScreenshot,
  exportDepthMap,
  exportNormalMap,
  exportCannyMap,
  exportOpenPose,
  exportSceneToOBJ,
  exportSceneToGLB,
  capturePoseThumbnail,
} from '../engine/ExportEngine.js';
import {
  ANALYZER_KEYPOINTS,
  ANALYZER_EDGES,
  analyzeImagePose,
  createStarterKeypoints,
  solveCanonicalPoseFromKeypoints,
  generateSampleReferenceArt,
} from '../ai/poseAnalyzer.js';

const COLOR_SWATCHES = [
  '#d4c3b0', '#c9d2dc', '#e2d7d5', '#cbd5e1', '#94a3b8', '#64748b', '#334155',
  '#f59e0b', '#fb923c', '#f87171', '#38bdf8', '#34d399', '#e2e8f0', '#ffffff',
];

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class StudioModals {
  constructor(app) {
    this.app = app;
    this.engine = app.engine;
    this.drawerHost = document.getElementById('drawer-host');
    this.modalBackdrop = document.getElementById('modal-backdrop');
    this.modalHost = document.getElementById('modal-host');
    this.cropOverlay = document.getElementById('export-crop-overlay');
    this.cropBox = document.getElementById('export-crop-box');
    this.cropBadge = document.getElementById('crop-dimensions-badge');

    this.activeDrawer = null;
    this.activeModal = null;

    // UI state per drawer
    this.modelsTab = 'builtin';
    this.modelsSwapMode = false;
    this.openModelFilter = 'All';
    this.posesTab = 'builtin';
    this.poseCategory = 'All';
    this.poseSearch = '';
    this.poseRefModel = 'current';
    this.customSearch = '';
    this.macroPoseCategory = 'All';
    this.macroPoseSearch = '';
    this.macroAutoSnapCamera = true;
    this.scenesTab = 'macro';
    this.sceneCategory = 'All';
    this.sceneSearch = '';
    this.refGiantModel = 'default';
    this.refTinyModel = 'default';
    this.handSide = 'Left';
    this.sceneReplace = true;
    this.sceneAddAsGroup = true;
    this.exportOpts = {
      width: 1024,
      height: 1024,
      cannyThreshold: 36,
      cannyInkWhite: false,
    };

    // AI Photo Pose Analyzer state
    this.analyzerState = {
      imageUrl: null,
      imageEl: null,
      keypoints: null,
      status: 'Upload, drag-and-drop, or paste (Ctrl+V) any photo, drawing, or anime artwork.',
      statusOk: false,
      depthStrength: 0.72,
      facingBack: false,
      mirrorResult: false,
      draggingKey: null,
      livePreview: true,
    };

    this._initCropHandles();

    this.modalBackdrop.addEventListener('click', (e) => {
      if (e.target === this.modalBackdrop) this.closeModal();
    });
  }

  openDrawer(name, opts = {}) {
    if (this.activeDrawer === name && !opts.force) {
      this.closeDrawer();
      return;
    }
    this.activeDrawer = name;
    if (opts.swapMode !== undefined) this.modelsSwapMode = opts.swapMode;
    if (opts.tab) {
      if (name === 'poses') this.posesTab = opts.tab;
      if (name === 'models') this.modelsTab = opts.tab;
      if (name === 'scenes') this.scenesTab = opts.tab;
    }

    this.drawerHost.classList.remove('hidden', 'align-right', 'wide', 'sheet-expanded');
    document.body.classList.add('drawer-open');
    if (opts.alignRight) this.drawerHost.classList.add('align-right');
    if (
      name === 'models' ||
      name === 'poses' ||
      name === 'macroPoses' ||
      name === 'scenes' ||
      name === 'export'
    ) {
      this.drawerHost.classList.add('wide');
    }

    // Show interactive crop box when Export drawer is open
    if (name === 'export') {
      this.cropOverlay.classList.remove('hidden');
      this._syncCropBoxToOptions();
    } else {
      this.cropOverlay.classList.add('hidden');
      if (this.engine.settings.depthPreview) {
        this.engine.updateSettings({ depthPreview: false });
      }
    }

    this.renderDrawer();
    this.app.renderTopToolbars();
  }

  closeDrawer() {
    this.activeDrawer = null;
    this.drawerHost.classList.add('hidden');
    this.drawerHost.classList.remove('sheet-expanded');
    this.drawerHost.style.transform = '';
    this.drawerHost.innerHTML = '';
    document.body.classList.remove('drawer-open');
    this.cropOverlay.classList.add('hidden');
    if (this.engine.settings.depthPreview) {
      this.engine.updateSettings({ depthPreview: false });
    }
    this.app.renderTopToolbars();
  }

  openModal(name) {
    this.closeDrawer();
    this.activeModal = name;
    this.modalBackdrop.classList.remove('hidden');
    this.renderModal();
  }

  closeModal() {
    this.activeModal = null;
    this.modalBackdrop.classList.add('hidden');
    this.modalHost.innerHTML = '';
  }

  refreshIfOpen() {
    if (this.activeDrawer) this.renderDrawer();
    if (this.activeModal === 'rigMapper') this.renderModal();
  }

  // =========================================================================
  // Shared Reference Character Model Picker Helpers
  // =========================================================================

  _renderModelSelectOptions(defaultValue, defaultLabel, selectedValue) {
    const sel = selectedValue || defaultValue;
    const builtInOpts = PROCEDURAL_MODEL_PRESETS.map(
      (p) => `<option value="${escapeHtml(p.id)}" ${sel === p.id ? 'selected' : ''}>${escapeHtml(p.name)}${p.category === 'Furry / Anthro' ? ' [Furry]' : ''}</option>`
    ).join('');
    const openOpts = OPEN_LICENSE_MODELS.map((m) => {
      const val = `open:${m.id}`;
      const tag = m.category === 'Furry / Anthro' ? ' [CC0 Furry]' : m.supportsMouth ? ' [Mouth Rig]' : '';
      return `<option value="${escapeHtml(val)}" ${sel === val ? 'selected' : ''}>${escapeHtml(m.name)}${tag}</option>`;
    }).join('');
    return `
      <option value="${escapeHtml(defaultValue)}" ${sel === defaultValue ? 'selected' : ''}>${escapeHtml(defaultLabel)}</option>
      <optgroup label="Built-in Models (Instant • Hinged Jaw)">${builtInOpts}</optgroup>
      <optgroup label="Free CC0 / MIT External Models (GLB / VRM)">${openOpts}</optgroup>
    `;
  }

  async _createAdapterForModelKey(modelKey, fallbackPreset = 'mannequin') {
    if (!modelKey || modelKey === 'default' || modelKey === 'current') {
      return buildProceduralModel(fallbackPreset);
    }
    if (modelKey.startsWith('open:')) {
      const openId = modelKey.slice(5);
      const meta = OPEN_LICENSE_MODELS.find((m) => m.id === openId);
      if (meta) {
        try {
          this.app.toast(`Loading ${meta.name} (${meta.license})...`, 'info');
          return await loadExternalRiggedModelFromUrl(meta.url, meta.name, meta);
        } catch (err) {
          console.warn('External model load failed, falling back to procedural preset:', err);
          this.app.toast(`Could not load ${meta.name}; using built-in model instead.`, 'warn');
        }
      }
      return buildProceduralModel(fallbackPreset);
    }
    return buildProceduralModel(modelKey);
  }

  async _ensurePoseReferenceModel() {
    let model = this._ensureModelSelected();
    if (!model) return null;
    if (!this.poseRefModel || this.poseRefModel === 'current') return model;

    const targetId = this.poseRefModel.startsWith('open:') ? this.poseRefModel.slice(5) : this.poseRefModel;
    if (model.presetId === targetId) return model;

    const adapter = await this._createAdapterForModelKey(this.poseRefModel, model.presetId || 'mannequin');
    this.engine.swapSelectedModel(adapter);
    this.app.toast(`Reference model switched to ${adapter.modelName}`, 'info');
    return this.engine.getSelectedItem();
  }

  // =========================================================================
  // Drawer Rendering Router
  // =========================================================================

  renderDrawer() {
    switch (this.activeDrawer) {
      case 'models': this._renderModelsDrawer(); break;
      case 'poses': this._renderPosesDrawer(); break;
      case 'macroPoses': this._renderMacroPosesDrawer(); break;
      case 'macroLens': this._renderMacroLensDrawer(); break;
      case 'hands': this._renderHandsDrawer(); break;
      case 'mouth': this._renderMouthDrawer(); break;
      case 'bodyShape': this._renderBodyShapeDrawer(); break;
      case 'props': this._renderPropsDrawer(); break;
      case 'scenes': this._renderScenesDrawer(); break;
      case 'camera': this._renderCameraDrawer(); break;
      case 'export': this._renderExportDrawer(); break;
      case 'saveLoad': this._renderSaveLoadDrawer(); break;
      case 'resetScene': this._renderResetSceneDrawer(); break;
      case 'groups': this._renderGroupsDrawer(); break;
      case 'color': this._renderColorDrawer(); break;
      case 'light': this._renderLightDrawer(); break;
      case 'settings': this._renderSettingsDrawer(); break;
      default: this.closeDrawer();
    }
  }

  _drawerHeader(title, icon = '') {
    const isExpanded = this.drawerHost.classList.contains('sheet-expanded');
    return `
      <div class="sheet-grabber" data-sheet-drag aria-hidden="true"><span></span></div>
      <div class="drawer-header" data-sheet-drag>
        <h2 class="drawer-title">${icon}<span>${title}</span></h2>
        <div class="drawer-header-actions">
          <button class="btn-icon-sm sheet-expand-btn" data-sheet-expand type="button" title="${isExpanded ? 'Compact Sheet' : 'Expand Sheet'}">
            ${isExpanded ? ICONS.chevronDown : ICONS.chevronUp}
          </button>
          <button class="btn-icon-sm" data-close-drawer type="button" title="Close">${ICONS.close}</button>
        </div>
      </div>
    `;
  }

  _bindCloseDrawer() {
    this.drawerHost.querySelector('[data-close-drawer]')?.addEventListener('click', () => this.closeDrawer());

    const expandBtn = this.drawerHost.querySelector('[data-sheet-expand]');
    expandBtn?.addEventListener('click', () => {
      const expanded = this.drawerHost.classList.toggle('sheet-expanded');
      expandBtn.innerHTML = expanded ? ICONS.chevronDown : ICONS.chevronUp;
      expandBtn.title = expanded ? 'Compact Sheet' : 'Expand Sheet';
      if (this.activeDrawer === 'export') this._syncCropBoxToOptions();
    });

    // Touch swipe-down-to-close / swipe-up-to-expand for portrait bottom sheets
    const dragTargets = this.drawerHost.querySelectorAll('[data-sheet-drag]');
    dragTargets.forEach((el) => {
      let startY = null;
      let deltaY = 0;

      el.addEventListener('pointerdown', (e) => {
        if (!this.app.layout?.profile?.isSheetMode) return;
        if (e.target.closest('button')) return;
        startY = e.clientY;
        deltaY = 0;
        el.setPointerCapture(e.pointerId);
      });

      el.addEventListener('pointermove', (e) => {
        if (startY === null) return;
        deltaY = e.clientY - startY;
        if (deltaY > 0) {
          this.drawerHost.style.transform = `translateY(${Math.min(deltaY, 240)}px)`;
        }
      });

      const finishSwipe = () => {
        if (startY === null) return;
        const dy = deltaY;
        startY = null;
        deltaY = 0;
        this.drawerHost.style.transform = '';

        if (dy > 70) {
          if (this.drawerHost.classList.contains('sheet-expanded')) {
            this.drawerHost.classList.remove('sheet-expanded');
            if (expandBtn) expandBtn.innerHTML = ICONS.chevronUp;
          } else {
            this.closeDrawer();
          }
        } else if (dy < -48) {
          this.drawerHost.classList.add('sheet-expanded');
          if (expandBtn) expandBtn.innerHTML = ICONS.chevronDown;
        }
      };

      el.addEventListener('pointerup', finishSwipe);
      el.addEventListener('pointercancel', finishSwipe);
    });
  }

  // -------------------------------------------------------------------------
  // 1. MODELS & FLEXIBLE OPEN-LICENSE RIGGING HUB
  // -------------------------------------------------------------------------
  _renderModelsDrawer() {
    const sel = this.engine.getSelectedItem();
    const canSwap = sel?.type === 'model';
    const actionLabel = this.modelsSwapMode && canSwap ? 'Swap Model (Keep Pose)' : 'Add to Scene';

    this.drawerHost.innerHTML = `
      ${this._drawerHeader(this.modelsSwapMode && canSwap ? 'Change Model (Keep Pose)' : '3D Models & Open-License Hub', ICONS.person)}
      <div class="drawer-body">
        ${canSwap ? `
          <label class="switch-row" style="padding: 2px 0;">
            <div>
              <strong>Replace Selected Model (Keep Current Pose)</strong>
              <small>Instantly test your pose on any built-in or external open-license rig</small>
            </div>
            <input type="checkbox" class="switch-input" id="chk-swap-mode" ${this.modelsSwapMode ? 'checked' : ''} />
          </label>
        ` : ''}

        <div class="tabs-row">
          <button class="tab-btn ${this.modelsTab === 'builtin' ? 'active' : ''}" data-mtab="builtin">Built-in (${PROCEDURAL_MODEL_PRESETS.length})</button>
          <button class="tab-btn ${this.modelsTab === 'open' ? 'active' : ''}" data-mtab="open">Free CC0/MIT (${OPEN_LICENSE_MODELS.length})</button>
          <button class="tab-btn ${this.modelsTab === 'import' ? 'active' : ''}" data-mtab="import">Import / Search</button>
        </div>

        <div id="models-tab-content"></div>
      </div>
    `;

    this._bindCloseDrawer();
    this.drawerHost.querySelector('#chk-swap-mode')?.addEventListener('change', (e) => {
      this.modelsSwapMode = e.target.checked;
      this._renderModelsDrawer();
    });
    this.drawerHost.querySelectorAll('[data-mtab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.modelsTab = btn.dataset.mtab;
        this._renderModelsDrawer();
      });
    });

    const content = this.drawerHost.querySelector('#models-tab-content');

    if (this.modelsTab === 'builtin') {
      content.innerHTML = `
        <div class="status-box" style="margin-bottom:8px;">
          All <strong>${PROCEDURAL_MODEL_PRESETS.length} built-in models</strong> include full body + finger articulation AND a <strong>hinged Jaw rig</strong> for the Mouth Open/Close slider!
        </div>
        <div class="card-grid-2">
          ${PROCEDURAL_MODEL_PRESETS.map((p) => `
            <button class="asset-card" data-proc-model="${p.id}">
              <div class="asset-card-title">${escapeHtml(p.name)}</div>
              <div style="font-size:11px;color:var(--text-secondary);line-height:1.35;">${escapeHtml(p.description)}</div>
              <div class="asset-card-meta">
                <span class="license-tag" style="${p.category === 'Furry / Anthro' ? 'background:var(--accent-soft);color:var(--accent);' : ''}">${escapeHtml(p.category)}</span>
                <span class="license-tag">Jaw Rig</span>
              </div>
            </button>
          `).join('')}
        </div>
      `;
      content.querySelectorAll('[data-proc-model]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const pid = btn.dataset.procModel;
          if (this.modelsSwapMode && canSwap) {
            const adapter = buildProceduralModel(pid);
            this.engine.swapSelectedModel(adapter);
            this.app.toast(`Swapped model to ${adapter.modelName} (pose preserved)`, 'success');
          } else {
            const item = this.engine.addProceduralModel(pid);
            this.app.toast(`Added ${item.name}`, 'success');
          }
        });
      });
    } else if (this.modelsTab === 'open') {
      const filters = ['All', 'Furry / Anthro', 'Mouth Rig', 'Humanoid GLB'];
      const filteredOpen = OPEN_LICENSE_MODELS.filter((m) => {
        if (this.openModelFilter === 'All') return true;
        if (this.openModelFilter === 'Furry / Anthro') return m.category === 'Furry / Anthro';
        if (this.openModelFilter === 'Mouth Rig') return Boolean(m.supportsMouth);
        return m.category !== 'Furry / Anthro';
      });
      content.innerHTML = `
        <div class="status-box" style="margin-bottom:8px;">
          One-click <strong>free CC0 / MIT rigged GLB & VRM avatars</strong> (including furry/anthro & mouth-morph rigs) auto-mapped onto MacroArtPoser's unified skeleton!
        </div>
        <div class="pill-filters" style="margin-bottom:8px;">
          ${filters.map((f) => `
            <button class="filter-pill ${this.openModelFilter === f ? 'active' : ''}" data-open-filter="${escapeHtml(f)}">${escapeHtml(f)}</button>
          `).join('')}
        </div>
        <div class="card-grid-2">
          ${filteredOpen.map((m) => `
            <button class="asset-card" data-open-model="${m.id}">
              <div class="asset-card-title">${escapeHtml(m.name)}</div>
              <div style="font-size:11px;color:var(--text-secondary);line-height:1.35;">${escapeHtml(m.description)}</div>
              <div class="asset-card-meta">
                <span>${escapeHtml(m.category === 'Furry / Anthro' ? 'Furry / Anthro' : m.author)}</span>
                <span class="license-tag" style="${m.supportsMouth ? 'background:var(--info-soft);color:var(--info);' : ''}">${m.supportsMouth ? `${escapeHtml(m.license)} • Mouth` : escapeHtml(m.license)}</span>
              </div>
            </button>
          `).join('')}
        </div>
      `;
      content.querySelectorAll('[data-open-filter]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.openModelFilter = btn.dataset.openFilter;
          this._renderModelsDrawer();
        });
      });
      content.querySelectorAll('[data-open-model]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const m = OPEN_LICENSE_MODELS.find((x) => x.id === btn.dataset.openModel);
          if (!m) return;
          this.app.toast(`Loading ${m.name} (${m.license})...`, 'info');
          try {
            const adapter = await loadExternalRiggedModelFromUrl(m.url, m.name, m);
            const sum = getRigMappingSummary(adapter);
            const mouthMsg = sum.supportsMouth ? ` + ${sum.mouthSupportLabel}` : '';
            if (this.modelsSwapMode && canSwap) {
              this.engine.swapSelectedModel(adapter);
              this.app.toast(`Swapped to ${m.name} (${sum.mappedCore}/${sum.totalCore} bones${mouthMsg})!`, 'success');
            } else {
              this.engine.addExternalModelAdapter(adapter);
              this.app.toast(`Loaded ${m.name} (${sum.mappedCore}/${sum.totalCore} bones${mouthMsg})!`, 'success');
            }
          } catch (err) {
            console.error(err);
            this.app.toast(`Could not fetch ${m.name}. Try dropping a local .GLB/.VRM/.FBX file!`, 'warn');
          }
        });
      });
    } else {
      content.innerHTML = `
        <div class="field-row">
          <div class="section-label">1. Upload Any Rigged Character File</div>
          <div style="font-size:11.5px;color:var(--text-secondary);">
            Supports <strong>Mixamo, VRM/VRoid, Quaternius, Blender Rigify, ReadyPlayerMe, Unity & Unreal</strong> skeletons (.glb, .gltf, .vrm, .fbx).
          </div>
          <div class="row-actions">
            <button class="btn-primary" id="btn-upload-model-file">${ICONS.upload} Upload .GLB / .VRM / .FBX</button>
            ${canSwap ? `<button class="btn-secondary" id="btn-open-bone-mapper">${ICONS.bones} Rig Bone Mapper</button>` : ''}
          </div>
        </div>

        <div class="divider"></div>

        <div class="field-row">
          <div class="section-label">2. Load Direct Model URL (.glb / .vrm / .fbx)</div>
          <div style="display:flex;gap:6px;">
            <input class="text-input" id="input-model-url" placeholder="https://.../character.glb" />
            <button class="btn-secondary" id="btn-load-model-url">${actionLabel.split(' ')[0]}</button>
          </div>
        </div>

        <div class="divider"></div>

        <div class="field-row">
          <div class="section-label">3. Free Open-License 3D Model Sources</div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${FREE_MODEL_REPOSITORIES.map((repo) => `
              <a href="${repo.url}" target="_blank" rel="noopener noreferrer" class="asset-card" style="text-decoration:none;">
                <div class="row-between">
                  <span class="asset-card-title">${escapeHtml(repo.name)}</span>
                  <span class="license-tag">${escapeHtml(repo.license)}</span>
                </div>
                <div style="font-size:11px;color:var(--text-secondary);">${escapeHtml(repo.desc)}</div>
              </a>
            `).join('')}
          </div>
        </div>
      `;

      content.querySelector('#btn-upload-model-file')?.addEventListener('click', () => {
        document.getElementById('input-model-file').click();
      });
      content.querySelector('#btn-open-bone-mapper')?.addEventListener('click', () => {
        this.openModal('rigMapper');
      });
      content.querySelector('#btn-load-model-url')?.addEventListener('click', async () => {
        const url = content.querySelector('#input-model-url').value.trim();
        if (!url) return;
        this.app.toast('Loading model from URL & auto-mapping skeleton...', 'info');
        try {
          const name = decodeURIComponent(url.split('/').pop()?.split('?')[0] || 'Web Model').replace(/\.[^.]+$/, '');
          const adapter = await loadExternalRiggedModelFromUrl(url, name);
          const sum = getRigMappingSummary(adapter);
          if (this.modelsSwapMode && canSwap) {
            this.engine.swapSelectedModel(adapter);
          } else {
            this.engine.addExternalModelAdapter(adapter);
          }
          this.app.toast(`Loaded ${name} (${sum.mappedCore}/${sum.totalCore} core bones mapped)`, 'success');
        } catch (err) {
          console.error(err);
          this.app.toast('Failed to load URL (check CORS or file format). Local upload always works!', 'warn');
        }
      });
    }
  }

  // -------------------------------------------------------------------------
  // 2. POSES, CUSTOM POSE LIBRARY BUILDER & ANIMATIONS
  // -------------------------------------------------------------------------
  _renderPosesDrawer() {
    const customPoses = loadCustomPoses();

    this.drawerHost.innerHTML = `
      ${this._drawerHeader('Poses, Custom Library & Animations', ICONS.poses)}
      <div class="drawer-body">
        <div class="field-row" style="padding:8px 10px;border-radius:var(--radius-sm);background:var(--surface-elevated);border:1px solid var(--border-subtle);">
          <div class="field-header">
            <span style="font-size:11.5px;font-weight:600;">Reference Character Model</span>
            <span style="font-size:10.5px;color:var(--text-muted);">Swaps figure & keeps pose</span>
          </div>
          <select class="select-input" id="sel-pose-ref-model">
            ${this._renderModelSelectOptions('current', 'Current Selected Model', this.poseRefModel)}
          </select>
        </div>

        <div class="tabs-row">
          <button class="tab-btn ${this.posesTab === 'builtin' ? 'active' : ''}" data-ptab="builtin">Presets (${BUILTIN_POSES.length})</button>
          <button class="tab-btn ${this.posesTab === 'custom' ? 'active' : ''}" data-ptab="custom">My Library (${customPoses.length})</button>
          <button class="tab-btn ${this.posesTab === 'anims' ? 'active' : ''}" data-ptab="anims">Animations (${BUILTIN_ANIMATIONS.length})</button>
        </div>
        <div id="poses-tab-body"></div>
      </div>
    `;

    this._bindCloseDrawer();
    this.drawerHost.querySelector('#sel-pose-ref-model')?.addEventListener('change', async (e) => {
      this.poseRefModel = e.target.value;
      if (this.poseRefModel !== 'current') {
        await this._ensurePoseReferenceModel();
      }
    });
    this.drawerHost.querySelectorAll('[data-ptab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.posesTab = btn.dataset.ptab;
        this._renderPosesDrawer();
      });
    });

    const body = this.drawerHost.querySelector('#poses-tab-body');

    if (this.posesTab === 'builtin') {
      const q = this.poseSearch.toLowerCase();
      const filtered = BUILTIN_POSES.filter((p) => {
        const catOk = this.poseCategory === 'All' || p.category === this.poseCategory;
        const textOk = !q || p.name.toLowerCase().includes(q) || p.tags.some((t) => t.includes(q));
        return catOk && textOk;
      });

      body.innerHTML = `
        <input class="search-input" id="pose-search" placeholder="Search poses (sword, kick, sitting, dynamic...)" value="${escapeHtml(this.poseSearch)}" />
        <div class="pill-filters" style="margin:8px 0;">
          ${POSE_CATEGORIES.map((c) => `
            <button class="filter-pill ${this.poseCategory === c ? 'active' : ''}" data-pcat="${c}">${c}</button>
          `).join('')}
        </div>
        <div class="card-grid-2">
          ${filtered.map((p) => `
            <button class="asset-card" data-apply-pose="${p.id}">
              <div class="asset-card-title">${escapeHtml(p.name)}</div>
              <div class="asset-card-meta">
                <span>${p.category}</span>
                <span>${p.tags.slice(0, 2).join(', ')}</span>
              </div>
            </button>
          `).join('')}
        </div>
      `;

      body.querySelector('#pose-search').addEventListener('input', (e) => {
        this.poseSearch = e.target.value;
        this._renderPosesDrawer();
        const inp = this.drawerHost.querySelector('#pose-search');
        inp?.focus();
        inp?.setSelectionRange(inp.value.length, inp.value.length);
      });

      body.querySelectorAll('[data-pcat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.poseCategory = btn.dataset.pcat;
          this._renderPosesDrawer();
        });
      });

      body.querySelectorAll('[data-apply-pose]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const p = BUILTIN_POSES.find((x) => x.id === btn.dataset.applyPose);
          if (!p) return;
          await this._ensurePoseReferenceModel();
          this.engine.applyPose(p.pose);
          this.app.toast(`Applied pose: ${p.name}`, 'success');
        });
      });
    } else if (this.posesTab === 'custom') {
      // CUSTOM POSE LIBRARY BUILDER!
      const q = this.customSearch.toLowerCase();
      const filtered = customPoses.filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q) ||
          (p.tags || []).some((t) => t.toLowerCase().includes(q))
        );
      });

      body.innerHTML = `
        <div class="status-box" style="display:flex;flex-direction:column;gap:8px;margin-bottom:10px;">
          <div class="section-label">Save Current Pose to Your Library</div>
          <div style="display:grid;grid-template-columns:1.3fr 1fr;gap:6px;">
            <input class="text-input" id="custom-pose-name" placeholder="Pose name (e.g. Samurai Ready)" />
            <input class="text-input" id="custom-pose-cat" placeholder="Category" value="Custom" />
          </div>
          <input class="text-input" id="custom-pose-tags" placeholder="Tags (comma separated: action, anime, weapon)" />
          <div class="row-actions">
            <button class="btn-primary" id="btn-save-current-pose" style="flex:1;">${ICONS.bookmark} Capture Pose + 3D Thumbnail</button>
          </div>
        </div>

        <div class="row-between" style="margin-bottom:8px;">
          <input class="search-input" id="custom-pose-search" placeholder="Search your library..." value="${escapeHtml(this.customSearch)}" />
          <button class="btn-secondary" id="btn-export-lib" title="Export Custom Pose Library Pack (.json)">${ICONS.export}</button>
          <button class="btn-secondary" id="btn-import-lib" title="Import Pose Library Pack (.json)">${ICONS.upload}</button>
        </div>

        ${filtered.length === 0 ? `
          <div style="text-align:center;padding:24px 12px;color:var(--text-muted);font-size:12px;">
            Your custom pose library is empty.<br/>Pose a character or analyze a photo/artwork, then save it here with an automatic 3D thumbnail!
          </div>
        ` : `
          <div class="card-grid-2">
            ${filtered.map((p) => `
              <div class="asset-card" style="cursor:default;">
                <div class="asset-thumb" data-apply-custom="${p.id}" style="cursor:pointer;">
                  ${p.thumbnail ? `<img src="${p.thumbnail}" alt="${escapeHtml(p.name)}" />` : `<span style="color:var(--text-muted);font-size:11px;">3D Pose</span>`}
                </div>
                <div class="row-between">
                  <span class="asset-card-title" data-apply-custom="${p.id}" style="cursor:pointer;">${escapeHtml(p.name)}</span>
                  <button class="btn-icon-sm" data-fav-custom="${p.id}" style="width:22px;height:22px;color:${p.favorite ? 'var(--accent)' : 'var(--text-muted)'};" title="Favorite">
                    ${p.favorite ? ICONS.starFilled : ICONS.star}
                  </button>
                </div>
                <div class="asset-card-meta">
                  <span>${escapeHtml(p.category)} • ${escapeHtml(p.source || 'Manual')}</span>
                  <button class="btn-icon-sm danger" data-del-custom="${p.id}" style="width:22px;height:22px;" title="Delete">${ICONS.trash}</button>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      `;

      body.querySelector('#btn-save-current-pose')?.addEventListener('click', () => {
        const model = this._ensureModelSelected();
        if (!model) return;
        const name = body.querySelector('#custom-pose-name').value.trim() || `Pose #${customPoses.length + 1}`;
        const category = body.querySelector('#custom-pose-cat').value.trim() || 'Custom';
        const tags = body.querySelector('#custom-pose-tags').value;
        const pose = syncRigToCanonicalPose(model.rigAdapter);
        const thumbnail = capturePoseThumbnail(this.engine, 256);
        addCustomPose({ name, category, tags, pose, thumbnail, source: 'Studio' });
        this.app.toast(`Saved "${name}" to your Pose Library!`, 'success');
        this._renderPosesDrawer();
      });

      body.querySelector('#custom-pose-search')?.addEventListener('input', (e) => {
        this.customSearch = e.target.value;
        this._renderPosesDrawer();
      });

      body.querySelector('#btn-export-lib')?.addEventListener('click', () => {
        const json = exportCustomLibraryJson();
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'macroartposer-pose-library.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 800);
        this.app.toast('Exported Custom Pose Library JSON', 'success');
      });

      body.querySelector('#btn-import-lib')?.addEventListener('click', () => {
        document.getElementById('input-library-file').click();
      });

      body.querySelectorAll('[data-apply-custom]').forEach((el) => {
        el.addEventListener('click', () => {
          const found = loadCustomPoses().find((x) => x.id === el.dataset.applyCustom);
          if (!found) return;
          this._ensureModelSelected();
          this.engine.applyPose(found.pose);
          this.app.toast(`Applied "${found.name}"`, 'success');
        });
      });

      body.querySelectorAll('[data-fav-custom]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const found = loadCustomPoses().find((x) => x.id === btn.dataset.favCustom);
          if (found) {
            updateCustomPose(found.id, { favorite: !found.favorite });
            this._renderPosesDrawer();
          }
        });
      });

      body.querySelectorAll('[data-del-custom]').forEach((btn) => {
        btn.addEventListener('click', () => {
          deleteCustomPose(btn.dataset.delCustom);
          this.app.toast('Deleted pose from library', 'info');
          this._renderPosesDrawer();
        });
      });
    } else {
      // Animations tab
      body.innerHTML = `
        <div class="status-box" style="margin-bottom:8px;">
          Play any motion cycle and scrub frame-by-frame in the bottom timeline. Click <strong>Freeze Pose</strong> to capture the exact frame for editing!
        </div>
        <div class="card-grid-2">
          ${BUILTIN_ANIMATIONS.map((a) => `
            <button class="asset-card ${this.engine.activeAnim.clipId === a.id ? 'active' : ''}" data-play-anim="${a.id}">
              <div class="asset-card-title">${escapeHtml(a.name)}</div>
              <div style="font-size:11px;color:var(--text-secondary);line-height:1.35;">${escapeHtml(a.description)}</div>
              <div class="asset-card-meta">
                <span>${a.category}</span>
                <span>${a.duration.toFixed(2)}s</span>
              </div>
            </button>
          `).join('')}
        </div>
      `;

      body.querySelectorAll('[data-play-anim]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this._ensureModelSelected();
          this.engine.startAnimation(btn.dataset.playAnim);
          this._renderPosesDrawer();
        });
      });
    }
  }

  // -------------------------------------------------------------------------
  // 3. HAND POSES DRAWER
  // -------------------------------------------------------------------------
  _renderHandsDrawer() {
    this.drawerHost.innerHTML = `
      ${this._drawerHeader('Hand Poses Library', ICONS.hand)}
      <div class="drawer-body">
        <div class="tabs-row">
          <button class="tab-btn ${this.handSide === 'Left' ? 'active' : ''}" data-hside="Left">Left Hand</button>
          <button class="tab-btn ${this.handSide === 'Right' ? 'active' : ''}" data-hside="Right">Right Hand</button>
          <button class="tab-btn ${this.handSide === 'Both' ? 'active' : ''}" data-hside="Both">Both Hands</button>
        </div>

        <div class="row-actions">
          <button class="btn-secondary" id="btn-copy-hand" style="flex:1;">Copy ${this.handSide === 'Right' ? 'Right' : 'Left'} Hand</button>
          <button class="btn-secondary" id="btn-paste-hand" style="flex:1;" ${this.engine.copiedHandPose ? '' : 'disabled'}>Paste Hand</button>
        </div>

        <div class="card-grid-2">
          ${HAND_POSE_PRESETS.map((h) => `
            <button class="asset-card" data-hand-preset="${h.id}">
              <div class="asset-card-title">${escapeHtml(h.name)}</div>
              <div style="font-size:11px;color:var(--text-secondary);">${escapeHtml(h.desc)}</div>
            </button>
          `).join('')}
        </div>
      </div>
    `;

    this._bindCloseDrawer();
    this.drawerHost.querySelectorAll('[data-hside]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.handSide = btn.dataset.hside;
        this._renderHandsDrawer();
      });
    });

    this.drawerHost.querySelector('#btn-copy-hand')?.addEventListener('click', () => {
      const m = this._ensureModelSelected();
      if (!m) return;
      const side = this.handSide === 'Right' ? 'Right' : 'Left';
      this.engine.copiedHandPose = extractHandPose(syncRigToCanonicalPose(m.rigAdapter), side);
      this.app.toast(`Copied ${side} hand pose`, 'info');
      this._renderHandsDrawer();
    });

    this.drawerHost.querySelector('#btn-paste-hand')?.addEventListener('click', () => {
      if (!this.engine.copiedHandPose) return;
      this._ensureModelSelected();
      if (this.handSide === 'Both') {
        this.engine.applyHandPose(this.engine.copiedHandPose, 'Left');
        this.engine.applyHandPose(this.engine.copiedHandPose, 'Right');
      } else {
        this.engine.applyHandPose(this.engine.copiedHandPose, this.handSide);
      }
      this.app.toast(`Pasted hand pose to ${this.handSide}`, 'success');
    });

    this.drawerHost.querySelectorAll('[data-hand-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = HAND_POSE_PRESETS.find((x) => x.id === btn.dataset.handPreset);
        if (!preset) return;
        this._ensureModelSelected();
        if (this.handSide === 'Both') {
          this.engine.applyHandPose(preset, 'Left');
          this.engine.applyHandPose(preset, 'Right');
        } else {
          this.engine.applyHandPose(preset, this.handSide);
        }
        this.app.toast(`Applied ${preset.name} (${this.handSide})`, 'success');
      });
    });
  }

  // -------------------------------------------------------------------------
  // 3B. MOUTH / JAW OPEN-CLOSE DRAWER (Jaw Rig + Morph Targets)
  // -------------------------------------------------------------------------
  _renderMouthDrawer() {
    const sel = this.engine.getSelectedItem();
    const isModel = sel?.type === 'model';
    const adapter = isModel ? sel.rigAdapter : null;
    const supportsMouth = Boolean(adapter?.supportsMouth);
    const val = supportsMouth ? adapter.mouthOpen || 0 : 0;
    const pct = Math.round(val * 100);

    this.drawerHost.innerHTML = `
      ${this._drawerHeader('Mouth & Jaw Control', ICONS.mouth)}
      <div class="drawer-body">
        ${!isModel ? `
          <div class="status-box">
            Select a 3D character model first to adjust its mouth or jaw rig.
          </div>
        ` : !supportsMouth ? `
          <div class="status-box">
            <strong>${escapeHtml(sel.name)}</strong> does not include a skeletal Jaw bone or mouth-open morph targets.<br/><br/>
            Swap to any <strong>Built-in Model</strong> (including Anthro Wolf, Fox, Dragon), <strong>Teddy Bear (CC0 Furry)</strong>, <strong>ReadyPlayerMe</strong>, or <strong>VRM Anime</strong> to use the Mouth slider!
          </div>
          <button class="btn-primary" id="btn-mouth-swap-wolf">${ICONS.swap} Swap to Anthro Wolf (Hinged Jaw)</button>
        ` : `
          <div class="row-between" style="padding:8px 10px;border-radius:var(--radius-sm);background:var(--surface-elevated);border:1px solid var(--border-subtle);">
            <div>
              <strong style="font-size:12px;">${escapeHtml(sel.name)}</strong>
              <div style="font-size:10.5px;color:var(--text-muted);">Detected: ${escapeHtml(adapter.mouthSupportLabel)}</div>
            </div>
            <span class="license-tag" style="background:var(--accent-soft);color:var(--accent);" id="mouth-pct-badge">${pct}%</span>
          </div>

          <div class="field-row">
            <div class="field-header">
              <span>Mouth Open / Close</span>
              <span class="field-value" id="mouth-slider-val">${pct}%</span>
            </div>
            <input type="range" class="studio-slider" id="mouth-open-slider" min="0" max="1" step="0.01" value="${val.toFixed(2)}" />
            <div class="row-between" style="font-size:10.5px;color:var(--text-muted);">
              <span>Closed</span>
              <span>Half</span>
              <span>Wide Open</span>
            </div>
          </div>

          <div class="section-label">Quick Expressions</div>
          <div class="pill-filters">
            <button class="filter-pill ${pct === 0 ? 'active' : ''}" data-mouth-preset="0">Closed (0%)</button>
            <button class="filter-pill ${pct >= 20 && pct <= 30 ? 'active' : ''}" data-mouth-preset="0.25">Parted (25%)</button>
            <button class="filter-pill ${pct >= 45 && pct <= 55 ? 'active' : ''}" data-mouth-preset="0.5">Talking (50%)</button>
            <button class="filter-pill ${pct >= 80 && pct <= 90 ? 'active' : ''}" data-mouth-preset="0.85">Wide / Yawn (85%)</button>
            <button class="filter-pill ${pct >= 96 ? 'active' : ''}" data-mouth-preset="1.0">Max Roar (100%)</button>
          </div>
        `}
      </div>
    `;

    this._bindCloseDrawer();

    this.drawerHost.querySelector('#btn-mouth-swap-wolf')?.addEventListener('click', () => {
      const wolfAdapter = buildProceduralModel('anthro_wolf');
      this.engine.swapSelectedModel(wolfAdapter);
      this.app.toast('Swapped to Anthro Wolf (Hinged Jaw ready!)', 'success');
      this._renderMouthDrawer();
    });

    const slider = this.drawerHost.querySelector('#mouth-open-slider');
    const valEl = this.drawerHost.querySelector('#mouth-slider-val');
    const badgeEl = this.drawerHost.querySelector('#mouth-pct-badge');

    slider?.addEventListener('input', (e) => {
      const next = Number(e.target.value);
      this.engine.setModelMouthOpen(sel.id, next, false);
      const p = Math.round(next * 100);
      if (valEl) valEl.textContent = `${p}%`;
      if (badgeEl) badgeEl.textContent = `${p}%`;
    });

    slider?.addEventListener('change', (e) => {
      this.engine.setModelMouthOpen(sel.id, Number(e.target.value), true);
    });

    this.drawerHost.querySelectorAll('[data-mouth-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = Number(btn.dataset.mouthPreset);
        this.engine.setModelMouthOpen(sel.id, next, true);
        this._renderMouthDrawer();
      });
    });
  }

  // -------------------------------------------------------------------------
  // 3C. CHARACTER BODY SHAPE & PROPORTIONS DRAWER
  // -------------------------------------------------------------------------
  _renderBodyShapeDrawer() {
    const sel = this.engine.getSelectedItem();
    const isModel = sel?.type === 'model';
    const adapter = isModel ? sel.rigAdapter : null;
    const isProc = Boolean(adapter?.isProcedural);
    const shape = { ...DEFAULT_BODY_SHAPE, ...(adapter?.bodyShape || {}) };
    const isCustom = !isDefaultBodyShape(shape);

    const fmtShapeVal = (key, v) => {
      if (key === 'weight') {
        const pct = Math.round(v * 100);
        if (Math.abs(pct) < 2) return 'Neutral (0%)';
        return pct > 0 ? `+${pct}% Fuller` : `${pct}% Slim`;
      }
      if (key === 'belly') {
        return `${Math.round(v * 100)}%`;
      }
      return `${Math.round(v * 100)}%`;
    };

    const sliderSpecs = [
      { key: 'height', label: 'Height (Short ↔ Tall)', step: 0.01, lo: 'Short', hi: 'Tall', procOnly: false },
      { key: 'weight', label: 'Weight / Build (Thin ↔ Fat)', step: 0.02, lo: 'Thin', mid: 'Neutral', hi: 'Plus / Fat', procOnly: false },
      { key: 'hips', label: 'Hip Size (Width & Curve)', step: 0.02, lo: 'Narrow', mid: '100%', hi: 'Wide / Curvy', procOnly: true },
      { key: 'thighs', label: 'Thigh Size & Legs', step: 0.02, lo: 'Slim', mid: '100%', hi: 'Full Thighs', procOnly: true },
      { key: 'waist', label: 'Waist Width', step: 0.02, lo: 'Slim', mid: '100%', hi: 'Wide', procOnly: true },
      { key: 'belly', label: 'Belly / Midsection Roundness', step: 0.02, lo: 'Flat', hi: 'Round Belly', procOnly: true },
      { key: 'chest', label: 'Chest & Shoulders', step: 0.02, lo: 'Narrow', mid: '100%', hi: 'Broad / Full', procOnly: true },
      { key: 'arms', label: 'Arm Thickness', step: 0.02, lo: 'Slender', mid: '100%', hi: 'Thick / Strong', procOnly: true },
      { key: 'legLength', label: 'Leg Length Ratio', step: 0.01, lo: 'Short Legs', mid: '100%', hi: 'Long Legs', procOnly: true },
      { key: 'headSize', label: 'Head Size (Stylization)', step: 0.02, lo: 'Small (Heroic)', mid: '100%', hi: 'Large (Chibi)', procOnly: false },
    ];

    const matchesPreset = (pShape) =>
      Object.keys(DEFAULT_BODY_SHAPE).every(
        (k) => Math.abs((shape[k] ?? DEFAULT_BODY_SHAPE[k]) - pShape[k]) < 0.03
      );

    this.drawerHost.innerHTML = `
      ${this._drawerHeader('Body Shape & Proportions', ICONS.shape)}
      <div class="drawer-body">
        ${!isModel ? `
          <div class="status-box">
            Select a 3D character model first to customize hips, thighs, height, weight, or body proportions.
          </div>
        ` : `
          <div class="row-between" style="padding:8px 10px;border-radius:var(--radius-sm);background:var(--surface-elevated);border:1px solid var(--border-subtle);">
            <div>
              <strong style="font-size:12px;">${escapeHtml(sel.name)}</strong>
              <div style="font-size:10.5px;color:var(--text-muted);">${isProc ? 'Full anatomical & bone sculpting active' : 'Imported rig: Height, Build Width & Head Scale'}</div>
            </div>
            <button class="btn-chip-ghost" id="btn-shape-reset" type="button" ${isCustom ? '' : 'disabled'}>Reset Shape</button>
          </div>

          ${!isProc ? `
            <div class="status-box">
              Imported <strong>.GLB/.VRM</strong> meshes support Height, Weight Width, and Head Size. Swap to a <strong>Built-in Sculpted Mannequin</strong> (keeps your exact pose) for independent Hip, Thigh, Waist & Belly sculpting.
            </div>
            <button class="btn-secondary" id="btn-shape-swap-mannequin" type="button" style="width:100%;">
              ${ICONS.swap} Swap to Sculpted Mannequin
            </button>
          ` : ''}

          <div class="section-label">Quick Body Presets</div>
          <div class="pill-filters">
            ${BODY_SHAPE_PRESETS.map((p) => `
              <button class="filter-pill ${matchesPreset(p.shape) ? 'active' : ''}" data-shape-preset="${escapeHtml(p.id)}" type="button">${escapeHtml(p.name)}</button>
            `).join('')}
          </div>

          <div class="divider"></div>
          <div class="section-label">Proportion Sliders</div>

          ${sliderSpecs
            .filter((sp) => isProc || !sp.procOnly)
            .map((sp) => {
              const [min, max] = BODY_SHAPE_RANGES[sp.key];
              const val = shape[sp.key];
              return `
                <div class="field-row">
                  <div class="field-header">
                    <span>${escapeHtml(sp.label)}</span>
                    <span class="field-value" id="val-shape-${sp.key}">${fmtShapeVal(sp.key, val)}</span>
                  </div>
                  <input type="range" class="studio-slider" id="sl-shape-${sp.key}" data-shape-key="${sp.key}"
                    min="${min}" max="${max}" step="${sp.step}" value="${val.toFixed(2)}" />
                  <div class="row-between" style="font-size:10px;color:var(--text-muted);">
                    <span>${escapeHtml(sp.lo)}</span>
                    ${sp.mid ? `<span>${escapeHtml(sp.mid)}</span>` : ''}
                    <span>${escapeHtml(sp.hi)}</span>
                  </div>
                </div>
              `;
            }).join('')}
        `}
      </div>
    `;

    this._bindCloseDrawer();
    if (!isModel) return;

    this.drawerHost.querySelector('#btn-shape-reset')?.addEventListener('click', () => {
      this.engine.resetModelBodyShape(sel.id, true);
      this._renderBodyShapeDrawer();
    });

    this.drawerHost.querySelector('#btn-shape-swap-mannequin')?.addEventListener('click', () => {
      const mAdapter = buildProceduralModel('mannequin');
      this.engine.swapSelectedModel(mAdapter);
      this.app.toast('Swapped to Sculpted Mannequin (all shape sliders enabled!)', 'success');
      this._renderBodyShapeDrawer();
    });

    this.drawerHost.querySelectorAll('[data-shape-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = BODY_SHAPE_PRESETS.find((x) => x.id === btn.dataset.shapePreset);
        if (!preset) return;
        this.engine.setModelBodyShape(sel.id, preset.shape, true);
        this.app.toast(`Body shape: ${preset.name}`, 'info');
        this._renderBodyShapeDrawer();
      });
    });

    this.drawerHost.querySelectorAll('[data-shape-key]').forEach((sl) => {
      const key = sl.dataset.shapeKey;
      const valEl = this.drawerHost.querySelector(`#val-shape-${key}`);
      sl.addEventListener('input', (e) => {
        const next = Number(e.target.value);
        this.engine.setModelBodyShape(sel.id, { [key]: next }, false);
        if (valEl) valEl.textContent = fmtShapeVal(key, next);
        const resetBtn = this.drawerHost.querySelector('#btn-shape-reset');
        if (resetBtn) resetBtn.disabled = isDefaultBodyShape(sel.rigAdapter?.bodyShape);
      });
      sl.addEventListener('change', (e) => {
        this.engine.setModelBodyShape(sel.id, { [key]: Number(e.target.value) }, true);
        this.drawerHost.querySelectorAll('[data-shape-preset]').forEach((b) => {
          const pr = BODY_SHAPE_PRESETS.find((x) => x.id === b.dataset.shapePreset);
          const cur = sel.rigAdapter?.bodyShape || DEFAULT_BODY_SHAPE;
          const ok = pr && Object.keys(DEFAULT_BODY_SHAPE).every((k) => Math.abs((cur[k] ?? DEFAULT_BODY_SHAPE[k]) - pr.shape[k]) < 0.03);
          b.classList.toggle('active', Boolean(ok));
        });
      });
    });
  }

  // -------------------------------------------------------------------------
  // 4. PROPS DRAWER
  // -------------------------------------------------------------------------
  _renderPropsDrawer() {
    this.drawerHost.innerHTML = `
      ${this._drawerHeader('3D Props & Custom OBJ/GLB', ICONS.cube)}
      <div class="drawer-body">
        <button class="btn-primary" id="btn-upload-prop">${ICONS.upload} Load Custom Prop (.OBJ / .GLB)</button>
        <div class="section-label">Built-in Studio Props</div>
        <div class="card-grid-3">
          ${PROP_PRESETS.map((p) => `
            <button class="asset-card" data-add-prop="${p.id}">
              <div class="asset-card-title">${escapeHtml(p.name)}</div>
              <div class="asset-card-meta"><span>${p.category}</span></div>
            </button>
          `).join('')}
        </div>
      </div>
    `;
    this._bindCloseDrawer();
    this.drawerHost.querySelector('#btn-upload-prop').addEventListener('click', () => {
      document.getElementById('input-prop-file').click();
    });
    this.drawerHost.querySelectorAll('[data-add-prop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = this.engine.addProp(btn.dataset.addProp);
        this.app.toast(`Added prop: ${item.name}`, 'success');
      });
    });
  }

  // -------------------------------------------------------------------------
  // 5A. MACRO POSES LIBRARY DRAWER (Giants, Towering, Pickup, Kaiju, Sleeping)
  // -------------------------------------------------------------------------
  _renderMacroPosesDrawer() {
    const q = this.macroPoseSearch.toLowerCase();
    const filtered = MACRO_POSES.filter((p) => {
      const catOk = this.macroPoseCategory === 'All' || p.category === this.macroPoseCategory;
      const textOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.desc.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q));
      return catOk && textOk;
    });

    this.drawerHost.innerHTML = `
      ${this._drawerHeader(`Macro Poses Library (${MACRO_POSES.length})`, ICONS.giant)}
      <div class="drawer-body">
        <div class="field-row" style="padding:8px 10px;border-radius:var(--radius-sm);background:var(--surface-elevated);border:1px solid var(--border-subtle);">
          <div class="field-header">
            <span style="font-size:11.5px;font-weight:600;">Reference Character Model</span>
            <span style="font-size:10.5px;color:var(--text-muted);">Swaps giant & keeps pose</span>
          </div>
          <select class="select-input" id="sel-macro-pose-ref-model">
            ${this._renderModelSelectOptions('current', 'Current Selected Model', this.poseRefModel)}
          </select>
        </div>

        <label class="switch-row" style="padding:2px 0;">
          <div>
            <strong>Auto-Snap Tiny POV Camera & Macro Blur</strong>
            <small>Automatically frames each giant pose from a tiny viewer perspective</small>
          </div>
          <input type="checkbox" class="switch-input" id="chk-macro-snap" ${this.macroAutoSnapCamera ? 'checked' : ''} />
        </label>

        <input class="search-input" id="macro-pose-search" placeholder="Search giant poses (pickup, step, godzilla, sleeping, couch, yawn...)" value="${escapeHtml(this.macroPoseSearch)}" />

        <div class="pill-filters">
          ${MACRO_POSE_CATEGORIES.map((c) => `
            <button class="filter-pill ${this.macroPoseCategory === c ? 'active' : ''}" data-mcat="${escapeHtml(c)}">${escapeHtml(c)}</button>
          `).join('')}
        </div>

        <div class="card-grid-2">
          ${filtered.map((p) => `
            <button class="asset-card" data-apply-macro="${p.id}">
              <div class="asset-card-title">${escapeHtml(p.name)}</div>
              <div style="font-size:11px;color:var(--text-secondary);line-height:1.35;">${escapeHtml(p.desc)}</div>
              <div class="asset-card-meta">
                <span class="license-tag" style="background:var(--accent-soft);color:var(--accent);">${escapeHtml(p.category.split(' ')[0])}</span>
                <span>${escapeHtml(p.tags.slice(0, 2).join(', '))}</span>
              </div>
            </button>
          `).join('')}
        </div>
      </div>
    `;

    this._bindCloseDrawer();
    this.drawerHost.querySelector('#sel-macro-pose-ref-model')?.addEventListener('change', async (e) => {
      this.poseRefModel = e.target.value;
      if (this.poseRefModel !== 'current') {
        await this._ensurePoseReferenceModel();
      }
    });
    this.drawerHost.querySelector('#chk-macro-snap').addEventListener('change', (e) => {
      this.macroAutoSnapCamera = e.target.checked;
    });
    this.drawerHost.querySelector('#macro-pose-search').addEventListener('input', (e) => {
      this.macroPoseSearch = e.target.value;
      this._renderMacroPosesDrawer();
      const inp = this.drawerHost.querySelector('#macro-pose-search');
      inp?.focus();
      inp?.setSelectionRange(inp.value.length, inp.value.length);
    });
    this.drawerHost.querySelectorAll('[data-mcat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.macroPoseCategory = btn.dataset.mcat;
        this._renderMacroPosesDrawer();
      });
    });
    this.drawerHost.querySelectorAll('[data-apply-macro]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const p = MACRO_POSES.find((x) => x.id === btn.dataset.applyMacro);
        if (!p) return;
        await this._ensurePoseReferenceModel();
        this.engine.applyPose(p.pose);
        if (this.macroAutoSnapCamera && p.recommendedCamera) {
          const rc = p.recommendedCamera;
          this.engine.applyMacroCameraPreset({
            pos: rc.pos,
            target: rc.target,
            fov: rc.fov,
            focusDistance: rc.focusDist,
            macroBlur: rc.blur,
          });
        }
        this.app.toast(`Applied Macro Pose: ${p.name}`, 'success');
      });
    });
  }

  // -------------------------------------------------------------------------
  // 5B. MACRO SCALE & OPTICAL LENS DRAWER (DoF Focus Blur, Wide POV, Fisheye POV)
  // -------------------------------------------------------------------------
  _renderMacroLensDrawer() {
    const s = this.engine.settings;

    this.drawerHost.innerHTML = `
      ${this._drawerHeader('Macro Lens & Tiny-Scale POV', ICONS.lens)}
      <div class="drawer-body">
        <div class="section-label">Tiny Viewer Scale Presets</div>
        <div class="card-grid-2">
          <button class="asset-card ${s.scalePreset === 'normal' ? 'active' : ''}" data-scale-preset="normal">
            <div class="asset-card-title">1:1 Standard Studio</div>
            <div class="asset-card-meta"><span>42° FOV • Sharp</span></div>
          </button>
          <button class="asset-card ${s.scalePreset === 'tabletop' ? 'active' : ''}" data-scale-preset="tabletop">
            <div class="asset-card-title">1:20 Tabletop Tiny</div>
            <div class="asset-card-meta"><span>66° Macro • Bokeh</span></div>
          </button>
          <button class="asset-card ${s.scalePreset === 'tiny' ? 'active' : ''}" data-scale-preset="tiny">
            <div class="asset-card-title">1:50 Ground Worm's-Eye</div>
            <div class="asset-card-meta"><span>86° Wide • Looking Up</span></div>
          </button>
          <button class="asset-card ${s.scalePreset === 'kaiju' ? 'active' : ''}" data-scale-preset="kaiju">
            <div class="asset-card-title">1:200 Kaiju / Colossus</div>
            <div class="asset-card-meta"><span>92° Fisheye + Haze</span></div>
          </button>
        </div>

        <button class="btn-secondary" id="btn-add-scale-ref">
          ${ICONS.giant} Add Tiny Viewer Scale Reference Figure to Scene
        </button>

        <div class="divider"></div>
        <div class="section-label">Lens POV Presets (Wide / Macro / Fisheye)</div>
        <div class="pill-filters">
          <button class="filter-pill" data-lens="105mm">105mm Macro</button>
          <button class="filter-pill" data-lens="50mm">50mm Normal</button>
          <button class="filter-pill" data-lens="24mm">24mm Wide POV</button>
          <button class="filter-pill" data-lens="14mm">14mm Ultra-Wide</button>
          <button class="filter-pill" data-lens="fisheye">10mm Fisheye POV</button>
        </div>

        <div class="field-row">
          <div class="field-header">
            <span>Wide POV (Field of View)</span>
            <span class="field-value" id="ml-fov-val">${Math.round(s.fov)}°</span>
          </div>
          <input type="range" class="studio-slider" id="ml-fov" min="15" max="130" step="1" value="${s.fov}" />
        </div>

        <div class="field-row">
          <div class="field-header">
            <span>Fisheye POV Distortion</span>
            <span class="field-value" id="ml-fish-val">${Math.round(s.fisheyeStrength * 100)}%</span>
          </div>
          <input type="range" class="studio-slider" id="ml-fish" min="0" max="1" step="0.02" value="${s.fisheyeStrength}" />
        </div>

        <div class="divider"></div>
        <div class="row-between" style="flex-wrap:wrap;gap:6px;">
          <span class="section-label">Depth of Field (Focus / Blur Distance)</span>
          <div style="display:flex;align-items:center;gap:6px;">
            <button
              class="${s.blurEnabled && s.macroBlur > 0.01 ? 'btn-chip-accent' : 'btn-chip-ghost'}"
              id="btn-toggle-blur-effect"
              type="button"
              title="Toggle Camera Blur Distance Effect On/Off"
            >
              ${s.blurEnabled && s.macroBlur > 0.01 ? 'Blur: ON' : 'Blur: OFF'}
            </button>
            <button
              class="btn-chip-accent"
              id="btn-pick-focus"
              type="button"
              style="background:${s.pickFocusMode ? 'var(--info)' : 'var(--accent)'};"
            >
              ${s.pickFocusMode ? 'Tap 3D Model...' : 'Click-to-Focus'}
            </button>
          </div>
        </div>

        <div id="ml-blur-controls" style="display:flex;flex-direction:column;gap:10px;transition:opacity 0.16s ease;opacity:${s.blurEnabled && s.macroBlur > 0.01 ? '1' : '0.52'};">
          <div class="field-row">
            <div class="field-header">
              <span>Focus Distance (Near Blur ↔ Far Blur)</span>
              <span class="field-value" id="ml-fdist-val">${s.focusDistance.toFixed(2)}m</span>
            </div>
            <input type="range" class="studio-slider" id="ml-fdist" min="0.15" max="8.0" step="0.05" value="${s.focusDistance}" />
            <div class="row-between" style="font-size:10.5px;color:var(--text-muted);">
              <span>Focus Close (Far Blurs)</span>
              <span>Focus Far (Close Blurs)</span>
            </div>
          </div>

          <div class="field-row">
            <div class="field-header">
              <span>Macro Bokeh Blur Strength (Aperture)</span>
              <span class="field-value" id="ml-blur-val">${Math.round(s.macroBlur * 100)}%</span>
            </div>
            <input type="range" class="studio-slider" id="ml-blur" min="0" max="1" step="0.02" value="${s.macroBlur}" />
          </div>

          <div class="field-row">
            <div class="field-header">
              <span>Sharp Focus Zone Width</span>
              <span class="field-value" id="ml-frange-val">${s.focusRange.toFixed(2)}m</span>
            </div>
            <input type="range" class="studio-slider" id="ml-frange" min="0.2" max="3.5" step="0.05" value="${s.focusRange}" />
          </div>
        </div>

        <div class="divider"></div>
        <div class="field-row">
          <div class="field-header">
            <span>Atmospheric Scale Haze (Colossal Depth)</span>
            <span class="field-value" id="ml-haze-val">${Math.round(s.scaleHaze * 100)}%</span>
          </div>
          <input type="range" class="studio-slider" id="ml-haze" min="0" max="1" step="0.02" value="${s.scaleHaze}" />
        </div>

        <button class="btn-secondary" id="btn-ml-reset">Reset Lens Optics to Normal</button>
      </div>
    `;

    this._bindCloseDrawer();

    const syncBlurUI = () => {
      const st = this.engine.settings;
      const isOn = Boolean(st.blurEnabled && st.macroBlur > 0.01);
      const toggleBtn = this.drawerHost.querySelector('#btn-toggle-blur-effect');
      const group = this.drawerHost.querySelector('#ml-blur-controls');
      if (toggleBtn) {
        toggleBtn.className = isOn ? 'btn-chip-accent' : 'btn-chip-ghost';
        toggleBtn.textContent = isOn ? 'Blur: ON' : 'Blur: OFF';
      }
      if (group) {
        group.style.opacity = isOn ? '1' : '0.52';
      }
    };

    this.drawerHost.querySelector('#btn-toggle-blur-effect').addEventListener('click', () => {
      const enabled = this.engine.toggleBlurDistance();
      this.app.toast(`Camera Blur Distance: ${enabled ? 'ON' : 'OFF'}`, 'info');
      this._renderMacroLensDrawer();
    });

    this.drawerHost.querySelectorAll('[data-scale-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.scalePreset;
        if (key === 'normal') {
          this.engine.applyMacroCameraPreset({
            pos: [2.1, 1.55, 3.1],
            target: [0, 0.95, 0],
            fov: 42,
            focusDistance: 3.2,
            focusRange: 1.8,
            macroBlur: 0.0,
            fisheyeStrength: 0.0,
            scaleHaze: 0.0,
            scalePreset: 'normal',
          });
        } else if (key === 'tabletop') {
          this.engine.applyMacroCameraPreset({
            pos: [0.32, 0.48, 1.38],
            target: [0, 0.92, 0],
            fov: 66,
            focusDistance: 1.05,
            focusRange: 0.72,
            macroBlur: 0.52,
            fisheyeStrength: 0.1,
            scaleHaze: 0.05,
            scalePreset: 'tabletop',
          });
        } else if (key === 'tiny') {
          this.engine.applyMacroCameraPreset({
            pos: [0.08, 0.1, 1.12],
            target: [0, 1.24, 0],
            fov: 86,
            focusDistance: 1.35,
            focusRange: 0.9,
            macroBlur: 0.36,
            fisheyeStrength: 0.28,
            scaleHaze: 0.16,
            scalePreset: 'tiny',
          });
        } else if (key === 'kaiju') {
          this.engine.applyMacroCameraPreset({
            pos: [0.45, 0.12, 1.65],
            target: [0, 1.18, 0],
            fov: 94,
            focusDistance: 1.85,
            focusRange: 1.3,
            macroBlur: 0.28,
            fisheyeStrength: 0.42,
            scaleHaze: 0.44,
            scalePreset: 'kaiju',
          });
        }
        this._renderMacroLensDrawer();
      });
    });

    this.drawerHost.querySelector('#btn-add-scale-ref').addEventListener('click', () => {
      const ref = this.engine.addProp('prop_tiny_ref', { position: [0.18, 0, 0.72] });
      this.app.toast(`Added ${ref.name} beside feet to gauge macro scale!`, 'success');
    });

    this.drawerHost.querySelectorAll('[data-lens]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const l = btn.dataset.lens;
        if (l === '105mm') {
          this.engine.setFOV(24);
          this.engine.updateSettings({ blurEnabled: true, fisheyeStrength: 0, macroBlur: 0.62, focusRange: 0.55 });
        } else if (l === '50mm') {
          this.engine.setFOV(45);
          this.engine.updateSettings({ blurEnabled: true, fisheyeStrength: 0, macroBlur: 0.15, focusRange: 1.4 });
        } else if (l === '24mm') {
          this.engine.setFOV(74);
          this.engine.updateSettings({ fisheyeStrength: 0.08 });
        } else if (l === '14mm') {
          this.engine.setFOV(96);
          this.engine.updateSettings({ fisheyeStrength: 0.24 });
        } else if (l === 'fisheye') {
          this.engine.setFOV(114);
          this.engine.updateSettings({ fisheyeStrength: 0.72 });
        }
        this._renderMacroLensDrawer();
      });
    });

    this.drawerHost.querySelector('#ml-fov').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      this.engine.setFOV(v);
      this.drawerHost.querySelector('#ml-fov-val').textContent = `${Math.round(v)}°`;
    });
    this.drawerHost.querySelector('#ml-fish').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      this.engine.updateSettings({ fisheyeStrength: v });
      this.drawerHost.querySelector('#ml-fish-val').textContent = `${Math.round(v * 100)}%`;
    });
    this.drawerHost.querySelector('#ml-fdist').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      const nextBlur = this.engine.settings.macroBlur < 0.05 ? 0.45 : this.engine.settings.macroBlur;
      this.engine.updateSettings({
        blurEnabled: true,
        focusDistance: v,
        macroBlur: nextBlur,
      });
      this.drawerHost.querySelector('#ml-fdist-val').textContent = `${v.toFixed(2)}m`;
      this.drawerHost.querySelector('#ml-blur-val').textContent = `${Math.round(nextBlur * 100)}%`;
      const blurSlider = this.drawerHost.querySelector('#ml-blur');
      if (blurSlider) blurSlider.value = nextBlur;
      syncBlurUI();
    });
    this.drawerHost.querySelector('#ml-blur').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      this.engine.updateSettings({ blurEnabled: v > 0.01, macroBlur: v });
      this.drawerHost.querySelector('#ml-blur-val').textContent = `${Math.round(v * 100)}%`;
      syncBlurUI();
    });
    this.drawerHost.querySelector('#ml-frange').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      this.engine.updateSettings({ focusRange: v });
      this.drawerHost.querySelector('#ml-frange-val').textContent = `${v.toFixed(2)}m`;
    });
    this.drawerHost.querySelector('#ml-haze').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      this.engine.updateSettings({ scaleHaze: v });
      this.drawerHost.querySelector('#ml-haze-val').textContent = `${Math.round(v * 100)}%`;
    });
    this.drawerHost.querySelector('#btn-pick-focus').addEventListener('click', () => {
      const next = !this.engine.settings.pickFocusMode;
      this.engine.updateSettings({ pickFocusMode: next });
      if (next) this.app.toast('Tap any point on a giant or prop to lock Macro Focus Distance!', 'info');
      this._renderMacroLensDrawer();
    });
    this.drawerHost.querySelector('#btn-ml-reset').addEventListener('click', () => {
      this.engine.updateSettings({
        blurEnabled: false,
        macroBlur: 0,
        fisheyeStrength: 0,
        scaleHaze: 0,
        scalePreset: 'normal',
      });
      this.engine.setFOV(42);
      this._renderMacroLensDrawer();
    });
  }

  // -------------------------------------------------------------------------
  // 5C. PREMADE MACRO SCENES & STANDARD SCENES DRAWER
  // -------------------------------------------------------------------------
  async loadPremadeScene(sc, { replace = true, addAsGroup = true, giantModel = null, tinyModel = null } = {}) {
    if (!sc) return;
    const prevRestoring = this.engine._isRestoringHistory;
    this.engine._isRestoringHistory = true;

    const chosenGiant = giantModel ?? this.refGiantModel ?? 'default';
    const chosenTiny = tinyModel ?? this.refTinyModel ?? 'default';

    const spawnModel = async (role, fallbackPreset, spawnArgs = {}) => {
      const key = role === 'tiny' ? chosenTiny : chosenGiant;
      if (!key || key === 'default') {
        return this.engine.addProceduralModel(fallbackPreset, spawnArgs);
      }
      if (key.startsWith('open:')) {
        const adapter = await this._createAdapterForModelKey(key, fallbackPreset);
        if (adapter.isProcedural) {
          return this.engine.addProceduralModel(adapter.presetId || fallbackPreset, spawnArgs);
        }
        return this.engine.addExternalModelAdapter(adapter, spawnArgs);
      }
      return this.engine.addProceduralModel(key, spawnArgs);
    };

    try {
      if (replace) {
        if (this.app.practice.active) this.app.stopGesturePractice();
        this.engine.clearSceneItems({ resetLight: true });
        this.engine.activePremadeSceneId = sc.id;
      }

      const created = await sc.build(this.engine, {
        giantModel: chosenGiant,
        tinyModel: chosenTiny,
        spawnModel,
      });

      if (!replace && addAsGroup && Array.isArray(created)) {
        const grp = this.engine.createGroup(sc.name);
        created.forEach((it) => it && this.engine.assignItemToGroup(it.id, grp.id));
      }
      if (replace && sc.camera) {
        this.engine.applyMacroCameraPreset({
          pos: sc.camera.pos,
          target: sc.camera.target,
          fov: sc.camera.fov,
          ...(sc.optics || {}),
        });
      } else if (replace) {
        this.engine.resetCamera();
      }
    } finally {
      this.engine._isRestoringHistory = prevRestoring;
    }

    this.engine.pushHistory(`Load Scene: ${sc.name}`);
    this.engine._notify();
  }

  _renderScenesDrawer() {
    const allScenes = [...PREMADE_MACRO_SCENES, ...PREMADE_STANDARD_SCENES];
    const activeScene = allScenes.find((x) => x.id === this.engine.activePremadeSceneId) || null;
    const q = this.sceneSearch.toLowerCase();

    const activeList =
      this.scenesTab === 'macro'
        ? PREMADE_MACRO_SCENES.filter((sc) => {
            const catOk = this.sceneCategory === 'All' || sc.theme === this.sceneCategory;
            const textOk =
              !q ||
              sc.name.toLowerCase().includes(q) ||
              sc.desc.toLowerCase().includes(q) ||
              (sc.theme || '').toLowerCase().includes(q) ||
              (sc.tags || []).some((t) => t.toLowerCase().includes(q));
            return catOk && textOk;
          })
        : PREMADE_STANDARD_SCENES;

    this.drawerHost.innerHTML = `
      ${this._drawerHeader('Premade Macro & Micro Scenes', ICONS.scenes)}
      <div class="drawer-body">
        <div class="row-actions">
          <button class="btn-secondary" id="btn-scenes-reset-default" style="flex:1;">${ICONS.reset} Reset to Default</button>
          ${activeScene ? `<button class="btn-secondary" id="btn-scenes-reload-active" style="flex:1;">${ICONS.scenes} Reset "${escapeHtml(activeScene.name)}"</button>` : `<button class="btn-danger" id="btn-scenes-clear-empty">${ICONS.trash} Clear Stage</button>`}
        </div>

        <div class="field-row" style="padding:8px 10px;border-radius:var(--radius-sm);background:var(--surface-elevated);border:1px solid var(--border-subtle);gap:8px;">
          <div class="field-header">
            <span style="font-size:11.5px;font-weight:600;">Reference Character Models</span>
            <span style="font-size:10.5px;color:var(--text-muted);">Applies to premade scenes</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
            <label style="display:flex;flex-direction:column;gap:3px;font-size:10.5px;color:var(--text-secondary);">
              <span>Giant / Main Model</span>
              <select class="select-input" id="sel-scene-giant-model">
                ${this._renderModelSelectOptions('default', 'Scene Default', this.refGiantModel)}
              </select>
            </label>
            <label style="display:flex;flex-direction:column;gap:3px;font-size:10.5px;color:var(--text-secondary);">
              <span>Tiny / Micro Model</span>
              <select class="select-input" id="sel-scene-tiny-model">
                ${this._renderModelSelectOptions('default', 'Scene Default', this.refTinyModel)}
              </select>
            </label>
          </div>
        </div>

        <div class="tabs-row">
          <button class="tab-btn ${this.scenesTab === 'macro' ? 'active' : ''}" data-stab="macro">Macro & Micro (${PREMADE_MACRO_SCENES.length})</button>
          <button class="tab-btn ${this.scenesTab === 'standard' ? 'active' : ''}" data-stab="standard">Studio (${PREMADE_STANDARD_SCENES.length})</button>
        </div>

        ${this.scenesTab === 'macro' ? `
          <input class="search-input" id="scene-search" placeholder="Search scenes (explore, play, yawn, furry, boop, knee, palm, kaiju...)" value="${escapeHtml(this.sceneSearch)}" />
          <div class="pill-filters">
            ${MACRO_SCENE_CATEGORIES.map((c) => `
              <button class="filter-pill ${this.sceneCategory === c ? 'active' : ''}" data-scat="${escapeHtml(c)}">${escapeHtml(c)}</button>
            `).join('')}
          </div>
        ` : ''}

        <label class="switch-row" style="padding:2px 0;">
          <div>
            <strong>Replace Current Scene</strong>
            <small>Turn off to add alongside existing characters & props</small>
          </div>
          <input type="checkbox" class="switch-input" id="chk-scene-replace" ${this.sceneReplace ? 'checked' : ''} />
        </label>
        ${!this.sceneReplace ? `
          <label class="switch-row" style="padding:2px 0;">
            <div><strong>Add Scene As Group</strong></div>
            <input type="checkbox" class="switch-input" id="chk-scene-group" ${this.sceneAddAsGroup ? 'checked' : ''} />
          </label>
        ` : ''}
        <div class="divider"></div>
        ${activeList.length === 0 ? `
          <div style="text-align:center;padding:20px 10px;color:var(--text-muted);font-size:12px;">
            No scenes match "${escapeHtml(this.sceneSearch)}".
          </div>
        ` : `
          <div class="card-grid-2">
            ${activeList.map((sc) => `
              <button class="asset-card ${this.engine.activePremadeSceneId === sc.id ? 'active' : ''}" data-load-scene="${sc.id}">
                <div class="row-between">
                  <div class="asset-card-title">${escapeHtml(sc.name)}</div>
                </div>
                <div style="font-size:11px;color:var(--text-secondary);line-height:1.35;">${escapeHtml(sc.desc)}</div>
                <div class="asset-card-meta">
                  <span class="license-tag" style="background:var(--info-soft);color:var(--info);">${escapeHtml(sc.scaleBadge)}</span>
                  ${sc.theme ? `<span>${escapeHtml(sc.theme.split(' ')[0])}</span>` : ''}
                </div>
              </button>
            `).join('')}
          </div>
        `}
      </div>
    `;
    this._bindCloseDrawer();
    this.drawerHost.querySelector('#sel-scene-giant-model')?.addEventListener('change', async (e) => {
      this.refGiantModel = e.target.value;
      if (activeScene) {
        await this.loadPremadeScene(activeScene, { replace: true, addAsGroup: false });
        this.app.toast(`Updated Giant model in "${activeScene.name}"`, 'success');
      }
    });
    this.drawerHost.querySelector('#sel-scene-tiny-model')?.addEventListener('change', async (e) => {
      this.refTinyModel = e.target.value;
      if (activeScene) {
        await this.loadPremadeScene(activeScene, { replace: true, addAsGroup: false });
        this.app.toast(`Updated Tiny model in "${activeScene.name}"`, 'success');
      }
    });
    this.drawerHost.querySelector('#btn-scenes-reset-default')?.addEventListener('click', () => {
      this.app.resetSceneToDefault({ empty: false });
      this._renderScenesDrawer();
    });
    this.drawerHost.querySelector('#btn-scenes-reload-active')?.addEventListener('click', async () => {
      if (!activeScene) return;
      await this.loadPremadeScene(activeScene, { replace: true, addAsGroup: false });
      this.app.toast(`Reset scene: ${activeScene.name}`, 'success');
      this._renderScenesDrawer();
    });
    this.drawerHost.querySelector('#btn-scenes-clear-empty')?.addEventListener('click', () => {
      this.app.resetSceneToDefault({ empty: true });
      this._renderScenesDrawer();
    });
    this.drawerHost.querySelectorAll('[data-stab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.scenesTab = btn.dataset.stab;
        this._renderScenesDrawer();
      });
    });
    this.drawerHost.querySelector('#scene-search')?.addEventListener('input', (e) => {
      this.sceneSearch = e.target.value;
      this._renderScenesDrawer();
      const inp = this.drawerHost.querySelector('#scene-search');
      inp?.focus();
      inp?.setSelectionRange(inp.value.length, inp.value.length);
    });
    this.drawerHost.querySelectorAll('[data-scat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sceneCategory = btn.dataset.scat;
        this._renderScenesDrawer();
      });
    });
    this.drawerHost.querySelector('#chk-scene-replace')?.addEventListener('change', (e) => {
      this.sceneReplace = e.target.checked;
      this._renderScenesDrawer();
    });
    this.drawerHost.querySelector('#chk-scene-group')?.addEventListener('change', (e) => {
      this.sceneAddAsGroup = e.target.checked;
    });
    this.drawerHost.querySelectorAll('[data-load-scene]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const sc = allScenes.find((x) => x.id === btn.dataset.loadScene);
        if (!sc) return;
        await this.loadPremadeScene(sc, {
          replace: this.sceneReplace,
          addAsGroup: this.sceneAddAsGroup,
        });
        this.app.toast(`Loaded scene: ${sc.name}`, 'success');
        this._renderScenesDrawer();
      });
    });
  }

  // -------------------------------------------------------------------------
  // 6. CAMERA & TIMED GESTURE PRACTICE DRAWER
  // -------------------------------------------------------------------------
  _renderCameraDrawer() {
    const s = this.engine.settings;
    const blurOn = Boolean(s.blurEnabled && s.macroBlur > 0.01);
    this.drawerHost.innerHTML = `
      ${this._drawerHeader('Camera & Gesture Practice', ICONS.camera)}
      <div class="drawer-body">
        <div class="row-actions">
          <button class="btn-primary" id="btn-cam-shot" style="flex:1;">${ICONS.camera} Screenshot</button>
          <button class="btn-secondary" id="btn-cam-reset">Reset</button>
          <button class="btn-secondary" id="btn-cam-lock">${s.cameraLocked ? ICONS.lock : ICONS.unlock} ${s.cameraLocked ? 'Unlock' : 'Lock'}</button>
        </div>

        <div class="row-between" style="padding:8px 10px;border-radius:var(--radius-sm);background:var(--surface-elevated);border:1px solid var(--border-subtle);">
          <div>
            <strong style="font-size:12px;">Camera Blur Distance (DoF)</strong>
            <div style="font-size:10.5px;color:var(--text-muted);">${blurOn ? `Active • Focus ${s.focusDistance.toFixed(2)}m (${Math.round(s.macroBlur * 100)}%)` : 'Off • Full scene sharp'}</div>
          </div>
          <button class="${blurOn ? 'btn-chip-accent' : 'btn-chip-ghost'}" id="btn-cam-toggle-blur" type="button">
            ${blurOn ? 'ON' : 'OFF'}
          </button>
        </div>

        <div class="field-row">
          <div class="field-header">
            <span>Field of View (FOV / Foreshortening)</span>
            <span class="field-value" id="fov-readout">${Math.round(s.fov)}°</span>
          </div>
          <input type="range" class="studio-slider" id="slider-fov" min="15" max="100" step="1" value="${s.fov}" />
          <div class="row-between" style="font-size:10.5px;color:var(--text-muted);">
            <span>15° Telephoto / Flat</span>
            <span>42° Natural</span>
            <span>100° Dramatic Action</span>
          </div>
        </div>

        <div class="divider"></div>

        <div class="row-between">
          <span class="section-label">Saved Camera Positions</span>
          <button class="btn-chip-accent" id="btn-save-cam">+ Save Position</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:5px;">
          ${this.engine.savedCameras.map((c) => `
            <div class="row-between" style="padding:6px 8px;background:var(--surface-elevated);border-radius:6px;">
              <button class="btn-chip-ghost" data-load-cam="${c.id}" style="border:none;background:transparent;font-weight:600;color:var(--text-primary);padding:0;">
                ${escapeHtml(c.name)} <span style="color:var(--text-muted);font-family:var(--font-mono);font-size:10px;">(${Math.round(c.fov)}°)</span>
              </button>
              <div style="display:flex;gap:4px;">
                <button class="btn-chip-ghost" data-rename-cam="${c.id}">Rename</button>
                <button class="btn-icon-sm danger" data-del-cam="${c.id}" style="width:24px;height:24px;">${ICONS.trash}</button>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="divider"></div>

        <div class="section-label">Timed Figure Drawing Practice</div>
        <div style="font-size:11.5px;color:var(--text-secondary);">Randomly cycles poses & camera angles with a countdown timer for gesture drills.</div>
        <div class="row-actions">
          <button class="btn-secondary" data-practice="30">30s</button>
          <button class="btn-secondary" data-practice="60">1 min</button>
          <button class="btn-secondary" data-practice="120">2 min</button>
          <button class="btn-secondary" data-practice="300">5 min</button>
        </div>
      </div>
    `;

    this._bindCloseDrawer();
    this.drawerHost.querySelector('#btn-cam-shot').addEventListener('click', () => {
      exportViewportScreenshot(this.engine);
      this.app.toast('Saved viewport screenshot!', 'success');
    });
    this.drawerHost.querySelector('#btn-cam-toggle-blur')?.addEventListener('click', () => {
      const enabled = this.engine.toggleBlurDistance();
      this.app.toast(`Camera Blur Distance: ${enabled ? 'ON' : 'OFF'}`, 'info');
      this._renderCameraDrawer();
    });
    this.drawerHost.querySelector('#btn-cam-reset').addEventListener('click', () => {
      this.engine.resetCamera();
      this._renderCameraDrawer();
    });
    this.drawerHost.querySelector('#btn-cam-lock').addEventListener('click', () => {
      this.engine.updateSettings({ cameraLocked: !this.engine.settings.cameraLocked });
      this._renderCameraDrawer();
    });
    this.drawerHost.querySelector('#slider-fov').addEventListener('input', (e) => {
      const val = Number(e.target.value);
      this.engine.setFOV(val);
      this.drawerHost.querySelector('#fov-readout').textContent = `${val}°`;
    });
    this.drawerHost.querySelector('#btn-save-cam').addEventListener('click', () => {
      this.engine.saveCameraPosition();
      this._renderCameraDrawer();
    });
    this.drawerHost.querySelectorAll('[data-load-cam]').forEach((btn) => {
      btn.addEventListener('click', () => this.engine.loadCameraPosition(btn.dataset.loadCam));
    });
    this.drawerHost.querySelectorAll('[data-rename-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const name = prompt('Rename camera position:');
        if (name) {
          this.engine.renameCameraPosition(btn.dataset.renameCam, name);
          this._renderCameraDrawer();
        }
      });
    });
    this.drawerHost.querySelectorAll('[data-del-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.deleteCameraPosition(btn.dataset.delCam);
        this._renderCameraDrawer();
      });
    });
    this.drawerHost.querySelectorAll('[data-practice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.app.startGesturePractice(Number(btn.dataset.practice));
        this.closeDrawer();
      });
    });
  }

  // -------------------------------------------------------------------------
  // 7. MULTI-PASS EXPORT DRAWER (PNG, Depth, Normal, Canny, OpenPose, OBJ/GLB)
  // -------------------------------------------------------------------------
  _renderExportDrawer() {
    const s = this.engine.settings;
    const o = this.exportOpts;

    this.drawerHost.innerHTML = `
      ${this._drawerHeader('Multi-Pass Export Studio', ICONS.export)}
      <div class="drawer-body">
        <div class="section-label">Output Resolution (Drag white crop frame on canvas)</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <div class="field-row">
            <span style="font-size:11px;color:var(--text-muted);">Width (px)</span>
            <input type="number" class="text-input" id="exp-w" min="256" max="4096" step="64" value="${o.width}" />
          </div>
          <div class="field-row">
            <span style="font-size:11px;color:var(--text-muted);">Height (px)</span>
            <input type="number" class="text-input" id="exp-h" min="256" max="4096" step="64" value="${o.height}" />
          </div>
        </div>
        <div class="pill-filters">
          <button class="filter-pill" data-res="1024,1024">1:1 (1024)</button>
          <button class="filter-pill" data-res="1280,720">16:9 HD</button>
          <button class="filter-pill" data-res="768,1024">3:4 Portrait</button>
          <button class="filter-pill" data-res="720,1280">9:16 Vertical</button>
        </div>

        <div class="divider"></div>
        <div class="section-label">Image & Drawing Reference Exports</div>
        <div class="card-grid-2">
          <button class="btn-primary" id="btn-exp-png">Transparent PNG</button>
          <button class="btn-secondary" id="btn-exp-shot">Viewport Screenshot</button>
        </div>

        <div class="divider"></div>
        <div class="section-label">AI ControlNet & Technical Passes</div>

        <div class="status-box" style="display:flex;flex-direction:column;gap:8px;">
          <label class="switch-row" style="padding:0;">
            <strong>Preview Depth in Viewport</strong>
            <input type="checkbox" class="switch-input" id="chk-depth-prev" ${s.depthPreview ? 'checked' : ''} />
          </label>
          <div class="field-row">
            <div class="field-header"><span>Depth Range (Far)</span><span class="field-value" id="depth-far-val">${s.depthFar.toFixed(1)}m</span></div>
            <input type="range" class="studio-slider" id="slider-depth-far" min="2.0" max="15.0" step="0.2" value="${s.depthFar}" />
          </div>
          <button class="btn-secondary" id="btn-exp-depth">Export Depth Map</button>
        </div>

        <div class="card-grid-2">
          <button class="btn-secondary" id="btn-exp-normal">Normal Map</button>
          <button class="btn-secondary" id="btn-exp-canny">Canny Edges</button>
          <button class="btn-secondary" id="btn-exp-lineart">Ink Line Art (White BG)</button>
          <button class="btn-secondary" id="btn-exp-op-body">OpenPose (Body)</button>
        </div>
        <button class="btn-secondary" id="btn-exp-op-hands">OpenPose (Body + Detailed Hands)</button>

        <div class="divider"></div>
        <div class="section-label">3D Software Bridge (Blender / Maya / Godot)</div>
        <div class="card-grid-2">
          <button class="btn-secondary" id="btn-exp-obj">Export Scene .OBJ</button>
          <button class="btn-secondary" id="btn-exp-glb">Export Scene .GLB</button>
        </div>
      </div>
    `;

    this._bindCloseDrawer();

    const updateDims = () => {
      this.exportOpts.width = Math.max(256, Math.min(4096, Number(this.drawerHost.querySelector('#exp-w').value) || 1024));
      this.exportOpts.height = Math.max(256, Math.min(4096, Number(this.drawerHost.querySelector('#exp-h').value) || 1024));
      this._syncCropBoxToOptions();
    };
    this.drawerHost.querySelector('#exp-w').addEventListener('change', updateDims);
    this.drawerHost.querySelector('#exp-h').addEventListener('change', updateDims);
    this.drawerHost.querySelectorAll('[data-res]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [w, h] = btn.dataset.res.split(',').map(Number);
        this.exportOpts.width = w;
        this.exportOpts.height = h;
        this._renderExportDrawer();
        this._syncCropBoxToOptions();
      });
    });

    this.drawerHost.querySelector('#chk-depth-prev').addEventListener('change', (e) => {
      this.engine.updateSettings({ depthPreview: e.target.checked });
    });
    this.drawerHost.querySelector('#slider-depth-far').addEventListener('input', (e) => {
      const val = Number(e.target.value);
      this.engine.updateSettings({ depthFar: val });
      this.drawerHost.querySelector('#depth-far-val').textContent = `${val.toFixed(1)}m`;
    });

    const getOpts = () => ({
      width: this.exportOpts.width,
      height: this.exportOpts.height,
      cropRect: this._getCropRectInViewport(),
      depthNear: this.engine.settings.depthNear,
      depthFar: this.engine.settings.depthFar,
    });

    this.drawerHost.querySelector('#btn-exp-png').addEventListener('click', () => {
      exportTransparentPng(this.engine, getOpts());
      this.app.toast('Exported Transparent PNG!', 'success');
    });
    this.drawerHost.querySelector('#btn-exp-shot').addEventListener('click', () => {
      exportViewportScreenshot(this.engine);
      this.app.toast('Exported Viewport Screenshot!', 'success');
    });
    this.drawerHost.querySelector('#btn-exp-depth').addEventListener('click', () => {
      exportDepthMap(this.engine, getOpts());
      this.app.toast('Exported Depth Map!', 'success');
    });
    this.drawerHost.querySelector('#btn-exp-normal').addEventListener('click', () => {
      exportNormalMap(this.engine, getOpts());
      this.app.toast('Exported Normal Map!', 'success');
    });
    this.drawerHost.querySelector('#btn-exp-canny').addEventListener('click', () => {
      exportCannyMap(this.engine, { ...getOpts(), invertInkOnWhite: false });
      this.app.toast('Exported Canny Edge Map!', 'success');
    });
    this.drawerHost.querySelector('#btn-exp-lineart').addEventListener('click', () => {
      exportCannyMap(this.engine, { ...getOpts(), invertInkOnWhite: true });
      this.app.toast('Exported Ink Line Art PNG!', 'success');
    });
    this.drawerHost.querySelector('#btn-exp-op-body').addEventListener('click', () => {
      exportOpenPose(this.engine, { ...getOpts(), includeHands: false });
      this.app.toast('Exported OpenPose Skeleton!', 'success');
    });
    this.drawerHost.querySelector('#btn-exp-op-hands').addEventListener('click', () => {
      exportOpenPose(this.engine, { ...getOpts(), includeHands: true });
      this.app.toast('Exported OpenPose + Hands Skeleton!', 'success');
    });
    this.drawerHost.querySelector('#btn-exp-obj').addEventListener('click', () => {
      exportSceneToOBJ(this.engine);
      this.app.toast('Exported 3D Scene .OBJ!', 'success');
    });
    this.drawerHost.querySelector('#btn-exp-glb').addEventListener('click', async () => {
      await exportSceneToGLB(this.engine);
      this.app.toast('Exported 3D Scene .GLB!', 'success');
    });
  }

  // -------------------------------------------------------------------------
  // 8. SAVE & LOAD DRAWER
  // -------------------------------------------------------------------------
  _renderSaveLoadDrawer() {
    this.drawerHost.innerHTML = `
      ${this._drawerHeader('Save & Load Project', ICONS.save)}
      <div class="drawer-body">
        <div class="section-label">Full Scene File (.json)</div>
        <div class="card-grid-2">
          <button class="btn-primary" id="btn-save-scene">${ICONS.export} Save Scene</button>
          <button class="btn-secondary" id="btn-load-scene">${ICONS.upload} Load Scene</button>
        </div>
        <label class="switch-row">
          <div>
            <strong>Replace Current Scene on Load</strong>
            <small>Turn off to merge loaded scene as a new group</small>
          </div>
          <input type="checkbox" class="switch-input" id="chk-file-replace" ${this.sceneReplace ? 'checked' : ''} />
        </label>

        <div class="divider"></div>
        <div class="section-label">Single Pose File (.json)</div>
        <div class="card-grid-2">
          <button class="btn-secondary" id="btn-save-pose-file">Save Pose File</button>
          <button class="btn-secondary" id="btn-load-pose-file">Load Pose File</button>
        </div>

        <div class="divider"></div>
        <div class="section-label">3D Mesh Export</div>
        <div class="card-grid-2">
          <button class="btn-secondary" id="btn-sl-obj">Export Scene .OBJ</button>
          <button class="btn-secondary" id="btn-sl-glb">Export Scene .GLB</button>
        </div>

        <div class="divider"></div>
        <div class="section-label">Reset Stage</div>
        <div class="card-grid-2">
          <button class="btn-secondary" id="btn-sl-reset">${ICONS.reset} Reset Scene</button>
          <button class="btn-danger" id="btn-sl-clear">${ICONS.trash} Clear Empty</button>
        </div>
      </div>
    `;
    this._bindCloseDrawer();

    this.drawerHost.querySelector('#chk-file-replace').addEventListener('change', (e) => {
      this.sceneReplace = e.target.checked;
    });
    this.drawerHost.querySelector('#btn-save-scene').addEventListener('click', () => {
      const data = this.engine.serializeScene();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'macroartposer-scene.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 800);
      this.app.toast('Saved scene JSON!', 'success');
    });
    this.drawerHost.querySelector('#btn-load-scene').addEventListener('click', () => {
      document.getElementById('input-scene-file').click();
    });
    this.drawerHost.querySelector('#btn-save-pose-file').addEventListener('click', () => {
      const m = this._ensureModelSelected();
      if (!m) return;
      const pose = syncRigToCanonicalPose(m.rigAdapter);
      const blob = new Blob([JSON.stringify({ format: 'macroartposer-pose', version: 1, pose }, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${m.name.toLowerCase().replace(/\s+/g, '-')}-pose.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 800);
      this.app.toast('Saved pose JSON!', 'success');
    });
    this.drawerHost.querySelector('#btn-load-pose-file').addEventListener('click', () => {
      document.getElementById('input-pose-file').click();
    });
    this.drawerHost.querySelector('#btn-sl-obj').addEventListener('click', () => {
      exportSceneToOBJ(this.engine);
      this.app.toast('Exported .OBJ!', 'success');
    });
    this.drawerHost.querySelector('#btn-sl-glb').addEventListener('click', async () => {
      await exportSceneToGLB(this.engine);
      this.app.toast('Exported .GLB!', 'success');
    });
    this.drawerHost.querySelector('#btn-sl-reset').addEventListener('click', () => {
      this.app.resetSceneToDefault({ empty: false });
      this.closeDrawer();
    });
    this.drawerHost.querySelector('#btn-sl-clear').addEventListener('click', () => {
      this.app.resetSceneToDefault({ empty: true });
      this.closeDrawer();
    });
  }

  // -------------------------------------------------------------------------
  // 8B. RESET SCENE DRAWER
  // -------------------------------------------------------------------------
  _renderResetSceneDrawer() {
    const allScenes = [...PREMADE_MACRO_SCENES, ...PREMADE_STANDARD_SCENES];
    const activeScene = allScenes.find((x) => x.id === this.engine.activePremadeSceneId) || null;
    const itemCount = this.engine.getAllItems().filter((i) => i.type !== 'light').length;

    this.drawerHost.innerHTML = `
      ${this._drawerHeader('Reset Scene', ICONS.reset)}
      <div class="drawer-body">
        <div class="status-box">
          Current stage has <strong>${itemCount}</strong> object${itemCount === 1 ? '' : 's'}.
          Every reset is recorded as a single step, so you can tap <strong>Undo</strong> anytime to restore your previous scene.
        </div>

        <button class="asset-card reset-option-card" id="btn-reset-default-studio" type="button">
          <div class="row-between">
            <span class="asset-card-title">${ICONS.reset} Reset to Default Studio</span>
            <span class="license-tag" style="background:var(--accent-soft);color:var(--accent);">Default</span>
          </div>
          <div style="font-size:11.5px;color:var(--text-secondary);line-height:1.4;">
            Clears all figures, props & images, resets camera/lens/lighting, and loads a fresh standing Mannequin.
          </div>
        </button>

        ${activeScene ? `
          <button class="asset-card reset-option-card" id="btn-reset-active-premade" type="button">
            <div class="row-between">
              <span class="asset-card-title">${ICONS.scenes} Reset "${escapeHtml(activeScene.name)}"</span>
              <span class="license-tag" style="background:var(--info-soft);color:var(--info);">Active Scene</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-secondary);line-height:1.4;">
              Restores this premade scene back to its original poses, props, camera angle, and Macro Lens optics.
            </div>
          </button>
        ` : ''}

        <button class="asset-card reset-option-card" id="btn-reset-camera-only" type="button">
          <div class="row-between">
            <span class="asset-card-title">${ICONS.camera} Reset Camera & Macro Lens Only</span>
          </div>
          <div style="font-size:11.5px;color:var(--text-secondary);line-height:1.4;">
            Keeps all models and props untouched — only resets camera angle, FOV, depth-of-field blur, and fisheye.
          </div>
        </button>

        <div class="divider"></div>

        <button class="btn-danger" id="btn-reset-clear-empty" type="button" style="width:100%;">
          ${ICONS.trash} Clear Scene (Empty Stage)
        </button>
      </div>
    `;

    this._bindCloseDrawer();

    this.drawerHost.querySelector('#btn-reset-default-studio')?.addEventListener('click', () => {
      this.app.resetSceneToDefault({ empty: false });
      this.closeDrawer();
    });

    this.drawerHost.querySelector('#btn-reset-active-premade')?.addEventListener('click', async () => {
      if (!activeScene) return;
      await this.loadPremadeScene(activeScene, { replace: true, addAsGroup: false });
      this.app.toast(`Reset "${activeScene.name}" to initial state`, 'success');
      this.closeDrawer();
    });

    this.drawerHost.querySelector('#btn-reset-camera-only')?.addEventListener('click', () => {
      this.engine.resetCamera();
      this.app.toast('Reset camera framing and Macro Lens optics', 'info');
      this.closeDrawer();
    });

    this.drawerHost.querySelector('#btn-reset-clear-empty')?.addEventListener('click', () => {
      this.app.resetSceneToDefault({ empty: true });
      this.closeDrawer();
    });
  }

  // -------------------------------------------------------------------------
  // 9. GROUPS, COLOR, LIGHT & SETTINGS DRAWERS
  // -------------------------------------------------------------------------
  _renderGroupsDrawer() {
    const sel = this.engine.getSelectedItem();
    const groups = this.engine.getAllItems().filter((i) => i.type === 'group');

    this.drawerHost.innerHTML = `
      ${this._drawerHeader('Scene Groups', ICONS.group)}
      <div class="drawer-body">
        <div style="display:flex;gap:6px;">
          <input class="text-input" id="input-new-group" placeholder="New group name (e.g. Character A)" />
          <button class="btn-primary" id="btn-create-group">Add</button>
        </div>
        <div class="divider"></div>
        <div class="section-label">Assign "${escapeHtml(sel?.name || 'Item')}" to Group</div>
        <div style="display:flex;flex-direction:column;gap:5px;">
          <button class="asset-card ${!sel?.groupId ? 'active' : ''}" data-assign-group="">
            <div class="asset-card-title">None (Root Scene)</div>
          </button>
          ${groups.map((g) => `
            <div class="row-between" style="padding:7px 9px;border-radius:8px;border:1px solid ${sel?.groupId === g.id ? 'var(--accent)' : 'var(--border-subtle)'};background:var(--surface-elevated);">
              <button class="btn-chip-ghost" data-assign-group="${g.id}" style="border:none;background:transparent;color:var(--text-primary);font-weight:600;padding:0;">
                ${sel?.groupId === g.id ? '● ' : '○ '}${escapeHtml(g.name)}
              </button>
              <button class="btn-chip-ghost" data-rename-group="${g.id}">Rename</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    this._bindCloseDrawer();
    this.drawerHost.querySelector('#btn-create-group').addEventListener('click', () => {
      const name = this.drawerHost.querySelector('#input-new-group').value.trim() || `Group ${groups.length + 1}`;
      const g = this.engine.createGroup(name);
      if (sel && sel.type !== 'light' && sel.type !== 'group') {
        this.engine.assignItemToGroup(sel.id, g.id);
      }
      this._renderGroupsDrawer();
    });
    this.drawerHost.querySelectorAll('[data-assign-group]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (sel) this.engine.assignItemToGroup(sel.id, btn.dataset.assignGroup || null);
        this._renderGroupsDrawer();
      });
    });
    this.drawerHost.querySelectorAll('[data-rename-group]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const name = prompt('Rename group:');
        if (name) {
          this.engine.renameGroup(btn.dataset.renameGroup, name);
          this._renderGroupsDrawer();
        }
      });
    });
  }

  _renderColorDrawer() {
    const sel = this.engine.getSelectedItem();
    if (!sel) return this.closeDrawer();
    const currentHex = sel.color || '#d4c3b0';

    this.drawerHost.innerHTML = `
      ${this._drawerHeader(`Color — ${escapeHtml(sel.name)}`, ICONS.palette)}
      <div class="drawer-body">
        <div style="display:flex;align-items:center;gap:10px;">
          <input type="color" id="input-color-native" value="${currentHex}" style="width:48px;height:36px;border:none;background:transparent;cursor:pointer;" />
          <input type="text" class="text-input" id="input-color-hex" value="${currentHex}" style="font-family:var(--font-mono);" />
        </div>
        <div class="section-label">Studio Swatches</div>
        <div class="swatch-grid">
          ${COLOR_SWATCHES.map((hex) => `
            <button class="swatch-btn" data-swatch="${hex}" style="background:${hex};" title="${hex}"></button>
          `).join('')}
        </div>
      </div>
    `;
    this._bindCloseDrawer();
    const applyHex = (hex) => {
      if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return;
      this.engine.setItemColor(sel.id, hex);
      this.drawerHost.querySelector('#input-color-native').value = hex;
      this.drawerHost.querySelector('#input-color-hex').value = hex;
    };
    this.drawerHost.querySelector('#input-color-native').addEventListener('input', (e) => applyHex(e.target.value));
    this.drawerHost.querySelector('#input-color-hex').addEventListener('change', (e) => applyHex(e.target.value.trim()));
    this.drawerHost.querySelectorAll('[data-swatch]').forEach((btn) => {
      btn.addEventListener('click', () => applyHex(btn.dataset.swatch));
    });
  }

  _renderLightDrawer() {
    const light = this.engine.items.get('light_main');
    const s = this.engine.settings;
    this.drawerHost.innerHTML = `
      ${this._drawerHeader('Studio Lighting Controls', ICONS.bulb)}
      <div class="drawer-body">
        <div class="field-row">
          <div class="field-header"><span>Key Light Intensity</span><span class="field-value" id="val-key-int">${light.intensity.toFixed(2)}</span></div>
          <input type="range" class="studio-slider" id="sl-key-int" min="0" max="4" step="0.05" value="${light.intensity}" />
        </div>
        <div class="field-row">
          <div class="field-header"><span>Ambient Fill Intensity</span><span class="field-value" id="val-amb-int">${s.ambientIntensity.toFixed(2)}</span></div>
          <input type="range" class="studio-slider" id="sl-amb-int" min="0" max="2" step="0.05" value="${s.ambientIntensity}" />
        </div>
        <div class="field-row">
          <div class="field-header"><span>Back Rim Light</span><span class="field-value" id="val-rim-int">${s.rimLightIntensity.toFixed(2)}</span></div>
          <input type="range" class="studio-slider" id="sl-rim-int" min="0" max="2" step="0.05" value="${s.rimLightIntensity}" />
        </div>
        <div class="row-between">
          <span style="font-size:12px;color:var(--text-secondary);">Key Light Color</span>
          <input type="color" id="sl-key-color" value="${light.color}" style="width:44px;height:28px;border:none;background:transparent;cursor:pointer;" />
        </div>
        <label class="switch-row">
          <div><strong>Real-Time Cast Shadows</strong></div>
          <input type="checkbox" class="switch-input" id="chk-light-shadows" ${s.shadows ? 'checked' : ''} />
        </label>
      </div>
    `;
    this._bindCloseDrawer();
    this.drawerHost.querySelector('#sl-key-int').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      this.engine.setLightIntensity(v);
      this.drawerHost.querySelector('#val-key-int').textContent = v.toFixed(2);
    });
    this.drawerHost.querySelector('#sl-amb-int').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      this.engine.updateSettings({ ambientIntensity: v });
      this.drawerHost.querySelector('#val-amb-int').textContent = v.toFixed(2);
    });
    this.drawerHost.querySelector('#sl-rim-int').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      this.engine.updateSettings({ rimLightIntensity: v });
      this.drawerHost.querySelector('#val-rim-int').textContent = v.toFixed(2);
    });
    this.drawerHost.querySelector('#sl-key-color').addEventListener('input', (e) => {
      this.engine.setItemColor('light_main', e.target.value);
    });
    this.drawerHost.querySelector('#chk-light-shadows').addEventListener('change', (e) => {
      this.engine.updateSettings({ shadows: e.target.checked });
    });
  }

  _renderSettingsDrawer() {
    const s = this.engine.settings;
    const lp = this.app.layout?.profile;
    const currentOverride = this.app.layout?.getOverride() || 'auto';

    this.drawerHost.innerHTML = `
      ${this._drawerHeader('Studio Settings & Layout', ICONS.settings)}
      <div class="drawer-body">
        <div class="status-box ok" style="display:flex;flex-direction:column;gap:8px;">
          <div class="row-between">
            <span class="section-label" style="display:inline-flex;align-items:center;gap:5px;">${ICONS.device} Adaptive Screen & Touch UI</span>
          </div>
          <div style="font-family:var(--font-mono);font-size:11px;color:var(--text-primary);">${escapeHtml(lp?.label || 'Detecting screen...')}</div>
          <div class="field-row">
            <span style="font-size:11px;color:var(--text-secondary);">UI Layout Mode</span>
            <select class="select-input" id="set-layout-mode">
              ${LAYOUT_OPTIONS.map((opt) => `<option value="${opt.id}" ${opt.id === currentOverride ? 'selected' : ''}>${escapeHtml(opt.label)}</option>`).join('')}
            </select>
          </div>
        </div>

        <label class="switch-row">
          <div><strong>Light Studio Theme</strong><small>Switch between dark obsidian and bright drafting paper</small></div>
          <input type="checkbox" class="switch-input" id="set-theme" ${s.theme === 'light' ? 'checked' : ''} />
        </label>
        <label class="switch-row">
          <div><strong>Real-Time Soft Shadows</strong><small>Contact shadows on floor & models</small></div>
          <input type="checkbox" class="switch-input" id="set-shadows" ${s.shadows ? 'checked' : ''} />
        </label>
        <label class="switch-row">
          <div><strong>Perspective Ground Grid</strong></div>
          <input type="checkbox" class="switch-input" id="set-grid" ${s.showGrid ? 'checked' : ''} />
        </label>
        <label class="switch-row">
          <div><strong>Anatomical Joint Limits</strong><small>Prevents unnatural elbow/knee hyperextension</small></div>
          <input type="checkbox" class="switch-input" id="set-limits" ${s.jointLimits ? 'checked' : ''} />
        </label>
        <label class="switch-row">
          <div><strong>Live Mirror Symmetry Posing</strong><small>Rotates left & right joints symmetrically while posing</small></div>
          <input type="checkbox" class="switch-input" id="set-sym" ${s.liveSymmetry ? 'checked' : ''} />
        </label>
        <label class="switch-row">
          <div><strong>Composition Rule-of-Thirds Overlay</strong></div>
          <input type="checkbox" class="switch-input" id="set-comp" ${s.compositionGuides ? 'checked' : ''} />
        </label>
        <label class="switch-row">
          <div><strong>Silhouette Check Mode</strong><small>Inspect pure figure readability</small></div>
          <input type="checkbox" class="switch-input" id="set-sil" ${s.silhouetteMode ? 'checked' : ''} />
        </label>
        <div class="divider"></div>
        <div class="section-label">Touch Gestures</div>
        <div style="font-size:11.5px;color:var(--text-secondary);line-height:1.6;">
          <strong>1 Finger Drag</strong> — Orbit camera / drag selected gizmo<br/>
          <strong>2 Finger Pinch & Drag</strong> — Zoom & pan camera<br/>
          <strong>Tap Joint / Cube</strong> — Select FK joint or IK limb handle<br/>
          <strong>Swipe Sheet Header</strong> — Expand or dismiss bottom panel
        </div>
        <div class="divider"></div>
        <div class="section-label">Keyboard Shortcuts</div>
        <div style="font-size:11.5px;color:var(--text-secondary);line-height:1.65;font-family:var(--font-mono);">
          G / R / S — Move / Rotate / Scale<br/>
          F or X — Flip / Mirror Entire Pose<br/>
          I / J — Toggle IK Handles / FK Joints<br/>
          H — Hide/Show | Shift+D — Duplicate | Del — Delete<br/>
          Ctrl+Z / Ctrl+Shift+Z — Undo / Redo<br/>
          1 / 3 / 7 / 0 — Front / Side / Top / 3/4 View<br/>
          Space — Play/Pause Active Animation
        </div>
      </div>
    `;
    this._bindCloseDrawer();
    this.drawerHost.querySelector('#set-layout-mode')?.addEventListener('change', (e) => {
      this.app.layout?.setOverride(e.target.value);
      this._renderSettingsDrawer();
    });
    this.drawerHost.querySelector('#set-theme').addEventListener('change', (e) => {
      this.engine.updateSettings({ theme: e.target.checked ? 'light' : 'dark' });
    });
    this.drawerHost.querySelector('#set-shadows').addEventListener('change', (e) => {
      this.engine.updateSettings({ shadows: e.target.checked });
    });
    this.drawerHost.querySelector('#set-grid').addEventListener('change', (e) => {
      this.engine.updateSettings({ showGrid: e.target.checked });
    });
    this.drawerHost.querySelector('#set-limits').addEventListener('change', (e) => {
      this.engine.updateSettings({ jointLimits: e.target.checked });
    });
    this.drawerHost.querySelector('#set-sym').addEventListener('change', (e) => {
      this.engine.updateSettings({ liveSymmetry: e.target.checked });
    });
    this.drawerHost.querySelector('#set-comp').addEventListener('change', (e) => {
      this.engine.updateSettings({ compositionGuides: e.target.checked });
      document.getElementById('composition-overlay').classList.toggle('hidden', !e.target.checked);
    });
    this.drawerHost.querySelector('#set-sil').addEventListener('change', (e) => {
      this.engine.updateSettings({ silhouetteMode: e.target.checked });
    });
  }

  // =========================================================================
  // CENTERED STUDIO MODALS: AI Photo/Art Pose Analyzer & Flexible Bone Mapper
  // =========================================================================

  renderModal() {
    if (this.activeModal === 'analyzer') {
      this._renderAnalyzerModal();
    } else if (this.activeModal === 'rigMapper') {
      this._renderRigMapperModal();
    }
  }

  _renderAnalyzerModal() {
    const st = this.analyzerState;
    this.modalHost.innerHTML = `
      <div class="drawer-header">
        <h2 class="drawer-title">${ICONS.scan}<span>AI Photo / Picture / Art Pose Analyzer</span></h2>
        <button class="btn-icon-sm" id="btn-close-modal" type="button">${ICONS.close}</button>
      </div>
      <div class="analyzer-grid">
        <div class="analyzer-stage" id="analyzer-drop-stage">
          ${st.imageUrl ? `
            <canvas id="analyzer-canvas" class="analyzer-canvas"></canvas>
          ` : `
            <div class="analyzer-empty">
              <div style="color:var(--accent);">${ICONS.scan}</div>
              <div style="font-size:15px;font-weight:600;color:var(--text-primary);">Analyze Any Photo, Reference, or Drawing</div>
              <div style="font-size:12px;max-width:340px;line-height:1.45;">
                Upload an image, drop a file here, or press <strong>Ctrl+V</strong> to paste from clipboard.
                Runs AI 3D landmark detection in-browser + interactive joint refinement for stylized anime & sketches!
              </div>
              <div class="row-actions" style="margin-top:6px;">
                <button class="btn-primary" id="btn-an-upload">${ICONS.upload} Choose Photo / Art</button>
                <button class="btn-secondary" id="btn-an-sample1">Try Action Art Sample</button>
                <button class="btn-secondary" id="btn-an-sample2">Try High-Kick Sample</button>
              </div>
            </div>
          `}
        </div>

        <div class="analyzer-sidebar">
          <div class="status-box ${st.statusOk ? 'ok' : ''}" id="analyzer-status">${escapeHtml(st.status)}</div>

          <div class="row-actions">
            <button class="btn-secondary" id="btn-an-change" style="flex:1;">${ICONS.upload} ${st.imageUrl ? 'Change Image' : 'Upload Image'}</button>
            <button class="btn-secondary" id="btn-an-rerun" ${st.imageEl ? '' : 'disabled'}>Re-Run AI</button>
            <button class="btn-secondary" id="btn-an-manual" ${st.imageEl ? '' : 'disabled'} title="Reset editable skeleton onto image">Manual Rig</button>
          </div>

          <div class="divider"></div>

          <div class="field-row">
            <div class="field-header">
              <span>3D Depth Influence</span>
              <span class="field-value" id="an-depth-val">${Math.round(st.depthStrength * 100)}%</span>
            </div>
            <input type="range" class="studio-slider" id="an-depth-slider" min="0" max="1.2" step="0.05" value="${st.depthStrength}" />
          </div>

          <label class="switch-row" style="padding:2px 0;">
            <div><strong>Subject Facing Away (Back View)</strong><small>Flips Z-depth when analyzing rear-view reference art</small></div>
            <input type="checkbox" class="switch-input" id="an-facing-back" ${st.facingBack ? 'checked' : ''} />
          </label>

          <label class="switch-row" style="padding:2px 0;">
            <div><strong>Mirror Extracted Pose (L ↔ R)</strong></div>
            <input type="checkbox" class="switch-input" id="an-mirror" ${st.mirrorResult ? 'checked' : ''} />
          </label>

          <label class="switch-row" style="padding:2px 0;">
            <div><strong>Live Update 3D Model While Dragging</strong></div>
            <input type="checkbox" class="switch-input" id="an-live" ${st.livePreview ? 'checked' : ''} />
          </label>

          <div class="divider"></div>

          <div class="field-row">
            <span class="section-label">Save Analyzed Pose Directly to Library</span>
            <div style="display:flex;gap:6px;">
              <input class="text-input" id="an-save-name" placeholder="Pose name (e.g. Photo Study 1)" />
              <button class="btn-secondary" id="btn-an-save-lib" ${st.keypoints ? '' : 'disabled'}>${ICONS.bookmark} Save</button>
            </div>
          </div>

          <div style="margin-top:auto;display:flex;gap:8px;">
            <button class="btn-primary" id="btn-an-apply" style="flex:1;height:38px;" ${st.keypoints ? '' : 'disabled'}>
              Apply Pose to 3D Model
            </button>
          </div>
        </div>
      </div>
      <input type="file" id="input-analyzer-img" accept="image/*" hidden />
    `;

    this.modalHost.querySelector('#btn-close-modal').addEventListener('click', () => this.closeModal());

    const fileInput = this.modalHost.querySelector('#input-analyzer-img');
    const triggerUpload = () => fileInput.click();
    this.modalHost.querySelector('#btn-an-upload')?.addEventListener('click', triggerUpload);
    this.modalHost.querySelector('#btn-an-change')?.addEventListener('click', triggerUpload);
    fileInput.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => this._loadAnalyzerImage(reader.result);
      reader.readAsDataURL(f);
    });

    this.modalHost.querySelector('#btn-an-sample1')?.addEventListener('click', () => {
      this._loadAnalyzerImage(generateSampleReferenceArt('action'));
    });
    this.modalHost.querySelector('#btn-an-sample2')?.addEventListener('click', () => {
      this._loadAnalyzerImage(generateSampleReferenceArt('kick'));
    });

    this.modalHost.querySelector('#btn-an-rerun')?.addEventListener('click', () => {
      if (st.imageEl) this._runAnalyzerAI(st.imageEl);
    });
    this.modalHost.querySelector('#btn-an-manual')?.addEventListener('click', () => {
      st.keypoints = createStarterKeypoints();
      st.status = 'Manual 15-joint skeleton placed. Drag any colored joint onto your artwork!';
      st.statusOk = true;
      this._drawAnalyzerCanvas();
      if (st.livePreview) this._applyAnalyzerPose(false);
    });

    this.modalHost.querySelector('#an-depth-slider').addEventListener('input', (e) => {
      st.depthStrength = Number(e.target.value);
      this.modalHost.querySelector('#an-depth-val').textContent = `${Math.round(st.depthStrength * 100)}%`;
      if (st.livePreview && st.keypoints) this._applyAnalyzerPose(false);
    });
    this.modalHost.querySelector('#an-facing-back').addEventListener('change', (e) => {
      st.facingBack = e.target.checked;
      if (st.livePreview && st.keypoints) this._applyAnalyzerPose(false);
    });
    this.modalHost.querySelector('#an-mirror').addEventListener('change', (e) => {
      st.mirrorResult = e.target.checked;
      if (st.livePreview && st.keypoints) this._applyAnalyzerPose(false);
    });
    this.modalHost.querySelector('#an-live').addEventListener('change', (e) => {
      st.livePreview = e.target.checked;
    });

    this.modalHost.querySelector('#btn-an-apply').addEventListener('click', () => {
      if (!st.keypoints) return;
      this._applyAnalyzerPose(true);
      this.app.toast('Applied analyzed 3D pose to character!', 'success');
      this.closeModal();
    });

    this.modalHost.querySelector('#btn-an-save-lib').addEventListener('click', () => {
      if (!st.keypoints) return;
      this._applyAnalyzerPose(true);
      const pose = this._computeCurrentAnalyzerPose();
      const name = this.modalHost.querySelector('#an-save-name').value.trim() || `Photo Pose ${loadCustomPoses().length + 1}`;
      const thumbnail = capturePoseThumbnail(this.engine, 256);
      addCustomPose({ name, category: 'Photo Analysis', tags: ['analyzed', 'reference'], pose, thumbnail, source: 'AI Photo' });
      this.app.toast(`Saved "${name}" to My Pose Library!`, 'success');
    });

    // Drop image directly onto stage
    const stage = this.modalHost.querySelector('#analyzer-drop-stage');
    stage.addEventListener('dragover', (e) => e.preventDefault());
    stage.addEventListener('drop', (e) => {
      e.preventDefault();
      const f = e.dataTransfer?.files?.[0];
      if (f && f.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => this._loadAnalyzerImage(reader.result);
        reader.readAsDataURL(f);
      }
    });

    if (st.imageEl) {
      this._setupAnalyzerCanvasInteraction();
      this._drawAnalyzerCanvas();
    }
  }

  _loadAnalyzerImage(dataUrl) {
    const st = this.analyzerState;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      st.imageUrl = dataUrl;
      st.imageEl = img;
      st.keypoints = createStarterKeypoints();
      this._renderAnalyzerModal();
      this._runAnalyzerAI(img);
    };
    img.src = dataUrl;
  }

  async _runAnalyzerAI(img) {
    const st = this.analyzerState;
    const setStatus = (msg, ok = false) => {
      st.status = msg;
      st.statusOk = ok;
      const box = this.modalHost.querySelector('#analyzer-status');
      if (box) {
        box.textContent = msg;
        box.classList.toggle('ok', ok);
      }
    };

    const result = await analyzeImagePose(img, (msg) => setStatus(msg, false));
    st.keypoints = result.keypoints;
    setStatus(result.message, result.detected);
    this._drawAnalyzerCanvas();
    if (st.livePreview) {
      this._applyAnalyzerPose(false);
    }
    const applyBtn = this.modalHost.querySelector('#btn-an-apply');
    const saveBtn = this.modalHost.querySelector('#btn-an-save-lib');
    if (applyBtn) applyBtn.disabled = false;
    if (saveBtn) saveBtn.disabled = false;
  }

  _setupAnalyzerCanvasInteraction() {
    const canvas = this.modalHost.querySelector('#analyzer-canvas');
    const st = this.analyzerState;
    if (!canvas || !st.imageEl) return;

    const isCompact = Boolean(this.app.layout?.profile?.isCompact);
    const maxW = isCompact ? Math.min(540, Math.max(240, window.innerWidth - 36)) : 540;
    const maxH = isCompact ? Math.min(360, Math.round(window.innerHeight * 0.42)) : 500;
    const scale = Math.min(maxW / st.imageEl.width, maxH / st.imageEl.height, 1);
    canvas.width = Math.round(st.imageEl.width * scale);
    canvas.height = Math.round(st.imageEl.height * scale);

    const getNormCoords = (e) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: Math.max(0.01, Math.min(0.99, (e.clientX - r.left) / r.width)),
        y: Math.max(0.01, Math.min(0.99, (e.clientY - r.top) / r.height)),
      };
    };

    canvas.addEventListener('pointerdown', (e) => {
      if (!st.keypoints) return;
      const pt = getNormCoords(e);
      let closest = null;
      let bestDist = e.pointerType === 'touch' || this.app.layout?.profile?.isTouch ? 0.095 : 0.045;
      for (const spec of ANALYZER_KEYPOINTS) {
        const k = st.keypoints[spec.id];
        if (!k) continue;
        const d = Math.hypot(k.x - pt.x, k.y - pt.y);
        if (d < bestDist) {
          bestDist = d;
          closest = spec.id;
        }
      }
      if (closest) {
        e.preventDefault();
        st.draggingKey = closest;
        canvas.setPointerCapture(e.pointerId);
        this._drawAnalyzerCanvas();
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!st.draggingKey || !st.keypoints) return;
      e.preventDefault();
      const pt = getNormCoords(e);
      st.keypoints[st.draggingKey].x = pt.x;
      st.keypoints[st.draggingKey].y = pt.y;
      st.keypoints[st.draggingKey].manuallyEdited = true;
      this._drawAnalyzerCanvas();
      if (st.livePreview) this._applyAnalyzerPose(false);
    });

    const endDrag = () => {
      st.draggingKey = null;
      this._drawAnalyzerCanvas();
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
  }

  _drawAnalyzerCanvas() {
    const canvas = this.modalHost.querySelector('#analyzer-canvas');
    const st = this.analyzerState;
    if (!canvas || !st.imageEl) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const isTouch = Boolean(this.app.layout?.profile?.isTouch);

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(st.imageEl, 0, 0, w, h);

    // Subtle dark veil so skeleton overlay stays super readable
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.fillRect(0, 0, w, h);

    if (!st.keypoints) return;

    // Draw connecting bones
    ctx.lineCap = 'round';
    ctx.lineWidth = isTouch ? 3.8 : 3.2;
    for (const [a, b, col] of ANALYZER_EDGES) {
      const pa = st.keypoints[a];
      const pb = st.keypoints[b];
      if (!pa || !pb) continue;
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.moveTo(pa.x * w, pa.y * h);
      ctx.lineTo(pb.x * w, pb.y * h);
      ctx.stroke();
    }

    // Draw neck-to-head line
    const ls = st.keypoints.leftShoulder;
    const rs = st.keypoints.rightShoulder;
    const nose = st.keypoints.nose;
    if (ls && rs && nose) {
      ctx.strokeStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(((ls.x + rs.x) * 0.5) * w, ((ls.y + rs.y) * 0.5) * h);
      ctx.lineTo(nose.x * w, nose.y * h);
      ctx.stroke();
    }

    // Draw draggable joint handles (enlarged on touch devices)
    for (const spec of ANALYZER_KEYPOINTS) {
      const k = st.keypoints[spec.id];
      if (!k) continue;
      const cx = k.x * w;
      const cy = k.y * h;
      const isDrag = st.draggingKey === spec.id;
      const r = isTouch ? (isDrag ? 11.5 : 8.5) : (isDrag ? 8 : 6);

      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = isDrag ? '#ffffff' : spec.color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#0b0e14';
      ctx.stroke();
    }
  }

  _computeCurrentAnalyzerPose() {
    const st = this.analyzerState;
    const aspect = st.imageEl ? st.imageEl.width / Math.max(1, st.imageEl.height) : 1;
    return solveCanonicalPoseFromKeypoints(st.keypoints, {
      aspect,
      depthStrength: st.depthStrength,
      facingBack: st.facingBack,
      mirrorResult: st.mirrorResult,
    });
  }

  _applyAnalyzerPose(recordHistory = true) {
    if (!this.analyzerState.keypoints) return;
    const model = this._ensureModelSelected();
    if (!model) return;
    const pose = this._computeCurrentAnalyzerPose();
    this.engine.applyPose(pose, model.id, recordHistory);
  }

  handleClipboardPaste(e) {
    if (this.activeModal !== 'analyzer') return;
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const it of items) {
      if (it.type.startsWith('image/')) {
        const file = it.getAsFile();
        if (file) {
          const reader = new FileReader();
          reader.onload = () => this._loadAnalyzerImage(reader.result);
          reader.readAsDataURL(file);
        }
        break;
      }
    }
  }

  // -------------------------------------------------------------------------
  // FLEXIBLE RIG BONE MAPPER INSPECTOR MODAL
  // -------------------------------------------------------------------------
  _renderRigMapperModal() {
    const sel = this.engine.getSelectedItem();
    if (!sel || sel.type !== 'model') {
      this.closeModal();
      this.app.toast('Select a 3D model first to inspect or customize its rig mapping.', 'info');
      return;
    }

    const adapter = sel.rigAdapter;
    const sum = getRigMappingSummary(adapter);
    const allBoneNames = adapter.allBones.map((b) => b.name).sort();

    this.modalHost.innerHTML = `
      <div class="drawer-header">
        <h2 class="drawer-title">${ICONS.bones}<span>Flexible Rig Bone Mapper — ${escapeHtml(sel.name)}</span></h2>
        <button class="btn-icon-sm" id="btn-close-mapper" type="button">${ICONS.close}</button>
      </div>
      <div class="drawer-body" style="padding:16px;">
        <div class="status-box ok">
          Detected <strong>${sum.totalBonesInFile}</strong> bones in this model •
          Auto-mapped <strong>${sum.mappedCore}/${sum.totalCore}</strong> core humanoid joints (${sum.totalMapped} total including fingers).
          Adjust any bone assignment below if an open-license model uses unusual joint names.
        </div>

        <div class="bone-map-list">
          ${CORE_BONES.map((cid) => {
            const currentBoneName = adapter.boneMap[cid]?.name || '';
            return `
              <div class="bone-map-row">
                <label>${escapeHtml(BONE_LABELS[cid] || cid)}</label>
                <select class="select-input" data-bone-map="${cid}">
                  <option value="">(Unmapped)</option>
                  ${allBoneNames.map((bn) => `<option value="${escapeHtml(bn)}" ${bn === currentBoneName ? 'selected' : ''}>${escapeHtml(bn)}</option>`).join('')}
                </select>
              </div>
            `;
          }).join('')}
        </div>

        <div class="row-between" style="margin-top:6px;">
          <span style="font-size:11.5px;color:var(--text-muted);">Re-calibrating preserves T-Pose / A-Pose compatibility across all poses & animations.</span>
          <div class="row-actions">
            <button class="btn-secondary" id="btn-cancel-mapper">Cancel</button>
            <button class="btn-primary" id="btn-apply-mapper">Apply Bone Mapping</button>
          </div>
        </div>
      </div>
    `;

    this.modalHost.querySelector('#btn-close-mapper').addEventListener('click', () => this.closeModal());
    this.modalHost.querySelector('#btn-cancel-mapper').addEventListener('click', () => this.closeModal());
    this.modalHost.querySelector('#btn-apply-mapper').addEventListener('click', () => {
      const mapObj = {};
      this.modalHost.querySelectorAll('[data-bone-map]').forEach((select) => {
        if (select.value) mapObj[select.dataset.boneMap] = select.value;
      });
      // Keep existing finger mappings intact
      for (const [k, bone] of Object.entries(adapter.boneMap)) {
        if (!CORE_BONES.includes(k) && bone) mapObj[k] = bone.name;
      }
      this.engine.applyCustomBoneMap(sel.id, mapObj);
      this.app.toast('Updated & recalibrated model skeleton mapping!', 'success');
      this.closeModal();
    });
  }

  // =========================================================================
  // Interactive Draggable Export Crop Box Helpers
  // =========================================================================

  _initCropHandles() {
    let activeHandle = null;
    let startX = 0;
    let startY = 0;
    let startW = 520;
    let startH = 520;

    this.cropBox.querySelectorAll('.crop-handle').forEach((h) => {
      h.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        activeHandle = h.dataset.handle;
        startX = e.clientX;
        startY = e.clientY;
        startW = this.cropBox.offsetWidth;
        startH = this.cropBox.offsetHeight;
        h.setPointerCapture(e.pointerId);
      });

      h.addEventListener('pointermove', (e) => {
        if (!activeHandle) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        const maxW = window.innerWidth - 80;
        const maxH = window.innerHeight - 120;

        if (activeHandle === 'e' || activeHandle === 'w') {
          const sign = activeHandle === 'e' ? 1 : -1;
          const nw = Math.max(160, Math.min(maxW, startW + dx * 2 * sign));
          this.cropBox.style.width = `${Math.round(nw)}px`;
        } else {
          const sign = activeHandle === 's' ? 1 : -1;
          const nh = Math.max(160, Math.min(maxH, startH + dy * 2 * sign));
          this.cropBox.style.height = `${Math.round(nh)}px`;
        }

        // Sync pixel aspect ratio to export inputs
        const boxAspect = this.cropBox.offsetWidth / Math.max(1, this.cropBox.offsetHeight);
        this.exportOpts.width = Math.round((this.exportOpts.height * boxAspect) / 16) * 16;
        this.cropBadge.textContent = `${this.exportOpts.width} × ${this.exportOpts.height} px`;
        const expW = this.drawerHost.querySelector('#exp-w');
        if (expW) expW.value = this.exportOpts.width;
      });

      const stop = () => {
        activeHandle = null;
      };
      h.addEventListener('pointerup', stop);
      h.addEventListener('pointercancel', stop);
    });
  }

  _syncCropBoxToOptions() {
    const aspect = this.exportOpts.width / Math.max(1, this.exportOpts.height);
    const isSheet = Boolean(this.app.layout?.profile?.isSheetMode);
    const maxH = isSheet
      ? Math.max(140, Math.min(window.innerHeight * 0.36, 360))
      : Math.min(window.innerHeight - 200, 560);
    const maxW = isSheet
      ? Math.max(140, window.innerWidth - 48)
      : Math.min(window.innerWidth - 120, 760);

    let h = maxH;
    let w = h * aspect;
    if (w > maxW) {
      w = maxW;
      h = w / aspect;
    }
    this.cropBox.style.width = `${Math.round(w)}px`;
    this.cropBox.style.height = `${Math.round(h)}px`;
    this.cropBox.style.top = isSheet ? '28%' : '50%';
    this.cropBadge.textContent = `${this.exportOpts.width} × ${this.exportOpts.height} px`;
  }

  _getCropRectInViewport() {
    if (this.cropOverlay.classList.contains('hidden')) return null;
    const vpRect = this.engine.canvas.getBoundingClientRect();
    const boxRect = this.cropBox.getBoundingClientRect();
    return {
      x: boxRect.left - vpRect.left,
      y: boxRect.top - vpRect.top,
      width: boxRect.width,
      height: boxRect.height,
    };
  }

  _ensureModelSelected() {
    let sel = this.engine.getSelectedItem();
    if (sel?.type === 'model') return sel;
    const first = this.engine.getAllItems().find((i) => i.type === 'model');
    if (first) {
      this.engine.selectItem(first.id);
      return first;
    }
    return this.engine.addProceduralModel('mannequin');
  }
}
