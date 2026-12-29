"use strict";
const $ = (s) => document.querySelector(s);
const menu = $(".hamburger"),
  nav = $("nav");
const toggle = (open) => {
  nav.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
};
menu.onclick = () => toggle(!nav.classList.contains("open"));
document.addEventListener("click", (e) => {
  if (nav.classList.contains("open") && !menu.contains(e.target)) toggle(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && nav.classList.contains("open")) {
    toggle(false);
    menu.focus();
  }
});

const modes = [
  ["slides", $(".desc h2").textContent, $(".desc p").textContent],
  [
    "editor",
    "Оформлення пісень",
    "Виберіть фон, шрифт і місце для тексту. Збережіть оформлення як шаблон, щоб не налаштовувати все заново для кожної пісні.",
  ],
  [
    "bible",
    "Кілька віршів на екрані",
    "Почніть вводити назву книги. Щоб вибрати окремі вірші, утримуйте Ctrl, а для кількох поспіль натисніть Shift. Текст підлаштується під екран. Гортайте вірші стрілками. Щоб знову показати уривок, двічі клацніть його в історії.",
  ],
  [
    "timer",
    "Відлік до початку служіння",
    "Вкажіть, скільки часу залишилося до служіння. Розмістіть таймер у центрі або в куті екрана й підберіть розмір цифр. Коли залишиться менше години, буде видно лише хвилини й секунди. Відлік зупиниться на 00:00.",
  ],
];
const viewer = $("#viewer"),
  tabs = $("#tabs"),
  mainTabs = $(".modes");
tabs.innerHTML = mainTabs.innerHTML;
function refresh(el) {
  el.classList.remove("swap");
  void el.offsetWidth;
  el.classList.add("swap");
}
let current = 0,
  shown = 0;
function select(i, modal) {
  const [file, title, info] = modes[i];
  const target = modal ? viewer : $("#features");
  const pic = target.querySelector("img");
  pic.src = file + ".png?v=general212";
  pic.alt = title + " у ProVisio";
  refresh(pic);
  if (modal) {
    shown = i;
    $(".caption").textContent = info;
  } else {
    current = i;
    $(".desc h2").textContent = title;
    $(".desc p").textContent = info;
    refresh($(".desc"));
  }
  [...(modal ? tabs : mainTabs).children].forEach((el, j) =>
    el.setAttribute("aria-pressed", String(j === i)),
  );
}
for (const group of [tabs, mainTabs]) {
  Array.from(group.children).forEach(
    (b, i) => (b.onclick = () => select(i, group === tabs)),
  );
}
function show(i) {
  video.pause();
  select(i, true);
  viewer.showModal();
  tabs.children[i].focus({ preventScroll: true });
}

// Keep full-size gallery images off the video startup path.
const galleryImage = $(".frame img");
const nearGallery = new IntersectionObserver(
  ([entry], observer) => {
    if (entry.intersectionRatio < 0.35) return;
    observer.disconnect();
    if (galleryImage.getAttribute("src") === "epic-ii/thumb.jpg")
      galleryImage.src = "epic-ii/slides.jpg";
  },
  { threshold: 0.35 },
);
nearGallery.observe(galleryImage);
$(".frame").onclick = () => show(current);
viewer.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    e.preventDefault();
    select((shown + (e.key === "ArrowRight" ? 1 : 3)) % 4, true);
    tabs.children[shown].focus();
  }
});
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.querySelector(".close").onclick = () => dialog.close();
  dialog.addEventListener("click", (e) => {
    if (e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    )
      dialog.close();
  });
}

const theme = $(".theme");
function syncTheme() {
  const night = document.documentElement.classList.contains("night");
  theme.setAttribute("aria-checked", String(night));
  theme.title = night ? "Увімкнути світлу тему" : "Увімкнути темну тему";
  $("meta[name=theme-color]").content = night ? "#070a14" : "#edf5ff";
}
syncTheme();
theme.onclick = () => {
  writePref(
    "night",
    String(document.documentElement.classList.toggle("night")),
  );
  syncTheme();
};
const paths = document.querySelectorAll(".paths button");
for (const button of paths) {
  button.onclick = () => {
    for (const option of paths) {
      const selected = button === option;
      option.setAttribute("aria-pressed", String(selected));
      document.getElementById(option.getAttribute("aria-controls")).hidden =
        !selected;
    }
  };
}
function expandFAQ() {
  if (location.hash === "#integrity") $("#integrity").open = true;
}
expandFAQ();
window.addEventListener("hashchange", expandFAQ);
$('a[href="#integrity"]').onclick = () => {
  $("#integrity").open = true;
};
const video = $("#overview");
// Follow the lighting cues in Epic II without sampling or re-rendering video frames.
const lights = [
  [0, "blue"],
  [4, "dawn"],
  [7, "blue"],
  [10, "lake"],
  [12, "blue"],
  [15, "violet"],
  [18, "lake"],
  [20.35, "dawn"],
  [26, "violet"],
];
function matchLight() {
  if (reducedMotion.matches || video.ended) {
    video.parentElement.removeAttribute("data-light");
    return;
  }
  let tone = lights[0][1];
  for (const [at, color] of lights) {
    if (video.currentTime < at) break;
    tone = color;
  }
  if (video.parentElement.dataset.light !== tone)
    video.parentElement.dataset.light = tone;
}
video.addEventListener("timeupdate", matchLight);

// A playable progressive source is already in the HTML for unsupported browsers.
function adaptivePreview(video, reducedMotion) {
  const manifest = "epic-ii/master.m3u8";
  const fallback = video.src;
  let engine;
  let requested = false;
  let switched = false;
  const supportsNative = !!video.canPlayType("application/vnd.apple.mpegurl");
  const useHlsJs = window.MediaSource?.isTypeSupported(
    'video/mp4; codecs="avc1.64001e, mp4a.40.2"',
  );
  const native = !useHlsJs && supportsNative;
  // Do not request any stream files on a metered connection with Save-Data.
  if (
    reducedMotion.matches ||
    navigator.connection?.saveData ||
    location.protocol === "file:" ||
    (!native && !useHlsJs)
  )
    return;

  function recover() {
    if (switched) return;
    switched = true;
    const at = video.ended ? 0 : video.currentTime;
    const resume = requested && inView && !document.hidden && !viewer.open;
    video.removeEventListener("error", recover);
    engine?.destroy();
    video.src = fallback;
    if (at > 0) video.currentTime = at;
    if (resume) video.play().catch(() => {});
  }
  function start() {
    if (native) {
      video.addEventListener("error", recover, { once: true });
      video.src = manifest;
    } else {
      if (!window.Hls?.isSupported()) return recover();
      try {
        engine = new window.Hls({
          startLevel: 0,
          capLevelToPlayerSize: true,
          capLevelOnFPSDrop: true,
          maxBufferLength: 6,
          maxMaxBufferLength: 8,
          maxBufferSize: 200000,
          abrEwmaFastVoD: 1.4,
          abrEwmaSlowVoD: 4,
          abrBandWidthFactor: 0.82,
          abrBandWidthUpFactor: 0.7,
          startFragPrefetch: true,
          enableWorker: false,
        });
        engine.on(window.Hls.Events.ERROR, (_, data) => {
          if (data.fatal) recover();
        });
        engine.loadSource(manifest);
        engine.attachMedia(video);
      } catch {
        recover();
      }
    }
  }
  // Preserve pause state if a stream fails mid-playback.
  video.addEventListener("play", () => {
    requested = true;
  });
  video.addEventListener("pause", () => {
    requested = false;
  });
  video.addEventListener("ended", () => {
    requested = false;
  });
  const library = native
    ? Promise.resolve()
    : new Promise((resolve) => {
        const js = document.createElement("script");
        js.src = "epic-ii/hls.light.min.js";
        js.fetchPriority = "high";
        const timeout = setTimeout(resolve, 6500);
        js.onload = js.onerror = () => {
          clearTimeout(timeout);
          resolve();
        };
        document.head.append(js);
        // Fetch small metadata files in parallel with the player.
        // Leave the first video fragment uncached for a real bandwidth measurement.
        if (!document.hidden && !location.hash) {
          for (const file of [
            "master.m3u8",
            "240/index.m3u8",
            "240/init.mp4",
          ]) {
            const preload = document.createElement("link");
            preload.rel = "preload";
            preload.as = "fetch";
            preload.crossOrigin = "anonymous";
            preload.href = "epic-ii/" + file;
            document.head.append(preload);
          }
        }
      });
  return library.then(() => start);
}

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let previewPending = !reducedMotion.matches && !navigator.connection?.saveData;
let inView = false;
let startStream;
const ready = adaptivePreview(video, reducedMotion);
if (ready)
  ready.then((start) => {
    startStream = start;
    updatePreview();
  });
function updatePreview() {
  if (
    document.pictureInPictureElement === video ||
    document.fullscreenElement === video
  )
    return;
  if (!inView || document.hidden || viewer.open) {
    video.pause();
    return;
  }
  if (previewPending && video.paused && !reducedMotion.matches) {
    if (ready && !startStream) return;
    previewPending = false;
    startStream?.();
    video.play().catch(() => {
      // Browsers may require a gesture. The native controls stay available.
    });
  }
}
video.addEventListener(
  "play",
  () => {
    previewPending = false;
  },
  { once: true },
);
new IntersectionObserver(
  ([entry]) => {
    inView = entry.isIntersecting && entry.intersectionRatio >= 0.18;
    updatePreview();
  },
  { threshold: [0, 0.18, 0.5] },
).observe(video);
document.addEventListener("visibilitychange", updatePreview);
video.addEventListener("ended", () => {
  // Leave the media source attached for replay.
  video.parentElement.removeAttribute("data-light");
});

if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const showSection = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting) {
          showSection.unobserve(e.target);
          e.target.animate(
            [
              { opacity: 0, transform: "translateY(16px)" },
              { opacity: 1, transform: "translateY(0)" },
            ],
            { duration: 530, easing: "cubic-bezier(.22,1,.36,1)" },
          );
        }
    },
    { threshold: 0.04 },
  );
  document
    .querySelectorAll(".section:not([hidden])")
    .forEach((el) => showSection.observe(el));
  document.querySelectorAll("details").forEach((el) =>
    el.addEventListener("toggle", () => {
      if (el.open)
        el.querySelector("p")?.animate(
          [
            { opacity: 0, transform: "translateY(-5px)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 240 },
        );
    }),
  );
}
