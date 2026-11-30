"use strict";

const CHUNK = 120;            // miniatures ajoutées à chaque fois qu'on descend
// v1.1.1 : version des fichiers de la page. Doit être égale à __version__
// (galerie/__init__.py) : sinon, une ancienne version tourne encore en arrière-plan.
const APP_VERSION = "1.4.7";
const MODEL_TABS = ["loras", "checkpoints", "embeddings"];
const CAT_LABEL = { loras: "LoRAs", checkpoints: "checkpoints", embeddings: "embeddings" };
const RESERVE_CATS = ["loras", "checkpoints"];          // v1.1 : pas d'embeddings dans la Réserve
const canStore = (m) => RESERVE_CATS.includes(m.key.split("|")[0]);
const $ = (id) => document.getElementById(id);
const state = {
  tab: "images",
  items: [], list: [], shown: 0,             // images
  sim: null,                                 // v1.3.3 : filtre « images similaires » {label, test}
  models: {}, mlist: [], filtersCat: null,   // modèles
  viewList: [], current: -1, metaToken: 0,   // vue détaillée d'une image
  model: null, seg: "examples", exIndex: 0,  // fiche d'un modèle
  favOnly: false, mFavOnly: false,           // filtres favoris
  keptOnly: false, collection: {},           // Collection (v0.5)
  imgScope: "output", scopeFilters: {},       // v1.3 : Output et Collection séparées
  mUpdOnly: false, civitaiHost: "civitai.com", // v0.7
  ui: null,                                    // v0.8 : thème
  version: null, fetchRunning: false,        // mises à jour en direct
};

// -- v1.0 : pas de bulles d'aide natives ---------------------------------------
// Les attributs title font apparaître la bulle grise de Windows au survol. On les
// retire partout dès qu'ils apparaissent ; leur texte passe en aria-label (lecteurs
// d'écran, traduit par i18n.js comme avant). Un aria-label écrit à la main est gardé.
(() => {
  const strip = (e) => {
    const t = e.getAttribute("title");
    if (t === null) return;
    if (t && (!e.hasAttribute("aria-label") || e.dataset.tl)) {
      e.setAttribute("aria-label", t);
      e.dataset.tl = "1";
    }
    e.removeAttribute("title");
  };
  const scan = (root) => {
    if (root.nodeType !== 1) return;
    strip(root);
    for (const e of root.querySelectorAll("[title]")) strip(e);
  };
  new MutationObserver((recs) => {
    for (const r of recs) {
      if (r.type === "attributes") strip(r.target);
      else for (const n of r.addedNodes) scan(n);
    }
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["title"] });
  scan(document.documentElement);
})();

// -- icônes (SVG en ligne, aucune ressource externe) -------------------------
const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICONS = {
  images: P('<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-4.5-4.5L6 21"/>'),
  loras: P('<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>'),
  checkpoints: P('<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>'),
  embeddings: P('<path d="M5 6h14M5 12h9M5 18h12"/>'),
  refresh: P('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>'),
  search: P('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>'),
  close: P('<path d="M6 6l12 12M18 6 6 18"/>'),
  left: P('<path d="m15 5-7 7 7 7"/>'),
  right: P('<path d="m9 5 7 7-7 7"/>'),
  copy: P('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  open: P('<path d="M9 6h9v9M18 6 6 18"/>'),
  folder: P('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/>'),
  star: P('<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z"/>'),
  keep: P('<path d="M4 7h16v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7Z"/><path d="M3 3h18v4H3zM10 12h4"/>'),
  trash: P('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>'),
  broom: P('<path d="M14 4 9.5 12.5M6 13h8l2 8H4l2-8Z"/><path d="M8 17v4M12 17v4"/>'),
  check: P('<path d="m5 12 5 5 9-10"/>'),
  gear: P('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>'),
  sparkle: P('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'),
  up: P('<path d="M12 19V6m-6 6 6-6 6 6"/>'),
  download: P('<path d="M12 4v11m-5-5 5 5 5-5"/><path d="M5 20h14"/>'),
  eye: P('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'),
  eyeoff: P('<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.1 3.9M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c1.8 0 3.4-.6 4.8-1.4M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'),
  compare: P('<rect x="3" y="4" width="8" height="16" rx="1.5"/><rect x="13" y="4" width="8" height="16" rx="1.5"/>'),
  tag: P('<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Z"/><circle cx="8" cy="8" r="1.5"/>'),
  home: P('<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1Z"/>'),
  down: P('<path d="m6 9 6 6 6-6"/>'),
  palette: P('<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.9-.7-1.3-.7-2.2 0-.9.7-1.6 1.6-1.6H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3Z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="14.5" cy="7" r="1"/>'),
  keyboard: P('<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>'),
  reveal: P('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/><path d="m10 12 3 2.5-3 2.5"/>'),
  archive: P('<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>'),
  unarchive: P('<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h2M20 8v11a2 2 0 0 1-2 2h-2"/><path d="m9 15 3-3 3 3M12 12v9"/>'),
  cloud: P('<path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.5a4 4 0 0 1-.5 8.5"/><path d="M12 12v8m-3-3 3 3 3-3"/>'),
};
function icon(name) {
  const s = document.createElement("span");
  s.className = "ico";
  s.innerHTML = ICONS[name] || "";
  return s;
}
function hydrateIcons(root = document) {
  for (const e of root.querySelectorAll("[data-icon]")) e.innerHTML = ICONS[e.dataset.icon] || "";
}

// -- utilitaires -------------------------------------------------------------
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  // v1.4 : la fenêtre ne propose plus (et ne garde plus) les anciennes saisies d'un champ
  if (tag === "input" || tag === "textarea") e.setAttribute("autocomplete", "off");
  return e;
}
const q = (p) => encodeURIComponent(p);
const thumbUrl = (it) => `/api/thumb?p=${q(it.p)}&v=${it.mtime}`;
const imageUrl = (it) => `/api/image?p=${q(it.p)}&v=${it.mtime}`;
const previewUrl = (key, v) => `/api/preview?key=${q(key)}&v=${v || 0}`;
const UI_LANG = window.LANG === "en" ? "en" : "fr";
const fmtDate = (t) => new Date(t * 1000).toLocaleString(UI_LANG === "en" ? "en-GB" : "fr-FR",
  { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const UNITS = UI_LANG === "en" ? ["GB", "MB", "KB"] : ["Go", "Mo", "Ko"];
const fmtSize = (b) => (b >= 1e9 ? `${(b / 1e9).toFixed(2)} ${UNITS[0]}` : b >= 1e6 ? `${(b / 1e6).toFixed(1)} ${UNITS[1]}`
  : `${Math.max(1, Math.round(b / 1e3))} ${UNITS[2]}`);
const post = (path, body) => api(path, { method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body || {}) });
const plural = (n, w) => `${n} ${w}${n > 1 ? "s" : ""}`;
const has = (v) => v !== null && v !== undefined && v !== "";

/** Image Civitai redimensionnée par leur CDN (évite de charger l'original de 3 Mo).
    Les vidéos ne passent pas par là : redimensionnées, elles ne se lisent plus. */
function civitaiSized(url, width) {
  return /\/original=true\//.test(url) ? url.replace("/original=true/", `/width=${width}/`) : url;
}

/** Image de la carte d'un modèle : l'aperçu téléchargé, sinon (v1.0.1) la première
 *  image d'exemple chargée directement depuis Civitai, comme dans la fiche. */
function thumbOf(m) {
  if (m.has_preview && !m.preview_video) return previewUrl(m.key, m.pv);
  return m.has_preview ? null : m.ex_thumb || null;
}
/** <img> d'aperçu qui laisse place aux initiales si l'image ne se charge pas. */
function thumbImg(src, name, cls) {
  const img = el("img");
  img.loading = "lazy";
  img.alt = "";
  img.draggable = false;
  // à la place de l'image (pas à la fin : les infos de la carte restent par-dessus)
  img.onerror = () => img.replaceWith(cls ? el("div", cls, initials(name)) : initials(name));
  img.src = src;
  return img;
}

function favBadge() {
  const s = el("span", "favb");
  s.append(icon("star"));
  return s;
}

async function setFav(kind, id, on) {
  await post("/api/fav", { kind, ids: Array.isArray(id) ? id : [id], on });
  const n = Array.isArray(id) && id.length > 1 ? `${id.length} ` : "";
  toast(on ? `${n}Ajouté${n ? "s" : ""} aux favoris` : `${n}Retiré${n ? "s" : ""} des favoris`);
}

function paintStar(btn, on) {
  btn.classList.toggle("on", on);
  btn.title = on ? "Retirer des favoris" : "Ajouter aux favoris";
}

async function api(path, opts) {
  const r = await fetch(path, opts);
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || r.statusText);
  return data;
}

function toast(text, long) {
  const t = $("toast");
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.hidden = true; }, long ? 3500 : 1300);
}

async function copyText(text, what, node) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = el("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;opacity:0";
    document.body.append(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  toast(`${what} copié`);
  if (node) {
    node.classList.remove("copied");
    void node.offsetWidth;
    node.classList.add("copied");
  }
}

// -- composants --------------------------------------------------------------
function section(title, action, ...children) {
  const s = el("section", "sec");
  const h = el("h3", null, title);
  if (action) h.append(action);
  s.append(h, ...children.filter(Boolean));
  return s;
}

function textAction(label, fn) {
  const b = el("button", "act", label);
  b.type = "button";
  b.onclick = (e) => { e.stopPropagation(); fn(b); };
  return b;
}

/** Bloc de prompt : un clic n'importe où copie tout le texte. */
function promptBox(text, neg) {
  if (!text) {
    const d = el("div", `prompt empty${neg ? " neg" : ""}`, t("Aucun"));   // .prompt n'est jamais traduit par i18n.js
    return d;
  }
  const b = el("button", `prompt clamp${neg ? " neg" : ""}`);
  b.type = "button";
  b.title = "Cliquer pour copier";
  const txt = el("span", "txt", text);
  b.append(txt, icon("copy"));
  b.onclick = () => copyText(text, neg ? "Prompt négatif" : "Prompt positif", b);
  // Un long prompt s'affiche replié, avec « Voir tout » (pas de barre de défilement dedans)
  const wrap = el("div", "prompt-wrap");
  const more = el("button", "act more", "Voir tout");
  more.type = "button";
  more.hidden = true;
  more.onclick = () => {
    const open = b.classList.toggle("clamp");
    more.textContent = open ? "Voir tout" : "Replier";
  };
  wrap.append(b, more);
  const check = () => {
    if (!b.isConnected) return;
    if (txt.scrollHeight > txt.clientHeight + 2) more.hidden = false;
  };
  requestAnimationFrame(() => requestAnimationFrame(check));
  return wrap;
}

/** Puces de paramètres : un clic copie la valeur. */
function paramChips(rows) {
  const box = el("div", "params");
  for (const [k, v] of rows) {
    if (!has(v)) continue;
    const b = el("button", "param");
    b.type = "button";
    b.title = `Copier : ${v}`;
    b.append(el("span", "k", k), el("span", "v", String(v)));
    b.onclick = () => copyText(String(v), k, b);
    box.append(b);
  }
  return box.children.length ? box : null;
}

function trigChip(word, big) {
  const b = el("button", big ? "trig big" : "trig");
  b.type = "button";
  b.title = "Cliquer pour copier";
  b.append(el("span", null, word), icon("copy"));
  b.onclick = (e) => { e.stopPropagation(); copyText(word, "Trigger word", b); };
  return b;
}

function trigList(words, big) {
  const t = el("div", "trigs");
  for (const w of words) t.append(trigChip(w, big));
  return t;
}

function kv(rows) {
  const dl = el("dl", "kv");
  for (const [k, v] of rows) {
    if (!has(v)) continue;
    dl.append(el("dt", null, k), el("dd", null, String(v)));
  }
  return dl;
}

function fillSelect(sel, allLabel, values) {
  const keep = sel.options.length ? sel.value : "*";   // "" = dossier racine
  sel.textContent = "";
  sel.append(new Option(allLabel, "*"));
  for (const [value, label] of values) sel.append(new Option(label, value));
  sel.value = [...sel.options].some((o) => o.value === keep) ? keep : "*";
}

function countBy(list, fn) {
  const m = new Map();
  for (const it of list) for (const v of fn(it)) m.set(v, (m.get(v) || 0) + 1);
  return [...m.entries()].sort((a, b) => String(a[0]).localeCompare(String(b[0]), "fr"));
}

/** v1.3.3 : texte (chemin, message d'erreur) sûr à mettre dans du HTML. */
const escHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function showMessage(title, html = "") {
  $("message").innerHTML = "";
  $("message").append(el("strong", null, title));
  if (html) $("message").insertAdjacentHTML("beforeend", html);
  $("message").hidden = false;
}

function lockScroll() {
  const open = !$("viewer").hidden || !$("mviewer").hidden || !$("settings").hidden || !$("dlpanel").hidden
    || !$("dupspanel").hidden || !$("dialog").hidden || !$("palette").hidden || tour.on
    || ($("compare") && !$("compare").hidden);
  document.body.style.overflow = open ? "hidden" : "";
}

// -- navigation --------------------------------------------------------------
$("rail").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-tab]");
  if (b) {
    const t = b.dataset.tab;
    const scope = t === "collection" ? "collection" : t === "images" ? "output" : null;
    if (scope ? state.tab !== "images" || state.imgScope !== scope : t !== state.tab) clearSelection();
    switchTab(t === "collection" ? "images" : t, scope);
  }
});

/** scope (v1.3) : "output" ou "collection" pour la page des images ;
    sans scope, la page des images garde celle déjà affichée. */
async function switchTab(tab, scope) {
  if (tab === "collection") { tab = "images"; scope = "collection"; }
  if (tab === "images" && scope && scope !== state.imgScope) setImgScope(scope);
  state.tab = tab;
  const railTab = tab === "images" && state.imgScope === "collection" ? "collection" : tab;
  for (const b of $("rail").querySelectorAll("button[data-tab]")) b.classList.toggle("on", b.dataset.tab === railTab);
  const isImages = tab === "images";
  const isHome = tab === "home";
  $("tools-images").hidden = !isImages;
  $("view-images").hidden = !isImages;
  $("tools-models").hidden = isImages || isHome;
  $("view-models").hidden = isImages || isHome;
  $("view-home").hidden = !isHome;
  $("message").hidden = true;
  window.scrollTo(0, 0);
  if (isHome) return renderHome();
  if (isImages) return applyFilter();
  if (state.filtersCat !== tab) {        // filtres remis à zéro pour chaque catégorie
    state.filtersCat = tab;
    $("m-folder").textContent = "";
    $("m-base").textContent = "";
    $("m-search").value = "";
  }
  if (!state.models[tab]) await loadModels(tab);
  fillModelFilters();
  applyModelFilter();
}

// ============================================================================
// IMAGES
// ============================================================================
async function loadImages() {
  const data = await api("/api/images");
  state.items = data.items;
  state.imagesError = data.error;
  state.collection = data.collection || {};
  state.examplesDir = data.examples_dir;
  $("c-images").textContent = data.items.filter((i) => i.src === "output").length || "";
  $("c-collection").textContent = data.items.filter((i) => i.kept).length || "";
  fillImageFilters();
}

// -- v1.3 : Output et Collection --------------------------------------------
// Output : les images du dossier output (gardées comprises, avec leur badge).
// Collection : les images gardées, qu'elles soient encore dans output ou non.
// Chaque page garde sa recherche et ses filtres.
const scopeItems = () => (state.imgScope === "collection"
  ? state.items.filter((i) => i.kept) : state.items.filter((i) => i.src === "output"));

function fillImageFilters() {
  const items = scopeItems();
  const folders = countBy(items, (i) => [i.folder]).sort((a, b) => a[0].localeCompare(b[0]));
  fillSelect($("folder"), `Tous les dossiers (${items.length})`,
    folders.map(([k, n]) => [k, `${k || "Racine"} (${n})`]));
  fillSelect($("f-model"), "Tous les modèles",
    countBy(items, (i) => (i.model ? [i.model] : [])).map(([k, n]) => [k, `${k} (${n})`]));
  fillSelect($("f-lora"), "Toutes les LoRAs",
    countBy(items, (i) => i.loras).map(([k, n]) => [k, `${k} (${n})`]));
}

function setImgScope(scope) {
  const f = (id) => $(id).value;
  state.scopeFilters[state.imgScope] = { search: f("search"), folder: f("folder"), model: f("f-model"),
    lora: f("f-lora"), fav: state.favOnly, kept: state.keptOnly };
  state.imgScope = scope;
  const s = state.scopeFilters[scope] || {};
  $("search").value = s.search || "";
  for (const [id, k] of [["folder", "folder"], ["f-model", "model"], ["f-lora", "lora"]]) $(id).value = "*", $(id).dataset.want = s[k] ?? "*";
  state.favOnly = !!s.fav;
  state.keptOnly = false; // v1.4 : le filtre « Gardées » n'existe plus (c'est la page Collection)
  fillImageFilters();
  for (const id of ["folder", "f-model", "f-lora"]) {
    const sel = $(id);
    if ([...sel.options].some((o) => o.value === sel.dataset.want)) sel.value = sel.dataset.want;
    delete sel.dataset.want;
  }
  // la pastille « Gardées » est toujours cachée (voir index.html)
  window.scrollTo(0, 0);
}

/** Vrai quand on regarde la page Collection (grille ou image ouverte depuis elle). */
const inCollectionView = () => state.tab === "images" && state.imgScope === "collection"
  && ($("viewer").hidden || state.viewList === state.list);

/** Texte dans lequel la recherche cherche : prompt, nom du fichier, modèle, LoRAs, seed (v1.3.3). */
function haystack(i) {
  if (i._hay === undefined) i._hay = [i.pos, i.name, i.model, i.gen?.seed, ...(i.loras || [])].filter((x) => has(x)).join(" \n ").toLowerCase();
  return i._hay;
}

/** Les images qui passent les filtres et la recherche, dans l'ordre de la grille. */
function filterList() {
  const folder = $("folder").value;
  const model = $("f-model").value;
  const lora = $("f-lora").value;
  const terms = $("search").value.toLowerCase().split(",").map((t) => t.trim()).filter(Boolean);
  return scopeItems().filter((i) =>
    (folder === "*" || i.folder === folder)
    && (model === "*" || i.model === model)
    && (lora === "*" || i.loras.includes(lora))
    && (!state.favOnly || i.fav)
    && (!state.keptOnly || i.kept)
    && (!state.sim || state.sim.test(i))
    && (!terms.length || terms.every((t) => haystack(i).includes(t))));
}
const dayCountsOf = (list) => countBy(list, (i) => [dayKey(i.mtime)]).reduce((o, [k, n]) => (o[k] = n, o), {});

function applyFilter() {
  state.list = filterList();
  $("count").textContent = plural(state.list.length, "image");
  $("grid").textContent = "";
  state.shown = 0;
  state.lastSec = null;
  state.dayCounts = dayCountsOf(state.list);
  paintChips();
  $("message").hidden = true;
  if (state.imagesError) {
    showMessage("Le dossier des images est introuvable.",
      `${escHtml(state.imagesError)}<br>Corrige <code>output_dir</code> dans <code>config.json</code>, puis relance SeedVault.`);
  } else if (!state.list.length) {
    if (state.favOnly && !state.items.some((i) => i.fav)) {
      showMessage("Aucune image en favori.", "Ouvre une image et clique sur l'étoile, ou appuie sur F.");
    } else if ((state.keptOnly || state.imgScope === "collection") && !state.items.some((i) => i.kept)) {
      showMessage("Aucune image gardée pour l'instant.",
        "Ouvre une image et clique sur « Garder » : elle est copiée dans la Collection et reste même si tu la supprimes de output.");
    } else {
      const any = scopeItems().length;
      showMessage(any ? "Aucune image ne correspond." : "Aucune image pour l'instant.",
        any ? "Retire un filtre ou change ta recherche." : "Les générations de ComfyUI apparaîtront ici.");
    }
  }
  pruneSelection(state.list.map((x) => x.p));
  renderMore();
}

function keptBadge(it) {
  const s = el("span", it.src === "vault" ? "keptb only" : "keptb");
  s.title = it.src === "vault" ? "Seulement dans la Collection" : "Gardée dans la Collection";
  s.append(icon("keep"));
  return s;
}

function tileAct(act, ico, cls, title) {
  const b = el("span", `tile-act${cls ? ` ${cls}` : ""}`);
  b.setAttribute("role", "button");
  b.dataset.act = act;
  b.title = title;
  b.append(icon(ico));
  return b;
}
function tileCheck() {
  const c = el("span", "tile-check");
  c.setAttribute("role", "checkbox");
  c.dataset.act = "check";
  c.title = "Sélectionner";
  c.append(icon("check"));
  return c;
}

function imageTile(it, i) {
  const b = el("button", it.has === false ? "tile nometa" : "tile");
  b.type = "button";
  b.dataset.i = i;
  b.dataset.id = it.p;
  b.dataset.ar = tileAr(it).toFixed(4);
  b.dataset.sig = tileSig(it);
  b.style.setProperty("--ar", b.dataset.ar);
  if (sel.ids.has(it.p)) b.classList.add("sel");
  const img = el("img");
  img.draggable = false;
  img.loading = "lazy";
  img.decoding = "async";
  img.alt = it.name;
  img.onload = () => { img.classList.add("ok"); b.classList.add("loaded"); };
  img.onerror = () => { b.dataset.broken = t("Image illisible"); b.classList.add("loaded", "broken"); };   // v1.2.2 : image abîmée
  img.src = thumbUrl(it);
  // Au survol : actions en haut, infos de génération en bas
  const info = el("div", "tile-info");
  const acts = el("div", "tile-acts");
  acts.append(
    tileAct("fav", "star", it.fav ? "fav-on" : "", it.fav ? "Retirer des favoris" : "Ajouter aux favoris"),
    tileAct("keep", "keep", it.kept ? "keep-on" : "", it.src === "vault" ? "Seulement dans la Collection"
      : it.kept ? "Gardée : retirer de la Collection" : "Garder : copier dans la Collection"),
    tileAct("del", "trash", "del", "Supprimer (Suppr)"));
  const meta = el("div", "tile-meta");
  if (it.model) meta.append(el("div", "tile-model", it.model));
  if (it.loras?.length) {
    const l = el("div", "tile-loras");
    it.loras.slice(0, 2).forEach((x, k) => {
      const w = it.lw?.[k];
      l.append(el("span", null, has(w) ? `${x} ${w}` : x));
    });
    if (it.loras.length > 2) l.append(el("span", null, `+${it.loras.length - 2} LoRA${it.loras.length > 3 ? "s" : ""}`));
    meta.append(l);
  }
  const g = it.gen || {};
  const gen = [has(g.seed) && `Seed ${g.seed}`, has(g.steps) && `${g.steps} steps`, has(g.cfg) && `CFG ${g.cfg}`]
    .filter(Boolean).join(" · ");
  if (gen) meta.append(el("div", "tile-gen", gen));
  info.append(acts, meta);
  b.append(img, tileCheck(), info);
  if (it.fav) b.append(favBadge());
  if (it.kept) b.append(keptBadge(it));
  return b;
}

/** Redessine la tuile d'une image (après favori, Garder…). */
function repaintTile(it) {
  const old = $("grid").querySelector(`.tile[data-id="${CSS.escape(it.p)}"]`);
  if (old) old.replaceWith(imageTile(it, Number(old.dataset.i)));
}

/** Les actions d'une tuile (survol, menu du clic droit). */
async function imageAction(act, it) {
  if (act === "open") return openViewer(state.list, state.list.indexOf(it));
  if (act === "reveal") return reveal("image", it.p);
  if (act === "copy") return copyText(it.pos || "", "Prompt");
  if (act === "del") return deleteImages([it]);
  if (act === "fav") {
    try {
      await setFav("image", it.p, !it.fav);
      it.fav = !it.fav;
      repaintTile(it);
      if (state.favOnly) applyFilter();
    } catch (err) { toast(err.message, true); }
    return;
  }
  if (act === "keep") {
    if (it.kept) return unkeepImages([it]);
    if (state.collection.error) return toast(state.collection.error, true);
    try {
      const r = await post("/api/keep", { ids: [it.p] });
      await reportFailures(r, "image");
      toast(r.copied ? "Image gardée dans la Collection" : "Déjà dans la Collection");
      await afterImageChange([]);
    } catch (err) { toast(err.message, true); }
  }
}

async function reveal(kind, id) {
  try {
    await post("/api/reveal", { kind, id });
  } catch (err) {
    toast(err.message, true);
  }
}

// -- mosaïque par jour ----------------------------------------------------------
// Les images sont groupées par jour (Aujourd'hui, Hier, puis la date), et chaque
// groupe est une mosaïque en colonnes : chaque tuile va dans la colonne la plus
// courte. Les hauteurs viennent du format de l'image (pas besoin d'attendre le
// chargement), et ajouter des images en bas ne déplace jamais celles déjà affichées.
const GAP = 12;
const dayKey = (t) => { const d = new Date(t * 1000); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
function dayLabel(t) {
  const d = new Date(t * 1000);
  const today = new Date();
  const k = dayKey(t);
  if (k === dayKey(today / 1000)) return "Aujourd'hui";
  const y = new Date(today);
  y.setDate(y.getDate() - 1);
  if (k === dayKey(y / 1000)) return "Hier";
  const opts = { weekday: "long", day: "numeric", month: "long" };
  if (d.getFullYear() !== today.getFullYear()) opts.year = "numeric";
  const s = d.toLocaleDateString(UI_LANG === "en" ? "en-GB" : "fr-FR", opts);
  return s.charAt(0).toUpperCase() + s.slice(1);
}
const tileAr = (it) => (it.w && it.h ? it.w / it.h : 2 / 3);

function masonryCols(box) {
  const w = box.clientWidth || $("grid").clientWidth || 800;
  const size = state.colSize || 210;
  return Math.max(1, Math.floor((w + GAP) / (size + GAP)));
}
/** Prépare les colonnes d'un groupe (ou les refait, après un changement de taille). */
const rowsView = () => (state.ui?.grid_view || "rows") === "rows";
function layoutSection(sec) {
  if (rowsView()) {
    // rangées : même hauteur sur une ligne, la ligne remplit la largeur (CSS)
    sec.mas.className = "mas rows";
    sec.mas.textContent = "";
    sec.cols = null;
    sec.mas.append(...sec.tiles);
    return;
  }
  sec.mas.className = "mas";
  const n = masonryCols(sec.mas);
  sec.mas.textContent = "";
  sec.cols = [];
  sec.heights = [];
  for (let k = 0; k < n; k++) {
    const c = el("div", "mcol");
    sec.mas.append(c);
    sec.cols.push(c);
    sec.heights.push(0);
  }
  sec.cw = (sec.mas.clientWidth - GAP * (n - 1)) / n || 200;
  for (const t of sec.tiles) placeTile(sec, t);
}
function placeTile(sec, tile) {
  if (!sec.cols) { sec.mas.append(tile); return; }
  let k = 0;
  for (let j = 1; j < sec.heights.length; j++) if (sec.heights[j] < sec.heights[k] - 1) k = j;
  sec.cols[k].append(tile);
  sec.heights[k] += sec.cw / Number(tile.dataset.ar) + GAP;
}

function renderMore() {
  const end = Math.min(state.shown + CHUNK, state.list.length);
  for (let i = state.shown; i < end; i++) {
    const it = state.list[i];
    const key = dayKey(it.mtime);
    let sec = state.lastSec;
    if (!sec || sec.key !== key) {
      const box = el("section", "day");
      const head = el("div", "day-h");
      head.append(el("h2", null, dayLabel(it.mtime)), el("span", null, plural(state.dayCounts[key] || 0, "image")));
      const mas = el("div", "mas");
      box.append(head, mas);
      $("grid").append(box);
      sec = { key, mas, tiles: [] };
      box._sec = sec;
      state.lastSec = sec;
      layoutSection(sec);
    }
    const tile = imageTile(it, i);
    sec.tiles.push(tile);
    placeTile(sec, tile);
  }
  state.shown = end;
}

function relayoutGrid() {
  for (const box of $("grid").querySelectorAll(".day")) if (box._sec) layoutSection(box._sec);
}
let lastGridW = 0;
new ResizeObserver(() => {
  const w = $("grid").clientWidth;
  if (!w || Math.abs(w - lastGridW) < 2) return;
  lastGridW = w;
  clearTimeout(relayoutGrid.timer);
  relayoutGrid.timer = setTimeout(relayoutGrid, 60);
}).observe($("grid"));

new IntersectionObserver((entries) => {
  if (state.tab === "images" && entries[0].isIntersecting && state.shown < state.list.length) renderMore();
}, { rootMargin: "900px" }).observe($("sentinel"));

$("grid").addEventListener("click", (e) => {
  const tile = e.target.closest(".tile");
  if (!tile || drag.justDragged) return;
  const act = e.target.closest("[data-act]")?.dataset.act;
  if (act === "check") return toggleOne(e, tile);
  if (act) return imageAction(act, state.list[Number(tile.dataset.i)]);
  if (selectClick(e, tile)) return;
  openViewer(state.list, Number(tile.dataset.i));
});
for (const id of ["folder", "f-model", "f-lora"]) $(id).onchange = applyFilter;
// -- pastilles de filtres -------------------------------------------------------
/** Pastille liée à une liste cachée : « Modèle », ou « Modèle : wai » avec sa croix.
    data-keep : réglage sans « tous » (le tri) : toujours la flèche, jamais de croix. */
function paintSelChip(c) {
  const s = $(c.dataset.sel);
  const keep = !!c.dataset.keep;
  const on = keep ? s.selectedIndex > 0 : s.value !== "*";
  c.classList.toggle("on", on);
  c.textContent = "";
  const opt = s.selectedOptions[0];
  const label = keep ? `${c.dataset.label} : ${opt ? opt.textContent : ""}`
    : on ? `${c.dataset.label} : ${s.value === "" ? "Racine" : s.value}` : c.dataset.label;
  c.append(el("span", "chip-t", label));
  if (on && !keep) {
    const x = el("span", "chip-x");
    x.dataset.clear = "1";
    x.title = "Retirer ce filtre";
    x.append(icon("close"));
    c.append(x);
  } else {
    const v = el("span", "chip-v");
    v.append(icon("down"));
    c.append(v);
  }
  return on && !keep;
}

function paintChips() {
  let any = false;
  for (const c of $("chips").querySelectorAll(".chip[data-sel]")) {
    const s = $(c.dataset.sel);
    const on = s.value !== "*";
    any ||= on;
    c.classList.toggle("on", on);
    c.textContent = "";
    const opt = s.selectedOptions[0];
    const label = on ? `${c.dataset.label} : ${s.value === "" ? "Racine" : s.value}` : c.dataset.label;
    c.append(el("span", "chip-t", label));
    if (on) {
      const x = el("span", "chip-x");
      x.dataset.clear = "1";
      x.title = "Retirer ce filtre";
      x.append(icon("close"));
      c.append(x);
      c.title = opt ? opt.textContent : label;
    } else {
      const v = el("span", "chip-v");
      v.append(icon("down"));
      c.append(v);
      c.removeAttribute("title");
    }
    // le dossier n'a d'intérêt que s'il y a des sous-dossiers
    if (c.dataset.chip === "folder") c.hidden = (s.options.length <= 2 && !on) || state.imgScope === "collection";
  }
  $("fav-only").classList.toggle("on", state.favOnly);
  $("kept-only").classList.toggle("on", state.keptOnly);
  any ||= state.favOnly || state.keptOnly;
  // v1.3.3 : pastille « Similaires » (visible seulement quand le filtre est actif)
  const sc = $("sim-chip");
  sc.hidden = !state.sim;
  if (state.sim) {
    sc.textContent = "";
    const x = el("span", "chip-x");
    x.append(icon("close"));
    sc.append(el("span", "chip-t", state.sim.label), x);
    any = true;
  }
  $("chips").querySelector('[data-chip="all"]').classList.toggle("on", !any);
}

function closeChipMenu() {
  $("chip-menu").hidden = true;
}
function openChipMenu(chip) {
  const s = $(chip.dataset.sel);
  const box = $("chip-menu");
  box.textContent = "";
  const opts = [...s.options];
  let list;
  const fill = (q) => {
    list.textContent = "";
    for (const o of opts) {
      if (q && o.value !== "*" && !o.textContent.toLowerCase().includes(q)) continue;
      const b = el("button", o.value === s.value ? "on" : null);
      b.type = "button";
      b.setAttribute("role", "menuitemradio");
      b.append(el("span", null, o.textContent));
      b.onclick = () => { s.value = o.value; closeChipMenu(); (chip.closest("#m-chips") ? applyModelFilter : applyFilter)(); };
      list.append(b);
    }
  };
  if (opts.length > 10) {
    const f = el("input");
    f.type = "search";
    f.placeholder = "Filtrer…";
    f.className = "chip-find";
    f.oninput = () => fill(f.value.trim().toLowerCase());
    box.append(f);
  }
  list = el("div", "chip-list");
  box.append(list);
  fill("");
  box.hidden = false;
  const r = chip.getBoundingClientRect();
  box.style.left = `${Math.min(r.left, innerWidth - box.offsetWidth - 8)}px`;
  box.style.top = `${r.bottom + 6}px`;
  (box.querySelector(".chip-find") || box.querySelector("button.on") || box.querySelector("button"))?.focus({ preventScroll: true });
}

$("chips").addEventListener("click", (e) => {
  const c = e.target.closest(".chip");
  if (!c) return;
  const kind = c.dataset.chip;
  if (c.id === "sim-chip") { state.sim = null; return applyFilter(); }
  if (kind === "all") {
    state.sim = null;
    state.favOnly = state.keptOnly = false;
    for (const id of ["folder", "f-model", "f-lora"]) $(id).value = "*";
    return applyFilter();
  }
  if (kind === "fav") { state.favOnly = !state.favOnly; return applyFilter(); }
  if (kind === "kept") { state.keptOnly = !state.keptOnly; return applyFilter(); }
  if (e.target.closest("[data-clear]")) { $(c.dataset.sel).value = "*"; return applyFilter(); }
  if (!$("chip-menu").hidden && state.chipOpen === c) { state.chipOpen = null; return closeChipMenu(); }
  state.chipOpen = c;
  openChipMenu(c);
});
$("search").addEventListener("input", () => {
  clearTimeout(applyFilter.timer);
  applyFilter.timer = setTimeout(applyFilter, 150);
});

// -- vue détaillée d'une image -----------------------------------------------
function setSub(node, parts) {
  node.textContent = "";
  for (const p of parts) if (has(p)) node.append(el("span", null, p));
}

function openViewer(list, i) {
  if (i < 0 || i >= list.length) return;
  state.viewList = list;
  state.current = i;
  const it = list[i];
  if (document.activeElement?.matches("input, select, textarea")) document.activeElement.blur();
  $("viewer").hidden = false;
  lockScroll();
  resetZoom();
  $("full").classList.remove("iv-in");
  void $("full").offsetWidth;               // relance l'animation d'ouverture
  $("full").classList.add("iv-in");
  $("full").src = imageUrl(it);
  paintTint(it);
  paintFilm();
  $("v-name").textContent = it.name;
  $("v-name").title = it.name;
  setSub($("v-sub"), [it.folder || "Racine", fmtDate(it.mtime), keptLabel(it)]);
  $("prev").disabled = i === 0;
  $("next").disabled = i === list.length - 1;
  paintStar($("v-fav"), !!it.fav);
  paintViewerActions(it);
  // v1.2 : depuis « Mes images » d'une fiche, l'image peut devenir l'aperçu du modèle
  $("v-cover").hidden = !(state.model && !$("mviewer").hidden && list === state.model.images);
  $("v-info").textContent = "";
  $("v-info").append(el("div", "hint sec", "Lecture des informations…"));
  const token = ++state.metaToken;
  api(`/api/meta?p=${q(it.p)}`)
    .then((m) => { if (token === state.metaToken) renderMeta(m, it); })
    .catch((err) => {
      if (token !== state.metaToken) return;
      $("v-info").textContent = "";
      $("v-info").append(el("div", "none", `Lecture impossible : ${err.message}`));
    });
}

function closeViewer() {
  $("viewer").hidden = true;
  $("full").removeAttribute("src");
  $("film").textContent = "";
  film.list = null;
  lockScroll();
  if (state.viewList === state.list) {
    const tile = $("grid").querySelector(`.tile[data-i="${state.current}"]`);
    if (tile) tile.focus({ preventScroll: false });
  }
}

function genRows(s) {
  const rows = [["Seed", s.seed], ["Steps", s.steps], ["CFG", s.cfg],
    ["Sampler", s.sampler_name], ["Scheduler", s.scheduler]];
  if (has(s.denoise) && Number(s.denoise) !== 1) rows.push(["Denoise", s.denoise]);
  return rows;
}

// -- trigger words réellement utilisés dans le prompt (v0.6.2) ---------------
/** Tag normalisé : minuscules, sans poids « (tag:1.2) », « _ » → espace. */
function normTag(t) {
  return t.toLowerCase().replace(/\\([()[\]])/g, "$1").replace(/<[^>]*>/g, " ")
    .replace(/:\s*-?\d+(\.\d+)?/g, "").replace(/[()[\]{}]/g, " ").replace(/_/g, " ")
    .replace(/\s+/g, " ").trim();
}
const splitTags = (text) => text.split(/[,\n]/).map(normTag).filter(Boolean);
const escapeRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Pour chaque LoRA : les entrées de trigger words présentes dans le prompt.
    Une entrée est retenue si son premier tag (le mot-clé) est dans le prompt,
    ou si tous ses tags y sont. Entre plusieurs variantes du même mot-clé
    (« Su1se1Schl, … »), on garde celle qui a le plus de tags dans le prompt.
    missing : LoRAs qui ont des trigger words, mais aucun dans le prompt. */
function usedTriggers(loras, prompt) {
  const ptags = new Set(splitTags(prompt));
  const flat = ` ${splitTags(prompt).join(" , ")} `;
  const hasKey = (k) => ptags.has(k) || new RegExp(`(^|[\\s,])${escapeRe(k)}($|[\\s,])`).test(flat);
  const words = [];
  const missing = [];
  for (const l of loras) {
    const entries = l.trained_words || [];
    if (!entries.length) continue;
    const groups = new Map();
    for (const e of entries) {
      const tags = splitTags(e);
      if (!tags.length) continue;
      const score = tags.filter((t) => ptags.has(t)).length / tags.length;
      const keyIn = hasKey(tags[0]);
      if (!keyIn && score < 1) continue;
      const g = groups.get(tags[0]);
      if (!g || score > g.score) groups.set(tags[0], { e, score });
    }
    if (!groups.size) missing.push(l.name);
    for (const { e } of groups.values()) {
      const clean = e.trim().replace(/,\s*$/, "");
      if (!words.includes(clean)) words.push(clean);
    }
  }
  return { words, missing };
}

function modelLink(label, key, weight) {
  const c = el(key ? "button" : "div", "link");
  c.append(el("span", null, label));
  const right = el("span", "w");
  if (has(weight)) right.textContent = String(weight);
  if (key) {
    c.type = "button";
    c.title = "Ouvrir la fiche";
    c.onclick = () => { closeViewer(); openModel(key); };
    const go = icon("open");
    go.classList.add("go");
    right.append(go);
    right.style.display = "inline-flex";
    right.style.gap = "8px";
    right.style.alignItems = "center";
  }
  c.append(right);
  return c;
}

function renderMeta(m, it) {
  const box = $("v-info");
  box.textContent = "";
  setSub($("v-sub"), [it.folder || "Racine", fmtDate(it.mtime), m.width ? `${m.width}×${m.height}` : null, keptLabel(it)]);
  if (!m.has_meta) {
    box.append(el("div", "none", m.error || "Pas d'informations de génération dans ce fichier."));
    return;
  }
  const tw = usedTriggers(m.loras || [], m.positive || "");
  if (tw.words.length || tw.missing.length) {
    const parts = [];
    if (tw.words.length) parts.push(trigList(tw.words));
    for (const name of tw.missing) {
      const h = el("div", "hint warn-text", `${name} : aucun de ses trigger words dans le prompt`);
      parts.push(h);
    }
    box.append(section("Trigger words",
      tw.words.length > 1 ? textAction("Tout copier", (b) => copyText(tw.words.join(", "), "Trigger words", b)) : null,
      ...parts));
  }
  box.append(section("Prompt positif", null, promptBox(m.positive)));
  box.append(section("Prompt négatif", null, promptBox(m.negative, true)));
  const models = [modelLink(m.model || "Inconnu", m.model_key)];

  if (m.loras && m.loras.length) {
    const blocks = m.loras.map((l) => {
      const wrap = el("div", "lora");
      let w = l.strength_model ?? "";
      if (has(l.strength_clip) && l.strength_clip !== l.strength_model) w = `${w} / clip ${l.strength_clip}`;
      wrap.append(modelLink(l.name, l.key, w));
      const n = (l.trained_words || []).length;
      if (l.deleted) {
        wrap.append(el("div", "hint tw-more", `LoRA supprimée · ${n} trigger word${n > 1 ? "s" : ""} gardé${n > 1 ? "s" : ""} en mémoire`));
      } else if (n) {
        const b = el("button", "act tw-more", `${n} trigger word${n > 1 ? "s" : ""} : voir la fiche`);
        b.type = "button";
        b.onclick = () => { closeViewer(); openModel(l.key); };
        wrap.append(b);
      }
      return wrap;
    });
    models.push(...blocks);
  }
  box.append(section(m.loras?.length ? "Modèle et LoRAs" : "Modèle", null, ...models));
  if (m.embeddings && m.embeddings.length) {
    box.append(section("Embeddings", null, ...m.embeddings.map((e) => modelLink(e.name, e.key))));
  }
  box.append(section("Génération", textAction("Copier la config", (b) => copyText(configText(m), "Config", b)),
    paramChips([...genRows(m.sampler), ["Source", m.source]])));
  for (const d of m.detailers || []) {
    box.append(section(d.title, null, paramChips([...genRows(d), ["Détecteur", d.detector], ...(d.extra || [])])));
  }
  const sim = similarButtons(m, it);
  if (sim) box.append(section("Images similaires", null, sim));
}

/** v1.3.3 : la config de l'image en texte (modèle, LoRAs et poids, seed, steps, cfg, sampler…), sans les prompts. */
function configText(m) {
  const s = m.sampler || {};
  const lines = [`Modèle : ${m.model || "Inconnu"}`];
  for (const l of m.loras || []) {
    let w = has(l.strength_model) ? ` (${l.strength_model}` : "";
    if (w && has(l.strength_clip) && l.strength_clip !== l.strength_model) w += ` / clip ${l.strength_clip}`;
    lines.push(`LoRA : ${l.name}${w ? `${w})` : ""}`);
  }
  for (const [k, v] of genRows(s)) if (has(v)) lines.push(`${k} : ${v}`);
  if (m.width) lines.push(`Taille : ${m.width}×${m.height}`);
  return lines.join("\n");
}

/** v1.3.3 : boutons « même seed / même prompt / même modèle / même LoRA » → filtre la grille. */
function similarButtons(m, it) {
  const full = state.items.find((i) => i.p === it.p) || it;
  const seed = m.sampler?.seed;
  const opts = [];
  if (has(seed)) opts.push([`Même seed (${seed})`, (i) => String(i.gen?.seed) === String(seed)]);
  if (m.positive) opts.push(["Même prompt", (i) => i.pos === m.positive]);
  if (m.model) opts.push([`Même modèle`, (i) => i.model === m.model]);
  for (const l of m.loras || []) opts.push([`Même LoRA : ${l.name}`, (i) => (i.loras || []).includes(l.name)]);
  if (!opts.length) return null;
  const box = el("div", "params");
  for (const [label, test] of opts) {
    const b = el("button", "param");
    b.type = "button";
    b.append(el("span", "v", label));
    b.onclick = () => showSimilar(label, test, full);
    box.append(b);
  }
  return box;
}

async function showSimilar(label, test, it) {
  if (!$("mviewer").hidden) closeModel();
  closeViewer();
  state.sim = { label, test };
  // une image qui n'est que dans la Collection n'existe pas dans Output
  await switchTab("images", it.src === "vault" ? "collection" : state.imgScope);
}

async function toggleImageFav() {
  const it = state.viewList[state.current];
  if (!it) return;
  const on = !it.fav;
  await setFav("image", it.p, on);
  // la même image peut être dans plusieurs listes (grille, fiche d'un modèle)
  for (const x of [it, state.items.find((i) => i.p === it.p)]) if (x) x.fav = on;
  paintStar($("v-fav"), on);
  const main = state.items.find((i) => i.p === it.p);
  if (main) repaintTile(main);
}
$("v-fav").onclick = toggleImageFav;

$("v-reveal").onclick = () => { const it = currentImage(); if (it) reveal("image", it.p); };
// Glisser l'image vers ComfyUI (ou l'explorateur) : le fichier d'origine, avec son workflow
// Dans la fenêtre SeedVault, Windows fait glisser le vrai fichier (comme depuis
// l'explorateur) : c'est ce que ComfyUI attend. Dans un navigateur, glisser HTML.
// (pywebview ajoute window.pywebview après le chargement : on vérifie au moment du clic)
$("full").draggable = true;
$("full").addEventListener("mousedown", (e) => {
  if (!window.pywebview || zoom.z > 1 || e.button !== 0) return;
  e.preventDefault();                       // pas de glisser HTML : Windows s'en charge
  const it = currentImage();
  const x0 = e.clientX;
  const y0 = e.clientY;
  const move = (ev) => {
    if (Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < 6) return;
    stop();
    post("/api/drag", { kind: "image", id: it.p }).catch((err) => toast(err.message, true));
  };
  const stop = () => {
    removeEventListener("mousemove", move);
    removeEventListener("mouseup", stop);
  };
  addEventListener("mousemove", move);
  addEventListener("mouseup", stop);
});
$("full").addEventListener("dragstart", (e) => {
  const it = currentImage();
  if (!it || zoom.z > 1) { e.preventDefault(); return; }
  const url = new URL(imageUrl(it), location.href).href;
  const ext = (it.name.split(".").pop() || "png").toLowerCase();
  const mime = { jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" }[ext] || "image/png";
  e.dataTransfer.effectAllowed = "copy";
  e.dataTransfer.setData("DownloadURL", `${mime}:${it.name}:${url}`);
  e.dataTransfer.setData("text/uri-list", url);
  e.dataTransfer.setData("text/plain", url);
});
$("prev").onclick = () => openViewer(state.viewList, state.current - 1);
$("next").onclick = () => openViewer(state.viewList, state.current + 1);
$("close").onclick = closeViewer;
$("stage").addEventListener("click", (e) => {
  if (e.target === e.currentTarget && !zoom.moved) closeViewer();
});

// ============================================================================
// MODÈLES (LoRAs, checkpoints, embeddings)
// ============================================================================
async function loadModels(cat) {
  state.models[cat] = await api(`/api/models?cat=${cat}`);
  const cnt = $(`c-${cat}`);
  if (cnt) cnt.textContent = state.models[cat].items.length || "";
  if (cat === "embeddings") {
    // v1.4.4 : l'onglet Embeddings n'apparaît que si on en a au moins un
    const has = hasEmbeddings();
    $("rail-embeddings").hidden = !has;
    if (!has && state.tab === "embeddings") switchTab("home");
  }
}
const hasEmbeddings = () => !!state.models.embeddings?.items.length;

function initials(name) {
  const words = name.replace(/[[\]_\-.|/()]+/g, " ").trim().split(/\s+/);
  return (words[0]?.[0] || "?").toUpperCase() + (words[1]?.[0] || "").toUpperCase();
}

function fillModelFilters() {
  const data = state.models[state.tab];
  fillSelect($("m-folder"), `Tous les dossiers (${data.items.length})`,
    data.folders.map((f) => [f.name, `${f.name || "Racine"} (${f.count})`]));
  fillSelect($("m-base"), "Toutes les bases",
    data.bases.map((b) => [b.name, `${b.name} (${b.count})`]));
}

function applyModelFilter() {
  const data = state.models[state.tab];
  if (!data) return;
  const folder = $("m-folder").value;
  const base = $("m-base").value;
  const terms = $("m-search").value.toLowerCase().split(",").map((t) => t.trim()).filter(Boolean);
  let list = data.items.filter((m) =>
    (folder === "*" || m.folder === folder)
    && (base === "*" || (m.base_model || "Inconnu") === base)
    && (!state.mFavOnly || m.fav)
    && (!state.mUpdOnly || m.update)
    && (!state.mUnusedOnly || !m.uses)
    && (state.mStored !== "only" || m.stored)
    && (state.mStored !== "hide" || !m.stored)
    && (!terms.length || terms.every((t) =>
      `${m.name} ${m.file} ${m.trained_words.join(" ")}`.toLowerCase().includes(t))));
  const sort = $("m-sort").value;
  if (sort === "uses") list = [...list].sort((a, b) => b.uses - a.uses);
  else if (sort === "size") list = [...list].sort((a, b) => (b.size || 0) - (a.size || 0));
  else if (sort === "date") list = [...list].sort((a, b) => b.mtime - a.mtime);
  state.mlist = list;
  $("m-count").textContent = plural(list.length, "modèle");
  paintModelChips();

  const grid = $("m-grid");
  grid.textContent = "";
  const asList = state.ui?.models_view === "list";
  grid.className = asList ? "mlist" : "mgrid";
  for (const b of document.querySelectorAll("#tools-models .vseg button")) b.classList.toggle("on", b.dataset.view === (asList ? "list" : "cards"));
  $("message").hidden = true;
  const label = CAT_LABEL[state.tab];
  if (!data.configured) {
    showMessage(`Aucun dossier de ${label} n'est indiqué.`,
      `Ajoute le chemin dans <code>config.json</code>, partie <code>models</code> → <code>${state.tab}</code>, puis relance SeedVault.`);
  } else if (data.errors.length && !data.items.length) {
    showMessage(`Le dossier des ${label} est introuvable.`,
      `${data.errors.map(escHtml).join("<br>")}<br>Vérifie le chemin dans <code>config.json</code>, puis relance SeedVault.`);
  } else if (!list.length) {
    showMessage(data.items.length ? "Aucun modèle ne correspond." : `Aucun fichier dans le dossier des ${label}.`,
      data.items.length ? "Retire un filtre ou change ta recherche." : "");
  }
  if (asList && list.length) grid.append(modelTable(list));
  else {
    const frag = document.createDocumentFragment();
    list.forEach((m, i) => frag.append(modelCard(m, i)));
    grid.append(frag);
  }
  pruneSelection(list.map((m) => m.key));
}

$("m-grid").addEventListener("click", (e) => {
  const card = e.target.closest(".card, .mrow");
  if (!card || drag.justDragged) return;
  if (e.target.closest("[data-act]")?.dataset.act === "check") return toggleOne(e, card);
  if (selectClick(e, card)) return;
  openModel(card.dataset.id);
});

function modelCard(m, i) {
  const b = el("button", m.stored ? "card stored" : "card");
  b.type = "button";
  b.dataset.i = i;
  b.dataset.id = m.key;
  if (sel.ids.has(m.key)) b.classList.add("sel");
  if (m.has_preview && m.preview_video) {
    // Aperçu vidéo : première image affichée, lecture au survol
    const v = el("video");
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.preload = "metadata";
    v.src = previewUrl(m.key, m.pv);
    b.onmouseenter = () => v.play().catch(() => {});
    b.onmouseleave = () => v.pause();
    b.append(v);
  } else if (thumbOf(m)) {
    b.append(thumbImg(thumbOf(m), m.name, "ph"));
  } else {
    const ph = el("div", "ph", initials(m.name));
    let hue = 0;                                    // teinte propre au nom du modèle (v1.4)
    for (const ch of String(m.name || "")) hue = (hue * 31 + ch.charCodeAt(0)) % 360;
    ph.style.setProperty("--hue", hue);
    b.append(ph);
  }
  const top = el("div", "top");
  const left = el("div", "pills");
  if (m.base_model) left.append(el("span", "pill base", m.base_model));
  if (m.offline) left.append(el("span", "pill res off", "Réserve introuvable"));
  else if (m.stored) left.append(el("span", "pill res", "Rangé"));
  if (m.update) left.append(el("span", "pill upd", "Mise à jour"));
  if (m.missing) left.append(el("span", "pill perso", "Perso"));   // v1.2.1 : pas sur Civitai
  else if (m.needs_fetch) left.append(el("span", "pill noinfo", "Pas d'infos"));
  top.append(left);
  if (m.uses) top.append(el("span", "pill", plural(m.uses, "image")));
  const shade = el("div", "shade");
  shade.append(el("div", "t", m.name));
  const kw = keyword(m);
  if (kw) shade.append(el("span", "kw", kw));
  shade.append(el("div", "f", m.folder || "Racine"));
  b.append(top, shade, tileCheck());
  if (m.fav) b.append(favBadge());
  return b;
}



for (const id of ["m-folder", "m-base", "m-sort"]) $(id).onchange = applyModelFilter;
$("m-search").addEventListener("input", () => {
  clearTimeout(applyModelFilter.timer);
  applyModelFilter.timer = setTimeout(applyModelFilter, 150);
});

// -- fiche d'un modèle -------------------------------------------------------
async function openModel(key) {
  const cat = key.split("|")[0];
  if (state.tab !== cat && state.tab !== "home") await switchTab(cat);   // depuis l'Accueil, on y revient
  const d = await api(`/api/model?key=${q(key)}`);
  state.model = d;
  state.exIndex = 0;
  state.seg = d.examples.length ? "examples" : "mine";
  $("mviewer").hidden = false;
  lockScroll();

  $("m-name").textContent = d.name;
  $("m-name").title = d.name;
  setSub($("m-sub"), [d.version_name, d.base_model, d.folder]);
  paintStar($("m-fav"), !!d.fav);
  paintModelThumb(d);
  const link = $("m-civitai");
  link.hidden = !d.civitai_url;
  if (d.civitai_url) link.href = d.civitai_url;
  const rf = $("m-refresh");
  rf.hidden = !d.civitai_url;        // sans infos Civitai : le grand bouton « Récupérer » de la fiche
  rf.disabled = state.fetchRunning;
  $("seg-ex").textContent = d.examples.length || "";
  $("seg-mine").textContent = d.images.length || "";
  renderSeg();
  renderModelInfo(d);
}

function paintModelThumb(d) {
  const thumb = $("m-thumb");
  thumb.textContent = "";
  if (!d.has_preview) {
    if (d.ex_thumb) thumb.append(thumbImg(d.ex_thumb, d.name || ""));
    return;
  }
  const media = el(d.preview_video ? "video" : "img");
  if (d.preview_video) {
    media.muted = true;
    media.loop = true;
    media.autoplay = true;
    media.playsInline = true;
  } else {
    media.alt = "";
  }
  media.src = previewUrl(d.key, d.pv);
  thumb.append(media);
}

function renderSeg() {
  for (const b of $("m-seg").children) b.classList.toggle("on", b.dataset.seg === state.seg);
  const body = $("m-body");
  body.textContent = "";
  body.scrollTop = 0;
  const d = state.model;
  body.classList.toggle("ex-mode", state.seg === "examples" && d.examples.length > 0);
  if (state.seg === "examples") {
    if (!d.examples.length) {
      body.append(el("div", "none", "Pas d'exemples Civitai pour ce modèle. Ils arriveront avec le Fetch Civitai."));
      return;
    }
    if (d.gallery_error) {
      body.append(el("div", "hint warn-text gallery-err",
        `Seulement les exemples de la version : la galerie du créateur n'a pas pu être lue sur Civitai (${d.gallery_error}). Réessaie avec ↻ Rafraîchir les infos.`));
    }
    body.append(renderExamples(d));
  } else {
    if (!d.images.length) {
      body.append(el("div", "none", "Aucune de tes images n'utilise ce modèle pour l'instant."));
      return;
    }
    const grid = el("div", "grid");
    const imgs = d.images;
    imgs.forEach((it, i) => grid.append(imageTile(it, i)));
    grid.onclick = (e) => {
      const tile = e.target.closest(".tile");
      if (!tile) return;
      openViewer(imgs, Number(tile.dataset.i));
    };
    body.append(grid);
  }
}

$("m-seg").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-seg]");
  if (b && state.model) { state.seg = b.dataset.seg; renderSeg(); }
});

function mediaFor(ex, width, eager) {
  if (ex.type === "video") {
    const v = el("video");
    v.src = ex.url;                 // original : une vidéo redimensionnée ne se lit pas
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.preload = eager ? "auto" : "metadata";
    v.autoplay = eager;
    if (eager) v.controls = true;
    return v;
  }
  const src = civitaiSized(ex.url, width);
  const img = el("img");
  img.alt = "";
  img.referrerPolicy = "no-referrer";
  if (!eager) img.loading = "lazy";
  img.src = src;
  return img;
}

function renderExamples(d) {
  const wrap = el("div", "ex-wrap");
  const ex = el("div", "ex");
  const stage = el("div", "ex-stage");
  const info = el("div", "ex-info");
  ex.append(stage, info);
  const strip = el("div", "film");
  wrap.append(ex, filmWrap(strip));

  d.examples.forEach((e, i) => {
    const b = el("button");
    b.type = "button";
    b.title = `Exemple ${i + 1}`;
    const m = mediaFor(e, 160, false);
    m.onerror = () => { m.remove(); b.textContent = String(i + 1); };
    b.append(m);
    b.onclick = () => showExample(i);
    strip.append(b);
  });

  function showExample(i) {
    const n = d.examples.length;
    state.exIndex = (i + n) % n;
    const e = d.examples[state.exIndex];
    stage.textContent = "";
    const media = mediaFor(e, 1200, true);
    media.onerror = () => {
      stage.textContent = "";
      stage.append(el("div", "err", "Image Civitai indisponible. Vérifie la connexion internet."));
    };
    stage.append(media);
    if (n > 1) {
      const prev = el("button", "iv-nav prev");
      prev.type = "button";
      prev.title = "Exemple précédent (←)";
      prev.append(icon("left"));
      prev.onclick = () => showExample(state.exIndex - 1);
      const next = el("button", "iv-nav next");
      next.type = "button";
      next.title = "Exemple suivant (→)";
      next.append(icon("right"));
      next.onclick = () => showExample(state.exIndex + 1);
      stage.append(prev, next);
    }
    [...strip.children].forEach((b, k) => b.classList.toggle("on", k === state.exIndex));
    centerIn(strip, strip.children[state.exIndex]);
    paintFilmArrows(strip);

    info.textContent = "";
    info.scrollTop = 0;
    // d'où vient cet exemple : la fiche de la version, ou la galerie du créateur
    const origin = el("div", "ex-origin");
    origin.append(el("span", `ex-src ${e.source === "gallery" ? "gal" : "ver"}`,
      e.source === "gallery" ? "Galerie du créateur" : e.source === "version" ? "Exemple de la version" : "Exemple"));
    origin.append(el("span", "hint", ` ${state.exIndex + 1} / ${d.examples.length}`));
    if (e.image_id) {
      const a = el("a", null, "Voir sur Civitai ↗");
      a.href = `https://${state.civitaiHost}/images/${e.image_id}`;
      a.target = "_blank";
      a.rel = "noopener";
      origin.append(a);
    }
    info.append(origin);
    info.append(section("Paramètres", null, paramChips([
      ["Taille", e.size], ["Seed", e.seed], ["Modèle", e.model], ["Steps", e.steps],
      ["Sampler", e.sampler], ["Scheduler", e.scheduler], ["CFG", e.cfg],
      ["Clip skip", e.clip_skip], ["Denoise", e.denoise],
    ]) || el("div", "hint", "Le créateur n'a pas publié les paramètres de cette image.")));
    if (e.resources && e.resources.length) {
      info.append(section("Ressources utilisées", null, resourceList(e.resources)));
    }
    info.append(section("Prompt positif", null, promptBox(e.prompt)));
    info.append(section("Prompt négatif", null, promptBox(e.negative, true)));
    info.append(section("Original", null, saveExampleBox(d, state.exIndex, e)));
  }
  state.showExample = showExample;
  requestAnimationFrame(() => showExample(0));
  return wrap;
}

/** Bouton « Télécharger l'original » d'un exemple Civitai. */
function saveExampleBox(d, index, e) {
  const box = el("div", "save-ex");
  const btn = el("button", "btn ghost");
  btn.type = "button";
  btn.append(icon("download"), document.createTextNode(e.type === "video" ? "Télécharger la vidéo d'origine" : "Télécharger l'original"));
  const open = el("button", "act", "Voir le dossier");
  open.type = "button";
  open.hidden = true;
  const del = el("button", "act danger-text", "Supprimer le fichier");
  del.type = "button";
  del.hidden = true;
  const hint = el("div", "hint", `Image complète, avec les métadonnées laissées par Civitai, dans ${state.examplesDir || "le dossier des exemples"}.`);
  const paintSaved = (path, folder) => {
    const saved = !!path;
    btn.hidden = saved;
    open.hidden = del.hidden = !saved;
    hint.textContent = saved ? `Déjà enregistré : ${path}` : `Image complète, avec les métadonnées laissées par Civitai, dans ${state.examplesDir || "le dossier des exemples"}.`;
    if (saved) {
      const name = (folder || path.replace(/[\\/][^\\/]*$/, "")).split(/[\\/]/).pop();
      open.onclick = () => post("/api/open", { target: "examples", folder: name }).catch((err) => toast(err.message, true));
    }
  };
  // déjà téléchargé ? (le fichier est peut-être là depuis une autre fois)
  post("/api/example/status", { key: d.key, index }).then((r) => { if (r.path && box.isConnected) paintSaved(r.path); }).catch(() => {});
  btn.onclick = async () => {
    btn.disabled = true;
    btn.classList.add("busy");
    try {
      const r = await post("/api/example/save", { key: d.key, index });
      toast(r.already ? "Déjà téléchargé" : "Original téléchargé");
      paintSaved(r.path, r.folder);
    } catch (err) {
      hint.textContent = "";
      hint.append(el("span", "err-text", err.message));
    } finally {
      btn.disabled = false;
      btn.classList.remove("busy");
    }
  };
  del.onclick = async () => {
    const ok = await ask({ title: "Supprimer cet exemple téléchargé ?", body: ["Le fichier part dans la Corbeille Windows. L'exemple reste visible dans la fiche."],
      ok: "Supprimer", danger: true });
    if (!ok) return;
    try {
      await post("/api/example/delete", { key: d.key, index });
      toast("Exemple téléchargé supprimé");
      paintSaved(null);
    } catch (err) { toast(err.message, true); }
  };
  const row = el("div", "save-row");
  row.append(btn, open, del);
  box.append(row, hint);
  return box;
}

// -- ressources utilisées par un exemple (checkpoint, LoRAs…) ---------------
const TYPE_LABEL = { checkpoint: "Checkpoint", model: "Checkpoint", lora: "LoRA", locon: "LoRA",
  lycoris: "LoRA", dora: "LoRA", textualinversion: "Embedding", embed: "Embedding",
  embedding: "Embedding", upscaler: "Upscaler", vae: "VAE", controlnet: "ControlNet" };
const typeLabel = (t) => (t ? TYPE_LABEL[String(t).toLowerCase()] || t : "");
const resKey = (r) => (r.vid ? `v:${r.vid}` : r.hash ? `h:${String(r.hash).toLowerCase()}` : null);

function resourceList(resources) {
  const box = el("div", "res");
  const rows = new Map();
  for (const r of resources) {
    const row = el("div", "res-row");
    const name = el("div", "rn");
    const label = r.name || (r.vid ? `Version Civitai ${r.vid}` : "Ressource inconnue");
    if (r.model_id) {
      const a = el("a", null, label);
      a.href = `https://${state.civitaiHost}/models/${r.model_id}${r.vid ? `?modelVersionId=${r.vid}` : ""}`;
      a.target = "_blank";
      a.rel = "noopener";
      name.append(a);
    } else {
      name.append(el("span", "nm", label));
    }
    if (r.version) name.append(el("div", "rv", r.version));
    row.append(name);
    const local = el("span");
    row.append(local);
    if (r.type) row.append(el("span", "rt", typeLabel(r.type)));
    if (has(r.weight)) row.append(el("span", "rw", String(r.weight)));
    box.append(row);
    const k = resKey(r);
    if (k) rows.set(k, { row, name, local, r });
  }
  // Noms, versions et liens Civitai (mis en cache par SeedVault)
  if (rows.size) {
    const token = (resourceList.token = (resourceList.token || 0) + 1);
    api("/api/resolve", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: [...rows.values()].map(({ r }) => (r.vid ? { vid: r.vid } : { hash: r.hash })) }) })
      .then((res) => {
        if (token !== resourceList.token) return;
        for (const [k, info] of Object.entries(res.items)) {
          const slot = rows.get(k);
          if (!slot || info.missing) continue;
          slot.name.textContent = "";
          const a = el("a", null, info.name || slot.r.name || k);
          a.href = info.url;
          a.target = "_blank";
          a.rel = "noopener";
          a.title = "Ouvrir sur Civitai";
          slot.name.append(a);
          if (info.version) slot.name.append(el("div", "rv", info.version));
          if (!slot.r.type && info.type) slot.row.insertBefore(el("span", "rt", typeLabel(info.type)), slot.local.nextSibling);
          if (info.local && state.model && info.local === state.model.key) {
            slot.local.replaceWith(el("span", "rl", "Ce modèle"));    // le modèle de la fiche
          } else if (info.local) {
            const b = el("button", "rl", "Installé");
            b.type = "button";
            b.title = "Ouvrir la fiche de ce modèle";
            b.onclick = () => openModel(info.local);
            slot.local.replaceWith(b);
          }
        }
        if (res.offline) box.append(el("div", "hint", "Civitai injoignable : les noms s'afficheront quand la connexion reviendra."));
      })
      .catch(() => {});
  }
  return box;
}

// -- Fetch Civitai -----------------------------------------------------------
async function startFetch(body) {
  try {
    const r = await api("/api/fetch", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body) });
    if (!r.started) {
      toast("Aucun modèle à chercher");
      return;
    }
    state.fetchRunning = true;
    paintFetch({ running: true, done: 0, total: r.total, step: "Préparation" });
    poll();
  } catch (err) {
    toast(err.message);
  }
}

function fetchText(f) {
  if (!f.running) return "Fetch";
  const pct = has(f.frac) ? ` ${Math.round(f.frac * 100)} %` : "";
  return `${f.done + 1}/${f.total} · ${f.step || "…"}${pct}`;
}

function paintFetch(f) {
  const b = $("fetch-all");
  b.classList.toggle("busy", !!f.running);
  $("fetch-label").textContent = fetchText(f);
  b.title = f.running && f.current ? `En cours : ${f.current}` : "Chercher sur Civitai les infos des modèles qui n'en ont pas";
  const rf = $("m-refresh");
  rf.disabled = !!f.running;
  rf.classList.toggle("busy", !!f.running);
  rf.title = f.running ? fetchText(f) : "Rafraîchir les infos depuis Civitai";
  const fb = document.querySelector("#m-info .fetch-box");
  if (fb) {
    const btn = fb.querySelector(".btn");
    const bar = fb.querySelector(".bar > i");
    btn.disabled = !!f.running;
    if (f.running) btn.lastChild.textContent = f.current ? `${f.step || "…"} (${f.current})` : "Patiente…";
    if (bar) bar.style.width = f.running && has(f.frac) ? `${Math.round(f.frac * 100)}%` : f.running ? "100%" : "0";
  }
}

$("fetch-all").onclick = async () => {
  if (state.fetchRunning || !MODEL_TABS.includes(state.tab)) return;
  const missing = (state.models[state.tab]?.items || []).filter((m) => m.needs_fetch).length;
  if (missing) return startFetch({ cat: state.tab });
  const n = (state.models[state.tab]?.items || []).filter((m) => m.civitai || m.missing).length;
  const ok = await ask({
    title: "Tout rafraîchir depuis Civitai ?",
    body: [`Tous les modèles de cette section ont déjà leurs infos. SV peut les relire sur Civitai : exemples complets (toute la galerie du créateur), trigger words et tags à jour. Les LoRAs « Perso » sont recherchées à nouveau (au cas où tu les as postées depuis).`,
      el("p", "note", `${plural(n, "modèle")} · compte environ une seconde par modèle. Les empreintes déjà calculées sont réutilisées.`)],
    ok: "Rafraîchir",
  });
  if (ok) startFetch({ cat: state.tab, refresh: true });
};

function fetchSection(d) {
  const box = el("div", "fetch-box");
  const btn = el("button", "btn");
  btn.type = "button";
  btn.append(icon("cloud"), document.createTextNode(d.civitai_missing ? "Réessayer sur Civitai" : "Récupérer depuis Civitai"));
  btn.disabled = state.fetchRunning;
  btn.onclick = () => startFetch({ keys: [d.key] });
  const bar = el("div", "bar");
  bar.append(el("i"));
  box.append(btn, bar);
  if (d.civitai_missing) {
    box.append(el("div", "hint", "Pas sur Civitai : normal pour une LoRA que tu as entraînée sans la publier. Sinon, modèle retiré ou privé."));
  } else if (!d.civitai_url) {
    box.append(el("div", "hint", "SeedVault calcule l'empreinte du fichier puis la cherche sur Civitai. Compte quelques secondes par Go."));
  }
  return box;
}

/** v1.2.1 : saisie du trigger word d'une LoRA perso (pas sur Civitai).
 *  v1.3.1 : un trigger par ligne -> un bouton par ligne (ex. le trigger seul, puis le bloc complet). */
function editTrigger(d, sec) {
  const inp = el("textarea", "tw-edit");
  inp.rows = 4;
  inp.value = (d.user_words || d.trained_words || []).join("\n");
  inp.placeholder = "Un trigger par ligne (ex. le trigger seul, puis le bloc complet)";
  const save = el("button", "btn ibtn i-check", "Enregistrer");
  save.type = "button";
  const cancel = textAction("Annuler", () => renderModelInfo(d));
  const row = el("div", "tw-edit-row");
  row.append(inp, save, cancel);
  sec.querySelectorAll(":scope > :not(h3)").forEach((n) => n.remove());
  sec.querySelectorAll("h3 .act, h3 .sec-acts").forEach((n) => { n.hidden = true; });
  sec.append(row, el("div", "hint", "Une ligne = un bouton, copié tel quel. Ctrl+Entrée : enregistrer. Vide : SV reprend celui qu'il trouve dans le fichier, s'il y en a un."));
  const go = async () => {
    const lines = inp.value.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    const v = lines.length > 0;
    save.disabled = true;
    try {
      await post("/api/models/trigger", { key: d.key, words: lines });
      const nd = await api(`/api/model?key=${q(d.key)}`);
      Object.assign(d, { trained_words: nd.trained_words, user_words: nd.user_words });
      if (state.model && state.model.key === d.key) state.model.trained_words = nd.trained_words;
      renderModelInfo(d);
      toast(v ? "Trigger word enregistré" : "Trigger word retiré");
      const cat = d.key.split("|")[0];
      await loadModels(cat);
      if (state.tab === cat) { const y = scrollY; applyModelFilter(); scrollTo(0, y); }
    } catch (err) {
      save.disabled = false;
      toast(err.message, true);
    }
  };
  save.onclick = go;
  inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go(); } if (e.key === "Escape") renderModelInfo(d); };
  inp.focus();
  inp.select();
}

function renderModelInfo(d) {
  const box = $("m-info");
  box.textContent = "";
  box.scrollTop = 0;
  const words = d.trained_words || [];
  const editable = d.cat === "loras" && !d.civitai_url;   // v1.2.1 : LoRA perso, trigger saisi à la main
  const edit = editable ? textAction(words.length ? "Modifier" : "Ajouter", () => editTrigger(d, sec)) : null;
  let sec = null;
  if (words.length) {
    const parts = twSection(words);
    const actions = el("span", "sec-acts");
    if (words.length > 1) actions.append(textAction("Tout copier", (b) => copyText(words.join(", "), "Trigger words", b)));
    if (edit) actions.append(edit);
    sec = section("Trigger words", actions.childNodes.length ? actions : null, ...parts);
  } else if (d.cat === "loras") {
    sec = section("Trigger words", edit, el("div", "hint", "Aucun trigger word connu pour cette LoRA."));
  }
  if (sec) box.append(sec);
  if (d.tags && d.tags.length) {
    const t = el("div", "tags");
    for (const tag of d.tags) t.append(el("span", "tag", tag));
    box.append(section("Tags Civitai", null, t));
  }
  box.append(section("Fichier", null, kv([
    ["Nom", d.model_name && d.model_name !== d.name ? d.model_name : null],
    ["Version", d.version_name],
    ["Base", d.base_model],
    ["Dossier", d.folder || "Racine"],
    ["Fichier", d.file],
    ["Taille", fmtSize(d.size)],
    ["Ajouté le", fmtDate(d.mtime)],
    ["Créateur", d.creator],
  ])));
  if (canStore(d)) box.append(section("Réserve", null, reserveSection(d)));
  if (d.update) box.append(section("Mise à jour disponible", null, updateSection(d)));
  if (!d.civitai_url) box.append(section("Civitai", null, fetchSection(d)));
  if (d.notes) box.append(section("Notes", null, el("div", "prompt", d.notes)));
}

$("m-fav").onclick = async () => {
  const d = state.model;
  if (!d) return;
  d.fav = !d.fav;
  await setFav("model", d.key, d.fav);
  paintStar($("m-fav"), d.fav);
  const m = state.models[d.cat]?.items.find((x) => x.key === d.key);
  if (m) {
    m.fav = d.fav;
    if (state.tab === d.cat) applyModelFilter();
  }
};

$("m-refresh").onclick = () => { if (state.model) startFetch({ keys: [state.model.key] }); };

function closeModel() {
  hideTwPop();
  $("mviewer").hidden = true;
  $("m-body").textContent = "";       // arrête une éventuelle vidéo
  state.model = null;
  lockScroll();
}
$("m-close").onclick = closeModel;
$("m-reveal").onclick = () => { if (state.model) reveal("model", state.model.key); };

async function modelAction(act, m) {
  if (act === "open") return openModel(m.key);
  if (act === "reveal") return reveal("model", m.key);
  if (act === "fetch") return startFetch({ keys: [m.key] });
  if (act === "del") return deleteModels([m]);
  if (act === "store") return storeModels([m]);
  if (act === "restore") return restoreModels([m]);
  if (act === "civitai" && m.civitai_url) return window.open(m.civitai_url, "_blank", "noopener");
  if (act === "fav") {
    try {
      await setFav("model", m.key, !m.fav);
      m.fav = !m.fav;
      const y = scrollY;
      applyModelFilter();
      scrollTo(0, y);
    } catch (err) { toast(err.message, true); }
  }
}

// -- clavier -----------------------------------------------------------------
document.addEventListener("keydown", (e) => {
  if (!$("dialog").hidden || !$("palette").hidden || tour.on) return;   // ces fenêtres gèrent leurs touches
  if (!$("ctx").hidden && e.key === "Escape") return closeCtx();
  if (!$("chip-menu").hidden && e.key === "Escape") return closeChipMenu();
  if (!$("theme-pop").hidden && e.key === "Escape") return closeThemes();
  if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
    if (!$("viewer").hidden || !$("mviewer").hidden || !$("settings").hidden || !$("dlpanel").hidden
      || !$("dupspanel").hidden) return;
    e.preventDefault();
    return openPalette();
  }
  if (e.key === "Escape" && !$("settings").hidden) return closeSettings();
  if (e.key === "Escape" && !$("dlpanel").hidden) return closeDownloads();
  if (e.key === "Escape" && !$("dupspanel").hidden) return closeDups();
  if (!$("settings").hidden || !$("dlpanel").hidden || !$("dupspanel").hidden) return;
  if (e.target.matches("input, select, textarea")) return;
  if (!$("viewer").hidden) {
    if (e.key === "+" || e.key === "=") zoomBy(1.25);
    else if (e.key === "-" || e.key === "_") zoomBy(0.8);
    else if (e.key === "0") resetZoom();
    else if (e.key === "i" || e.key === "I") setInfoPanel(!state.ui.info_panel);
    else if (e.key === "c" || e.key === "C") startComparePick();
    else if (e.key === "f" || e.key === "F") toggleImageFav();
    else if (e.key === "Delete") $("v-del").click();
    else if (e.key === "Escape") { if (zoom.z > 1) resetZoom(); else closeViewer(); }
    else if (e.key === "ArrowLeft") openViewer(state.viewList, state.current - 1);
    else if (e.key === "ArrowRight") openViewer(state.viewList, state.current + 1);
  } else if (!$("mviewer").hidden) {
    if (e.key === "Escape") closeModel();
    else if (state.seg === "examples" && state.model?.examples.length && state.showExample) {
      if (e.key === "ArrowLeft") state.showExample(state.exIndex - 1);
      else if (e.key === "ArrowRight") state.showExample(state.exIndex + 1);
    }
  } else if (e.key === "Escape" && sel.ids.size) {
    clearSelection();
  } else if (e.key === "Delete" && sel.ids.size) {
    runSelAction("delete");
  } else if (e.key === "Delete" && hovered()) {
    const t = hovered();             // Suppr sur la tuile survolée
    if (state.tab === "images") deleteImages([state.list[Number(t.dataset.i)]]);
    else deleteModels([state.mlist[Number(t.dataset.i)]]);
  } else if (e.key === "?") {
    showKeys();
  } else if ((e.ctrlKey || e.metaKey) && (e.key === "a" || e.key === "A") && state.tab !== "home") {
    e.preventDefault();
    selectAll();
  }
});

// -- actualiser --------------------------------------------------------------
$("rescan").onclick = async () => {
  const b = $("rescan");
  if (b.classList.contains("busy")) return;
  b.classList.add("busy");
  try {
    const r = await post("/api/rescan", {});
    state.models = {};
    await loadImages();
    await Promise.all(MODEL_TABS.map(loadModels));
    await switchTab(state.tab);
    state.version = (await api("/api/poll")).version;
    toast(r.imported ? `${plural(r.imported, "fiche")} LoRA Manager importée(s)` : "Dossiers relus");
  } catch (err) {
    toast(`Échec : ${err.message}`);
  } finally {
    b.classList.remove("busy");
  }
};

// -- ouvrir le dossier dans l'explorateur ------------------------------------
for (const b of document.querySelectorAll(".open-dir")) {
  b.onclick = async () => {
    const images = b.dataset.target === "images";
    const target = images ? "images" : state.tab;
    const sel = images && state.imgScope === "collection" ? "Collection"   // v1.3 : le dossier de la Collection
      : $(images ? "folder" : "m-folder").value;
    try {
      const r = await api("/api/open", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target, folder: sel === "*" ? "" : sel }) });
      toast(r.paths.length > 1 ? `${r.paths.length} dossiers ouverts` : "Dossier ouvert");
    } catch (err) {
      toast(err.message);
    }
  };
}

// -- mises à jour en direct (nouvelles images, Fetch) ------------------------
async function refreshImagesKeepingScroll() {
  const y = window.scrollY;
  const shown = state.shown;
  const old = state.list;
  await loadImages();
  // les modèles gardent leurs fiches ; seuls les compteurs d'images changent
  for (const cat of MODEL_TABS) state.models[cat] = null;
  if (state.tab === "images" && patchGrid(old, shown)) {
    window.scrollTo(0, y);
  } else if (state.tab === "images") {
    applyFilter();
    while (state.shown < Math.min(shown, state.list.length)) renderMore();
    window.scrollTo(0, y);
  } else {
    await switchTab(state.tab);
    window.scrollTo(0, y);
  }
  await Promise.all(MODEL_TABS.filter((c) => !state.models[c]).map(loadModels));
}

async function poll() {
  clearTimeout(poll.timer);
  try {
    const p = await api("/api/poll");
    if (state.version !== null && p.version !== state.version) {
      state.version = p.version;
      await refreshImagesKeepingScroll();
      if (p.new_images) toast(`${plural(p.new_images, "nouvelle image")}`);
      else if (p.new_models) {
        const n = p.new_models;
        toast(`${n} nouveau${n > 1 ? "x" : ""} modèle${n > 1 ? "s" : ""}${p.auto_queue ? " : recherche des infos sur Civitai…" : ""}`, true);
      }
    }
    // Fetch automatique : un Fetch rapide peut finir entre deux interrogations,
    // donc on lit le journal plutôt que l'état « en cours ».
    const log = p.auto_log || [];
    const lastId = log.length ? log[log.length - 1].id : 0;
    if (state.autoSeen === undefined) state.autoSeen = lastId;
    const fresh = log.filter((r) => r.id > state.autoSeen);
    if (fresh.length) {
      state.autoSeen = lastId;
      toast(fresh.map((r) => `Nouveau modèle : ${r.name}, ${r.result === "found" ? "infos récupérées" : "introuvable sur Civitai"}`).join(" · "), true);
      for (const cat of MODEL_TABS) await loadModels(cat);
      if (MODEL_TABS.includes(state.tab)) { const y = scrollY; fillModelFilters(); applyModelFilter(); scrollTo(0, y); }
    }
    state.version = p.version;
    state.civitaiHost = p.civitai_host || state.civitaiHost;
    const u = p.updates;
    if (u) {
      if (u.running) state.updRunning = true;
      if (!u.running && state.updRunning) {
        state.updRunning = false;
        for (const cat of MODEL_TABS) await loadModels(cat);
        if (MODEL_TABS.includes(state.tab)) { const y = scrollY; applyModelFilter(); scrollTo(0, y); }
        toast(u.error ? `Vérification interrompue : ${u.error}`
          : u.found ? `${plural(u.found, "mise")} à jour disponible${u.found > 1 ? "s" : ""}` : "Tous tes modèles sont à jour", true);
      }
      paintUpdates(u);
    }
    state.dlActive = p.downloads ? paintDownloads(p.downloads) : false;
    if (p.moves) await paintMoves(p.moves);
    if (p.dups && (p.dups.running || state.dupsRunning)) {
      if (!p.dups.running) {
        state.dupsRunning = false;
        if (!$("dupspanel").hidden) renderDups(await api("/api/duplicates"));
        toast("Analyse des doublons terminée");
      } else if (!$("dupspanel").hidden) {
        renderDups(p.dups);
      }
      state.dupsRunning = p.dups.running;
    }
    const f = p.fetch;
    if (f.running) {
      state.fetchRunning = true;
      paintFetch(f);
    } else if (state.fetchRunning) {
      state.fetchRunning = false;
      paintFetch(f);
      const parts = [];
      if (f.found) parts.push(`${plural(f.found, "modèle")} mis à jour`);
      if (f.notfound) parts.push(`${f.notfound} introuvable${f.notfound > 1 ? "s" : ""} sur Civitai`);
      if (f.errors.length) toast(`Fetch interrompu : ${f.errors[f.errors.length - 1]}`, true);
      else if (!f.auto) toast(parts.join(", ") || "Fetch terminé");   // l'automatique a son propre message
      for (const cat of MODEL_TABS) await loadModels(cat);
      if (MODEL_TABS.includes(state.tab)) applyModelFilter();
      if (state.model) await openModel(state.model.key);
    }
  } catch {
    /* serveur arrêté : on réessaie plus tard */
  }
  poll.timer = setTimeout(poll, state.fetchRunning || state.updRunning || state.dlActive || state.dupsRunning || state.mvActive ? 700 : 3000);
}

// ============================================================================
// v0.5 — GESTION DES FICHIERS : fenêtre de confirmation
// ============================================================================
/** Fenêtre de confirmation. body : textes ou éléments. Renvoie true si OK.
    cancel: null → fenêtre d'information, un seul bouton. */
function ask({ title, body = [], ok = "OK", cancel = "Annuler", danger = false, setup }) {
  return new Promise((resolve) => {
    const back = $("dialog");
    $("dlg-title").textContent = title;
    const box = $("dlg-body");
    box.textContent = "";
    for (const b of body.filter(Boolean)) box.append(typeof b === "string" ? el("p", null, b) : b);
    const okBtn = $("dlg-ok");
    const cancelBtn = $("dlg-cancel");
    okBtn.textContent = ok;
    okBtn.className = danger ? "btn danger" : "btn";
    okBtn.disabled = false;
    cancelBtn.hidden = cancel === null;
    cancelBtn.textContent = cancel || "";
    back.hidden = false;
    box.scrollTop = 0;
    lockScroll();
    if (setup) setup(okBtn);
    okBtn.focus();
    const done = (v) => {
      back.hidden = true;
      lockScroll();
      document.removeEventListener("keydown", onKey, true);
      okBtn.onclick = cancelBtn.onclick = back.onmousedown = $("dlg-x").onclick = null;
      resolve(v);
    };
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); done(false); }
    };
    document.addEventListener("keydown", onKey, true);
    okBtn.onclick = () => done(true);
    cancelBtn.onclick = () => done(false);
    $("dlg-x").onclick = () => done(false);
    back.onmousedown = (e) => { if (e.target === back) done(false); };
  });
}

/** Liste de noms dans une fenêtre (les 8 premiers, puis « et N autres »). */
function nameList(names) {
  const ul = el("ul", "dlg-list");
  for (const n of names.slice(0, 8)) ul.append(el("li", null, n));
  if (names.length > 8) ul.append(el("li", "more", `et ${names.length - 8} autre${names.length > 9 ? "s" : ""}`));
  return ul;
}

/** Affiche les échecs (fichier verrouillé…) après une suppression. */
async function reportFailures(res, what) {
  if (!res.failed || !res.failed.length) return;
  const ul = el("ul", "dlg-list");
  for (const f of res.failed) {
    const li = el("li");
    li.append(el("strong", null, f.name), el("div", "err-text", f.error));
    ul.append(li);
  }
  await ask({ title: `${plural(res.failed.length, what)} n'${res.failed.length > 1 ? "ont" : "a"} pas pu être traité${res.failed.length > 1 ? "s" : ""}`,
    body: [ul], ok: "Compris", cancel: null });
}

// ============================================================================
// Collection : Garder / Retirer, et Supprimer une image
// ============================================================================
const keptLabel = (it) => (it.src === "vault" ? "Seulement dans la Collection" : it.kept ? "Gardée" : null);

function paintViewerActions(it) {
  const keep = $("v-keep");
  const del = $("v-del");
  const err = state.collection.error;
  keep.classList.toggle("on", !!it.kept);
  keep.disabled = !it.kept && !!err;
  if (it.src === "vault") keep.title = "Seulement dans la Collection : cliquer pour l'en retirer";
  else if (it.kept) keep.title = "Gardée dans la Collection : cliquer pour l'en retirer";
  else keep.title = err ? `Garder impossible. ${err}` : `Garder : copier dans la Collection (${state.collection.path})`;
  del.title = it.src === "vault"
    ? "Retirer de la Collection (Suppr) : c'est la dernière copie de cette image"
    : "Supprimer (Suppr) : envoyer à la Corbeille Windows";
}

const currentImage = () => state.viewList[state.current];

/** Recharge la grille après une action, et remet la vue détaillée sur une
    image voisine si celle qu'on regardait a disparu. */
async function afterImageChange(goP) {
  const open = !$("viewer").hidden;
  const fromMain = open && state.viewList === state.list;
  const modelKey = open && !fromMain && state.model ? state.model.key : null;
  await refreshImagesKeepingScroll();
  try { state.version = (await api("/api/poll")).version; } catch { /* plus tard */ }
  if (fromMain) {
    const i = goP.map((p) => state.list.findIndex((x) => x.p === p)).find((k) => k >= 0);
    if (i === undefined) closeViewer();
    else openViewer(state.list, i);
  } else if (modelKey) {
    const d = await api(`/api/model?key=${q(modelKey)}`);
    state.model.images = d.images;
    $("seg-mine").textContent = d.images.length || "";
    if (state.seg === "mine") renderSeg();
    const i = goP.map((p) => d.images.findIndex((x) => x.p === p)).find((k) => k >= 0);
    if (i === undefined) closeViewer();
    else openViewer(d.images, i);
  }
}

/** Images voisines, pour savoir où aller après une suppression. */
function neighbours(it) {
  const l = state.viewList;
  const i = state.current;
  return [l[i + 1]?.p, l[i - 1]?.p].filter(Boolean);
}

$("v-keep").onclick = async () => {
  const it = currentImage();
  if (!it) return;
  if (it.kept) return unkeepImages([it]);
  try {
    const r = await post("/api/keep", { ids: [it.p] });
    await reportFailures(r, "image");
    if (r.copied) toast("Image gardée dans la Collection");
    else if (!r.failed.length) toast("Déjà dans la Collection");
    await afterImageChange([it.p]);
  } catch (err) {
    toast(err.message, true);
  }
};

async function unkeepImages(list) {
  const last = list.filter((x) => x.src === "vault");
  const n = list.length;
  const body = [nameList(list.map((x) => x.name)),
    "La copie de la Collection part dans la Corbeille Windows."];
  if (last.length) {
    body.push(el("p", "warn", last.length === n
      ? (n > 1 ? "Ces images ne sont plus dans output : c'est leur dernière copie." : "Cette image n'est plus dans output : c'est sa dernière copie.")
      : `${plural(last.length, "image")} n'${last.length > 1 ? "ont" : "a"} plus de copie dans output : c'est la dernière.`));
  } else {
    body.push("L'image reste dans output.");
  }
  const ok = await ask({ title: n > 1 ? `Retirer ${n} images de la Collection ?` : "Retirer de la Collection ?",
    body, ok: "Retirer", danger: true });
  if (!ok) return;
  const it = currentImage();
  const go = it && list.includes(it) ? (it.src === "vault" ? neighbours(it) : [it.p]) : [];
  try {
    const r = await post("/api/unkeep", { ids: list.map((x) => x.p) });
    await reportFailures(r, "image");
    if (r.done) toast(r.done > 1 ? `${r.done} images retirées de la Collection` : "Retirée de la Collection");
    if (r.cancelled) toast("Annulé");
    await afterImageChange(go);
  } catch (err) {
    toast(err.message, true);
  }
}

async function deleteImages(list) {
  if (inCollectionView()) return unkeepImages(list);   // v1.3 : la corbeille de la Collection en retire l'image
  const inOutput = list.filter((x) => x.src === "output");
  const onlyVault = list.length - inOutput.length;
  if (!inOutput.length) {
    if (list.length === 1) return unkeepImages(list);
    toast("Ces images ne sont que dans la Collection : ouvre-les pour les en retirer.", true);
    return;
  }
  const kept = inOutput.filter((x) => x.kept).length;
  const size = inOutput.reduce((t, x) => t + (x.size || 0), 0);
  const n = inOutput.length;
  const body = [nameList(inOutput.map((x) => x.name)),
    `${fmtSize(size)} · ${n > 1 ? "elles partent" : "elle part"} dans la Corbeille Windows.`];
  if (kept) body.push(el("p", "note", kept === n && n === 1
    ? "Cette image est gardée : sa copie dans la Collection reste."
    : `${plural(kept, "image")} gardée${kept > 1 ? "s" : ""} : la copie dans la Collection reste.`));
  if (onlyVault) body.push(el("p", "note", `${plural(onlyVault, "image")} seulement dans la Collection : non touchée${onlyVault > 1 ? "s" : ""}.`));
  const ok = await ask({ title: n > 1 ? `Supprimer ${n} images ?` : "Supprimer cette image ?",
    body, ok: "Supprimer", danger: true });
  if (!ok) return;
  const it = currentImage();
  const viewing = !$("viewer").hidden && it && inOutput.includes(it);
  const go = viewing ? neighbours(it).concat(it.vp ? [it.vp] : []) : [];
  try {
    const r = await post("/api/delete", { kind: "image", ids: inOutput.map((x) => x.p) });
    await reportFailures(r, "image");
    if (r.done) toast(`${r.done > 1 ? `${r.done} images supprimées` : "Image supprimée"} · ${fmtSize(r.freed)}`);
    if (r.cancelled) toast("Annulé");
    clearSelection();
    if (viewing) await afterImageChange(go);
    else await afterImageChange([]);
  } catch (err) {
    toast(err.message, true);
  }
}

$("v-del").onclick = () => {   // dans la page Collection : retirer de la Collection (v1.3)
  const it = currentImage();
  if (it) deleteImages([it]);
};

// ============================================================================
// Supprimer un modèle
// ============================================================================
async function deleteModels(list, annexes) {
  const n = list.length;
  const size = list.reduce((t, m) => t + (m.size || 0), 0);
  const body = [nameList(list.map((m) => m.file)),
    `${fmtSize(size)} · ${n > 1 ? "ils partent" : "il part"} dans la Corbeille Windows.`];
  if (annexes && annexes.length) {
    body.push(el("p", "note", `Avec ${annexes.length > 1 ? "ses fichiers annexes" : "son fichier annexe"} : ${annexes.join(", ")}.`));
  } else if (n > 1) {
    body.push(el("p", "note", "Leurs fichiers annexes (.metadata.json, aperçus) partent avec eux."));
  }
  body.push(el("p", "note", n > 1 ? "Leurs fiches SeedVault (trigger words, aperçus) sont retirées de data."
    : "Sa fiche SeedVault (trigger words, aperçu) est retirée de data."));
  if (size > 4e9) body.push(el("p", "warn", "Fichier très gros : si la Corbeille est trop petite, Windows proposera de le supprimer définitivement."));
  const ok = await ask({ title: n > 1 ? `Supprimer ${n} modèles ?` : `Supprimer ce modèle ?`,
    body, ok: "Supprimer", danger: true });
  if (!ok) return;
  const cats = [...new Set(list.map((m) => m.key.split("|")[0]))];
  try {
    const r = await post("/api/delete", { kind: "model", ids: list.map((m) => m.key) });
    await reportFailures(r, "modèle");
    if (r.done) toast(`${r.done > 1 ? `${r.done} modèles supprimés` : "Modèle supprimé"} · ${fmtSize(r.freed)}`);
    if (r.cancelled) toast("Annulé");
    if (r.done && state.model && list.some((m) => m.key === state.model.key)) closeModel();
    clearSelection();
    for (const cat of cats) await loadModels(cat);
    if (MODEL_TABS.includes(state.tab)) {
      const y = window.scrollY;
      fillModelFilters();
      applyModelFilter();
      window.scrollTo(0, y);
    }
    try { state.version = (await api("/api/poll")).version; } catch { /* plus tard */ }
  } catch (err) {
    toast(err.message, true);
  }
}

$("m-del").onclick = () => {
  const d = state.model;
  if (d) deleteModels([d], d.annexes);
};

// ============================================================================
// v1.1 — RÉSERVE DE MODÈLES : Ranger / Ressortir
// ============================================================================
// Ranger déplace un LoRA ou un checkpoint dans la Réserve (hors de ComfyUI, par
// défaut sur le HDD) ; Ressortir le remet dans un dossier de ComfyUI, toujours
// en demandant où. La fiche, l'étoile et les images suivent le modèle.
const reservePath = (cat) => state.models[cat]?.reserve || "";

async function storeModels(list) {
  const todo = list.filter((m) => canStore(m) && !m.stored);
  if (!todo.length) return toast("Déjà dans la Réserve");
  const cat = todo[0].key.split("|")[0];
  if (!reservePath(cat)) return toast("Aucun dossier de Réserve : indique-le dans Réglages → Bibliothèque.", true);
  const n = todo.length;
  const size = todo.reduce((t, m) => t + (m.size || 0), 0);
  const body = [nameList(todo.map((m) => m.name)),
    `${fmtSize(size)} · ${n > 1 ? "ils partent" : "il part"} dans la Réserve : ${reservePath(cat)}`,
    el("p", "note", n > 1 ? "ComfyUI ne les verra plus. Leurs fiches, leurs étoiles et leurs images restent dans SeedVault ; tu les ressors quand tu veux."
      : "ComfyUI ne le verra plus. Sa fiche, son étoile et ses images restent dans SeedVault ; tu le ressors quand tu veux.")];
  if (size > 2e9) body.push(el("p", "note", "Copie vers un autre disque : ça peut prendre un moment. L'original n'est supprimé qu'une fois la copie vérifiée."));
  const ok = await ask({ title: n > 1 ? `Ranger ${n} modèles ?` : "Ranger ce modèle ?", body, ok: "Ranger" });
  if (ok) await sendMoves(todo.map((m) => ({ key: m.key, kind: "store" })));
}

async function restoreModels(list) {
  const off = list.filter((m) => m.stored && m.offline);
  const todo = list.filter((m) => m.stored && !m.offline);
  if (!todo.length) {
    return toast(off.length ? "Réserve introuvable : rebranche le disque de la Réserve." : "Pas dans la Réserve", true);
  }
  let o;
  try {
    o = await api(`/api/models/restore-options?key=${q(todo[0].key)}`);
  } catch (err) {
    return toast(err.message, true);
  }
  if (!o.dests.length) return toast("Aucun dossier de ComfyUI pour ce type de modèle : vérifie les Réglages.", true);
  const n = todo.length;
  const pick = el("select", "dest-pick");
  if (n > 1) pick.append(new Option("Le dossier d'origine de chacun", "origin"));
  for (const d of o.dests) pick.append(new Option(d.label, d.path));
  pick.value = n > 1 ? "origin" : o.dest;
  const lab = el("label", "set-label", n > 1 ? "Où les remettre ?" : "Où le remettre ?");
  const box = el("div", "dest-box");
  box.append(lab, pick);
  const body = [nameList(todo.map((m) => m.name)), box];
  if (n === 1 && o.origin) body.push(el("p", "note", `Il venait de : ${o.origin}`));
  if (off.length) body.push(el("p", "warn", `${plural(off.length, "modèle")} sur un disque débranché : ignoré${off.length > 1 ? "s" : ""}.`));
  const ok = await ask({ title: n > 1 ? `Ressortir ${n} modèles ?` : "Ressortir ce modèle ?", body, ok: "Ressortir" });
  if (ok) await sendMoves(todo.map((m) => ({ key: m.key, kind: "restore", dest: pick.value })));
}

async function sendMoves(items) {
  try {
    const r = await post("/api/models/move", { items });
    if (r.errors.length) toast(r.errors.join(" · "), true);
    if (r.added) {
      state.mvActive = true;
      clearSelection();
      poll();
    }
  } catch (err) {
    toast(err.message, true);
  }
}

function reserveSection(d) {
  const box = el("div", "res-box");
  const btn = el("button", "btn ghost");
  btn.type = "button";
  if (d.offline) {
    box.append(el("div", "warn-text", "Réserve introuvable : le disque est débranché. Rebranche-le pour ressortir ce modèle."));
    return box;
  }
  if (d.stored) {
    const from = d.stored_from || {};
    box.append(el("div", "hint", `Rangé dans la Réserve${from.at ? ` le ${fmtDate(from.at)}` : ""}${from.label ? ` · venait de ${from.label}` : ""}. ComfyUI ne le voit pas.`));
    btn.append(icon("unarchive"), document.createTextNode("Ressortir…"));
    btn.onclick = () => restoreModels([d]);
  } else {
    box.append(el("div", "hint", "Tu ne t'en sers pas en ce moment ? Range-le sur ton autre disque : il libère de la place et reste ici, prêt à ressortir."));
    btn.append(icon("archive"), document.createTextNode("Ranger dans la Réserve"));
    btn.onclick = () => storeModels([d]);
  }
  btn.disabled = (state.moving || []).includes(d.key);
  box.prepend(btn);
  return box;
}

/** Barre de progression des rangements, et bilan quand tout est fini. */
async function paintMoves(mv) {
  const bar = $("movebar");
  const items = mv.items || [];
  const cur = items.find((i) => i.status === "moving");
  const waiting = items.filter((i) => i.status === "waiting").length;
  state.moving = items.filter((i) => i.status === "moving" || i.status === "waiting").map((i) => i.key);
  if (mv.running || cur || waiting) {
    state.mvActive = true;
    bar.hidden = false;
    const it = cur || items.find((i) => i.status === "waiting");
    $("mv-label").textContent = it.kind === "store" ? "Rangement" : "Sortie";
    $("mv-name").textContent = it.name;
    const pct = it.total ? Math.min(100, Math.round((it.done / it.total) * 100)) : 0;
    $("mv-pct").textContent = `${pct} %`;
    $("mv-bar").style.width = `${pct}%`;
    $("mv-size").textContent = it.total ? `${fmtSize(it.done)} / ${fmtSize(it.total)}` : "";
    $("mv-more").textContent = waiting ? `+${waiting} en attente` : "";
    $("mv-cancel").onclick = () => post("/api/models/move-cancel", {}).catch(() => {});
    return;
  }
  bar.hidden = true;
  if (!state.mvActive) return;
  state.mvActive = false;
  const done = items.filter((i) => i.status === "done");
  const failed = items.filter((i) => i.status === "error");
  const cancelled = items.filter((i) => i.status === "cancelled");
  post("/api/models/move-clear", {}).catch(() => {});
  for (const cat of RESERVE_CATS) await loadModels(cat);
  if (MODEL_TABS.includes(state.tab)) { const y = scrollY; fillModelFilters(); applyModelFilter(); scrollTo(0, y); }
  if (state.tab === "home") renderHome();
  const stored = done.filter((i) => i.kind === "store").length;
  const out = done.length - stored;
  const parts = [];
  if (stored) parts.push(stored > 1 ? `${stored} modèles rangés` : "Modèle rangé");
  if (out) parts.push(out > 1 ? `${out} modèles ressortis` : "Modèle ressorti");
  if (cancelled.length) parts.push("Annulé");
  if (parts.length) toast(parts.join(" · "), true);
  const moved = done.find((i) => state.model && i.key === state.model.key);
  if (moved && moved.new_key) await openModel(moved.new_key);
  if (failed.length) {
    await reportFailures({ failed: failed.map((i) => ({ name: i.name, error: i.error })) }, "modèle");
  }
}

// ============================================================================
// Sélection multiple : rectangle au clic maintenu, Ctrl+clic, Maj+clic
// ============================================================================
const sel = { ids: new Set(), anchor: null };
const drag = { start: null, on: false, base: null, x: 0, y: 0, box: null, raf: 0, justDragged: false };

const selGrid = () => (state.tab === "images" ? $("grid") : $("m-grid"));
const selTiles = () => selGrid().querySelectorAll(".tile, .card, .mrow");
const selList = () => (state.tab === "images" ? state.list : state.mlist);
const selItems = () => {
  const ids = sel.ids;
  return selList().filter((x) => ids.has(x.p ?? x.key));
};

function paintSelection() {
  for (const t of selTiles()) t.classList.toggle("sel", sel.ids.has(t.dataset.id));
  const n = sel.ids.size;
  $("selbar").hidden = !n;
  document.body.classList.toggle("selecting", n > 0);
  if (!n) return;
  const images = state.tab === "images";
  const s = n > 1 ? "s" : "";
  $("sel-count").textContent = images ? `${n} image${s} sélectionnée${s}` : `${n} modèle${s} sélectionné${s}`;
  const box = $("sel-actions");
  box.textContent = "";
  const btn = (act, ico, label, cls, title) => {
    const b = el("button", `toggle${cls ? ` ${cls}` : ""}`);
    b.type = "button";
    b.dataset.act = act;
    if (title) b.title = title;
    b.append(icon(ico), document.createTextNode(label));
    box.append(b);
  };
  if (n < selList().length) btn("all", "check", "Tout", "", "Tout sélectionner (Ctrl+A)");
  const coll = images && inCollectionView();   // v1.3
  if (images && !coll) btn("keep", "keep", "Garder", "", state.collection.error || "Copier dans la Collection");
  btn("fav", "star", "Favoris", "", "Ajouter aux favoris (ou retirer, si toutes y sont déjà)");
  if (!images) btn("fetch", "cloud", "Fetch", "", "Chercher les infos de ces modèles sur Civitai");
  if (!images && RESERVE_CATS.includes(state.tab)) {
    const its = selItems();
    if (its.some((m) => !m.stored)) btn("store", "archive", "Ranger", "", "Ranger dans la Réserve (hors de ComfyUI)");
    if (its.some((m) => m.stored)) btn("restore", "unarchive", "Ressortir", "", "Remettre dans un dossier de ComfyUI");
  }
  if (images && n === 2) btn("compare", "compare", "Comparer", "", "Comparer ces deux images");
  if (coll) btn("delete", "trash", "Retirer de la Collection", "danger", "La copie de la Collection part dans la Corbeille Windows (Suppr)");
  else btn("delete", "trash", "Supprimer", "danger", "Envoyer à la Corbeille Windows (Suppr)");
  const keepBtn = box.querySelector('[data-act="keep"]');
  if (keepBtn && state.collection.error) keepBtn.disabled = true;
}

function clearSelection() {
  if (!sel.ids.size) return;
  sel.ids.clear();
  sel.anchor = null;
  paintSelection();
}

/** Garde seulement les éléments encore affichés (après un filtre). */
function pruneSelection(visibleIds) {
  if (!sel.ids.size) return;
  const keep = new Set(visibleIds);
  for (const id of [...sel.ids]) if (!keep.has(id)) sel.ids.delete(id);
  paintSelection();
}

function selectAll() {
  if (!$("viewer").hidden || !$("mviewer").hidden) return;
  for (const x of selList()) sel.ids.add(x.p ?? x.key);
  paintSelection();
}

/** Case à cocher : ajoute ou retire un élément, sans Ctrl ni Maj (Maj : toute la plage). */
function toggleOne(e, tile) {
  if (e.shiftKey && sel.anchor !== null) return selectClick(e, tile);
  const id = tile.dataset.id;
  if (sel.ids.has(id)) sel.ids.delete(id);
  else sel.ids.add(id);
  sel.anchor = Number(tile.dataset.i);
  paintSelection();
  return true;
}

/** Clic sur une tuile : vrai si le clic a servi à sélectionner. */
function selectClick(e, tile) {
  const i = Number(tile.dataset.i);
  const id = tile.dataset.id;
  if (e.shiftKey) {
    const list = selList();
    const a = sel.anchor ?? i;
    for (let k = Math.min(a, i); k <= Math.max(a, i); k++) sel.ids.add(list[k].p ?? list[k].key);
    sel.anchor = a;
    paintSelection();
    return true;
  }
  if (e.ctrlKey || e.metaKey || sel.ids.size) {
    if (sel.ids.has(id)) sel.ids.delete(id);
    else sel.ids.add(id);
    sel.anchor = i;
    paintSelection();
    return true;
  }
  return false;
}

document.querySelector("main").addEventListener("mousedown", (e) => {
  if (e.button !== 0 || !$("viewer").hidden || !$("mviewer").hidden || state.tab === "home") return;
  if (e.target.closest("input, select, textarea, a, .message")) return;
  e.preventDefault();                       // pas de sélection de texte ni de glisser d'image
  drag.start = { x: e.pageX, y: e.pageY };
  drag.add = e.ctrlKey || e.shiftKey || e.metaKey;
  drag.x = e.clientX;
  drag.y = e.clientY;
  drag.on = false;
  document.addEventListener("mousemove", dragMove);
  document.addEventListener("mouseup", dragEnd, { once: true });
});

function dragMove(e) {
  drag.x = e.clientX;
  drag.y = e.clientY;
  if (!drag.on) {
    const dx = e.pageX - drag.start.x;
    const dy = e.pageY - drag.start.y;
    if (dx * dx + dy * dy < 36) return;     // 6 px : en dessous, c'est un simple clic
    drag.on = true;
    drag.base = drag.add ? new Set(sel.ids) : new Set();
    drag.box = el("div", "lasso");
    document.body.append(drag.box);
    document.body.classList.add("lassoing");
    drag.raf = requestAnimationFrame(dragFrame);
  }
}

function dragFrame() {
  if (!drag.on) return;
  // Défilement automatique près des bords (sous la barre de filtres en haut)
  const top = (state.tab === "images" ? $("tools-images") : $("tools-models")).getBoundingClientRect().bottom;
  const edge = 70;
  let dy = 0;
  if (drag.y < top + edge) dy = -Math.ceil((top + edge - drag.y) / 3);
  else if (drag.y > innerHeight - edge) dy = Math.ceil((drag.y - innerHeight + edge) / 3);
  if (dy) window.scrollBy(0, Math.max(-40, Math.min(40, dy)));

  const x = drag.x + scrollX;
  const y = drag.y + scrollY;
  const l = Math.min(x, drag.start.x);
  const t = Math.min(y, drag.start.y);
  const r = Math.max(x, drag.start.x);
  const b = Math.max(y, drag.start.y);
  Object.assign(drag.box.style, { left: `${l}px`, top: `${t}px`, width: `${r - l}px`, height: `${b - t}px` });
  const ids = new Set(drag.base);
  drag.first = null;
  for (const tile of selTiles()) {
    const rc = tile.getBoundingClientRect();
    const tl = rc.left + scrollX;
    const tt = rc.top + scrollY;
    if (tl < r && tl + rc.width > l && tt < b && tt + rc.height > t) {
      ids.add(tile.dataset.id);
      const i = Number(tile.dataset.i);
      if (drag.first === null || i < drag.first) drag.first = i;
    }
  }
  sel.ids = ids;
  paintSelection();
  drag.raf = requestAnimationFrame(dragFrame);
}

function dragEnd() {
  document.removeEventListener("mousemove", dragMove);
  if (!drag.on) return;
  drag.on = false;
  cancelAnimationFrame(drag.raf);
  drag.box?.remove();
  document.body.classList.remove("lassoing");
  // Maj+clic ensuite : la plage part de la première image du rectangle
  if (drag.first !== null) sel.anchor = drag.first;
  drag.justDragged = true;                  // le « click » qui suit le relâchement est ignoré
  setTimeout(() => { drag.justDragged = false; }, 0);
}

$("sel-clear").onclick = clearSelection;
$("sel-actions").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-act]");
  if (b && !b.disabled) runSelAction(b.dataset.act);
});

async function runSelAction(act) {
  const items = selItems();
  if (!items.length) return;
  const images = state.tab === "images";
  if (act === "all") return selectAll();
  if (act === "compare" && items.length === 2) return openCompare(items[0], items[1]);
  if (act === "delete") return images ? deleteImages(items) : deleteModels(items);
  if (act === "fetch") return startFetch({ keys: items.map((m) => m.key) });
  if (act === "store") return storeModels(items);
  if (act === "restore") return restoreModels(items);
  if (act === "fav") {
    const on = !items.every((x) => x.fav);
    try {
      await setFav(images ? "image" : "model", items.map((x) => x.p ?? x.key), on);
      for (const x of items) x.fav = on;
      if (images) await afterImageChange([]);
      else { const y = scrollY; applyModelFilter(); scrollTo(0, y); }
    } catch (err) { toast(err.message, true); }
    return;
  }
  if (act === "keep") {
    const todo = items.filter((x) => !x.kept);
    if (!todo.length) return toast("Ces images sont déjà dans la Collection");
    try {
      const r = await post("/api/keep", { ids: todo.map((x) => x.p) });
      await reportFailures(r, "image");
      toast(r.copied ? `${plural(r.copied, "image")} gardée${r.copied > 1 ? "s" : ""}` : "Déjà dans la Collection");
      await afterImageChange([]);
    } catch (err) { toast(err.message, true); }
  }
}

// ============================================================================
// Nettoyer : ce qui, dans data, ne correspond plus à aucun fichier
// ============================================================================
$("clean").onclick = async () => {
  const b = $("clean");
  if (b.classList.contains("busy")) return;
  b.classList.add("busy");
  let s;
  try {
    s = await api("/api/clean");
  } catch (err) {
    b.classList.remove("busy");
    return toast(err.message, true);
  }
  b.classList.remove("busy");
  const rows = [
    ["Miniatures d'images supprimées", s.thumbs],
    ["Fiches de modèles supprimés", s.fiches],
    ["Aperçus sans modèle", s.previews],
    ["Favoris vers des fichiers disparus", s.favs],
    ["Fichiers temporaires", s.tmp],
  ];
  const total = rows.reduce((t, [, r]) => t + r.count, 0);
  const bytes = rows.reduce((t, [, r]) => t + (r.bytes || 0), 0);
  const table = el("div", "clean-rows");
  for (const [label, r] of rows) {
    const row = el("div", r.count ? "clean-row" : "clean-row zero");
    row.append(el("span", null, label), el("span", "n", String(r.count)),
      el("span", "b", r.bytes ? fmtSize(r.bytes) : ""));
    table.append(row);
  }
  const body = [table];
  if (s.fiches.count) {
    body.push(el("p", "note", "Fiches qui seront retirées (vérifie qu'aucun de ces fichiers n'existe encore) :"));
    const ul = el("ul", "dlg-list scroll");
    for (const n of s.fiches.names) ul.append(el("li", null, n));
    body.push(ul);
  }
  for (const msg of s.skipped) body.push(el("p", "warn", msg));
  const lab = el("label", "check");
  const cb = el("input");
  cb.type = "checkbox";
  lab.append(cb, document.createTextNode(` Vider aussi le cache des noms Civitai (${plural(s.cache.count, "entrée")}, ${s.cache.bytes ? fmtSize(s.cache.bytes) : "vide"}). Il se reconstruit tout seul.`));
  if (s.cache.count) body.push(lab);
  body.push(el("p", "note", "Seules les données de SeedVault (dossier data) sont touchées : jamais output, models ni la Collection."));
  const ok = await ask({
    title: total ? `Nettoyer : ${fmtSize(bytes)} à libérer` : "Rien à nettoyer",
    body, ok: "Nettoyer", cancel: "Fermer",
    setup: (okBtn) => {
      const paint = () => { okBtn.disabled = !total && !cb.checked; };
      cb.onchange = paint;
      paint();
      if (okBtn.disabled) setTimeout(() => $("dlg-cancel").focus(), 0);
    },
  });
  if (!ok) return;
  try {
    const r = await post("/api/clean", { cache: cb.checked });
    toast(r.removed ? `Nettoyé : ${plural(r.removed, "élément")}, ${fmtSize(r.freed)} libérés` : "Rien à nettoyer", true);
    state.models = {};
    await loadImages();
    await Promise.all(MODEL_TABS.map(loadModels));
    await switchTab(state.tab);
  } catch (err) {
    toast(err.message, true);
  }
};

// ============================================================================
// v0.7 — RÉGLAGES
// ============================================================================
const CAT_ROOT_LABEL = { loras: "LoRAs", checkpoints: "Checkpoints (et diffusion_models)", embeddings: "Embeddings" };
const set = { data: null, tab: "general", draft: null };

async function openSettings(tab = "general") {
  try {
    set.data = await api("/api/settings");
  } catch (err) {
    return toast(err.message, true);
  }
  set.draft = JSON.parse(JSON.stringify(set.data));
  set.tab = tab;
  $("set-status").textContent = "";
  $("settings").hidden = false;
  lockScroll();
  renderSettings();
}

function closeSettings() {
  $("settings").hidden = true;
  lockScroll();
}

function field(label, input, hint) {
  const row = el("div", "set-row");
  row.append(el("label", "set-label", label));
  const right = el("div", "set-field");
  right.append(input);
  if (hint) right.append(typeof hint === "string" ? el("div", "hint", hint) : hint);
  row.append(right);
  return row;
}

/** Champ de dossier : chemin + Parcourir (+ retirer pour les listes). */
function folderInput(value, onChange, onRemove) {
  const wrap = el("div", "folder-in");
  const inp = el("input");
  inp.type = "text";
  inp.value = value || "";
  inp.spellcheck = false;
  const warn = el("div", "hint warn-text");
  const check = () => {
    const v = inp.value.trim();
    const known = set.data.exists[v];
    warn.textContent = v && known === false ? "Dossier introuvable pour l'instant." : "";
  };
  inp.oninput = () => { onChange(inp.value); check(); };
  const browse = el("button", "btn ghost small ibtn i-folder", "Parcourir");
  browse.type = "button";
  browse.onclick = async () => {
    browse.disabled = true;
    try {
      const r = await post("/api/pick-folder", { initial: inp.value.trim() });
      if (r.path) {
        inp.value = r.path;
        set.data.exists[r.path] = true;
        onChange(r.path);
        check();
      }
    } catch (err) {
      toast(err.message, true);
    } finally {
      browse.disabled = false;
    }
  };
  const line = el("div", "folder-line");
  line.append(inp, browse);
  if (onRemove) {
    const x = el("button", "icon-btn small");
    x.type = "button";
    x.title = "Retirer ce dossier";
    x.append(icon("close"));
    x.onclick = onRemove;
    line.append(x);
  }
  wrap.append(line, warn);
  check();
  return wrap;
}

function renderSettings() {
  for (const b of $("set-tabs").children) b.classList.toggle("on", b.dataset.stab === set.tab);
  const body = $("set-body");
  body.textContent = "";
  const d = set.draft;
  if (set.tab === "general") {
    // clé API
    const keyWrap = el("div", "folder-line");
    const key = el("input");
    key.type = "password";
    key.value = d.civitai_api_key;
    key.spellcheck = false;
    key.autocomplete = "off";
    key.placeholder = "Colle ta clé API Civitai";
    key.oninput = () => { d.civitai_api_key = key.value.trim(); };
    const show = el("button", "btn ghost small ibtn i-eye", "Afficher");
    show.type = "button";
    show.onclick = () => { key.type = key.type === "password" ? "text" : "password"; show.textContent = key.type === "password" ? "Afficher" : "Masquer"; };
    const test = el("button", "btn ghost small ibtn i-check", "Tester");
    test.type = "button";
    const res = el("div", "hint");
    test.onclick = async () => {
      test.disabled = true;
      res.textContent = "Test en cours…";
      res.className = "hint";
      try {
        const r = await post("/api/settings/test-key", { key: key.value });
        res.textContent = r.message;
        res.className = r.ok ? "hint ok-text" : "hint err-text";
      } catch (err) {
        res.textContent = err.message;
        res.className = "hint err-text";
      } finally {
        test.disabled = false;
      }
    };
    keyWrap.append(key, show, test);
    const keyBox = el("div");
    keyBox.append(keyWrap, res, el("div", "hint",
      "Facultative pour le Fetch, souvent nécessaire pour télécharger. À créer sur Civitai : Paramètres du compte → API Keys."));
    body.append(el("h3", "set-h", "Civitai"));
    body.append(field("Clé API", keyBox));
    // site
    const hostBox = el("div", "radios");
    const HOST_TXT = { "civitai.com": "civitai.com : contenu tout public seulement",
      "civitai.red": "civitai.red : tout le catalogue, NSFW compris" };
    for (const h of d.hosts) {
      const lab = el("label", "radio");
      const r = el("input");
      r.type = "radio";
      r.name = "host";
      r.checked = d.civitai_host === h;
      r.onchange = () => { d.civitai_host = h; };
      lab.append(r, document.createTextNode(` ${HOST_TXT[h] || h}`));
      hostBox.append(lab);
    }
    body.append(field("Site Civitai", hostBox,
      "Utilisé pour le Fetch, les exemples, les liens, les mises à jour et les téléchargements. Un modèle NSFW peut être introuvable sur civitai.com."));
    // Fetch automatique
    const af = el("label", "check");
    const cb = el("input");
    cb.type = "checkbox";
    cb.checked = d.auto_fetch;
    cb.onchange = () => { d.auto_fetch = cb.checked; };
    af.append(cb, document.createTextNode(" Chercher tout seul les infos des nouveaux modèles ajoutés dans models"));
    body.append(field("Fetch automatique", af));
    // Tuto : le revoir depuis les Réglages
    body.append(el("h3", "set-h", "Aide"));
    const tourBtn = el("button", "btn ghost ibtn i-spark", "Revoir le tuto");
    tourBtn.type = "button";
    tourBtn.onclick = () => { closeSettings(); setTimeout(startTour, 50); };
    body.append(field("Tuto de première utilisation", tourBtn, "La petite visite de l'appli, bulle par bulle."));
  } else {
    // v1.4.3 : deux blocs, pour qu'on comprenne d'un coup d'œil ce qui est à ComfyUI
    // et ce qui est à SeedVault (à mettre ailleurs pour gagner de la place).
    body.append(el("h3", "set-h", "Dossiers de ComfyUI"));
    body.append(el("p", "hint set-intro", "SeedVault les lit. Il n'y déplace rien sans ton accord."));
    body.append(field("Dossier output", folderInput(d.output_dir, (v) => { d.output_dir = v; }),
      "Le dossier où ComfyUI enregistre tes générations."));
    for (const cat of MODEL_TABS) {
      const list = el("div", "folder-list");
      const paint = () => {
        list.textContent = "";
        d.models[cat].forEach((p, i) => list.append(folderInput(p, (v) => { d.models[cat][i] = v; },
          () => { d.models[cat].splice(i, 1); paint(); })));
        const add = el("button", "act", "+ Ajouter un dossier");
        add.type = "button";
        add.onclick = () => { d.models[cat].push(""); paint(); };
        list.append(add);
      };
      paint();
      body.append(field(CAT_ROOT_LABEL[cat], list));
    }
    body.append(el("h3", "set-h", "Stockage de SeedVault, hors de ComfyUI"));
    body.append(el("div", "set-note",
      "Mets ces dossiers sur un autre disque (un HDD par exemple) : ça libère de la place sur le disque de ComfyUI."));
    body.append(field("Collection", folderInput(d.collection_dir, (v) => { d.collection_dir = v; }),
      "Les images que tu gardes : « Garder » les copie ici depuis output."));
    body.append(field("Exemples Civitai", folderInput(d.examples_dir, (v) => { d.examples_dir = v; }),
      "Les originaux des exemples Civitai que tu télécharges."));
    body.append(field("Réserve", folderInput(d.reserve_dir, (v) => { d.reserve_dir = v; }),
      "Les LoRAs et checkpoints que tu n'utilises plus : « Ranger » les déplace ici, ComfyUI ne les voit plus, « Ressortir » les remet. Le dossier est créé au premier rangement."));
    body.append(el("p", "hint", "Les changements de dossiers sont appliqués tout de suite : SV relit tout après l'enregistrement. Les modèles d'un nouveau dossier ne passent pas par le Fetch automatique."));
  }
}

const THEME_INFO = {
  violet: ["Noir & violet", "#050505", "#0d0d0d", "#a78bfa", "#8ec5ff"],
  nord: ["Nord", "#14171d", "#1b1f27", "#88c0d0", "#a3be8c"],
  midnight: ["Midnight", "#020306", "#07090e", "#5b8cff", "#7dd3fc"],
  dracula: ["Dracula", "#0f1017", "#171822", "#bd93f9", "#ff79c6"],
};
$("settings-open").onclick = () => openSettings();
$("set-close").onclick = closeSettings;
$("set-cancel").onclick = closeSettings;
$("set-tabs").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-stab]");
  if (b) { set.tab = b.dataset.stab; renderSettings(); }
});
$("set-save").onclick = async () => {
  const b = $("set-save");
  b.disabled = true;
  $("set-status").textContent = "Enregistrement…";
  try {
    const d = set.draft;
    const r = await post("/api/settings", {
      civitai_api_key: d.civitai_api_key, civitai_host: d.civitai_host, auto_fetch: d.auto_fetch,
      output_dir: d.output_dir, collection_dir: d.collection_dir, examples_dir: d.examples_dir,
      reserve_dir: d.reserve_dir,
      models: Object.fromEntries(MODEL_TABS.map((c) => [c, d.models[c].filter((p) => p.trim())])),
    });
    state.civitaiHost = r.settings.civitai_host;
    closeSettings();
    toast(r.rescanned ? "Réglages enregistrés, dossiers relus" : "Réglages enregistrés");
    if (r.rescanned) {
      state.models = {};
      await loadImages();
      await Promise.all(MODEL_TABS.map(loadModels));
      await switchTab(state.tab);
    }
  } catch (err) {
    $("set-status").textContent = "";
    toast(`Échec : ${err.message}`, true);
  } finally {
    b.disabled = false;
  }
};

// ============================================================================
// v0.7 — MISES À JOUR DES MODÈLES
// ============================================================================

$("upd-check").onclick = async () => {
  if (state.updRunning) return;
  try {
    const r = await post("/api/updates/check", {});
    if (!r.total) return toast("Aucun modèle lié à Civitai à vérifier : lance d'abord un Fetch.", true);
    state.updRunning = true;
    paintUpdates({ running: true, done: 0, total: r.total });
    poll();
  } catch (err) {
    toast(err.message, true);
  }
};

function paintUpdates(u) {
  const b = $("upd-check");
  b.classList.toggle("busy", !!u.running);
  b.title = u.running ? `Vérification : ${u.done}/${u.total}` : "Vérifier sur Civitai s'il existe des versions plus récentes";
  const n = Object.values(state.models).filter(Boolean).flatMap((m) => m.items).filter((m) => m.update).length;
  $("upd-label").textContent = u.running ? `Vérification ${u.done}/${u.total}` : "Mises à jour";
  $("upd-cnt").textContent = !u.running && n ? String(n) : "";
  $("m-upd-only").classList.toggle("has", n > 0);
}

/** Section « Mise à jour disponible » de la fiche d'un modèle. */
function updateSection(d) {
  const u = d.update;
  const box = el("div", "upd-box");
  box.append(el("div", null, `${u.name || "Nouvelle version"}${u.date ? ` · ${new Date(u.date).toLocaleDateString("fr-FR")}` : ""}${u.base ? ` · ${u.base}` : ""}`));
  const btn = el("button", "btn");
  btn.type = "button";
  btn.append(icon("download"), document.createTextNode("Télécharger la mise à jour"));
  btn.onclick = () => downloadUpdate(d, btn);
  const ignore = el("button", "act", "Ignorer cette version");
  ignore.type = "button";
  ignore.title = "Ne plus la signaler. Une version encore plus récente sera signalée.";
  ignore.onclick = async () => {
    try {
      await post("/api/updates/ignore", { key: d.key });
      toast("Mise à jour ignorée");
      await loadModels(d.cat);
      if (state.tab === d.cat) { const y = scrollY; applyModelFilter(); scrollTo(0, y); }
      await openModel(d.key);
    } catch (err) { toast(err.message, true); }
  };
  const row = el("div", "save-row");
  row.append(btn, ignore);
  box.append(row, el("div", "hint", "La nouvelle version est vérifiée, puis l'ancienne part à la Corbeille. Son étoile et ses trigger words sont gardés."));
  return box;
}

async function downloadUpdate(d, btn) {
  btn.disabled = true;
  let item;
  try {
    const r = await post("/api/download/resolve", { urls: [`https://${state.civitaiHost || "civitai.com"}/models/${d.update.model_id}?modelVersionId=${d.update.vid}`] });
    item = r.items[0];
    if (item.error) throw new Error(item.error);
  } catch (err) {
    btn.disabled = false;
    return toast(err.message, true);
  }
  const dest = item.dests.some((o) => o.path === d.dir) ? d.dir : item.dest;   // même dossier que l'ancienne
  const ok = await ask({
    title: `Mettre à jour ${d.name} ?`,
    body: [nameList([`${item.file} (${item.version || ""}, ${fmtSize(item.size)})`]),
      `Téléchargé dans ${item.dests.find((o) => o.path === dest)?.label || dest}, puis vérifié.`,
      el("p", "note", `Ensuite, l'ancienne version (${d.file}) part dans la Corbeille Windows.`)],
    ok: "Mettre à jour",
  });
  btn.disabled = false;
  if (!ok) return;
  await post("/api/download/start", { items: [{ vid: item.vid, dest, replace: d.key }] });
  toast("Téléchargement lancé", true);
  openDownloads();
  poll();
}

// ============================================================================
// v0.7 — TÉLÉCHARGER DEPUIS UNE URL
// ============================================================================
const dl = { found: [] };

function openDownloads() {
  $("dlpanel").hidden = false;
  lockScroll();
  renderQueue(state.downloads || { items: [] });
  setTimeout(() => $("dl-urls").focus(), 0);
}
function closeDownloads() {
  $("dlpanel").hidden = true;
  lockScroll();
}
$("dl-open").onclick = openDownloads;
$("dl-close").onclick = closeDownloads;

$("dl-analyse").onclick = async () => {
  const urls = $("dl-urls").value.split(/\s+/).filter((u) => /civitai/i.test(u));
  if (!urls.length) return ($("dl-msg").textContent = "Colle au moins une adresse Civitai.");
  const b = $("dl-analyse");
  b.disabled = true;
  $("dl-msg").textContent = "Lecture des infos sur Civitai…";
  try {
    const r = await post("/api/download/resolve", { urls });
    dl.found = r.items;
    $("dl-msg").textContent = "";
    renderFound();
  } catch (err) {
    $("dl-msg").textContent = err.message;
  } finally {
    b.disabled = false;
  }
};

const CAT_ONE = { loras: "LoRA", checkpoints: "Checkpoint", embeddings: "Embedding" };

function renderFound() {
  const box = $("dl-found");
  box.textContent = "";
  let ready = 0;
  for (const it of dl.found) {
    const row = el("div", "dl-row");
    const head = el("div", "dl-name");
    head.append(el("strong", null, it.name || it.url));
    if (it.version) head.append(el("span", "rv", ` ${it.version}`));
    const meta = el("div", "hint", [CAT_ONE[it.cat] || it.type, it.base, it.size ? fmtSize(it.size) : null, it.file].filter(Boolean).join(" · "));
    head.append(meta);
    row.append(head);
    if (it.error) {
      row.append(el("div", "err-text", it.error));
    } else if (it.already) {
      row.append(el("div", "hint ok-text", `Déjà installé : ${it.already}`));
    } else {
      const sel = el("select");
      for (const o of it.dests) sel.append(new Option(o.label, o.path));
      sel.value = it.dest;
      sel.onchange = () => { it.dest = sel.value; };
      const lab = el("label", "dl-dest");
      lab.append(document.createTextNode("Dossier "), sel);
      row.append(lab);
      ready += 1;
    }
    box.append(row);
  }
  $("dl-start-row").hidden = !ready;
}

$("dl-start").onclick = async () => {
  const items = dl.found.filter((i) => !i.error && !i.already).map((i) => ({ vid: i.vid, dest: i.dest }));
  if (!items.length) return;
  try {
    const r = await post("/api/download/start", { items });
    toast(r.added > 1 ? `${r.added} téléchargements lancés` : "Téléchargement lancé");
    dl.found = [];
    $("dl-urls").value = "";
    renderFound();
    poll();
  } catch (err) {
    toast(err.message, true);
  }
};

$("dl-clear").onclick = async () => {
  await post("/api/download/clear", {});
  poll();
};

const DL_STATUS = { waiting: "En attente", downloading: "Téléchargement", fiche: "Création de la fiche",
  done: "Terminé", already: "Déjà installé", error: "Échec", cancelled: "Annulé" };

function renderQueue(q) {
  const box = $("dl-queue");
  box.textContent = "";
  $("dl-queue-h").hidden = !q.items.length;
  for (const it of [...q.items].reverse()) {
    const row = el("div", `dl-row st-${it.status}`);
    const head = el("div", "dl-name");
    head.append(el("strong", null, it.name), el("div", "hint", it.file));
    row.append(head);
    const pct = it.total ? Math.min(100, Math.round((it.done / it.total) * 100)) : 0;
    const status = el("div", "dl-status");
    let txt = DL_STATUS[it.status] || it.status;
    if (it.status === "downloading") txt += ` · ${pct} % · ${fmtSize(it.done)}${it.total ? ` / ${fmtSize(it.total)}` : ""}`;
    status.append(el("span", null, txt));
    if (it.status === "waiting" || it.status === "downloading") {
      const c = el("button", "act", "Annuler");
      c.type = "button";
      c.onclick = () => post("/api/download/cancel", { vid: it.vid }).then(poll);
      status.append(c);
    }
    if (it.status === "error" || it.status === "cancelled") {
      const r = el("button", "act retry", "Réessayer");
      r.type = "button";
      r.onclick = () => post("/api/download/start", { items: [{ vid: it.vid, dest: it.dest, replace: it.replace }] })
        .then((res) => { if (!res.added) toast("Relance l'analyse de l'adresse : SV a été redémarré depuis.", true); poll(); })
        .catch((err) => toast(err.message, true));
      status.append(r);
    }
    if (["done", "already", "error", "cancelled"].includes(it.status)) {
      const x = el("button", "icon-btn dl-x");
      x.type = "button";
      x.title = "Retirer de la liste";
      x.append(icon("close"));
      x.onclick = () => post("/api/download/clear", { vid: it.vid }).then(poll);
      row.append(x);
    }
    row.append(status);
    if (it.status === "downloading") {
      const bar = el("div", "bar");
      const i = el("i");
      i.style.width = `${pct}%`;
      bar.append(i);
      row.append(bar);
    }
    if (it.error) row.append(el("div", "err-text", it.error));
    if (it.note) row.append(el("div", "hint", it.note));
    box.append(row);
  }
}

/** Suivi des téléchargements (appelé par poll). */
function paintDownloads(q) {
  const prev = state.downloads;
  state.downloads = q;
  const active = q.items.filter((i) => i.status === "waiting" || i.status === "downloading" || i.status === "fiche");
  const cur = q.items.find((i) => i.status === "downloading");
  $("dl-cnt").textContent = cur && cur.total ? `${Math.round((cur.done / cur.total) * 100)} %` : active.length ? "…" : "";
  $("dl-open").classList.toggle("busy", active.length > 0);
  if (!$("dlpanel").hidden) renderQueue(q);
  // notifications à la fin d'un téléchargement
  if (prev) {
    for (const it of q.items) {
      const before = prev.items.find((x) => x.vid === it.vid);
      if (!before || before.status === it.status) continue;
      if (it.status === "done") {
        toast(`Téléchargé : ${it.name}${it.note ? ` · ${it.note}` : ""}`, true);
        // la fiche ouverte était l'ancienne version : on passe à la nouvelle
        if (state.model && it.replace === state.model.key) {
          if (it.key) setTimeout(() => openModel(it.key).catch(closeModel), 300);
          else closeModel();
        }
      }
      else if (it.status === "error") toast(`Échec : ${it.name} · ${it.error}`, true);
    }
  }
  return active.length > 0;
}

// ============================================================================
// v0.8 — INTERFACE : thème
// ============================================================================
async function loadUI() {
  try {
    state.ui = await api("/api/interface");
  } catch {
    state.ui = { theme: "violet", lang: "fr", tile_size: 180 };
  }
  applyTheme(state.ui.theme);
  if (state.ui.version && state.ui.version !== APP_VERSION) setTimeout(() => staleServer(state.ui.version), 600);
  const size = state.ui.tile_size || 180;
  $("row-size").value = size;
  applyRowSize(size);
  $("lang-btn").textContent = UI_LANG === "en" ? "EN" : "FR";
  paintInfoPanel();
  paintGridView();
  paintRail();
  paintNsfw();
}

/** v1.1.1 — Fichiers mis à jour mais ancien serveur encore lancé (SeedVault
 *  dézippé pendant qu'il tournait, ou fenêtre noire de SeedVault_Website.bat
 *  restée ouverte) : la page est neuve, le serveur non, et les nouveautés
 *  (ex. le dossier de la Réserve) ne s'enregistrent pas. */
function staleServer(running) {
  ask({
    title: "Redémarre SeedVault",
    body: [`La v${APP_VERSION} est installée, mais l'ancienne v${running} tourne encore en arrière-plan : les nouveautés ne marchent pas (certains réglages ne s'enregistrent pas).`,
      el("p", "note", "Ferme toutes les fenêtres de SeedVault, ainsi que la fenêtre noire de SeedVault_Website.bat si elle est ouverte, puis relance SeedVault.")],
    ok: "Compris", cancel: null,
  });
}

function applyTheme(t) {
  document.documentElement.dataset.theme = t || "violet";
}

// ============================================================================
// v0.8 — NOUVEAUTÉS
// ============================================================================
const vnum = (v) => String(v || "0").split(".").map(Number);
const vcmp = (a, b) => {
  const x = vnum(a), y = vnum(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
};

/** Petit rendu Markdown du CHANGELOG : listes, gras, code. */
function mdBlock(text) {
  const box = el("div", "md");
  let ul = null;
  let sub = null;
  const inline = (s) => {
    const span = el("span");
    span.innerHTML = s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`(.+?)`/g, "<code>$1</code>");
    return span;
  };
  for (const line of text.split("\n")) {
    const m = line.match(/^(\s*)- (.*)$/);
    if (m) {
      const li = el("li");
      li.append(inline(m[2]));
      if (m[1].length >= 2 && ul && ul.lastElementChild) {
        if (!sub || sub.parentElement !== ul.lastElementChild) { sub = el("ul"); ul.lastElementChild.append(sub); }
        sub.append(li);
      } else {
        if (!ul) { ul = el("ul"); box.append(ul); }
        ul.append(li);
        sub = null;
      }
    } else if (line.trim()) {
      ul = null;
      const p = el("p");
      p.append(inline(line.trim()));
      box.append(p);
    }
  }
  return box;
}

async function showNews(all) {
  let data;
  try { data = await api("/api/changelog"); } catch { return; }
  let entries = data.entries;
  if (!all) {
    entries = data.last_seen ? entries.filter((e) => vcmp(e.version, data.last_seen) > 0) : entries.slice(0, 1);
    if (!entries.length) return;
  }
  const body = [];
  for (const e of entries) {
    const sec = el("section", "news-v");
    sec.append(el("h3", null, `v${e.version}${e.date ? ` · ${e.date}` : ""}`), mdBlock(e.text));
    body.push(sec);
  }
  await ask({ title: all ? "Nouveautés de SeedVault" : `Nouveautés de la v${data.version}`, body, ok: "Compris", cancel: null,
    setup: () => $("dlg-body").parentElement.classList.add("wide") });
  $("dlg-body").parentElement.classList.remove("wide");
  if (data.last_seen !== data.version) {
    try { await post("/api/interface", { last_seen_version: data.version }); } catch { /* plus tard */ }
  }
}
$("news-open").onclick = () => showNews(true);

// ============================================================================
// v0.8 — DOUBLONS
// ============================================================================
function openDups() {
  $("dupspanel").hidden = false;
  lockScroll();
  api("/api/duplicates").then(renderDups).catch(() => {});
}
function closeDups() {
  $("dupspanel").hidden = true;
  lockScroll();
}
$("dups-open").onclick = openDups;
$("dups-close").onclick = closeDups;
$("dups-run").onclick = async () => {
  try {
    await post("/api/duplicates", {});
    state.dupsRunning = true;
    renderDups({ running: true, done: 0, total: 0, groups: null });
    poll();
  } catch (err) { toast(err.message, true); }
};

function renderDups(d) {
  $("dups-run").disabled = !!d.running;
  $("dups-run").textContent = d.groups ? "Relancer l'analyse" : "Analyser";
  const st = $("dups-status");
  const list = $("dups-list");
  if (d.running) {
    st.textContent = d.total ? `Calcul des empreintes : ${d.done}/${d.total}${d.step ? ` · ${d.step}` : ""}` : "Analyse…";
    return;
  }
  if (!d.groups) { st.textContent = ""; list.textContent = ""; return; }
  list.textContent = "";
  if (!d.groups.length) { st.textContent = "Aucun doublon : chaque modèle n'est présent qu'une fois."; return; }
  const waste = d.groups.reduce((t, g) => t + g.wasted, 0);
  st.textContent = `${plural(d.groups.length, "groupe")} de doublons · ${fmtSize(waste)} à récupérer en ne gardant qu'un fichier par groupe.`;
  for (const g of d.groups) {
    const box = el("div", "dl-row dup");
    box.append(el("div", "dup-h", `${g.reason} · ${fmtSize(g.wasted)} en trop`));
    g.files.forEach((f, i) => {
      const row = el("div", "dup-file");
      const info = el("div", "dl-name");
      info.append(el("strong", null, f.name));
      info.append(el("div", "hint", [CAT_ONE[f.cat], f.folder || "Racine", f.file, fmtSize(f.size),
        f.uses ? plural(f.uses, "image") : "aucune image", f.fav ? "★ favori" : null].filter(Boolean).join(" · ")));
      if (i === 0) info.append(el("div", "hint ok-text", "Suggestion : garder celui-ci (le plus utilisé)"));
      const acts = el("div", "dup-acts");
      const open = el("button", "act", "Voir dossier");
      open.type = "button";
      open.onclick = () => post("/api/open", { target: f.cat, folder: f.folder }).catch((err) => toast(err.message, true));
      const del = el("button", "act danger-text", "Supprimer");
      del.type = "button";
      del.onclick = async () => {
        await deleteModels([{ key: f.key, file: f.file, size: f.size }]);
        const d2 = await api("/api/duplicates");
        if (d2.groups) d2.groups = d2.groups.map((x) => ({ ...x, files: x.files.filter((y) => state.models[y.cat]?.items.some((m) => m.key === y.key)) }))
          .filter((x) => x.files.length > 1);
        renderDups(d2);
      };
      acts.append(open, del);
      row.append(info, acts);
      box.append(row);
    });
    list.append(box);
  }
}

// -- démarrage ---------------------------------------------------------------
hydrateIcons();
loadUI()
  .then(loadImages)
  .then(() => Promise.all(MODEL_TABS.map(loadModels)))
  .then(() => switchTab("home"))
  .then(poll)
  .then(() => showNews(false))
  .then(() => { if (!state.ui.tour_done) startTour(); })
  .catch((err) => showMessage("SeedVault n'a pas pu charger les données.", escHtml(err.message)));

// ============================================================================
// v0.9 — tuile survolée, menu du clic droit
// ============================================================================
/** La tuile ou la fiche sous la souris (pour Suppr), sinon null. */
function hovered() {
  const t = selGrid().querySelector(".tile:hover, .card:hover, .mrow:hover");
  return t && !drag.on ? t : null;
}

function closeCtx() {
  $("ctx").hidden = true;
}

function ctxItem(box, act, ico, label, cls) {
  const b = el("button", cls || null);
  b.type = "button";
  b.setAttribute("role", "menuitem");
  b.dataset.ctx = act;
  b.append(icon(ico), el("span", null, label));
  box.append(b);
}

document.querySelector("main").addEventListener("contextmenu", (e) => {
  const tile = e.target.closest("#grid .tile, #m-grid .card, #m-grid .mrow");
  if (!tile) return;
  e.preventDefault();
  const images = state.tab === "images";
  const id = tile.dataset.id;
  const item = (images ? state.list : state.mlist)[Number(tile.dataset.i)];
  if (!item) return;
  const box = $("ctx");
  box.textContent = "";
  const many = sel.ids.size > 1 && sel.ids.has(id);
  if (many) {
    box.append(el("div", "ctx-h", `${sel.ids.size} sélectionnés`));
    if (images && sel.ids.size === 2) ctxItem(box, "sel:compare", "compare", "Comparer les deux");
    if (images) ctxItem(box, "sel:keep", "keep", "Garder la sélection");
    ctxItem(box, "sel:fav", "star", "Favoris : ajouter ou retirer");
    if (!images) ctxItem(box, "sel:fetch", "cloud", "Fetch Civitai");
    if (!images && RESERVE_CATS.includes(state.tab)) {
      const its = selItems();
      if (its.some((m) => !m.stored)) ctxItem(box, "sel:store", "archive", "Ranger dans la Réserve");
      if (its.some((m) => m.stored)) ctxItem(box, "sel:restore", "unarchive", "Ressortir…");
    }
    box.append(el("hr"));
    ctxItem(box, "sel:delete", "trash", images && inCollectionView() ? "Retirer de la Collection" : "Supprimer la sélection", "danger");
  } else if (images) {
    ctxItem(box, "open", "images", "Ouvrir");
    ctxItem(box, "reveal", "reveal", "Voir dans le dossier");
    if (item.pos) ctxItem(box, "copy", "copy", "Copier le prompt");
    box.append(el("hr"));
    ctxItem(box, "fav", "star", item.fav ? "Retirer des favoris" : "Ajouter aux favoris");
    const coll = inCollectionView();   // v1.3 : dans la Collection, la corbeille retire de la Collection
    if (item.src !== "vault" && !coll) ctxItem(box, "keep", "keep", item.kept ? "Retirer de la Collection" : "Garder dans la Collection");
    ctxItem(box, "select", "check", sel.ids.has(id) ? "Désélectionner" : "Sélectionner");
    box.append(el("hr"));
    ctxItem(box, "del", "trash", coll ? "Retirer de la Collection" : "Supprimer", "danger");
  } else {
    ctxItem(box, "open", "loras", "Ouvrir la fiche");
    ctxItem(box, "reveal", "reveal", "Voir dans le dossier");
    if (item.civitai_url) ctxItem(box, "civitai", "open", "Ouvrir sur Civitai");
    ctxItem(box, "fetch", "cloud", "Rafraîchir les infos Civitai");
    if (canStore(item)) {
      box.append(el("hr"));
      if (item.stored) ctxItem(box, "restore", "unarchive", "Ressortir…");
      else ctxItem(box, "store", "archive", "Ranger dans la Réserve");
    }
    box.append(el("hr"));
    ctxItem(box, "fav", "star", item.fav ? "Retirer des favoris" : "Ajouter aux favoris");
    ctxItem(box, "select", "check", sel.ids.has(id) ? "Désélectionner" : "Sélectionner");
    box.append(el("hr"));
    ctxItem(box, "del", "trash", "Supprimer", "danger");
  }
  box.onclick = (ev) => {
    const b = ev.target.closest("button[data-ctx]");
    if (!b) return;
    closeCtx();
    const act = b.dataset.ctx;
    if (act.startsWith("sel:")) return runSelAction(act.slice(4));
    if (act === "select") return toggleOne({ shiftKey: false }, tile);
    return images ? imageAction(act, item) : modelAction(act, item);
  };
  box.hidden = false;
  const w = box.offsetWidth;
  const h = box.offsetHeight;
  box.style.left = `${Math.min(e.clientX, innerWidth - w - 8)}px`;
  box.style.top = `${Math.min(e.clientY, innerHeight - h - 8)}px`;
  box.querySelector("button")?.focus({ preventScroll: true });
});
document.addEventListener("mousedown", (e) => {
  if (!$("ctx").hidden && !e.target.closest("#ctx")) closeCtx();
  if (!$("chip-menu").hidden && !e.target.closest("#chip-menu, #chips, #m-chips")) closeChipMenu();
  if (!$("theme-pop").hidden && !e.target.closest("#theme-pop, #theme-open")) closeThemes();
}, true);
addEventListener("scroll", closeCtx, { passive: true });
addEventListener("resize", () => { closeCtx(); closeThemes(); closeChipMenu(); });
addEventListener("blur", closeCtx);

// ============================================================================
// v0.9 — raccourcis clavier
// ============================================================================
const KEYS = [
  ["Partout"],
  ["Ctrl K", "Chercher partout (images, modèles, réglages)"],
  ["?", "Afficher les raccourcis"],
  ["Échap", "Fermer, ou tout désélectionner"],
  ["Grille"],
  ["Clic gauche maintenu", "Sélectionner au rectangle"],
  ["Case à cocher", "Sélectionner sans Ctrl ni Maj"],
  ["Ctrl + clic", "Ajouter ou retirer de la sélection"],
  ["Maj + clic", "Sélectionner toute la plage"],
  ["Ctrl A", "Tout sélectionner"],
  ["Suppr", "Supprimer la sélection, sinon la tuile survolée"],
  ["Clic droit", "Menu de la tuile"],
  ["Image ouverte"],
  ["← →", "Image précédente / suivante"],
  ["Molette, + −", "Zoomer, dézoomer (glisser pour se déplacer)"],
  ["0", "Revenir à l'image entière"],
  ["I", "Afficher ou replier les infos"],
  ["C", "Comparer avec une autre image"],
  ["F", "Favori"],
  ["Suppr", "Supprimer"],
  ["Glisser l'image", "Vers ComfyUI ou un dossier"],
];
function showKeys() {
  const g = el("div", "keys");
  for (const [k, label] of KEYS) {
    if (!label) { g.append(el("div", "keys-h", k)); continue; }
    g.append(el("kbd", null, k), el("span", null, label));
  }
  const again = el("button", "act tour-again", "Revoir le tuto de première utilisation");
  again.type = "button";
  again.onclick = () => { $("dlg-x").click(); setTimeout(startTour, 50); };
  ask({ title: "Raccourcis clavier", body: [g, again], ok: "Fermer", cancel: null });
}
$("keys-open").onclick = showKeys;

// ============================================================================
// v0.9 — thème, langue, taille des miniatures
// ============================================================================
function closeThemes() {
  $("theme-pop").hidden = true;
  $("theme-open").classList.remove("open");
}
$("theme-open").onclick = () => {
  const pop = $("theme-pop");
  if (!pop.hidden) return closeThemes();
  const list = $("theme-list");
  list.textContent = "";
  for (const [id, [name, ink, panel, accent, accent2]] of Object.entries(THEME_INFO)) {
    const b = el("button", `theme-card${state.ui.theme === id ? " on" : ""}`);
    b.type = "button";
    const sw = el("div", "swatch");
    sw.style.background = `linear-gradient(135deg, ${ink} 0 50%, ${panel} 50%)`;
    for (const c of [accent, accent2]) { const dot = el("i"); dot.style.background = c; sw.append(dot); }
    b.append(sw, el("span", null, name));
    b.onclick = async () => {
      applyTheme(id);
      state.ui.theme = id;
      for (const x of list.children) x.classList.toggle("on", x === b);
      try { await post("/api/interface", { theme: id }); } catch (err) { toast(err.message, true); }
    };
    list.append(b);
  }
  pop.hidden = false;
  $("theme-open").classList.add("open");
  const rail = $("rail").getBoundingClientRect();
  const foot = $("rail").querySelector(".rail-foot").getBoundingClientRect();
  if (rail.width > 150) {
    // dans la barre, juste au-dessus de Réglages (comme la maquette)
    pop.style.width = `${rail.width - 28}px`;
    pop.style.left = `${rail.left + 14}px`;
    pop.style.top = `${Math.max(8, foot.top - 52 - pop.offsetHeight)}px`;
  } else {
    // barre repliée : à droite du bouton
    pop.style.width = "240px";
    const r = $("theme-open").getBoundingClientRect();
    pop.style.left = `${r.right + 10}px`;
    pop.style.top = `${Math.max(8, r.bottom - pop.offsetHeight)}px`;
  }
};

$("lang-btn").onclick = async () => {
  try {
    await post("/api/interface", { lang: UI_LANG === "en" ? "fr" : "en" });
    location.reload();
  } catch (err) { toast(err.message, true); }
};

function applyRowSize(v) {
  state.colSize = v;
  $("grid").style.setProperty("--row-h", `${v}px`);   // rangées : hauteur de base d'une ligne
  relayoutGrid();
}
function paintGridView() {
  for (const b of document.querySelectorAll("#img-view button")) b.classList.toggle("on", b.dataset.gview === (rowsView() ? "rows" : "columns"));
}
for (const b of document.querySelectorAll("#img-view button")) {
  b.onclick = () => {
    if ((state.ui.grid_view || "rows") === b.dataset.gview) return;
    state.ui.grid_view = b.dataset.gview;
    paintGridView();
    relayoutGrid();
    post("/api/interface", { grid_view: b.dataset.gview }).catch(() => {});
  };
}
$("row-size").addEventListener("input", (e) => {
  const v = Number(e.target.value);
  applyRowSize(v);
  clearTimeout(applyRowSize.timer);
  applyRowSize.timer = setTimeout(() => {
    state.ui.tile_size = v;
    post("/api/interface", { tile_size: v }).catch(() => {});
  }, 400);
});

// ============================================================================
// v0.9.1 — VUE D'UNE IMAGE : zoom, teinte d'ambiance, pellicule, panneau
// ============================================================================
// Zoom : 100 % = l'image entière dans l'écran. La molette zoome vers la souris,
// on glisse l'image pour se déplacer. À 100 %, glisser l'image l'envoie vers ComfyUI.
const zoom = { z: 1, x: 0, y: 0, drag: null, moved: false };
function applyZoom() {
  const img = $("full");
  // bornes : on ne peut pas faire sortir l'image de l'écran
  const st = $("stage").getBoundingClientRect();
  const w = img.offsetWidth * zoom.z;
  const h = img.offsetHeight * zoom.z;
  const mx = Math.max(0, (w - st.width) / 2);
  const my = Math.max(0, (h - st.height) / 2);
  zoom.x = Math.max(-mx, Math.min(mx, zoom.x));
  zoom.y = Math.max(-my, Math.min(my, zoom.y));
  img.style.transform = zoom.z === 1 ? "" : `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.z})`;
  img.draggable = zoom.z === 1;
  $("viewer").classList.toggle("zoomed", zoom.z > 1);
  $("z-val").textContent = `${Math.round(zoom.z * 100)} %`;
}
function resetZoom() {
  zoom.z = 1;
  zoom.x = zoom.y = 0;
  applyZoom();
}
/** Zoom autour d'un point (cx, cy en pixels écran), par défaut le centre de l'image. */
function zoomBy(f, cx, cy) {
  const img = $("full");
  const st = $("stage").getBoundingClientRect();
  const z2 = Math.max(1, Math.min(8, zoom.z * f));
  if (z2 === zoom.z) return;
  // point visé, mesuré depuis le centre de la scène
  const sx = (cx ?? st.left + st.width / 2) - (st.left + st.width / 2);
  const sy = (cy ?? st.top + st.height / 2) - (st.top + st.height / 2);
  zoom.x = sx - (sx - zoom.x) * (z2 / zoom.z);
  zoom.y = sy - (sy - zoom.y) * (z2 / zoom.z);
  zoom.z = z2;
  if (z2 === 1) zoom.x = zoom.y = 0;
  if (img.offsetWidth) applyZoom();
}
$("z-in").onclick = () => zoomBy(1.25);
$("z-out").onclick = () => zoomBy(0.8);
$("z-val").onclick = resetZoom;
$("stage").addEventListener("wheel", (e) => {
  if ($("full").hidden || !$("full").getAttribute("src")) return;
  e.preventDefault();
  zoomBy(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX, e.clientY);
}, { passive: false });
$("full").addEventListener("dblclick", (e) => {
  if (zoom.z > 1) resetZoom();
  else zoomBy(2.5, e.clientX, e.clientY);
});
$("full").addEventListener("mousedown", (e) => {
  if (zoom.z === 1 || e.button !== 0) return;
  e.preventDefault();
  zoom.drag = { x: e.clientX, y: e.clientY, ox: zoom.x, oy: zoom.y };
  zoom.moved = false;
  $("viewer").classList.add("panning");
});
addEventListener("mousemove", (e) => {
  if (!zoom.drag) return;
  const dx = e.clientX - zoom.drag.x;
  const dy = e.clientY - zoom.drag.y;
  if (Math.abs(dx) + Math.abs(dy) > 3) zoom.moved = true;
  zoom.x = zoom.drag.ox + dx;
  zoom.y = zoom.drag.oy + dy;
  applyZoom();
});
addEventListener("mouseup", () => {
  if (!zoom.drag) return;
  zoom.drag = null;
  $("viewer").classList.remove("panning");
  setTimeout(() => { zoom.moved = false; }, 0);
});
addEventListener("resize", () => { if (!$("viewer").hidden && zoom.z > 1) applyZoom(); });

// Teinte d'ambiance : la couleur moyenne de la miniature, en halo derrière l'image
function paintTint(it) {
  const im = new Image();
  im.onload = () => {
    if (currentImage() !== it) return;
    try {
      const c = document.createElement("canvas");
      c.width = c.height = 8;
      const g = c.getContext("2d", { willReadFrequently: true });
      g.drawImage(im, 0, 0, 8, 8);
      const d = g.getImageData(0, 0, 8, 8).data;
      let r = 0, gr = 0, b = 0;
      for (let k = 0; k < d.length; k += 4) { r += d[k]; gr += d[k + 1]; b += d[k + 2]; }
      const n = d.length / 4;
      $("iv-tint").style.background =
        `radial-gradient(60% 70% at 38% 45%, rgba(${r / n | 0}, ${gr / n | 0}, ${b / n | 0}, .35), rgba(12, 12, 16, 0) 70%)`;
    } catch { /* pas de teinte, ce n'est pas grave */ }
  };
  im.src = thumbUrl(it);
}

// Pellicule : les images voisines (jusqu'à 80 de chaque côté), avec des flèches
const film = { list: null, from: 0, to: 0 };
const FILM_SPAN = 80;
function centerIn(strip, node) {
  if (!node) return;
  const left = node.offsetLeft - (strip.clientWidth - node.offsetWidth) / 2;
  strip.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
}
function paintFilmArrows(strip) {
  const wrap = strip.parentElement;
  if (!wrap) return;
  const over = strip.scrollWidth > strip.clientWidth + 2;
  wrap.classList.toggle("over", over);
  wrap.querySelector(".film-arrow.l").disabled = strip.scrollLeft <= 2;
  wrap.querySelector(".film-arrow.r").disabled = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 2;
}
/** Habille une pellicule de ses deux flèches ‹ ›. */
function filmWrap(strip, wrap) {
  if (!wrap) {
    wrap = el("div", "film-wrap");
    const l = el("button", "film-arrow l");
    const r = el("button", "film-arrow r");
    for (const [b, ico] of [[l, "left"], [r, "right"]]) {
      b.type = "button";
      b.title = "Faire défiler";
      b.append(icon(ico));
    }
    wrap.append(l, strip, r);
  }
  const [l, r] = [wrap.querySelector(".film-arrow:first-child"), wrap.querySelector(".film-arrow:last-child")];
  l.classList.add("l");
  r.classList.add("r");
  l.onclick = () => strip.scrollBy({ left: -strip.clientWidth * 0.8, behavior: "smooth" });
  r.onclick = () => strip.scrollBy({ left: strip.clientWidth * 0.8, behavior: "smooth" });
  strip.addEventListener("scroll", () => paintFilmArrows(strip), { passive: true });
  strip.addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); strip.scrollLeft += e.deltaY; }
  }, { passive: false });
  new ResizeObserver(() => paintFilmArrows(strip)).observe(strip);
  return wrap;
}
filmWrap($("film"), $("film").parentElement);

function paintFilm() {
  const list = state.viewList;
  const i = state.current;
  const strip = $("film");
  if (film.list !== list || i < film.from + 10 || i >= film.to - 10) {
    film.list = list;
    film.from = Math.max(0, i - FILM_SPAN);
    film.to = Math.min(list.length, i + FILM_SPAN + 1);
    strip.textContent = "";
    for (let k = film.from; k < film.to; k++) {
      const it = list[k];
      const b = el("button");
      b.type = "button";
      b.dataset.k = k;
      b.setAttribute("aria-label", it.name);   // v1.4.5 : nom lu par les lecteurs d'écran
      const img = el("img");
      img.loading = "lazy";
      img.draggable = false;
      img.alt = "";
      img.onerror = () => { img.style.visibility = "hidden"; };   // v1.2.2 : image abîmée
      img.src = thumbUrl(it);
      b.append(img);
      strip.append(b);
    }
  }
  for (const b of strip.children) b.classList.toggle("on", Number(b.dataset.k) === i);
  const on = strip.querySelector("button.on");
  requestAnimationFrame(() => { centerIn(strip, on); paintFilmArrows(strip); });
  $("viewer").classList.toggle("single", list.length < 2);
}
$("film").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-k]");
  if (!b) return;
  const other = state.viewList[Number(b.dataset.k)];
  if (cmp.pick && other && other !== cmp.pick) return openCompare(cmp.pick, other);
  openViewer(state.viewList, Number(b.dataset.k));
});

// Panneau des infos : repliable, et SV s'en souvient
function paintInfoPanel() {
  const open = state.ui?.info_panel !== false;
  $("viewer").classList.toggle("folded", !open);
  $("v-unfold").hidden = open;
}
function setInfoPanel(open) {
  state.ui.info_panel = open;
  paintInfoPanel();
  if (zoom.z > 1) requestAnimationFrame(applyZoom);
  post("/api/interface", { info_panel: open }).catch(() => {});
}
$("v-fold").onclick = () => setInfoPanel(false);
$("v-unfold").onclick = () => setInfoPanel(true);

// ============================================================================
// v0.9.2 — MODÈLES : pastilles, Cartes / Liste, trigger words compacts
// ============================================================================
/** Le mot-clé d'un modèle : le premier tag de son premier trigger word. */
function keyword(m) {
  const w = (m.trained_words || [])[0];
  return w ? w.split(",")[0].trim() : "";
}
function modelState(m) {
  return m.update ? "Mise à jour disponible" : m.missing ? "Perso" : m.needs_fetch ? "Pas d'infos" : "À jour";
}

function paintModelChips() {
  const data = state.models[state.tab];
  if (!data) return;
  const fs = $("m-folder");
  const box = $("m-folder-chips");
  box.textContent = "";
  const folders = data.folders;
  let any = false;
  if (folders.length > 1 && folders.length <= 6) {
    // un bouton par sous-dossier (Person, Style…)
    for (const f of folders) {
      const c = el("button", `chip${fs.value === f.name ? " on" : ""}`, f.name || "Racine");
      c.type = "button";
      c.dataset.mchip = "folder";
      c.dataset.folder = f.name;
      box.append(c);
    }
    any ||= fs.value !== "*";
  } else if (folders.length > 6) {
    const c = el("button", "chip");
    c.type = "button";
    c.dataset.sel = "m-folder";
    c.dataset.label = "Dossier";
    box.append(c);
    any ||= paintSelChip(c);
  }
  paintSelChip(document.querySelector('#m-chips [data-sel="m-sort"]'));
  $("m-fav-only").classList.toggle("on", state.mFavOnly);
  $("m-upd-only").classList.toggle("active", state.mUpdOnly && state.tab !== "home" && state.tab !== "images");
  // filtres rangés dans « Filtres ▾ » : affichés en pastilles quand ils sont actifs
  const act = $("m-active");
  act.textContent = "";
  const activeChip = (label, clear) => {
    const c = el("button", "chip on");
    c.type = "button";
    c.dataset.mclear = clear;
    const x = el("span", "chip-x");
    x.append(icon("close"));
    c.append(el("span", "chip-t", label), x);
    act.append(c);
  };
  if (state.mUpdOnly) activeChip("Mises à jour", "upd");
  if (state.mUnusedOnly) activeChip("Jamais utilisés", "unused");
  if (state.mStored === "only") activeChip("En réserve", "stored");
  if (state.mStored === "hide") activeChip("Sans les rangés", "stored");
  if ($("m-base").value !== "*") activeChip(`Base : ${$("m-base").value}`, "base");
  const nf = (state.mUnusedOnly ? 1 : 0) + (state.mStored ? 1 : 0) + ($("m-base").value !== "*" ? 1 : 0);
  const fc = $("m-filters");
  fc.textContent = "";
  fc.append(el("span", "chip-t", nf ? `Filtres · ${nf}` : "Filtres"), (() => { const v = el("span", "chip-v"); v.append(icon("down")); return v; })());
  any ||= state.mFavOnly || state.mUpdOnly || nf > 0;
  document.querySelector('#m-chips [data-mchip="all"]').classList.toggle("on", !any);
}

$("m-chips").addEventListener("click", (e) => {
  const c = e.target.closest(".chip");
  if (!c) return;
  if (c.dataset.mclear === "upd") { state.mUpdOnly = false; return applyModelFilter(); }
  const kind = c.dataset.mchip;
  if (kind === "all") {
    state.mFavOnly = state.mUpdOnly = state.mUnusedOnly = false;
    state.mStored = null;
    $("m-folder").value = "*";
    $("m-base").value = "*";
    return applyModelFilter();
  }
  if (kind === "fav") { state.mFavOnly = !state.mFavOnly; return applyModelFilter(); }
  if (kind === "filters") {
    if (!$("chip-menu").hidden && state.chipOpen === c) { state.chipOpen = null; return closeChipMenu(); }
    state.chipOpen = c;
    return openFiltersMenu(c);
  }
  if (c.dataset.mclear === "unused") { state.mUnusedOnly = false; return applyModelFilter(); }
  if (c.dataset.mclear === "stored") { state.mStored = null; return applyModelFilter(); }
  if (c.dataset.mclear === "base") { $("m-base").value = "*"; return applyModelFilter(); }
  if (kind === "folder") {
    $("m-folder").value = $("m-folder").value === c.dataset.folder ? "*" : c.dataset.folder;
    return applyModelFilter();
  }
  if (!c.dataset.sel) return;
  if (e.target.closest("[data-clear]")) { $(c.dataset.sel).value = "*"; return applyModelFilter(); }
  if (!$("chip-menu").hidden && state.chipOpen === c) { state.chipOpen = null; return closeChipMenu(); }
  state.chipOpen = c;
  openChipMenu(c);
});

for (const b of document.querySelectorAll("#tools-models .vseg button")) {
  b.onclick = () => {
    const v = b.dataset.view;
    if (state.ui.models_view === v) return;
    state.ui.models_view = v;
    applyModelFilter();
    post("/api/interface", { models_view: v }).catch(() => {});
  };
}

/** Vue Liste : un tableau compact (nom, base, trigger word, dossier, images, état). */
function modelTable(list) {
  const wrap = el("div", "mtable");
  const t = el("table");
  const head = el("tr");
  for (const h of ["", "Nom", "Base", "Trigger word", "Dossier", "Taille", "Images", "État"]) head.append(el("th", null, h));
  const thead = el("thead");
  thead.append(head);
  const tb = el("tbody");
  list.forEach((m, i) => tb.append(modelRow(m, i)));
  t.append(thead, tb);
  wrap.append(t);
  return wrap;
}
function modelRow(m, i) {
  const tr = el("tr", sel.ids.has(m.key) ? "mrow sel" : "mrow");
  tr.dataset.i = i;
  tr.dataset.id = m.key;
  const td = (cls, ...kids) => { const c = el("td", cls); c.append(...kids); tr.append(c); return c; };
  td("c-check", tileCheck());
  const th = el("span", "th");
  if (thumbOf(m)) th.append(thumbImg(thumbOf(m), m.name));
  else th.textContent = initials(m.name);
  const name = el("span", "n", m.name);
  const nameBox = el("span", "nm");
  nameBox.append(th, name);
  if (m.fav) { const st = icon("star"); st.classList.add("fav"); nameBox.append(st); }
  td("c-name", nameBox);
  td("c-base", m.base_model || "—");
  const kw = keyword(m);
  td("c-kw", kw ? el("span", "kw", kw) : "—");
  td("c-dir", m.folder || "Racine");
  td("c-size", fmtSize(m.size || 0));
  td("c-uses", String(m.uses || 0));
  const stt = m.offline ? "Réserve introuvable" : m.stored ? "Rangé" : modelState(m);
  td(`c-state${m.stored ? " res" : m.update ? " upd" : m.missing ? " perso" : m.needs_fetch ? " noinfo" : ""}`, stt);
  if (m.stored) tr.classList.add("stored");
  return tr;
}

// -- trigger words compacts dans la fiche ---------------------------------------
// Chaque trigger word montre son mot-clé ; le détail (tenue, tags) apparaît au
// survol ; un clic copie l'entrée entière. Au-delà de 12, une recherche.
function twChip(entry) {
  const clean = entry.trim().replace(/,\s*$/, "");
  const tags = clean.split(",").map((t) => t.trim()).filter(Boolean);
  const b = el("button", "trig big tw");
  b.type = "button";
  b.dataset.entry = clean.toLowerCase();
  b.append(el("span", null, tags[0] || clean));
  if (tags.length > 1) b.append(el("span", "tw-n", `+${tags.length - 1}`));
  b.append(icon("copy"));
  b.onclick = (e) => { e.stopPropagation(); copyText(clean, "Trigger word", b); };
  if (tags.length > 1) {
    b.onmouseenter = () => showTwPop(b, tags);
    b.onmouseleave = hideTwPop;
  }
  return b;
}
function showTwPop(b, tags) {
  let pop = $("tw-pop");
  if (!pop) {
    pop = el("div", "tw-pop");
    pop.id = "tw-pop";
    document.body.append(pop);
  }
  pop.textContent = "";
  pop.append(el("strong", null, tags[0]), el("div", null, tags.slice(1).join(", ")));
  pop.hidden = false;
  const r = b.getBoundingClientRect();
  pop.style.left = `${Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8))}px`;
  const below = r.bottom + 8 + pop.offsetHeight < innerHeight;
  pop.style.top = `${below ? r.bottom + 8 : r.top - pop.offsetHeight - 8}px`;
}
function hideTwPop() {
  if ($("tw-pop")) $("tw-pop").hidden = true;
}
function twSection(words) {
  const FOLD = 12;
  const list = el("div", "trigs tw-list");
  const chips = words.map(twChip);
  const parts = [];
  let open = false;
  const more = el("button", "act tw-toggle");
  more.type = "button";
  const paint = (q) => {
    list.textContent = "";
    const shown = q ? chips.filter((c) => c.dataset.entry.includes(q)) : open ? chips : chips.slice(0, FOLD);
    list.append(...shown);
    more.hidden = !!q || chips.length <= FOLD;
    more.textContent = open ? "Replier" : `Voir les ${chips.length - FOLD} autres`;
  };
  if (words.length > FOLD) {
    const f = el("input", "tw-find");
    f.type = "search";
    f.placeholder = "Filtrer les trigger words";
    f.oninput = () => paint(f.value.trim().toLowerCase());
    parts.push(f);
  }
  more.onclick = () => { open = !open; paint(""); };
  paint("");
  parts.push(list, more, el("div", "hint", "Clic : copier. Survol : le détail."));
  return parts;
}

// ============================================================================
// v0.9.3 — ACCUEIL (« Vue d'ensemble »)
// ============================================================================
const CAT_LABEL_UP = { loras: "LoRAs", checkpoints: "Checkpoints", embeddings: "Embeddings" };
function whenLabel(t) {
  const d = dayKey(t);
  const now = Date.now() / 1000;
  if (d === dayKey(now)) return "Ajouté aujourd'hui";
  if (d === dayKey(now - 86400)) return "Ajouté hier";
  if (now - t < 7 * 86400) return "Cette semaine";
  return `Ajouté le ${new Date(t * 1000).toLocaleDateString(UI_LANG === "en" ? "en-GB" : "fr-FR")}`;
}
function homeHead(title, link, fn) {
  const h = el("div", "h-head");
  h.append(el("h2", null, title));
  if (link) {
    const a = el("button", "h-link", link);
    a.type = "button";
    a.onclick = fn;
    h.append(a);
  }
  return h;
}
function renderHome() {
  const box = $("view-home");
  box.textContent = "";
  const models = MODEL_TABS.flatMap((c) => state.models[c]?.items || []);
  const y = new Date();
  y.setHours(0, 0, 0, 0);
  y.setDate(y.getDate() - 1);
  const outItems = state.items.filter((i) => i.src === "output");   // v1.3
  const fresh = outItems.filter((i) => i.mtime >= y / 1000).length;
  const upd = models.filter((m) => m.update);

  // titre, résumé, recherche partout
  const top = el("div", "h-top");
  const tt = el("div", "h-title");
  tt.append(el("h1", null, "Vue d'ensemble"),
    el("p", null, `${fresh} nouvelle${fresh > 1 ? "s" : ""} image${fresh > 1 ? "s" : ""} depuis hier · ${plural(upd.length, "mise")} à jour de modèles disponible${upd.length > 1 ? "s" : ""}`));
  const sb = el("button", "search h-search");
  sb.type = "button";
  sb.append(icon("search"), el("span", "ph", "Chercher partout…"), el("span", "kbd", "Ctrl K"));
  sb.onclick = () => openPalette();
  top.append(tt, sb);
  box.append(top);

  // chiffres
  const stats = el("div", "h-stats");
  const kept = state.items.filter((i) => i.kept).length;
  const bytes = models.reduce((t, m) => t + (m.stored ? 0 : m.size || 0), 0);
  const storedBytes = models.reduce((t, m) => t + (m.stored ? m.size || 0 : 0), 0);
  for (const [label, value, sub, go] of [
    ["Output", String(outItems.length), "images de ComfyUI", () => switchTab("images", "output")],
    // v1.4.5 : le nom du dossier seulement (le chemin complet était coupé, il reste dans Réglages)
    ["Collection", String(kept), state.collection.path ? `dans ${state.collection.path.split(/[\\/]/).filter(Boolean).pop()}` : "images gardées",
      () => switchTab("images", "collection")],
    ["Modèles", String(models.length), "LoRAs, checkpoints, embeddings"],
    ["Place occupée", fmtSize(bytes), [...MODEL_TABS.map((c) => {
      const b = (state.models[c]?.items || []).reduce((t, m) => t + (m.stored ? 0 : m.size || 0), 0);
      return b ? `${CAT_LABEL_UP[c]} ${fmtSize(b)}` : null;
    }), storedBytes ? `Réserve ${fmtSize(storedBytes)}` : null].filter(Boolean).join(" · ") || "dossier models"],
  ]) {
    const c = el(go ? "button" : "div", go ? "h-stat link" : "h-stat");
    if (go) { c.type = "button"; c.onclick = go; }
    c.append(el("div", "l", label), el("div", "v", value), el("div", "s", sub));
    stats.append(c);
  }
  box.append(stats);

  // dernières générations
  const recent = outItems.slice(0, 8);
  const sec1 = el("section", "h-sec");
  sec1.append(homeHead("Dernières générations", "Tout voir", () => switchTab("images", "output")));
  const row = el("div", "h-recent");
  recent.forEach((it, i) => {
    const b = el("button", "h-img");
    b.type = "button";
    const img = el("img");
    img.loading = "lazy";
    img.alt = "";
    img.draggable = false;
    img.onerror = () => { img.style.visibility = "hidden"; };     // v1.2.2 : image abîmée
    img.src = thumbUrl(it);
    b.append(img);
    b.onclick = () => openViewer(recent, i);
    row.append(b);
  });
  if (!recent.length) row.append(el("div", "hint", "Les générations de ComfyUI apparaîtront ici."));
  sec1.append(row);
  box.append(sec1);

  const cols = el("div", "h-cols");
  // nouveaux modèles
  const newest = [...models].sort((a, b) => b.mtime - a.mtime).slice(0, 4);
  const sec2 = el("section", "h-sec h-models");
  sec2.append(homeHead("Nouveaux modèles", "Bibliothèque", () => switchTab("loras")));
  const grid = el("div", "h-mgrid");
  for (const m of newest) {
    const b = el("button", "h-model");
    b.type = "button";
    if (thumbOf(m)) b.style.backgroundImage = `url("${thumbOf(m)}")`;
    const pills = el("span", "h-pills");
    if (m.base_model) pills.append(el("span", "pill base", m.base_model));
    const sh = el("span", "h-shade");
    sh.append(el("span", "n", m.name), el("span", "w", whenLabel(m.mtime)));
    b.append(pills, sh);
    b.onclick = () => openModel(m.key);
    grid.append(b);
  }
  if (!newest.length) grid.append(el("div", "hint", "Aucun modèle pour l'instant."));
  sec2.append(grid);
  // mises à jour
  const sec3 = el("section", "h-sec h-upd");
  sec3.append(homeHead("Mises à jour disponibles"));
  const list = el("div", "h-ulist");
  for (const m of upd.slice(0, 6)) {
    const r = el("div", "h-urow");
    const th = el("button", "th");
    th.type = "button";
    if (thumbOf(m)) th.style.backgroundImage = `url("${thumbOf(m)}")`;
    th.onclick = () => openModel(m.key);
    const txt = el("div", "t");
    txt.append(el("div", "n", m.name),
      el("div", "c", [m.update.name ? `Nouvelle version : ${m.update.name}` : "Nouvelle version", m.base_model].filter(Boolean).join(" · ")));
    const go = el("button", "h-go", "Mettre à jour");
    go.type = "button";
    go.onclick = async () => {
      try { await downloadUpdate(await api(`/api/model?key=${q(m.key)}`), go); } catch (err) { toast(err.message, true); }
    };
    r.append(th, txt, go);
    list.append(r);
  }
  if (!upd.length) list.append(el("div", "hint h-none", "Tous tes modèles sont à jour"));
  if (upd.length > 6) {
    const more = el("button", "h-link", `Voir les ${upd.length} mises à jour`);
    more.type = "button";
    more.onclick = async () => { state.mUpdOnly = true; await switchTab("loras"); };
    list.append(more);
  }
  sec3.append(list);
  cols.append(sec2, sec3);
  box.append(cols);
}

// ============================================================================
// v0.9.3 — CHERCHER PARTOUT (Ctrl+K)
// ============================================================================
const pal = { items: [], i: 0 };
const PAL_ACTIONS = [
  ["Accueil", "home", () => switchTab("home")],
  ["Output", "images", () => switchTab("images", "output")],
  ["Collection", "keep", () => switchTab("images", "collection")],
  ["LoRAs", "loras", () => switchTab("loras")],
  ["Checkpoints", "checkpoints", () => switchTab("checkpoints")],
  ["Embeddings", "embeddings", () => switchTab("embeddings"), hasEmbeddings],   // seulement si on en a
  ["Télécharger un modèle", "download", () => $("dl-open").click()],
  ["Doublons", "copy", () => $("dups-open").click()],
  ["Nettoyer", "broom", () => $("clean").click()],
  ["Actualiser", "refresh", () => $("rescan").click()],
  ["Nouveautés", "sparkle", () => showNews(true)],
  ["Raccourcis clavier", "keyboard", () => showKeys()],
  ["Changer de thème", "palette", () => $("theme-open").click()],
  ["Changer de langue (FR / EN)", "palette", () => $("lang-btn").click()],
  ["Réglages", "gear", () => openSettings()],
  ["NSFW : afficher ou flouter tout", "eye", () => setNsfw(!nsfwOn())],
  ["Revoir le tuto", "sparkle", () => startTour()],
  ["Réglage : clé API Civitai", "gear", () => openSettings("general")],
  ["Réglage : site Civitai (.com / .red)", "gear", () => openSettings("general")],
  ["Réglage : Fetch automatique", "gear", () => openSettings("general")],
  ["Réglage : dossier output", "gear", () => openSettings("library")],
  ["Réglage : dossier de la Collection", "gear", () => openSettings("library")],
  ["Réglage : dossier des exemples", "gear", () => openSettings("library")],
  ["Réglage : dossiers des LoRAs, checkpoints, embeddings", "gear", () => openSettings("library")],
];
function openPalette() {
  if (!$("viewer").hidden) closeViewer();
  if (!$("mviewer").hidden) closeModel();
  for (const id of ["settings", "dlpanel", "dupspanel"]) if (!$(id).hidden) return;
  $("palette").hidden = false;
  lockScroll();
  $("pal-q").value = "";
  palSearch();
  $("pal-q").focus();
}
function closePalette() {
  $("palette").hidden = true;
  lockScroll();
}
function palSearch() {
  const raw = $("pal-q").value.trim().toLowerCase();
  const terms = raw.split(/[,\s]+/).filter(Boolean);
  const hit = (txt) => terms.every((t) => txt.includes(t));
  const items = [];
  const acts = PAL_ACTIONS.filter(([label, , , show]) => (!show || show())
    && (!terms.length || hit(t(label).toLowerCase() + " " + label.toLowerCase())));
  if (terms.length) {
    const models = MODEL_TABS.flatMap((c) => state.models[c]?.items || [])
      .filter((m) => hit(`${m.name} ${m.file} ${(m.trained_words || []).join(" ")}`.toLowerCase())).slice(0, 8);
    for (const m of models) items.push({ group: "Modèles", label: m.name, sub: [CAT_ONE[m.cat], m.base_model, keyword(m)].filter(Boolean).join(" · "),
      thumb: thumbOf(m), go: () => openModel(m.key) });
    const imgs = state.items.filter((i) => hit(haystack(i))).slice(0, 6);
    imgs.forEach((it, k) => items.push({ group: "Images", label: it.name, sub: [it.model, ...(it.loras || []).slice(0, 2)].filter(Boolean).join(" · "),
      thumb: thumbUrl(it), go: () => openViewer(imgs, k) }));
  }
  for (const [label, ico, go] of acts.slice(0, terms.length ? 6 : 14)) items.push({ group: "Actions", label, ico, go });
  pal.items = items;
  pal.i = 0;
  const box = $("pal-list");
  box.textContent = "";
  let group = null;
  items.forEach((x, k) => {
    if (x.group !== group) { group = x.group; box.append(el("div", "pal-h", group)); }
    const b = el("button", "pal-item");
    b.type = "button";
    b.dataset.k = k;
    const th = el("span", "pal-th");
    if (x.thumb) { const im = el("img"); im.src = x.thumb; im.alt = ""; im.loading = "lazy"; th.append(im); }
    else th.append(icon(x.ico || "search"));
    const tx = el("span", "pal-t");
    tx.append(el("span", "pal-l", x.label));
    if (x.sub) tx.append(el("span", "pal-s", x.sub));
    b.append(th, tx);
    b.onmousemove = () => { if (pal.i !== k) { pal.i = k; palPaint(); } };
    b.onclick = () => palGo(k);
    box.append(b);
  });
  if (!items.length) box.append(el("div", "pal-none", "Rien trouvé."));
  palPaint();
}
function palPaint() {
  for (const b of $("pal-list").querySelectorAll(".pal-item")) b.classList.toggle("on", Number(b.dataset.k) === pal.i);
  $("pal-list").querySelector(".pal-item.on")?.scrollIntoView({ block: "nearest" });
}
function palGo(k) {
  const x = pal.items[k];
  if (!x) return;
  closePalette();
  x.go();
}
$("pal-q").addEventListener("input", palSearch);
$("pal-q").addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown") { e.preventDefault(); pal.i = Math.min(pal.items.length - 1, pal.i + 1); palPaint(); }
  else if (e.key === "ArrowUp") { e.preventDefault(); pal.i = Math.max(0, pal.i - 1); palPaint(); }
  else if (e.key === "Enter") { e.preventDefault(); palGo(pal.i); }
  else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closePalette(); }
});
$("palette").addEventListener("mousedown", (e) => { if (e.target === $("palette")) closePalette(); });

// ============================================================================
// v0.9.4 — la grille ne se réarrange plus après une suppression
// ============================================================================
// Après Supprimer, Garder ou Favori, si les images restantes sont les mêmes et
// dans le même ordre (aucune nouvelle), on retire seulement les tuiles parties
// et on redessine celles qui ont changé : les autres ne bougent pas. Seule la
// colonne d'une image supprimée remonte d'un cran.
const tileSig = (it) => `${it.fav ? 1 : 0}${it.kept ? 1 : 0}${it.src || ""}${it.vp ? 1 : 0}`;
function patchGrid(old, shown) {
  if (!old || !$("grid").querySelector(".day")) return false;
  const list = filterList();
  const oldIds = new Set(old.map((x) => x.p));
  if (list.some((x) => !oldIds.has(x.p))) return false;            // une nouvelle image : tout refaire
  const idx = new Map(list.map((x, k) => [x.p, k]));
  const same = old.filter((x) => idx.has(x.p));
  if (same.length !== list.length || same.some((x, k) => x.p !== list[k].p)) return false;
  state.list = list;
  state.dayCounts = dayCountsOf(list);
  state.shown = old.slice(0, shown).filter((x) => idx.has(x.p)).length;
  $("count").textContent = plural(list.length, "image");
  for (const box of [...$("grid").querySelectorAll(".day")]) {
    const sec = box._sec;
    sec.tiles = sec.tiles.flatMap((t) => {
      const k = idx.get(t.dataset.id);
      if (k === undefined) { t.remove(); return []; }
      const it = list[k];
      if (t.dataset.sig !== tileSig(it)) {
        const nt = imageTile(it, k);
        t.replaceWith(nt);
        return [nt];
      }
      t.dataset.i = k;
      return [t];
    });
    if (!sec.tiles.length) { box.remove(); continue; }
    // hauteurs des colonnes recalculées (pour les images ajoutées ensuite en bas)
    if (sec.cols) sec.heights = sec.cols.map((c) => [...c.children].reduce((h, t) => h + sec.cw / Number(t.dataset.ar) + GAP, 0));
    box.querySelector(".day-h span").textContent = plural(state.dayCounts[sec.key] || 0, "image");
  }
  const secs = $("grid").querySelectorAll(".day");
  state.lastSec = secs.length ? secs[secs.length - 1]._sec : null;
  pruneSelection(list.map((x) => x.p));
  paintSelection();
  if (!list.length) applyFilter();                                    // grille vide : le message habituel
  else if (state.shown < list.length && $("sentinel").getBoundingClientRect().top < innerHeight + 900) renderMore();
  return true;
}

// ============================================================================
// v0.9.4 — TUTO DE PREMIÈRE UTILISATION
// ============================================================================
// Une petite visite, bulle par bulle, posée sur les vrais éléments. Elle s'ouvre
// une fois au premier lancement ; on la revoit depuis Raccourcis ou Ctrl+K.
const tour = { on: false, i: 0, box: null };
const TOUR = [
  { center: true, title: "Bienvenue dans SeedVault",
    text: "Ta galerie privée pour les images de ComfyUI et tes modèles. Ce petit tour prend une minute, et tu peux le passer à tout moment." },
  { center: true, title: "Tes dossiers", folders: true,
    text: "SeedVault lit tes images et tes modèles sans rien modifier tout seul. Vérifie que ce sont les bons dossiers :",
    action: ["Changer les dossiers", () => openSettings("library")] },
  { center: true, title: "Clé Civitai (facultative)",
    text: "Le Fetch des infos marche sans clé. Elle sert surtout à télécharger des modèles depuis Civitai. Tu peux l'ajouter maintenant ou plus tard, dans Réglages → Général.",
    action: ["Ajouter ma clé", () => openSettings("general")] },
  { target: '#rail [data-tab="home"]', tab: "home", title: "Accueil",
    text: "La vue d'ensemble : tes dernières images, tes nouveaux modèles et les mises à jour disponibles." },
  { target: '#rail [data-tab="images"]', tab: "images", title: "Output et Collection",
    text: "Output : toutes tes générations, groupées par jour, chacune à son vrai format. Collection, juste en dessous : les images que tu as gardées." },
  { target: "#chips", tab: "images", title: "Filtres",
    text: "Favoris, Gardées, par modèle ou par LoRA. La croix d'une pastille retire son filtre, « Tout » les retire tous." },
  { target: "#grid .tile", tab: "images", hover: true, title: "Une image",
    text: "Au survol : ses infos, l'étoile, Garder et la corbeille. La case en haut à gauche sélectionne sans Ctrl. Clic droit : toutes les actions. Suppr : supprime l'image survolée." },
  { target: "#img-view", tab: "images", title: "Rangées ou colonnes",
    text: "Deux façons d'afficher la grille, sans jamais couper une image. Le curseur Taille, juste à côté, règle la grandeur des miniatures." },
  { target: "#grid .tile", tab: "images", title: "La vue d'une image",
    text: "Clic sur une image : elle s'ouvre en grand. Molette pour zoomer, ← → pour passer à la suivante, I pour replier les infos, C pour la comparer avec une autre, et glisse-la vers ComfyUI pour recharger son workflow." },
  { target: '#rail [data-tab="loras"]', tab: "loras", title: "Tes modèles",
    text: "LoRAs, checkpoints (et embeddings si tu en as), en cartes ou en liste. Clic sur une carte : sa fiche, avec les trigger words à copier et les exemples Civitai." },
  { target: "#fetch-all", tab: "loras", title: "Fetch Civitai",
    text: "Récupère les infos de tes modèles : trigger words, exemples, aperçu. Les nouveaux modèles y passent tout seuls." },
  { target: "#m-filters", tab: "loras", title: "Filtres des modèles",
    text: "Jamais utilisés (les modèles qui n'ont servi à aucune image, avec la place qu'ils prennent), En réserve, et le modèle de base." },
  { target: "#m-grid .card", tab: "loras", title: "Réserve de modèles",
    text: "Clic droit sur un LoRA ou un checkpoint → « Ranger dans la Réserve » : il part sur ton autre disque et libère de la place. ComfyUI ne le voit plus, SeedVault si (badge « Rangé »). « Ressortir… » le remet où tu veux." },
  { target: "#m-upd-only", title: "Mises à jour",
    text: "Le nombre en vert : les modèles qui ont une nouvelle version sur Civitai. Clic pour les voir ; le ↻ vérifie à nouveau." },
  { target: "#dl-open", title: "Outils",
    text: "Télécharger un modèle depuis une adresse Civitai, trouver les doublons, nettoyer les données de SeedVault, tout relire." },
  { target: "#nsfw-btn", title: "NSFW",
    text: "Éteint, toutes les images de l'appli sont floutées : pratique pour la montrer à quelqu'un. Rallume-le pour tout revoir." },
  { target: "#rail .rail-foot", title: "Réglages, thème, langue",
    text: "Tes dossiers et ta clé Civitai, les couleurs de l'appli (icône palette), et le français ou l'anglais (FR / EN)." },
  { target: "#keys-open", tab: "home", title: "Raccourcis",
    text: "Ctrl+K cherche partout : images, modèles, réglages. « ? » montre tous les raccourcis. Ce tuto se relance depuis là, ou depuis Réglages." },
  { center: true, title: "C'est parti !", text: "Bonne exploration. Toutes les nouveautés de chaque version s'affichent aussi dans « Nouveautés »." },
];

function tourEls() {
  if (tour.box) return tour.box;
  const box = el("div", "tour");
  box.id = "tour";
  const spot = el("div", "tour-spot");
  const card = el("div", "tour-card");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  box.append(spot, card);
  document.body.append(box);
  box.addEventListener("mousedown", (e) => { if (!e.target.closest(".tour-card")) e.preventDefault(); });
  tour.box = { box, spot, card };
  return tour.box;
}

async function startTour() {
  for (const f of [closeViewer, closeModel, closeSettings, closeDownloads, closeDups, closePalette, closeCtx, closeThemes, closeChipMenu]) {
    try { f(); } catch { /* déjà fermé */ }
  }
  clearSelection();
  tour.on = true;
  tour.i = 0;
  tourEls().box.hidden = false;
  document.body.classList.add("touring");
  lockScroll();
  await showTourStep();
}

function endTour() {
  if (!tour.on) return;
  tour.on = false;
  tour.box.box.hidden = true;
  document.body.classList.remove("touring");
  document.querySelector(".tour-hover")?.classList.remove("tour-hover");
  lockScroll();
  if (!state.ui.tour_done) {
    state.ui.tour_done = true;
    post("/api/interface", { tour_done: true }).catch(() => {});
  }
}

async function showTourStep() {
  const { box, spot, card } = tourEls();
  let st = TOUR[tour.i];
  if (st.tab === "images" && (state.tab !== "images" || state.imgScope !== "output")) await switchTab("images", "output");
  else if (st.tab && state.tab !== st.tab) await switchTab(st.tab);
  document.querySelector(".tour-hover")?.classList.remove("tour-hover");
  let target = st.target ? document.querySelector(st.target) : null;
  if (st.target && (!target || !target.offsetParent)) {
    // élément absent (aucune image, barre repliée…) : étape suivante
    return tourGo(tour.i + (tour.dir || 1));
  }
  card.textContent = "";
  const n = el("div", "tour-n", `${tour.i + 1} / ${TOUR.length}`);
  card.append(n, el("h2", null, st.title), el("p", null, st.text));
  if (st.folders) card.append(await tourFolders());
  if (st.action) {
    const a = el("button", "act tour-act", st.action[0]);
    a.type = "button";
    a.onclick = () => { endTour(); st.action[1](); };
    card.append(a);
  }
  const foot = el("div", "tour-foot");
  const skip = el("button", "btn ghost small ibtn i-close", tour.i === TOUR.length - 1 ? "Fermer" : "Passer le tuto");
  skip.type = "button";
  skip.onclick = endTour;
  foot.append(skip, el("span", "tour-fill"));
  if (tour.i > 0) {
    const prev = el("button", "btn ghost small ibtn i-left", "Précédent");
    prev.type = "button";
    prev.onclick = () => tourGo(tour.i - 1);
    foot.append(prev);
  }
  const next = el("button", "btn small ibtn i-right", tour.i === TOUR.length - 1 ? "Terminer" : "Suivant");
  next.type = "button";
  next.onclick = () => (tour.i === TOUR.length - 1 ? endTour() : tourGo(tour.i + 1));
  foot.append(next);
  card.append(foot);

  box.classList.toggle("center", !target);
  if (target) {
    target.scrollIntoView({ block: "nearest" });
    if (st.hover) target.classList.add("tour-hover");
    const r = target.getBoundingClientRect();
    const pad = 6;
    Object.assign(spot.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
    spot.hidden = false;
    // la bulle à droite de l'élément (barre latérale), sinon dessous, sinon au-dessus
    const cw = 360;
    const ch = card.offsetHeight;
    let left, top;
    if (r.right + 18 + cw < innerWidth && r.width < innerWidth / 2) {
      left = r.right + 18;
      top = Math.min(Math.max(12, r.top), innerHeight - ch - 12);
    } else {
      left = Math.min(Math.max(12, r.left), innerWidth - cw - 12);
      top = r.bottom + 18 + ch < innerHeight ? r.bottom + 18 : Math.max(12, r.top - ch - 18);
    }
    Object.assign(card.style, { left: `${left}px`, top: `${top}px` });
  } else {
    spot.hidden = true;
    Object.assign(card.style, { left: `${(innerWidth - 400) / 2}px`, top: `${Math.max(40, (innerHeight - card.offsetHeight) / 2)}px` });
  }
  next.focus({ preventScroll: true });
}

function tourGo(i) {
  if (i < 0 || i >= TOUR.length) return endTour();
  tour.dir = i < tour.i ? -1 : 1;
  tour.i = i;
  return showTourStep();
}

/** Étape « Tes dossiers » : chaque dossier, trouvé ou non. */
async function tourFolders() {
  const list = el("div", "tour-dirs");
  let d;
  try { d = await api("/api/settings"); } catch { return list; }
  const row = (label, paths) => {
    const ps = (Array.isArray(paths) ? paths : [paths]).filter(Boolean);
    const ok = ps.length && ps.every((p) => d.exists?.[p]);
    const r = el("div", `tour-dir${ok ? " ok" : " bad"}`);
    r.append(icon(ok ? "check" : "close"));
    const t = el("div", "t");
    t.append(el("strong", null, label), el("span", null, ps.length ? ps.join(" · ") : "Pas encore choisi"));
    r.append(t);
    list.append(r);
  };
  row("Images (output de ComfyUI)", d.output_dir);
  row("Collection (images gardées)", d.collection_dir);
  row("LoRAs", d.models?.loras);
  row("Checkpoints", d.models?.checkpoints);
  row("Réserve (modèles rangés)", d.reserve_dir);
  return list;
}

document.addEventListener("keydown", (e) => {
  if (!tour.on) return;
  if (e.key === "Escape") { e.preventDefault(); endTour(); }
  else if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); tour.i === TOUR.length - 1 ? endTour() : tourGo(tour.i + 1); }
  else if (e.key === "ArrowLeft") { e.preventDefault(); tourGo(tour.i - 1); }
}, true);
addEventListener("resize", () => { if (tour.on) showTourStep(); });

// ============================================================================
// v0.9.6.1 — menu « Filtres » des modèles (Jamais utilisés, Base)
// ============================================================================
function openFiltersMenu(chip) {
  const box = $("chip-menu");
  const data = state.models[state.tab];
  const paint = () => {
    box.textContent = "";
    const unused = data.items.filter((m) => !m.uses);
    const u = el("button", state.mUnusedOnly ? "on" : null);
    u.type = "button";
    u.append(icon(state.mUnusedOnly ? "check" : "trash"),
      el("span", null, `Jamais utilisés · ${plural(unused.length, "modèle")} · ${fmtSize(unused.reduce((t, m) => t + (m.size || 0), 0))}`));
    u.onclick = () => { state.mUnusedOnly = !state.mUnusedOnly; applyModelFilter(); paint(); };
    box.append(el("div", "ctx-h", "Ménage"), u);
    // v1.1 — Réserve : les modèles rangés hors de ComfyUI
    if (RESERVE_CATS.includes(state.tab)) {
      const stored = data.items.filter((m) => m.stored);
      const opt = (val, ico, label) => {
        const b = el("button", state.mStored === val ? "on" : null);
        b.type = "button";
        b.append(icon(state.mStored === val ? "check" : ico), el("span", null, label));
        b.onclick = () => { state.mStored = state.mStored === val ? null : val; applyModelFilter(); paint(); };
        box.append(b);
      };
      box.append(el("hr"), el("div", "ctx-h", "Réserve"));
      opt("only", "archive", `En réserve · ${plural(stored.length, "modèle")} · ${fmtSize(stored.reduce((t, m) => t + (m.size || 0), 0))}`);
      opt("hide", "eyeoff", "Masquer les modèles rangés");
    }
    box.append(el("hr"), el("div", "ctx-h", "Modèle de base"));
    for (const o of $("m-base").options) {
      const b = el("button", o.value === $("m-base").value ? "on" : null);
      b.type = "button";
      b.append(icon(o.value === $("m-base").value ? "check" : "loras"), el("span", null, o.textContent));
      b.onclick = () => { $("m-base").value = o.value; applyModelFilter(); paint(); };
      box.append(b);
    }
  };
  paint();
  box.hidden = false;
  const r = chip.getBoundingClientRect();
  box.style.left = `${Math.min(r.left, innerWidth - box.offsetWidth - 8)}px`;
  box.style.top = `${r.bottom + 6}px`;
}

// ============================================================================
// v0.9.7 — COMPARER DEUX IMAGES
// ============================================================================
// Depuis la vue d'une image (bouton Comparer ou C, puis une image de la
// pellicule), ou avec deux images sélectionnées. Les réglages qui diffèrent
// sont surlignés ; dans les prompts, les tags propres à chaque image aussi.
const cmp = { pick: null, a: null, b: null };
function startComparePick() {
  const it = currentImage();
  if (!it) return;
  if (cmp.pick === it) { cmp.pick = null; $("viewer").classList.remove("picking"); return; }
  cmp.pick = it;
  $("viewer").classList.add("picking");
  toast("Choisis l'autre image dans la pellicule en bas");
}
$("v-compare").onclick = startComparePick;

$("v-cover").onclick = async () => {
  const it = currentImage();
  const m = state.model;
  if (!it || !m) return;
  try {
    await post("/api/models/preview", { key: m.key, p: it.p });
    toast("Aperçu du modèle changé");
    const d = await api(`/api/model?key=${q(m.key)}`);
    Object.assign(m, { has_preview: d.has_preview, preview_video: d.preview_video, pv: d.pv,
      preview_custom: d.preview_custom });
    paintModelThumb(m);
    const cat = m.key.split("|")[0];
    await loadModels(cat);
    if (state.tab === cat) { const y = scrollY; applyModelFilter(); scrollTo(0, y); }
  } catch (err) {
    toast(err.message, true);
  }
};

function cmpEls() {
  let box = $("compare");
  if (box) return box;
  box = el("div", "overlay iv cmp");
  box.id = "compare";
  box.hidden = true;
  box.innerHTML = `<header class="iv-top"><button class="iv-btn" type="button" id="cmp-close" title="Retour (Échap)"></button>
    <div class="iv-title"><div class="title">Comparer</div><div class="sub" id="cmp-sub"></div></div><div class="iv-fill"></div>
    <button class="iv-btn wide" type="button" id="cmp-swap" title="Échanger les deux côtés"></button></header>
    <div class="cmp-body" id="cmp-body"></div>`;
  document.body.append(box);
  $("cmp-close").append(icon("left"));
  $("cmp-swap").append(icon("compare"), el("span", null, "Échanger"));
  $("cmp-close").onclick = closeCompare;
  $("cmp-swap").onclick = () => openCompare(cmp.b, cmp.a);
  return box;
}
function closeCompare() {
  if (!$("compare")) return;
  $("compare").hidden = true;
  lockScroll();
}
async function openCompare(a, b) {
  cmp.pick = null;
  $("viewer").classList.remove("picking");
  if ($("viewer") && !$("viewer").hidden) closeViewer();
  clearSelection();
  cmp.a = a;
  cmp.b = b;
  const box = cmpEls();
  box.hidden = false;
  lockScroll();
  const body = $("cmp-body");
  body.textContent = "";
  body.append(el("div", "hint sec", "Lecture des informations…"));
  let ma, mb;
  try {
    [ma, mb] = await Promise.all([api(`/api/meta?p=${q(a.p)}`), api(`/api/meta?p=${q(b.p)}`)]);
  } catch (err) { body.textContent = ""; body.append(el("div", "none", err.message)); return; }
  body.textContent = "";
  const pics = el("div", "cmp-pics");
  for (const [it, m] of [[a, ma], [b, mb]]) {
    const c = el("div", "cmp-pic");
    const img = el("img");
    img.src = imageUrl(it);
    img.alt = "";
    img.onclick = () => { closeCompare(); openViewer([a, b], it === a ? 0 : 1); };
    c.append(img, el("div", "cmp-name", it.name), el("div", "cmp-when", [fmtDate(it.mtime), m.width ? `${m.width}×${m.height}` : null].filter(Boolean).join(" · ")));
    pics.append(c);
  }
  const loras = (m) => (m.loras || []).map((l) => `${l.name} ${has(l.strength_model) ? l.strength_model : ""}`.trim()).join(", ");
  const rows = [
    ["Modèle", ma.model, mb.model],
    ["LoRAs", loras(ma), loras(mb)],
    ...genRows(ma.sampler || {}).map(([k, v], i) => [k, v, (genRows(mb.sampler || {})[i] || [])[1]]),
    ["Taille", ma.width ? `${ma.width}×${ma.height}` : "", mb.width ? `${mb.width}×${mb.height}` : ""],
  ];
  const table = el("div", "cmp-table");
  let diffs = 0;
  for (const [k, va, vb] of rows) {
    if (!has(va) && !has(vb)) continue;
    const diff = String(va ?? "").trim().toLowerCase() !== String(vb ?? "").trim().toLowerCase();
    diffs += diff;
    const r = el("div", `cmp-row${diff ? " diff" : ""}`);
    r.append(el("div", "k", k), el("div", "v", has(va) ? String(va) : "—"), el("div", "v", has(vb) ? String(vb) : "—"));
    table.append(r);
  }
  for (const [k, pa, pb] of [["Prompt positif", ma.positive, mb.positive], ["Prompt négatif", ma.negative, mb.negative]]) {
    if (!pa && !pb) continue;
    const ta = splitTagsRaw(pa), tb = splitTagsRaw(pb);
    const na = new Set(ta.map(normTag)), nb = new Set(tb.map(normTag));
    const diff = ta.some((t) => !nb.has(normTag(t))) || tb.some((t) => !na.has(normTag(t)));
    diffs += diff;
    const r = el("div", `cmp-row prompt${diff ? " diff" : ""}`);
    const side = (tags, other) => {
      const d = el("div", "v tags");
      for (const t of tags) d.append(el("span", other.has(normTag(t)) ? "t" : "t only", t));
      if (!tags.length) d.textContent = "—";
      return d;
    };
    r.append(el("div", "k", k), side(ta, nb), side(tb, na));
    table.append(r);
  }
  $("cmp-sub").textContent = diffs ? `${plural(diffs, "différence")} surlignée${diffs > 1 ? "s" : ""}` : "Aucune différence de réglages";
  body.append(pics, table);
}
/** Tags d'un prompt tels qu'écrits (pour l'affichage), sans les vides. */
const splitTagsRaw = (text) => String(text || "").split(/[,\n]/).map((t) => t.trim()).filter(Boolean);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("compare") && !$("compare").hidden) { e.preventDefault(); e.stopPropagation(); closeCompare(); }
}, true);

// ============================================================================
// v0.9.7 — barre latérale réductible à la main
// ============================================================================
function paintRail() {
  const mini = !!state.ui?.rail_mini;
  document.documentElement.classList.toggle("rail-mini", mini);
  $("rail-toggle").title = mini ? "Agrandir la barre latérale" : "Réduire la barre latérale";
  $("rail-toggle").innerHTML = "";
  $("rail-toggle").append(icon(mini ? "right" : "left"));
}
$("rail-toggle").onclick = () => {
  state.ui.rail_mini = !state.ui.rail_mini;
  paintRail();
  post("/api/interface", { rail_mini: state.ui.rail_mini }).catch(() => {});
};

// ============================================================================
// v0.9.7.1 — Mises à jour dans la barre latérale
// ============================================================================
// Ouvre la section qui a des mises à jour (celle en cours si possible), filtrée.
$("m-upd-only").onclick = async () => {
  const has = (c) => state.models[c]?.items.some((m) => m.update);
  if (MODEL_TABS.includes(state.tab) && state.mUpdOnly) { state.mUpdOnly = false; return applyModelFilter(); }
  const cat = MODEL_TABS.includes(state.tab) && has(state.tab) ? state.tab : MODEL_TABS.find(has) || "loras";
  state.mUpdOnly = true;
  if (state.tab === cat) applyModelFilter();
  else await switchTab(cat);
};

// ============================================================================
// v0.9.8 — interrupteur NSFW : ON tout s'affiche, OFF tout est flouté
// ============================================================================
// Aucune détection : quand il est éteint, toutes les images de l'appli (tes
// générations, aperçus et exemples Civitai) sont floutées, jusqu'à ce qu'on le rallume.
const nsfwOn = () => state.ui?.nsfw !== false;
function paintNsfw() {
  const on = nsfwOn();
  document.documentElement.classList.toggle("sfw", !on);
  const b = $("nsfw-btn");
  b.classList.toggle("off", !on);
  b.setAttribute("aria-checked", String(on));
  b.title = on ? "NSFW affiché : cliquer pour tout flouter" : "Tout est flouté : cliquer pour afficher";
  b.querySelector(".ico").innerHTML = ICONS[on ? "eye" : "eyeoff"];
}
function setNsfw(on) {
  state.ui.nsfw = on;
  paintNsfw();
  post("/api/interface", { nsfw: on }).catch(() => {});
}
$("nsfw-btn").onclick = () => setNsfw(!nsfwOn());
