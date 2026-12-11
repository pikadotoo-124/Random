/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  AdaptiveGraphicsController,
  GRAPHICS_QUALITY_STORAGE_KEY,
  buildQualityProfile,
  detectDevicePerformanceBaseline,
  isPointInPaddedView,
  loadSavedGraphicsQualityPreference,
  saveGraphicsQualityPreference,
} from '../../src/game/performance/AdaptiveGraphicsSystem';
import { NetworkSystem } from '../../src/game/systems/NetworkSystem';
import { CURRENT_SAVE_VERSION, SaveSystem } from '../../src/game/systems/SaveSystem';

function installMockLocalStorage() {
  const store = new Map<string, string>();
  const prevWin = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  };
  return {
    store,
    restore: () => {
      (globalThis as { window?: unknown }).window = prevWin;
    },
  };
}

function testDeviceBaselineAndProfiles() {
  const desktop = detectDevicePerformanceBaseline({
    isMobile: false,
    hardwareConcurrency: 8,
    deviceMemoryGb: 16,
    saveData: false,
    prefersReducedMotion: false,
    viewportWidth: 1440,
    viewportHeight: 900,
    devicePixelRatio: 1,
  });
  assert.equal(desktop.tier, 'high');
  assert.equal(desktop.initialAutoQuality, 'high');

  const desktopHigh = buildQualityProfile('high', false);
  assert.equal(desktopHigh.targetFps, 60);
  assert.equal(desktopHigh.fpsLimit, 0);
  assert.equal(desktopHigh.waterReflectionsEnabled, true);
  assert.equal(desktopHigh.dynamicLightMode, 'full');
  assert.equal(desktopHigh.shadowMode, 'full');
  assert.equal(desktopHigh.swayMode, 'full');
  assert.equal(desktopHigh.ambientParticlesEnabled, true);

  const lowMobile = detectDevicePerformanceBaseline({
    isMobile: true,
    hardwareConcurrency: 2,
    deviceMemoryGb: 2,
    saveData: false,
    prefersReducedMotion: false,
    viewportWidth: 360,
    viewportHeight: 740,
    devicePixelRatio: 2,
  });
  assert.equal(lowMobile.tier, 'low');
  assert.equal(lowMobile.initialAutoQuality, 'low');

  const lowProfile = buildQualityProfile('low', true);
  assert.equal(lowProfile.targetFps, 30);
  assert.equal(lowProfile.fpsLimit, 30);
  assert.equal(lowProfile.waterReflectionsEnabled, false);
  assert.equal(lowProfile.dynamicLightMode, 'static');
  assert.equal(lowProfile.shadowMode, 'minimal');
  assert.equal(lowProfile.swayMode, 'off');
  assert.equal(lowProfile.ambientParticlesEnabled, false);
  assert.ok(lowProfile.rainMaxDrops < desktopHigh.rainMaxDrops);
  assert.ok(lowProfile.wildlifeScale < desktopHigh.wildlifeScale);

  const midMobile = detectDevicePerformanceBaseline({
    isMobile: true,
    hardwareConcurrency: 6,
    deviceMemoryGb: 4,
    saveData: false,
    prefersReducedMotion: false,
    viewportWidth: 390,
    viewportHeight: 844,
    devicePixelRatio: 3,
  });
  assert.equal(midMobile.tier, 'mid');
  assert.equal(midMobile.initialAutoQuality, 'medium');

  const midProfile = buildQualityProfile('medium', true);
  assert.equal(midProfile.targetFps, 45);
  assert.equal(midProfile.fpsLimit, 45);
  assert.equal(midProfile.dynamicLightMode, 'reduced');
  assert.equal(midProfile.shadowMode, 'essential');
  assert.equal(midProfile.swayMode, 'throttled');

  const highFlagshipMobile = detectDevicePerformanceBaseline({
    isMobile: true,
    hardwareConcurrency: 8,
    deviceMemoryGb: 8,
    saveData: false,
    prefersReducedMotion: false,
    viewportWidth: 412,
    viewportHeight: 915,
    devicePixelRatio: 2.5,
  });
  assert.equal(highFlagshipMobile.tier, 'high');
  assert.equal(highFlagshipMobile.initialAutoQuality, 'high');

  const saveDataMobile = detectDevicePerformanceBaseline({
    isMobile: true,
    hardwareConcurrency: 8,
    deviceMemoryGb: 8,
    saveData: true,
    prefersReducedMotion: false,
    viewportWidth: 412,
    viewportHeight: 915,
    devicePixelRatio: 2,
  });
  assert.equal(saveDataMobile.initialAutoQuality, 'low');
}

function testAdaptiveControllerHysteresisAndPersistence() {
  const mockStorage = installMockLocalStorage();
  try {
    saveGraphicsQualityPreference('medium');
    assert.equal(mockStorage.store.get(GRAPHICS_QUALITY_STORAGE_KEY), 'medium');
    assert.equal(loadSavedGraphicsQualityPreference(), 'medium');

    const ctrl = new AdaptiveGraphicsController(
      {
        isMobile: true,
        hardwareConcurrency: 6,
        deviceMemoryGb: 6,
        saveData: false,
        prefersReducedMotion: false,
        viewportWidth: 390,
        viewportHeight: 844,
        devicePixelRatio: 2,
      },
      'auto'
    );

    assert.equal(ctrl.getPreference(), 'auto');
    assert.equal(ctrl.getActiveLevel(), 'medium');

    // Manual override to high should stick even if FPS fluctuates
    let notifications = 0;
    const unsub = ctrl.subscribe(() => {
      notifications++;
    });

    ctrl.setPreference('high', 2000, true);
    assert.equal(notifications, 1);
    assert.equal(ctrl.getPreference(), 'high');
    assert.equal(ctrl.getActiveLevel(), 'high');
    assert.equal(loadSavedGraphicsQualityPreference(), 'high');

    // Manual high must NOT auto-downgrade
    for (let t = 5000; t <= 20000; t += 50) {
      ctrl.recordFrameSample(50, 14, t);
    }
    assert.equal(ctrl.getActiveLevel(), 'high');

    // Switch back to Auto -> starts at baseline (medium), test sustained FPS collapse downgrade -> low
    ctrl.setPreference('auto', 21000, true);
    assert.equal(ctrl.getActiveLevel(), 'medium');

    // Inside warmup/cooldown: transient spikes must NOT downgrade immediately
    for (let t = 21100; t <= 22000; t += 50) {
      ctrl.recordFrameSample(60, 15, t);
    }
    assert.equal(ctrl.getActiveLevel(), 'medium');

    // After cooldown + sustained low FPS (<31fps for >3200ms) -> downgrades smoothly to 'low'
    for (let t = 30000; t <= 36000; t += 50) {
      ctrl.recordFrameSample(55, 16, t); // ~18fps
    }
    assert.equal(ctrl.getActiveLevel(), 'low');

    // Background pause freezes recording & foreground resume ignores initial delta spike
    ctrl.setBackgroundPaused(true, 37000);
    assert.equal(ctrl.getDiagnosticsSnapshot().isBackgroundPaused, true);
    ctrl.recordFrameSample(250, 20, 38000);
    ctrl.setBackgroundPaused(false, 39000);
    assert.equal(ctrl.getDiagnosticsSnapshot().isBackgroundPaused, false);

    unsub();
  } finally {
    mockStorage.restore();
  }
}

function testViewportCullingMath() {
  // Camera view: [100..900] x [200..700], pad = 120 => visible range [-20..1020] x [80..820]
  assert.equal(isPointInPaddedView(500, 450, 100, 200, 900, 700, 120), true);
  assert.equal(isPointInPaddedView(-10, 450, 100, 200, 900, 700, 120), true);
  assert.equal(isPointInPaddedView(-21, 450, 100, 200, 900, 700, 120), false);
  assert.equal(isPointInPaddedView(500, 821, 100, 200, 900, 700, 120), false);
  assert.equal(isPointInPaddedView(1020, 820, 100, 200, 900, 700, 120), true);

  const worldSceneSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/game/scenes/WorldScene.ts'),
    'utf8'
  );
  assert.ok(worldSceneSrc.includes('updateViewportCulling('));
  assert.ok(worldSceneSrc.includes('spawnTransientParticle('));
  assert.ok(worldSceneSrc.includes('if (this.isAppHidden) return;'));
  assert.ok(worldSceneSrc.includes('hadLocalFishingDraw'));
  assert.ok(worldSceneSrc.includes('hadRemoteFishingDraw'));
  assert.ok(worldSceneSrc.includes('lastOverlayTintColor'));
}

function testNetworkEfficiencyAndForegroundSync() {
  const net = new NetworkSystem('random-city-main', 10);
  const sentMessages: Array<{ type: string; payload: any }> = [];
  (net as any).socket = {
    readyState: 1, // WebSocket.OPEN
    send: (raw: string) => {
      sentMessages.push(JSON.parse(raw));
    },
  };

  // Real clock advance via Date.now stub
  const realNow = Date.now;
  let fakeNow = 100000;
  Date.now = () => fakeNow;
  try {
    net.setMoveThrottleMs(140);

    // 1. First movement sends
    net.broadcastPosition(30, 30, 'down', true, 'idle');
    assert.equal(sentMessages.length, 1);

    // 2. Within 140ms throttle -> skipped
    fakeNow += 80;
    net.broadcastPosition(31, 30, 'down', true, 'idle');
    assert.equal(sentMessages.length, 1);

    // 3. Past 140ms with changed position -> sends
    fakeNow += 100;
    net.broadcastPosition(31.25, 30, 'down', true, 'idle');
    assert.equal(sentMessages.length, 2);

    // 4. Identical position/state within 1500ms -> deduplicated!
    fakeNow += 200;
    net.broadcastPosition(31.25, 30, 'down', true, 'idle');
    assert.equal(sentMessages.length, 2);

    // 5. Immediate action transition (gathering/fishing) is NEVER dropped
    net.broadcastActionState(31.25, 30, 'down', 'fishing');
    assert.equal(sentMessages.length, 3);
    assert.equal(sentMessages[2].payload.action, 'fishing');

    // 6. Background mode throttles idle movement without closing WebSocket
    net.setBackgroundMode(true);
    fakeNow += 300;
    net.broadcastPosition(32, 30, 'right', true, 'idle');
    assert.equal(sentMessages.length, 3); // skipped under 1000ms background cadence

    fakeNow += 800;
    net.broadcastPosition(32, 30, 'right', true, 'idle');
    assert.equal(sentMessages.length, 4);

    // 7. Foreground return immediately syncs current position without dropping connection
    net.setBackgroundMode(false);
    fakeNow += 50;
    net.ensureOnlineSyncOnForeground(32, 30, 'right');
    assert.equal(sentMessages.length, 5);
    assert.equal(sentMessages[4].type, 'c:player_move');

    // 8. Authoritative transactions (chat, gather, build, mailbox, voice) bypass movement throttle
    net.sendChatMessage('hello city');
    assert.equal(sentMessages.length, 6);
    assert.equal(sentMessages[5].type, 'c:chat');
  } finally {
    Date.now = realNow;
  }
}

function testVoiceCallAndSaveIsolationContracts() {
  assert.equal(CURRENT_SAVE_VERSION, 2);

  // Save V2 schema remains completely untouched by client graphics preferences
  const migrated = SaveSystem.migrateGameState(undefined, 'Tester', 'male');
  assert.equal(migrated.version, 2);
  assert.equal((migrated as any).graphicsQuality, undefined);

  // VoiceCallManager stays lazy (mic requested only inside WebRTC call start) & cleans up completely
  const voiceSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/game/voice/VoiceCallManager.ts'),
    'utf8'
  );
  assert.ok(voiceSrc.includes('navigator.mediaDevices.getUserMedia'));
  assert.ok(voiceSrc.includes('track.stop()'));
  assert.ok(voiceSrc.includes('pc.close()'));
  assert.ok(!voiceSrc.includes('visibilitychange'));

  // Normal player HUD components do not render FPS or telemetry indicators
  for (const hudFile of [
    'src/components/TopNavHUD.tsx',
    'src/components/MobileControls.tsx',
    'src/components/SettingsModal.tsx',
  ]) {
    const src = fs.readFileSync(path.resolve(process.cwd(), hudFile), 'utf8');
    assert.ok(!src.includes('currentFps'), `${hudFile} must not expose FPS counters`);
    assert.ok(!src.includes('__RANDOM_CITY_PERF__'), `${hudFile} must not expose dev perf hook`);
  }
}

async function main() {
  testDeviceBaselineAndProfiles();
  testAdaptiveControllerHysteresisAndPersistence();
  testViewportCullingMath();
  testNetworkEfficiencyAndForegroundSync();
  testVoiceCallAndSaveIsolationContracts();
  console.log('✅ Step 73 Mobile Performance Optimization & Adaptive Graphics tests passed.');
}

void main();
