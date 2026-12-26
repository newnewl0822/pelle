document.addEventListener("DOMContentLoaded", () => {
  // Disable page pinch zoom everywhere
  document.addEventListener("gesturestart", (e) => e.preventDefault(), { passive: false });
  document.addEventListener("touchmove", (e) => {
    if (e.touches.length > 1 && !e.target.closest(".lightbox")) {
      e.preventDefault();
    }
  }, { passive: false });

  // Prevent image saving / drag / right-click
  document.addEventListener("contextmenu", (e) => {
    if (e.target.tagName === "IMG" || e.target.closest(".lightbox")) {
      e.preventDefault();
    }
  });
  document.addEventListener("dragstart", (e) => e.preventDefault());

  initLightboxEvents();

  const page = document.body.dataset.page;
  if (page === "home") initHomePage();
  if (page === "bags" || page === "shoes" || page === "clothes") initCategoryPage(page);
  if (page === "product") initProductPage();
});

// ===== Lightbox (Pinch zoom + pan, no zoom buttons) =====  
let lbZoom = 1, lbPanX = 0, lbPanY = 0;
let lbMode = null;
let panStartX = 0, panStartY = 0, startPanX = 0, startPanY = 0;
let pinchStartDist = 1, pinchStartZoom = 1;
let mouseDragging = false, mouseStartX = 0, mouseStartY = 0;

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function getTouchDist(t1, t2) {
  return Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
}

function applyLbTransform() {
  const stage = document.getElementById("lbStage");
  if (!stage) return;
  stage.style.transform = `translate(${lbPanX}px, ${lbPanY}px) scale(${lbZoom})`;
}

function openLightbox(src, title, caption) {
  const lb = document.getElementById("lightbox");
  const stage = document.getElementById("lbStage");
  const lbTitle = document.getElementById("lbTitle");
  if (!lb || !stage) return;

  stage.innerHTML = `<img src="${src}" alt="${title || ""}" draggable="false">` +
    (caption ? `<div class="lb-caption">${caption}</div>` : "");

  lbTitle.textContent = title || "Image Preview";
  lbZoom = 1;
  lbPanX = 0;
  lbPanY = 0;
  applyLbTransform();

  lb.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeLightbox() {
  const lb = document.getElementById("lightbox");
  if (!lb) return;
  lb.classList.remove("open");
  document.body.style.overflow = "";
}

function initLightboxEvents() {
  const lb = document.getElementById("lightbox");
  const viewport = document.getElementById("lbViewport");
  if (!lb || !viewport) return;

  // Desktop wheel zoom
  viewport.addEventListener("wheel", (e) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.2 : -0.2;
    lbZoom = clamp(+(lbZoom + delta).toFixed(2), 1, 5);
    if (lbZoom === 1) { lbPanX = 0; lbPanY = 0; }
    applyLbTransform();
  }, { passive: false });

  // Touch pinch + pan
  viewport.addEventListener("touchstart", (e) => {
    if (e.touches.length === 2) {
      e.preventDefault();
      lbMode = "pinch";
      pinchStartDist = getTouchDist(e.touches[0], e.touches[1]);
      pinchStartZoom = lbZoom;
    } else if (e.touches.length === 1 && lbZoom > 1) {
      lbMode = "pan";
      panStartX = e.touches[0].clientX;
      panStartY = e.touches[0].clientY;
      startPanX = lbPanX;
      startPanY = lbPanY;
    }
  }, { passive: false });

  viewport.addEventListener("touchmove", (e) => {
    if (e.touches.length === 2) {
      e.preventDefault();
      if (lbMode !== "pinch") {
        lbMode = "pinch";
        pinchStartDist = getTouchDist(e.touches[0], e.touches[1]);
        pinchStartZoom = lbZoom;
      }
      const dist = getTouchDist(e.touches[0], e.touches[1]);
      lbZoom = clamp(pinchStartZoom * (dist / pinchStartDist), 1, 5);
      if (lbZoom === 1) { lbPanX = 0; lbPanY = 0; }
      applyLbTransform();
    } else if (e.touches.length === 1 && lbMode === "pan" && lbZoom > 1) {
      e.preventDefault();
      lbPanX = startPanX + (e.touches[0].clientX - panStartX);
      lbPanY = startPanY + (e.touches[0].clientY - panStartY);
      applyLbTransform();
    }
  }, { passive: false });

  viewport.addEventListener("touchend", (e) => {
    if (e.touches.length === 0) {
      lbMode = null;
    } else if (e.touches.length === 1 && lbZoom > 1) {
      lbMode = "pan";
      panStartX = e.touches[0].clientX;
      panStartY = e.touches[0].clientY;
      startPanX = lbPanX;
      startPanY = lbPanY;
    }
  });

  // Desktop drag pan when zoomed
  viewport.addEventListener("mousedown", (e) => {
    if (lbZoom <= 1) return;
    mouseDragging = true;
    mouseStartX = e.clientX - lbPanX;
    mouseStartY = e.clientY - lbPanY;
    viewport.classList.add("dragging");
  });
  window.addEventListener("mousemove", (e) => {
    if (!mouseDragging) return;
    lbPanX = e.clientX - mouseStartX;
    lbPanY = e.clientY - mouseStartY;
    applyLbTransform();
  });
  window.addEventListener("mouseup", () => {
    mouseDragging = false;
    viewport.classList.remove("dragging");
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { closeLightbox(); closeParams(); }
  });

  const modal = document.getElementById("paramModal");
  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target.id === "paramModal") closeParams();
    });
  }

  document.addEventListener("click", (e) => {
    const trigger = e.target.closest("[data-lightbox-src]");
    if (!trigger) return;
    openLightbox(
      trigger.dataset.lightboxSrc,
      trigger.dataset.lightboxTitle || "Detail Zoom",
      trigger.dataset.lightboxCaption || ""
    );
  });
}

// ===== Spec Modal =====
function openSpecModal(eyebrow, title, subtitle, rowsHtml, actionsHtml) {
  const modal = document.getElementById("paramModal");
  if (!modal) return;
  document.getElementById("paramEyebrow").textContent = eyebrow;
  document.getElementById("paramTitle").textContent = title;
  document.getElementById("paramSubtitle").textContent = subtitle;
  document.getElementById("paramTable").innerHTML = rowsHtml;
  document.getElementById("paramActions").innerHTML = actionsHtml;
  modal.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeParams() {
  const modal = document.getElementById("paramModal");
  if (!modal) return;
  modal.classList.remove("open");
  document.body.style.overflow = "";
}

// ===== Product Card =====
function renderProductCard(p) {
  const swatches = (p.colors || []).map(c =>
    `<span class="swatch-dot" style="background:${c.hex}"></span>`
  ).join("");

  return `
    <a class="product-card" href="product.html?id=${p.id}">
      <div class="product-media">
        ${p.badge ? `<span class="product-badge">${p.badge}</span>` : ""}
        <img src="${p.cardImage}" alt="${p.name}" loading="lazy" draggable="false">
      </div>
      <div class="product-body">
        <div class="product-cat">${p.categoryLabel}</div>
        <div class="product-title-row">
          <h3 class="product-title">${p.name}</h3>
          <div class="product-price">€${p.price}</div>
        </div>
        <p class="product-material">${p.material}</p>
        <div class="product-footer">
          <div class="swatch-row">${swatches}</div>
          <span class="view-link">View Details →</span>
        </div>
      </div>
    </a>
  `;
}

// ===== Home =====
function initHomePage() {
  const grid = document.getElementById("featuredGrid");
  if (grid) grid.innerHTML = PRODUCTS.map(renderProductCard).join("");
}

// ===== Category =====
function initCategoryPage(page) {
  const grid = document.getElementById("categoryGrid");
  if (!grid) return;
  const list = PRODUCTS.filter(p => p.category === page);
  grid.innerHTML = list.map(renderProductCard).join("");
}

// ===== Product Detail =====
let activeProduct = null;
let activeColor = null;

function initProductPage() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id") || PRODUCTS[0].id;
  activeProduct = PRODUCTS.find(p => p.id === id) || PRODUCTS[0];
  activeColor = activeProduct.colors[0];
  renderProductDetail();
}

function renderProductDetail() {
  const p = activeProduct;
  document.title = `${p.name} · €${p.price}`;

  const heroImg = document.getElementById("heroPhotoImg");
  heroImg.src = p.heroImage;
  heroImg.alt = p.name;
  heroImg.draggable = false;

  const heroWrap = document.getElementById("heroPhotoWrap");
  heroWrap.dataset.lightboxSrc = p.heroImage;
  heroWrap.dataset.lightboxTitle = p.name;

  document.getElementById("pCategory").textContent = p.categoryLabel;
  document.getElementById("pTitle").textContent = p.name;
  document.getElementById("pDesc").textContent = p.summary;
  document.getElementById("pPrice").textContent = `€${p.price}`;
  document.getElementById("pSub").textContent = `${p.material} · ${p.colors.length} Colors`;

  const miniList = document.getElementById("miniSpecs");
  miniList.innerHTML = Object.entries(p.specs).slice(0, 5)
    .map(([k, v]) => `<li><span>${k}</span><span>${v}</span></li>`).join("");

  updateStageImage();

  const colorGrid = document.getElementById("colorGrid");
  colorGrid.classList.toggle("cols-3", p.colors.length <= 3);
  colorGrid.innerHTML = p.colors.map(c => `
    <button class="color-card ${c.id === activeColor.id ? "active" : ""}" data-color-id="${c.id}" onclick="selectColor('${c.id}')">
      <div class="color-card-preview">
        <img src="${c.image}" alt="${c.name}" draggable="false">
      </div>
      <div class="color-card-meta">
        <span class="dot" style="background:${c.hex}"></span>
        <span>${c.name}</span>
      </div>
    </button>
  `).join("");

  const leatherImg = p.id === "flap-bag"
    ? "images/bags/flap-bag/leather.webp"
    : p.id === "derby-wide"
      ? "images/shoes/derby-wide/detail-02.webp"
      : "images/clothes/color-01.webp";

  document.getElementById("craftImg").src = leatherImg;
  document.getElementById("craftImg").draggable = false;

  const craftWrap = document.getElementById("craftWrap");
  craftWrap.dataset.lightboxSrc = leatherImg;
  craftWrap.dataset.lightboxTitle = "Material & Craft Standard";

  const detailsGrid = document.getElementById("detailsGrid");
  detailsGrid.innerHTML = p.detailCards.map(d => `
    <article class="detail-card" data-lightbox-src="${d.image}" data-lightbox-title="${d.title}">
      <div class="detail-img">
        <img src="${d.image}" alt="${d.title}" loading="lazy" draggable="false">
      </div>
      <div class="detail-text">
        <h3>${d.title}</h3>
        <p>${d.text}</p>
      </div>
    </article>
  `).join("");

  const paramSection = document.getElementById("paramImageSection");
  if (p.parameterImage) {
    paramSection.classList.remove("hidden");
    const img = document.getElementById("paramImage");
    img.src = p.parameterImage;
    img.draggable = false;
    const wrap = document.getElementById("paramImageWrap");
    wrap.dataset.lightboxSrc = p.parameterImage;
    wrap.dataset.lightboxTitle = `${p.name} · Sizing & Structure`;
  } else {
    paramSection.classList.add("hidden");
  }

  const lookbookGrid = document.getElementById("lookbookGrid");
  lookbookGrid.innerHTML = p.lookbookImages.map(l => `
    <div class="look-card" data-lightbox-src="${l.src}" data-lightbox-title="${l.caption}">
      <img src="${l.src}" alt="${l.caption}" loading="lazy" draggable="false">
      <div class="look-caption">${l.caption} <span>Click to Zoom</span></div>
    </div>
  `).join("");
}

function updateStageImage() {
  const img = document.getElementById("stageImg");
  img.src = activeColor.image;
  img.alt = `${activeProduct.name} - ${activeColor.name}`;
  img.draggable = false;

  document.getElementById("activeDot").style.background = activeColor.hex;
  document.getElementById("activeColorName").textContent = activeColor.name;

  const stage = document.getElementById("studioStage");
  stage.dataset.lightboxSrc = activeColor.image;
  stage.dataset.lightboxTitle = `${activeProduct.name} · ${activeColor.name}`;
  stage.dataset.lightboxCaption = `${activeColor.name} · €${activeProduct.price}`;
}

function selectColor(id) {
  const found = activeProduct.colors.find(c => c.id === id);
  if (!found) return;
  activeColor = found;
  updateStageImage();
  document.querySelectorAll(".color-card").forEach(el => {
    el.classList.toggle("active", el.dataset.colorId === id);
  });
}

function openProductZoom() {
  openLightbox(
    activeColor.image,
    `${activeProduct.name} · ${activeColor.name}`,
    `${activeColor.name} · €${activeProduct.price}`
  );
}

function openProductParams() {
  const p = activeProduct;
  const rows = Object.entries(p.specs).map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join("");
  const actions = `
    <button class="btn btn-dark" onclick="closeParams(); openProductZoom();">Zoom Image</button>
    <button class="btn btn-outline" onclick="closeParams()">Close</button>
  `;
  openSpecModal("Specifications", p.name, `${p.categoryLabel} · €${p.price} EUR`, rows, actions);
}