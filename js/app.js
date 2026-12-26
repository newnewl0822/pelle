let PRODUCTS = [];
const WISHLIST_KEY = "firenze_wishlist_v1";

document.addEventListener("DOMContentLoaded", async () => {
  document.addEventListener("gesturestart", (e) => e.preventDefault(), { passive: false });
  document.addEventListener("touchmove", (e) => {
    if (e.touches.length > 1 && !e.target.closest(".lightbox")) {
      e.preventDefault();
    }
  }, { passive: false });

  document.addEventListener("contextmenu", (e) => {
    if (e.target.tagName === "IMG" || e.target.closest(".lightbox")) {
      e.preventDefault();
    }
  });
  document.addEventListener("dragstart", (e) => e.preventDefault());

  initLightboxEvents();
  ensureWishlistUI();

  try {
    const res = await fetch("products.json", { cache: "no-cache" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    PRODUCTS = await res.json();
  } catch (err) {
    console.error("Failed to load products.json:", err);
    const main = document.querySelector("main");
    if (main) {
      main.innerHTML = `
        <div style="max-width:680px;margin:60px auto;padding:24px;text-align:center;font-family:system-ui;">
          <h2>Could not load products.json</h2>
          <p>请通过本地服务器或部署后的网址打开，不要直接双击 html 文件。</p>
          <pre style="background:#eee;padding:12px;border-radius:4px;text-align:left;">cd ~/Desktop/firenze-site\npython3 -m http.server 8000</pre>
          <p>然后访问 <strong>http://localhost:8000</strong></p>
        </div>`;
    }
    return;
  }

  const page = document.body.dataset.page;
  if (page === "home") initHomePage();
  if (page === "bags" || page === "shoes" || page === "clothes") initCategoryPage(page);
  if (page === "product") initProductPage();

  refreshWishlistUI();
});

// ===== Wishlist =====
function getWishlistIds() {
  try {
    const raw = localStorage.getItem(WISHLIST_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveWishlistIds(ids) {
  try {
    localStorage.setItem(WISHLIST_KEY, JSON.stringify(ids));
  } catch (err) {
    console.warn("Wishlist save failed", err);
  }
}

function isWishlisted(id) {
  return getWishlistIds().includes(id);
}

function toggleWishlist(id, evt) {
  if (evt) {
    evt.preventDefault();
    evt.stopPropagation();
  }
  let ids = getWishlistIds();
  const exists = ids.includes(id);
  if (exists) {
    ids = ids.filter(x => x !== id);
    showToast("Removed from wishlist");
  } else {
    ids.push(id);
    showToast("Added to wishlist");
  }
  saveWishlistIds(ids);
  refreshWishlistUI();
}

function ensureWishlistUI() {
  const navLinks = document.querySelector(".nav-links");
  if (navLinks && !document.querySelector(".wishlist-nav-btn")) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "wishlist-nav-btn";
    btn.title = "Wishlist";
    btn.setAttribute("aria-label", "Open wishlist");
    btn.innerHTML = `<span class="wishlist-heart">♡</span><span class="wishlist-word">Wishlist</span> <span class="wishlist-count">0</span>`;
    btn.onclick = openWishlist;
    navLinks.appendChild(btn);
  }

  if (!document.getElementById("wishlistModal")) {
    const modal = document.createElement("div");
    modal.className = "modal-backdrop";
    modal.id = "wishlistModal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.innerHTML = `
      <div class="modal-panel wishlist-panel">
        <button class="modal-close" onclick="closeWishlist()" aria-label="Close">✕</button>
        <div class="eyebrow">Saved Items</div>
        <h3>Wishlist</h3>
        <p id="wishlistSubtitle" style="font-size: 13.5px; color: var(--ink-soft);"></p>
        <div class="wishlist-list" id="wishlistList"></div>
      </div>
    `;
    modal.addEventListener("click", (e) => {
      if (e.target.id === "wishlistModal") closeWishlist();
    });
    document.body.appendChild(modal);
  }

  if (!document.getElementById("toast")) {
    const toast = document.createElement("div");
    toast.id = "toast";
    toast.className = "toast";
    document.body.appendChild(toast);
  }
}

let toastTimer = null;
function showToast(msg) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 1800);
}

function openWishlist() {
  renderWishlistModal();
  const modal = document.getElementById("wishlistModal");
  if (!modal) return;
  modal.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeWishlist() {
  const modal = document.getElementById("wishlistModal");
  if (!modal) return;
  modal.classList.remove("open");
  if (!document.getElementById("lightbox")?.classList.contains("open")) {
    document.body.style.overflow = "";
  }
}

function renderWishlistModal() {
  const listEl = document.getElementById("wishlistList");
  const subEl = document.getElementById("wishlistSubtitle");
  if (!listEl) return;

  const ids = getWishlistIds();
  const items = ids.map(id => PRODUCTS.find(p => p.id === id)).filter(Boolean);

  if (subEl) {
    subEl.textContent = items.length
      ? `${items.length} saved piece${items.length > 1 ? "s" : ""} · saved on this device`
      : "Saved on this device";
  }

  if (!items.length) {
    listEl.innerHTML = `<p class="wishlist-empty">No saved items yet. Tap the ♡ on any piece to keep it here.</p>`;
    return;
  }

  listEl.innerHTML = items.map(p => `
    <div class="wishlist-item">
      <a href="product.html?id=${p.id}" onclick="closeWishlist()" aria-label="${p.name}">
        <img class="wishlist-thumb" src="${p.cardImage || p.heroImage}" alt="${p.name}" draggable="false">
      </a>
      <div class="wishlist-info">
        <div class="wishlist-cat">${p.categoryLabel || p.category}</div>
        <a class="wishlist-name" href="product.html?id=${p.id}" onclick="closeWishlist()">${p.name}</a>
        <div class="wishlist-price">€${p.price}</div>
      </div>
      <div class="wishlist-actions">
        <a class="btn btn-outline wishlist-view-btn" href="product.html?id=${p.id}" onclick="closeWishlist()">View</a>
        <button type="button" class="wishlist-remove-btn" onclick="toggleWishlist('${p.id}')">Remove</button>
      </div>
    </div>
  `).join("");
}

function refreshWishlistUI() {
  const ids = getWishlistIds();

  document.querySelectorAll(".wishlist-count").forEach(el => {
    el.textContent = String(ids.length);
  });

  document.querySelectorAll(".wishlist-nav-btn").forEach(btn => {
    const heart = btn.querySelector(".wishlist-heart");
    if (heart) heart.textContent = ids.length ? "♥" : "♡";
  });

  document.querySelectorAll(".wishlist-btn[data-product-id]").forEach(btn => {
    const id = btn.dataset.productId;
    const active = ids.includes(id);
    btn.classList.toggle("active", active);
    btn.textContent = active ? "♥" : "♡";
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });

  const detailBtn = document.getElementById("detailWishlistBtn");
  if (detailBtn && activeProduct) {
    const active = ids.includes(activeProduct.id);
    detailBtn.innerHTML = active ? "♥ Saved in Wishlist" : "♡ Add to Wishlist";
    detailBtn.classList.toggle("btn-dark", active);
    detailBtn.classList.toggle("btn-outline", !active);
  }

  const modal = document.getElementById("wishlistModal");
  if (modal && modal.classList.contains("open")) renderWishlistModal();
}

// ===== Lightbox =====
let lbZoom = 1, lbPanX = 0, lbPanY = 0;
let lbMode = null;
let panStartX = 0, panStartY = 0, startPanX = 0, startPanY = 0;
let pinchStartDist = 1, pinchStartZoom = 1;
let mouseDragging = false, mouseStartX = 0, mouseStartY = 0;
let lbDownX = 0, lbDownY = 0, lbMoved = false, lbIsPinching = false, lastTouchTime = 0;

function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
function getTouchDist(t1, t2) { return Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY); }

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
  lbZoom = 1; lbPanX = 0; lbPanY = 0;
  applyLbTransform();

  lb.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeLightbox() {
  const lb = document.getElementById("lightbox");
  if (!lb) return;
  lb.classList.remove("open");
  if (!document.getElementById("paramModal")?.classList.contains("open") &&
      !document.getElementById("wishlistModal")?.classList.contains("open")) {
    document.body.style.overflow = "";
  }
}

function initLightboxEvents() {
  const lb = document.getElementById("lightbox");
  const viewport = document.getElementById("lbViewport");
  if (!lb || !viewport) return;

  viewport.addEventListener("wheel", (e) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.2 : -0.2;
    lbZoom = clamp(+(lbZoom + delta).toFixed(2), 1, 5);
    if (lbZoom === 1) { lbPanX = 0; lbPanY = 0; }
    applyLbTransform();
  }, { passive: false });

  viewport.addEventListener("touchstart", (e) => {
    lastTouchTime = Date.now();
    if (e.touches.length === 2) {
      e.preventDefault();
      lbMode = "pinch";
      lbIsPinching = true;
      lbMoved = true;
      pinchStartDist = getTouchDist(e.touches[0], e.touches[1]);
      pinchStartZoom = lbZoom;
    } else if (e.touches.length === 1) {
      lbDownX = e.touches[0].clientX;
      lbDownY = e.touches[0].clientY;
      lbMoved = false;
      lbIsPinching = false;
      if (lbZoom > 1) {
        lbMode = "pan";
        panStartX = e.touches[0].clientX;
        panStartY = e.touches[0].clientY;
        startPanX = lbPanX;
        startPanY = lbPanY;
      }
    }
  }, { passive: false });

  viewport.addEventListener("touchmove", (e) => {
    lastTouchTime = Date.now();
    if (e.touches.length === 2) {
      e.preventDefault();
      lbMoved = true;
      lbIsPinching = true;
      if (lbMode !== "pinch") {
        lbMode = "pinch";
        pinchStartDist = getTouchDist(e.touches[0], e.touches[1]);
        pinchStartZoom = lbZoom;
      }
      const dist = getTouchDist(e.touches[0], e.touches[1]);
      lbZoom = clamp(pinchStartZoom * (dist / pinchStartDist), 1, 5);
      if (lbZoom === 1) { lbPanX = 0; lbPanY = 0; }
      applyLbTransform();
    } else if (e.touches.length === 1) {
      if (Math.hypot(e.touches[0].clientX - lbDownX, e.touches[0].clientY - lbDownY) > 8) {
        lbMoved = true;
      }
      if (lbMode === "pan" && lbZoom > 1) {
        e.preventDefault();
        lbPanX = startPanX + (e.touches[0].clientX - panStartX);
        lbPanY = startPanY + (e.touches[0].clientY - panStartY);
        applyLbTransform();
      }
    }
  }, { passive: false });

  viewport.addEventListener("touchend", (e) => {
    lastTouchTime = Date.now();
    if (e.touches.length === 0) {
      const wasPinching = lbIsPinching;
      lbMode = null;
      lbIsPinching = false;
      if (!lbMoved && !wasPinching && lb.classList.contains("open")) {
        closeLightbox();
      }
    } else if (e.touches.length === 1 && lbZoom > 1) {
      lbMode = "pan";
      panStartX = e.touches[0].clientX;
      panStartY = e.touches[0].clientY;
      startPanX = lbPanX;
      startPanY = lbPanY;
      lbDownX = e.touches[0].clientX;
      lbDownY = e.touches[0].clientY;
      lbMoved = true;
    }
  });

  viewport.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    lbDownX = e.clientX;
    lbDownY = e.clientY;
    lbMoved = false;
    if (lbZoom > 1) {
      mouseDragging = true;
      mouseStartX = e.clientX - lbPanX;
      mouseStartY = e.clientY - lbPanY;
      viewport.classList.add("dragging");
    }
  });

  window.addEventListener("mousemove", (e) => {
    if (Math.hypot(e.clientX - lbDownX, e.clientY - lbDownY) > 6) {
      lbMoved = true;
    }
    if (!mouseDragging) return;
    lbPanX = e.clientX - mouseStartX;
    lbPanY = e.clientY - mouseStartY;
    applyLbTransform();
  });

  window.addEventListener("mouseup", (e) => {
    if (Date.now() - lastTouchTime < 500) return;
    if (mouseDragging) {
      mouseDragging = false;
      viewport.classList.remove("dragging");
    }
    if (!lbMoved && lb.classList.contains("open")) {
      const rect = viewport.getBoundingClientRect();
      if (e.clientX >= rect.left && e.clientX <= rect.right &&
          e.clientY >= rect.top && e.clientY <= rect.bottom) {
        closeLightbox();
      }
    }
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeLightbox();
      closeParams();
      closeWishlist();
    }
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
  if (!document.getElementById("lightbox")?.classList.contains("open") &&
      !document.getElementById("wishlistModal")?.classList.contains("open")) {
    document.body.style.overflow = "";
  }
}

// ===== Product Card =====
function renderProductCard(p) {
  const swatches = (p.colors || []).map(c =>
    `<span class="swatch-dot" style="background:${c.hex}"></span>`
  ).join("");
  const active = isWishlisted(p.id);

  return `
    <article class="product-card">
      <button type="button"
              class="wishlist-btn ${active ? "active" : ""}"
              data-product-id="${p.id}"
              onclick="toggleWishlist('${p.id}', event)"
              aria-label="Add to wishlist">
        ${active ? "♥" : "♡"}
      </button>
      <a class="product-card-link" href="product.html?id=${p.id}">
        <div class="product-media">
          ${p.badge ? `<span class="product-badge">${p.badge}</span>` : ""}
          <img src="${p.cardImage || p.heroImage}" alt="${p.name}" loading="lazy" draggable="false">
        </div>
        <div class="product-body">
          <div class="product-cat">${p.categoryLabel || p.category}</div>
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
    </article>
  `;
}

// ===== Home =====
function initHomePage() {
  const grid = document.getElementById("featuredGrid");
  if (grid) {
    grid.innerHTML = PRODUCTS
      .filter(p => p.featured !== false)
      .map(renderProductCard)
      .join("");
  }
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
  if (!activeProduct) return;

  activeColor = (activeProduct.colors && activeProduct.colors[0]) || {
    id: "default",
    name: "Default",
    hex: "#7d5d3b",
    image: activeProduct.heroImage
  };

  if (!activeProduct.colors || !activeProduct.colors.length) {
    activeProduct.colors = [activeColor];
  }

  renderProductDetail();
}

function normalizeImgPath(src) {
  return String(src || "").trim().replace(/^\.?\//, "");
}

function renderProductDetail() {
  const p = activeProduct;
  const colors = p.colors || [];
  document.title = `${p.name} · €${p.price}`;

  const shownImages = new Set();
  const norm = normalizeImgPath;

  // Hero
  const heroImg = document.getElementById("heroPhotoImg");
  heroImg.src = p.heroImage;
  heroImg.alt = p.name;
  heroImg.draggable = false;
  if (p.heroImage) shownImages.add(norm(p.heroImage));

  const heroWrap = document.getElementById("heroPhotoWrap");
  heroWrap.dataset.lightboxSrc = p.heroImage;
  heroWrap.dataset.lightboxTitle = p.name;

  document.getElementById("pCategory").textContent = p.categoryLabel || p.category;
  document.getElementById("pTitle").textContent = p.name;
  document.getElementById("pDesc").textContent = p.summary;

  const colorCount = colors.length;
  const countText = `${colorCount} ${colorCount === 1 ? "Color" : "Colors"}`;
  document.getElementById("pSub").textContent = p.material
    ? `${p.material} · ${countText}`
    : countText;

  document.getElementById("pPrice").textContent = `€${p.price}`;

  const miniList = document.getElementById("miniSpecs");
  const mergedSpecs = { ...(p.specs || {}), "Price": `€${p.price} EUR` };
  miniList.innerHTML = Object.entries(mergedSpecs).slice(0, 5)
    .map(([k, v]) => `<li><span>${k}</span><span>${v}</span></li>`).join("");

  // Wishlist button in hero
  const btnGroup = document.querySelector(".hero-copy .btn-group");
  if (btnGroup && !document.getElementById("detailWishlistBtn")) {
    const btn = document.createElement("button");
    btn.id = "detailWishlistBtn";
    btn.type = "button";
    btn.className = "btn btn-outline";
    btn.onclick = () => toggleWishlist(activeProduct.id);
    btnGroup.appendChild(btn);
  }

  // Stage + colors
  updateStageImage();
  if (activeColor?.image) shownImages.add(norm(activeColor.image));

  const stageWrap = document.getElementById("studioStage");
  const stageDuplicate =
    colors.length === 1 &&
    colors[0]?.image &&
    norm(colors[0].image) === norm(p.heroImage);

  if (stageWrap) {
    stageWrap.classList.toggle("hidden", Boolean(stageDuplicate));
  }

  const studioLeft = document.querySelector(".studio-left");
  const studioGrid = document.querySelector(".studio-grid");
  if (studioLeft) studioLeft.classList.toggle("hidden", Boolean(stageDuplicate));
  if (studioGrid) studioGrid.classList.toggle("single-col", Boolean(stageDuplicate));

  const colorGrid = document.getElementById("colorGrid");
  if (colors.length <= 1) {
    colorGrid.classList.add("hidden");
    colorGrid.innerHTML = "";
  } else {
    colorGrid.classList.remove("hidden");
    colorGrid.classList.toggle("cols-3", colors.length <= 3);
    colorGrid.innerHTML = colors.map(c => `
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
  }

  // Details: 合并 detailImages 和 detailCards，仅图片，去重
  const detailsSection = document.getElementById("details");
  const detailsGrid = document.getElementById("detailsGrid");
  const combinedDetailImages = [
    ...(p.detailImages || []),
    ...(p.detailCards || []).map(d => (typeof d === "string" ? d : d.image))
  ].filter(Boolean);

  const rawDetailImages = [...new Set(combinedDetailImages)];
  const detailImages = rawDetailImages.filter(src => {
    const n = norm(src);
    if (shownImages.has(n)) return false;
    shownImages.add(n);
    return true;
  });

  detailsGrid.classList.toggle("single", detailImages.length === 1);

  if (detailImages.length) {
    detailsSection.classList.remove("hidden");
    detailsGrid.innerHTML = detailImages.map((src, idx) => `
      <article class="detail-card image-only"
               data-lightbox-src="${src}"
               data-lightbox-title="${p.name} · Detail ${idx + 1}">
        <div class="detail-img">
          <img src="${src}" alt="${p.name} detail ${idx + 1}" loading="lazy" draggable="false">
        </div>
      </article>
    `).join("");
  } else {
    detailsSection.classList.add("hidden");
    detailsGrid.innerHTML = "";
  }

  // Parameter image
  const paramSection = document.getElementById("paramImageSection");
  if (p.parameterImage && !shownImages.has(norm(p.parameterImage))) {
    shownImages.add(norm(p.parameterImage));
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

  // Lookbook
  const lookbookSection = document.getElementById("lookbook");
  const lookbookGrid = document.getElementById("lookbookGrid");
  const rawLookbook = p.lookbookImages || [];
  const lookbookItems = rawLookbook.filter(l => {
    if (!l || !l.src) return false;
    const n = norm(l.src);
    if (shownImages.has(n)) return false;
    shownImages.add(n);
    return true;
  });

  lookbookGrid.classList.toggle("single", lookbookItems.length === 1);

  if (lookbookItems.length) {
    lookbookSection.classList.remove("hidden");
    lookbookGrid.innerHTML = lookbookItems.map(l => `
      <div class="look-card" data-lightbox-src="${l.src}" data-lightbox-title="${l.caption || ""}">
        <img src="${l.src}" alt="${l.caption || ""}" loading="lazy" draggable="false">
        <div class="look-caption">${l.caption || ""} <span>Click to Zoom</span></div>
      </div>
    `).join("");
  } else {
    lookbookSection.classList.add("hidden");
    lookbookGrid.innerHTML = "";
  }
}

function updateStageImage() {
  const img = document.getElementById("stageImg");
  const src = activeColor?.image || activeProduct.heroImage;
  img.src = src;
  img.alt = `${activeProduct.name} - ${activeColor.name}`;
  img.draggable = false;

  document.getElementById("activeDot").style.background = activeColor.hex;
  document.getElementById("activeColorName").textContent = activeColor.name;

  const stage = document.getElementById("studioStage");
  stage.dataset.lightboxSrc = src;
  stage.dataset.lightboxTitle = `${activeProduct.name} · ${activeColor.name}`;
  stage.dataset.lightboxCaption = `${activeColor.name} · €${activeProduct.price}`;
}

function selectColor(id) {
  const found = (activeProduct.colors || []).find(c => c.id === id);
  if (!found) return;
  activeColor = found;
  updateStageImage();
  document.querySelectorAll(".color-card").forEach(el => {
    el.classList.toggle("active", el.dataset.colorId === id);
  });
}

function openProductZoom() {
  openLightbox(
    activeColor.image || activeProduct.heroImage,
    `${activeProduct.name} · ${activeColor.name}`,
    `${activeColor.name} · €${activeProduct.price}`
  );
}

function openProductParams() {
  const p = activeProduct;
  const mergedSpecs = { ...(p.specs || {}), "Price": `€${p.price} EUR` };
  const rows = Object.entries(mergedSpecs)
    .map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join("");
  const actions = `
    <button class="btn btn-dark" onclick="closeParams()">Close</button>
  `;
  openSpecModal("Specifications", p.name, `${p.categoryLabel || p.category} · €${p.price} EUR`, rows, actions);
}