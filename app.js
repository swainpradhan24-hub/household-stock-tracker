// Household Stock Tracker - Vanilla JS + localStorage

const STORAGE_KEY = 'household-stock-v1';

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
let activeTab = 'stock';
let selectedCategory = 'all';

// DOM elements
const summaryText = document.getElementById('summary-text');
const addBtn = document.getElementById('add-btn');
const tabs = document.querySelectorAll('.tab');
const shoppingBadge = document.getElementById('shopping-badge');
const stockView = document.getElementById('stock-view');
const shoppingView = document.getElementById('shopping-view');
const categoryRelayEl = document.getElementById('category-relay');
const stockMeterEl = document.getElementById('stock-meter');
const stockList = document.getElementById('stock-list');
const stockEmpty = document.getElementById('stock-empty');
const shoppingList = document.getElementById('shopping-list');
const shoppingEmpty = document.getElementById('shopping-empty');
const shareBtn = document.getElementById('share-btn');
const exportBtn = document.getElementById('export-btn');
const importBtn = document.getElementById('import-btn');
const importInput = document.getElementById('import-input');
const statusToast = document.getElementById('status-toast');

let toastTimer = null;
let categoryRelay = null;
let stockMeter = null;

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

  // Update header summary and Shopping tab badge
  summaryText.textContent = `${items.length} ${items.length === 1 ? 'item' : 'items'} · ${lowItems.length} low`;
  shoppingBadge.textContent = String(lowItems.length);
  shoppingBadge.hidden = lowItems.length === 0;

  // Toggle visible tab view
  stockView.hidden = activeTab !== 'stock';
  shoppingView.hidden = activeTab !== 'shopping';

  renderCategoryFilter();
  renderStockMeter();
  renderStockList();
  renderShoppingList(lowItems);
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

function openBuyDialog(id) {
  const item = items.find((entry) => entry.id === id);
  if (!item) return;

  // Suggest enough to get above the minimum level (at least 1)
  const suggested = Math.max(1, cleanNumber(item.minLevel - item.quantity + 1));

  buyItemIdInput.value = item.id;
  buyLabel.textContent = `How many ${item.unit} of "${item.name}" did you buy?`;
  buyQuantityInput.value = String(suggested);
  buyDialog.showModal();
  buyQuantityInput.focus();
  buyQuantityInput.select();
}

// --- Backup (Export / Import JSON) ---

function exportBackup() {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    items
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

  const message = items.length > 0
    ? `Overwrite your current ${items.length} item(s) with ${importedItems.length} item(s) from this backup?`
    : `Import ${importedItems.length} item(s) from this backup?`;

  if (!confirm(message)) return;

  items = importedItems;
  saveItems();
  render();
  showToast(`Imported ${items.length} item(s)`);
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

// Switch between Stock and Shopping tabs
tabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    activeTab = tab.dataset.tab;
    tabs.forEach((btn) => {
      const isSelected = btn.dataset.tab === activeTab;
      btn.classList.toggle('active', isSelected);
      btn.setAttribute('aria-selected', String(isSelected));
    });
    render();
  });
});

addBtn.addEventListener('click', openAddDialog);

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

// Add bought quantity to stock
buyForm.addEventListener('submit', (event) => {
  event.preventDefault();

  const id = buyItemIdInput.value;
  const bought = cleanNumber(parseFloat(buyQuantityInput.value));
  const item = items.find((entry) => entry.id === id);

  if (item && bought > 0) {
    item.quantity = cleanNumber(item.quantity + bought);
    saveItems();
  }

  buyDialog.close();
  render();
});

buyCancelBtn.addEventListener('click', () => buyDialog.close());

// Re-render if the buy dialog is dismissed (Cancel or Esc) so the checkbox resets
buyDialog.addEventListener('close', render);

shareBtn.addEventListener('click', shareShoppingList);
exportBtn.addEventListener('click', exportBackup);
importBtn.addEventListener('click', () => importInput.click());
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

// Initial render
render();
