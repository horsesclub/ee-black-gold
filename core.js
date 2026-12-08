/* ================= ЯДРО E&E ================= */
const DB_KEY = 'ee_db';

const DEFAULTS = {
  siteSettings: { yandexMapUrl: '' },
  services: [
    { id:'s_ride',  name:'Конная прогулка', price:2500, unit:'за человека', icon:'🐎', image:'', desc:'Прогулка верхом.' },
    { id:'s_train', name:'Тренировка', price:3500, unit:'за занятие', icon:'🎓', image:'', desc:'Индивидуальное занятие.' },
  ],
  products: [
    { id:'p1', name:'Куртка E&E', price:8500, cat:'Одежда', icon:'🧥', image:'', sizes: ['S','M','L','XL'] },
    { id:'p2', name:'Бриджи', price:6200, cat:'Одежда', icon:'👖', image:'', sizes: ['42','44','46','48'] },
  ],
  users: [], trainers: [], bookings: [], orders: [], boarding: [],
  serviceRequests: [], calendarEvents: [], feedOrders: [], repairs: [],
  farrierVisits: [], vetVisits: [], horseFeeding: [],
  feedStock: [
    { id:'f1', name:'Овёс', amount:120, unit:'кг', daily:5, minAmount:30 },
    { id:'f2', name:'Сено', amount:450, unit:'кг', daily:30, minAmount:100 },
  ],
};

function dbLoad(){
  let d = {};
  try { d = JSON.parse(localStorage.getItem(DB_KEY) || '{}'); } catch(e){ d = {}; }
  let changed = false;
  for (const k in DEFAULTS){ if (!(k in d)) { d[k] = JSON.parse(JSON.stringify(DEFAULTS[k])); changed = true; } }
  
  if (d.users) d.users.forEach(u => { if(!u.phone) u.phone=''; });
  if (d.trainers) d.trainers.forEach(t => { 
    const u = d.users.find(x=>x.id===t.userId); 
    if(u && !t.phone) t.phone = u.phone || ''; 
  });
  if (d.products) d.products.forEach(p => { if(!p.image) p.image=''; if(!p.sizes) p.sizes=[]; });
  if (d.services) d.services.forEach(s => { if(!s.image) s.image=''; });

  if (changed) dbSave(d);
  return d;
}
function dbSave(d){ localStorage.setItem(DB_KEY, JSON.stringify(d)); }
function db(){ return dbLoad(); }
function dbUpdate(fn){ const d = dbLoad(); fn(d); dbSave(d); return d; }

function currentUser(){
  const id = localStorage.getItem('ee_current');
  if (!id) return null;
  return db().users.find(u => u.id === id) || null;
}
function loginAs(email, password){
  const d = db();
  const u = d.users.find(x => x.email === email.trim().toLowerCase());
  if (!u) return { ok:false, msg:'Пользователь не найден.' };
  if (u.password !== password) return { ok:false, msg:'Неверный пароль.' };
  localStorage.setItem('ee_current', u.id);
  return { ok:true, user:u };
}
function logout(){ localStorage.removeItem('ee_current'); location.href='login.html'; }

// ДОБАВЛЕНА ГЕНЕРАЦИЯ КОДА ВОССТАНОВЛЕНИЯ
function register({ name, email, password, role, phone, extra={} }){
  email = email.trim().toLowerCase();
  const d = db();
  if (d.users.some(u => u.email === email)) return { ok:false, msg:'Email уже занят.' };
  const id = 'u_' + Date.now().toString(36);
  const recoveryCode = 'EE-' + Math.random().toString(36).substring(2, 7).toUpperCase(); // <-- Код
  
  const user = { id, name, email, password, phone: phone || '', recoveryCode, role, ...extra, createdAt:new Date().toISOString() };
  d.users.push(user);
  if (role === 'trainer') {
    d.trainers.push({ id:'t_' + id, userId:id, name, phone: phone || '', services: extra.services || ['s_train'], startHour: 9, endHour: 18 });
  }
  dbSave(d);
  return { ok:true, user };
}

function uid(p){ return p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2,5); }
function money(n){ return Number(n).toLocaleString('ru-RU') + ' ₽'; }
function todayISO(){ return new Date().toISOString().split('T')[0]; }
function fmtDate(iso){ if(!iso) return '—'; const [y,m,dd]=iso.split('-'); return `${dd}.${m}.${y}`; }
function esc(s){ return String(s??'').replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

function toast(msg){
  let t = document.getElementById('toast');
  if (!t){ t = document.createElement('div'); t.id='toast'; t.className='toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(()=>t.classList.remove('show'), 2200);
}

function statusBadge(s){
  const map = { pending:['b-warn','Ожидает'], confirmed:['b-ok','Согласовано'], cancelled:['b-danger','Отменено'], completed:['b-info','Проведено'], new:['b-warn','Новый'], processing:['b-info','В работе'], done:['b-ok','Выполнено'], paid:['b-ok','Оплачено'], debt:['b-danger','Долг'], scheduled:['b-gold','Запланировано'] };
  const [c,t] = map[s] || ['b-gold', s];
  return `<span class="badge ${c}">${t}</span>`;
}

const NAV = [
  { href:'index.html', label:'Главная' },
  { href:'services.html', label:'Услуги' },
  { href:'shop.html', label:'Магазин' },
  { href:'cabinet.html', label:'Личный кабинет' },
];
function roleLabel(r){ return { client:'Клиент', trainer:'Тренер', manager:'Менеджер', owner:'Коневладелец', admin:'Администратор', director:'Директор' }[r] || r; }

function renderChrome(active){
  const user = currentUser();
  const nav = document.getElementById('mainNav');
  if (nav) nav.innerHTML = NAV.map(n => `<a href="${n.href}" class="nav-link ${n.href===active?'active':''}">${n.label}</a>`).join('');
  const aw = document.getElementById('authWrapper');
  if (aw){
    if (user) aw.innerHTML = `<span class="user-name">${esc(user.name)} · ${roleLabel(user.role)}</span><button class="auth-button" onclick="logout()">Выйти</button>`;
    else aw.innerHTML = `<a href="login.html" class="auth-button">Войти / Регистрация</a>`;
  }
  if (!document.getElementById('siteFooter')) {
    const footer = document.createElement('footer');
    footer.id = 'siteFooter';
    footer.style.cssText = 'margin-top: 60px; padding: 40px 20px; text-align: center; border-top: 1px solid #333; width: 100%;';
    const mapUrl = db().siteSettings?.yandexMapUrl || 'https://yandex.ru/maps/?text=поселок Оредеж';
    footer.innerHTML = `
      <div style="font-family: 'Singfried Regular', serif; font-size: 28px; color: var(--gold); margin-bottom: 15px;">Больше, чем просто услуги.<br>Это — наш образ жизни.</div>
      <a href="${mapUrl}" target="_blank" class="btn-outline btn-sm" style="margin-top: 10px;">📍 Мы на карте</a>
      <div style="margin-top: 25px; color: #555; font-size: 12px;">© E&E — Черное Золото</div>
    `;
    document.body.appendChild(footer);
  }
}

function requireRole(allowed){
  const u = currentUser();
  if (!u){ location.href='login.html'; return null; }
  if (u.role === 'director') return u;
  if (!allowed.includes(u.role)){ location.href='cabinet.html'; return null; }
  return u;
}

const MONTHS = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
function renderCalendar(containerId, events = []) { /* код календаря */ }
function getContactsFor(role) {
  const d = db();
  if (role === 'director' || role === 'admin') return d.users;
  if (role === 'trainer') return d.users.filter(u => u.role === 'client');
  if (role === 'manager') return d.users.filter(u => u.role === 'client');
  if (role === 'client') return d.users.filter(u => u.role === 'trainer' || u.role === 'manager');
  return [];
}
function trainerSlots(trainerId, date){ /* код слотов */ }