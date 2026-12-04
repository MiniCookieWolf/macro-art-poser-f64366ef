import { SceneEngine } from './engine/SceneEngine.js';
import { StudioModals } from './ui/Modals.js';
import { ViewportLayout } from './ui/ViewportLayout.js';
import { ICONS } from './ui/icons.js';
import { BONE_LABELS } from './rig/unifiedRig.js';
import { syncRigToCanonicalPose, getRigMappingSummary } from './rig/boneMapper.js';
import { isDefaultBodyShape } from './rig/proceduralModels.js';
import { loadExternalRiggedModelFromFile } from './rig/openModelCatalog.js';
import { loadCustomPropFile } from './library/propsLibrary.js';
import { importCustomLibraryJson } from './library/customLibrary.js';
import { BUILTIN_POSES } from './library/builtinPoses.js';
import { MACRO_POSES } from './library/macroPoses.js';

class MacroArtPoserApp {
  constructor() {
    this.canvas = document.getElementById('webgl-canvas');
    this.appRootEl = document.getElementById('app');
    this.topLeftEl = document.getElementById('top-left-buttons');
    this.topRightEl = document.getElementById('top-right-buttons');
    this.hierarchyEl = document.getElementById('scene-hierarchy-bar');
    this.contextEl = document.getElementById('context-toolbar');
    this.animBarEl = document.getElementById('animation-bar');
    this.attachBannerEl = document.getElementById('attach-mode-banner');
    this.attachTextEl = document.getElementById('attach-mode-text');
    this.jointPillEl = document.getElementById('joint-inspector-pill');
    this.toastEl = document.getElementById('toast-container');
    this.uiRestoreBarEl = document.getElementById('ui-restore-bar');
    this.uiVisMenuEl = document.getElementById('ui-visibility-menu');

    this.practice = {
      active: false,
      intervalSec: 60,
      remainingSec: 60,
      paused: false,
      timerId: null,
    };

    this.uiVisibility = {
      hideAll: false,
      hideTop: false,
      hideBottom: false,
      hideRail: false,
      autoHideGizmos: true,
      menuOpen: false,
    };
    this._gizmosWereHiddenBeforeClean = false;

    // Detect screen resolution, tablet/mobile vertical layout, and touch input first
    this.layout = new ViewportLayout((profile) => this._handleLayoutChange(profile));

    this.engine = new SceneEngine(this.canvas, {
      onStateChange: () => this.renderUI(),
      onAnimTick: (t, dur) => this._updateAnimReadout(t, dur),
      onFocusPicked: (dist) => {
        this.toast(`Macro Focus locked at ${dist.toFixed(2)}m`, 'success');
        this.modals.refreshIfOpen();
      },
    });

    this.engine.applyViewportProfile(this.layout.profile);
    this.modals = new StudioModals(this);

    this._initStaticControls();
    this._initFileInputs();
    this._initDragAndDrop();
    this._initKeyboardShortcuts();

    // Load default starting figure in a natural studio stance (just like PoseMy.Art!)
    this.engine.addProceduralModel('mannequin', {
      position: [0, 0, 0],
      pose: this.getDefaultStartPose(),
      select: true,
      recordHistory: true,
    });

    this.renderUI();
    this.syncUiVisibility();
  }

  getDefaultStartPose() {
    return BUILTIN_POSES.find((p) => p.id === 'pose_relaxed_stand')?.pose || null;
  }

  resetSceneToDefault({ empty = false } = {}) {
    if (this.practice.active) this.stopGesturePractice();
    this.engine.resetScene({
      empty,
      defaultPose: this.getDefaultStartPose(),
      defaultPreset: 'mannequin',
      recordHistory: true,
    });
    this.toast(
      empty
        ? 'Cleared scene to empty stage (Undo available)'
        : 'Scene reset to default studio (Undo available)',
      'success'
    );
  }

  _handleLayoutChange(profile) {
    this.engine?.applyViewportProfile(profile);
    document.getElementById('hud-right-rail')?.classList.remove('views-open');
    this.renderTopToolbars();
    if (this.modals?.activeDrawer === 'export') {
      this.modals._syncCropBoxToOptions();
    } else if (this.modals?.activeDrawer === 'settings') {
      this.modals.refreshIfOpen();
    }
  }

  toast(message, type = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    this.toastEl.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3000);
  }

  // =========================================================================
  // Master UI Renderers
  // =========================================================================

  renderUI() {
    this.renderTopToolbars();
    this.renderBottomHierarchy();
    this.renderContextToolbar();
    this.renderAnimationBar();
    this.renderOverlays();
    if (this.uiVisibility?.menuOpen) {
      this.renderUiVisibilityMenu();
    }
  }

  renderTopToolbars() {
    const active = this.modals.activeDrawer;
    const s = this.engine.settings;
    const isCompact = this.layout?.profile?.isCompact;
    const blurActive = Boolean(s.blurEnabled && s.macroBlur > 0.01);
    const macroActive = blurActive || s.fisheyeStrength > 0.01 || s.scaleHaze > 0.01 || s.fov > 62;

    const leftTools = [
      { id: 'models', icon: ICONS.person, label: 'Models', shortLabel: 'Models', title: 'Add Models & Free Open-License Rigs' },
      { id: 'props', icon: ICONS.cube, label: 'Props', shortLabel: 'Props', title: 'Add 3D Props or Upload .OBJ/.GLB' },
      { id: 'scenes', icon: ICONS.scenes, label: 'Macro Scenes', shortLabel: 'Scenes', title: 'Premade Macro & Studio Scenes' },
      { id: 'macroPoses', icon: ICONS.giant, label: 'Macro Poses', shortLabel: 'Macro', title: 'Macro Poses Library (Giants, Kaiju, Pickup, Sleeping)' },
      { id: 'poses', icon: ICONS.poses, label: 'Pose Library', shortLabel: 'Poses', title: 'Standard Poses, My Custom Pose Library & Animations' },
      { id: 'macroLens', icon: ICONS.lens, label: 'Macro Lens', shortLabel: 'Lens', title: 'Macro Scale, Depth of Field Blur, Wide & Fisheye POV', badge: macroActive },
      { id: 'analyzer', icon: ICONS.scan, label: 'Analyze Photo', shortLabel: 'AI Pose', title: 'Analyze Pose from Photo, Picture or Artwork (AI)', highlight: true },
      { id: 'addImage', icon: ICONS.image, label: 'Image', shortLabel: 'Image', title: 'Add 2D Reference Image Plane into 3D Scene' },
      { id: 'camera', icon: ICONS.camera, label: 'Camera', shortLabel: 'Camera', title: 'Camera FOV, Saved Positions & Gesture Practice' },
      { id: 'export', icon: ICONS.export, label: 'Export', shortLabel: 'Export', title: 'Export PNG, Depth, Normal, Canny, OpenPose, OBJ/GLB' },
    ];

    this.topLeftEl.innerHTML = leftTools
      .map(
        (t) => `
        <button class="tool-btn ${active === t.id ? 'active' : ''} ${t.highlight ? 'highlight' : ''} ${t.badge && active !== t.id ? 'active' : ''}"
          data-top-tool="${t.id}" type="button" title="${t.title}">
          ${t.icon}<span class="btn-label">${isCompact ? t.shortLabel : t.label}</span>
        </button>`
      )
      .join('');

    this.topLeftEl.querySelectorAll('[data-top-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.topTool;
        if (id === 'analyzer') {
          this.modals.openModal('analyzer');
        } else if (id === 'addImage') {
          document.getElementById('input-image-file').click();
        } else if (id === 'models') {
          this.modals.openDrawer('models', { swapMode: false });
        } else {
          this.modals.openDrawer(id);
        }
      });
    });

    const sel = this.engine.getSelectedItem();
    const partialHide =
      !this.uiVisibility?.hideAll &&
      Boolean(
        this.uiVisibility?.hideTop ||
          this.uiVisibility?.hideBottom ||
          this.uiVisibility?.hideRail ||
          s.hideGizmos
      );

    this.topRightEl.innerHTML = `
      <button class="tool-btn icon-only" id="btn-undo" type="button" title="Undo (Ctrl+Z)" ${this.engine.canUndo() ? '' : 'disabled'}>${ICONS.undo}</button>
      <button class="tool-btn icon-only" id="btn-redo" type="button" title="Redo (Ctrl+Shift+Z)" ${this.engine.canRedo() ? '' : 'disabled'}>${ICONS.redo}</button>
      <div class="toolbar-divider"></div>
      <button class="tool-btn ${active === 'resetScene' ? 'active' : ''}" id="btn-reset-scene" type="button" title="Reset or Clear Scene">${ICONS.reset}<span class="btn-label">Reset</span></button>
      <button class="tool-btn ${sel?.type === 'model' ? '' : 'hidden'}" id="btn-rig-map" type="button" title="Inspect or Customize Flexible Bone Mapping">${ICONS.bones}<span class="btn-label">Rig Map</span></button>
      <button class="tool-btn ${active === 'saveLoad' ? 'active' : ''}" id="btn-save-load" type="button" title="Save & Load Scene / Export OBJ">${ICONS.save}<span class="btn-label">Save</span></button>
      <div class="split-tool-btn ${partialHide ? 'active' : ''}">
        <button class="tool-btn" id="btn-hide-ui" type="button" title="Hide UI for Clear Scene View (U / Tab)">
          ${ICONS.eyeOff}<span class="btn-label">Hide UI</span>
        </button>
        <button class="tool-btn icon-only split-caret-btn ${this.uiVisibility?.menuOpen ? 'active' : ''}" id="btn-hide-ui-menu" type="button" title="UI Visibility Menu" aria-haspopup="true" aria-expanded="${this.uiVisibility?.menuOpen ? 'true' : 'false'}">
          ${ICONS.chevronDown}
        </button>
      </div>
      <button class="tool-btn icon-only ${active === 'settings' ? 'active' : ''}" id="btn-settings" type="button" title="Studio Settings & Layout">${ICONS.settings}</button>
    `;

    this.topRightEl.querySelector('#btn-undo')?.addEventListener('click', () => this.engine.undo());
    this.topRightEl.querySelector('#btn-redo')?.addEventListener('click', () => this.engine.redo());
    this.topRightEl.querySelector('#btn-reset-scene')?.addEventListener('click', () =>
      this.modals.openDrawer('resetScene', { alignRight: true })
    );
    this.topRightEl.querySelector('#btn-rig-map')?.addEventListener('click', () => this.modals.openModal('rigMapper'));
    this.topRightEl.querySelector('#btn-save-load')?.addEventListener('click', () =>
      this.modals.openDrawer('saveLoad', { alignRight: true })
    );
    this.topRightEl.querySelector('#btn-hide-ui')?.addEventListener('click', () => this.toggleHideUI());
    this.topRightEl.querySelector('#btn-hide-ui-menu')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleUiVisibilityMenu();
    });
    this.topRightEl.querySelector('#btn-settings')?.addEventListener('click', () =>
      this.modals.openDrawer('settings', { alignRight: true })
    );

    // Sync Right Rail Active States
    document.getElementById('btn-toggle-ik')?.classList.toggle('active', s.showIK);
    document.getElementById('btn-toggle-fk')?.classList.toggle('active', s.showFK);
    document.getElementById('btn-toggle-dof')?.classList.toggle('active', blurActive);
    document.getElementById('btn-toggle-silhouette')?.classList.toggle('active', s.silhouetteMode);
    document.getElementById('btn-toggle-silhouette-mobile')?.classList.toggle('active', s.silhouetteMode);
  }

  renderBottomHierarchy() {
    const items = this.engine.getAllItems();
    const selId = this.engine.selectedId;
    const light = items.find((i) => i.type === 'light');
    const groups = items.filter((i) => i.type === 'group');
    const ungrouped = items.filter((i) => i.type !== 'light' && i.type !== 'group' && !i.groupId);

    const renderPill = (item) => {
      const icon =
        item.type === 'light'
          ? ICONS.sun
          : item.type === 'model'
            ? ICONS.person
            : item.type === 'prop'
              ? ICONS.cube
              : item.type === 'image'
                ? ICONS.image
                : ICONS.group;
      const isSelected = selId === item.id;
      const isHidden = item.type === 'light' ? !item.gizmoVisible : !item.visible;
      return `
        <button class="scene-item-pill ${isSelected ? 'selected' : ''} ${isHidden ? 'hidden-obj' : ''}"
          data-select-item="${item.id}" type="button" title="${item.name}${item.attachedTo ? ` (Attached to ${item.attachedTo.boneId})` : ''}">
          ${icon}
          ${item.color ? `<span class="color-dot" style="background:${item.color};"></span>` : ''}
          <span>${item.name}</span>
          ${item.locked ? `<span class="lock-badge">🔒</span>` : ''}
        </button>
      `;
    };

    let html = '';
    if (light) html += renderPill(light);

    for (const grp of groups) {
      const children = items.filter((i) => i.groupId === grp.id);
      html += `
        <div class="group-container-pill">
          <button class="group-collapse-btn" data-collapse-group="${grp.id}" title="${grp.collapsed ? 'Expand Group' : 'Collapse Group'}">
            ${grp.collapsed ? '+' : '-'}
          </button>
          ${renderPill(grp)}
          ${!grp.collapsed ? children.map(renderPill).join('') : ''}
        </div>
      `;
    }

    html += ungrouped.map(renderPill).join('');
    this.hierarchyEl.innerHTML = html;

    this.hierarchyEl.querySelectorAll('[data-select-item]').forEach((btn) => {
      btn.addEventListener('click', () => this.engine.selectItem(btn.dataset.selectItem));
    });
    this.hierarchyEl.querySelectorAll('[data-collapse-group]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.engine.toggleGroupCollapse(btn.dataset.collapseGroup);
      });
    });
  }

  renderContextToolbar() {
    const item = this.engine.getSelectedItem();
    if (!item) {
      this.contextEl.classList.add('hidden');
      this.contextEl.innerHTML = '';
      return;
    }

    this.contextEl.classList.remove('hidden');
    const mode = this.engine.transformMode;
    const isHidden = item.type === 'light' ? !item.gizmoVisible : !item.visible;

    const btn = (id, icon, label, title, opts = {}) => `
      <button class="tool-btn ${opts.active ? 'active' : ''} ${opts.danger ? 'danger' : ''}" data-ctx="${id}" type="button" title="${title}">
        ${icon}<span class="btn-label">${label}</span>
      </button>`;

    let html = '';

    if (item.type === 'light') {
      html += btn('lightSettings', ICONS.bulb, 'Light', 'Light Intensity, Color & Shadows');
      html += btn('move', ICONS.move, 'Move', 'Move Light (G)', { active: mode === 'translate' });
      html += btn('rotate', ICONS.rotate, 'Rotate', 'Rotate Light Direction (R)', { active: mode === 'rotate' });
      html += btn('hide', isHidden ? ICONS.eyeOff : ICONS.eye, isHidden ? 'Show' : 'Hide', 'Toggle Light Gizmo Arrows (H)');
      html += btn('lock', item.locked ? ICONS.lock : ICONS.unlock, item.locked ? 'Unlock' : 'Lock', 'Lock Light Position');
    } else if (item.type === 'model') {
      html += btn('poses', ICONS.poses, 'Poses', 'Poses, Custom Library & Animations');
      html += btn('macroPoses', ICONS.giant, 'Macro', 'Macro Poses Library (Giants & Kaiju)');
      html += btn('hands', ICONS.hand, 'Hands', 'Pre-Made Left/Right Hand Poses');
      if (item.rigAdapter?.supportsMouth) {
        const pct = Math.round((item.rigAdapter.mouthOpen || 0) * 100);
        html += btn('mouth', ICONS.mouth, pct > 0 ? `Mouth ${pct}%` : 'Mouth', `Open / Close Mouth (${item.rigAdapter.mouthSupportLabel})`, {
          active: this.modals.activeDrawer === 'mouth' || pct > 0,
        });
      }
      const shapeCustom = !isDefaultBodyShape(item.rigAdapter?.bodyShape);
      html += btn('bodyShape', ICONS.shape, shapeCustom ? 'Shape*' : 'Shape', 'Character Proportions & Body Shape (Hips, Height, Weight, Thighs)', {
        active: this.modals.activeDrawer === 'bodyShape' || shapeCustom,
      });
      html += '<div class="toolbar-divider"></div>';
      html += btn('move', ICONS.move, 'Move', 'Move Model (G)', { active: mode === 'translate' && !this.engine.selectedJoint && !this.engine.selectedIK });
      html += btn('rotate', ICONS.rotate, 'Rotate', 'Rotate Whole Model (R)', { active: mode === 'rotate' && !this.engine.selectedJoint });
      html += btn('scale', ICONS.scale, 'Scale', 'Scale / Resize Giant or Tiny Figure (S)', { active: mode === 'scale' });
      html += '<div class="toolbar-divider"></div>';
      html += btn('flip', ICONS.flip, 'Flip', 'Switch / Mirror Pose Sides (F/X)');
      html += btn('swapModel', ICONS.swap, 'Swap', 'Change Model Type (Keep Exact Pose)');
      html += btn('copyPose', ICONS.copy, 'Copy Pose', 'Copy Current Pose');
      if (this.engine.copiedPose) {
        html += btn('pastePose', ICONS.bookmark, 'Paste', 'Paste Copied Pose onto Selected Model', { active: true });
      }
      html += btn('savePoseLib', ICONS.bookmark, 'Save Pose', 'Save Current Pose to My Pose Library');
      html += btn('groups', ICONS.group, 'Group', 'Assign to Group');
      html += btn('duplicate', ICONS.copy, 'Dup', 'Duplicate Model (Shift+D)');
      html += btn('color', ICONS.palette, 'Color', 'Change Model Color');
      html += btn('hide', isHidden ? ICONS.eyeOff : ICONS.eye, '', 'Show/Hide (H)');
      html += btn('lock', item.locked ? ICONS.lock : ICONS.unlock, '', 'Lock/Unlock');
      html += btn('delete', ICONS.trash, '', 'Delete (Del)', { danger: true });
    } else if (item.type === 'prop') {
      html += btn('move', ICONS.move, 'Move', 'Move Prop (G)', { active: mode === 'translate' });
      html += btn('rotate', ICONS.rotate, 'Rotate', 'Rotate Prop (R)', { active: mode === 'rotate' });
      html += btn('scale', ICONS.scale, 'Scale', 'Scale Prop (S)', { active: mode === 'scale' });
      html += '<div class="toolbar-divider"></div>';
      html += item.attachedTo
        ? btn('detachJoint', ICONS.unlink, 'Detach', `Detach from ${item.attachedTo.boneId}`, { active: true })
        : btn('attachJoint', ICONS.link, 'Attach to Joint', 'Attach Prop to a Model Joint');
      html += btn('groups', ICONS.group, 'Group', 'Assign to Group');
      html += btn('duplicate', ICONS.copy, 'Dup', 'Duplicate Prop (Shift+D)');
      html += btn('color', ICONS.palette, 'Color', 'Change Prop Color');
      html += btn('hide', isHidden ? ICONS.eyeOff : ICONS.eye, '', 'Show/Hide (H)');
      html += btn('lock', item.locked ? ICONS.lock : ICONS.unlock, '', 'Lock/Unlock');
      html += btn('delete', ICONS.trash, '', 'Delete (Del)', { danger: true });
    } else if (item.type === 'image') {
      html += btn('move', ICONS.move, 'Move', 'Move Image (G)', { active: mode === 'translate' });
      html += btn('rotate', ICONS.rotate, 'Rotate', 'Rotate Image (R)', { active: mode === 'rotate' });
      html += btn('scale', ICONS.scale, 'Scale', 'Scale Image (S)', { active: mode === 'scale' });
      html += `<label class="inline-toggle" style="padding:0 8px;"><span>Opacity</span><input id="ctx-img-opacity" type="range" min="0.1" max="1" step="0.05" value="${item.opacity}" style="width:70px;" /></label>`;
      html += btn('duplicate', ICONS.copy, 'Dup', 'Duplicate Image (Shift+D)');
      html += btn('hide', isHidden ? ICONS.eyeOff : ICONS.eye, '', 'Show/Hide (H)');
      html += btn('lock', item.locked ? ICONS.lock : ICONS.unlock, '', 'Lock/Unlock');
      html += btn('delete', ICONS.trash, '', 'Delete (Del)', { danger: true });
    } else if (item.type === 'group') {
      html += btn('move', ICONS.move, 'Move Group', 'Move Group (G)', { active: mode === 'translate' });
      html += btn('rotate', ICONS.rotate, 'Rotate', 'Rotate Group (R)', { active: mode === 'rotate' });
      html += btn('scale', ICONS.scale, 'Scale', 'Scale Group (S)', { active: mode === 'scale' });
      html += btn('groups', ICONS.group, 'Manage', 'Rename / Manage Groups');
      html += btn('hide', isHidden ? ICONS.eyeOff : ICONS.eye, '', 'Show/Hide (H)');
      html += btn('lock', item.locked ? ICONS.lock : ICONS.unlock, '', 'Lock/Unlock');
      html += btn('delete', ICONS.trash, '', 'Ungroup & Delete', { danger: true });
    }

    this.contextEl.innerHTML = html;

    this.contextEl.querySelector('#ctx-img-opacity')?.addEventListener('input', (e) => {
      this.engine.setImageOpacity(item.id, Number(e.target.value));
    });

    this.contextEl.querySelectorAll('[data-ctx]').forEach((b) => {
      b.addEventListener('click', () => this._handleContextAction(b.dataset.ctx, item));
    });
  }

  _handleContextAction(action, item) {
    switch (action) {
      case 'lightSettings': this.modals.openDrawer('light'); break;
      case 'poses': this.modals.openDrawer('poses', { tab: 'builtin' }); break;
      case 'macroPoses': this.modals.openDrawer('macroPoses'); break;
      case 'savePoseLib': this.modals.openDrawer('poses', { tab: 'custom', force: true }); break;
      case 'hands': this.modals.openDrawer('hands'); break;
      case 'mouth': this.modals.openDrawer('mouth'); break;
      case 'bodyShape': this.modals.openDrawer('bodyShape'); break;
      case 'move': this.engine.setTransformMode('translate'); break;
      case 'rotate': this.engine.setTransformMode('rotate'); break;
      case 'scale': this.engine.setTransformMode('scale'); break;
      case 'flip':
        this.engine.mirrorSelectedPose();
        this.toast('Mirrored pose left ↔ right', 'info');
        break;
      case 'swapModel':
        this.modals.openDrawer('models', { swapMode: true, force: true });
        break;
      case 'copyPose':
        this.engine.copiedPose = syncRigToCanonicalPose(item.rigAdapter);
        this.toast('Copied full pose to clipboard', 'info');
        this.renderContextToolbar();
        break;
      case 'pastePose':
        if (this.engine.copiedPose) {
          this.engine.applyPose(this.engine.copiedPose);
          this.toast('Pasted pose onto model', 'success');
        }
        break;
      case 'attachJoint':
        this.engine.startAttachPropToJoint(item.id);
        break;
      case 'detachJoint':
        this.engine.detachPropFromJoint(item.id);
        this.toast('Detached prop from joint', 'info');
        break;
      case 'groups': this.modals.openDrawer('groups'); break;
      case 'duplicate': this.engine.duplicateSelected(); break;
      case 'color': this.modals.openDrawer('color'); break;
      case 'hide': this.engine.toggleItemVisibility(item.id); break;
      case 'lock': this.engine.toggleItemLock(item.id); break;
      case 'delete': this.engine.deleteItem(item.id); break;
      default: break;
    }
  }

  renderAnimationBar() {
    const a = this.engine.activeAnim;
    if (!a.clipId) {
      this.animBarEl.classList.add('hidden');
      return;
    }
    this.animBarEl.classList.remove('hidden');
    document.getElementById('anim-title').textContent = a.name || 'Animation';
    document.getElementById('btn-anim-play').innerHTML = a.playing ? ICONS.pause : ICONS.play;
    document.getElementById('btn-anim-stop').innerHTML = ICONS.close;
    document.getElementById('chk-anim-inplace').checked = a.inPlace;
    document.getElementById('chk-anim-mirror').checked = a.mirror;
    this._updateAnimReadout(a.time, a.duration);
  }

  _updateAnimReadout(t, dur) {
    const scrub = document.getElementById('anim-scrubber');
    const readout = document.getElementById('anim-frame-readout');
    if (scrub) scrub.value = t;
    if (readout) readout.textContent = `${(t * dur).toFixed(2)}s / ${dur.toFixed(2)}s`;
  }

  renderOverlays() {
    // Attach-to-Joint banner
    if (this.engine.attachMode.active) {
      this.attachBannerEl.classList.remove('hidden');
      this.attachTextEl.textContent = this.engine.attachMode.targetModelId
        ? 'Now click a glowing pink joint sphere on the character to attach the prop!'
        : 'Step 1: Click a glowing cyan 3D character model to select it';
    } else if (this.engine.settings.pickFocusMode) {
      this.attachBannerEl.classList.remove('hidden');
      this.attachTextEl.textContent = 'Click-to-Focus active: Click any point on the giant or prop to lock Macro Focus Distance';
    } else {
      this.attachBannerEl.classList.add('hidden');
    }

    // Selected Joint / IK Inspector Pill
    if (this.engine.selectedJoint || this.engine.selectedIK) {
      this.jointPillEl.classList.remove('hidden');
      const isIK = Boolean(this.engine.selectedIK);
      document.getElementById('joint-pill-name').textContent = isIK
        ? `${this.engine.selectedIK} Handle`
        : BONE_LABELS[this.engine.selectedJoint] || this.engine.selectedJoint;
      document.getElementById('joint-pill-mode').textContent = isIK ? 'IK Drag' : 'FK Rotate';
      document.getElementById('btn-reset-joint').classList.toggle('hidden', isIK);
      document.getElementById('btn-mirror-limb').classList.toggle('hidden', isIK);
    } else {
      this.jointPillEl.classList.add('hidden');
    }
  }

  // =========================================================================
  // Timed Gesture Practice Mode
  // =========================================================================

  startGesturePractice(seconds = 60) {
    this.stopGesturePractice();
    this.practice = {
      active: true,
      intervalSec: seconds,
      remainingSec: seconds,
      paused: false,
      timerId: null,
    };
    document.getElementById('practice-hud').classList.remove('hidden');
    document.getElementById('btn-practice-pause').innerHTML = ICONS.pause;
    document.getElementById('btn-practice-next').innerHTML = ICONS.next;
    document.getElementById('btn-practice-stop').innerHTML = ICONS.close;
    this._nextPracticePose();
    this.practice.timerId = setInterval(() => {
      if (this.practice.paused) return;
      this.practice.remainingSec--;
      if (this.practice.remainingSec <= 0) {
        this.practice.remainingSec = this.practice.intervalSec;
        this._nextPracticePose();
      }
      this._renderPracticeTimer();
    }, 1000);
  }

  _nextPracticePose() {
    const pool = [...BUILTIN_POSES.slice(2), ...MACRO_POSES];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const model = this.engine.getAllItems().find((i) => i.type === 'model');
    if (model) {
      this.engine.selectItem(model.id);
      this.engine.applyPose(pick.pose, model.id, false);
    }
    const angle = Math.random() * Math.PI * 2;
    this.engine.camera.position.set(Math.sin(angle) * 3.1, 1.3 + Math.random() * 0.6, Math.cos(angle) * 3.1);
    this.engine.orbit.update();
    document.getElementById('practice-pose-label').textContent = pick.name;
    this.practice.remainingSec = this.practice.intervalSec;
    this._renderPracticeTimer();
  }

  _renderPracticeTimer() {
    const m = Math.floor(this.practice.remainingSec / 60);
    const s = this.practice.remainingSec % 60;
    document.getElementById('practice-timer').textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  stopGesturePractice() {
    if (this.practice.timerId) clearInterval(this.practice.timerId);
    this.practice.active = false;
    document.getElementById('practice-hud').classList.add('hidden');
  }

  // =========================================================================
  // Clean View / Toggle Hide UI & Visibility Menu
  // =========================================================================

  toggleHideUI(forceState = null, { keepMenu = false } = {}) {
    const next = typeof forceState === 'boolean' ? forceState : !this.uiVisibility.hideAll;
    this.uiVisibility.hideAll = next;
    if (!keepMenu) {
      this.uiVisibility.menuOpen = false;
    }

    if (next) {
      this.modals.closeDrawer();
      document.getElementById('hud-right-rail')?.classList.remove('views-open');
      this._gizmosWereHiddenBeforeClean = Boolean(this.engine.settings.hideGizmos);
      if (this.uiVisibility.autoHideGizmos && !this.engine.settings.hideGizmos) {
        this.engine.updateSettings({ hideGizmos: true });
      }
      if (!keepMenu) {
        this.toast('UI Hidden — click Show UI or press U / Tab to restore', 'info');
      }
    } else if (this.uiVisibility.autoHideGizmos) {
      this.engine.updateSettings({ hideGizmos: this._gizmosWereHiddenBeforeClean });
    }

    this.syncUiVisibility();
  }

  toggleUiVisibilityMenu(forceOpen = null) {
    const next = typeof forceOpen === 'boolean' ? forceOpen : !this.uiVisibility.menuOpen;
    this.uiVisibility.menuOpen = next;
    if (next) {
      document.getElementById('hud-right-rail')?.classList.remove('views-open');
      this.renderUiVisibilityMenu();
    }
    this.syncUiVisibility();
  }

  resetUiVisibility() {
    this.uiVisibility.hideAll = false;
    this.uiVisibility.hideTop = false;
    this.uiVisibility.hideBottom = false;
    this.uiVisibility.hideRail = false;
    this.uiVisibility.autoHideGizmos = true;
    this.uiVisibility.menuOpen = false;
    this._gizmosWereHiddenBeforeClean = false;
    this.engine.updateSettings({ hideGizmos: false, showGrid: true });
    this.syncUiVisibility();
    this.toast('All UI & 3D helpers restored', 'info');
  }

  syncUiVisibility() {
    const v = this.uiVisibility;
    if (this.appRootEl) {
      this.appRootEl.setAttribute('data-ui-hidden', String(Boolean(v.hideAll)));
      this.appRootEl.setAttribute('data-hide-top', String(Boolean(v.hideTop)));
      this.appRootEl.setAttribute('data-hide-bottom', String(Boolean(v.hideBottom)));
      this.appRootEl.setAttribute('data-hide-rail', String(Boolean(v.hideRail)));
    }

    const showRestoreBar = Boolean(v.hideAll || v.hideTop);
    if (this.uiRestoreBarEl) {
      this.uiRestoreBarEl.classList.toggle('hidden', !showRestoreBar);
      this.uiRestoreBarEl.classList.toggle('menu-open', Boolean(v.menuOpen));
    }

    const btnShowUi = document.getElementById('btn-show-ui');
    const nextShowLabel = v.hideAll ? 'Show UI' : 'Show Top Bar';
    if (btnShowUi && btnShowUi.dataset.label !== nextShowLabel) {
      btnShowUi.dataset.label = nextShowLabel;
      btnShowUi.innerHTML = `${ICONS.eye}<span>${nextShowLabel}</span>`;
    }

    const btnRestoreMenu = document.getElementById('btn-restore-ui-menu');
    if (btnRestoreMenu) {
      if (!btnRestoreMenu.dataset.ready) {
        btnRestoreMenu.dataset.ready = '1';
        btnRestoreMenu.innerHTML = ICONS.chevronDown;
      }
      btnRestoreMenu.classList.toggle('active', Boolean(v.menuOpen));
      btnRestoreMenu.setAttribute('aria-expanded', v.menuOpen ? 'true' : 'false');
    }

    const btnHideMenu = document.getElementById('btn-hide-ui-menu');
    if (btnHideMenu) {
      btnHideMenu.classList.toggle('active', Boolean(v.menuOpen));
      btnHideMenu.setAttribute('aria-expanded', v.menuOpen ? 'true' : 'false');
    }

    if (this.uiVisMenuEl) {
      this.uiVisMenuEl.classList.toggle('hidden', !v.menuOpen);
      if (v.menuOpen) {
        this.renderUiVisibilityMenu();
      }
    }
  }

  renderUiVisibilityMenu() {
    if (!this.uiVisMenuEl) return;
    const s = this.engine.settings;
    const v = this.uiVisibility;

    this.uiVisMenuEl.innerHTML = `
      <div class="ui-vis-header">
        <span>View & Hide UI</span>
        <span class="vis-kbd">U / Tab</span>
      </div>
      <div class="ui-vis-body">
        <label class="switch-row ui-vis-row">
          <div>
            <strong>Hide All UI (Clean View)</strong>
            <small>Hide panels for a clear scene view</small>
          </div>
          <input type="checkbox" class="switch-input" id="chk-vis-hide-all" ${v.hideAll ? 'checked' : ''} />
        </label>

        <label class="switch-row ui-vis-row">
          <div>
            <strong>Hide 3D Gizmos & Handles</strong>
            <small>Hide transform rings, FK, IK & light arrows</small>
          </div>
          <input type="checkbox" class="switch-input" id="chk-vis-hide-gizmos" ${s.hideGizmos ? 'checked' : ''} />
        </label>

        <label class="switch-row ui-vis-row">
          <div>
            <strong>Hide Floor Grid</strong>
            <small>Clean seamless studio backdrop</small>
          </div>
          <input type="checkbox" class="switch-input" id="chk-vis-hide-grid" ${!s.showGrid ? 'checked' : ''} />
        </label>

        <div class="ui-vis-section">Panels</div>

        <label class="switch-row ui-vis-row">
          <div>
            <strong>Hide Top Toolbars</strong>
            <small>Keeps compact Show UI button</small>
          </div>
          <input type="checkbox" class="switch-input" id="chk-vis-hide-top" ${v.hideTop ? 'checked' : ''} ${v.hideAll ? 'disabled' : ''} />
        </label>

        <label class="switch-row ui-vis-row">
          <div>
            <strong>Hide Bottom Object Bar</strong>
            <small>Scene items & context actions</small>
          </div>
          <input type="checkbox" class="switch-input" id="chk-vis-hide-bottom" ${v.hideBottom ? 'checked' : ''} ${v.hideAll ? 'disabled' : ''} />
        </label>

        <label class="switch-row ui-vis-row">
          <div>
            <strong>Hide Right Camera Rail</strong>
            <small>Quick camera views, IK/FK & DoF</small>
          </div>
          <input type="checkbox" class="switch-input" id="chk-vis-hide-rail" ${v.hideRail ? 'checked' : ''} ${v.hideAll ? 'disabled' : ''} />
        </label>

        <div class="divider"></div>
        <button class="btn-secondary" id="btn-vis-show-all" type="button" style="width:100%;">
          ${ICONS.eye} Show All UI & Helpers
        </button>
      </div>
    `;

    this.uiVisMenuEl.querySelector('#chk-vis-hide-all')?.addEventListener('change', (e) => {
      this.toggleHideUI(e.target.checked, { keepMenu: true });
    });

    this.uiVisMenuEl.querySelector('#chk-vis-hide-gizmos')?.addEventListener('change', (e) => {
      const checked = e.target.checked;
      if (this.uiVisibility.hideAll) {
        this.uiVisibility.autoHideGizmos = checked;
      }
      this.engine.updateSettings({ hideGizmos: checked });
    });

    this.uiVisMenuEl.querySelector('#chk-vis-hide-grid')?.addEventListener('change', (e) => {
      this.engine.updateSettings({ showGrid: !e.target.checked });
    });

    this.uiVisMenuEl.querySelector('#chk-vis-hide-top')?.addEventListener('change', (e) => {
      this.uiVisibility.hideTop = e.target.checked;
      this.syncUiVisibility();
      this.renderTopToolbars();
    });

    this.uiVisMenuEl.querySelector('#chk-vis-hide-bottom')?.addEventListener('change', (e) => {
      this.uiVisibility.hideBottom = e.target.checked;
      this.syncUiVisibility();
      this.renderTopToolbars();
    });

    this.uiVisMenuEl.querySelector('#chk-vis-hide-rail')?.addEventListener('change', (e) => {
      this.uiVisibility.hideRail = e.target.checked;
      this.syncUiVisibility();
      this.renderTopToolbars();
    });

    this.uiVisMenuEl.querySelector('#btn-vis-show-all')?.addEventListener('click', () => {
      this.resetUiVisibility();
    });
  }

  // =========================================================================
  // Static Controls, File Uploads, Drag & Drop, Keyboard Shortcuts
  // =========================================================================

  _initStaticControls() {
    // Floating Restore UI Pill & Visibility Menu Outside-Click
    document.getElementById('btn-show-ui')?.addEventListener('click', () => {
      if (this.uiVisibility.hideAll) {
        this.toggleHideUI(false);
      } else {
        this.uiVisibility.hideTop = false;
        this.uiVisibility.menuOpen = false;
        this.syncUiVisibility();
        this.renderTopToolbars();
      }
    });
    document.getElementById('btn-restore-ui-menu')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleUiVisibilityMenu();
    });
    this.uiVisMenuEl?.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.uiVisMenuEl?.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('pointerdown', (e) => {
      if (
        this.uiVisibility.menuOpen &&
        !e.target.closest('#ui-visibility-menu') &&
        !e.target.closest('#btn-hide-ui-menu') &&
        !e.target.closest('#btn-hide-ui') &&
        !e.target.closest('#ui-restore-bar')
      ) {
        this.toggleUiVisibilityMenu(false);
      }
    });

    // Right Quick-View Rail
    const rightRail = document.getElementById('hud-right-rail');
    document.getElementById('btn-toggle-rail-views')?.addEventListener('click', (e) => {
      e.stopPropagation();
      rightRail?.classList.toggle('views-open');
    });
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.setCameraPreset(btn.dataset.view);
        rightRail?.classList.remove('views-open');
      });
    });
    document.getElementById('btn-toggle-ik')?.addEventListener('click', () => {
      this.engine.updateSettings({ showIK: !this.engine.settings.showIK });
    });
    document.getElementById('btn-toggle-fk')?.addEventListener('click', () => {
      this.engine.updateSettings({ showFK: !this.engine.settings.showFK });
    });
    document.getElementById('btn-toggle-dof')?.addEventListener('click', () => {
      const enabled = this.engine.toggleBlurDistance();
      this.toast(`Camera Blur Distance: ${enabled ? 'ON' : 'OFF'}`, 'info');
      if (this.modals.activeDrawer === 'macroLens' || this.modals.activeDrawer === 'camera') {
        this.modals.refreshIfOpen();
      }
    });
    const toggleSilhouette = () => {
      this.engine.updateSettings({ silhouetteMode: !this.engine.settings.silhouetteMode });
    };
    document.getElementById('btn-toggle-silhouette')?.addEventListener('click', toggleSilhouette);
    document.getElementById('btn-toggle-silhouette-mobile')?.addEventListener('click', () => {
      toggleSilhouette();
      rightRail?.classList.remove('views-open');
    });
    this.canvas.addEventListener('pointerdown', () => {
      rightRail?.classList.remove('views-open');
      if (this.uiVisibility.menuOpen) this.toggleUiVisibilityMenu(false);
    });

    // Joint Inspector Pill
    document.getElementById('btn-reset-joint')?.addEventListener('click', () => this.engine.resetSelectedJoint());
    document.getElementById('btn-mirror-limb')?.addEventListener('click', () => this.engine.mirrorSelectedLimb());
    document.getElementById('btn-deselect-joint')?.addEventListener('click', () => this.engine.deselectSubControl());

    // Attach / Focus cancel banner
    document.getElementById('btn-cancel-attach')?.addEventListener('click', () => {
      if (this.engine.attachMode.active) this.engine.cancelAttachMode();
      if (this.engine.settings.pickFocusMode) this.engine.updateSettings({ pickFocusMode: false });
    });

    // Animation Bar controls
    document.getElementById('btn-anim-play')?.addEventListener('click', () => this.engine.toggleAnimationPlay());
    document.getElementById('anim-scrubber')?.addEventListener('input', (e) => {
      this.engine.scrubAnimation(Number(e.target.value));
    });
    document.getElementById('chk-anim-inplace')?.addEventListener('change', (e) => {
      this.engine.setAnimationOptions({ inPlace: e.target.checked });
    });
    document.getElementById('chk-anim-mirror')?.addEventListener('change', (e) => {
      this.engine.setAnimationOptions({ mirror: e.target.checked });
    });
    document.getElementById('btn-anim-freeze')?.addEventListener('click', () => {
      this.engine.freezeAnimationToPose();
      this.toast('Frozen animation frame into editable pose!', 'success');
    });
    document.getElementById('btn-anim-stop')?.addEventListener('click', () => this.engine.stopAnimation());

    // Practice HUD controls
    document.getElementById('btn-practice-pause')?.addEventListener('click', () => {
      this.practice.paused = !this.practice.paused;
      document.getElementById('btn-practice-pause').innerHTML = this.practice.paused ? ICONS.play : ICONS.pause;
    });
    document.getElementById('btn-practice-next')?.addEventListener('click', () => this._nextPracticePose());
    document.getElementById('btn-practice-stop')?.addEventListener('click', () => this.stopGesturePractice());
  }

  _initFileInputs() {
    // 1. Custom Rigged Model (.glb, .gltf, .vrm, .fbx)
    document.getElementById('input-model-file').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (!f) return;
      await this._importRiggedModelFile(f);
    });

    // 2. Custom Prop (.obj, .glb)
    document.getElementById('input-prop-file').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (!f) return;
      try {
        const group = await loadCustomPropFile(f);
        this.engine.addCustomPropGroup(group, group.name);
        this.toast(`Imported custom prop: ${group.name}`, 'success');
      } catch (err) {
        console.error(err);
        this.toast('Could not parse prop file (.OBJ or .GLB supported)', 'warn');
      }
    });

    // 3. 2D Reference Image Plane
    document.getElementById('input-image-file').addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        this.engine.addReferenceImage(reader.result, f.name.replace(/\.[^.]+$/, ''));
        this.toast(`Added 2D reference image: ${f.name}`, 'success');
      };
      reader.readAsDataURL(f);
    });

    // 4. Load Scene JSON
    document.getElementById('input-scene-file').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        await this.engine.loadSceneData(data, {
          replace: this.modals.sceneReplace,
          addAsGroup: !this.modals.sceneReplace,
        });
        this.toast(`Loaded scene from ${f.name}`, 'success');
      } catch (err) {
        console.error(err);
        this.toast('Invalid scene JSON file', 'warn');
      }
    });

    // 5. Load Single Pose JSON
    document.getElementById('input-pose-file').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        const pose = data.pose || data;
        if (!pose?.bones) throw new Error('Missing bones');
        this.modals._ensureModelSelected();
        this.engine.applyPose(pose);
        this.toast(`Loaded pose from ${f.name}`, 'success');
      } catch {
        this.toast('Invalid pose JSON file', 'warn');
      }
    });

    // 6. Import Pose Library Pack JSON
    document.getElementById('input-library-file').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (!f) return;
      try {
        const res = importCustomLibraryJson(await f.text());
        this.toast(`Imported ${res.added} poses into My Pose Library!`, 'success');
        this.modals.refreshIfOpen();
      } catch (err) {
        this.toast(err.message || 'Could not import pose library JSON', 'warn');
      }
    });
  }

  async _importRiggedModelFile(file) {
    this.toast(`Loading ${file.name} & auto-mapping humanoid skeleton...`, 'info');
    try {
      const adapter = await loadExternalRiggedModelFromFile(file);
      const sum = getRigMappingSummary(adapter);
      const sel = this.engine.getSelectedItem();
      if (this.modals.modelsSwapMode && sel?.type === 'model') {
        this.engine.swapSelectedModel(adapter);
      } else {
        this.engine.addExternalModelAdapter(adapter);
      }
      this.toast(
        `Loaded ${adapter.modelName} — auto-mapped ${sum.mappedCore}/${sum.totalCore} core bones!`,
        'success'
      );
      if (sum.mappedCore < 10) {
        this.modals.openModal('rigMapper');
      }
    } catch (err) {
      console.error(err);
      this.toast(`Failed to parse ${file.name}. Ensure valid .GLB, .GLTF, .VRM, or .FBX.`, 'warn');
    }
  }

  _initDragAndDrop() {
    const overlay = document.getElementById('dropzone-overlay');
    let dragCounter = 0;

    window.addEventListener('dragenter', (e) => {
      if (this.modals.activeModal === 'analyzer') return;
      e.preventDefault();
      dragCounter++;
      overlay.classList.remove('hidden');
    });

    window.addEventListener('dragover', (e) => {
      if (this.modals.activeModal === 'analyzer') return;
      e.preventDefault();
    });

    window.addEventListener('dragleave', () => {
      dragCounter = Math.max(0, dragCounter - 1);
      if (dragCounter === 0) overlay.classList.add('hidden');
    });

    window.addEventListener('drop', async (e) => {
      if (this.modals.activeModal === 'analyzer') return;
      e.preventDefault();
      dragCounter = 0;
      overlay.classList.add('hidden');

      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      const ext = file.name.split('.').pop()?.toLowerCase();

      if (['glb', 'gltf', 'vrm', 'fbx'].includes(ext)) {
        await this._importRiggedModelFile(file);
      } else if (ext === 'obj') {
        const group = await loadCustomPropFile(file);
        this.engine.addCustomPropGroup(group, group.name);
        this.toast(`Imported .OBJ prop: ${group.name}`, 'success');
      } else if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => {
          this.engine.addReferenceImage(reader.result, file.name.replace(/\.[^.]+$/, ''));
          this.toast(`Added reference image: ${file.name}`, 'success');
        };
        reader.readAsDataURL(file);
      } else if (ext === 'json') {
        try {
          const data = JSON.parse(await file.text());
          if (data.format === 'macroartposer-pose-library') {
            const res = importCustomLibraryJson(JSON.stringify(data));
            this.toast(`Imported ${res.added} poses into My Pose Library`, 'success');
          } else if (data.format === 'macroartposer-pose' || data.bones) {
            this.modals._ensureModelSelected();
            this.engine.applyPose(data.pose || data);
            this.toast(`Applied pose from ${file.name}`, 'success');
          } else if (data.items) {
            await this.engine.loadSceneData(data, { replace: true });
            this.toast(`Loaded scene from ${file.name}`, 'success');
          }
        } catch {
          this.toast('Unrecognized JSON format', 'warn');
        }
      }
    });

    // Global clipboard paste support for AI Photo Pose Analyzer
    window.addEventListener('paste', (e) => this.modals.handleClipboardPaste(e));
  }

  _initKeyboardShortcuts() {
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key.toLowerCase();

      if ((e.ctrlKey || e.metaKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) this.engine.redo();
        else this.engine.undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && key === 'y') {
        e.preventDefault();
        this.engine.redo();
        return;
      }

      if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (!this.modals.activeModal) {
          e.preventDefault();
          this.toggleHideUI();
          return;
        }
      }

      if (key === 'escape') {
        if (this.engine.attachMode.active) this.engine.cancelAttachMode();
        else if (this.engine.settings.pickFocusMode) this.engine.updateSettings({ pickFocusMode: false });
        else if (this.uiVisibility.menuOpen) this.toggleUiVisibilityMenu(false);
        else if (this.modals.activeModal) this.modals.closeModal();
        else if (this.engine.selectedJoint || this.engine.selectedIK) this.engine.deselectSubControl();
        else if (this.modals.activeDrawer) this.modals.closeDrawer();
        else if (this.uiVisibility.hideAll) this.toggleHideUI(false);
        return;
      }

      if (e.shiftKey && key === 'd') {
        e.preventDefault();
        this.engine.duplicateSelected();
        return;
      }

      switch (key) {
        case 'u': this.toggleHideUI(); break;
        case 'g': this.engine.setTransformMode('translate'); break;
        case 'r': this.engine.setTransformMode('rotate'); break;
        case 's': this.engine.setTransformMode('scale'); break;
        case 'f':
        case 'x':
          this.engine.mirrorSelectedPose();
          break;
        case 'i':
          this.engine.updateSettings({ showIK: !this.engine.settings.showIK });
          break;
        case 'j':
          this.engine.updateSettings({ showFK: !this.engine.settings.showFK });
          break;
        case 'h':
          if (this.engine.selectedId) this.engine.toggleItemVisibility(this.engine.selectedId);
          break;
        case 'delete':
        case 'backspace':
          if (this.engine.selectedId && this.engine.selectedId !== 'light_main') {
            this.engine.deleteItem(this.engine.selectedId);
          }
          break;
        case ' ':
          if (this.engine.activeAnim.clipId) {
            e.preventDefault();
            this.engine.toggleAnimationPlay();
          }
          break;
        case '1': this.engine.setCameraPreset('front'); break;
        case '3': this.engine.setCameraPreset('side'); break;
        case '7': this.engine.setCameraPreset('top'); break;
        case '0': this.engine.setCameraPreset('threequarter'); break;
        default: break;
      }
    });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__macroArtPoser = new MacroArtPoserApp();
});
