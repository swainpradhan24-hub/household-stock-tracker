// Household Stock Tracker - Vanilla JS + localStorage

const STORAGE_KEY = 'household-stock-v1';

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
const categoryFilter = document.getElementById('category-filter');
const stockList = document.getElementById('stock-list');
const stockEmpty = document.getElementById('stock-empty');
const shoppingList = document.getElementById('shopping-list');
const shoppingEmpty = document.getElementById('shopping-empty');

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

// Avoid floating-point artifacts like 0.30000000000000004
function cleanNumber(value) {
  return Math.round(value * 100) / 100;
}

function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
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

  categoryFilter.innerHTML = '<option value="all">All categories</option>';
  for (const category of categories) {
    const option = document.createElement('option');
    option.value = category;
    option.textContent = category;
    categoryFilter.appendChild(option);
  }
  categoryFilter.value = selectedCategory;
}

function renderStockList() {
  const filtered = items
    .filter((item) => selectedCategory === 'all' || item.category === selectedCategory)
    .sort((a, b) => a.name.localeCompare(b.name));

  stockList.innerHTML = '';
  stockEmpty.hidden = filtered.length > 0;

  for (const item of filtered) {
    const low = isLowStock(item);
    const li = document.createElement('li');
    li.className = `card${low ? ' is-low' : ''}`;
    li.innerHTML = `
      <div class="card-top">
        <div>
          <div class="item-title-row">
            <h3 class="item-name">${escapeHtml(item.name)}</h3>
            ${low ? '<span class="low-tag">Low</span>' : ''}
          </div>
          <p class="item-meta">${escapeHtml(item.category)} · Min: ${item.minLevel} ${escapeHtml(item.unit)}</p>
        </div>
      </div>

      <div class="card-bottom">
        <div class="stepper">
          <button class="step-btn" type="button" data-action="decrease" data-id="${item.id}" aria-label="Decrease ${escapeHtml(item.name)}">−</button>
          <span class="qty-display">${item.quantity} ${escapeHtml(item.unit)}</span>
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
          </div>
          <p class="item-meta">
            ${escapeHtml(item.category)} · Have ${item.quantity} / min ${item.minLevel} ${escapeHtml(item.unit)}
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

categoryFilter.addEventListener('change', () => {
  selectedCategory = categoryFilter.value;
  renderStockList();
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
    minLevel: Math.max(0, cleanNumber(parseFloat(itemMinInput.value) || 0))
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

// --- Register Service Worker for offline PWA support ---

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.error('Service worker registration failed:', err);
    });
  });
}

// Initial render
render();
