(() => {
  const scenes = Array.from(document.querySelectorAll('.scene'));
  const stage = document.getElementById('stage');
  const slashFlash = document.getElementById('slashFlash');
  const inkBurst = document.getElementById('inkBurst');
  const shurikenFly = document.getElementById('shurikenFly');
  const smokeOverlay = document.getElementById('smokeOverlay');

  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const notesBtn = document.getElementById('notesBtn');
  const fsBtn = document.getElementById('fsBtn');
  const hudDots = document.getElementById('hudDots');
  const hudCounter = document.getElementById('hudCounter');
  const notesBar = document.getElementById('notesBar');
  const notesText = document.getElementById('notesText');

  let currentScene = 0;
  let currentStep = 0;

  scenes.forEach((_, idx) => {
    const dot = document.createElement('div');
    dot.className = 'hud-dot';
    dot.title = `Scene ${idx + 1}`;
    dot.addEventListener('click', (e) => {
      e.stopPropagation();
      goToScene(idx, 0);
    });
    hudDots.appendChild(dot);
  });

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
  }

  function runStepEffects(sceneIdx, stepIdx) {
    // Scene 1: Fusuma opens dramatically with Sumi smoke, shuriken & ink burst
    if (sceneIdx === 0 && stepIdx === 1) {
      triggerFx(smokeOverlay);
      triggerFx(inkBurst);
      triggerFx(shurikenFly);
    }
    // Scene 2: Lid pops off the sealed Kiribako chest in a poof of smoke & ink!
    if (sceneIdx === 1 && stepIdx === 1) {
      triggerFx(smokeOverlay);
      triggerFx(inkBurst);
      triggerShake();
    }
    // Scene 3: Shuriken strike all 3 cards + katana ink slash + shake
    if (sceneIdx === 2 && stepIdx === 1) {
      triggerFx(slashFlash);
      triggerFx(inkBurst);
      triggerShake();
    }
    // Scene 4, 5, 6: Shuriken + ink burst on word transform
    if ((sceneIdx === 3 || sceneIdx === 4 || sceneIdx === 5) && stepIdx === 1) {
      triggerFx(shurikenFly);
      triggerFx(inkBurst);
    }
    // Scene 5 Step 2: Sliding dogeza impact shake
    if (sceneIdx === 4 && stepIdx === 2) {
      triggerShake();
    }
    // Scene 7 Step 2: Extra Allowance jackpot explosion (katana slash + ink burst + shake!)
    if (sceneIdx === 6 && stepIdx === 2) {
      triggerFx(slashFlash);
      triggerFx(inkBurst);
      triggerShake();
    }
    // Scene 8: Sayounara slash & Smoke vanish
    if (sceneIdx === 7 && stepIdx === 1) {
      triggerFx(slashFlash);
      triggerFx(inkBurst);
      triggerShake();
    }
    if (sceneIdx === 7 && stepIdx === 2) {
      triggerFx(smokeOverlay);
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
    runStepEffects(currentScene, currentStep);
  }

  function next() {
    const maxSteps = parseInt(scenes[currentScene].dataset.steps || '1', 10);
    if (currentStep < maxSteps - 1) {
      currentStep += 1;
      updateUI();
      runStepEffects(currentScene, currentStep);
    } else if (currentScene < scenes.length - 1) {
      goToScene(currentScene + 1, 0, currentScene);
    }
  }

  function prev() {
    if (currentStep > 0) {
      currentStep -= 1;
      updateUI();
    } else if (currentScene > 0) {
      const prevMax = parseInt(scenes[currentScene - 1].dataset.steps || '1', 10);
      goToScene(currentScene - 1, prevMax - 1, currentScene);
    }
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

  notesBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    notesBar.classList.toggle('open');
  });

  fsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter' || e.key === 'PageDown') {
      e.preventDefault();
      next();
    } else if (e.key === 'ArrowLeft' || e.key === 'Backspace' || e.key === 'PageUp') {
      e.preventDefault();
      prev();
    } else if (e.key === 'n' || e.key === 'N') {
      notesBar.classList.toggle('open');
    } else if (e.key === 'f' || e.key === 'F') {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.();
      } else {
        document.exitFullscreen?.();
      }
    } else if (e.key >= '1' && e.key <= '8') {
      goToScene(parseInt(e.key, 10) - 1, 0, currentScene);
    }
  });

  window.addEventListener('load', () => {
    window.focus();
  });

  updateUI();
})();
