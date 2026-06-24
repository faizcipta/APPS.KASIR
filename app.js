const defaultProducts = [
  { id: "kopi", name: "Kopi Hitam", price: 12000 },
  { id: "teh", name: "Teh Manis", price: 8000 },
  { id: "nasi-goreng", name: "Nasi Goreng", price: 22000 },
  { id: "mie-goreng", name: "Mie Goreng", price: 20000 },
  { id: "roti", name: "Roti Bakar", price: 15000 },
  { id: "air", name: "Air Mineral", price: 5000 },
  { id: "jus", name: "Jus Jeruk", price: 14000 },
  { id: "ayam", name: "Ayam Geprek", price: 25000 },
];

const productGrid = document.querySelector("#productGrid");
const cartList = document.querySelector("#cartList");
const historyList = document.querySelector("#historyList");
const searchInput = document.querySelector("#searchInput");
const discountInput = document.querySelector("#discountInput");
const paymentInput = document.querySelector("#paymentInput");
const subtotalEl = document.querySelector("#subtotal");
const totalEl = document.querySelector("#total");
const changeEl = document.querySelector("#change");
const todaySalesEl = document.querySelector("#todaySales");
const payButton = document.querySelector("#payButton");
const receiptDialog = document.querySelector("#receiptDialog");
const receiptContent = document.querySelector("#receiptContent");

let products = load("pos-products", defaultProducts);
let cart = load("pos-cart", []);
let transactions = load("pos-transactions", []);

function rupiah(value) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function getSubtotal() {
  return cart.reduce((sum, item) => sum + item.price * item.qty, 0);
}

function getDiscount() {
  return Math.max(Number(discountInput.value) || 0, 0);
}

function getPayment() {
  return Math.max(Number(paymentInput.value) || 0, 0);
}

function getTotal() {
  return Math.max(getSubtotal() - getDiscount(), 0);
}

function addToCart(product) {
  const current = cart.find((item) => item.id === product.id);
  if (current) {
    current.qty += 1;
  } else {
    cart.push({ ...product, qty: 1 });
  }
  save("pos-cart", cart);
  render();
}

function updateQty(productId, step) {
  const current = cart.find((item) => item.id === productId);
  if (!current) return;
  current.qty += step;
  if (current.qty <= 0) {
    cart = cart.filter((item) => item.id !== productId);
  }
  save("pos-cart", cart);
  render();
}

function renderProducts() {
  const keyword = searchInput.value.trim().toLowerCase();
  const filtered = products.filter((product) => product.name.toLowerCase().includes(keyword));

  productGrid.innerHTML = filtered
    .map(
      (product) => `
        <button class="product-card" data-product="${product.id}">
          <strong>${product.name}</strong>
          <span>${rupiah(product.price)}</span>
        </button>
      `,
    )
    .join("");

  productGrid.querySelectorAll("[data-product]").forEach((button) => {
    button.addEventListener("click", () => {
      const product = products.find((item) => item.id === button.dataset.product);
      addToCart(product);
    });
  });
}

function renderCart() {
  if (!cart.length) {
    cartList.innerHTML = '<div class="cart-empty">Pilih produk untuk mulai transaksi.</div>';
  } else {
    cartList.innerHTML = cart
      .map(
        (item) => `
          <article class="cart-item">
            <div class="cart-item-main">
              <div>
                <strong>${item.name}</strong>
                <p>${rupiah(item.price)} x ${item.qty}</p>
              </div>
              <strong>${rupiah(item.price * item.qty)}</strong>
            </div>
            <div class="qty-controls">
              <button class="icon-button" data-minus="${item.id}" title="Kurangi">&minus;</button>
              <span>${item.qty}</span>
              <button class="icon-button" data-plus="${item.id}" title="Tambah">+</button>
              <button class="icon-button remove-button" data-remove="${item.id}" title="Hapus">&times;</button>
            </div>
          </article>
        `,
      )
      .join("");
  }

  cartList.querySelectorAll("[data-minus]").forEach((button) => {
    button.addEventListener("click", () => updateQty(button.dataset.minus, -1));
  });
  cartList.querySelectorAll("[data-plus]").forEach((button) => {
    button.addEventListener("click", () => updateQty(button.dataset.plus, 1));
  });
  cartList.querySelectorAll("[data-remove]").forEach((button) => {
    button.addEventListener("click", () => {
      cart = cart.filter((item) => item.id !== button.dataset.remove);
      save("pos-cart", cart);
      render();
    });
  });
}

function renderSummary() {
  const subtotal = getSubtotal();
  const total = getTotal();
  const payment = getPayment();

  subtotalEl.textContent = rupiah(subtotal);
  totalEl.textContent = rupiah(total);
  changeEl.textContent = rupiah(Math.max(payment - total, 0));
  payButton.disabled = !cart.length || payment < total;
}

function renderHistory() {
  const today = new Date().toISOString().slice(0, 10);
  const todaySales = transactions
    .filter((trx) => trx.date.startsWith(today))
    .reduce((sum, trx) => sum + trx.total, 0);

  todaySalesEl.textContent = rupiah(todaySales);

  if (!transactions.length) {
    historyList.innerHTML = '<div class="history-empty">Belum ada transaksi.</div>';
    return;
  }

  historyList.innerHTML = transactions
    .slice(0, 8)
    .map(
      (trx) => `
        <article class="history-item">
          <div class="history-item-main">
            <div>
              <strong>${trx.code}</strong>
              <p>${new Date(trx.date).toLocaleString("id-ID")}</p>
            </div>
            <strong>${rupiah(trx.total)}</strong>
          </div>
          <ul>
            ${trx.items.map((item) => `<li>${item.name} x ${item.qty}</li>`).join("")}
          </ul>
        </article>
      `,
    )
    .join("");
}

function createReceipt(transaction) {
  receiptContent.innerHTML = `
    <div class="receipt-line"><span>No. Transaksi</span><strong>${transaction.code}</strong></div>
    <div class="receipt-line"><span>Tanggal</span><strong>${new Date(transaction.date).toLocaleString("id-ID")}</strong></div>
    ${transaction.items
      .map(
        (item) => `
          <div class="receipt-line">
            <span>${item.name} x ${item.qty}</span>
            <strong>${rupiah(item.price * item.qty)}</strong>
          </div>
        `,
      )
      .join("")}
    <div class="receipt-line"><span>Subtotal</span><strong>${rupiah(transaction.subtotal)}</strong></div>
    <div class="receipt-line"><span>Diskon</span><strong>${rupiah(transaction.discount)}</strong></div>
    <div class="receipt-line"><span>Total</span><strong>${rupiah(transaction.total)}</strong></div>
    <div class="receipt-line"><span>Bayar</span><strong>${rupiah(transaction.payment)}</strong></div>
    <div class="receipt-line"><span>Kembalian</span><strong>${rupiah(transaction.change)}</strong></div>
  `;
}

function completePayment() {
  const total = getTotal();
  const payment = getPayment();
  if (!cart.length || payment < total) return;

  const transaction = {
    code: `TRX-${Date.now().toString().slice(-6)}`,
    date: new Date().toISOString(),
    items: cart.map((item) => ({ ...item })),
    subtotal: getSubtotal(),
    discount: getDiscount(),
    total,
    payment,
    change: payment - total,
  };

  transactions = [transaction, ...transactions];
  cart = [];
  discountInput.value = 0;
  paymentInput.value = 0;

  save("pos-transactions", transactions);
  save("pos-cart", cart);
  createReceipt(transaction);
  receiptDialog.showModal();
  render();
}

function render() {
  renderProducts();
  renderCart();
  renderSummary();
  renderHistory();
}

searchInput.addEventListener("input", renderProducts);
discountInput.addEventListener("input", renderSummary);
paymentInput.addEventListener("input", renderSummary);

document.querySelector("#clearCart").addEventListener("click", () => {
  cart = [];
  save("pos-cart", cart);
  render();
});

document.querySelector("#clearHistory").addEventListener("click", () => {
  transactions = [];
  save("pos-transactions", transactions);
  render();
});

document.querySelector("#resetProducts").addEventListener("click", () => {
  products = defaultProducts;
  save("pos-products", products);
  render();
});

document.querySelector("#closeReceipt").addEventListener("click", () => receiptDialog.close());
document.querySelector("#printReceipt").addEventListener("click", () => window.print());
payButton.addEventListener("click", completePayment);

render();
