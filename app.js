(() => {
  const scenes = Array.from(document.querySelectorAll('.scene'));
  const stage = document.getElementById('stage');
  const slashFlash = document.getElementById('slashFlash');
  const inkBurst = document.getElementById('inkBurst');
  const shurikenFly = document.getElementById('shurikenFly');
  const smokeOverlay = document.getElementById('smokeOverlay');

  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const soundBtn = document.getElementById('soundBtn');
  const bgmStartPill = document.getElementById('bgmStartPill');
  const notesBtn = document.getElementById('notesBtn');
  const fsBtn = document.getElementById('fsBtn');
  const hudDots = document.getElementById('hudDots');
  const hudCounter = document.getElementById('hudCounter');
  const notesBar = document.getElementById('notesBar');
  const notesText = document.getElementById('notesText');

  const audio = window.ninjaAudio;

  let currentScene = 0;
  let currentStep = 0;

  scenes.forEach((_, idx) => {
    const dot = document.createElement('div');
    dot.className = 'hud-dot';
    dot.title = `Scene ${idx + 1}`;
    dot.addEventListener('click', async (e) => {
      e.stopPropagation();
      await ensureAudio();
      goToScene(idx, 0);
    });
    hudDots.appendChild(dot);
  });

  function syncBgmWithScene() {
    if (!audio || !audio.unlocked) return;
    if (currentScene === 0) {
      audio.startScene1Bgm();
    } else {
      audio.stopScene1Bgm(0.65);
    }
  }

  function syncAudioButtons() {
    if (!audio) return;
    if (soundBtn) {
      soundBtn.textContent = audio.muted ? '🔇' : '🔊';
      soundBtn.classList.toggle('hud-muted', audio.muted);
      soundBtn.classList.toggle('hud-sound-on', !audio.muted);
    }
    if (bgmStartPill) {
      if (audio.muted) {
        bgmStartPill.textContent = '🔇 BGM MUTED';
        bgmStartPill.classList.remove('playing');
      } else if (audio.bgmActive && audio.unlocked) {
        bgmStartPill.textContent = '♪ NINJA BGM PLAYING';
        bgmStartPill.classList.add('playing');
      } else {
        bgmStartPill.textContent = '♪ CLICK ANYWHERE FOR BGM';
        bgmStartPill.classList.remove('playing');
      }
    }
  }

  if (audio) {
    audio.onStateChange = () => {
      syncBgmWithScene();
      syncAudioButtons();
    };
  }

  async function ensureAudio() {
    if (!audio) return false;
    const ok = await audio.unlock();
    if (ok) {
      syncBgmWithScene();
    }
    syncAudioButtons();
    return ok;
  }

  function triggerFx(el) {
    if (!el) return;
    el.classList.remove('play');
    void el.offsetWidth;
    el.classList.add('play');
  }

  function triggerShake() {
    stage.classList.remove('shake');
    void stage.offsetWidth;
    stage.classList.add('shake');
  }

  function updateUI() {
    document.body.setAttribute('data-scene', String(currentScene));

    scenes.forEach((sc, idx) => {
      sc.classList.toggle('active', idx === currentScene);
      if (idx === currentScene) {
        sc.setAttribute('data-step', String(currentStep));
      }
    });

    Array.from(hudDots.children).forEach((dot, idx) => {
      dot.classList.toggle('active', idx === currentScene);
    });

    hudCounter.textContent = `${currentScene + 1} / ${scenes.length}`;
    notesText.textContent = scenes[currentScene].dataset.note || '';
    syncBgmWithScene();
    syncAudioButtons();
  }

  function runStepEffects(sceneIdx, stepIdx, changedScene = false) {
    // Scene 1 Step 1: Fusuma opens dramatically with Sumi smoke, shuriken, ink burst & Fusuma/Taiko SFX
    if (sceneIdx === 0 && stepIdx === 1) {
      triggerFx(smokeOverlay);
      triggerFx(inkBurst);
      triggerFx(shurikenFly);
      audio?.sfxFusumaOpen();
      return;
    }

    // Scene 2: Kiribako chest rattle -> Lid bursts in smoke & scroll unrolls -> 3 words float
    if (sceneIdx === 1 && stepIdx === 0) {
      audio?.sfxChestRattle();
      return;
    }
    if (sceneIdx === 1 && stepIdx === 1) {
      triggerFx(smokeOverlay);
      triggerFx(inkBurst);
      triggerShake();
      audio?.sfxChestPopAndScroll();
      return;
    }
    if (sceneIdx === 1 && stepIdx === 2) {
      audio?.sfxThreeWordsFloat();
      return;
    }

    // Scene 3: Shuriken strike all 3 cards -> "It's NOT real Japanese." stamp
    if (sceneIdx === 2 && stepIdx === 1) {
      triggerFx(slashFlash);
      triggerFx(inkBurst);
      triggerShake();
      audio?.sfxTripleShurikenHit();
      return;
    }
    if (sceneIdx === 2 && stepIdx === 2) {
      audio?.sfxNotRealStamp();
      return;
    }

    // Scene 4: Konnichiwa -> Otsukaresama-desu (+ illustration simultaneously, word transform SFX only)
    if (sceneIdx === 3 && stepIdx === 1) {
      triggerFx(shurikenFly);
      triggerFx(inkBurst);
      audio?.sfxWordReveal();
      return;
    }

    // Scene 5: Arigatou -> Sumimasen (+ illustration simultaneously, word transform SFX only)
    if (sceneIdx === 4 && stepIdx === 1) {
      triggerFx(shurikenFly);
      triggerFx(inkBurst);
      triggerShake();
      audio?.sfxWordReveal();
      return;
    }

    // Scene 6: Sayounara -> Ominous Meaning (eerie SFX) -> Mata ne!
    if (sceneIdx === 5 && stepIdx === 1) {
      triggerFx(inkBurst);
      triggerShake();
      audio?.sfxEerieOmen();
      return;
    }
    if (sceneIdx === 5 && stepIdx === 2) {
      triggerFx(shurikenFly);
      triggerFx(inkBurst);
      audio?.sfxWordReveal();
      return;
    }

    // Scene 7: Compliments -> Target JF Staff -> EXTRA ALLOWANCE JACKPOT!
    if (sceneIdx === 6 && (stepIdx === 0 || stepIdx === 1)) {
      audio?.sfxComplimentSparkle();
      return;
    }
    if (sceneIdx === 6 && stepIdx === 2) {
      triggerFx(slashFlash);
      triggerFx(inkBurst);
      triggerShake();
      audio?.sfxAllowanceJackpot();
      return;
    }

    // Scene 8: Quick Review -> Combined Sayounara! + Smoke Bomb Finale!
    if (sceneIdx === 7 && stepIdx === 1) {
      triggerFx(slashFlash);
      triggerFx(inkBurst);
      triggerFx(smokeOverlay);
      triggerShake();
      audio?.sfxKatanaSlash();
      audio?.sfxSmokeBomb(0.14);
      return;
    }

    // Default scene transition brush swish
    if (changedScene && stepIdx === 0 && sceneIdx > 0) {
      audio?.sfxBrushTurn();
    }
  }

  function goToScene(idx, step = 0, prevScene = currentScene) {
    if (idx < 0 || idx >= scenes.length) return;
    const changedScene = idx !== prevScene;
    currentScene = idx;
    currentStep = step;
    updateUI();
    if (changedScene && step === 0 && idx > 0) {
      triggerFx(inkBurst);
    }
    runStepEffects(currentScene, currentStep, changedScene);
  }

  async function next() {
    // If browser blocked initial autoplay on Scene 1 Step 0, the very first click/Space starts Ninja BGM while keeping Fusuma closed!
    const wasLockedOnEntrance =
      currentScene === 0 &&
      currentStep === 0 &&
      audio &&
      !audio.muted &&
      (!audio.unlocked || !audio.bgmActive);

    await ensureAudio();

    if (wasLockedOnEntrance && audio && audio.bgmActive) {
      return;
    }

    const maxSteps = parseInt(scenes[currentScene].dataset.steps || '1', 10);
    if (currentStep < maxSteps - 1) {
      currentStep += 1;
      updateUI();
      runStepEffects(currentScene, currentStep, false);
    } else if (currentScene < scenes.length - 1) {
      goToScene(currentScene + 1, 0, currentScene);
    }
  }

  async function prev() {
    await ensureAudio();
    if (currentStep > 0) {
      currentStep -= 1;
      updateUI();
    } else if (currentScene > 0) {
      const prevMax = parseInt(scenes[currentScene - 1].dataset.steps || '1', 10);
      goToScene(currentScene - 1, prevMax - 1, currentScene);
    }
  }

  if (bgmStartPill) {
    bgmStartPill.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!audio) return;
      if (audio.muted) {
        audio.toggleMute();
      }
      await ensureAudio();
    });
  }

  if (soundBtn) {
    soundBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!audio) return;
      const nowMuted = audio.toggleMute();
      if (!nowMuted) {
        await ensureAudio();
      }
      syncAudioButtons();
    });
  }

  stage.addEventListener('click', () => next());

  prevBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    prev();
  });

  nextBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    next();
  });

  notesBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    await ensureAudio();
    notesBar.classList.toggle('open');
  });

  fsBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    await ensureAudio();
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  });

  document.addEventListener('keydown', async (e) => {
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter' || e.key === 'PageDown') {
      e.preventDefault();
      next();
    } else if (e.key === 'ArrowLeft' || e.key === 'Backspace' || e.key === 'PageUp') {
      e.preventDefault();
      prev();
    } else if (e.key === 'm' || e.key === 'M') {
      if (audio) {
        const nowMuted = audio.toggleMute();
        if (!nowMuted) await ensureAudio();
        syncAudioButtons();
      }
    } else if (e.key === 'n' || e.key === 'N') {
      await ensureAudio();
      notesBar.classList.toggle('open');
    } else if (e.key === 'f' || e.key === 'F') {
      await ensureAudio();
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.();
      } else {
        document.exitFullscreen?.();
      }
    } else if (e.key >= '1' && e.key <= '8') {
      await ensureAudio();
      goToScene(parseInt(e.key, 10) - 1, 0, currentScene);
    } else {
      // Any other harmless key (Shift, Ctrl, Tab, etc.) also unlocks BGM while keeping Fusuma closed
      ensureAudio();
    }
  });

  // Attempt eager autoplay immediately on script run, DOMContentLoaded, load, and focus!
  ensureAudio();
  document.addEventListener('DOMContentLoaded', () => ensureAudio());
  window.addEventListener('pageshow', () => ensureAudio());
  window.addEventListener('focus', () => ensureAudio());
  window.addEventListener('load', () => {
    window.focus();
    ensureAudio();
  });

  updateUI();
})();
