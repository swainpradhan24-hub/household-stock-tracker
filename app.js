// Household Stock Tracker - Vanilla JS + localStorage

const STORAGE_KEY = 'household-stock-v1';
const PURCHASES_KEY = 'household-purchases-v1';

// Distinct accent colors for category options in AgentRelay
const CATEGORY_COLORS = [
  '#46bfa6',
  '#a689ff',
  '#fc995c',
  '#f472b6',
  '#60a5fa',
  '#facc15'
];

// App state
let items = loadItems();
let purchases = loadPurchases();
let activeTab = 'stock';
let selectedCategory = 'all';

// DOM elements
const summaryText = document.getElementById('summary-text');
const addBtn = document.getElementById('add-btn');
const menuToggleBtn = document.getElementById('menu-toggle-btn');
const menuCloseBtn = document.getElementById('menu-close-btn');
const menuBackdrop = document.getElementById('menu-backdrop');
const navDrawer = document.getElementById('nav-drawer');
const branchedMenuHost = document.getElementById('branched-menu-host');
const currentViewLabel = document.getElementById('current-view-label');
const shoppingBadge = document.getElementById('shopping-badge');
const stockView = document.getElementById('stock-view');
const shoppingView = document.getElementById('shopping-view');
const spendView = document.getElementById('spend-view');
const categoryRelayEl = document.getElementById('category-relay');
const stockMeterEl = document.getElementById('stock-meter');
const spendMeterEl = document.getElementById('spend-meter');
const sideSpendCard = document.getElementById('side-spend-card');
const sideSpendMonth = document.getElementById('side-spend-month');
const sideSpendTotal = document.getElementById('side-spend-total');
const sideSpendMeta = document.getElementById('side-spend-meta');
const stockList = document.getElementById('stock-list');
const stockEmpty = document.getElementById('stock-empty');
const shoppingList = document.getElementById('shopping-list');
const shoppingEmpty = document.getElementById('shopping-empty');
const spendMonthLabel = document.getElementById('spend-month-label');
const spendMonthTotal = document.getElementById('spend-month-total');
const spendMonthCount = document.getElementById('spend-month-count');
const spendList = document.getElementById('spend-list');
const spendEmpty = document.getElementById('spend-empty');
const earlierMonthsSection = document.getElementById('earlier-months-section');
const earlierMonthsList = document.getElementById('earlier-months-list');
const shareBtn = document.getElementById('share-btn');
const importInput = document.getElementById('import-input');
const statusToast = document.getElementById('status-toast');

let toastTimer = null;
let branchedMenu = null;
let categoryRelay = null;
let stockMeter = null;
let spendMeter = null;
let menuOpen = false;

// Add / Edit dialog elements
const itemDialog = document.getElementById('item-dialog');
const itemForm = document.getElementById('item-form');
const dialogTitle = document.getElementById('dialog-title');
const itemIdInput = document.getElementById('item-id');
const itemNameInput = document.getElementById('item-name');
const itemCategoryInput = document.getElementById('item-category');
const itemQuantityInput = document.getElementById('item-quantity');
const itemUnitInput = document.getElementById('item-unit');
const itemMinInput = document.getElementById('item-min');
const itemExpiryInput = document.getElementById('item-expiry');
const itemCancelBtn = document.getElementById('item-cancel-btn');

// Restock (quantity bought) dialog elements
const buyDialog = document.getElementById('buy-dialog');
const buyForm = document.getElementById('buy-form');
const buyLabel = document.getElementById('buy-label');
const buyItemIdInput = document.getElementById('buy-item-id');
const buyQuantityInput = document.getElementById('buy-quantity');
const buyPriceInput = document.getElementById('buy-price');
const buyCancelBtn = document.getElementById('buy-cancel-btn');

// --- Storage helpers ---

function loadItems() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveItems() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function loadPurchases() {
  try {
    const raw = localStorage.getItem(PURCHASES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function savePurchases() {
  localStorage.setItem(PURCHASES_KEY, JSON.stringify(purchases));
}

// --- Data helpers ---

function isLowStock(item) {
  return item.quantity <= item.minLevel;
}

// Parse a YYYY-MM-DD string as a local calendar date (avoids timezone shifts)
function parseLocalDate(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

// Return 'expired' after the date, 'soon' within 7 days, 'ok' if later, or null if unset
function getExpiryStatus(expiryDate) {
  const target = parseLocalDate(expiryDate);
  if (!target) return null;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return 'expired';
  if (diffDays <= 7) return 'soon';
  return 'ok';
}

function renderExpiryTag(item) {
  const status = getExpiryStatus(item.expiryDate);
  if (status === 'expired') return '<span class="expiry-tag is-expired">Expired</span>';
  if (status === 'soon') return '<span class="expiry-tag is-soon">Expiring soon</span>';
  return '';
}

// Avoid floating-point artifacts like 0.30000000000000004
function cleanNumber(value) {
  return Math.round(value * 100) / 100;
}

// Local calendar date in YYYY-MM-DD format
function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatMonthLabel(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

function formatRupees(amount) {
  return `₹${cleanNumber(amount).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function showToast(message) {
  statusToast.textContent = message;
  statusToast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    statusToast.hidden = true;
  }, 2500);
}

// Format quantity + unit so "1 packs" displays as "1 pack"
function formatQty(quantity, unit) {
  const cleanUnit = unit.trim();
  if (quantity !== 1) return `${quantity} ${cleanUnit}`;

  const lower = cleanUnit.toLowerCase();
  const singularMap = {
    pcs: 'pc',
    boxes: 'box',
    loaves: 'loaf',
    pouches: 'pouch',
    bunches: 'bunch',
    dishes: 'dish'
  };

  if (singularMap[lower]) {
    return `${quantity} ${singularMap[lower]}`;
  }

  // Strip trailing "s" from regular plural units (e.g. packs -> pack, bottles -> bottle)
  if (cleanUnit.length > 3 && lower.endsWith('s') && !lower.endsWith('ss')) {
    return `${quantity} ${cleanUnit.slice(0, -1)}`;
  }

  return `${quantity} ${cleanUnit}`;
}

// Safely escape user text before placing in HTML
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// --- Rendering ---

function render() {
  const lowItems = items.filter(isLowStock);

  // Update drawer summary, top button label, and low-stock badge
  summaryText.textContent = `${items.length} ${items.length === 1 ? 'item' : 'items'} · ${lowItems.length} low`;
  const viewNames = { stock: 'Stock', shopping: 'Shopping', spend: 'Spend' };
  currentViewLabel.textContent = viewNames[activeTab] || 'Stock';
  shoppingBadge.textContent = String(lowItems.length);
  shoppingBadge.hidden = lowItems.length === 0;

  // Toggle visible tab view
  stockView.hidden = activeTab !== 'stock';
  shoppingView.hidden = activeTab !== 'shopping';
  spendView.hidden = activeTab !== 'spend';

  renderBranchedMenu(lowItems.length);
  renderCategoryFilter();
  renderStockMeter();
  renderStockList();
  renderShoppingList(lowItems);
  renderSpendView();
  renderSpendMeter();
}

function buildMenuItems(lowCount) {
  return [
    {
      label: 'Views',
      children: [
        { value: 'stock', label: 'Stock', icon: 'box' },
        { value: 'shopping', label: lowCount > 0 ? `Shopping (${lowCount})` : 'Shopping', icon: 'cart' },
        { value: 'spend', label: 'Spend', icon: 'wallet' }
      ]
    },
    {
      label: 'Actions',
      children: [
        { value: 'add', label: 'Add item', icon: 'plus', ephemeral: true },
        { value: 'export', label: 'Export JSON', icon: 'download', ephemeral: true },
        { value: 'import', label: 'Import JSON', icon: 'upload', ephemeral: true }
      ]
    }
  ];
}

function renderBranchedMenu(lowCount) {
  const menuItems = buildMenuItems(lowCount);

  if (!branchedMenu && typeof window.createBranchedMenu === 'function') {
    branchedMenu = window.createBranchedMenu(branchedMenuHost, {
      items: menuItems,
      defaultOpen: [0, 1],
      defaultActive: activeTab,
      color: '#ffffff',
      accentColor: '#ffe8cc',
      lineColor: '#4a3b47',
      width: 246,
      rowHeight: 38,
      indent: 38,
      trunk: 14,
      radius: 10,
      onSelect(value) {
        if (value === 'stock' || value === 'shopping' || value === 'spend') {
          switchTab(value);
          setMenuOpen(false);
        } else if (value === 'add') {
          setMenuOpen(false);
          openAddDialog();
        } else if (value === 'export') {
          setMenuOpen(false);
          exportBackup();
        } else if (value === 'import') {
          setMenuOpen(false);
          importInput.click();
        }
      }
    });
  } else if (branchedMenu) {
    branchedMenu.updateLabels(menuItems);
    branchedMenu.setActive(activeTab);
  }
}

function setMenuOpen(open) {
  menuOpen = Boolean(open);
  navDrawer.classList.toggle('is-open', menuOpen);
  navDrawer.setAttribute('aria-hidden', String(!menuOpen));
  menuBackdrop.hidden = !menuOpen;
  menuToggleBtn.setAttribute('aria-expanded', String(menuOpen));
  if (menuOpen && branchedMenu) {
    branchedMenu.refreshMarker();
  }
}

function renderCategoryFilter() {
  const categories = [...new Set(items.map((item) => item.category))].sort((a, b) =>
    a.localeCompare(b)
  );

  // Reset filter if the selected category no longer exists
  if (selectedCategory !== 'all' && !categories.includes(selectedCategory)) {
    selectedCategory = 'all';
  }

  const totalLow = items.filter(isLowStock).length;
  const agents = [
    {
      id: 'all',
      name: 'All',
      task: `${items.length} ${items.length === 1 ? 'item' : 'items'}${totalLow ? ` · ${totalLow} low` : ''}`,
      color: '#ffe8cc'
    },
    ...categories.map((category, index) => {
      const group = items.filter((item) => item.category === category);
      const lowCount = group.filter(isLowStock).length;
      return {
        id: category,
        name: category,
        task: `${group.length} ${group.length === 1 ? 'item' : 'items'}${lowCount ? ` · ${lowCount} low` : ''}`,
        color: CATEGORY_COLORS[index % CATEGORY_COLORS.length]
      };
    })
  ];

  const relayConfig = {
    agents,
    value: selectedCategory,
    label: 'Filter',
    ariaLabel: 'Filter items by category',
    spacing: 10,
    duration: 720,
    showTasks: true,
    colored: true,
    onChange(categoryId) {
      selectedCategory = categoryId;
      renderStockList();
    }
  };

  if (!categoryRelay && typeof window.createAgentRelay === 'function') {
    categoryRelay = window.createAgentRelay(categoryRelayEl, relayConfig);
  } else if (categoryRelay) {
    categoryRelay.update(relayConfig);
  }
}

function renderStockMeter() {
  const categories = [...new Set(items.map((item) => item.category))].sort((a, b) =>
    a.localeCompare(b)
  );

  const meterItems = categories.map((category, index) => {
    const qtySum = items
      .filter((item) => item.category === category)
      .reduce((sum, item) => sum + item.quantity, 0);

    return {
      label: category,
      value: cleanNumber(qtySum),
      color: CATEGORY_COLORS[index % CATEGORY_COLORS.length]
    };
  });

  const meterConfig = {
    title: 'Stock available',
    items: meterItems,
    segments: 48,
    defaultOpen: window.innerWidth >= 768,
    radius: 20,
    duration: 360,
    unitLabel: 'total'
  };

  if (!stockMeter && typeof window.createContextMeter === 'function') {
    stockMeter = window.createContextMeter(stockMeterEl, meterConfig);
  } else if (stockMeter) {
    stockMeter.update(meterConfig);
  }
}

function renderPurchaseCardHtml(entry) {
  const qtyText = entry.unit ? formatQty(entry.quantity, entry.unit) : String(entry.quantity);
  const priceText = typeof entry.price === 'number' ? formatRupees(entry.price) : '—';
  const categoryPart = entry.category ? ` · ${escapeHtml(entry.category)}` : '';

  return `
    <div class="purchase-row">
      <div class="purchase-info">
        <h3 class="item-name">${escapeHtml(entry.itemName)}</h3>
        <p class="item-meta">${escapeHtml(qtyText)} · ${escapeHtml(entry.date)}${categoryPart}</p>
      </div>
      <div class="purchase-right">
        <span class="purchase-price">${priceText}</span>
        <button class="btn-text btn-danger" type="button" data-action="delete-purchase" data-id="${entry.id}">Delete</button>
      </div>
    </div>
  `;
}

function renderSpendView() {
  const currentMonth = getTodayDateString().slice(0, 7);
  const sorted = [...purchases].sort((a, b) => b.date.localeCompare(a.date));

  const thisMonthEntries = sorted.filter((p) => p.date.slice(0, 7) === currentMonth);
  const thisMonthTotal = thisMonthEntries.reduce(
    (sum, p) => cleanNumber(sum + (typeof p.price === 'number' ? p.price : 0)),
    0
  );

  // Update Spend tab hero and sidebar card
  const monthLabel = formatMonthLabel(currentMonth);
  const countText = `${thisMonthEntries.length} ${thisMonthEntries.length === 1 ? 'purchase' : 'purchases'}`;

  spendMonthLabel.textContent = monthLabel;
  spendMonthTotal.textContent = formatRupees(thisMonthTotal);
  spendMonthCount.textContent = countText;

  sideSpendMonth.textContent = monthLabel;
  sideSpendTotal.textContent = formatRupees(thisMonthTotal);
  sideSpendMeta.textContent = `${countText} · View Spend →`;

  // Render this month's purchases
  spendList.innerHTML = '';
  spendEmpty.hidden = thisMonthEntries.length > 0;
  for (const entry of thisMonthEntries) {
    const li = document.createElement('li');
    li.className = 'card';
    li.innerHTML = renderPurchaseCardHtml(entry);
    spendList.appendChild(li);
  }

  // Group earlier months (YYYY-MM < currentMonth)
  const earlierByMonth = new Map();
  for (const entry of sorted) {
    const key = entry.date.slice(0, 7);
    if (key >= currentMonth) continue;
    if (!earlierByMonth.has(key)) earlierByMonth.set(key, []);
    earlierByMonth.get(key).push(entry);
  }

  const earlierKeys = [...earlierByMonth.keys()].sort((a, b) => b.localeCompare(a));
  earlierMonthsList.innerHTML = '';
  earlierMonthsSection.hidden = earlierKeys.length === 0;

  for (const key of earlierKeys) {
    const group = earlierByMonth.get(key);
    const monthSum = group.reduce(
      (sum, p) => cleanNumber(sum + (typeof p.price === 'number' ? p.price : 0)),
      0
    );
    const li = document.createElement('li');
    li.className = 'card';
    li.innerHTML = `
      <details class="month-details">
        <summary class="month-summary">
          <div>
            <h3 class="item-name">${escapeHtml(formatMonthLabel(key))}</h3>
            <p class="item-meta">${group.length} ${group.length === 1 ? 'purchase' : 'purchases'}</p>
          </div>
          <span class="purchase-price">${formatRupees(monthSum)}</span>
        </summary>
        <ul class="month-entries">
          ${group.map((entry) => `<li>${renderPurchaseCardHtml(entry)}</li>`).join('')}
        </ul>
      </details>
    `;
    earlierMonthsList.appendChild(li);
  }
}

function renderSpendMeter() {
  // Break down the grand total spend across categories in ₹ numbers (not percentages)
  const totalsByCategory = new Map();
  for (const entry of purchases) {
    if (typeof entry.price !== 'number' || entry.price <= 0) continue;
    const cat = entry.category || 'Other';
    totalsByCategory.set(cat, cleanNumber((totalsByCategory.get(cat) || 0) + entry.price));
  }

  const categories = [...totalsByCategory.keys()].sort((a, b) =>
    totalsByCategory.get(b) - totalsByCategory.get(a)
  );

  const meterItems = categories.map((category, index) => ({
    label: category,
    value: totalsByCategory.get(category),
    color: CATEGORY_COLORS[index % CATEGORY_COLORS.length]
  }));

  const meterConfig = {
    title: 'Grand total spend',
    items: meterItems,
    segments: 48,
    defaultOpen: false,
    radius: 20,
    duration: 360,
    displayMode: 'number',
    valuePrefix: '₹',
    unitLabel: 'grand total',
    compactSuffix: 'spent',
    footerLabel: 'Grand total',
    emptyLabel: 'No spend recorded yet'
  };

  if (!spendMeter && typeof window.createContextMeter === 'function') {
    spendMeter = window.createContextMeter(spendMeterEl, meterConfig);
  } else if (spendMeter) {
    spendMeter.update(meterConfig);
  }
}

function renderStockList() {
  const filtered = items
    .filter((item) => selectedCategory === 'all' || item.category === selectedCategory)
    .sort((a, b) => a.name.localeCompare(b.name));

  stockList.innerHTML = '';
  stockEmpty.hidden = filtered.length > 0;

  for (const item of filtered) {
    const low = isLowStock(item);
    const expiryMeta = item.expiryDate ? ` · Exp: ${escapeHtml(item.expiryDate)}` : '';
    const li = document.createElement('li');
    li.className = `card${low ? ' is-low' : ''}`;
    li.innerHTML = `
      <div class="card-top">
        <div>
          <div class="item-title-row">
            <h3 class="item-name">${escapeHtml(item.name)}</h3>
            ${low ? '<span class="low-tag">Low</span>' : ''}
            ${renderExpiryTag(item)}
          </div>
          <p class="item-meta">${escapeHtml(item.category)} · Min: ${escapeHtml(formatQty(item.minLevel, item.unit))}${expiryMeta}</p>
        </div>
      </div>

      <div class="card-bottom">
        <div class="stepper">
          <button class="step-btn" type="button" data-action="decrease" data-id="${item.id}" aria-label="Decrease ${escapeHtml(item.name)}">−</button>
          <span class="qty-display">${escapeHtml(formatQty(item.quantity, item.unit))}</span>
          <button class="step-btn" type="button" data-action="increase" data-id="${item.id}" aria-label="Increase ${escapeHtml(item.name)}">+</button>
        </div>

        <div class="card-actions">
          <button class="btn-text" type="button" data-action="edit" data-id="${item.id}">Edit</button>
          <button class="btn-text btn-danger" type="button" data-action="delete" data-id="${item.id}">Delete</button>
        </div>
      </div>
    `;
    stockList.appendChild(li);
  }
}

function renderShoppingList(lowItems) {
  const sorted = [...lowItems].sort((a, b) => a.name.localeCompare(b.name));

  shoppingList.innerHTML = '';
  shoppingEmpty.hidden = sorted.length > 0;
  shareBtn.disabled = sorted.length === 0;

  for (const item of sorted) {
    const li = document.createElement('li');
    li.className = 'card is-low';
    li.innerHTML = `
      <label class="shop-item">
        <input class="shop-checkbox" type="checkbox" data-id="${item.id}">
        <div class="shop-info">
          <div class="item-title-row">
            <span class="item-name">${escapeHtml(item.name)}</span>
            <span class="low-tag">Low</span>
            ${renderExpiryTag(item)}
          </div>
          <p class="item-meta">
            ${escapeHtml(item.category)} · Have ${item.quantity} / min ${escapeHtml(formatQty(item.minLevel, item.unit))}
          </p>
        </div>
      </label>
    `;
    shoppingList.appendChild(li);
  }
}

// --- Actions ---

function openAddDialog() {
  dialogTitle.textContent = 'Add Item';
  itemForm.reset();
  itemIdInput.value = '';
  itemQuantityInput.value = '1';
  itemMinInput.value = '1';
  itemExpiryInput.value = '';
  itemDialog.showModal();
  itemNameInput.focus();
}

function openEditDialog(id) {
  const item = items.find((entry) => entry.id === id);
  if (!item) return;

  dialogTitle.textContent = 'Edit Item';
  itemIdInput.value = item.id;
  itemNameInput.value = item.name;
  itemCategoryInput.value = item.category;
  itemQuantityInput.value = String(item.quantity);
  itemUnitInput.value = item.unit;
  itemMinInput.value = String(item.minLevel);
  itemExpiryInput.value = item.expiryDate || '';
  itemDialog.showModal();
  itemNameInput.focus();
}

function changeQuantity(id, delta) {
  const item = items.find((entry) => entry.id === id);
  if (!item) return;

  item.quantity = Math.max(0, cleanNumber(item.quantity + delta));
  saveItems();
  render();
}

function deleteItem(id) {
  const item = items.find((entry) => entry.id === id);
  if (!item) return;

  if (!confirm(`Delete "${item.name}"?`)) return;

  items = items.filter((entry) => entry.id !== id);
  saveItems();
  render();
}

function deletePurchase(id) {
  const entry = purchases.find((p) => p.id === id);
  if (!entry) return;

  if (!confirm(`Delete purchase "${entry.itemName}" from ${entry.date}?`)) return;

  purchases = purchases.filter((p) => p.id !== id);
  savePurchases();
  render();
  showToast('Purchase deleted');
}

function openBuyDialog(id) {
  const item = items.find((entry) => entry.id === id);
  if (!item) return;

  // Suggest enough to get above the minimum level (at least 1)
  const suggested = Math.max(1, cleanNumber(item.minLevel - item.quantity + 1));

  buyItemIdInput.value = item.id;
  buyLabel.textContent = `How many ${item.unit} of "${item.name}" did you buy?`;
  buyQuantityInput.value = String(suggested);
  buyPriceInput.value = '';
  buyDialog.showModal();
  buyQuantityInput.focus();
  buyQuantityInput.select();
}

// --- Backup (Export / Import JSON) ---

function exportBackup() {
  const payload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    items,
    purchases
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json'
  });
  const url = URL.createObjectURL(blob);
  const dateStamp = new Date().toISOString().slice(0, 10);

  const link = document.createElement('a');
  link.href = url;
  link.download = `household-stock-backup-${dateStamp}.json`;
  link.click();

  // Delay revoking so mobile browsers finish starting the download
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('Backup exported');
}

// Validate and clean a single imported item; returns null if invalid
function parseImportedItem(raw, usedIds) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  const category = typeof raw.category === 'string' ? raw.category.trim() : '';
  const unit = typeof raw.unit === 'string' ? raw.unit.trim() : '';
  const quantity = raw.quantity;
  const minLevel = raw.minLevel;

  if (!name || !category || !unit) return null;
  if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity < 0) return null;
  if (typeof minLevel !== 'number' || !Number.isFinite(minLevel) || minLevel < 0) return null;

  // Expiry date is optional so older backups import cleanly
  let expiryDate = '';
  if (raw.expiryDate !== undefined && raw.expiryDate !== null && raw.expiryDate !== '') {
    if (typeof raw.expiryDate !== 'string' || !parseLocalDate(raw.expiryDate.trim())) {
      return null;
    }
    expiryDate = raw.expiryDate.trim();
  }

  let id = typeof raw.id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(raw.id.trim())
    ? raw.id.trim()
    : makeId();
  while (usedIds.has(id)) {
    id = makeId();
  }
  usedIds.add(id);

  return {
    id,
    name: name.slice(0, 60),
    category: category.slice(0, 40),
    quantity: cleanNumber(quantity),
    unit: unit.slice(0, 20),
    minLevel: cleanNumber(minLevel),
    expiryDate
  };
}

// Validate and clean a single imported purchase entry; returns null if invalid
function parseImportedPurchase(raw, usedIds) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

  const itemName = typeof raw.itemName === 'string' ? raw.itemName.trim() : '';
  const quantity = raw.quantity;
  const date = typeof raw.date === 'string' ? raw.date.trim() : '';

  if (!itemName || !parseLocalDate(date)) return null;
  if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity <= 0) return null;

  let price = null;
  if (raw.price !== undefined && raw.price !== null && raw.price !== '') {
    if (typeof raw.price !== 'number' || !Number.isFinite(raw.price) || raw.price < 0) {
      return null;
    }
    price = cleanNumber(raw.price);
  }

  const unit = typeof raw.unit === 'string' ? raw.unit.trim().slice(0, 20) : '';
  const category = typeof raw.category === 'string' && raw.category.trim()
    ? raw.category.trim().slice(0, 40)
    : 'Other';

  let id = typeof raw.id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(raw.id.trim())
    ? raw.id.trim()
    : makeId();
  while (usedIds.has(id)) {
    id = makeId();
  }
  usedIds.add(id);

  return {
    id,
    itemName: itemName.slice(0, 60),
    category,
    quantity: cleanNumber(quantity),
    unit,
    price,
    date
  };
}

async function handleImportFile(event) {
  const file = event.target.files[0];
  importInput.value = '';
  if (!file) return;

  let parsed;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    alert('Invalid backup file: could not parse JSON.');
    return;
  }

  // Support both { items: [...] } backup objects and plain item arrays
  const list = Array.isArray(parsed) ? parsed : parsed && Array.isArray(parsed.items) ? parsed.items : null;
  if (!list) {
    alert('Invalid backup file: expected a list of stock items.');
    return;
  }

  const usedIds = new Set();
  const importedItems = [];
  for (const raw of list) {
    const clean = parseImportedItem(raw, usedIds);
    if (!clean) {
      alert('Invalid backup file: one or more items are missing required fields or have invalid numbers.');
      return;
    }
    importedItems.push(clean);
  }

  // Purchase history is optional so older backups without it still import cleanly
  const hasPurchases = !Array.isArray(parsed) && parsed && parsed.purchases !== undefined;
  let importedPurchases = null;

  if (hasPurchases) {
    if (!Array.isArray(parsed.purchases)) {
      alert('Invalid backup file: purchases must be a list.');
      return;
    }
    const usedPurchaseIds = new Set();
    importedPurchases = [];
    for (const raw of parsed.purchases) {
      const clean = parseImportedPurchase(raw, usedPurchaseIds);
      if (!clean) {
        alert('Invalid backup file: one or more purchase entries are invalid.');
        return;
      }
      importedPurchases.push(clean);
    }
  }

  let message;
  if (hasPurchases) {
    message = `Overwrite your current data with ${importedItems.length} item(s) and ${importedPurchases.length} purchase(s) from this backup?`;
  } else if (items.length > 0) {
    message = `Overwrite your current ${items.length} item(s) with ${importedItems.length} item(s) from this backup? (Existing purchase history will be kept.)`;
  } else {
    message = `Import ${importedItems.length} item(s) from this backup?`;
  }

  if (!confirm(message)) return;

  items = importedItems;
  saveItems();
  if (hasPurchases) {
    purchases = importedPurchases;
    savePurchases();
  }
  render();
  showToast(
    hasPurchases
      ? `Imported ${items.length} item(s) & ${purchases.length} purchase(s)`
      : `Imported ${items.length} item(s)`
  );
}

// --- Share Shopping List ---

function buildShoppingText(lowItems) {
  const sorted = [...lowItems].sort((a, b) => a.name.localeCompare(b.name));
  const lines = sorted.map(
    (item) => `- ${item.name} (have ${item.quantity} / min ${formatQty(item.minLevel, item.unit)})`
  );
  return `Shopping List:\n${lines.join('\n')}`;
}

async function copyToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  // Fallback for browsers without navigator.clipboard
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand('copy');
  textarea.remove();
  if (!ok) throw new Error('Copy failed');
}

async function shareShoppingList() {
  const lowItems = items.filter(isLowStock);
  if (lowItems.length === 0) return;

  const text = buildShoppingText(lowItems);

  // Use native Web Share API when supported
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Shopping List', text });
      return;
    } catch (err) {
      // Stop quietly if the user closed the share sheet
      if (err && err.name === 'AbortError') return;
    }
  }

  // Fall back to copying the list to the clipboard
  try {
    await copyToClipboard(text);
    showToast('Shopping list copied');
  } catch {
    alert('Could not share or copy the shopping list.');
  }
}

// --- Event Listeners ---

function switchTab(nextTab) {
  activeTab = nextTab;
  if (branchedMenu) branchedMenu.setActive(activeTab);
  render();
}

// Left-side BranchedMenu drawer toggle
menuToggleBtn.addEventListener('click', () => setMenuOpen(!menuOpen));
menuCloseBtn.addEventListener('click', () => setMenuOpen(false));
menuBackdrop.addEventListener('click', () => setMenuOpen(false));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menuOpen) {
    setMenuOpen(false);
    menuToggleBtn.focus();
  }
});

addBtn.addEventListener('click', openAddDialog);
sideSpendCard.addEventListener('click', () => switchTab('spend'));

// Handle Delete clicks inside the Spend view (this month and earlier months)
spendView.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action="delete-purchase"]');
  if (!button) return;
  deletePurchase(button.dataset.id);
});

// Handle +/-, Edit, and Delete clicks inside the Stock list
stockList.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;

  const { action, id } = button.dataset;
  if (action === 'increase') changeQuantity(id, 1);
  if (action === 'decrease') changeQuantity(id, -1);
  if (action === 'edit') openEditDialog(id);
  if (action === 'delete') deleteItem(id);
});

// Handle Add / Edit form submission
itemForm.addEventListener('submit', (event) => {
  event.preventDefault();

  const id = itemIdInput.value;
  const entry = {
    id: id || makeId(),
    name: itemNameInput.value.trim(),
    category: itemCategoryInput.value.trim() || 'Other',
    quantity: Math.max(0, cleanNumber(parseFloat(itemQuantityInput.value) || 0)),
    unit: itemUnitInput.value.trim() || 'pcs',
    minLevel: Math.max(0, cleanNumber(parseFloat(itemMinInput.value) || 0)),
    expiryDate: itemExpiryInput.value ? itemExpiryInput.value.trim() : ''
  };

  if (!entry.name) return;

  if (id) {
    items = items.map((item) => (item.id === id ? entry : item));
  } else {
    items.push(entry);
  }

  saveItems();
  itemDialog.close();
  render();
});

itemCancelBtn.addEventListener('click', () => itemDialog.close());

// Open the "quantity bought" prompt when a Shopping checklist item is ticked
shoppingList.addEventListener('change', (event) => {
  const checkbox = event.target.closest('.shop-checkbox');
  if (!checkbox || !checkbox.checked) return;
  openBuyDialog(checkbox.dataset.id);
});

// Add bought quantity to stock and record purchase history
buyForm.addEventListener('submit', (event) => {
  event.preventDefault();

  const id = buyItemIdInput.value;
  const bought = cleanNumber(parseFloat(buyQuantityInput.value));
  const rawPrice = buyPriceInput.value.trim();
  const parsedPrice = rawPrice === '' ? null : parseFloat(rawPrice);
  const price =
    parsedPrice !== null && Number.isFinite(parsedPrice) && parsedPrice >= 0
      ? cleanNumber(parsedPrice)
      : null;

  const item = items.find((entry) => entry.id === id);

  if (item && bought > 0) {
    item.quantity = cleanNumber(item.quantity + bought);
    saveItems();

    // Save purchase snapshot so history remains even if the item is deleted later
    purchases.push({
      id: makeId(),
      itemName: item.name,
      category: item.category,
      quantity: bought,
      unit: item.unit,
      price,
      date: getTodayDateString()
    });
    savePurchases();
  }

  buyDialog.close();
  render();
});

buyCancelBtn.addEventListener('click', () => buyDialog.close());

// Re-render if the buy dialog is dismissed (Cancel or Esc) so the checkbox resets
buyDialog.addEventListener('close', render);

shareBtn.addEventListener('click', shareShoppingList);
importInput.addEventListener('change', handleImportFile);

// --- Register Service Worker for offline PWA support ---

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.error('Service worker registration failed:', err);
    });
  });
}

// Initialize animated Grainient background
if (typeof window.initGrainient === 'function') {
  window.initGrainient(document.getElementById('grainient-bg'), {
    colors: ['#120f17', '#2a0f0a', '#9a3412', '#f97316', '#fed7aa'],
    angle: 55,
    flow: 0.8,
    silk: 0.35,
    grainAmount: 0.08
  });
}

// Initialize SpecularButton rim-light effect on the home screen + Add button
if (typeof window.initSpecularButton === 'function') {
  window.initSpecularButton(addBtn, {
    radius: 18,
    tint: '#ffffff',
    tintOpacity: 0.04,
    blur: 14,
    textColor: '#f5f5f5',
    lineColor: '#ffffff',
    baseColor: '#525252',
    intensity: 1,
    idleIntensity: 0.35,
    shineSize: 10,
    shineFade: 34,
    thickness: 1.2,
    glow: 1,
    followMouse: true,
    proximity: 250
  });
}

// Initial render
render();
