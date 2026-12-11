/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type GraphicsQualityPreference = 'auto' | 'high' | 'medium' | 'low';
export type GraphicsQualityLevel = 'high' | 'medium' | 'low';
export type DevicePerformanceTier = 'high' | 'mid' | 'low';

export interface DeviceEnvironmentProbe {
  isMobile: boolean;
  hardwareConcurrency: number;
  deviceMemoryGb?: number;
  saveData: boolean;
  prefersReducedMotion: boolean;
  viewportWidth: number;
  viewportHeight: number;
  devicePixelRatio: number;
}

export interface QualityProfile {
  level: GraphicsQualityLevel;
  targetFps: number;
  fpsLimit: number; // 0 = browser RAF native, >0 = Phaser TimeStep cap
  waterAnimationMode: 'full' | 'reduced' | 'minimal';
  waterReflectionsEnabled: boolean;
  dynamicLightMode: 'full' | 'reduced' | 'static';
  lightUpdateIntervalMs: number;
  shadowMode: 'full' | 'essential' | 'minimal';
  rainMaxDrops: number;
  rainMaxSplashes: number;
  wildlifeScale: number;
  jumpingFishMax: number;
  ambientParticlesEnabled: boolean;
  cropParticleCap: number;
  toolParticleCap: number;
  swayMode: 'full' | 'throttled' | 'off';
  cullingPadPx: number;
  cullIntervalMs: number;
  networkMoveIntervalMs: number;
}

export interface SceneRenderMetrics {
  activeRenderedObjects: number;
  visibleObjects: number;
  activeParticles: number;
}

export interface PerformanceDiagnosticsSnapshot {
  currentFps: number;
  avgFps: number;
  frameTimeMs: number;
  workTimeMs: number;
  activeRenderedObjects: number;
  visibleObjects: number;
  activeParticles: number;
  graphicsQuality: GraphicsQualityLevel;
  qualityPreference: GraphicsQualityPreference;
  devicePerformanceState: DevicePerformanceTier;
  isMobileDevice: boolean;
  isBackgroundPaused: boolean;
  targetFps: number;
  fpsLimit: number;
}

export const GRAPHICS_QUALITY_STORAGE_KEY = 'random_city_graphics_quality_v1';

export function normalizeGraphicsQualityPreference(raw: unknown): GraphicsQualityPreference {
  if (raw === 'high' || raw === 'medium' || raw === 'low' || raw === 'auto') {
    return raw;
  }
  return 'auto';
}

export function loadSavedGraphicsQualityPreference(): GraphicsQualityPreference {
  if (typeof window === 'undefined' || !window.localStorage) {
    return 'auto';
  }
  try {
    return normalizeGraphicsQualityPreference(
      window.localStorage.getItem(GRAPHICS_QUALITY_STORAGE_KEY)
    );
  } catch {
    return 'auto';
  }
}

export function saveGraphicsQualityPreference(pref: GraphicsQualityPreference): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(GRAPHICS_QUALITY_STORAGE_KEY, normalizeGraphicsQualityPreference(pref));
  } catch {
    // Ignore storage quota errors
  }
}

export function probeDeviceEnvironment(): DeviceEnvironmentProbe {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isMobile: false,
      hardwareConcurrency: 8,
      deviceMemoryGb: 8,
      saveData: false,
      prefersReducedMotion: false,
      viewportWidth: 1280,
      viewportHeight: 720,
      devicePixelRatio: 1,
    };
  }

  const ua = navigator.userAgent || '';
  const hasTouch =
    (typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 0) ||
    'ontouchstart' in window;
  const coarsePointer =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false;
  const mobileUa = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 720;
  const isMobile = Boolean(mobileUa || (coarsePointer && hasTouch && Math.min(vw, vh) < 960));

  const navAny = navigator as any;
  const hardwareConcurrency =
    typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency > 0
      ? navigator.hardwareConcurrency
      : isMobile
      ? 4
      : 8;
  const deviceMemoryGb =
    typeof navAny.deviceMemory === 'number' && navAny.deviceMemory > 0
      ? navAny.deviceMemory
      : undefined;
  const saveData = Boolean(navAny.connection?.saveData);
  const prefersReducedMotion =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;

  return {
    isMobile,
    hardwareConcurrency,
    deviceMemoryGb,
    saveData,
    prefersReducedMotion,
    viewportWidth: vw,
    viewportHeight: vh,
    devicePixelRatio: typeof window.devicePixelRatio === 'number' ? window.devicePixelRatio : 1,
  };
}

export function detectDevicePerformanceBaseline(probe: DeviceEnvironmentProbe): {
  tier: DevicePerformanceTier;
  initialAutoQuality: GraphicsQualityLevel;
} {
  // Desktop always retains full Cozy Nature fidelity unless the player lowers it or sustained FPS collapses
  if (!probe.isMobile) {
    return {
      tier: 'high',
      initialAutoQuality: 'high',
    };
  }

  const lowMem = probe.deviceMemoryGb !== undefined && probe.deviceMemoryGb <= 2.5;
  const midMem = probe.deviceMemoryGb !== undefined && probe.deviceMemoryGb <= 4;

  if (probe.saveData || probe.prefersReducedMotion || probe.hardwareConcurrency <= 3 || lowMem) {
    return {
      tier: 'low',
      initialAutoQuality: 'low',
    };
  }

  if (probe.hardwareConcurrency >= 8 && (probe.deviceMemoryGb === undefined || probe.deviceMemoryGb >= 6)) {
    return {
      tier: 'high',
      initialAutoQuality: 'high',
    };
  }

  if (probe.hardwareConcurrency <= 6 || midMem) {
    return {
      tier: 'mid',
      initialAutoQuality: 'medium',
    };
  }

  return {
    tier: 'mid',
    initialAutoQuality: 'medium',
  };
}

export function buildQualityProfile(
  level: GraphicsQualityLevel,
  isMobile: boolean
): QualityProfile {
  if (level === 'high') {
    return {
      level: 'high',
      targetFps: 60,
      // On mobile 90Hz/120Hz panels, cap at 60 FPS so thermals & battery stay healthy
      fpsLimit: isMobile ? 60 : 0,
      waterAnimationMode: 'full',
      waterReflectionsEnabled: true,
      dynamicLightMode: 'full',
      lightUpdateIntervalMs: 0,
      shadowMode: 'full',
      rainMaxDrops: 46,
      rainMaxSplashes: 18,
      wildlifeScale: 1,
      jumpingFishMax: 2,
      ambientParticlesEnabled: true,
      cropParticleCap: 8,
      toolParticleCap: 4,
      swayMode: 'full',
      cullingPadPx: 200,
      cullIntervalMs: 65,
      networkMoveIntervalMs: isMobile ? 110 : 90,
    };
  }

  if (level === 'medium') {
    return {
      level: 'medium',
      targetFps: isMobile ? 45 : 60,
      fpsLimit: isMobile ? 45 : 60,
      waterAnimationMode: 'reduced',
      waterReflectionsEnabled: false,
      dynamicLightMode: 'reduced',
      lightUpdateIntervalMs: 120,
      shadowMode: 'essential',
      rainMaxDrops: 26,
      rainMaxSplashes: 9,
      wildlifeScale: 0.55,
      jumpingFishMax: 1,
      ambientParticlesEnabled: true,
      cropParticleCap: 5,
      toolParticleCap: 3,
      swayMode: 'throttled',
      cullingPadPx: 155,
      cullIntervalMs: 90,
      networkMoveIntervalMs: isMobile ? 125 : 100,
    };
  }

  return {
    level: 'low',
    targetFps: 30,
    fpsLimit: 30,
    waterAnimationMode: 'minimal',
    waterReflectionsEnabled: false,
    dynamicLightMode: 'static',
    lightUpdateIntervalMs: 360,
    shadowMode: 'minimal',
    rainMaxDrops: 12,
    rainMaxSplashes: 4,
    wildlifeScale: 0.28,
    jumpingFishMax: 0,
    ambientParticlesEnabled: false,
    cropParticleCap: 2,
    toolParticleCap: 2,
    swayMode: 'off',
    cullingPadPx: 120,
    cullIntervalMs: 120,
    networkMoveIntervalMs: 145,
  };
}

export class AdaptiveGraphicsController {
  private probe: DeviceEnvironmentProbe;
  private baselineTier: DevicePerformanceTier;
  private baselineQuality: GraphicsQualityLevel;
  private preference: GraphicsQualityPreference;
  private activeQuality: GraphicsQualityLevel;
  private profile: QualityProfile;

  private avgFps = 60;
  private currentFps = 60;
  private frameTimeMs = 16.67;
  private workTimeMs = 0;

  private lowFpsAccumMs = 0;
  private highHeadroomAccumMs = 0;
  private lastQualitySwitchAt = -Infinity;
  private warmupUntilMs = 0;
  private isBackgroundPaused = false;

  private metrics: SceneRenderMetrics = {
    activeRenderedObjects: 0,
    visibleObjects: 0,
    activeParticles: 0,
  };

  private listeners = new Set<(profile: QualityProfile, pref: GraphicsQualityPreference) => void>();

  // Hysteresis & cooldown thresholds so quality never flip-flops rapidly
  public static readonly SWITCH_COOLDOWN_MS = 10_000;
  public static readonly DOWNGRADE_HOLD_MS = 4_500;
  public static readonly UPGRADE_HOLD_MS = 12_000;
  public static readonly RESUME_WARMUP_MS = 2_500;

  constructor(
    probe: DeviceEnvironmentProbe = probeDeviceEnvironment(),
    initialPreference?: GraphicsQualityPreference
  ) {
    this.probe = probe;
    const baseline = detectDevicePerformanceBaseline(probe);
    this.baselineTier = baseline.tier;
    this.baselineQuality = baseline.initialAutoQuality;
    this.preference =
      initialPreference !== undefined
        ? normalizeGraphicsQualityPreference(initialPreference)
        : loadSavedGraphicsQualityPreference();
    this.activeQuality =
      this.preference === 'auto' ? this.baselineQuality : this.preference;
    this.profile = buildQualityProfile(this.activeQuality, this.probe.isMobile);
    this.avgFps = this.profile.targetFps;
    this.currentFps = this.profile.targetFps;
    this.frameTimeMs = 1000 / Math.max(1, this.profile.targetFps);
  }

  public getPreference(): GraphicsQualityPreference {
    return this.preference;
  }

  public getActiveLevel(): GraphicsQualityLevel {
    return this.activeQuality;
  }

  public getBaselineTier(): DevicePerformanceTier {
    return this.baselineTier;
  }

  public getProfile(): QualityProfile {
    return this.profile;
  }

  public isMobileDevice(): boolean {
    return this.probe.isMobile;
  }

  public isPausedInBackground(): boolean {
    return this.isBackgroundPaused;
  }

  public setPreference(pref: GraphicsQualityPreference, nowMs = Date.now(), persist = true): QualityProfile {
    const clean = normalizeGraphicsQualityPreference(pref);
    this.preference = clean;
    if (persist) {
      saveGraphicsQualityPreference(clean);
    }

    const nextLevel = clean === 'auto' ? this.baselineQuality : clean;
    const changed = nextLevel !== this.activeQuality;
    this.activeQuality = nextLevel;
    this.profile = buildQualityProfile(nextLevel, this.probe.isMobile);
    this.lowFpsAccumMs = 0;
    this.highHeadroomAccumMs = 0;
    this.lastQualitySwitchAt = nowMs;
    this.warmupUntilMs = nowMs + AdaptiveGraphicsController.RESUME_WARMUP_MS;

    if (changed) {
      this.emitChange();
    } else {
      // Still notify listeners so UI preference badge stays synced
      this.emitChange();
    }
    return this.profile;
  }

  public setBackgroundPaused(paused: boolean, nowMs = Date.now()): void {
    if (this.isBackgroundPaused === paused) return;
    this.isBackgroundPaused = paused;
    this.lowFpsAccumMs = 0;
    this.highHeadroomAccumMs = 0;
    if (!paused) {
      // Prevent stale delta spike immediately after tab foreground resume
      this.warmupUntilMs = nowMs + AdaptiveGraphicsController.RESUME_WARMUP_MS;
    }
  }

  public updateSceneMetrics(metrics: Partial<SceneRenderMetrics>): void {
    if (typeof metrics.activeRenderedObjects === 'number') {
      this.metrics.activeRenderedObjects = Math.max(0, Math.round(metrics.activeRenderedObjects));
    }
    if (typeof metrics.visibleObjects === 'number') {
      this.metrics.visibleObjects = Math.max(0, Math.round(metrics.visibleObjects));
    }
    if (typeof metrics.activeParticles === 'number') {
      this.metrics.activeParticles = Math.max(0, Math.round(metrics.activeParticles));
    }
  }

  public recordFrameSample(
    rawDeltaMs: number,
    workDurationMs = 0,
    nowMs = Date.now()
  ): GraphicsQualityLevel {
    if (this.isBackgroundPaused) {
      return this.activeQuality;
    }
    if (!Number.isFinite(rawDeltaMs) || rawDeltaMs <= 0 || rawDeltaMs > 500) {
      return this.activeQuality;
    }

    const instFps = Math.min(120, Math.max(1, 1000 / rawDeltaMs));
    this.currentFps = Math.round(instFps * 10) / 10;
    this.frameTimeMs = Math.round((this.frameTimeMs * 0.85 + rawDeltaMs * 0.15) * 100) / 100;
    this.avgFps = Math.round((this.avgFps * 0.88 + instFps * 0.12) * 10) / 10;
    if (Number.isFinite(workDurationMs) && workDurationMs >= 0) {
      this.workTimeMs = Math.round((this.workTimeMs * 0.85 + workDurationMs * 0.15) * 100) / 100;
    }

    if (this.preference !== 'auto' || nowMs < this.warmupUntilMs) {
      return this.activeQuality;
    }

    const sinceSwitch = nowMs - this.lastQualitySwitchAt;
    if (sinceSwitch < AdaptiveGraphicsController.SWITCH_COOLDOWN_MS) {
      return this.activeQuality;
    }

    const clampedDtMs = Math.min(100, rawDeltaMs);
    const downgradeThreshold =
      this.activeQuality === 'high'
        ? 45
        : this.profile.targetFps <= 32
        ? 23
        : 31;

    if (this.avgFps < downgradeThreshold) {
      this.lowFpsAccumMs += clampedDtMs;
      this.highHeadroomAccumMs = 0;

      if (this.lowFpsAccumMs >= AdaptiveGraphicsController.DOWNGRADE_HOLD_MS) {
        const nextLevel: GraphicsQualityLevel =
          this.activeQuality === 'high' ? 'medium' : 'low';
        if (nextLevel !== this.activeQuality) {
          this.applyAutoQualityLevel(nextLevel, nowMs);
        }
      }
      return this.activeQuality;
    }

    this.lowFpsAccumMs = Math.max(0, this.lowFpsAccumMs - clampedDtMs * 0.5);

    // Upgrade only when FPS meets target AND frame CPU/render work has clear headroom
    const canUpgradeToHigh =
      this.activeQuality === 'medium' &&
      this.baselineTier !== 'low' &&
      this.avgFps >= this.profile.targetFps * 0.94 &&
      this.workTimeMs <= 9.5;
    const canUpgradeToMedium =
      this.activeQuality === 'low' &&
      this.baselineTier !== 'low' &&
      this.avgFps >= 28 &&
      this.workTimeMs <= 8.0;

    if (canUpgradeToHigh || canUpgradeToMedium) {
      this.highHeadroomAccumMs += clampedDtMs;
      if (this.highHeadroomAccumMs >= AdaptiveGraphicsController.UPGRADE_HOLD_MS) {
        const nextLevel: GraphicsQualityLevel =
          this.activeQuality === 'low' ? 'medium' : 'high';
        this.applyAutoQualityLevel(nextLevel, nowMs);
      }
    } else {
      this.highHeadroomAccumMs = Math.max(0, this.highHeadroomAccumMs - clampedDtMs * 0.5);
    }

    return this.activeQuality;
  }

  private applyAutoQualityLevel(nextLevel: GraphicsQualityLevel, nowMs: number): void {
    this.activeQuality = nextLevel;
    this.profile = buildQualityProfile(nextLevel, this.probe.isMobile);
    this.lowFpsAccumMs = 0;
    this.highHeadroomAccumMs = 0;
    this.lastQualitySwitchAt = nowMs;
    this.warmupUntilMs = nowMs + AdaptiveGraphicsController.RESUME_WARMUP_MS;
    this.emitChange();
  }

  public subscribe(
    listener: (profile: QualityProfile, pref: GraphicsQualityPreference) => void
  ): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitChange(): void {
    for (const listener of this.listeners) {
      listener(this.profile, this.preference);
    }
  }

  public getDiagnosticsSnapshot(): PerformanceDiagnosticsSnapshot {
    return {
      currentFps: this.currentFps,
      avgFps: this.avgFps,
      frameTimeMs: this.frameTimeMs,
      workTimeMs: this.workTimeMs,
      activeRenderedObjects: this.metrics.activeRenderedObjects,
      visibleObjects: this.metrics.visibleObjects,
      activeParticles: this.metrics.activeParticles,
      graphicsQuality: this.activeQuality,
      qualityPreference: this.preference,
      devicePerformanceState: this.baselineTier,
      isMobileDevice: this.probe.isMobile,
      isBackgroundPaused: this.isBackgroundPaused,
      targetFps: this.profile.targetFps,
      fpsLimit: this.profile.fpsLimit,
    };
  }
}

export function isPointInPaddedView(
  wx: number,
  wy: number,
  viewLeft: number,
  viewTop: number,
  viewRight: number,
  viewBottom: number,
  padPx: number
): boolean {
  return (
    wx >= viewLeft - padPx &&
    wx <= viewRight + padPx &&
    wy >= viewTop - padPx &&
    wy <= viewBottom + padPx
  );
}

export function isDevDiagnosticsEnabled(): boolean {
  try {
    return Boolean((import.meta as any).env?.DEV);
  } catch {
    return false;
  }
}
