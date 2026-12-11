const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

const toBn = (value) =>
  String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);

const formatPrice = (n) => toBn(n.toLocaleString("en-IN")) + "৳";

const PRODUCTS = [
  {
    id: 1,
    name: "প্রিমিয়াম ওভারসাইজ টি-শার্ট",
    category: "tops",
    categoryLabel: "টপস",
    emoji: "👕",
    price: 1290,
    oldPrice: 1690,
    rating: 4.8,
    reviews: 324,
    badge: "সেল চলছে",
    glow: "rgba(124, 92, 255, 0.3)",
  },
  {
    id: 2,
    name: "ক্লাসিক ডেনিম জ্যাকেট",
    category: "outer",
    categoryLabel: "আউটার",
    emoji: "🧥",
    price: 3490,
    oldPrice: null,
    rating: 4.9,
    reviews: 187,
    badge: "নতুন",
    glow: "rgba(56, 132, 255, 0.3)",
  },
  {
    id: 3,
    name: "স্লিম ফিট চিনো প্যান্ট",
    category: "bottoms",
    categoryLabel: "বটমস",
    emoji: "👖",
    price: 2190,
    oldPrice: 2590,
    rating: 4.6,
    reviews: 256,
    badge: null,
    glow: "rgba(34, 197, 94, 0.28)",
  },
  {
    id: 4,
    name: "উইন্টার ফ্লিস হুডি",
    category: "tops",
    categoryLabel: "টপস",
    emoji: "🧣",
    price: 2750,
    oldPrice: null,
    rating: 4.7,
    reviews: 412,
    badge: "হট 🔥",
    glow: "rgba(255, 92, 157, 0.3)",
  },
  {
    id: 5,
    name: "ফ্লোরাল সামার ড্রেস",
    category: "dress",
    categoryLabel: "ড্রেস",
    emoji: "👗",
    price: 2990,
    oldPrice: 3590,
    rating: 4.8,
    reviews: 198,
    badge: "সেল চলছে",
    glow: "rgba(251, 191, 36, 0.28)",
  },
  {
    id: 6,
    name: "লেদার বোম্বার জ্যাকেট",
    category: "outer",
    categoryLabel: "আউটার",
    emoji: "🥼",
    price: 5490,
    oldPrice: null,
    rating: 5.0,
    reviews: 96,
    badge: "প্রিমিয়াম",
    glow: "rgba(124, 92, 255, 0.3)",
  },
  {
    id: 7,
    name: "কমফোর্ট জোগার প্যান্ট",
    category: "bottoms",
    categoryLabel: "বটমস",
    emoji: "🩳",
    price: 1590,
    oldPrice: 1990,
    rating: 4.5,
    reviews: 271,
    badge: null,
    glow: "rgba(56, 132, 255, 0.28)",
  },
  {
    id: 8,
    name: "এম্ব্রয়ডারি কুর্তি",
    category: "dress",
    categoryLabel: "ড্রেস",
    emoji: "🧵",
    price: 3290,
    oldPrice: null,
    rating: 4.9,
    reviews: 143,
    badge: "নতুন",
    glow: "rgba(255, 92, 157, 0.28)",
  },
];

const starString = (rating) => {
  const full = Math.round(rating);
  return "★".repeat(full) + "☆".repeat(5 - full);
};

const grid = document.getElementById("productGrid");
const chipsWrap = document.getElementById("filterChips");
const cartBtn = document.getElementById("cartBtn");
const cartDrawer = document.getElementById("cartDrawer");
const cartOverlay = document.getElementById("cartOverlay");
const cartClose = document.getElementById("cartClose");
const cartItemsEl = document.getElementById("cartItems");
const cartEmptyEl = document.getElementById("cartEmpty");
const cartFootEl = document.getElementById("cartFoot");
const cartTotalEl = document.getElementById("cartTotal");
const cartCountEl = document.getElementById("cartCount");
const toastEl = document.getElementById("toast");
const checkoutBtn = document.getElementById("checkoutBtn");

let cart = {};
try {
  cart = JSON.parse(localStorage.getItem("threadlab-cart") || "{}");
} catch {
  cart = {};
}

let activeFilter = "all";

function saveCart() {
  localStorage.setItem("threadlab-cart", JSON.stringify(cart));
}

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toastEl.classList.remove("show"), 2200);
}

function createCard(product) {
  const card = document.createElement("article");
  card.className = "product-card";

  const badge = product.badge
    ? `<span class="card-badge ${product.badge === "নতুন" ? "new" : ""}">${product.badge}</span>`
    : "";

  const oldPrice = product.oldPrice
    ? `<small>${formatPrice(product.oldPrice)}</small>`
    : "";

  card.innerHTML = `
    ${badge}
    <div class="card-visual" style="--glow:${product.glow}">
      <span class="card-emoji">${product.emoji}</span>
    </div>
    <div class="card-info">
      <span class="card-category">${product.categoryLabel}</span>
      <h3>${product.name}</h3>
      <div class="card-rating">${starString(product.rating)} <span>${toBn(product.rating)} (${toBn(product.reviews)} রিভিউ)</span></div>
      <div class="card-bottom">
        <div class="card-price">${formatPrice(product.price)}${oldPrice}</div>
        <button class="add-btn" data-id="${product.id}">কার্টে দিন</button>
      </div>
    </div>
  `;

  attachTilt(card);
  return card;
}

function attachTilt(card) {
  const visual = card.querySelector(".card-visual");
  const info = card.querySelector(".card-info");

  card.addEventListener("mousemove", (e) => {
    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    card.style.transform = `perspective(900px) rotateY(${x * 14}deg) rotateX(${-y * 14}deg)`;
    visual.style.transform = "translateZ(55px)";
    info.style.transform = "translateZ(30px)";
  });

  card.addEventListener("mouseleave", () => {
    card.style.transform = "perspective(900px) rotateY(0) rotateX(0)";
    visual.style.transform = "translateZ(40px)";
    info.style.transform = "translateZ(25px)";
  });
}

function renderProducts() {
  grid.innerHTML = "";
  const list =
    activeFilter === "all"
      ? PRODUCTS
      : PRODUCTS.filter((p) => p.category === activeFilter);

  list.forEach((product, i) => {
    const card = createCard(product);
    card.style.opacity = "0";
    grid.appendChild(card);
    setTimeout(() => {
      card.style.transition = "opacity 0.5s ease";
      card.style.opacity = "1";
    }, 60 * i);
  });
}

chipsWrap.addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  chipsWrap.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
  chip.classList.add("active");
  activeFilter = chip.dataset.filter;
  renderProducts();
});

grid.addEventListener("click", (e) => {
  const btn = e.target.closest(".add-btn");
  if (!btn) return;
  const id = Number(btn.dataset.id);
  cart[id] = (cart[id] || 0) + 1;
  saveCart();
  renderCart();
  const product = PRODUCTS.find((p) => p.id === id);
  showToast(`✅ "${product.name}" কার্টে যোগ হয়েছে`);
  btn.textContent = "যোগ হয়েছে ✓";
  setTimeout(() => (btn.textContent = "কার্টে দিন"), 1200);
});

function renderCart() {
  const ids = Object.keys(cart);
  cartItemsEl.innerHTML = "";
  const count = ids.reduce((sum, id) => sum + cart[id], 0);
  cartCountEl.textContent = toBn(count);

  if (ids.length === 0) {
    cartEmptyEl.classList.add("show");
    cartFootEl.style.display = "none";
    return;
  }

  cartEmptyEl.classList.remove("show");
  cartFootEl.style.display = "block";

  let total = 0;
  ids.forEach((id) => {
    const product = PRODUCTS.find((p) => p.id === Number(id));
    const qty = cart[id];
    total += product.price * qty;

    const item = document.createElement("div");
    item.className = "cart-item";
    item.innerHTML = `
      <div class="cart-item-emoji">${product.emoji}</div>
      <div class="cart-item-info">
        <h4>${product.name}</h4>
        <div class="item-price">${formatPrice(product.price)}</div>
        <div class="qty-controls">
          <button class="qty-btn" data-id="${id}" data-delta="-1">−</button>
          <span class="qty-num">${toBn(qty)}</span>
          <button class="qty-btn" data-id="${id}" data-delta="1">+</button>
        </div>
      </div>
      <button class="item-remove" data-id="${id}" aria-label="মুছে ফেলুন">🗑️</button>
    `;
    cartItemsEl.appendChild(item);
  });

  cartTotalEl.textContent = formatPrice(total);
}

cartItemsEl.addEventListener("click", (e) => {
  const qtyBtn = e.target.closest(".qty-btn");
  const removeBtn = e.target.closest(".item-remove");
  if (qtyBtn) {
    const id = qtyBtn.dataset.id;
    cart[id] = (cart[id] || 0) + Number(qtyBtn.dataset.delta);
    if (cart[id] <= 0) delete cart[id];
    saveCart();
    renderCart();
  } else if (removeBtn) {
    delete cart[removeBtn.dataset.id];
    saveCart();
    renderCart();
    showToast("প্রোডাক্টটি কার্ট থেকে মুছে ফেলা হয়েছে");
  }
});

const openCart = () => {
  cartDrawer.classList.add("open");
  cartOverlay.classList.add("open");
  document.body.style.overflow = "hidden";
};

const closeCart = () => {
  cartDrawer.classList.remove("open");
  cartOverlay.classList.remove("open");
  document.body.style.overflow = "";
};

cartBtn.addEventListener("click", () => {
  openCart();
  cartBtn.animate(
    [{ transform: "scale(1)" }, { transform: "scale(1.2)" }, { transform: "scale(1)" }],
    { duration: 300, easing: "ease-out" }
  );
});
cartClose.addEventListener("click", closeCart);
cartOverlay.addEventListener("click", closeCart);
document.getElementById("emptyShopBtn").addEventListener("click", closeCart);

checkoutBtn.addEventListener("click", () => {
  showToast("🎉 ধন্যবাদ! এটি একটি ডেমো — চেকআউট শীঘ্রই আসছে");
});

const navbar = document.getElementById("navbar");
window.addEventListener("scroll", () => {
  navbar.classList.toggle("scrolled", window.scrollY > 40);
});

const hamburger = document.getElementById("hamburger");
const navLinks = document.getElementById("navLinks");

hamburger.addEventListener("click", () => {
  hamburger.classList.toggle("open");
  navLinks.classList.toggle("open");
});

navLinks.addEventListener("click", (e) => {
  if (e.target.tagName === "A") {
    hamburger.classList.remove("open");
    navLinks.classList.remove("open");
  }
});

const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.15 }
);

document.querySelectorAll(".reveal").forEach((el) => revealObserver.observe(el));

const animateCounters = () => {
  document.querySelectorAll("[data-count]").forEach((el) => {
    const target = Number(el.dataset.count);
    const suffix = target === 15 ? " হাজার+" : target === 98 ? "%" : "+";
    const duration = 1400;
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = toBn(Math.round(target * eased)) + suffix;
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
};

const heroObserver = new IntersectionObserver(
  (entries) => {
    if (entries[0].isIntersecting) {
      animateCounters();
      heroObserver.disconnect();
    }
  },
  { threshold: 0.3 }
);

heroObserver.observe(document.querySelector(".hero-stats"));

renderProducts();
renderCart();
