import * as THREE from 'three';

/**
 * Real-Time Macro Optics & Scale Post-Processing Pass (WebGL2 GLSL)
 * Combines:
 *  1. Macro Depth-of-Field (Bokeh Focus Blur):
 *     - Focus close -> distant background/giant gets blurrier
 *     - Focus far   -> close foreground props/toes/hands get blurrier
 *  2. Wide POV & Fisheye Barrel Lens Distortion
 *  3. Atmospheric Scale Haze (Aerial Perspective for Kaiju / Giant Scale)
 */

const MACRO_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const MACRO_FRAG = /* glsl */ `
  precision highp float;

  uniform sampler2D tColor;
  uniform sampler2D tDepth;
  uniform vec2 uResolution;
  uniform float uNear;
  uniform float uFar;

  // Macro DoF uniforms
  uniform float uFocusDistance;
  uniform float uFocusRange;
  uniform float uBlurStrength;

  // Fisheye / Wide Lens Distortion
  uniform float uFisheye;

  // Atmospheric Scale Haze
  uniform float uHazeStrength;
  uniform vec3 uHazeColor;

  varying vec2 vUv;

  float linearizeDepth(float depthSample) {
    float zNdc = depthSample * 2.0 - 1.0;
    return (2.0 * uNear * uFar) / (uFar + uNear - zNdc * (uFar - uNear));
  }

  vec2 applyFisheye(vec2 uv, float strength) {
    if (strength <= 0.001) return uv;
    vec2 p = uv * 2.0 - 1.0;
    float aspect = uResolution.x / max(1.0, uResolution.y);
    p.x *= aspect;
    float r = length(p);
    float k = strength * 0.42;
    // Zoom-in compensation so all viewport corners stay inside [0, 1] without dark borders
    float scale = 1.0 / (1.0 + k * (aspect * aspect + 1.0));
    float rDistorted = r * (1.0 + k * r * r) * scale;
    vec2 warped = r > 0.0001 ? (p / r) * rDistorted : p;
    warped.x /= aspect;
    return warped * 0.5 + 0.5;
  }

  void main() {
    vec2 uv = applyFisheye(vUv, uFisheye);

    // Match active studio theme if any extreme UV falls outside bounds
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
      gl_FragColor = vec4(uHazeColor, 1.0);
      return;
    }

    vec4 centerColor = texture2D(tColor, uv);
    float centerDepthSample = texture2D(tDepth, uv).r;
    float centerDepth = linearizeDepth(centerDepthSample);
    bool isSky = centerDepthSample >= 0.9999;

    // Circle of Confusion based on distance from focal plane
    float distFromFocus = isSky ? (uFocusRange * 2.5) : abs(centerDepth - uFocusDistance);
    float coc = clamp((distFromFocus - uFocusRange * 0.12) / max(0.05, uFocusRange), 0.0, 1.0);
    float blurPx = coc * uBlurStrength * 14.0;

    vec4 finalColor = centerColor;

    if (blurPx > 0.35) {
      vec2 texel = 1.0 / uResolution;
      vec4 accum = centerColor;
      float weightSum = 1.0;

      // 2-ring golden-angle circular bokeh kernel (20 taps) for smooth macro lens blur
      const int TAPS = 20;
      const float GOLDEN_ANGLE = 2.39996323;
      for (int i = 1; i <= TAPS; i++) {
        float fi = float(i);
        float radius = sqrt(fi / float(TAPS)) * blurPx;
        float angle = fi * GOLDEN_ANGLE;
        vec2 offset = vec2(cos(angle), sin(angle)) * radius * texel;
        vec2 sampleUv = clamp(uv + offset, vec2(0.001), vec2(0.999));

        float sDepthSample = texture2D(tDepth, sampleUv).r;
        float sDepth = linearizeDepth(sDepthSample);
        float sDist = sDepthSample >= 0.9999 ? (uFocusRange * 2.5) : abs(sDepth - uFocusDistance);
        float sCoc = clamp((sDist - uFocusRange * 0.12) / max(0.05, uFocusRange), 0.0, 1.0);

        // Foreground bleed weight prevents sharp foreground bleeding onto blurred background incorrectly
        float w = (sDepth < centerDepth) ? max(sCoc, 0.25) : 1.0;
        accum += texture2D(tColor, sampleUv) * w;
        weightSum += w;
      }
      finalColor = accum / weightSum;
    }

    // Atmospheric Scale Haze (aerial perspective makes giants feel massive)
    if (uHazeStrength > 0.001 && !isSky) {
      float hazeFactor = clamp((centerDepth - 0.8) / 8.0, 0.0, 1.0) * uHazeStrength * 0.68;
      finalColor.rgb = mix(finalColor.rgb, uHazeColor, hazeFactor);
    }

    // Subtle macro lens edge vignette when Fisheye or heavy DoF is active
    if (uFisheye > 0.05 || uBlurStrength > 0.15) {
      float dEdge = length(vUv - 0.5);
      float vig = smoothstep(0.45, 0.88, dEdge) * (0.12 * uBlurStrength + 0.22 * uFisheye);
      finalColor.rgb *= (1.0 - vig);
    }

    gl_FragColor = finalColor;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class MacroLensPass {
  constructor(width, height) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);

    this.renderTarget = this._createTarget(this.width, this.height);

    this.postScene = new THREE.Scene();
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: this.renderTarget.texture },
        tDepth: { value: this.renderTarget.depthTexture },
        uResolution: { value: new THREE.Vector2(this.width, this.height) },
        uNear: { value: 0.02 },
        uFar: { value: 120.0 },
        uFocusDistance: { value: 1.5 },
        uFocusRange: { value: 1.4 },
        uBlurStrength: { value: 0.0 },
        uFisheye: { value: 0.0 },
        uHazeStrength: { value: 0.0 },
        uHazeColor: { value: new THREE.Color(0x1f2633) },
      },
      vertexShader: MACRO_VERT,
      fragmentShader: MACRO_FRAG,
      depthWrite: false,
      depthTest: false,
      toneMapped: true,
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.postScene.add(quad);
  }

  _createTarget(w, h) {
    const depthTexture = new THREE.DepthTexture(w, h);
    depthTexture.format = THREE.DepthFormat;
    depthTexture.type = THREE.UnsignedIntType;
    return new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthTexture,
    });
  }

  setSize(w, h) {
    const rw = Math.max(1, Math.round(w));
    const rh = Math.max(1, Math.round(h));
    if (rw === this.width && rh === this.height) return;
    this.width = rw;
    this.height = rh;
    this.renderTarget.dispose();
    this.renderTarget = this._createTarget(rw, rh);
    this.material.uniforms.tColor.value = this.renderTarget.texture;
    this.material.uniforms.tDepth.value = this.renderTarget.depthTexture;
    this.material.uniforms.uResolution.value.set(rw, rh);
  }

  isEffectActive(settings) {
    const blurActive = settings.blurEnabled !== false && settings.macroBlur > 0.01;
    return (
      !settings.depthPreview &&
      (blurActive ||
        settings.fisheyeStrength > 0.01 ||
        settings.scaleHaze > 0.01)
    );
  }

  updateUniforms(camera, settings) {
    const u = this.material.uniforms;
    u.uNear.value = camera.near;
    u.uFar.value = camera.far;
    u.uFocusDistance.value = settings.focusDistance;
    u.uFocusRange.value = settings.focusRange;
    u.uBlurStrength.value = settings.blurEnabled !== false ? settings.macroBlur : 0.0;
    u.uFisheye.value = settings.fisheyeStrength;
    u.uHazeStrength.value = settings.scaleHaze;
    u.uHazeColor.value.setHex(settings.theme === 'light' ? 0xdbe4f0 : 0x1e2532);
  }

  render(renderer, scene, camera, settings, outputTarget = null) {
    this.updateUniforms(camera, settings);
    renderer.setRenderTarget(this.renderTarget);
    renderer.clear(true, true, true);
    renderer.render(scene, camera);

    renderer.setRenderTarget(outputTarget);
    renderer.render(this.postScene, this.postCamera);
  }

  dispose() {
    this.renderTarget.dispose();
    this.material.dispose();
  }
}
