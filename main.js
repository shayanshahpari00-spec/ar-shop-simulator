// AR Shop Simulator - Main Game Loop & Orchestrator
(() => {
  let gameState = null;
  let isRunning = false;
  let isPaused = false;
  let lastTime = 0;
  let autoSaveTimer = 0;

  async function bootstrap() {
    const canvas = document.getElementById('game-canvas');
    Scene3D.init(canvas);
    MotionTracker.init();
    await CameraARManager.checkWebXR();

    const saved = await StorageManager.loadGame();
    const btnContinue = document.getElementById('btn-continue-game');
    if (saved && saved.money !== undefined) {
      btnContinue.disabled = false;
    }

    bindMenuEvents(saved);
    bindGameEvents(canvas);
    requestAnimationFrame(gameLoop);
  }

  function vibrate(ms) {
    if (SoundEngine.isEnabled() && navigator.vibrate) {
      try { navigator.vibrate(ms); } catch (e) {}
    }
  }

  function bindMenuEvents(savedData) {
    document.getElementById('btn-start-new').addEventListener('click', async () => {
      SoundEngine.click();
      vibrate(20);
      gameState = EconomyManager.createInitialState();
      CustomerManager.clearAll();
      MotionTracker.resetPlayerPos();
      await startGameplaySession();
    });

    document.getElementById('btn-continue-game').addEventListener('click', async () => {
      SoundEngine.click();
      vibrate(20);
      const latestSave = (await StorageManager.loadGame()) || savedData;
      if (!latestSave) return;
      gameState = latestSave;
      CustomerManager.clearAll();
      MotionTracker.resetPlayerPos();
      await startGameplaySession();
      UIManager.showToast('بازی ذخیره شده بارگذاری شد.', 'success');
    });

    document.getElementById('btn-open-settings').addEventListener('click', () => {
      SoundEngine.click();
      document.getElementById('modal-settings').classList.remove('hidden');
    });

    document.getElementById('btn-open-guide').addEventListener('click', () => {
      SoundEngine.click();
      document.getElementById('modal-guide').classList.remove('hidden');
    });

    document.getElementById('btn-save-settings').addEventListener('click', () => {
      SoundEngine.click();
      const quality = document.getElementById('select-quality').value;
      const soundOn = document.getElementById('check-sound').checked;
      const motionOn = document.getElementById('check-motion').checked;
      Scene3D.applyQualitySettings(quality);
      SoundEngine.setEnabled(soundOn);
      MotionTracker.setEnabled(motionOn);
      document.getElementById('modal-settings').classList.add('hidden');
      UIManager.showToast('تنظیمات با موفقیت اعمال شد.', 'success');
    });

    document.querySelectorAll('.close-modal').forEach((btn) => {
      btn.addEventListener('click', () => {
        SoundEngine.click();
        document.getElementById(btn.dataset.close).classList.add('hidden');
      });
    });
  }

  async function startGameplaySession() {
    document.getElementById('main-menu').classList.remove('active');
    document.getElementById('main-menu').classList.add('hidden');

    Scene3D.buildStoreEnvironment(gameState.upgrades.expand_store || 1);
    Scene3D.syncProductsOnShelves(gameState.inventory);

    const camPref = document.getElementById('select-cam-pref').value;
    if (camPref === 'ar') {
      const camRes = await CameraARManager.startCamera();
      if (!camRes.ok) {
        UIManager.showToast(camRes.reason, 'warn');
        document.getElementById('ar-mode-badge').textContent = 'حالت محیط سه‌بعدی جایگزین (بدون دوربین)';
      } else {
        document.getElementById('ar-mode-badge').textContent = 'دوربین زنده گوشی فعال است (AR)';
      }
    } else {
      CameraARManager.stopCamera();
      document.getElementById('ar-mode-badge').textContent = 'حالت محیط سه‌بعدی کامل';
    }

    document.getElementById('ar-placement-overlay').classList.remove('hidden');
    isRunning = true;
    isPaused = false;
    UIManager.updateHUD(gameState);
  }

  function finishPlacement(normX = 0, normY = 0) {
    SoundEngine.success();
    vibrate(35);
    Scene3D.placeStoreAtScreenPoint(normX, normY);
    document.getElementById('ar-placement-overlay').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    UIManager.showToast('فروشگاه نصب شد! هنگام راه رفتن در محیط، در مپ جابه‌جا می‌شوید.', 'success');
  }

  function bindGameEvents(canvas) {
    document.getElementById('btn-place-center').addEventListener('click', () => finishPlacement(0, 0));

    document.getElementById('btn-toggle-cam-mode').addEventListener('click', async () => {
      SoundEngine.click();
      const res = await CameraARManager.toggleCamera();
      document.getElementById('ar-mode-badge').textContent = res.active
        ? 'دوربین زنده گوشی فعال است (AR)'
        : 'حالت محیط سه‌بعدی جایگزین (بدون دوربین)';
    });

    canvas.addEventListener('click', (e) => {
      const placementOverlay = document.getElementById('ar-placement-overlay');
      if (!placementOverlay.classList.contains('hidden')) {
        const nx = (e.clientX / window.innerWidth) * 2 - 1;
        const ny = (e.clientY / window.innerHeight) * 2 - 1;
        finishPlacement(nx, ny);
      }
    });

    document.getElementById('btn-admit-customer').addEventListener('click', () => {
      const c = CustomerManager.getScreeningCustomer();
      if (!c) return;
      SoundEngine.click();
      vibrate(25);
      CustomerManager.admitCustomer(c.id);
      UIManager.updateContextualPanels(gameState);
    });

    document.getElementById('btn-deny-customer').addEventListener('click', () => {
      const c = CustomerManager.getScreeningCustomer();
      if (!c) return;
      CustomerManager.denyCustomer(c.id);
      if (!c.archetype.isSafe) {
        SoundEngine.success();
        vibrate([20, 30, 20]);
        gameState.reputation = Math.min(100, gameState.reputation + 3);
        UIManager.showToast('آفرین! از ورود فرد اخلال‌گر جلوگیری شد (+۳ اعتبار)', 'success');
      } else {
        SoundEngine.deny();
        vibrate(50);
        gameState.reputation = Math.max(0, gameState.reputation - 2);
        UIManager.showToast('مشتری واقعی را رد کردید (-۲ اعتبار)', 'warn');
      }
      persistAndRefresh();
    });

    document.getElementById('btn-process-checkout').addEventListener('click', () => {
      const c = CustomerManager.getCheckoutCustomer();
      if (!c) return;
      const res = EconomyManager.processSale(gameState, c);
      if (res.ok) {
        SoundEngine.cash();
        vibrate(40);
        UIManager.showToast(res.msg, 'success');
        Scene3D.syncProductsOnShelves(gameState.inventory);
      } else {
        SoundEngine.deny();
        vibrate(50);
        UIManager.showToast(res.msg, 'error');
      }
      CustomerManager.completeCheckout(c.id);
      persistAndRefresh();
    });

    document.getElementById('btn-nav-inventory').addEventListener('click', () => {
      SoundEngine.click();
      UIManager.renderInventoryModal(gameState, persistAndRefresh);
      document.getElementById('modal-inventory').classList.remove('hidden');
    });

    document.getElementById('btn-nav-manage').addEventListener('click', () => {
      SoundEngine.click();
      UIManager.renderManageModal(gameState, persistAndRefresh);
      document.getElementById('modal-manage').classList.remove('hidden');
    });

    document.getElementById('btn-nav-nextday').addEventListener('click', () => {
      SoundEngine.click();
      const summary = EconomyManager.advanceDay(gameState);
      UIManager.showToast(
        `روز ${summary.day} آغاز شد | اجاره پرداختی: ${EconomyManager.formatMoney(summary.rentPaid)}`,
        'info'
      );
      persistAndRefresh();
    });

    document.getElementById('btn-hud-camera').addEventListener('click', async () => {
      SoundEngine.click();
      const res = await CameraARManager.toggleCamera();
      UIManager.showToast(res.active ? 'دوربین AR روشن شد' : 'دوربین خاموش شد (حالت مجازی)', 'info');
    });

    document.getElementById('btn-hud-reposition').addEventListener('click', () => {
      SoundEngine.click();
      document.getElementById('hud').classList.add('hidden');
      document.getElementById('ar-placement-overlay').classList.remove('hidden');
    });

    document.getElementById('btn-hud-sound').addEventListener('click', (e) => {
      const next = !SoundEngine.isEnabled();
      SoundEngine.setEnabled(next);
      e.currentTarget.textContent = next ? '🔊' : '🔇';
    });

    document.getElementById('btn-hud-pause').addEventListener('click', () => {
      SoundEngine.click();
      isPaused = true;
      document.getElementById('modal-pause').classList.remove('hidden');
    });

    document.getElementById('btn-resume-game').addEventListener('click', () => {
      SoundEngine.click();
      isPaused = false;
      document.getElementById('modal-pause').classList.add('hidden');
    });

    document.getElementById('btn-pause-save').addEventListener('click', async () => {
      SoundEngine.success();
      await StorageManager.saveGame(gameState);
      UIManager.showToast('پیشرفت بازی در حافظه مرورگر ذخیره شد.', 'success');
    });

    document.getElementById('btn-pause-settings').addEventListener('click', () => {
      SoundEngine.click();
      document.getElementById('modal-settings').classList.remove('hidden');
    });

    document.getElementById('btn-exit-menu').addEventListener('click', async () => {
      SoundEngine.click();
      await StorageManager.saveGame(gameState);
      isRunning = false;
      isPaused = false;
      CameraARManager.stopCamera();
      document.getElementById('modal-pause').classList.add('hidden');
      document.getElementById('hud').classList.add('hidden');
      document.getElementById('main-menu').classList.remove('hidden');
      document.getElementById('main-menu').classList.add('active');
      document.getElementById('btn-continue-game').disabled = false;
    });
  }

  function persistAndRefresh() {
    if (!gameState) return;
    UIManager.updateHUD(gameState);
    UIManager.updateContextualPanels(gameState);
    StorageManager.saveGame(gameState);
  }

  function gameLoop(timestamp) {
    const dt = Math.min(0.05, (timestamp - lastTime) / 1000 || 0.016);
    lastTime = timestamp;

    const videoEl = document.getElementById('camera-feed');
    const envInfo = MotionTracker.update(dt, videoEl, CameraARManager.isActive());
    const playerState = MotionTracker.getPlayerPos();

    if (isRunning && !isPaused && gameState && Scene3D.isPlaced()) {
      document.getElementById('env-status-text').textContent = envInfo.status;
      document.getElementById('player-pos-text').textContent =
        `موقعیت در مپ: (${playerState.x.toFixed(1)}m, ${playerState.z.toFixed(1)}m)`;

      CustomerManager.update(dt, gameState, {
        onCustomerNeedScreening: (c) => {
          SoundEngine.alert();
          vibrate(30);
          UIManager.updateContextualPanels(gameState);
        },
        onTroublemakerIncident: (c) => {
          SoundEngine.deny();
          vibrate(60);
          gameState.reputation = Math.max(0, gameState.reputation - 6);
          gameState.satisfaction = Math.max(0, gameState.satisfaction - 5);
          UIManager.showToast(`${c.name} نظم فروشگاه را به هم زد! (-۶ اعتبار)`, 'error');
          persistAndRefresh();
        },
        onNoStock: (c) => {
          gameState.satisfaction = Math.max(0, gameState.satisfaction - 2);
          UIManager.showToast(`${c.name} دنبال ${c.desiredProduct.name} بود اما موجودی نداشتید.`, 'warn');
          persistAndRefresh();
        },
        onPriceTooHigh: (c) => {
          UIManager.showToast(`${c.name} قیمت ${c.desiredProduct.name} را گران دانست و رفت.`, 'warn');
        },
        onCustomerAtCheckout: (c) => {
          SoundEngine.click();
          UIManager.updateContextualPanels(gameState);
        }
      });

      UIManager.updateHUD(gameState);
      UIManager.updateContextualPanels(gameState);

      autoSaveTimer += dt;
      if (autoSaveTimer >= 15) {
        autoSaveTimer = 0;
        StorageManager.saveGame(gameState);
      }
    }

    Scene3D.render(playerState);
    requestAnimationFrame(gameLoop);
  }

  window.addEventListener('DOMContentLoaded', bootstrap);
})();
