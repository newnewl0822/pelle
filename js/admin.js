const sb = window.supabaseClient || null;
const EMAIL_KEY = "firenze_admin_email";
let currentEmail = "";

let products = [];
let imageFiles = {};
let imageUrlMap = {};
let dirty = false;
let dataInited = false;

let savedSnapshots = new Map();

let editingIndex = null;
let editingProduct = null;
let editingSpecs = [];
let editingSpecsOpen = false;

const COLOR_HEX_MAP = {
  black: "#1d1c1a", white: "#e9e4d9", ivory: "#ece6d8", beige: "#d6c3a5",
  cream: "#e6dfd0", coffee: "#3b2820", brown: "#6e472b", caramel: "#b08350",
  tan: "#c29a68", camel: "#b88e5a", cognac: "#8f4f28", elephant: "#7d5d3b",
  grey: "#6d6a64", gray: "#6d6a64", blue: "#6b8fa3", navy: "#2f3b4c",
  green: "#344934", olive: "#5f6648", red: "#8f2f26", burgundy: "#5d2320",
  wine: "#5c2026", pink: "#d8a7a0", yellow: "#d4b15f", purple: "#5c4a66",
  espresso: "#3b2420"
};

function setStatus(msg) {
  document.getElementById("status").textContent = msg;
}

function markDirty() { dirty = true; }

window.addEventListener("beforeunload", (e) => {
  if (!dirty) return;
  e.preventDefault();
  e.returnValue = "";
});

function labelOf(cat) {
  return cat === "bags" ? "Leather Bags" : cat === "shoes" ? "Leather Shoes" : "Clothes";
}

function escapeHtml(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function guessHex(name) {
  const key = String(name || "").toLowerCase().trim();
  if (COLOR_HEX_MAP[key]) return COLOR_HEX_MAP[key];
  for (const k of Object.keys(COLOR_HEX_MAP)) {
    if (key.includes(k)) return COLOR_HEX_MAP[k];
  }
  return "#7d5d3b";
}

function imgSrc(path) {
  if (!path) return "";
  return imageUrlMap[path] || path;
}

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

// ===== Auth =====
function showLogin() {
  document.getElementById("loginScreen").classList.remove("hidden");
  document.getElementById("adminApp").classList.add("hidden");
  document.getElementById("loginEmail").value = localStorage.getItem(EMAIL_KEY) || "";
  document.getElementById("loginPass").value = "";
  document.getElementById("loginError").textContent = "";
  if (document.getElementById("loginEmail").value) {
    document.getElementById("loginPass").focus();
  } else {
    document.getElementById("loginEmail").focus();
  }
}

function showApp() {
  document.getElementById("loginScreen").classList.add("hidden");
  document.getElementById("adminApp").classList.remove("hidden");
}

document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPass").value;
  const errEl = document.getElementById("loginError");
  const btn = e.target.querySelector("button[type=submit]");

  if (!email || !password) {
    errEl.textContent = "请输入邮箱和密码";
    return;
  }
  if (!sb || !window.SUPABASE_URL || window.SUPABASE_URL.includes("your-project-ref")) {
    errEl.textContent = "Supabase 未配置，请检查 js/supabase-config.js";
    return;
  }

  errEl.textContent = "";
  btn.disabled = true;
  btn.textContent = "登录中...";

  const { data, error } = await sb.auth.signInWithPassword({ email, password });

  if (error) {
    btn.disabled = false;
    btn.textContent = "登录进入管理";
    errEl.textContent = error.message || "登录失败";
    return;
  }

  await new Promise(resolve => setTimeout(resolve, 300));

  btn.disabled = false;
  btn.textContent = "登录进入管理";

  localStorage.setItem(EMAIL_KEY, email);
  currentEmail = data?.user?.email || email;
  dataInited = false;
  products = [];
  savedSnapshots = new Map();
  dirty = false;
  showApp();
  await initData();
});

async function logoutAdmin() {
  if (dirty && !confirm("有尚未同步到 Supabase 的更改，确定退出？")) return;
  try { if (sb) await sb.auth.signOut(); } catch (err) { console.warn(err); }
  products = [];
  savedSnapshots = new Map();
  dataInited = false;
  dirty = false;
  currentEmail = "";
  showLogin();
}

async function openAccountModal() {
  let email = currentEmail;
  if (!email && sb) {
    try {
      const { data } = await sb.auth.getUser();
      email = data?.user?.email || "";
    } catch (err) { console.warn(err); }
  }
  document.getElementById("accEmail").textContent = email ? `当前账号：${email}` : "当前账号：—";
  document.getElementById("accNewPass").value = "";
  document.getElementById("accConfirmPass").value = "";
  document.getElementById("accountModal").classList.add("open");
}

function closeAccountModal() {
  document.getElementById("accountModal").classList.remove("open");
}

async function saveAccountSettings() {
  const p1 = document.getElementById("accNewPass").value;
  const p2 = document.getElementById("accConfirmPass").value;

  if (!p1) { alert("请输入新密码"); return; }
  if (p1.length < 6) { alert("密码至少 6 位"); return; }
  if (p1 !== p2) { alert("两次输入的密码不一致"); return; }
  if (!sb) { alert("Supabase 未配置"); return; }

  const { error } = await sb.auth.updateUser({ password: p1 });
  if (error) {
    alert("修改失败：" + (error.message || error));
    return;
  }
  alert("密码已更新");
  closeAccountModal();
}

// ===== Supabase Mapping =====
function rowToProduct(row) {
  return {
    id: row.id,
    name: row.name || "",
    category: row.category || "bags",
    categoryLabel: row.category_label || labelOf(row.category || "bags"),
    price: Number(row.price) || 0,
    currency: "EUR",
    material: row.material || "",
    badge: row.badge || "",
    summary: row.summary || "",
    featured: row.featured !== false,
    carousel: row.carousel,
    heroImage: row.hero_image || "",
    cardImage: row.card_image || "",
    colors: Array.isArray(row.colors) ? row.colors : [],
    detailImages: Array.isArray(row.detail_images) ? row.detail_images : [],
    detailCards: Array.isArray(row.detail_cards) ? row.detail_cards : [],
    lookbookImages: Array.isArray(row.lookbook_images) ? row.lookbook_images : [],
    specs: row.specs && typeof row.specs === "object" ? row.specs : {},
    sortOrder: row.sort_order ?? 0,
    published: row.published !== false,
    dateAdded: row.created_at
      ? String(row.created_at).slice(0, 10).replace(/-/g, "/")
      : ""
  };
}

function productToRow(p, index) {
  const so = (p.sortOrder !== undefined && p.sortOrder !== null && !Number.isNaN(Number(p.sortOrder)))
    ? Number(p.sortOrder)
    : index;

  return {
    id: p.id,
    name: p.name || p.id,
    category: p.category,
    category_label: p.categoryLabel || labelOf(p.category),
    price: Number(p.price) || 0,
    material: p.material || null,
    badge: p.badge || null,
    summary: p.summary || null,
    featured: p.featured !== false,
    carousel: p.carousel === undefined ? null : p.carousel !== false,
    hero_image: p.heroImage || null,
    card_image: p.cardImage || null,
    colors: p.colors || [],
    detail_images: p.detailImages || [],
    detail_cards: p.detailCards || [],
    lookbook_images: p.lookbookImages || [],
    specs: p.specs || {},
    sort_order: so,
    published: p.published !== false
  };
}

function refreshSnapshots() {
  savedSnapshots = new Map();
  products.forEach((p, i) => {
    savedSnapshots.set(p.id, JSON.stringify(productToRow(p, i)));
  });
}

// ===== Data Init =====
async function initData() {
  if (dataInited) {
    renderAll();
    return;
  }
  if (!sb) {
    setStatus("Supabase 未配置");
    renderAll();
    return;
  }

  dataInited = true;
  setStatus("正在从 Supabase 加载...");

  try {
    const { data, error } = await sb
      .from("products")
      .select("*")
      .order("sort_order", { ascending: true });

    if (error) throw error;

    products = (data || []).map(rowToProduct);
    normalizeAll();
    refreshSnapshots();
    renderAll();
    setStatus(`已加载 ${products.length} 个商品（Supabase）`);
  } catch (err) {
    dataInited = false;
    console.error("Load from Supabase failed:", err);
    setStatus("从 Supabase 加载失败：" + (err.message || err));
    renderAll();
  }
}

async function reloadFromSupabase() {
  if (dirty && !confirm("有尚未同步到 Supabase 的更改，重新加载会丢弃，继续？")) return;
  dataInited = false;
  dirty = false;
  await initData();
}

function normalizeProduct(p) {
  p.id = String(p.id || "").trim();
  p.category = ["bags","shoes","clothes"].includes(p.category) ? p.category : "bags";
  p.categoryLabel = labelOf(p.category);
  p.name = String(p.name || "").trim();
  p.price = Number(p.price) || 0;
  p.currency = p.currency || "EUR";
  p.material = String(p.material || "");
  p.badge = String(p.badge || "");
  p.featured = p.featured !== false;
  p.carousel = p.carousel === undefined ? true : p.carousel !== false;
  p.summary = String(p.summary || "");
  p.published = p.published !== false;

  p.detailImages = Array.isArray(p.detailImages) ? p.detailImages : [];
  p.detailCards = p.detailImages.map(image => ({ image }));
  p.lookbookImages = Array.isArray(p.lookbookImages) ? p.lookbookImages : [];

  if (!p.colors || !p.colors.length) {
    const fallback = p.heroImage || p.cardImage || "";
    if (fallback) {
      p.colors = [{
        id: "default",
        name: p.name || "Default",
        hex: "#7d5d3b",
        image: fallback
      }];
    } else {
      p.colors = [];
    }
  }

  if (!p.specs || typeof p.specs !== "object") p.specs = {};
  return p;
}

function normalizeAll() {
  products = products.map(normalizeProduct);
}

// ===== Render =====
function renderAll() {
  renderStats();
  renderMaterialFilter();
  renderTable();
}

function renderStats() {
  const totalProducts = products.length;
  const carouselCount = products.filter(p => p.carousel !== false).length;
  const categories = new Set(products.map(p => p.category)).size;

  document.getElementById("statsRow").innerHTML = `
    <div class="stat-card">
      <div class="stat-label">Total products</div>
      <div class="stat-value">${totalProducts}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Carousel enabled</div>
      <div class="stat-value">${carouselCount}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Categories</div>
      <div class="stat-value">${categories}</div>
    </div>
  `;
}

function renderMaterialFilter() {
  const sel = document.getElementById("materialFilter");
  const current = sel.value || "all";
  const materials = Array.from(new Set(products.map(p => p.material).filter(Boolean)));
  sel.innerHTML = `<option value="all">All</option>` +
    materials.map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join("");
  if ([...sel.options].some(o => o.value === current)) sel.value = current;
}

function renderTable() {
  const tbody = document.getElementById("tbody");
  const q = (document.getElementById("searchInput").value || "").toLowerCase().trim();
  const catFilter = document.getElementById("categoryFilter").value;
  const matFilter = document.getElementById("materialFilter").value;
  const sort = document.getElementById("sortFilter").value;

  let rows = products.map((p, i) => ({ p, i }));

  rows = rows.filter(({ p }) => {
    if (catFilter !== "all" && p.category !== catFilter) return false;
    if (matFilter !== "all" && p.material !== matFilter) return false;
    if (q) {
      const hay = `${p.id || ""} ${p.name || ""} ${p.material || ""} ${p.summary || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (sort === "name") {
    rows.sort((a, b) => (a.p.name || "").localeCompare(b.p.name || ""));
  } else if (sort === "price-asc") {
    rows.sort((a, b) => Number(a.p.price || 0) - Number(b.p.price || 0));
  } else if (sort === "price-desc") {
    rows.sort((a, b) => Number(b.p.price || 0) - Number(a.p.price || 0));
  }

  if (!rows.length) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="9">没有匹配的商品</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map(({ p, i }) => {
    const colors = p.colors || [];
    const detailCount = (p.detailImages || p.detailCards || []).length;
    const lookCount = (p.lookbookImages || []).length;
    const carouselOn = p.carousel !== false;
    const publishedOn = p.published !== false;
    const thumbSrc = p.cardImage || p.heroImage || (colors[0] && colors[0].image) || "";

    const dotsHtml = colors.slice(0, 6).map(c =>
      `<span class="row-dot" style="background:${escapeHtml(c.hex || '#7d5d3b')}" title="${escapeHtml(c.name)}"></span>`
    ).join("");

    return `
      <tr>
        <td><input type="checkbox" class="row-check" /></td>
        <td>
          <div class="product-cell">
            ${thumbSrc
              ? `<img class="row-thumb" src="${escapeHtml(imgSrc(thumbSrc))}" alt="${escapeHtml(p.name || p.id)}">`
              : `<div class="row-thumb" aria-label="No image"></div>`}
            <div>
              <div class="product-name">${escapeHtml(p.name || "(未命名)")}</div>
              <div class="product-id">${escapeHtml(p.id)}</div>
            </div>
          </div>
        </td>
        <td>${escapeHtml(p.material || "—")}</td>
        <td><span class="pill">${escapeHtml(p.category)}</span></td>
        <td>€${Number(p.price) || 0}</td>
        <td>
          <div class="row-colors">${dotsHtml}</div>
          <div style="font-size:11px;color:#8a7b6a;margin-top:4px;">
            ${colors.length} 色 · ${detailCount} 细节 · ${lookCount} lookbook
          </div>
        </td>
        <td>
          <div style="display:flex;flex-direction:column;gap:4px;align-items:flex-start;">
            <span class="pill ${carouselOn ? "on" : "off"}">Carousel ${carouselOn ? "ON" : "OFF"}</span>
            <span class="pill ${publishedOn ? "on" : "off"}">${publishedOn ? "Published" : "Draft"}</span>
            ${p._unsaved ? `<span class="pill off">未保存</span>` : ""}
          </div>
        </td>
        <td style="white-space:nowrap;color:#6e6153;">${escapeHtml(p.dateAdded || "—")}</td>
        <td>
          <button type="button" class="ellipsis-btn" onclick="openProductEditor(${i})" aria-label="Edit product">⋯</button>
        </td>
      </tr>
    `;
  }).join("");
}

function toggleAllRows(master) {
  document.querySelectorAll(".row-check").forEach(cb => { cb.checked = master.checked; });
}

// ===== Editor =====
function openProductEditor(index) {
  editingIndex = index;

  if (index === null) {
    editingProduct = {
      id: "",
      category: "bags",
      categoryLabel: "Leather Bags",
      name: "",
      price: 0,
      currency: "EUR",
      material: "Vegetable-Tanned Cowhide",
      badge: "New",
      featured: false,
      carousel: false,
      published: false,
      summary: "",
      cardImage: "",
      heroImage: "",
      lookbookImages: [],
      detailImages: [],
      detailCards: [],
      colors: [],
      specs: {},
      sortOrder: undefined,
      dateAdded: new Date().toISOString().slice(0, 10).replace(/-/g, "/")
    };
    document.getElementById("editorEyebrow").textContent = "ADD NEW PRODUCT";
    document.getElementById("editorHeading").textContent = "New Product";
  } else {
    editingProduct = clone(products[index]);
    if (editingProduct.carousel === undefined) editingProduct.carousel = true;
    document.getElementById("editorEyebrow").textContent = "EDIT PRODUCT";
    document.getElementById("editorHeading").textContent = editingProduct.name || editingProduct.id || "Product";
  }

  const idInput = document.getElementById("edId");
  idInput.value = editingProduct.id || "";
  idInput.disabled = index !== null;

  document.getElementById("edCategory").value = editingProduct.category || "bags";
  document.getElementById("edName").value = editingProduct.name || "";
  document.getElementById("edPrice").value = Number(editingProduct.price) || 0;
  document.getElementById("edBadge").value = editingProduct.badge || "";
  document.getElementById("edMaterial").value = editingProduct.material || "";
  document.getElementById("edSummary").value = editingProduct.summary || "";
  document.getElementById("edCarousel").checked = editingProduct.carousel !== false;
  document.getElementById("edFeatured").checked = editingProduct.featured !== false;
  document.getElementById("edPublished").checked = editingProduct.published !== false;

  document.getElementById("edDeleteBtn").style.display = index === null ? "none" : "inline-flex";

  editingSpecs = Object.entries(editingProduct.specs || {}).map(([key, value]) => ({
    key, value: String(value ?? "")
  }));
  editingSpecsOpen = false;
  renderEditorSpecs();
  renderEditorColors();
  renderEditorThumbs();

  document.getElementById("editorModal").classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeProductEditor() {
  document.getElementById("editorModal").classList.remove("open");
  document.body.style.overflow = "";
  editingIndex = null;
  editingProduct = null;
}

function syncEditorInputsToDraft() {
  if (!editingProduct) return;
  editingProduct.id = document.getElementById("edId").value.trim();
  editingProduct.category = document.getElementById("edCategory").value;
  editingProduct.categoryLabel = labelOf(editingProduct.category);
  editingProduct.name = document.getElementById("edName").value.trim();
  editingProduct.price = Number(document.getElementById("edPrice").value) || 0;
  editingProduct.badge = document.getElementById("edBadge").value.trim();
  editingProduct.material = document.getElementById("edMaterial").value.trim();
  editingProduct.summary = document.getElementById("edSummary").value.trim();
  editingProduct.carousel = document.getElementById("edCarousel").checked;
  editingProduct.featured = document.getElementById("edFeatured").checked;
  editingProduct.published = document.getElementById("edPublished").checked;
}

function renderEditorColors() {
  if (!editingProduct) return;
  const wrap = document.getElementById("edColorChips");
  const colors = editingProduct.colors || [];
  wrap.innerHTML = colors.map((c, i) => `
    <span class="color-chip">
      <input type="color" value="${escapeHtml(c.hex || '#7d5d3b')}" oninput="editingProduct.colors[${i}].hex = this.value" title="颜色">
      <input type="text" value="${escapeHtml(c.name || '')}" oninput="editingProduct.colors[${i}].name = this.value" placeholder="Color name">
      <button type="button" onclick="editorRemoveColor(${i})" aria-label="Remove">×</button>
    </span>
  `).join("");
}

function editorAddColor() {
  if (!editingProduct) return;
  syncEditorInputsToDraft();
  if (!editingProduct.colors) editingProduct.colors = [];

  const key = `${editingProduct.category}/${editingProduct.id}`;
  const files = imageFiles[key] || [];
  const used = new Set(editingProduct.colors.map(c => c.image));
  const candidate = files.find(f => {
    const name = f.split("/").pop();
    return /^color-/i.test(name) && !/^color-all/i.test(name) && !used.has(f);
  });

  const fallback = candidate || editingProduct.heroImage || editingProduct.cardImage || (editingProduct.colors[0] && editingProduct.colors[0].image) || "";
  editingProduct.colors.push({
    id: `color-${Date.now()}`,
    name: "New Color",
    hex: "#7d5d3b",
    image: fallback
  });
  renderEditorColors();
  renderEditorThumbs();
}

function editorRemoveColor(i) {
  if (!editingProduct) return;
  editingProduct.colors.splice(i, 1);
  renderEditorColors();
  renderEditorThumbs();
}

function renderEditorThumbs() {
  if (!editingProduct) return;
  const wrap = document.getElementById("edThumbs");
  const p = editingProduct;
  const all = [];

  if (p.heroImage) all.push({ src: p.heroImage, label: "hero" });
  (p.colors || []).forEach(c => { if (c.image) all.push({ src: c.image, label: c.name || "color" }); });
  (p.detailImages || []).forEach((src, i) => all.push({ src, label: `detail-${i+1}` }));
  (p.lookbookImages || []).forEach((l, i) => { if (l && l.src) all.push({ src: l.src, label: `look-${i+1}` }); });

  const unique = [];
  const seen = new Set();
  all.forEach(item => {
    if (!item.src || seen.has(item.src)) return;
    seen.add(item.src);
    unique.push(item);
  });

  wrap.innerHTML = unique.map(item => `
    <div class="editor-thumb-wrap" title="${escapeHtml(item.src)}">
      <img src="${escapeHtml(imgSrc(item.src))}" alt="">
      <div class="editor-thumb-label">${escapeHtml(item.label)}</div>
    </div>
  `).join("") || `<div style="font-size:12px;color:#8a7b6a;">暂无图片，可先选择 firenze-site 文件夹或重新识别</div>`;
}


function safeImageExtension(file) {
  const typeMap = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
  return typeMap[file.type] || "";
}

async function uploadProductImages(kind, input) {
  if (!editingProduct || !sb) return;
  syncEditorInputsToDraft();
  const files = Array.from(input.files || []);
  if (!files.length) return;
  if (!editingProduct.id) {
    alert("请先填写商品 ID（建议使用英文小写，例如 tuscany-tote），再上传图片。");
    input.value = "";
    return;
  }

  const { data: userData, error: userError } = await sb.auth.getUser();
  if (userError || !userData?.user) {
    alert("登录状态已失效，请重新登录后上传。");
    input.value = "";
    return;
  }

  const uid = userData.user.id;
  const bucket = "product-images";
  let uploaded = 0;
  setStatus("正在上传商品图片…");

  for (const file of files) {
    const ext = safeImageExtension(file);
    if (!ext) { alert(`不支持的图片格式：${file.name}`); continue; }
    if (file.size > 8 * 1024 * 1024) { alert(`图片超过 8 MB：${file.name}`); continue; }

    const stamp = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
    const path = `${uid}/${editingProduct.category}/${editingProduct.id}/${kind}-${stamp}.${ext}`;
    const { error } = await sb.storage.from(bucket).upload(path, file, {
      contentType: file.type,
      cacheControl: "31536000",
      upsert: false
    });
    if (error) {
      console.error("Image upload failed:", error);
      alert(`上传失败：${file.name}\n${error.message || error}`);
      continue;
    }

    const { data: publicData } = sb.storage.from(bucket).getPublicUrl(path);
    const url = publicData?.publicUrl;
    if (!url) continue;

    if (kind === "hero") {
      editingProduct.heroImage = url;
      editingProduct.cardImage = url;
      if (!editingProduct.colors?.length) {
        editingProduct.colors = [{ id: "default", name: "Default", hex: "#7d5d3b", image: url }];
      }
    } else if (kind === "color") {
      const raw = file.name.replace(/\.[^.]+$/, "").replace(/^color[-_]?/i, "");
      const colorName = raw.replace(/[-_]+/g, " ").replace(/\b\w/g, c => c.toUpperCase()) || "New Color";
      editingProduct.colors = editingProduct.colors || [];
      editingProduct.colors.push({
        id: `color-${stamp}`,
        name: colorName,
        hex: guessHex(colorName),
        image: url
      });
      if (!editingProduct.heroImage) {
        editingProduct.heroImage = url;
        editingProduct.cardImage = url;
      }
    } else if (kind === "detail") {
      editingProduct.detailImages = editingProduct.detailImages || [];
      editingProduct.detailImages.push(url);
      editingProduct.detailCards = editingProduct.detailImages.map(image => ({ image }));
    } else if (kind === "lookbook") {
      editingProduct.lookbookImages = editingProduct.lookbookImages || [];
      editingProduct.lookbookImages.push({ src: url, caption: file.name.replace(/\.[^.]+$/, "") });
    }
    uploaded++;
  }

  renderEditorColors();
  renderEditorThumbs();
  if (uploaded) {
    editingProduct._unsaved = true;
    markDirty();
    setStatus(`已上传 ${uploaded} 张图片到 Supabase Storage；请保存商品资料`);
  } else {
    setStatus("没有图片上传成功");
  }
  input.value = "";
}

function editorRecheckImages() {
  if (!editingProduct) return;
  syncEditorInputsToDraft();
  autoFillProductFromImages(editingProduct, { newProduct: false });
  editingSpecs = Object.entries(editingProduct.specs || {}).map(([key, value]) => ({
    key, value: String(value ?? "")
  }));
  renderEditorColors();
  renderEditorThumbs();
  renderEditorSpecs();
  setStatus("已在编辑面板中重新识别图片");
}

function renderEditorSpecs() {
  const box = document.getElementById("edSpecsBox");
  const rowsEl = document.getElementById("edSpecRows");
  const icon = document.getElementById("edSpecToggleIcon");

  if (editingSpecsOpen) {
    box.classList.remove("hidden");
    icon.textContent = "－";
  } else {
    box.classList.add("hidden");
    icon.textContent = "＋";
  }

  rowsEl.innerHTML = editingSpecs.map((row, i) => `
    <div class="spec-row">
      <input type="text" placeholder="Spec name" value="${escapeHtml(row.key)}" oninput="editingSpecs[${i}].key = this.value">
      <input type="text" placeholder="Spec value" value="${escapeHtml(row.value)}" oninput="editingSpecs[${i}].value = this.value">
      <button type="button" onclick="editorRemoveSpecRow(${i})">×</button>
    </div>
  `).join("");
}

function toggleEditorSpecs() {
  editingSpecsOpen = !editingSpecsOpen;
  renderEditorSpecs();
}

function editorAddSpecRow() {
  editingSpecs.push({ key: "", value: "" });
  renderEditorSpecs();
}

function editorRemoveSpecRow(i) {
  editingSpecs.splice(i, 1);
  renderEditorSpecs();
}

async function saveEditedProduct() {
  if (!editingProduct) return;
  syncEditorInputsToDraft();

  const p = editingProduct;
  p.id = String(p.id || "").trim();
  if (!p.id) { alert("ID / 文件夹名不能为空"); return; }
  if (!p.name) p.name = p.id;

  const isNew = editingIndex === null;
  if (isNew) {
    if (products.some(x => x.id === p.id)) {
      alert("ID 已存在，请换一个");
      return;
    }
  } else {
    if (products.some((x, idx) => idx !== editingIndex && x.id === p.id)) {
      alert("ID 与其它商品重复，请换一个");
      return;
    }
  }

  const specs = {};
  editingSpecs.forEach(({ key, value }) => {
    const k = String(key || "").trim();
    if (!k) return;
    specs[k] = String(value || "").trim();
  });
  p.specs = specs;

  if (!p.colors || !p.colors.length) {
    const fallback = p.heroImage || p.cardImage || "";
    if (fallback) {
      p.colors = [{
        id: "default",
        name: p.name || "Default",
        hex: "#7d5d3b",
        image: fallback
      }];
    } else {
      p.colors = [];
    }
  }

  normalizeProduct(p);
  delete p._unsaved;

  if (p.sortOrder === undefined || p.sortOrder === null || Number.isNaN(Number(p.sortOrder))) {
    p.sortOrder = products.reduce((m, x) => Math.max(m, Number(x.sortOrder ?? -1)), -1) + 1;
  }

  if (!sb) {
    alert("Supabase 未配置");
    return;
  }

  const sortIndex = isNew ? products.length : editingIndex;
  const btn = document.getElementById("edSaveBtn");
  btn.disabled = true;
  btn.textContent = "SAVING...";

  const row = productToRow(p, sortIndex);

  try {
    const { error } = await sb
      .from("products")
      .upsert(row, { onConflict: "id" });
    if (error) throw error;
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "SAVE PRODUCT";
    console.error("Save failed:", err);
    alert("保存失败：" + (err.message || err));
    setStatus("保存失败：" + (err.message || err));
    return;
  }

  btn.disabled = false;
  btn.textContent = "SAVE PRODUCT";

  if (isNew) {
    products.push(p);
  } else {
    products[editingIndex] = p;
  }

  savedSnapshots.set(p.id, JSON.stringify(row));
  renderAll();
  closeProductEditor();
  setStatus(`已保存 ${p.id} 到 Supabase`);
}

async function deleteEditingProduct() {
  if (editingIndex === null || !editingProduct) return;
  const id = editingProduct.id;
  if (!confirm(`确定删除商品 ${id}？此操作不可撤销。`)) return;
  if (!sb) { alert("Supabase 未配置"); return; }

  try {
    const { error } = await sb.from("products").delete().eq("id", id);
    if (error) throw error;
  } catch (err) {
    console.error("Delete failed:", err);
    alert("删除失败：" + (err.message || err));
    return;
  }

  products.splice(editingIndex, 1);
  savedSnapshots.delete(id);
  renderAll();
  closeProductEditor();
  setStatus(`已删除 ${id}`);
}

// ===== Folder Scan / Image Recognition =====
function autoFillProductFromImages(p, opts = {}) {
  const key = `${p.category}/${p.id}`;
  const files = imageFiles[key];
  if (!files || !files.length) {
    if (!opts.newProduct) setStatus(`未找到图片文件夹：images/${key}`);
    return;
  }

  const isNew = !!opts.newProduct;
  const fileNameOf = f => f.split("/").pop();
  const findFile = name => files.find(f => fileNameOf(f).toLowerCase() === name.toLowerCase());

  const hero = findFile("hero.webp") || (!isNew ? files[0] : "");
  if (hero) {
    p.heroImage = hero;
    p.cardImage = hero;
  } else if (isNew) {
    p.heroImage = "";
    p.cardImage = "";
  }

  const colorFiles = files.filter(f => {
    const n = fileNameOf(f).toLowerCase();
    return /^color-/i.test(n) && !/^color-all/i.test(n);
  });

  if (colorFiles.length) {
    const existingById = {};
    (p.colors || []).forEach(c => { if (c && c.id) existingById[c.id] = c; });
    const nextColors = colorFiles.map((f, i) => {
      const raw = fileNameOf(f).replace(/^color-|\.(webp|jpg|jpeg|png|gif)$/gi, "");
      const id = raw.toLowerCase() || `color-${i + 1}`;
      const old = existingById[id];
      const displayName = raw.replace(/[-_]/g, " ").replace(/\b\w/g, c => c.toUpperCase());
      return {
        id,
        name: old && old.name ? old.name : displayName,
        hex: old && old.hex ? old.hex : guessHex(raw),
        image: f
      };
    });
    p.colors = nextColors;
  } else if (isNew) {
    p.colors = [];
  }

  const detailFiles = files.filter(f => /^detail-/i.test(fileNameOf(f)));
  if (detailFiles.length || isNew) {
    p.detailImages = detailFiles;
    p.detailCards = detailFiles.map(image => ({ image }));
  }

  const lookFiles = files.filter(f => /^lookbook/i.test(fileNameOf(f)));
  if (lookFiles.length || isNew) {
    p.lookbookImages = lookFiles.map((f, i) => ({
      src: f,
      caption: `Lookbook ${i + 1}`
    }));
  }
}

function fillEmptyImageFields(p) {
  const key = `${p.category}/${p.id}`;
  const files = imageFiles[key];
  if (!files || !files.length) return false;

  const fileNameOf = f => f.split("/").pop();
  const findFile = name => files.find(f => fileNameOf(f).toLowerCase() === name.toLowerCase());
  let changed = false;

  const hero = findFile("hero.webp") || files[0] || "";

  if (!p.heroImage && hero) {
    p.heroImage = hero;
    changed = true;
  }

  if (!p.cardImage && (p.heroImage || hero)) {
    p.cardImage = p.heroImage || hero;
    changed = true;
  }

  if (!p.colors || !p.colors.length) {
    const colorFiles = files.filter(f => {
      const n = fileNameOf(f).toLowerCase();
      return /^color-/i.test(n) && !/^color-all/i.test(n);
    });

    if (colorFiles.length) {
      p.colors = colorFiles.map((f, i) => {
        const raw = fileNameOf(f).replace(/^color-|\.(webp|jpg|jpeg|png|gif)$/gi, "");
        const id = raw.toLowerCase() || `color-${i + 1}`;
        return {
          id,
          name: raw.replace(/[-_]/g, " ").replace(/\b\w/g, c => c.toUpperCase()),
          hex: guessHex(raw),
          image: f
        };
      });
      changed = true;
    }
  }

  if (!p.detailImages || !p.detailImages.length) {
    const detailFiles = files.filter(f => /^detail-/i.test(fileNameOf(f)));
    if (detailFiles.length) {
      p.detailImages = detailFiles;
      p.detailCards = detailFiles.map(image => ({ image }));
      changed = true;
    }
  }

  if (!p.lookbookImages || !p.lookbookImages.length) {
    const lookFiles = files.filter(f => /^lookbook/i.test(fileNameOf(f)));
    if (lookFiles.length) {
      p.lookbookImages = lookFiles.map((f, i) => ({
        src: f,
        caption: `Lookbook ${i + 1}`
      }));
      changed = true;
    }
  }

  return changed;
}

document.getElementById("dirInput").addEventListener("change", async (e) => {
  Object.values(imageUrlMap).forEach(u => {
    if (String(u).startsWith("blob:")) URL.revokeObjectURL(u);
  });

  imageFiles = {};
  imageUrlMap = {};

  const files = Array.from(e.target.files || []);

  files.forEach(file => {
    const rel = file.webkitRelativePath || "";
    const m = rel.match(/(?:^|\/)images\/(bags|shoes|clothes)\/([^/]+)\/(.+)$/);
    if (!m) return;

    const fileName = m[3];
    if (!/\.(webp|jpg|jpeg|png|gif)$/i.test(fileName)) return;
    if (fileName.startsWith(".")) return;

    const relPath = `images/${m[1]}/${m[2]}/${fileName}`;
    const key = `${m[1]}/${m[2]}`;

    if (!imageFiles[key]) imageFiles[key] = [];
    imageFiles[key].push(relPath);
    imageUrlMap[relPath] = URL.createObjectURL(file);
  });

  Object.keys(imageFiles).forEach(k => imageFiles[k].sort());

  const scannedKeys = Object.keys(imageFiles).sort();
  let addedCount = 0;
  let updatedCount = 0;

  scannedKeys.forEach(key => {
    const [category, id] = key.split("/");
    if (!id) return;

    let p = products.find(x => x.id === id);

    if (p) {
      const idx = products.indexOf(p);
      const before = JSON.stringify(productToRow(p, idx));

      if (p.category !== category) p.category = category;
      p.categoryLabel = labelOf(category);

      const filled = fillEmptyImageFields(p);

      const after = JSON.stringify(productToRow(p, idx));
      if (before !== after || filled) {
        p._unsaved = true;
        updatedCount++;
      }
    } else {
      const np = {
        id,
        category,
        categoryLabel: labelOf(category),
        name: "",
        price: 0,
        currency: "EUR",
        material: "",
        badge: "",
        featured: true,
        carousel: true,
        published: true,
        summary: "",
        heroImage: "",
        cardImage: "",
        colors: [],
        detailImages: [],
        detailCards: [],
        lookbookImages: [],
        specs: {},
        sortOrder: undefined,
        dateAdded: new Date().toISOString().slice(0, 10).replace(/-/g, "/"),
        _unsaved: true
      };

      autoFillProductFromImages(np, { newProduct: true });

      const hasImage = !!(np.heroImage || np.cardImage || (np.colors || []).some(c => c && c.image));
      if (!hasImage) {
        np.published = false;
        np.featured = false;
        np.carousel = false;
      }

      products.push(np);
      addedCount++;
    }
  });

  const scannedIds = new Set(
    scannedKeys.map(k => k.split("/")[1]).filter(Boolean)
  );

  // Missing local folders no longer trigger database deletion; cloud products are preserved.
  let deletedCount = 0;

  if (addedCount > 0 || updatedCount > 0 || deletedCount > 0) markDirty();
  renderAll();
  setStatus(
    `已识别 ${scannedKeys.length} 个商品文件夹，新增 ${addedCount} 个，有变更 ${updatedCount} 个，删除本地缺失 ${deletedCount} 个`
  );
  e.target.value = "";
});

// Filters
document.getElementById("edName").addEventListener("input", () => {
  const idInput = document.getElementById("edId");
  if (editingIndex !== null || idInput.value.trim()) return;
  const category = document.getElementById("edCategory").value || "bags";
  const slug = document.getElementById("edName").value
    .toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (slug) idInput.value = `${category}-${slug}`;
});

document.getElementById("searchInput").addEventListener("input", renderTable);
document.getElementById("categoryFilter").addEventListener("change", renderTable);
document.getElementById("materialFilter").addEventListener("change", renderTable);
document.getElementById("sortFilter").addEventListener("change", renderTable);

// Modal close
document.getElementById("editorModal").addEventListener("click", (e) => {
  if (e.target.id === "editorModal") closeProductEditor();
});
document.getElementById("accountModal").addEventListener("click", (e) => {
  if (e.target.id === "accountModal") closeAccountModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeProductEditor();
    closeAccountModal();
  }
});

// ===== Sync / Export =====
async function syncAllToSupabase() {
  if (!sb) { alert("Supabase 未配置"); return; }
  if (!products.length) { alert("没有商品可同步"); return; }

  normalizeAll();

  let maxOrder = products.reduce((m, x) => {
    const n = Number(x.sortOrder);
    return Number.isFinite(n) && n > m ? n : m;
  }, -1);

  const toUpsert = [];
  const pendingSnapshots = new Map();

  products.forEach((p, i) => {
    if (p.sortOrder === undefined || p.sortOrder === null || Number.isNaN(Number(p.sortOrder))) {
      p.sortOrder = ++maxOrder;
    }
    const row = productToRow(p, i);
    const json = JSON.stringify(row);
    const prev = savedSnapshots.get(p.id);
    const changed = !!p._unsaved || !savedSnapshots.has(p.id) || json !== prev;

    if (changed) {
      toUpsert.push(row);
      pendingSnapshots.set(p.id, json);
    }
  });

  if (!toUpsert.length) {
    dirty = false;
    setStatus("没有需要同步的变更（所有商品与上次一致）");
    return;
  }

  setStatus(`正在同步 ${toUpsert.length} 个变更商品到 Supabase...`);
  try {
    const { error } = await sb
      .from("products")
      .upsert(toUpsert, { onConflict: "id" });
    if (error) throw error;
  } catch (err) {
    console.error("Sync failed:", err);
    alert("同步失败：" + (err.message || err));
    setStatus("同步失败：" + (err.message || err));
    return;
  }

  products.forEach(p => {
    if (pendingSnapshots.has(p.id)) delete p._unsaved;
  });
  pendingSnapshots.forEach((json, id) => savedSnapshots.set(id, json));

  dirty = false;
  renderAll();
  setStatus(`已同步 ${toUpsert.length} 个变更商品（未变化的商品未更新）`);
}

function exportExcel() {
  if (!products.length) {
    alert("没有商品可导出");
    return;
  }
  if (typeof XLSX === "undefined") {
    alert("Excel 导出库未加载，请检查网络后刷新重试");
    return;
  }

  normalizeAll();

  const rows = products.map((p, i) => {
    const colorsText = (p.colors || [])
      .map(c => `${c.name || ""}${c.hex ? ` (${c.hex})` : ""}`)
      .join(", ");

    const specsText = Object.entries(p.specs || {})
      .map(([k, v]) => `${k}: ${v}`)
      .join("\n");

    return {
      "ID": p.id,
      "商品名称": p.name || "",
      "分类": p.category || "",
      "价格(€)": Number(p.price) || 0,
      "材质": p.material || "",
      "标签": p.badge || "",
      "简介": p.summary || "",
      "首页精选": p.featured !== false ? "是" : "否",
      "首页轮播": p.carousel !== false ? "是" : "否",
      "前台显示": p.published !== false ? "是" : "否",
      "排序": p.sortOrder ?? i,
      "颜色": colorsText,
      "规格参数": specsText
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = Object.keys(rows[0] || {}).map(k => ({
    wch: Math.max(12, Math.min(40, k.length * 2 + 6))
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Products");
  XLSX.writeFile(wb, `firenze-products-${new Date().toISOString().slice(0, 10)}.xlsx`);
  setStatus(`已导出 ${rows.length} 个商品到 Excel（不含图片）`);
}

// Auth state
if (sb) {
  sb.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") {
      products = [];
      savedSnapshots = new Map();
      dataInited = false;
      dirty = false;
      currentEmail = "";
      showLogin();
    }
  });
}

// Boot
(async function boot() {
  if (!sb || !window.SUPABASE_URL || window.SUPABASE_URL.includes("your-project-ref")) {
    showLogin();
    document.getElementById("loginError").textContent = "Supabase 未配置，请检查 js/supabase-config.js";
    return;
  }

  try {
    const { data: { session } } = await sb.auth.getSession();
    if (session) {
      currentEmail = session.user?.email || "";
      showApp();
      await initData();
    } else {
      showLogin();
    }
  } catch (err) {
    console.error(err);
    showLogin();
    document.getElementById("loginError").textContent = "无法检查登录状态，请刷新重试";
  }
})();