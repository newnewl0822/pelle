const sb = window.supabaseClient || null;
const EMAIL_KEY = "firenze_admin_email";
let currentEmail = "";

let products = [];
let dirty = false;
let dataInited = false;

let savedSnapshots = new Map();

let editingIndex = null;
let editingProduct = null;
let editingSpecs = [];
let editingSpecsOpen = false;
let selectedProductIds = new Set();
let draggedImage = null;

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
  return path;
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
  renderStats(); renderTable(); renderOverviewInsights(); renderCollections(); renderMediaLibrary();
}
function renderStats() {
  const total=products.length, published=products.filter(p=>p.published!==false).length;
  const drafts=total-published, needs=products.filter(p=>productPublishIssues(p).length>0).length;
  document.getElementById("statsRow").innerHTML=`
    <button type="button" class="stat-card stat-card-button" data-stat-filter="all" onclick="applyDashboardFilter('all')" aria-label="查看全部商品"><span class="stat-label">全部商品</span><span class="stat-value">${total}</span><span class="stat-note">CATALOGUE</span><span class="stat-action">查看全部 ↗</span></button>
    <button type="button" class="stat-card stat-card-button" data-stat-filter="published" onclick="applyDashboardFilter('published')" aria-label="查看已上架商品"><span class="stat-label">已上架</span><span class="stat-value">${published}</span><span class="stat-note">PUBLISHED</span><span class="stat-action">查看已上架 ↗</span></button>
    <button type="button" class="stat-card stat-card-button" data-stat-filter="draft" onclick="applyDashboardFilter('draft')" aria-label="查看草稿商品"><span class="stat-label">草稿</span><span class="stat-value">${drafts}</span><span class="stat-note">DRAFTS</span><span class="stat-action">查看草稿 ↗</span></button>
    <button type="button" class="stat-card stat-card-button" data-stat-filter="needs" onclick="applyDashboardFilter('needs')" aria-label="查看待完善商品"><span class="stat-label">待完善</span><span class="stat-value">${needs}</span><span class="stat-note">NEEDS ATTENTION</span><span class="stat-action">检查资料 ↗</span></button>`;
}
function applyDashboardFilter(type) {
  const search=document.getElementById('searchInput');
  const category=document.getElementById('categoryFilter');
  const sort=document.getElementById('sortFilter');
  if(search)search.value='';
  if(category)category.value='all';
  if(sort)sort.value='default';
  window.dashboardProductFilter=type;
  showWorkspaceView('products');
  renderTable();
  const heading=document.querySelector('#productsView .section-heading h2');
  if(heading)heading.textContent=({all:'全部商品',published:'已上架商品',draft:'草稿商品',needs:'待完善商品'})[type]||'Products';
  document.getElementById('productTable')?.scrollIntoView({behavior:'smooth',block:'start'});
}
function renderOverviewInsights() {
  const issues=products.filter(p=>productPublishIssues(p).length>0);
  const recent=[...products].sort((a,b)=>String(b.dateAdded||'').localeCompare(String(a.dateAdded||''))).slice(0,4);
  const issueHtml=issues.length?issues.slice(0,5).map(p=>`<button class="attention-item" type="button" onclick="openProductById('${escapeHtml(p.id)}')"><i></i><span><strong>${escapeHtml(p.name||p.id)}</strong><small>${escapeHtml(productPublishIssues(p).join(' · '))}</small></span><b>↗</b></button>`).join(''):'<div class="insight-empty">目前没有明显缺项，商品资料状态良好。</div>';
  const recentHtml=recent.length?recent.map(p=>`<button class="recent-item" type="button" onclick="openProductById('${escapeHtml(p.id)}')"><span class="recent-thumb">${(p.cardImage||p.heroImage)?'<img src="'+escapeHtml(p.cardImage||p.heroImage)+'" alt="" loading="lazy">':'F'}</span><span><strong>${escapeHtml(p.name||p.id)}</strong><small>${escapeHtml(p.category||'bags')} · ${p.published!==false?'已上架':'草稿'}</small></span><b>€${Number(p.price)||0}</b></button>`).join(''):'<div class="insight-empty">还没有商品，先添加第一件商品。</div>';
  const el=document.getElementById('overviewInsights'); if(!el)return;
  el.innerHTML=`<div class="insight-panel"><div class="insight-heading"><div><span class="eyebrow">CATALOGUE HEALTH</span><h3>商品资料检查</h3></div><span class="insight-count">${issues.length} 项待完善</span></div><div class="attention-list">${issueHtml}</div></div><div class="insight-panel"><div class="insight-heading"><div><span class="eyebrow">RECENTLY UPDATED</span><h3>最近商品</h3></div><span class="insight-count">${products.length} 件商品</span></div><div class="recent-list">${recentHtml}</div></div>`;
}
function renderCollections() {
  const grid=document.getElementById('collectionGrid'); if(!grid)return;
  const defs=[['bags','Leather Bags','皮具包袋'],['shoes','Leather Shoes','皮鞋系列'],['clothes','Clothing','服饰系列']];
  grid.innerHTML=defs.map(([key,title,sub])=>{const items=products.filter(p=>p.category===key),live=items.filter(p=>p.published!==false).length,cover=items.find(p=>p.cardImage||p.heroImage);return `<button type="button" class="collection-card" onclick="openCollection('${key}')"><span class="collection-cover">${cover?'<img src="'+escapeHtml(cover.cardImage||cover.heroImage)+'" alt="" loading="lazy">':'F'}</span><span class="collection-copy"><small>${sub}</small><strong>${title}</strong><span>${items.length} 件商品 · ${live} 件已上架</span></span><b>↗</b></button>`;}).join('');
}
function collectMediaItems() {
  const map=new Map(), add=(url,p,role,label)=>{if(url&&typeof url==='string'&&!map.has(url))map.set(url,{url,productId:p.id,productName:p.name||p.id,category:p.category||'bags',role,label});};
  products.forEach(p=>{add(p.heroImage,p,'封面图','Hero');if(p.cardImage!==p.heroImage)add(p.cardImage,p,'商品卡片','Card');(p.colors||[]).forEach((c,i)=>add(c&&c.image,p,'颜色图片',c&&c.name||'Color '+(i+1)));(p.detailImages||[]).forEach((u,i)=>add(u,p,'Detail 图片','Detail '+(i+1)));(p.lookbookImages||[]).forEach((x,i)=>add(typeof x==='string'?x:x&&x.src,p,'Lookbook 图片',x&&x.caption||'Lookbook '+(i+1)));});
  return [...map.values()];
}
function renderMediaLibrary() {
  const grid=document.getElementById('mediaLibraryGrid');if(!grid)return;
  const all=collectMediaItems(),q=(document.getElementById('mediaSearch')?.value||'').trim().toLowerCase();
  const items=all.filter(x=>(x.productName+' '+x.productId+' '+x.role+' '+x.label).toLowerCase().includes(q));
  const count=document.getElementById('mediaCount');if(count)count.textContent=`${items.length} / ${all.length} 个素材`;
  grid.innerHTML=items.length?items.map(x=>`<article class="media-asset-card"><button type="button" class="media-asset-image" onclick="openMediaPreview('${encodeURIComponent(x.url).replace(/'/g,'%27')}')"><img src="${escapeHtml(x.url)}" alt="${escapeHtml(x.label)}" loading="lazy"></button><div class="media-asset-info"><span>${escapeHtml(x.role)}</span><strong>${escapeHtml(x.productName)}</strong><small>${escapeHtml(x.category)} · ${escapeHtml(x.label)}</small><button type="button" onclick="openProductById('${escapeHtml(x.productId)}')">查看商品 ↗</button></div></article>`).join(''):'<div class="media-empty-state">没有找到素材。图片上传并保存商品后，会显示在这里。</div>';
}
function openProductById(id){const i=products.findIndex(p=>p.id===id);if(i>=0){showWorkspaceView('products');openProductEditor(i);}}
function clearDashboardProductFilter(){window.dashboardProductFilter='all';const h=document.querySelector('#productsView .section-heading h2');if(h)h.textContent='Products';}
function openCollection(category){showWorkspaceView('products');document.getElementById('categoryFilter').value=category;renderTable();}
function openMediaPreview(encoded){const url=decodeURIComponent(encoded);const w=window.open(url,'_blank','noopener');if(!w)alert('浏览器阻止了新窗口，请允许弹出窗口后重试。');}
function showWorkspaceView(name){
  document.querySelectorAll('[data-view-panel]').forEach(p=>p.classList.toggle('active',p.dataset.viewPanel===name));
  document.querySelectorAll('[data-workspace-view]').forEach(a=>{const active=a.dataset.workspaceView===name;a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  if(name==='media')renderMediaLibrary();if(name==='collections')renderCollections();
}

function renderTable() {
  const tbody = document.getElementById('tbody');
  const q = (document.getElementById('searchInput').value || '').toLowerCase().trim();
  const catFilter = document.getElementById('categoryFilter').value;
  const sort = document.getElementById('sortFilter').value;
  let rows = products.map((p, i) => ({ p, i }));
  const dashboardFilter=window.dashboardProductFilter||'all';
  rows = rows.filter(({p}) => {
    const statusMatch=dashboardFilter==='published'?p.published!==false:dashboardFilter==='draft'?p.published===false:dashboardFilter==='needs'?productPublishIssues(p).length>0:true;
    return statusMatch && (catFilter === 'all' || p.category === catFilter) && (!q || (p.id+' '+p.name+' '+p.material+' '+p.summary).toLowerCase().includes(q));
  });
  if (sort === 'name') rows.sort((a,b) => (a.p.name || '').localeCompare(b.p.name || ''));
  else if (sort === 'price-asc') rows.sort((a,b) => Number(a.p.price || 0)-Number(b.p.price || 0));
  else if (sort === 'price-desc') rows.sort((a,b) => Number(b.p.price || 0)-Number(a.p.price || 0));
  if (!rows.length) { tbody.innerHTML = '<tr class="empty-row"><td colspan="7">没有找到商品。请尝试更换搜索词或分类。</td></tr>'; updateBulkToolbar(rows); return; }
  tbody.innerHTML = rows.map(({p,i}) => {
    const colors = p.colors || [];
    const imageCount = (p.detailImages || []).length + (p.lookbookImages || []).length;
    const thumb = p.cardImage || p.heroImage || (colors[0] && colors[0].image) || '';
    const dots = colors.slice(0,5).map(x => '<span class="row-dot" style="background:'+escapeHtml(x.hex || '#7d5d3b')+'" title="'+escapeHtml(x.name)+'"></span>').join('');
    const live = p.published !== false;
    return '<tr><td><input class="product-select" type="checkbox" value="'+escapeHtml(p.id)+'" '+(selectedProductIds.has(p.id)?'checked':'')+' aria-label="选择商品"></td>' +
      '<td><div class="product-cell">'+(thumb ? '<img class="row-thumb" src="'+escapeHtml(thumb)+'" alt="'+escapeHtml(p.name || p.id)+'" loading="lazy">' : '<div class="row-thumb no-image">F</div>')+'<div><div class="product-name">'+escapeHtml(p.name || '未命名商品')+'</div><div class="product-id">'+escapeHtml(p.id)+'</div></div></div></td>' +
      '<td><span class="pill category-pill">'+escapeHtml(p.category || 'bags')+'</span></td><td class="price-cell">€'+(Number(p.price)||0)+'</td>' +
      '<td><div class="row-colors">'+dots+'</div><div class="image-meta">'+colors.length+' 色 · '+imageCount+' 张展示图</div></td>' +
      '<td><span class="pill '+(live?'on':'off')+'">'+(live?'已上架':'草稿')+'</span></td>' +
      '<td><div class="row-actions"><button type="button" class="edit-product-btn" onclick="openProductEditor('+i+')">编辑</button><button type="button" class="duplicate-product-btn" onclick="duplicateProduct('+i+')">复制</button></div></td></tr>';
  }).join('');
  updateBulkToolbar(rows);
}

function updateBulkToolbar(visibleRows = products.map((p,i)=>({p,i}))) {
  const countEl = document.getElementById('selectedCount');
  const selectAll = document.getElementById('selectAllProducts');
  if (countEl) countEl.textContent = '已选择 '+selectedProductIds.size+' 件';
  if (selectAll) { const ids=visibleRows.map(x=>x.p.id); const n=ids.filter(id=>selectedProductIds.has(id)).length; selectAll.checked=ids.length>0&&n===ids.length; selectAll.indeterminate=n>0&&n<ids.length; }
}
function clearProductSelection() { selectedProductIds.clear(); renderTable(); }
function productPublishIssues(p) { const issues=[]; if(!String(p.name||'').trim()) issues.push('商品名称'); if(!(Number(p.price)>0)) issues.push('有效价格'); if(!(p.heroImage||p.cardImage||(p.colors||[]).some(x=>x&&x.image))) issues.push('主图'); return issues; }
function validateProductForPublish(p) {
  const issues=productPublishIssues(p), box=document.getElementById('publishCheck');
  if(box){ box.innerHTML=issues.length?'<strong>暂不能上架</strong><span>请补充：'+issues.map(escapeHtml).join('、')+'</span>':'<strong class="check-ok">资料检查通过</strong><span>商品名称、价格和主图均已填写。</span>'; box.classList.toggle('has-issues',issues.length>0); }
  return issues;
}
async function bulkSetPublished(published) {
  const ids=[...selectedProductIds]; if(!ids.length){alert('请先勾选商品');return;}
  const targets=products.filter(p=>ids.includes(p.id));
  if(published){ const blocked=targets.filter(p=>productPublishIssues(p).length); if(blocked.length){alert('以下商品资料不完整，请先编辑补齐名称、有效价格和主图：\n'+blocked.map(p=>p.name||p.id).join('、'));return;} }
  const action=published?'上架':'下架'; if(!confirm('确定批量'+action+' '+ids.length+' 件商品吗？'))return; if(!sb){alert('Supabase 未配置');return;}
  setStatus('正在批量'+action+'…');
  try { const {error}=await sb.from('products').update({published}).in('id',ids); if(error)throw error;
    products.forEach(p=>{if(ids.includes(p.id))p.published=published;}); selectedProductIds.clear(); dirty=false; renderAll(); setStatus('已成功'+action+' '+ids.length+' 件商品');
  } catch(err){console.error(err);alert('批量'+action+'失败：'+(err.message||err));setStatus('批量'+action+'失败');}
}
// ===== Editor =====
function renderEditorPreview() {
  const p=editingProduct||{},name=document.getElementById('edName')?.value.trim()||p.name||'商品名称';
  const price=Number(document.getElementById('edPrice')?.value||p.price)||0;
  const summary=document.getElementById('edSummary')?.value.trim()||p.summary||'商品描述将在这里显示。';
  const cat=document.getElementById('edCategory')?.value||p.category||'bags';
  const image=p.heroImage||p.cardImage||(p.colors||[]).find(c=>c&&c.image)?.image||'';
  const img=document.getElementById('editorPreviewImage'),ph=document.getElementById('editorPreviewPlaceholder');
  if(img){img.src=image||'';img.style.display=image?'block':'none';}
  if(ph)ph.style.display=image?'none':'grid';
  const put=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=value;};
  put('editorPreviewName',name);put('editorPreviewPrice','€'+price.toLocaleString('en-US'));
  put('editorPreviewSummary',summary);put('editorPreviewCategory',cat==='bags'?'LEATHER BAGS':cat==='shoes'?'LEATHER SHOES':'CLOTHING');
}

function openProductEditor(index, draftProduct = null) {
  editingIndex = draftProduct ? null : index;

  if (draftProduct) {
    editingProduct = clone(draftProduct);
    document.getElementById("editorEyebrow").textContent = "DUPLICATE PRODUCT";
    document.getElementById("editorHeading").textContent = "New Product Copy";
  } else if (index === null) {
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
  idInput.dataset.auto = (!editingProduct.id && !draftProduct) ? "true" : "false";

  document.getElementById("edCategory").value = editingProduct.category || "bags";
  document.getElementById("edName").value = editingProduct.name || "";
  document.getElementById("edPrice").value = Number(editingProduct.price) || 0;
  document.getElementById("edBadge").value = editingProduct.badge || "";
  document.getElementById("edMaterial").value = editingProduct.material || "";
  document.getElementById("edSummary").value = editingProduct.summary || "";
  document.getElementById("edCarousel").checked = editingProduct.carousel !== false;
  document.getElementById("edFeatured").checked = editingProduct.featured !== false;

  document.getElementById("edDeleteBtn").style.display = index === null ? "none" : "inline-flex";

  editingSpecs = Object.entries(editingProduct.specs || {}).map(([key, value]) => ({
    key, value: String(value ?? "")
  }));
  editingSpecsOpen = false;
  renderEditorSpecs();
  renderEditorColors();
  renderEditorThumbs();
  renderEditorPreview();

  document.getElementById("publishCheck").innerHTML = "";
  document.getElementById("editorModal").classList.add("open");
  document.body.style.overflow = "hidden";
}

function duplicateProduct(index) {
  const source = products[index];
  if (!source) return;

  const baseId = String(source.id || "product").trim().toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "") || "product";
  let nextId = `${baseId}-copy`;
  let suffix = 2;
  while (products.some(p => p.id === nextId)) {
    nextId = `${baseId}-copy-${suffix++}`;
  }

  const copy = clone(source);
  copy.id = nextId;
  copy.name = `${source.name || source.id}（副本）`;
  copy.published = false;
  copy.featured = false;
  copy.carousel = false;
  copy.sortOrder = products.reduce((max, p) => Math.max(max, Number(p.sortOrder ?? -1)), -1) + 1;
  copy.dateAdded = new Date().toISOString().slice(0, 10).replace(/-/g, "/");
  delete copy._unsaved;

  openProductEditor(null, copy);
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

  const fallback = editingProduct.heroImage || editingProduct.cardImage || (editingProduct.colors[0] && editingProduct.colors[0].image) || "";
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
  const wrap=document.getElementById('edThumbs'), p=editingProduct;
  const sections=[
    {type:'hero',title:'封面图',items:p.heroImage?[{src:p.heroImage,label:'主图',index:0}]:[]},
    {type:'color',title:'颜色图片 · 可拖动或用箭头排序',items:(p.colors||[]).map((x,i)=>({src:x.image,label:x.name||('颜色 '+(i+1)),index:i})).filter(x=>x.src)},
    {type:'detail',title:'Detail 图片 · 可拖动或用箭头排序',items:(p.detailImages||[]).map((src,i)=>({src,label:'Detail '+(i+1),index:i}))},
    {type:'lookbook',title:'Lookbook 图片 · 可拖动或用箭头排序',items:(p.lookbookImages||[]).map((x,i)=>({src:x&&x.src,label:(x&&x.caption)||('Lookbook '+(i+1)),index:i})).filter(x=>x.src)}
  ];
  wrap.innerHTML=sections.map(s=>s.items.length?'<section class="media-group"><div class="media-group-title">'+s.title+' <span>('+s.items.length+')</span></div><div class="media-sort-grid">'+s.items.map((x,i)=>
    '<article class="editor-thumb-wrap sortable-thumb" draggable="'+(s.type==='hero'?'false':'true')+'" data-image-type="'+s.type+'" data-image-index="'+x.index+'">'+
      '<button type="button" class="thumb-image-open" onclick="openMediaPreview(\''+encodeURIComponent(x.src).replace(/'/g,'%27')+'\')" title="点击查看原图"><img src="'+escapeHtml(imgSrc(x.src))+'" alt="'+escapeHtml(x.label)+'" loading="lazy"><span class="thumb-zoom">查看大图 ↗</span></button>'+
      '<div class="editor-thumb-label">'+escapeHtml(x.label)+'</div>'+
      (s.type!=='hero'?'<div class="thumb-order-controls"><button type="button" '+(i===0?'disabled':'')+' onclick="reorderEditorImages(\''+s.type+'\','+x.index+','+(x.index-1)+')" aria-label="向前移动">←</button><span>拖动排序</span><button type="button" '+(i===s.items.length-1?'disabled':'')+' onclick="reorderEditorImages(\''+s.type+'\','+x.index+','+(x.index+1)+')" aria-label="向后移动">→</button></div>':'<div class="thumb-order-controls hero-thumb-note">主图</div>')+
      '<button type="button" class="media-remove" onclick="removeEditorImage(\''+s.type+'\','+x.index+')" aria-label="删除图片" title="删除图片">×</button>'+
    '</article>'
  ).join('')+'</div></section>':'').join('') || '<div class="media-empty">暂无图片，先从上方选择图片上传。</div>';
  wrap.querySelectorAll('.sortable-thumb[draggable="true"]').forEach(card=>{
    card.addEventListener('dragstart',e=>{draggedImage={type:card.dataset.imageType,index:Number(card.dataset.imageIndex)};card.classList.add('is-dragging');e.dataTransfer.effectAllowed='move';});
    card.addEventListener('dragend',()=>{card.classList.remove('is-dragging');draggedImage=null;});
    card.addEventListener('dragover',e=>{if(draggedImage&&draggedImage.type===card.dataset.imageType){e.preventDefault();card.classList.add('drag-over');}});
    card.addEventListener('dragleave',()=>card.classList.remove('drag-over'));
    card.addEventListener('drop',e=>{e.preventDefault();card.classList.remove('drag-over');if(draggedImage&&draggedImage.type===card.dataset.imageType)reorderEditorImages(draggedImage.type,draggedImage.index,Number(card.dataset.imageIndex));});
  });
  renderEditorPreview();
}

function reorderEditorImages(type,from,to){
  if(!editingProduct||from===to)return;
  const list=type==='color'?editingProduct.colors:type==='detail'?editingProduct.detailImages:type==='lookbook'?editingProduct.lookbookImages:null;
  if(!list||from<0||to<0||from>=list.length||to>=list.length)return;
  const item=list.splice(from,1)[0];list.splice(to,0,item);
  if(type==='detail')editingProduct.detailCards=list.map(image=>({image}));
  markDirty();renderEditorThumbs();renderEditorColors();
}
function removeEditorImage(type,index){
  if(!editingProduct)return;
  if(type==='hero'){const old=editingProduct.heroImage;editingProduct.heroImage='';if(editingProduct.cardImage===old)editingProduct.cardImage='';}
  else if(type==='color')editingProduct.colors.splice(index,1);
  else if(type==='detail'){editingProduct.detailImages.splice(index,1);editingProduct.detailCards=editingProduct.detailImages.map(image=>({image}));}
  else if(type==='lookbook')editingProduct.lookbookImages.splice(index,1);
  markDirty();renderEditorThumbs();renderEditorColors();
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

async function saveEditedProduct(publishIntent = null) {
  if (!editingProduct) return;
  syncEditorInputsToDraft();

  const p = editingProduct;
  if (publishIntent === true) p.published = true;
  if (publishIntent === false) p.published = false;
  if (p.published) {
    const issues = validateProductForPublish(p);
    if (issues.length) { alert("暂时不能上架，请补充：" + issues.join("、")); return; }
  } else { document.getElementById("publishCheck").innerHTML = ""; }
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
  const draftBtn = document.getElementById("edDraftBtn");
  btn.disabled = true; draftBtn.disabled = true;
  btn.textContent = "保存中…";

  const row = productToRow(p, sortIndex);

  try {
    const { error } = await sb
      .from("products")
      .upsert(row, { onConflict: "id" });
    if (error) throw error;
  } catch (err) {
    btn.disabled = false; draftBtn.disabled = false;
    btn.textContent = "保存并上架";
    console.error("Save failed:", err);
    alert("保存失败：" + (err.message || err));
    setStatus("保存失败：" + (err.message || err));
    return;
  }

  btn.disabled = false; draftBtn.disabled = false;
  btn.textContent = "保存并上架";

  if (isNew) {
    products.push(p);
  } else {
    products[editingIndex] = p;
  }

  savedSnapshots.set(p.id, JSON.stringify(row));
  dirty = false;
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

// Filters
function makeProductId(category,name){
  const slug=String(name||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const base=(category||'product')+'-'+(slug||'new-product');let candidate=base,n=2;
  while(products.some(p=>p.id===candidate&&p.id!==editingProduct?.id))candidate=base+'-'+n++;
  return candidate;
}
function refreshAutoProductId(){const el=document.getElementById('edId');if(!el||el.dataset.auto!=='true'||editingIndex!==null)return;el.value=makeProductId(document.getElementById('edCategory').value,document.getElementById('edName').value);}
document.getElementById('edName').addEventListener('input',()=>{refreshAutoProductId();renderEditorPreview();});
document.getElementById('edCategory').addEventListener('change',()=>{refreshAutoProductId();renderEditorPreview();});
document.getElementById('edId').addEventListener('input',()=>{const el=document.getElementById('edId');if(el.value.trim())el.dataset.auto='false';});

document.getElementById("searchInput").addEventListener("input", renderTable);
document.getElementById("mediaSearch").addEventListener("input", renderMediaLibrary);
document.getElementById("edPrice").addEventListener("input", renderEditorPreview);
document.getElementById("edSummary").addEventListener("input", renderEditorPreview);
document.querySelectorAll("[data-workspace-view]").forEach(link=>link.addEventListener("click",e=>{e.preventDefault();showWorkspaceView(link.dataset.workspaceView);}));
document.getElementById("categoryFilter").addEventListener("change", renderTable);
document.getElementById("sortFilter").addEventListener("change", renderTable);
document.getElementById("tbody").addEventListener("change",e=>{
  if(!e.target.matches(".product-select"))return;
  if(e.target.checked)selectedProductIds.add(e.target.value);else selectedProductIds.delete(e.target.value);
  updateBulkToolbar();
});
document.getElementById("selectAllProducts").addEventListener("change",e=>{
  const q=(document.getElementById("searchInput").value||"").toLowerCase().trim();
  const cat=document.getElementById("categoryFilter").value;
  products.forEach(p=>{
    const match=(cat==="all"||p.category===cat)&&(!q||(p.id+" "+p.name+" "+p.material+" "+p.summary).toLowerCase().includes(q));
    if(match){if(e.target.checked)selectedProductIds.add(p.id);else selectedProductIds.delete(p.id);}
  });
  renderTable();
});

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