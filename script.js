
const $ = s => document.querySelector(s);

const AREAS = ["A", "B", "C", "D"];
const CAPACITY = 1000;

const seedItems = [
  {id:"1",name:"Kertas A4 80gsm",sku:"ATK-001",category:"ATK",block:"A01",qty:320,unit:"ream",date:"2026-12-20",note:"Kertas putih"},
  {id:"2",name:"Pulpen Gel Hitam",sku:"ATK-014",category:"ATK",block:"A01",qty:180,unit:"pcs",date:"2026-12-21",note:""},
  {id:"3",name:"Tinta Printer Epson",sku:"ELK-023",category:"Elektronik",block:"A02",qty:420,unit:"botol",date:"2026-12-19",note:""},
  {id:"4",name:"Map Plastik A4",sku:"ATK-031",category:"ATK",block:"A03",qty:700,unit:"pcs",date:"2026-12-18",note:""},
  {id:"5",name:"Kabel HDMI 2m",sku:"ELK-008",category:"Elektronik",block:"B01",qty:250,unit:"pcs",date:"2026-12-22",note:""},
  {id:"6",name:"Mouse Wireless",sku:"ELK-012",category:"Elektronik",block:"B02",qty:870,unit:"unit",date:"2026-12-21",note:""},
  {id:"7",name:"Buku Tulis",sku:"ATK-040",category:"ATK",block:"B03",qty:500,unit:"pcs",date:"2026-12-17",note:""},
  {id:"8",name:"Lakban Bening",sku:"PRL-006",category:"Perlengkapan",block:"C01",qty:960,unit:"roll",date:"2026-12-23",note:""},
  {id:"9",name:"Adaptor 12V",sku:"ELK-019",category:"Elektronik",block:"C02",qty:350,unit:"unit",date:"2026-12-20",note:""},
  {id:"10",name:"Kardus Packing M",sku:"PRL-022",category:"Perlengkapan",block:"D01",qty:600,unit:"pcs",date:"2026-12-16",note:""},
  {id:"11",name:"Bubble Wrap",sku:"PRL-025",category:"Perlengkapan",block:"D02",qty:200,unit:"roll",date:"2026-12-22",note:""},
  {id:"12",name:"Baterai AA",sku:"ELK-034",category:"Elektronik",block:"D08",qty:1000,unit:"pcs",date:"2026-12-15",note:""}
];

function loadData(key, fallback) {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return Array.isArray(data) ? data : fallback;
  } catch {
    return fallback;
  }
}

let items = loadData("warespace_items", seedItems);
let history = loadData("warespace_history", []);
let selectedBlock = null;

function save() {
  localStorage.setItem("warespace_items", JSON.stringify(items));
  localStorage.setItem("warespace_history", JSON.stringify(history));
}

function blocks() {
  return AREAS.flatMap(area =>
    [1,2,3,4,5,6,7,8,9,10,11,12].map(n => area + (n < 10 ? "0" : "") + n)
  );
}

function blockItems(code) {
  return items.filter(x => x.block === code);
}

function used(code) {
  return blockItems(code).reduce((sum,x) => sum + Number(x.qty), 0);
}

function status(code) {
  const amount = used(code);

  if (amount === 0) return "empty";
  if (amount >= CAPACITY) return "full";
  if (amount / CAPACITY >= 0.8) return "near";

  return "normal";
}

function pct(code) {
  return Math.min(100, Math.round(used(code) / CAPACITY * 100));
}

function fmt(value) {
  return Number(value).toLocaleString("id-ID");
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  }[c]));
}

function showToast(message) {
  const el = $("#toast");
  el.querySelector("span").textContent = message;
  el.classList.add("show");

  setTimeout(() => el.classList.remove("show"), 2500);
}

function logActivity(type, item, qty, from, to, label) {
  history.unshift({
    id: Date.now().toString(),
    type,
    label,
    name: item.name,
    sku: item.sku,
    qty,
    from,
    to,
    time: new Date().toISOString()
  });

  history = history.slice(0, 150);
  save();
}

function renderMap(target="#warehouseMap", mini=false) {
  const root = $(target);

  root.innerHTML = AREAS.map(area => {
    const codes = blocks().filter(c => c[0] === area);

    return `
      <div class="${mini ? "mini-area" : "area-column"}">
        <h4>${mini ? "BLOK" : "BLOK UTAMA"} ${area}</h4>
        <div class="${mini ? "mini-blocks" : "block-grid"}">
          ${codes.map(code => {
            const s = status(code);
            const amount = used(code);

            return `
              <button
                class="${mini ? "mini-block" : `warehouse-block status-${s}`}"
                data-block="${code}"
              >
                <b>${code}</b>
                ${mini ? "" : `
                  <small>${fmt(amount)} unit · ${pct(code)}%</small>
                  <div class="block-fill">
                    <i style="width:${pct(code)}%"></i>
                  </div>
                `}
              </button>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }).join("");

  root.querySelectorAll("[data-block]").forEach(button => {
    button.onclick = () => selectBlock(button.dataset.block);
  });

  if (!mini) applyFilters();
}

function renderStats() {
  const total = items.reduce((s,x) => s + Number(x.qty), 0);
  const codes = blocks();

  const counts = {
    normal:0,
    near:0,
    full:0,
    empty:0
  };

  codes.forEach(code => counts[status(code)]++);

  $("#statBlocks").textContent = codes.length;
  $("#statTypes").textContent = new Set(items.map(x => x.sku)).size;
  $("#statStock").textContent = fmt(total);
  $("#statFilled").textContent = codes.length - counts.empty;
  $("#emptySummary").textContent = counts.empty + " blok kosong";

  $("#legendNormal").textContent = counts.normal;
  $("#legendNear").textContent = counts.near;
  $("#legendFull").textContent = counts.full;
  $("#legendEmpty").textContent = counts.empty;

  const percent = Math.round(total / (codes.length * CAPACITY) * 100);

  $("#donutPercent").textContent = percent + "%";

  $("#donut").style.background =
    `conic-gradient(#20a56b 0% ${percent}%, #edf1f6 ${percent}% 100%)`;
}

function selectBlock(code) {
  selectedBlock = code;

  renderBlockDetail(code);

  document.querySelectorAll(".warehouse-block").forEach(b => {
    b.classList.toggle("selected", b.dataset.block === code);
  });
}

function renderBlockDetail(code) {
  const list = blockItems(code);
  const amount = used(code);
  const percent = pct(code);
  const s = status(code);

  const labels = {
    normal:"Terisi",
    near:"Hampir penuh",
    full:"Penuh",
    empty:"Kosong"
  };

  $("#selectedSummary").innerHTML = `
    <div class="detail-layout">
      <div>
        <h3>Blok ${code}</h3>
        <p>Area ${code[0]} · Rak ${code.slice(1)}</p>

        <div class="detail-metrics">
          <div class="metric">
            <small>Kapasitas</small>
            <b>${fmt(CAPACITY)} unit</b>
          </div>
          <div class="metric">
            <small>Stok saat ini</small>
            <b>${fmt(amount)} unit</b>
          </div>
          <div class="metric">
            <small>Penggunaan</small>
            <b>${percent}%</b>
          </div>
          <div class="metric">
            <small>Status</small>
            <b>${labels[s]}</b>
          </div>
        </div>

        <h4>Daftar Barang</h4>

        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>NAMA BARANG</th>
                <th>SKU</th>
                <th>KATEGORI</th>
                <th>STOK</th>
                <th>AKSI</th>
              </tr>
            </thead>
            <tbody>
              ${list.length ? list.map(x => `
                <tr>
                  <td>${escapeHTML(x.name)}</td>
                  <td>${escapeHTML(x.sku)}</td>
                  <td>${escapeHTML(x.category)}</td>
                  <td>${fmt(x.qty)} ${escapeHTML(x.unit)}</td>
                  <td>
                    <button onclick="editItem('${x.id}')">Edit</button>
                  </td>
                </tr>
              `).join("") : `
                <tr>
                  <td colspan="5">Belum ada barang.</td>
                </tr>
              `}
            </tbody>
          </table>
        </div>
      </div>

      <button class="primary-btn" onclick="openModal(null,'${code}')">
        + Tambah Barang
      </button>
    </div>
  `;

  document.querySelectorAll(".warehouse-block").forEach(b => {
    b.classList.toggle("selected", b.dataset.block === code);
  });
}

function applyFilters() {
  const area = $("#areaFilter").value;
  const state = $("#statusFilter").value;
  const query = $("#mapSearch").value.toLowerCase();

  document.querySelectorAll(".warehouse-block").forEach(b => {
    const code = b.dataset.block;
    const list = blockItems(code);

    const found =
      !query ||
      code.toLowerCase().includes(query) ||
      ("area " + code[0]).includes(query) ||
      list.some(x =>
        (x.name + " " + x.sku).toLowerCase().includes(query)
      );

    const visible =
      (area === "all" || code[0] === area) &&
      (state === "all" || status(code) === state) &&
      found;

    b.classList.toggle("filtered-out", !visible);
  });
}

function showPage(name) {
  document.querySelectorAll(".page").forEach(p => {
    p.classList.toggle("active", p.id === "page-" + name);
  });

  document.querySelectorAll(".nav-link").forEach(b => {
    b.classList.toggle("active", b.dataset.page === name);
  });

  const labels = {
    dashboard:"Dashboard",
    warehouse:"Peta Gudang",
    inventory:"Persediaan",
    activity:"Riwayat Aktivitas"
  };

  $("#pageCrumb").textContent = labels[name];

  $("#sidebar").classList.remove("open");
}

function openModal(id=null, defaultBlock=null) {
  const form = $("#stockForm");

  form.reset();

  $("#itemId").value = "";
  $("#itemDate").value = new Date().toISOString().slice(0,10);
  $("#formError").textContent = "";

  $("#itemBlock").innerHTML = blocks().map(code =>
    `<option value="${code}">${code}</option>`
  ).join("");

  if (id) {
    const item = items.find(x => x.id === id);
    if (!item) return;

    $("#itemId").value = item.id;
    $("#itemName").value = item.name;
    $("#itemSku").value = item.sku;
    $("#itemCategory").value = item.category;
    $("#itemBlock").value = item.block;
    $("#itemQty").value = item.qty;
    $("#itemUnit").value = item.unit;
    $("#itemDate").value = item.date;
    $("#itemNote").value = item.note || "";

    $("#modalTitle").textContent = "Edit Barang";
    $("#itemSku").disabled = true;
  } else {
    $("#modalTitle").textContent = "Tambah Barang";
    $("#itemSku").disabled = false;

    if (defaultBlock) {
      $("#itemBlock").value = defaultBlock;
    }
  }

  $("#modalBackdrop").classList.add("open");
}

function closeModal() {
  $("#modalBackdrop").classList.remove("open");
}

function submitStock(e) {
  e.preventDefault();

  const id = $("#itemId").value;
  const name = $("#itemName").value.trim();
  const sku = $("#itemSku").value.trim().toUpperCase();
  const category = $("#itemCategory").value;
  const block = $("#itemBlock").value;
  const qty = Number($("#itemQty").value);
  const unit = $("#itemUnit").value;
  const date = $("#itemDate").value;
  const note = $("#itemNote").value.trim();

  const error = $("#formError");
  error.textContent = "";

  if (!name || !sku || !Number.isInteger(qty) || qty <= 0) {
    error.textContent = "Isi semua data dengan benar.";
    return;
  }

  if (items.some(x => x.sku === sku && x.id !== id)) {
    error.textContent = "SKU sudah digunakan.";
    return;
  }

  const old = id ? items.find(x => x.id === id) : null;

  const otherStock = blockItems(block)
    .filter(x => x.id !== id)
    .reduce((s,x) => s + Number(x.qty), 0);

  if (otherStock + qty > CAPACITY) {
    error.textContent = "Kapasitas blok tidak mencukupi.";
    return;
  }

  const obj = {
    id: id || Date.now().toString(),
    name, sku, category, block, qty, unit, date, note
  };

  if (old) {
    items = items.map(x => x.id === id ? obj : x);

    logActivity(
      "edit", obj, Math.abs(qty - old.qty),
      old.block, block, "Perubahan stok"
    );

    if (old.block !== block) {
      logActivity(
        "move", obj, qty,
        old.block, block, "Pemindahan barang"
      );
    }
  } else {
    items.push(obj);

    logActivity(
      "in", obj, qty,
      "Supplier", block, "Barang masuk"
    );
  }

  save();
  closeModal();
  renderAll();

  showToast("Data berhasil disimpan.");
}

function editItem(id) {
  openModal(id);
}

function deleteItem(id) {
  const item = items.find(x => x.id === id);

  if (!item) return;

  if (!confirm("Hapus barang " + item.name + "?")) return;

  items = items.filter(x => x.id !== id);

  logActivity(
    "out", item, item.qty,
    item.block, "Dihapus", "Barang dihapus"
  );

  save();
  renderAll();

  showToast("Barang berhasil dihapus.");
}

function moveItem(id) {
  const item = items.find(x => x.id === id);
  if (!item) return;

  const destination = prompt(
    "Masukkan subblok tujuan (A01-D12):",
    item.block
  );

  if (!destination) return;

  const code = destination.trim().toUpperCase();

  if (!blocks().includes(code)) {
    alert("Kode blok tidak valid.");
    return;
  }

  if (code === item.block) return;

  if (used(code) + item.qty > CAPACITY) {
    alert("Kapasitas blok tujuan tidak cukup.");
    return;
  }

  const from = item.block;
  item.block = code;

  logActivity(
    "move", item, item.qty,
    from, code, "Pemindahan barang"
  );

  save();
  renderAll();
  showToast("Barang berhasil dipindahkan.");
}

function renderInventory() {
  const query = $("#inventorySearch").value.toLowerCase();

  const filtered = items.filter(x =>
    (x.name + x.sku + x.block).toLowerCase().includes(query)
  );

  $("#inventoryCount").textContent = filtered.length + " barang";

  $("#inventoryBody").innerHTML = filtered.map(x => `
    <tr>
      <td>${escapeHTML(x.name)}</td>
      <td>${escapeHTML(x.sku)}</td>
      <td>${escapeHTML(x.category)}</td>
      <td>${x.block}</td>
      <td>${fmt(x.qty)} ${escapeHTML(x.unit)}</td>
      <td>${escapeHTML(x.date || "-")}</td>
      <td>
        <button onclick="editItem('${x.id}')">Edit</button>
        <button onclick="deleteItem('${x.id}')">Hapus</button>
        <button onclick="moveItem('${x.id}')">Pindah</button>
      </td>
    </tr>
  `).join("");
}

function renderActivities() {
  const query = $("#activitySearch").value.toLowerCase();

  const filtered = history.filter(h =>
    (h.label + h.name + h.sku + h.from + h.to)
      .toLowerCase().includes(query)
  );

  $("#activityBody").innerHTML = filtered.map(h => `
    <tr>
      <td>${escapeHTML(h.label)}</td>
      <td>${escapeHTML(h.name)}</td>
      <td>${fmt(h.qty)}</td>
      <td>${escapeHTML(h.from)} → ${escapeHTML(h.to)}</td>
      <td>${new Date(h.time).toLocaleString("id-ID")}</td>
    </tr>
  `).join("");
}

function renderRecent() {
  $("#dashboardActivity").innerHTML = history.slice(0,4).map(h => `
    <div class="activity-row">
      <div class="activity-info">
        <b>${escapeHTML(h.label)} · ${escapeHTML(h.name)}</b>
        <small>${escapeHTML(h.sku)}</small>
      </div>
      <div class="activity-qty">
        ${fmt(h.qty)}
      </div>
    </div>
  `).join("");
}

function exportCSV() {
  const rows = [
    ["Aktivitas","Barang","SKU","Jumlah","Dari","Ke","Waktu"],
    ...history.map(h => [
      h.label,h.name,h.sku,h.qty,h.from,h.to,h.time
    ])
  ];

  const csv = rows.map(row =>
    row.map(v => `"${String(v).replace(/"/g,'""')}"`).join(",")
  ).join("\n");

  const blob = new Blob(["\ufeff" + csv], {
    type:"text/csv;charset=utf-8"
  });

  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "riwayat-warehouse.csv";
  a.click();

  URL.revokeObjectURL(a.href);
}

function renderAll() {
  renderStats();
  renderMap();
  renderMap("#miniMap", true);
  renderInventory();
  renderActivities();
  renderRecent();

  if (selectedBlock) {
    renderBlockDetail(selectedBlock);
  }

  if (window.lucide) {
    lucide.createIcons();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  $("#todayLabel").textContent =
    new Date().toLocaleDateString("id-ID", {
      weekday:"short",
      day:"numeric",
      month:"short",
      year:"numeric"
    });

  document.querySelectorAll(".nav-link").forEach(button => {
    button.onclick = () => showPage(button.dataset.page);
  });

  $("#menuToggle").onclick = () => {
    $("#sidebar").classList.toggle("open");
  };

  document.addEventListener("click", e => {
    const sidebar = $("#sidebar");
    const menuToggle = $("#menuToggle");

    if (
      window.innerWidth <= 720 &&
      sidebar.classList.contains("open") &&
      !sidebar.contains(e.target) &&
      !menuToggle.contains(e.target)
    ) {
      sidebar.classList.remove("open");
    }
  });

  $("#quickAdd").onclick = () => openModal();
  $("#mapAdd").onclick = () => openModal(null, selectedBlock);
  $("#inventoryAdd").onclick = () => openModal();

  $("#modalClose").onclick = closeModal;
  $("#cancelModal").onclick = closeModal;

  $("#stockForm").onsubmit = submitStock;

  $("#modalBackdrop").onclick = e => {
    if (e.target.id === "modalBackdrop") closeModal();
  };

  $("#mapSearch").oninput = applyFilters;
  $("#areaFilter").onchange = applyFilters;
  $("#statusFilter").onchange = applyFilters;

  $("#inventorySearch").oninput = renderInventory;
  $("#activitySearch").oninput = renderActivities;

  $("#exportActivity").onclick = exportCSV;

  document.addEventListener("keydown", e => {
    if (e.key === "Escape") closeModal();
  });

  renderAll();
});
