// Theme Toggle (Light / Dark)
const root = document.documentElement;
const themeBtn = document.getElementById("theme-toggle");
const iconMoon = document.getElementById("icon-moon");
const iconSun = document.getElementById("icon-sun");

function applyTheme(theme) {
  root.setAttribute("data-theme", theme);
  localStorage.setItem("findme_docs_theme", theme);
  if (theme === "dark") {
    iconMoon?.classList.add("hidden");
    iconSun?.classList.remove("hidden");
  } else {
    iconSun?.classList.add("hidden");
    iconMoon?.classList.remove("hidden");
  }
}

const savedTheme = localStorage.getItem("findme_docs_theme");
if (savedTheme === "dark" || savedTheme === "light") {
  applyTheme(savedTheme);
}

themeBtn?.addEventListener("click", () => {
  const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
  applyTheme(next);
});

// Interactive Hero Phone Screen Switcher
const heroImg = document.getElementById("hero-screen-img");
const switchButtons = Array.from(document.querySelectorAll(".switch-btn"));
let activeHeroIndex = 1;

function selectHeroScreen(index) {
  const total = switchButtons.length;
  if (!total) return;
  activeHeroIndex = (index + total) % total;
  const target = switchButtons[activeHeroIndex];
  const src = target.getAttribute("data-src");
  const label = target.getAttribute("data-label");
  if (heroImg && src) {
    heroImg.src = src;
    heroImg.alt = `Écran ${label || "FIND ME"}`;
  }
  switchButtons.forEach((b) => b.classList.remove("active"));
  target.classList.add("active");
}

switchButtons.forEach((btn, idx) => {
  btn.addEventListener("click", () => selectHeroScreen(idx));
});

document.getElementById("hero-prev")?.addEventListener("click", () => {
  selectHeroScreen(activeHeroIndex - 1);
});

document.getElementById("hero-next")?.addEventListener("click", () => {
  selectHeroScreen(activeHeroIndex + 1);
});

// Technical Diagram Tabs
const tabBtns = document.querySelectorAll(".tab-btn");
const panels = document.querySelectorAll(".diagram-panel");

tabBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.getAttribute("data-tab");
    tabBtns.forEach((b) => b.classList.remove("active"));
    panels.forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`panel-${target}`)?.classList.add("active");
  });
});

// Lightbox Modal with Prev/Next Navigation
const lightbox = document.getElementById("lightbox");
const lightboxImg = document.getElementById("lightbox-img");
const lightboxCaption = document.getElementById("lightbox-caption");
const lightboxItems = Array.from(document.querySelectorAll("[data-lightbox]"));
let lightboxIndex = 0;

function openLightboxAt(index) {
  const total = lightboxItems.length;
  if (!total || !lightbox || !lightboxImg) return;
  lightboxIndex = (index + total) % total;
  const el = lightboxItems[lightboxIndex];
  const src = el.getAttribute("data-lightbox");
  const cap = el.getAttribute("data-caption") || "";
  if (!src) return;
  lightboxImg.src = src;
  lightboxImg.alt = cap;
  if (lightboxCaption) lightboxCaption.textContent = cap;
  lightbox.classList.add("open");
  lightbox.setAttribute("aria-hidden", "false");
}

function closeLightbox() {
  lightbox?.classList.remove("open");
  lightbox?.setAttribute("aria-hidden", "true");
}

lightboxItems.forEach((el, idx) => {
  el.addEventListener("click", () => openLightboxAt(idx));
});

document.getElementById("lightbox-close")?.addEventListener("click", closeLightbox);
document.getElementById("lightbox-prev")?.addEventListener("click", () => openLightboxAt(lightboxIndex - 1));
document.getElementById("lightbox-next")?.addEventListener("click", () => openLightboxAt(lightboxIndex + 1));

lightbox?.addEventListener("click", (e) => {
  if (e.target === lightbox) closeLightbox();
});

document.addEventListener("keydown", (e) => {
  if (!lightbox?.classList.contains("open")) return;
  if (e.key === "Escape") closeLightbox();
  if (e.key === "ArrowLeft") openLightboxAt(lightboxIndex - 1);
  if (e.key === "ArrowRight") openLightboxAt(lightboxIndex + 1);
});
