"use strict";

const DATA_URL = "data/products.json";

const catalogStatus = document.querySelector("#catalog-status");
const produkGrid = document.querySelector("#produk-dinamis");
const produkRingkasan = document.querySelector("#produk-ringkasan");
const produkUnggulan = document.querySelector("#produk-unggulan");
const tombolFilter = document.querySelectorAll("[data-filter]");

let products = [];
let activeCategory = "Semua";
let isLoaded = false;

function setStatus(state, message) {
  catalogStatus.className = "catalog-status";
  if (state) catalogStatus.classList.add(state);
  catalogStatus.textContent = message;
}

function formatRupiah(nilai) {
  const angka = Number(nilai);
  if (!Number.isFinite(angka)) return "Rp 0";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(angka).replace(/\u00a0/g, " ");
}

function hitungHargaAkhir(harga, diskonPersen = 0) {
  const persen = Math.min(Math.max(Number(diskonPersen) || 0, 0), 100);
  return Math.round(harga - (harga * persen) / 100);
}

function statusStok(stok) {
  if (stok <= 0) return { label: "Habis", className: "empty" };
  if (stok <= 5) return { label: "Stok terbatas", className: "warning" };
  return { label: "Tersedia", className: "" };
}

function validateProducts(data) {
  if (!Array.isArray(data)) {
    throw new Error("Format JSON harus berupa Array of Objects.");
  }
  data.forEach((item, index) => {
    const valid =
      item !== null && typeof item === "object" && !Array.isArray(item) &&
      (typeof item.id === "number" || typeof item.id === "string") &&
      typeof item.nama === "string" && item.nama.trim() !== "" &&
      typeof item.kategori === "string" && item.kategori.trim() !== "" &&
      Number.isFinite(item.harga) &&
      Number.isFinite(item.stok);
    if (!valid) {
      throw new Error(`Data produk ke-${index + 1} tidak lengkap atau salah tipe.`);
    }
  });
  return data;
}

function createProductCard(product) {
  const card = document.createElement("article");
  card.classList.add("product-card");
  card.dataset.productId = product.id;

  if (product.gambar) {
    const figure = document.createElement("figure");
    figure.classList.add("product-photo-figure");

    const img = document.createElement("img");
    img.classList.add("product-photo");
    img.src = product.gambar;
    img.alt = `Foto ${product.nama}`;
    img.width = 640;
    img.height = 480;
    img.loading = "lazy";

    figure.append(img);
    card.append(figure);
  }

  const title = document.createElement("h3");
  title.textContent = product.nama;
  card.append(title);

  if (product.isUnggulan) {
    const badge = document.createElement("span");
    badge.classList.add("badge-unggulan");
    badge.textContent = "Unggulan";
    card.append(badge);
  }

  const category = document.createElement("p");
  category.classList.add("category-note");
  category.textContent = `${product.kategori} · ${product.deskripsi ?? ""}`;

  const hargaAkhir = hitungHargaAkhir(product.harga, product.diskonPersen);
  const price = document.createElement("p");
  price.classList.add("price");

  if (hargaAkhir < product.harga) {
    const oldPrice = document.createElement("s");
    oldPrice.classList.add("price-old");
    oldPrice.textContent = formatRupiah(product.harga);

    const promoPrice = document.createElement("span");
    promoPrice.classList.add("price-promo");
    promoPrice.textContent = formatRupiah(hargaAkhir);

    const tag = document.createElement("span");
    tag.classList.add("discount-tag");
    tag.textContent = `-${product.diskonPersen}%`;

    price.append(oldPrice, " ", promoPrice, " ", tag);
  } else {
    price.textContent = formatRupiah(product.harga);
  }

  const info = statusStok(product.stok);
  const stock = document.createElement("span");
  stock.classList.add("stock-badge");
  if (info.className) stock.classList.add(info.className);
  stock.textContent = info.label;

  card.append(category, price, stock);
  return card;
}

function updateFeaturedSummary(items) {
  const nama = items.filter((item) => item.isUnggulan === true).map((item) => item.nama);
  produkUnggulan.textContent = nama.length === 0
    ? "Belum ada produk unggulan."
    : `Produk Unggulan: ${nama.join(", ")}`;
}

function renderProducts(items) {
  produkGrid.replaceChildren();

  if (items.length === 0) {
    const empty = document.createElement("p");
    empty.classList.add("empty-state");
    empty.textContent = products.length === 0
      ? "Belum ada data produk yang tersedia."
      : `Belum ada produk pada kategori ${activeCategory}.`;
    produkGrid.append(empty);
    produkRingkasan.textContent = "0 produk ditemukan.";
    return;
  }

  items.forEach((product) => produkGrid.append(createProductCard(product)));
  produkRingkasan.textContent = `${items.length} produk ditampilkan.`;
}

function applyFilter(category) {
  activeCategory = category;
  if (!isLoaded) return;

  const filtered = category === "Semua"
    ? products
    : products.filter((product) => product.kategori === category);

  renderProducts(filtered);

  if (products.length === 0) {
    setStatus("empty", "Request berhasil, tetapi data produk kosong.");
  } else if (filtered.length === 0) {
    setStatus("empty", `Belum ada produk pada kategori ${category}.`);
  } else {
    setStatus("success", `${filtered.length} dari ${products.length} produk berhasil dimuat.`);
  }
}

tombolFilter.forEach((button) => {
  button.addEventListener("click", (event) => {
    tombolFilter.forEach((item) => {
      item.classList.remove("is-active");
      item.setAttribute("aria-pressed", "false");
    });
    event.currentTarget.classList.add("is-active");
    event.currentTarget.setAttribute("aria-pressed", "true");
    applyFilter(event.currentTarget.dataset.filter ?? "Semua");
  });
});

async function loadProducts() {
  isLoaded = false;
  produkGrid.setAttribute("aria-busy", "true");
  setStatus("loading", "Memuat data katalog...");
  produkRingkasan.textContent = "Menunggu data produk.";
  produkUnggulan.textContent = "Produk unggulan akan muncul setelah data dimuat.";

  try {
    const response = await fetch(DATA_URL);

    if (!response.ok) {
      throw new Error(`HTTP status ${response.status}`);
    }

    products = validateProducts(await response.json());
    isLoaded = true;

    updateFeaturedSummary(products);
    applyFilter(activeCategory);
  } catch (error) {
    console.error("Gagal memuat produk:", error);
    products = [];
    isLoaded = false;
    produkGrid.replaceChildren();
    produkRingkasan.textContent = "Data produk gagal dimuat.";
    produkUnggulan.textContent = "Produk unggulan tidak dapat dimuat.";
    setStatus("error", `Gagal memuat produk: ${error.message}`);
  } finally {
    produkGrid.setAttribute("aria-busy", "false");
  }
}

loadProducts();