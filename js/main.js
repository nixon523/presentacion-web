const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const revealItems = document.querySelectorAll("[data-reveal]");
if ("IntersectionObserver" in window && !reducedMotion) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-in");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.12 });
  revealItems.forEach((item) => revealObserver.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add("is-in"));
}

function trackScrollChapters(chapters, activateChapter) {
  let updateFrame = null;

  function syncActiveChapter() {
    updateFrame = null;
    const activationLine = window.innerHeight * 0.5;
    let activeChapterAtLine = null;
    let nearestChapter = chapters[0];
    let nearestDistance = Infinity;

    chapters.forEach((chapter) => {
      const bounds = chapter.getBoundingClientRect();
      if (bounds.top <= activationLine && bounds.bottom >= activationLine) {
        activeChapterAtLine = chapter;
      }

      const distance = Math.abs(bounds.top + bounds.height * 0.5 - activationLine);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestChapter = chapter;
      }
    });

    if (activeChapterAtLine) activateChapter(activeChapterAtLine);
    else if (nearestDistance < window.innerHeight * 0.72) activateChapter(nearestChapter);
  }

  function scheduleStoryUpdate() {
    if (updateFrame !== null) return;
    updateFrame = window.requestAnimationFrame(syncActiveChapter);
  }

  window.addEventListener("scroll", scheduleStoryUpdate, { passive: true });
  window.addEventListener("resize", scheduleStoryUpdate);
  syncActiveChapter();
}

function chapterScrollProgress(chapter) {
  const bounds = chapter.getBoundingClientRect();
  const activationLine = window.innerHeight * 0.5;
  return Math.min(1, Math.max(0, (activationLine - bounds.top) / Math.max(1, bounds.height)));
}

function connectScrollVideo(video, readProgress, getTime) {
  if (reducedMotion) {
    video.closest(".farm-journey__frame, .mangrove-journey__frame")?.removeAttribute("aria-hidden");
    video.controls = true;
    return () => {};
  }

  video.muted = true;
  video.pause();
  let updateFrame = null;
  let loadRequested = false;

  function syncVideo() {
    updateFrame = null;
    const progress = readProgress();
    if (video.readyState < HTMLMediaElement.HAVE_METADATA) {
      if (progress > 0 && progress < 1 && !loadRequested) {
        loadRequested = true;
        video.load();
      }
      return;
    }
    if (video.seeking) return;

    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const targetTime = Math.min(
      Math.max(0, getTime(progress)),
      Math.max(0, duration - 0.05)
    );
    if (Math.abs(video.currentTime - targetTime) > 0.08) video.currentTime = targetTime;
  }

  function scheduleSync() {
    if (updateFrame !== null) return;
    updateFrame = window.requestAnimationFrame(syncVideo);
  }

  window.addEventListener("scroll", scheduleSync, { passive: true });
  window.addEventListener("resize", scheduleSync);
  video.addEventListener("loadedmetadata", scheduleSync, { once: true });
  video.addEventListener("seeked", scheduleSync);
  video.addEventListener("error", () => {
    console.error("No se pudo cargar el video del recorrido.", video.currentSrc || video.src);
  }, { once: true });
  scheduleSync();
  return scheduleSync;
}

function initSensoryWidget() {
  const widget = document.querySelector("[data-sensory-widget]");
  if (!widget) return;

  const tabs = [...widget.querySelectorAll("[data-sensory-tab]")];
  const panels = [...widget.querySelectorAll("[data-sensory-panel]")];

  function activateTab(targetKey) {
    tabs.forEach((tab) => {
      const isMatch = tab.dataset.sensoryTab === targetKey;
      tab.classList.toggle("is-active", isMatch);
      tab.setAttribute("aria-selected", String(isMatch));
    });
    panels.forEach((panel) => {
      const isMatch = panel.dataset.sensoryPanel === targetKey;
      panel.classList.toggle("is-active", isMatch);
      panel.hidden = !isMatch;
    });
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => activateTab(tab.dataset.sensoryTab));
  });

  const focusTrigger = document.querySelector("[data-focus-sensory]");
  if (focusTrigger) {
    focusTrigger.addEventListener("click", (event) => {
      const targetSection = document.querySelector("#ciencia");
      if (!targetSection) {
        event.preventDefault();
        const currentIndex = tabs.findIndex((tab) => tab.classList.contains("is-active"));
        const nextTab = tabs[(currentIndex + 1) % tabs.length];
        if (nextTab) activateTab(nextTab.dataset.sensoryTab);
        widget.classList.add("is-highlighted");
        window.setTimeout(() => widget.classList.remove("is-highlighted"), 900);
      }
    });
  }
}

function initGlobalMapWidget() {
  const widget = document.querySelector("[data-global-widget]");
  if (!widget) return;

  const buttons = [...widget.querySelectorAll("[data-region-btn]")];
  const routes = [...widget.querySelectorAll(".farm-route[data-map-region]")];
  const nodes = [...widget.querySelectorAll(".farm-node[data-map-region]")];
  const description = widget.querySelector("[data-region-description]");

  const regionCopy = {
    all: "<strong>+45 clientes internacionales:</strong> cadena integrada verticalmente con exportación directa a foodservice, distribuidores B2B y retail premium en América, Europa y Asia.",
    americas: "<strong>América (Norte y Latinoamérica):</strong> suministro ágil para cadenas gastronómicas, supermercados premium y distribuidores de productos del mar con frescura de origen.",
    europe: "<strong>Europa:</strong> exportación certificada bajo estrictos estándares internacionales de inocuidad, trazabilidad integral y sostenibilidad estuarina.",
    asia: "<strong>Asia:</strong> camarón entero (HOSO) y colas selectas valoradas por su coloración natural, firmeza muscular y perfil superior de dulzor y umami."
  };

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      const region = button.dataset.regionBtn;
      buttons.forEach((item) => {
        const active = item === button;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-pressed", String(active));
      });
      routes.forEach((route) => {
        route.classList.toggle("is-active", region === "all" || route.dataset.mapRegion === region);
      });
      nodes.forEach((node) => {
        node.classList.toggle("is-active", region === "all" || node.dataset.mapRegion === region);
      });
      if (description && regionCopy[region]) {
        description.innerHTML = regionCopy[region];
      }
    });
  });
}

function initFarmJourney() {
  const journey = document.querySelector("[data-farm-journey]");
  if (!journey) return;

  const chapters = [...journey.querySelectorAll("[data-farm-chapter]")];
  const scenes = [...journey.querySelectorAll("[data-farm-scene]")];
  const visualSteps = [...journey.querySelectorAll("[data-farm-visual-step]")];
  const visualFrames = [...journey.querySelectorAll("[data-farm-visual-frame]")];
  const progress = journey.querySelector(".farm-journey__progress");
  const indexLabel = journey.querySelector("[data-farm-index]");
  const sceneLabel = journey.querySelector("[data-farm-label]");
  if (!chapters.length || scenes.length !== chapters.length || !progress || !indexLabel || !sceneLabel) {
    throw new Error("El recorrido Farm to Fork requiere capítulos, escenas, etiquetas y progreso.");
  }

  const visualFramesByStep = new Map(
    visualFrames.map((frame) => [frame.dataset.farmVisualFrame, frame])
  );
  const visualStepsByKey = new Map(
    visualSteps.map((step) => [step.dataset.farmVisualStep, step])
  );
  const visualStepKeys = new Set(visualSteps.map((step) => step.dataset.farmVisualStep));
  if (
    visualFramesByStep.size !== visualFrames.length ||
    visualSteps.length !== visualFrames.length ||
    visualStepKeys.size !== visualSteps.length ||
    visualSteps.some((step) => !visualFramesByStep.has(step.dataset.farmVisualStep))
  ) {
    throw new Error("Cada imagen de una secuencia Farm to Fork requiere un paso único asociado.");
  }

  let activeChapter = null;
  let activeVisualStep = null;
  let scrollDirection = 1;
  let lastScrollY = window.scrollY;
  let progressFrame = null;

  function activateVisualStep(step) {
    if (step === activeVisualStep || !activeChapter.contains(step)) return;

    const frame = visualFramesByStep.get(step.dataset.farmVisualStep);
    const scene = frame?.closest("[data-farm-scene]");
    if (!frame || scene?.dataset.farmScene !== activeChapter.dataset.farmChapter) {
      throw new Error("Cada paso visual debe apuntar a una imagen de su misma etapa Farm to Fork.");
    }

    const sequence = frame.closest(".farm-journey__sequence");
    const backdrop = frame instanceof HTMLVideoElement
      ? frame.poster
      : frame.currentSrc || frame.src;
    if (!sequence || !backdrop) {
      throw new Error("Cada paso visual de Farm to Fork requiere una secuencia y una imagen de fondo.");
    }

    const featuredImage = [...sequence.querySelectorAll("[data-farm-featured-for]")]
      .find((image) => image.dataset.farmFeaturedFor === step.dataset.farmVisualStep);
    frame.removeAttribute("data-farm-montage");
    const montageImages = [...sequence.querySelectorAll("[data-farm-montage]")];
    const montagePositions = [
      "top-left", "top-right", "top-center", "middle-left", "middle-right", "bottom-left", "bottom-right"
    ];
    const stepIndex = [...activeChapter.querySelectorAll("[data-farm-visual-step]")].indexOf(step);
    sequence.classList.toggle("has-featured-image", Boolean(featuredImage));
    sequence.classList.toggle("is-conservation-focus", step.dataset.farmVisualStep === "habitat-protection");
    montageImages.forEach((image, index) => {
      const positionIndex = (index + Math.max(0, stepIndex)) % montagePositions.length;
      image.dataset.farmMontage = montagePositions[positionIndex];
      const isFeatured = image === featuredImage;
      image.classList.toggle("is-featured", isFeatured);
      image.setAttribute("aria-hidden", String(!isFeatured));
    });
    if (featuredImage) frame.dataset.farmMontage = featuredImage.dataset.farmMontage;
    if (step.dataset.farmVisualStep === "habitat-protection") {
      journey.dataset.farmFocus = "conservation";
    } else {
      delete journey.dataset.farmFocus;
    }

    sequence.style.setProperty("--farm-sequence-backdrop", `url("${backdrop}")`);
    activeVisualStep = step;
    visualSteps.forEach((item) => {
      const isActive = item === step;
      item.classList.toggle("is-active", isActive);
      if (isActive) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
    });
    visualFrames.forEach((item) => {
      const isActive = item === frame;
      item.classList.toggle("is-active", isActive);
      item.setAttribute("aria-hidden", String(!isActive || Boolean(featuredImage)));
    });
  }

  function syncVisualStep() {
    if (!activeChapter) return;

    const chapterSteps = [...activeChapter.querySelectorAll("[data-farm-visual-step]")];
    if (!chapterSteps.length) return;

    const activationLine = window.innerHeight * 0.5;
    let nearestStep = chapterSteps[0];
    let nearestDistance = Infinity;
    chapterSteps.forEach((step) => {
      const bounds = step.getBoundingClientRect();
      const distance = Math.abs(bounds.top + bounds.height * 0.5 - activationLine);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestStep = step;
      }
    });
    if (nearestDistance < window.innerHeight * 0.72) activateVisualStep(nearestStep);
  }

  function syncJourneyProgress() {
    if (!activeChapter) return;

    const activeIndex = chapters.indexOf(activeChapter);
    const stepProgress = chapterScrollProgress(activeChapter);
    const journeyProgress = (activeIndex + stepProgress) / chapters.length;
    journey.style.setProperty("--journey-progress", journeyProgress.toFixed(3));
    syncVisualStep();
  }

  function scheduleJourneyProgress() {
    const currentScrollY = window.scrollY;
    if (currentScrollY !== lastScrollY) {
      scrollDirection = currentScrollY > lastScrollY ? 1 : -1;
      lastScrollY = currentScrollY;
    }

    if (progressFrame !== null) return;
    progressFrame = window.requestAnimationFrame(() => {
      progressFrame = null;
      syncJourneyProgress();
    });
  }

  function activateChapter(chapter) {
    if (chapter === activeChapter) return;

    const activeIndex = chapters.indexOf(chapter);
    if (activeIndex < 0) throw new Error("El capítulo activo no pertenece al recorrido Farm to Fork.");
    const previousIndex = activeChapter ? chapters.indexOf(activeChapter) : null;
    activeChapter = chapter;
    const step = chapter.dataset.farmChapter;
    journey.dataset.farmStep = step;
    indexLabel.textContent = String(activeIndex + 1).padStart(2, "0");
    sceneLabel.textContent = chapter.dataset.farmLabel;
    progress.setAttribute("aria-valuenow", String(activeIndex + 1));

    chapters.forEach((item) => {
      const isActive = item === chapter;
      item.classList.toggle("is-active", isActive);
      if (isActive) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
    });
    scenes.forEach((scene, index) => {
      const isActive = scene.dataset.farmScene === step;
      const isUnderlay = index === previousIndex && !isActive;
      scene.classList.toggle("is-active", isActive);
      scene.classList.toggle("is-underlay", isUnderlay);
      scene.classList.toggle(
        "is-entering-from-left",
        isActive && previousIndex !== null && scrollDirection < 0
      );
      scene.classList.toggle(
        "is-entering-from-right",
        isActive && previousIndex !== null && scrollDirection > 0
      );
      scene.classList.toggle(
        "is-leaving-left",
        isUnderlay && scrollDirection > 0
      );
      scene.classList.toggle(
        "is-leaving-right",
        isUnderlay && scrollDirection < 0
      );
      scene.setAttribute("aria-hidden", String(!isActive));
    });
    syncJourneyProgress();
  }

  journey.querySelectorAll("[data-farm-scroll-video]").forEach((video) => {
    const scene = video.closest("[data-farm-scene]");
    const chapter = chapters.find(
      (item) => item.dataset.farmChapter === scene?.dataset.farmScene
    );
    if (!chapter) throw new Error("Cada video del recorrido Farm to Fork requiere un capítulo asociado.");
    const visualStep = visualStepsByKey.get(video.dataset.farmVisualFrame);
    connectScrollVideo(
      video,
      () => chapterScrollProgress(visualStep || chapter),
      (progress) => progress * video.duration
    );
  });
  window.addEventListener("scroll", scheduleJourneyProgress, { passive: true });
  window.addEventListener("resize", scheduleJourneyProgress);
  trackScrollChapters(chapters, activateChapter);
}

initFarmJourney();
initSensoryWidget();
initGlobalMapWidget();
