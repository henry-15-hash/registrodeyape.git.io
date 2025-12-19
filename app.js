"use strict";

const STORAGE_KEY = "lbt_yape_registros_v3";
const DEFAULT_START_DATE = "17/12/2025";

const form = document.getElementById("formRegistro");
const fechaInput = document.getElementById("fecha");
const horaInput = document.getElementById("hora");
const montoInput = document.getElementById("monto");

const productosWrap = document.getElementById("productosWrap");
const btnAddProducto = document.getElementById("btnAddProducto");
const btnClearForm = document.getElementById("btnClearForm");
const btnDeleteAll = document.getElementById("btnDeleteAll");

const lista = document.getElementById("lista");
const empty = document.getElementById("empty");

const searchInput = document.getElementById("search");
const sortSelect = document.getElementById("sort");

const countLabel = document.getElementById("countLabel");
const btnExport = document.getElementById("btnExport");

// Modales
const saveModal = document.getElementById("saveModal");
const saveModalCard = document.getElementById("saveModalCard");
const btnCloseSave = document.getElementById("btnCloseSave");
const btnOkSave = document.getElementById("btnOkSave");

const exportModal = document.getElementById("exportModal");
const btnCloseExport = document.getElementById("btnCloseExport");
const btnCancelExport = document.getElementById("btnCancelExport");
const btnExportExcel = document.getElementById("btnExportExcel");
const btnExportWord = document.getElementById("btnExportWord");

function uid() {
  return `${Date.now()}_${Math.random().toString(16).slice(2)}`;
}
function pad2(n) { return String(n).padStart(2, "0"); }

function nowHHMM(){
  const d = new Date();
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

// ======= NUEVO: convertir "HH:mm" -> "hh:mm AM/PM" =======
function formatTimeAMPM(hhmm){
  const [hhStr, mmStr] = String(hhmm || "00:00").split(":");
  let h = Number(hhStr);
  const m = Number(mmStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;

  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12;
  if (h === 0) h = 12;

  return `${pad2(h)}:${pad2(m)} ${ampm}`;
}
// ==========================================================

function isValidDDMMYYYY(s) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s.trim());
  if (!m) return false;
  const dd = Number(m[1]), mm = Number(m[2]), yyyy = Number(m[3]);
  if (yyyy < 1900 || yyyy > 3000) return false;
  const dt = new Date(yyyy, mm - 1, dd);
  return dt.getFullYear() === yyyy && dt.getMonth() === (mm - 1) && dt.getDate() === dd;
}

function ddmmyyyyToTs(s) {
  const [dd, mm, yyyy] = s.split("/").map(Number);
  return new Date(yyyy, mm - 1, dd, 0, 0, 0, 0).getTime();
}

function loadRegistros() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveRegistros(arr) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
}

function money(n) {
  const val = Number(n);
  if (!Number.isFinite(val)) return "S/ 0.00";
  return `S/ ${val.toFixed(2)}`;
}

function addProductRow(valueName = "", valueQty = 1) {
  const row = document.createElement("div");
  row.className = "product-row";

  const inputName = document.createElement("input");
  inputName.type = "text";
  inputName.placeholder = "Producto (ej: Urea, Herbicida, Abono foliar)";
  inputName.value = valueName;

  const inputQty = document.createElement("input");
  inputQty.type = "number";
  inputQty.min = "1";
  inputQty.step = "1";
  inputQty.placeholder = "Cant.";
  inputQty.value = String(valueQty);

  const btnRemove = document.createElement("button");
  btnRemove.type = "button";
  btnRemove.className = "icon-btn";
  btnRemove.title = "Quitar producto";
  btnRemove.textContent = "✕";

  btnRemove.addEventListener("click", () => {
    row.remove();
    if (productosWrap.children.length === 0) addProductRow("", 1);
  });

  row.appendChild(inputName);
  row.appendChild(inputQty);
  row.appendChild(btnRemove);
  productosWrap.appendChild(row);
}

function readProductsFromUI() {
  const rows = Array.from(productosWrap.querySelectorAll(".product-row"));
  const products = [];

  for (const r of rows) {
    const inputs = r.querySelectorAll("input");
    const name = (inputs[0]?.value || "").trim();
    const qty = Number(inputs[1]?.value || 1);

    if (!name) continue;
    products.push({
      name,
      qty: Number.isFinite(qty) && qty >= 1 ? Math.floor(qty) : 1
    });
  }
  return products;
}

function openModal(modalEl){ modalEl.classList.remove("hidden"); }
function closeModal(modalEl){ modalEl.classList.add("hidden"); }

function renderPreviewCard(registro){
  const productsHtml = (registro.products || [])
    .map(p => `• ${escapeHtml(p.name)} (x${p.qty})`)
    .join("<br>");

  return `
    <div class="previewTop">
      <div class="badge">📅 ${registro.date}</div>
      <div class="badge">🕒 ${formatTimeAMPM(registro.time)}</div>
      <div class="amount">${money(registro.amount)}</div>
    </div>
    <div class="previewProducts">${productsHtml || "<em>Sin productos</em>"}</div>
  `;
}

function escapeHtml(s){
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function render() {
  const registros = loadRegistros();
  const q = (searchInput.value || "").trim().toLowerCase();

  let filtered = registros.filter((r) => {
    if (!q) return true;
    const productsText = (r.products || [])
      .map(p => `${p.name} x${p.qty}`)
      .join(", ");
    const hay = [r.date, r.time, String(r.amount), productsText].join(" ").toLowerCase();
    return hay.includes(q);
  });

  const sort = sortSelect.value;
  filtered.sort((a, b) => {
    const aKey = ddmmyyyyToTs(a.date) * 100000 + Number((a.time || "00:00").replace(":", ""));
    const bKey = ddmmyyyyToTs(b.date) * 100000 + Number((b.time || "00:00").replace(":", ""));
    if (sort === "newest") return bKey - aKey;
    if (sort === "oldest") return aKey - bKey;
    if (sort === "amount_desc") return Number(b.amount) - Number(a.amount);
    if (sort === "amount_asc") return Number(a.amount) - Number(b.amount);
    return bKey - aKey;
  });

  countLabel.textContent = `${registros.length} registro${registros.length === 1 ? "" : "s"}`;

  lista.innerHTML = "";
  empty.hidden = filtered.length !== 0;

  for (const r of filtered) {
    const item = document.createElement("div");
    item.className = "item";

    const left = document.createElement("div");
    left.className = "item__left";

    const top = document.createElement("div");
    top.className = "item__top";

    const badgeDate = document.createElement("div");
    badgeDate.className = "badge";
    badgeDate.textContent = `📅 ${r.date}`;

    const badgeTime = document.createElement("div");
    badgeTime.className = "badge";
    badgeTime.textContent = `🕒 ${formatTimeAMPM(r.time)}`;

    const amount = document.createElement("div");
    amount.className = "amount";
    amount.textContent = money(r.amount);

    top.appendChild(badgeDate);
    top.appendChild(badgeTime);
    top.appendChild(amount);

    const productsText = document.createElement("div");
    productsText.className = "productsText";
    productsText.innerHTML = (r.products || []).map(p => `• ${escapeHtml(p.name)} (x${p.qty})`).join("<br>") || "<em>Sin productos</em>";

    left.appendChild(top);
    left.appendChild(productsText);

    const right = document.createElement("div");
    right.className = "item__right";

    const btnDel = document.createElement("button");
    btnDel.className = "btn btn--danger";
    btnDel.type = "button";
    btnDel.textContent = "Eliminar";
    btnDel.addEventListener("click", () => {
      const all = loadRegistros();
      saveRegistros(all.filter(x => x.id !== r.id));
      render();
    });

    right.appendChild(btnDel);
    item.appendChild(left);
    item.appendChild(right);
    lista.appendChild(item);
  }
}

function addRegistro(reg) {
  const registros = loadRegistros();
  registros.push({ ...reg, id: uid() });
  saveRegistros(registros);
}

/* ===== EXPORTACIONES ===== */

function exportToCSV() {
  const registros = loadRegistros();
  if (registros.length === 0) { alert("No hay registros para exportar."); return; }

  const header = ["Fecha", "Hora (AM/PM)", "Monto", "Productos"];
  const rows = registros.map(r => {
    const productos = (r.products || []).map(p => `${p.name} x${p.qty}`).join(" | ");
    return [r.date, formatTimeAMPM(r.time), Number(r.amount).toFixed(2), productos];
  });

  const csv = [header, ...rows]
    .map(line => line.map(v => `"${String(v).replaceAll('"', '""')}"`).join(","))
    .join("\n");

  downloadBlob(csv, "registros-yape-la-buena-tierra.csv", "text/csv;charset=utf-8;");
}

function exportToWordDoc() {
  const registros = loadRegistros();
  if (registros.length === 0) { alert("No hay registros para exportar."); return; }

  const cards = registros.map(r => {
    const products = (r.products || []).map(p => `• ${escapeHtml(p.name)} (x${p.qty})`).join("<br>");
    return `
      <div style="border:1px solid #ddd;border-radius:14px;padding:12px;margin:10px 0;background:#f7f7ff;">
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
          <span style="padding:6px 10px;border-radius:999px;background:#eee;">📅 ${r.date}</span>
          <span style="padding:6px 10px;border-radius:999px;background:#eee;">🕒 ${formatTimeAMPM(r.time)}</span>
          <span style="font-weight:900;font-size:18px;color:#00a77a;">S/ ${Number(r.amount).toFixed(2)}</span>
        </div>
        <div style="margin-top:10px;font-size:13px;line-height:1.4;">${products || "<em>Sin productos</em>"}</div>
      </div>
    `;
  }).join("");

  const html = `
  <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family:Arial;">
      <h2>Corporación Agricola La Buena Tierra</h2>
      <p><b>Registros de yape en el nuevo celular</b></p>
      ${cards}
    </body>
  </html>`;

  downloadBlob(html, "registros-yape-la-buena-tierra.doc", "application/msword");
}

function downloadBlob(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ===== EVENTOS ===== */

btnAddProducto.addEventListener("click", () => addProductRow("", 1));

btnClearForm.addEventListener("click", () => {
  fechaInput.value = DEFAULT_START_DATE;
  horaInput.value = nowHHMM();
  montoInput.value = "";
  productosWrap.innerHTML = "";
  addProductRow("", 1);
});

btnDeleteAll.addEventListener("click", () => {
  const ok = confirm("¿Seguro que deseas borrar TODOS los registros guardados?");
  if (!ok) return;
  localStorage.removeItem(STORAGE_KEY);
  render();
});

form.addEventListener("submit", (e) => {
  e.preventDefault();

  const date = (fechaInput.value || "").trim();
  const time = (horaInput.value || "").trim(); // se guarda como HH:mm
  const amount = Number(montoInput.value);

  if (!isValidDDMMYYYY(date)) { alert("Fecha inválida. Usa dd/mm/aaaa."); fechaInput.focus(); return; }
  if (!time) { alert("Hora inválida."); horaInput.focus(); return; }
  if (!Number.isFinite(amount) || amount < 0) { alert("Monto inválido."); montoInput.focus(); return; }

  const products = readProductsFromUI();
  if (products.length === 0) { alert("Agrega al menos 1 producto vendido."); return; }

  const reg = { date, time, amount, products };

  addRegistro(reg);
  render();

  // Modal
  saveModalCard.innerHTML = renderPreviewCard(reg);
  openModal(saveModal);

  // Limpieza (mantener fecha)
  horaInput.value = nowHHMM();
  montoInput.value = "";
  productosWrap.innerHTML = "";
  addProductRow("", 1);
});

searchInput.addEventListener("input", render);
sortSelect.addEventListener("change", render);

// Modal guardar
btnCloseSave.addEventListener("click", () => closeModal(saveModal));
btnOkSave.addEventListener("click", () => closeModal(saveModal));
saveModal.addEventListener("click", (e) => { if (e.target === saveModal) closeModal(saveModal); });

// Modal exportar
btnExport.addEventListener("click", () => openModal(exportModal));
btnCloseExport.addEventListener("click", () => closeModal(exportModal));
btnCancelExport.addEventListener("click", () => closeModal(exportModal));
exportModal.addEventListener("click", (e) => { if (e.target === exportModal) closeModal(exportModal); });

btnExportExcel.addEventListener("click", () => { exportToCSV(); closeModal(exportModal); });
btnExportWord.addEventListener("click", () => { exportToWordDoc(); closeModal(exportModal); });

// init
(function init(){
  fechaInput.value = DEFAULT_START_DATE;
  horaInput.value = nowHHMM();

  productosWrap.innerHTML = "";
  addProductRow("", 1);

  render();
})();
