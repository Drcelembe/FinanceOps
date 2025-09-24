// ====== STATE & STORAGE ======
const STORAGE_KEY = 'financeops.transactions.v1';
const SETTINGS_KEY = 'financeops.settings.v1';

const state = {
  transactions: [],
  sort: { key: 'date', dir: 'desc' },
  filters: { q: '', type: 'all', from: '', to: '' },
  currency: 'ZAR',
  settings: { companyName: '', currency: 'ZAR' },
};

// ====== UTILITIES ======
function isoOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.transactions));
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
}

function load() {
  const tx = localStorage.getItem(STORAGE_KEY);
  const st = localStorage.getItem(SETTINGS_KEY);
  state.transactions = tx ? JSON.parse(tx) : seedData();
  state.settings = st ? JSON.parse(st) : { companyName: '', currency: 'ZAR' };
  state.currency = state.settings.currency || 'ZAR';
}

function fmt(amount) {
  try {
    const currency = state.currency || 'ZAR';
    const locale = currency === 'ZAR' ? 'en-ZA' :
                   currency === 'USD' ? 'en-US' :
                   currency === 'EUR' ? 'de-DE' :
                   'en-GB';
    return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount);
  } catch { return amount.toFixed(2); }
}

function by(a, b, key, dir='asc') {
  let va = a[key], vb = b[key];
  if (key === 'amount') { va = +va; vb = +vb; }
  if (key === 'date') { va = new Date(a.date).getTime(); vb = new Date(b.date).getTime(); }
  const cmp = va < vb ? -1 : va > vb ? 1 : 0;
  return dir === 'asc' ? cmp : -cmp;
}

function escapeHtml(str){
  return str.replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}

// ====== SEED DATA ======
function seedData() {
  return [
    { id: crypto.randomUUID(), date: isoOffset(-2), description: 'Invoice #1041', category: 'Sales', amount: 8500, type: 'income', method: 'Bank Transfer' },
    { id: crypto.randomUUID(), date: isoOffset(-1), description: 'Google Ads', category: 'Marketing', amount: 1200, type: 'expense', method: 'Card' },
    { id: crypto.randomUUID(), date: isoOffset(-10), description: 'Office Rent', category: 'Rent', amount: 5000, type: 'expense', method: 'Bank Transfer' },
    { id: crypto.randomUUID(), date: isoOffset(-15), description: 'Consulting Fee', category: 'Sales', amount: 4200, type: 'income', method: 'Card' },
    { id: crypto.randomUUID(), date: isoOffset(-20), description: 'Domain & Hosting', category: 'Tools', amount: 220, type: 'expense', method: 'Card' },
    { id: crypto.randomUUID(), date: isoOffset(-25), description: 'Upwork Payout', category: 'Sales', amount: 3100, type: 'income', method: 'Mobile' },
    // ✅ Additional sample data
    { id: crypto.randomUUID(), date: isoOffset(-5), description: 'Laptop Purchase', category: 'Equipment', amount: 9000, type: 'expense', method: 'Card' },
    { id: crypto.randomUUID(), date: isoOffset(-3), description: 'Website Design', category: 'Marketing', amount: 2500, type: 'expense', method: 'Bank Transfer' },
    { id: crypto.randomUUID(), date: isoOffset(-12), description: 'Freelance Project', category: 'Sales', amount: 6500, type: 'income', method: 'Bank Transfer' },
    { id: crypto.randomUUID(), date: isoOffset(-8), description: 'Office Supplies', category: 'Tools', amount: 300, type: 'expense', method: 'Cash' },
  ];
}

// ====== RENDERERS ======
function renderKPIs() {
  const now = new Date();
  const month = now.getMonth();
  const year = now.getFullYear();

  const mtd = state.transactions.filter(t => {
    const d = new Date(t.date);
    return d.getMonth() === month && d.getFullYear() === year;
  });

  const income = mtd.filter(t => t.type === 'income').reduce((s,t)=>s+Number(t.amount),0);
  const expenses = mtd.filter(t => t.type === 'expense').reduce((s,t)=>s+Number(t.amount),0);
  const balance = state.transactions.reduce((s,t)=> s + (t.type==='income'? +t.amount : -t.amount), 0);

  document.getElementById('kpi-income').textContent = fmt(income);
  document.getElementById('kpi-expenses').textContent = fmt(expenses);
  document.getElementById('kpi-balance').textContent = fmt(balance);
}

function renderRecent() {
  const tbody = document.getElementById('recentTbody');
  const recent = [...state.transactions].sort((a,b)=>by(a,b,'date','desc')).slice(0,6);
  tbody.innerHTML = recent.map(rowTplCompact).join('');
}

function rowTplCompact(t) {
  return `
    <tr>
      <td>${t.date}</td>
      <td>${escapeHtml(t.description)}</td>
      <td>${escapeHtml(t.category)}</td>
      <td class="right ${t.type==='expense'?'neg':'pos'}">${fmt(Number(t.amount))}</td>
      <td><span class="pill ${t.type}">${t.type}</span></td>
    </tr>`;
}

function rowTpl(t) {
  return `
  <tr data-id="${t.id}">
    <td>${t.date}</td>
    <td>${escapeHtml(t.description)}</td>
    <td>${escapeHtml(t.category)}</td>
    <td class="right ${t.type==='expense'?'neg':'pos'}">${fmt(Number(t.amount))}</td>
    <td>${t.type}</td>
    <td>${t.method}</td>
    <td class="actions">
      <button class="link" data-action="edit">Edit</button>
      <button class="link danger" data-action="delete">Delete</button>
    </td>
  </tr>`;
}

function renderTable() {
  const tbody = document.getElementById('txTbody');
  let data = [...state.transactions];

  // filters
  if (state.filters.q) {
    const q = state.filters.q.toLowerCase();
    data = data.filter(t =>
      t.description.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q)
    );
  }
  if (state.filters.type !== 'all') {
    data = data.filter(t => t.type === state.filters.type);
  }
  if (state.filters.from) {
    const f = new Date(state.filters.from).getTime();
    data = data.filter(t => new Date(t.date).getTime() >= f);
  }
  if (state.filters.to) {
    const to = new Date(state.filters.to).getTime();
    data = data.filter(t => new Date(t.date).getTime() <= to);
  }

  // sort
  data.sort((a,b)=>by(a,b,state.sort.key,state.sort.dir));

  tbody.innerHTML = data.map(rowTpl).join('');
}

function renderCategoriesMTD() {
  const list = document.getElementById('categoryList');
  const now = new Date();
  const month = now.getMonth();
  const year = now.getFullYear();

  const mtd = state.transactions.filter(t => {
    const d = new Date(t.date);
    return t.type==='expense' && d.getMonth()===month && d.getFullYear()===year;
  });

  const map = {};
  for (const t of mtd) {
    map[t.category] = (map[t.category] || 0) + Number(t.amount);
  }
  const items = Object.entries(map).sort((a,b)=>b[1]-a[1]).slice(0,8);
  list.innerHTML = items.map(([cat, amt]) => `
    <li>
      <span class="cat">${escapeHtml(cat)}</span>
      <span class="amt">${fmt(amt)}</span>
    </li>
  `).join('') || `<li class="muted">No expenses recorded this month.</li>`;
}

function renderBars() {
  const container = document.getElementById('barChart');
  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ y: d.getFullYear(), m: d.getMonth() });
  }

  const series = months.map(({ y, m }) => {
    const items = state.transactions.filter(t => {
      const d = new Date(t.date);
      return d.getFullYear() === y && d.getMonth() === m;
    });
    const net = items.reduce((s, t) => s + (t.type === 'income' ? +t.amount : -t.amount), 0);
    return { label: monthLabel(y, m), value: net };
  });

  const maxAbs = Math.max(...series.map(s => Math.abs(s.value)), 1);
  container.innerHTML = series.map(s => {
    const height = Math.round((Math.abs(s.value) / maxAbs) * 100);
    const cls = s.value >= 0 ? 'bar pos' : 'bar neg';
    return `
      <div class="bar-item">
        <div class="${cls}" style="height:${height}%;"></div>
        <div class="bar-label">${s.label}</div>
      </div>
    `;
  }).join('');
}

function monthLabel(y, m) {
  return new Date(y, m, 1).toLocaleDateString(undefined, { month: 'short' });
}

// ====== MODAL LOGIC ======
const modal = document.getElementById('txModal');
function openModal(tx=null) {
  modal.setAttribute('aria-hidden','false');
  document.body.classList.add('modal-open');
  if (tx) {
    document.getElementById('txDate').value = tx.date;
    document.getElementById('txDesc').value = tx.description;
    document.getElementById('txCat').value = tx.category;
    document.getElementById('txAmount').value = tx.amount;
    document.getElementById('txType').value = tx.type;
    document.getElementById('txMethod').value = tx.method;
    document.getElementById('txId').value = tx.id;
  } else {
    document.getElementById('txForm').reset();
    document.getElementById('txId').value = '';
  }
}

function closeModal() {
  modal.setAttribute('aria-hidden','true');
  document.body.classList.remove('modal-open');
}

// ====== CSV EXPORT ======
function exportCSV() {
  let csv = 'Date,Description,Category,Amount,Type,Method\n';
  for (const t of state.transactions) {
    csv += [t.date, t.description, t.category, t.amount, t.type, t.method].map(s=>`"${s}"`).join(',') + '\n';
  }
  const blob = new Blob([csv], {type:'text/csv'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'financeops_export.csv';
  a.click();
  URL.revokeObjectURL(url);
}

// ====== EVENTS ======
function attachEvents() {
  // nav
  document.querySelectorAll('.nav-link').forEach(a=>{
    a.addEventListener('click', e=>{
      e.preventDefault();
      const view = a.dataset.view;
      document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
      document.getElementById(`view-${view}`).classList.add('active');
      document.querySelectorAll('.nav-link').forEach(n=>n.classList.remove('active'));
      a.classList.add('active');
    });
  });

  // modal
  document.getElementById('openModalBtn').addEventListener('click',()=>openModal());
  document.getElementById('openModalBtn2').addEventListener('click',()=>openModal());
  document.getElementById('closeModalBtn').addEventListener('click',closeModal);
  document.getElementById('closeModalBackdrop').addEventListener('click',closeModal);
  document.getElementById('cancelModalBtn').addEventListener('click',closeModal);

  document.getElementById('txForm').addEventListener('submit', e=>{
    e.preventDefault();
    const id = document.getElementById('txId').value || crypto.randomUUID();
    const tx = {
      id,
      date: document.getElementById('txDate').value,
      description: document.getElementById('txDesc').value,
      category: document.getElementById('txCat').value,
      amount: Number(document.getElementById('txAmount').value),
      type: document.getElementById('txType').value,
      method: document.getElementById('txMethod').value,
    };

    const idx = state.transactions.findIndex(t=>t.id===id);
    if (idx>=0) state.transactions[idx]=tx;
    else state.transactions.push(tx);

    save(); closeModal(); renderAll();
  });

  // table actions
  document.getElementById('txTbody').addEventListener('click', e=>{
    const tr = e.target.closest('tr');
    if (!tr) return;
    const id = tr.dataset.id;
    if (e.target.dataset.action==='edit') {
      const tx = state.transactions.find(t=>t.id===id);
      openModal(tx);
    }
    if (e.target.dataset.action==='delete') {
      state.transactions = state.transactions.filter(t=>t.id!==id);
      save(); renderAll();
    }
  });

  // search/filter
  document.getElementById('searchInput').addEventListener('input', e=>{ state.filters.q=e.target.value; renderTable(); });
  document.getElementById('typeFilter').addEventListener('change', e=>{ state.filters.type=e.target.value; renderTable(); });
  document.getElementById('fromDate').addEventListener('change', e=>{ state.filters.from=e.target.value; renderTable(); });
  document.getElementById('toDate').addEventListener('change', e=>{ state.filters.to=e.target.value; renderTable(); });
  document.getElementById('clearFilters').addEventListener('click', ()=>{
    state.filters={q:'',type:'all',from:'',to:''};
    document.getElementById('searchInput').value='';
    document.getElementById('typeFilter').value='all';
    document.getElementById('fromDate').value='';
    document.getElementById('toDate').value='';
    renderTable();
  });

  // sort
  document.querySelectorAll('#txTable th[data-sort]').forEach(th=>{
    th.addEventListener('click', ()=>{
      const key = th.dataset.sort;
      if (state.sort.key===key) state.sort.dir = state.sort.dir==='asc'?'desc':'asc';
      else { state.sort.key = key; state.sort.dir='asc'; }
      renderTable();
    });
  });

  // export
  document.getElementById('exportCsvBtn').addEventListener('click', exportCSV);

  // settings
  document.getElementById('saveSettings').addEventListener('click', ()=>{
    state.settings.companyName = document.getElementById('companyName').value;
    state.settings.currency = document.getElementById('settingsCurrency').value;
    state.currency = state.settings.currency;
    save(); renderAll();
  });

  document.getElementById('currencySelect').addEventListener('change', e=>{
    state.currency = e.target.value;
    renderAll();
  });
}

// ====== RENDER ALL ======
function renderAll() {
  renderKPIs();
  renderRecent();1
  renderTable();
  renderCategoriesMTD();
  renderBars();
  document.getElementById('companyName').value = state.settings.companyName || '';
  document.getElementById('settingsCurrency').value = state.settings.currency || 'ZAR';
  document.getElementById('currencySelect').value = state.currency || 'ZAR';
}

// ====== INIT ======
load();
attachEvents();
renderAll();
