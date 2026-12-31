let PRODUCTS = [];
const tr = (key, params) => window.siteT ? window.siteT(key, params) : key;

function localizedCategory(product) {
  const category = String(product.category || "").toLowerCase();
  const key = category === "bags" || category === "shoes" || category === "clothes"
    ? `category.${category}`
    : null;
  return key ? tr(key) : (product.categoryLabel || product.category);
}

document.addEventListener("site-language-change", () => {
  window.refreshLocalizedContent?.();
  refreshWishlistUI();
});

async function loadProducts() {
  const { data, error } = await window.supabaseClient
    .from("products")
    .select("*")
    .eq("published", true)
    .order("sort_order", { ascending: true });
  if (error) throw error;

  return (data || [])
    .map(rowToProduct)
    .filter(p => {
      const hasImage =
        !!(p.heroImage || p.cardImage) ||
        (p.colors || []).some(c => c && c.image);
      return hasImage;
    });
}

function rowToProduct(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    categoryLabel: row.category_label || row.category,
    price: Number(row.price) || 0,
    material: row.material || "",
    badge: row.badge || "",
    summary: row.summary || "",
    featured: row.featured !== false,
    carousel: row.carousel === null ? undefined : row.carousel,
    heroImage: row.hero_image || "",
    cardImage: row.card_image || "",
    colors: Array.isArray(row.colors) ? row.colors : [],
    detailImages: Array.isArray(row.detail_images) ? row.detail_images : [],
    detailCards: Array.isArray(row.detail_cards) ? row.detail_cards : [],
    lookbookImages: Array.isArray(row.lookbook_images) ? row.lookbook_images : [],
    specs: row.specs && typeof row.specs === "object" ? row.specs : {}
  };
}
const WISHLIST_KEY = "firenze_wishlist_v1";

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

document.addEventListener("DOMContentLoaded", async () => {
  document.addEventListener("error", (event) => {
    if (event.target instanceof HTMLImageElement) {
      event.target.hidden = true;
      event.target.closest(".product-media")?.classList.remove("is-loading");
    }
  }, true);
  document.addEventListener("load", (event) => {
    if (event.target instanceof HTMLImageElement) {
      event.target.closest(".product-media")?.classList.remove("is-loading");
    }
  }, true);
  document.addEventListener("contextmenu", (e) => {
    if (e.target.tagName === "IMG" || e.target.closest(".lightbox")) {
      e.preventDefault();
    }
  });
  document.addEventListener("dragstart", (e) => e.preventDefault());

  initLightboxEvents();
  ensureWishlistUI();

try {
  PRODUCTS = await loadProducts();
} catch (err) {
  console.error("Failed to load products from Supabase:", err);
  const main = document.querySelector("main");
  if (main) {
    main.innerHTML = `
      <div style="max-width:680px;margin:60px auto;padding:24px;text-align:center;font-family:system-ui;">
        <h2>${tr("error.products")}</h2>
        <p>${tr("error.supabase")}</p>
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
    showToast(tr("toast.removed"));
  } else {
    ids.push(id);
    showToast(tr("toast.added"));
  }
  saveWishlistIds(ids);
  refreshWishlistUI();
  window.refreshLocalizedContent = renderProductDetail;
}

function ensureWishlistUI() {
  const navLinks = document.querySelector(".nav-links");
  if (navLinks && !document.querySelector(".wishlist-nav-btn")) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "wishlist-nav-btn";
    btn.title = tr("nav.wishlist");
    btn.setAttribute("aria-label", tr("nav.openWishlist"));
    btn.innerHTML = `<span class="wishlist-heart">♡</span><span class="wishlist-word">${tr("nav.wishlist")}</span> <span class="wishlist-count">0</span>`;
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
        <button class="modal-close" onclick="closeWishlist()" aria-label="${tr("modal.close")}">✕</button>
        <div class="eyebrow">${tr("wishlist.savedItems")}</div>
        <h3>${tr("nav.wishlist")}</h3>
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
      ? tr(items.length === 1 ? "wishlist.subtitleOne" : "wishlist.subtitleMany", { count: items.length })
      : tr("wishlist.device");
  }

  if (!items.length) {
    listEl.innerHTML = `<p class="wishlist-empty">${tr("wishlist.empty")}</p>`;
    return;
  }

  listEl.innerHTML = items.map(p => `
    <div class="wishlist-item">
      <a href="product.html?id=${encodeURIComponent(p.id)}" onclick="closeWishlist()" aria-label="${esc(p.name)}">
        <img class="wishlist-thumb" src="${esc(p.cardImage || p.heroImage)}" alt="${esc(p.name)}" draggable="false">
      </a>
      <div class="wishlist-info">
        <div class="wishlist-cat">${esc(localizedCategory(p))}</div>
        <a class="wishlist-name" href="product.html?id=${encodeURIComponent(p.id)}" onclick="closeWishlist()">${esc(p.name)}</a>
        <div class="wishlist-price">€${p.price}</div>
      </div>
      <div class="wishlist-actions">
        <a class="btn btn-outline wishlist-view-btn" href="product.html?id=${encodeURIComponent(p.id)}" onclick="closeWishlist()">${tr("wishlist.view")}</a>
        <button type="button" class="wishlist-remove-btn" onclick="toggleWishlist('${esc(p.id)}')">${tr("wishlist.remove")}</button>
      </div>
    </div>
  `).join("");
}

function refreshWishlistUI() {
  const ids = getWishlistIds();

  document.querySelectorAll(".wishlist-nav-btn").forEach(btn => {
    btn.title = tr("nav.wishlist");
    btn.setAttribute("aria-label", tr("nav.openWishlist"));
    const word = btn.querySelector(".wishlist-word");
    if (word) word.textContent = tr("nav.wishlist");
  });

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
    btn.setAttribute("aria-label", active ? tr("product.savedWishlist") : tr("card.wishlist"));
  });

  const detailBtn = document.getElementById("detailWishlistBtn");
  if (detailBtn && activeProduct) {
    const active = ids.includes(activeProduct.id);
    detailBtn.innerHTML = active ? tr("product.savedWishlist") : tr("product.addWishlist");
  }

  const modal = document.getElementById("wishlistModal");
  if (modal) {
    modal.querySelector(".eyebrow").textContent = tr("wishlist.savedItems");
    modal.querySelector("h3").textContent = tr("nav.wishlist");
    modal.querySelector(".modal-close").setAttribute("aria-label", tr("modal.close"));
  }
  if (modal && modal.classList.contains("open")) renderWishlistModal();

  const paramsModal = document.getElementById("paramModal");
  if (paramsModal?.classList.contains("open")) {
    document.getElementById("paramEyebrow").textContent = tr("modal.specifications");
    paramsModal.querySelector(".modal-close").setAttribute("aria-label", tr("modal.close"));
    paramsModal.querySelector("#paramActions .btn")?.replaceChildren(tr("modal.close"));
  }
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

  stage.innerHTML = `<img src="${esc(src)}" alt="${esc(title || "")}" draggable="false">` +
    (caption ? `<div class="lb-caption">${esc(caption)}</div>` : "");

  lbTitle.textContent = title || tr("modal.imagePreview");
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
      trigger.dataset.lightboxTitle || tr("modal.detailZoom"),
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
    `<span class="swatch-dot" style="background:${esc(c.hex)}"></span>`
  ).join("");
  const active = isWishlisted(p.id);

  return `
    <article class="product-card">
      <button type="button"
              class="wishlist-btn ${active ? "active" : ""}"
              data-product-id="${esc(p.id)}"
              onclick="toggleWishlist('${esc(p.id)}', event)"
              aria-label="${tr("card.wishlist")}">
        ${active ? "♥" : "♡"}
      </button>
      <a class="product-card-link" href="product.html?id=${encodeURIComponent(p.id)}">
        <div class="product-media is-loading">
          ${p.badge ? `<span class="product-badge">${esc(p.badge)}</span>` : ""}
          <img src="${esc(p.cardImage || p.heroImage)}" alt="${esc(p.name)}" loading="lazy" decoding="async" draggable="false">
        </div>
        <div class="product-body">
          <div class="product-cat">${esc(localizedCategory(p))}</div>
          <div class="product-title-row">
            <h3 class="product-title">${esc(p.name)}</h3>
            <div class="product-price">€${p.price}</div>
          </div>
          <p class="product-material">${esc(p.material)}</p>
          <div class="product-footer">
            <div class="swatch-row">${swatches}</div>
            <span class="view-link">${tr("card.view")}</span>
          </div>
        </div>
      </a>
    </article>
  `;
}

// ===== Home =====
let homeCarouselTimer = null;

function initHomePage() {
  const grid = document.getElementById("featuredGrid");
  if (grid) {
    grid.innerHTML = PRODUCTS
      .filter(p => p.featured !== false)
      .map(renderProductCard)
      .join("");
  }
  window.refreshLocalizedContent = initHomePage;
  initHomeCarousel();
}

function initHomeCarousel() {
  const el = document.getElementById("homeCarousel");
  if (!el) return;
  if (homeCarouselTimer) clearInterval(homeCarouselTimer);
  homeCarouselTimer = null;

  const items = PRODUCTS.filter(p => {
    const img = p.heroImage || p.cardImage;
    if (!img) return false;
    return p.carousel === undefined ? p.featured !== false : p.carousel !== false;
  });

  if (!items.length) {
    el.innerHTML = `
      <span class="visual-tag">Firenze Leather Atelier</span>
    `;
    return;
  }

  el.innerHTML = items.map((p, idx) => `
    <a class="hero-slide ${idx === 0 ? "active" : ""}" href="product.html?id=${encodeURIComponent(p.id)}">
      <img src="${esc(p.heroImage || p.cardImage)}" alt="${esc(p.name)}" loading="${idx === 0 ? "eager" : "lazy"}" fetchpriority="${idx === 0 ? "high" : "auto"}" decoding="async" draggable="false">
      <div class="hero-slide-info">
        <span class="hero-slide-cat">${esc(p.categoryLabel || p.category || "")}</span>
        <strong>${esc(p.name)}</strong>
        <span>€${p.price}</span>
      </div>
    </a>
  `).join("") + `
    <div class="hero-dots">
      ${items.map((_, idx) => `
        <button type="button" class="hero-dot ${idx === 0 ? "active" : ""}" data-idx="${idx}" aria-label="${tr("count.slide", { count: idx + 1 })}"></button>
      `).join("")}
    </div>
    <span class="visual-tag">${tr("hero.clickProduct")}</span>
  `;

  const slides = Array.from(el.querySelectorAll(".hero-slide"));
  const dots = Array.from(el.querySelectorAll(".hero-dot"));
  let current = 0;

  function go(idx) {
    if (!slides.length) return;
    current = (idx + slides.length) % slides.length;
    slides.forEach((s, i) => {
      const active = i === current;
      s.classList.toggle("active", active);
      s.tabIndex = active ? 0 : -1;
      s.setAttribute("aria-hidden", String(!active));
    });
    dots.forEach((d, i) => d.classList.toggle("active", i === current));
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function updatePlayback() {
    const paused = document.hidden || el.matches(":hover") ||
      el.contains(document.activeElement) || reducedMotion.matches;
    if (paused || slides.length < 2) {
      if (homeCarouselTimer) clearInterval(homeCarouselTimer);
      homeCarouselTimer = null;
    } else if (!homeCarouselTimer) {
      homeCarouselTimer = setInterval(() => go(current + 1), 4200);
    }
  }

  go(0);
  dots.forEach(d => d.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    go(Number(d.dataset.idx));
    updatePlayback();
  }));

  el.addEventListener("mouseenter", updatePlayback);
  el.addEventListener("mouseleave", updatePlayback);
  el.addEventListener("focusin", updatePlayback);
  el.addEventListener("focusout", () => queueMicrotask(updatePlayback));
  document.addEventListener("visibilitychange", updatePlayback);
  reducedMotion.addEventListener("change", updatePlayback);
  updatePlayback();
}

// ===== Category =====
function initCategoryPage(page) {
  const grid = document.getElementById("categoryGrid");
  if (!grid) return;

  const search = document.getElementById("collectionSearch");
  const sort = document.getElementById("collectionSort");
  const description = document.getElementById("collectionDescription");
  const baseList = PRODUCTS.filter(p => p.category === page);

  function render() {
    const query = (search?.value || "").trim().toLocaleLowerCase();
    const sortBy = sort?.value || "featured";
    let list = baseList.filter(p => {
      const searchable = [p.name, p.material, p.summary, p.categoryLabel]
        .filter(Boolean).join(" ").toLocaleLowerCase();
      return !query || searchable.includes(query);
    });

    if (sortBy === "price-asc") list.sort((a, b) => a.price - b.price);
    if (sortBy === "price-desc") list.sort((a, b) => b.price - a.price);
    if (sortBy === "name") list.sort((a, b) => a.name.localeCompare(b.name, window.siteLanguage?.() || "en"));

    grid.innerHTML = list.length
      ? list.map(renderProductCard).join("")
      : `<p class="collection-empty" role="status">${tr("collection.empty")}</p>`;

    if (description) {
      const count = list.length || baseList.length;
      const piece = count === 1 ? tr("piece.one") : tr("piece.many");
      description.textContent = query
        ? tr("collection.found", { count: list.length, piece })
        : tr("collection.count", { count: baseList.length, piece });
    }
  }

  window.refreshLocalizedContent = render;
  search?.addEventListener("input", render);
  sort?.addEventListener("change", render);
  render();
}

// ===== Product Detail =====
let activeProduct = null;
let activeColor = null;
let stageImageSrc = "";

function initProductPage() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id") || (PRODUCTS[0] && PRODUCTS[0].id);
  activeProduct = PRODUCTS.find(p => p.id === id) || PRODUCTS[0];
  if (!activeProduct) return;

  if (!activeProduct.colors || !activeProduct.colors.length) {
    activeProduct.colors = [{
      id: "default",
      name: activeProduct.name || "Default",
      hex: "#7d5d3b",
      image: activeProduct.heroImage || activeProduct.cardImage || ""
    }];
  }

  activeColor = null;
  stageImageSrc = activeProduct.heroImage || activeProduct.cardImage || (activeProduct.colors[0] && activeProduct.colors[0].image) || "";
  renderProductDetail();
}

function normalizeImgPath(src) {
  return String(src || "").trim().replace(/^\.?\//, "");
}

function updateBackLinks(p) {
  const cat = p.category || "bags";
  const map = {
    bags: { page: "bags.html", label: "Bags" },
    shoes: { page: "shoes.html", label: "Shoes" },
    clothes: { page: "clothes.html", label: "Clothes" }
  };
  const info = map[cat] || { page: "index.html", label: "Collection" };
  document.querySelectorAll(".mobile-category-nav [data-category]").forEach(link => {
    if (link.dataset.category === cat) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  const backCategoryBtn = document.getElementById("backCategoryBtn");
  if (backCategoryBtn) {
    backCategoryBtn.href = info.page;
    backCategoryBtn.textContent = `← ${localizedCategory(p) || tr("nav.collection")}`;
  }
}

function renderProductDetail() {
  const p = activeProduct;
  const colors = p.colors || [];
  document.title = `${p.name} · €${p.price}`;

  updateBackLinks(p);

  const shownImages = new Set();
  const norm = normalizeImgPath;

  document.getElementById("pCategory").textContent = localizedCategory(p);
  document.getElementById("pTitle").textContent = p.name;
  document.getElementById("pPrice").textContent = `€${p.price}`;

  const colorCount = colors.length;
  const countText = tr(colorCount === 1 ? "product.colorsOne" : "product.colorsMany", { count: colorCount });
  document.getElementById("pSub").textContent = p.material
    ? `${p.material} · ${countText}`
    : countText;

  // 主图
  const heroSrc = p.heroImage || p.cardImage || "";
  if (heroSrc) shownImages.add(norm(heroSrc));
  colors.forEach(c => { if (c.image) shownImages.add(norm(c.image)); });

  updateStageImage();

  // 右侧缩略图：第一个放产品主图，后面放各颜色图（全部显示，不折叠）
  const colorGrid = document.getElementById("colorGrid");
  const colorMore = document.getElementById("colorMore");
  const colorItems = [];
  if (heroSrc) {
    colorItems.push({ id: "__hero__", name: "Product Image", image: heroSrc });
  }
  colors.forEach(c => colorItems.push(c));

  colorGrid.innerHTML = colorItems.map(item => {
    const isActive = item.id === "__hero__"
      ? !activeColor
      : (activeColor && item.id === activeColor.id);
    return `
      <button type="button"
              class="pdp-color-thumb ${isActive ? "active" : ""}"
              data-color-id="${esc(item.id)}"
              onclick="selectColor('${esc(item.id)}')"
              title="${esc(item.name)}">
        <img src="${esc(item.image || heroSrc)}" alt="${esc(item.name)}" loading="lazy" decoding="async" draggable="false">
      </button>
    `;
  }).join("");

  if (colorMore) {
    colorMore.hidden = true;
    colorMore.textContent = "";
  }

  // 左侧竖排色点
  const pdpThumbs = document.getElementById("pdpThumbs");
  if (pdpThumbs) {
    if (colors.length > 1) {
      pdpThumbs.classList.remove("hidden");
      pdpThumbs.innerHTML = colors.map(c => `
        <button type="button"
                class="pdp-thumb-dot ${activeColor && c.id === activeColor.id ? "active" : ""}"
                data-color-id="${esc(c.id)}"
                style="background:${esc(c.hex || "#7d5d3b")}"
                title="${esc(c.name)}"
                onclick="selectColor('${esc(c.id)}')"></button>
      `).join("");
    } else {
      pdpThumbs.classList.add("hidden");
      pdpThumbs.innerHTML = "";
    }
  }

  renderPdpAccordions(p);

  // Details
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
               data-lightbox-src="${esc(src)}"
               data-lightbox-title="${esc(p.name)} · ${tr("product.detailIndex", { count: idx + 1 })}">
        <div class="detail-img">
          <img src="${esc(src)}" alt="${esc(p.name)} detail ${idx + 1}" loading="lazy" draggable="false">
        </div>
      </article>
    `).join("");
  } else {
    detailsSection.classList.add("hidden");
    detailsGrid.innerHTML = "";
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
      <div class="look-card" data-lightbox-src="${esc(l.src)}" data-lightbox-title="${esc(l.caption || "")}">
        <img src="${esc(l.src)}" alt="${esc(l.caption || "")}" loading="lazy" draggable="false">
        <div class="look-caption">${esc(l.caption || "")}</div>
      </div>
    `).join("");
  } else {
    lookbookSection.classList.add("hidden");
    lookbookGrid.innerHTML = "";
  }

  refreshWishlistUI();
}

function renderPdpAccordions(p) {
  const wrap = document.getElementById("pdpAccordions");
  if (!wrap) return;

  const entries = [];

  let descText = p.summary || "";
  if (p.specs && p.specs["Size & Capacity"]) {
    descText += (descText ? " " : "") + p.specs["Size & Capacity"];
  }
  if (p.specs && p.specs["Interior Layout"]) {
    descText += " " + p.specs["Interior Layout"];
  }
  entries.push({
    title: tr("accordion.descriptionSize"),
    body: descText || tr("accordion.handcrafted")
  });

  const skip = new Set(["Price", "Size & Capacity", "Interior Layout"]);
  Object.entries(p.specs || {}).forEach(([k, v]) => {
    if (skip.has(k)) return;
    entries.push({ title: k, body: String(v) });
  });

  entries.push({
    title: tr("accordion.shipping"),
    body: tr("accordion.shippingCopy")
  });

  entries.push({
    title: tr("accordion.ethics"),
    body: tr("accordion.ethicsCopy")
  });

  wrap.innerHTML = entries.map((e, i) => `
    <div class="pdp-accordion ${i === 0 ? "open" : ""}">
      <button type="button" class="pdp-acc-head" onclick="togglePdpAccordion(this)">
        <span>${esc(e.title)}</span>
        <span class="pdp-acc-icon">${i === 0 ? "−" : "+"}</span>
      </button>
      <div class="pdp-acc-body" ${i === 0 ? "" : "hidden"}>${esc(e.body)}</div>
    </div>
  `).join("");
}

function togglePdpAccordion(btn) {
  const item = btn.closest(".pdp-accordion");
  if (!item) return;
  const body = item.querySelector(".pdp-acc-body");
  const icon = item.querySelector(".pdp-acc-icon");
  const isOpen = item.classList.toggle("open");
  if (body) body.hidden = !isOpen;
  if (icon) icon.textContent = isOpen ? "−" : "+";
}

function updateStageImage() {
  const img = document.getElementById("heroPhotoImg");
  const src = stageImageSrc || activeColor?.image || activeProduct.heroImage || activeProduct.cardImage || "";
  if (img) {
    img.hidden = false;
    img.classList.add("is-loading");
    img.classList.remove("is-loaded");
    img.onload = () => {
      img.classList.remove("is-loading");
      img.classList.add("is-loaded");
    };
    img.onerror = () => img.classList.remove("is-loading");
    img.alt = `${activeProduct.name}${activeColor ? " - " + activeColor.name : ""}`;
    img.draggable = false;
    img.decoding = "async";
    img.loading = "eager";
    img.fetchPriority = "high";
    const targetSrc = src ? new URL(src, document.baseURI).href : "";
    if (targetSrc && img.dataset.requestedSrc !== targetSrc) {
      img.dataset.requestedSrc = targetSrc;
      // Start loading immediately; the gallery stays a quiet neutral canvas until the photo is ready.
      img.src = targetSrc;
    } else if (targetSrc && img.complete && img.naturalWidth > 0) {
      img.classList.remove("is-loading");
      img.classList.add("is-loaded");
    } else if (!targetSrc) {
      img.hidden = true;
    }
  }

  const nameEl = document.getElementById("activeColorName");
  if (nameEl) nameEl.textContent = activeColor ? tr("product.currentColor", { color: activeColor.name }) : tr("product.image");

  const stage = document.getElementById("heroPhotoWrap");
  if (stage) {
    stage.dataset.lightboxSrc = src;
    stage.dataset.lightboxTitle = `${activeProduct.name}${activeColor ? " · " + activeColor.name : ""}`;
    stage.dataset.lightboxCaption = `${activeColor?.name || "Product"} · €${activeProduct.price}`;
  }
}

function selectColor(id) {
  if (id === "__hero__") {
    activeColor = null;
    stageImageSrc = activeProduct.heroImage || activeProduct.cardImage || "";
    updateStageImage();
    document.querySelectorAll(".pdp-color-thumb").forEach(el => {
      el.classList.toggle("active", el.dataset.colorId === "__hero__");
    });
    document.querySelectorAll(".pdp-thumb-dot").forEach(el => {
      el.classList.remove("active");
    });
    return;
  }

  const found = (activeProduct.colors || []).find(c => c.id === id);
  if (!found) return;
  activeColor = found;
  stageImageSrc = found.image || activeProduct.heroImage || activeProduct.cardImage || "";
  updateStageImage();

  document.querySelectorAll(".pdp-color-thumb").forEach(el => {
    el.classList.toggle("active", el.dataset.colorId === id);
  });
  document.querySelectorAll(".pdp-thumb-dot").forEach(el => {
    el.classList.toggle("active", el.dataset.colorId === id);
  });
}

function cycleVisibleColor() {
  const colors = activeProduct.colors || [];
  if (!colors.length) return;
  const idx = colors.findIndex(c => activeColor && c.id === activeColor.id);
  const next = colors[(idx + 1) % colors.length];
  selectColor(next.id);
}

function openProductZoom() {
  const src = stageImageSrc || activeColor?.image || activeProduct.heroImage || activeProduct.cardImage || "";
  openLightbox(
    src,
    `${activeProduct.name}${activeColor ? " · " + activeColor.name : ""}`,
    `${activeColor?.name || tr("product.image")} · €${activeProduct.price}`
  );
}

function openProductParams() {
  const p = activeProduct;
  const mergedSpecs = { ...(p.specs || {}), [tr("product.priceLabel")]: `€${p.price} EUR` };
  const rows = Object.entries(mergedSpecs)
    .map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("");
  const actions = `
    <button class="btn btn-dark" onclick="closeParams()">${tr("modal.close")}</button>
  `;
  openSpecModal(tr("modal.specifications"), p.name, `${localizedCategory(p)} · €${p.price} EUR`, rows, actions);
}