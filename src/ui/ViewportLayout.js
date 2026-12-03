/**
 * ViewportLayout — Screen Resolution, Orientation & Touch Adaptation Manager
 * Actively classifies desktop, tablet (landscape/portrait), and mobile phone
 * (vertical/landscape) viewports and coordinates CSS + Three.js touch tuning.
 */

const STORAGE_KEY = 'macroartposer_layout_override_v1';

export const LAYOUT_OPTIONS = [
  { id: 'auto', label: 'Auto (Detect Screen)' },
  { id: 'desktop', label: 'Desktop' },
  { id: 'tablet-landscape', label: 'Tablet Landscape' },
  { id: 'tablet-portrait', label: 'Tablet Portrait' },
  { id: 'mobile-portrait', label: 'Mobile Vertical' },
];

export class ViewportLayout {
  constructor(onChange = null) {
    this.onChange = onChange;
    this._detectedTouch = this._detectTouchCapability();
    this._override = this._loadOverride();
    this.profile = this._computeProfile();
    this._applyToDocument(this.profile);

    this._onResize = this._handleResize.bind(this);
    this._onPointerDown = this._handlePointerDown.bind(this);

    window.addEventListener('resize', this._onResize, { passive: true });
    window.addEventListener('orientationchange', this._onResize, { passive: true });
    window.visualViewport?.addEventListener('resize', this._onResize, { passive: true });
    window.addEventListener('pointerdown', this._onPointerDown, { passive: true, capture: true });
  }

  _loadOverride() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && LAYOUT_OPTIONS.some((o) => o.id === saved)) return saved;
    } catch {
      // Ignore storage restrictions
    }
    return 'auto';
  }

  _detectTouchCapability() {
    const coarse = window.matchMedia?.('(pointer: coarse)')?.matches || false;
    const noHover = window.matchMedia?.('(hover: none)')?.matches || false;
    const touchPoints = (navigator.maxTouchPoints || 0) > 0;
    return coarse || noHover || touchPoints;
  }

  getOverride() {
    return this._override;
  }

  setOverride(mode) {
    if (!LAYOUT_OPTIONS.some((o) => o.id === mode)) mode = 'auto';
    this._override = mode;
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // Ignore storage restrictions
    }
    this._refresh(true);
  }

  _handlePointerDown(e) {
    if (e.pointerType === 'touch' && !this._detectedTouch) {
      this._detectedTouch = true;
      this._refresh(false);
    }
  }

  _handleResize() {
    this._refresh(false);
  }

  _refresh(forceEmit = false) {
    const next = this._computeProfile();
    const prev = this.profile;
    const changed =
      forceEmit ||
      next.layout !== prev.layout ||
      next.isTouch !== prev.isTouch ||
      next.orientation !== prev.orientation ||
      Math.abs(next.width - prev.width) > 4 ||
      Math.abs(next.height - prev.height) > 4;

    this.profile = next;
    this._applyToDocument(next);
    if (changed) {
      this.onChange?.(next);
    }
  }

  _computeProfile() {
    const vv = window.visualViewport;
    const width = Math.round(vv?.width || window.innerWidth || 1280);
    const height = Math.round(vv?.height || window.innerHeight || 720);
    const aspect = width / Math.max(1, height);
    const orientation = height >= width ? 'portrait' : 'landscape';
    const isPortrait = orientation === 'portrait';
    const isTouch = this._detectedTouch || this._override === 'mobile-portrait' || this._override === 'tablet-portrait';

    let layout = 'desktop';
    if (this._override !== 'auto') {
      layout = this._override;
    } else if ((isPortrait && width <= 640) || width <= 540) {
      layout = 'mobile-portrait';
    } else if (!isPortrait && height <= 520) {
      layout = 'mobile-landscape';
    } else if (isPortrait && width <= 1040) {
      layout = 'tablet-portrait';
    } else if (!isPortrait && width <= 1180 && (isTouch || width <= 1024)) {
      layout = 'tablet-landscape';
    } else {
      layout = 'desktop';
    }

    const device = layout.startsWith('mobile')
      ? 'mobile'
      : layout.startsWith('tablet')
        ? 'tablet'
        : 'desktop';

    const layoutNameMap = {
      desktop: 'Desktop',
      'tablet-landscape': 'Tablet Landscape',
      'tablet-portrait': 'Tablet Portrait',
      'mobile-portrait': 'Mobile Vertical',
      'mobile-landscape': 'Mobile Landscape',
    };

    return {
      width,
      height,
      aspect,
      dpr: Math.min(window.devicePixelRatio || 1, 2),
      orientation,
      isPortrait,
      isTouch,
      layout,
      device,
      isMobile: device === 'mobile',
      isTablet: device === 'tablet',
      isCompact: device !== 'desktop',
      isSheetMode: layout === 'mobile-portrait' || layout === 'tablet-portrait',
      override: this._override,
      label: `${width} × ${height} • ${layoutNameMap[layout]}${isTouch ? ' • Touch' : ''}`,
    };
  }

  _applyToDocument(p) {
    const root = document.documentElement;
    root.dataset.layout = p.layout;
    root.dataset.device = p.device;
    root.dataset.orientation = p.orientation;
    root.dataset.touch = p.isTouch ? 'true' : 'false';
    root.style.setProperty('--app-vw', `${p.width}px`);
    root.style.setProperty('--app-vh', `${p.height}px`);
  }
}
