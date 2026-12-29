document.documentElement.classList.add('js-room');

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = {
  content: null,
  projectFilter: '全部',
  featuredFilter: '全部',
  library: { medium: null, status: 'all', query: '', limit: 12, lastRandomId: null },
  mapView: 'china',
  mapZoom: 1,
  mapCenter: null,
  mapData: { countries: null, cities: null },
  activeZone: 'room',
  speechTimer: null
};

const workroomState = { openFolder: null, activeTab: {} };
const sofaState = { traitIndex: -1, collabIndex: -1, noteTimer: null, calendarTimer: null, musicPlaying: false, lampBright: false, calendarView: null, calendarSelectedDate: null };

const ZONES = ['work', 'screening', 'archive', 'travel', 'about', 'contact'];
const VIRTUAL_ZONES = { collection: ['screening', 'archive'] };
const ZONE_TITLES = {
  work: '工作间 · 经历与项目',
  screening: '放映角 · 精选文娱',
  archive: '暹罗档案柜 · 全量片库',
  collection: '放映角 · 档案柜 · 文娱片库',
  travel: '航行图 · 旅行足迹',
  about: '沙发角 · 关于我',
  contact: '门边信箱 · 联系与简历'
};
function isNavigableZone(id) { return id === 'room' || id === 'collection' || ZONES.includes(id); }
function zoneSectionIds(zone) { return zone === 'collection' ? VIRTUAL_ZONES.collection : [zone]; }
let zoneDialog = null;
let zoneDialogBody = null;
let zoneDialogScroll = null;
let catWalker = null;
let catPos = { x: 642, y: 610 };
let catFacing = 1;
let catTimer = null;
let mapPanState = null;

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function formatNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) ? new Intl.NumberFormat('zh-CN').format(num) : esc(value);
}

function listTags(tags = [], className = 'tag-row') {
  if (!tags.length) return '';
  return `<div class="${className}">${tags.map((tag) => `<span class="tag">${esc(tag)}</span>`).join('')}</div>`;
}

function mediumName(id) {
  return state.content.library.categories.find((item) => item.id === id)?.name || id || '其他';
}

function mediumGlyph(name = '') {
  if (name.includes('漫画')) return '漫';
  if (name.includes('小说') || name.includes('名著')) return '书';
  if (name.includes('动画')) return '动';
  if (name.includes('电影')) return '影';
  if (name.includes('电视')) return '剧';
  if (name.includes('综艺')) return '综';
  if (name.includes('音乐剧')) return '♪';
  if (name.includes('话剧')) return '台';
  if (name.includes('舞剧')) return '舞';
  return '✦';
}

function ticketWorkTitle(title = '') {
  const value = String(title || '未命名作品').trim();
  return value.startsWith('《') && value.endsWith('》') ? value : `《${value}》`;
}

function ticketIcon(name = '') {
  const medium = String(name || '');
  if (medium.includes('音乐剧')) return '<span class="ticket-icon-note" aria-hidden="true">♪</span>';
  if (medium.includes('电影') || medium.includes('动画') || medium.includes('电视')) return `<svg class="ticket-icon ticket-icon-videotape" viewBox="0 0 64 64" shape-rendering="crispEdges" aria-hidden="true">
    <path d="M7 18H57V49H7Z" fill="#c9b8a4" stroke="#433730" stroke-width="3"/>
    <path d="M12 13H52V18H12Z" fill="#433730"/>
    <path d="M14 23H50V39H14Z" fill="#fff5e4" stroke="#433730" stroke-width="2.5"/>
    <circle cx="23" cy="31" r="6" fill="#65554c"/><circle cx="23" cy="31" r="2" fill="#fff5e4"/>
    <circle cx="41" cy="31" r="6" fill="#65554c"/><circle cx="41" cy="31" r="2" fill="#fff5e4"/>
    <path d="M29 29H35V33H29Z" fill="#8d7768"/>
    <path d="M19 42H45V47H19Z" fill="#8d7768" stroke="#433730" stroke-width="2"/>
  </svg>`;
  if (medium.includes('网络小说')) return `<svg class="ticket-icon ticket-icon-webnovel" viewBox="0 0 64 64" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="16" y="6" width="31" height="52" rx="4" fill="#eee0d1" stroke="#433730" stroke-width="3"/>
    <rect x="20" y="12" width="23" height="35" fill="#e7b5c1" stroke="#433730" stroke-width="2.5"/>
    <path d="M24 17H39V20H24Z" fill="#fff5e4"/>
    <path d="M24 25H38V28H24Z" fill="#765d51"/>
    <path d="M24 31H39V34H24Z" fill="#765d51"/>
    <path d="M24 37H35V40H24Z" fill="#765d51"/>
    <path d="M27 50H37V54H27Z" fill="#433730"/>
    <path d="M48 14Q56 22 48 30M53 11Q63 22 53 33" fill="none" stroke="#7d98a1" stroke-width="2.5" stroke-linecap="square"/>
  </svg>`;
  if (medium.includes('文学小说') || medium.includes('文学') || medium.includes('名著')) return `<svg class="ticket-icon ticket-icon-openbook" viewBox="0 0 64 64" shape-rendering="crispEdges" aria-hidden="true">
    <path d="M6 16L20 13L32 19L44 13L58 16V48L44 45L32 51L20 45L6 48Z" fill="#fff5e4" stroke="#433730" stroke-width="3" stroke-linejoin="miter"/>
    <path d="M32 19V51" fill="none" stroke="#433730" stroke-width="2.5"/>
    <path d="M11 23L25 21M11 30L25 28M11 37L25 35M39 21L53 23M39 28L53 30M39 35L53 37" fill="none" stroke="#9b7e68" stroke-width="2"/>
    <path d="M10 49L20 47L32 52L44 47L55 49" fill="none" stroke="#c5a27d" stroke-width="2"/>
  </svg>`;
  if (medium.includes('书籍')) return `<svg class="ticket-icon ticket-icon-closedbook" viewBox="0 0 64 64" shape-rendering="crispEdges" aria-hidden="true">
    <path d="M18 10H47L55 18V54H20L12 46V10Z" fill="#d7c5aa" stroke="#433730" stroke-width="3" stroke-linejoin="miter"/>
    <path d="M18 10H47V46H18Z" fill="#aab9a1" stroke="#433730" stroke-width="3" stroke-linejoin="miter"/>
    <path d="M47 10L55 18V54L47 46Z" fill="#f2e6d3" stroke="#433730" stroke-width="3" stroke-linejoin="miter"/>
    <path d="M12 10L18 16V46L12 46Z" fill="#85967f" stroke="#433730" stroke-width="3" stroke-linejoin="miter"/>
    <rect x="24" y="19" width="17" height="6" fill="#fff5e4" stroke="#433730" stroke-width="2"/>
    <path d="M24 32H39V35H24Z" fill="#5f534a"/>
    <path d="M24 38H34V41H24Z" fill="#5f534a"/>
  </svg>`;
  if (medium.includes('话剧')) return `<svg class="ticket-icon ticket-icon-stage" viewBox="0 0 64 64" shape-rendering="crispEdges" aria-hidden="true">
    <path d="M27 14L17 44H47L37 14Z" fill="#f2d9a8"/>
    <rect x="28" y="6" width="8" height="9" rx="1" fill="#b68d67" stroke="#433730" stroke-width="2.5"/>
    <path d="M5 17H15V44H5Z" fill="#d8a4aa" stroke="#433730" stroke-width="3" stroke-linejoin="miter"/>
    <path d="M49 17H59V44H49Z" fill="#d8a4aa" stroke="#433730" stroke-width="3" stroke-linejoin="miter"/>
    <path d="M15 39H49V44H15Z" fill="#8a6558" stroke="#433730" stroke-width="2.5"/>
    <rect x="5" y="44" width="54" height="8" fill="#7d6658" stroke="#433730" stroke-width="3"/>
    <path d="M24 47H25M40 47H41" fill="none" stroke="#e4c9a8" stroke-width="2"/>
  </svg>`;
  if (medium.includes('漫画')) return `<svg class="ticket-icon ticket-icon-comic" viewBox="0 0 64 64" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="8" y="8" width="48" height="48" rx="3" fill="#fff5e4" stroke="#433730" stroke-width="3"/>
    <path d="M32 8V56M8 32H56" fill="none" stroke="#433730" stroke-width="3"/>
    <rect x="13" y="13" width="14" height="14" fill="#e7a7b4" stroke="#433730" stroke-width="2"/>
    <circle cx="20" cy="20" r="3.5" fill="#fff5e4" stroke="#433730" stroke-width="1.5"/>
    <path d="M37 14H51V25H45L41 30V25H37Z" fill="#fff5e4" stroke="#433730" stroke-width="2.5" stroke-linejoin="miter"/>
    <path d="M44 17V21" fill="none" stroke="#433730" stroke-width="2.5"/>
    <rect x="43" y="23" width="2" height="2" fill="#433730"/>
    <path d="M13 38H23L28 48M29 37H50M29 42H46M13 45H24" fill="none" stroke="#6e584b" stroke-width="2.5"/>
  </svg>`;
  return `<span class="ticket-icon-note" aria-hidden="true">${esc(mediumGlyph(medium))}</span>`;
}
function normalizeText(value = '') {
  return String(value).toLowerCase().replace(/\s+/g, '');
}

let toastTimer = null;
function toast(message) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2200);
}

async function init() {
  try {
    const response = await fetch('./content/site-content.json', { cache: 'no-store' });
    if (!response.ok) throw new Error(`内容加载失败：${response.status}`);
    state.content = await response.json();
    await loadMapData();
    renderAll();
    await injectRoomScene();
    setupZoneWindows();
    setupInteractions();
    setupMapPan();
    setupRoom();
    setupReveal();
    setupPetGuide();
    setupCatWander();
    const initialZone = location.hash.replace('#', '');
    if (isNavigableZone(initialZone) && initialZone !== 'room') setTimeout(() => openZone(initialZone), 80);
  } catch (error) {
    console.error(error);
    const title = $('#hero-title');
    if (title) title.textContent = '小屋暂时没有打开';
    const text = $('#hero-text');
    if (text) text.textContent = '内容文件加载失败。请确认页面是通过本地服务打开，而不是直接双击 HTML 文件。';
    toast('内容加载失败，请刷新页面重试');
  }
}

async function loadMapData() {
  try {
    const [countries, cities] = await Promise.all([
      fetch('./assets/maps/world-countries.json', { cache: 'no-store' }).then((response) => response.json()),
      fetch('./assets/maps/china-cities.json', { cache: 'no-store' }).then((response) => response.json())
    ]);
    state.mapData = { countries, cities };
  } catch (error) {
    console.error('地图数据加载失败', error);
    state.mapData = { countries: { features: [] }, cities: { features: [] } };
  }
}

async function injectRoomScene() {
  const slot = $('#hero-room-slot');
  if (!slot) return;
  try {
    const response = await fetch('./assets/room/room-scene.svg', { cache: 'no-store' });
    if (!response.ok) throw new Error(`房间加载失败：${response.status}`);
    slot.innerHTML = await response.text();
  } catch (error) {
    console.error(error);
    slot.innerHTML = '<div class="room-loading room-load-error"><span class="empty-cat">· ᴥ ·</span><strong>小屋暂时没能打开</strong><br>刷新页面再试一次。</div>';
  }
}

function renderAll() {
  renderSite();
  renderWorkroom();
  renderFeatured();
  renderLibrary();
  renderTravel();
  renderAbout();
  renderContact();
}

function renderSite() {
  const { site, guide } = state.content;
  document.title = site.seo?.title || `${site.ownerName}｜${site.title}`;
  const desc = $('meta[name="description"]');
  if (desc) desc.setAttribute('content', site.seo?.description || site.heroText || '');
  $('#brand-title').textContent = site.title;
  $('#brand-subtitle').textContent = site.subtitle;
  const heroRole = $('#hero-role');
  const heroTitle = $('#hero-title');
  const heroText = $('#hero-text');
  const heroStatus = $('#hero-status');
  const heroTags = $('#hero-tags');
  if (heroRole) heroRole.textContent = `${site.ownerName} · ${site.role}`;
  if (heroTitle) heroTitle.innerHTML = String(site.heroTitle || '').split('\n').map(esc).join('<br>');
  if (heroText) heroText.textContent = site.heroText || '';
  if (heroStatus) heroStatus.textContent = `${site.availability} · ${site.school}`;
  if (heroTags) heroTags.innerHTML = (site.heroTags || []).map((tag) => `<span class="tag">${esc(tag)}</span>`).join('');
  const resumeLinks = ['#header-resume', '#hero-resume', '#contact-resume'];
  resumeLinks.forEach((selector) => {
    const link = $(selector);
    if (link) link.href = site.resumeUrl || '#';
  });
  const date = document.querySelector('#last-updated');
  if (date && state.content.meta?.lastUpdated) {
    date.textContent = `内容更新于 ${String(state.content.meta.lastUpdated).replaceAll('-', '.')}`;
  }
  const speech = $('#cat-speech');
  if (speech) speech.textContent = guide?.intro || '欢迎来我的小屋。';
  const petText = $('#pet-text');
  if (petText) petText.textContent = guide?.tips?.room || '小茴在房间里等你';
}

function renderWorkroom() {
  const root = $('#workroom-root');
  const workroom = state.content.workroom;
  if (!root || !workroom) return;
  const title = $('#work-title');
  if (title && workroom.headline) title.textContent = workroom.headline;
  const lead = $('.workroom-head .section-lead');
  if (lead && workroom.lead) lead.textContent = workroom.lead;
  const profile = workroom.profile || {};
  const folder = workroomState.openFolder ? workroom.folders?.find((item) => item.id === workroomState.openFolder) : null;
  ensureWorkroomTab(folder);
  root.innerHTML = `
    <div class="badge-dossier-grid reveal is-visible">
      <article class="staff-badge">
        <span class="badge-clip" aria-hidden="true"></span>
        <div class="badge-avatar ${profile.avatar ? 'has-image' : ''}">${profileAvatar(profile)}</div>
        <p class="badge-role">${esc(profile.roleTag || 'PRODUCT OPS INTERN')}</p>
        <h3 class="badge-name">${esc(profile.name || '')}</h3>
        <div class="badge-barcode" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
        <p class="badge-id">STAFF PASS · XIAOHUI'S ROOM</p>
      </article>
      <article class="profile-dossier">
        <div class="dossier-head"><div><p class="mini-label">MY PROFILE</p><h3>我的档案</h3></div><span class="dossier-tag">仅以此记录我</span></div>
        <div class="profile-grid">
          ${profileItem('出生年月', profile.birth)}
          ${profileItem('MBTI', profile.mbti, 'mbti')}
          ${profileItem('就读学校', profile.school)}
          ${profileItem('专业', profile.major)}
          ${profileItem('籍贯', profile.hometown)}
          ${profileItem('电话', profile.phone, 'phone')}
          ${profileItem('邮箱', profile.email, 'email', true)}
        </div>
        <div class="self-evaluation"><p class="mini-label">SELF-EVALUATION</p><h4>自我评价</h4><p>${esc(profile.selfEvaluation || '')}</p></div>
      </article>
    </div>
    <div class="folder-area reveal is-visible">
      <div class="folder-shelf">
        ${(workroom.folders || []).map((item) => folderModule(item)).join('')}
      </div>
      <div id="workroom-page-stage" class="open-folder-stage" ${folder ? '' : 'hidden'}>
        ${folder ? openFolderPage(folder) : ''}
      </div>
    </div>`;
}

function ensureWorkroomTab(folder) {
  if (!folder) return;
  if (!folder.tabs?.length) { workroomState.activeTab[folder.id] = null; return; }
  if (!folder.tabs.some((tab) => tab.id === workroomState.activeTab[folder.id])) {
    workroomState.activeTab[folder.id] = folder.tabs[0].id;
  }
}

function profileItem(label, value, kind = '', wide = false) {
  const safe = esc(value || '—');
  const content = kind === 'email' && value ? `<a href="mailto:${esc(value)}">${safe}</a>` : kind === 'phone' && value ? `<a href="tel:${esc(value)}">${safe}</a>` : kind === 'mbti' ? `<span class="mbti-pill">${safe}</span>` : safe;
  return `<div class="profile-item ${wide ? 'is-wide' : ''}"><span>${esc(label)}</span><strong>${content}</strong></div>`;
}

function profileAvatar(profile) {
  if (profile.avatar) return `<img src="${esc(profile.avatar)}" alt="${esc(profile.name || '')} 的像素头像">`;
  return `<svg viewBox="0 0 160 160" role="img" aria-label="像素个人像预留位">
    <defs><pattern id="avatarCheck" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="#d6d8ba"/><rect width="10" height="10" fill="#c6cba8"/><rect x="10" y="10" width="10" height="10" fill="#c6cba8"/></pattern></defs>
    <rect width="160" height="160" fill="url(#avatarCheck)"/>
    <g shape-rendering="crispEdges">
      <rect x="46" y="138" width="68" height="18" fill="#6a4a3b"/>
      <rect x="52" y="132" width="56" height="18" fill="#b8c7a6"/>
      <rect x="71" y="124" width="18" height="16" fill="#f1c49f"/>
      <rect x="42" y="50" width="76" height="78" fill="#6a4a3b"/>
      <rect x="48" y="56" width="64" height="66" fill="#f1c49f"/>
      <rect x="44" y="38" width="72" height="34" fill="#6a4a3b"/>
      <rect x="38" y="52" width="12" height="44" fill="#6a4a3b"/>
      <rect x="110" y="52" width="12" height="44" fill="#6a4a3b"/>
      <rect x="54" y="68" width="8" height="10" fill="#5b4034"/><rect x="90" y="68" width="8" height="10" fill="#5b4034"/>
      <rect x="56" y="68" width="3" height="3" fill="#fffdf7"/><rect x="92" y="68" width="3" height="3" fill="#fffdf7"/>
      <rect x="52" y="88" width="14" height="8" fill="#e9a9a0"/><rect x="94" y="88" width="14" height="8" fill="#e9a9a0"/>
      <rect x="74" y="90" width="12" height="4" fill="#d98f87"/>
      <rect x="64" y="97" width="8" height="4" fill="#6a4a3b"/><rect x="72" y="101" width="16" height="4" fill="#6a4a3b"/><rect x="88" y="97" width="8" height="4" fill="#6a4a3b"/>
      <rect x="132" y="20" width="8" height="8" fill="#fff6eb"/><rect x="128" y="24" width="16" height="8" fill="#fff6eb"/><rect x="132" y="32" width="8" height="8" fill="#fff6eb"/>
    </g>
  </svg>`;
}

function folderArt() {
  return `<svg viewBox="0 0 112 84" aria-hidden="true" shape-rendering="crispEdges">
    <path class="folder-back" d="M5 17h36l10 10h56v50H5z"/>
    <rect class="folder-paper" x="20" y="22" width="76" height="48"/>
    <path class="folder-front" d="M5 36h102v41H5z"/>
    <g class="folder-beads">
      <rect x="15" y="45" width="7" height="7"/><rect x="27" y="45" width="7" height="7"/><rect x="39" y="45" width="7" height="7"/>
      <rect x="15" y="57" width="7" height="7"/><rect x="27" y="57" width="7" height="7"/><rect x="39" y="57" width="7" height="7"/>
    </g>
    <rect class="folder-label" x="62" y="44" width="32" height="24"/>
    <g class="folder-paw"><rect x="70" y="53" width="14" height="9"/><rect x="67" y="49" width="4" height="5"/><rect x="72" y="46" width="4" height="5"/><rect x="78" y="46" width="4" height="5"/><rect x="83" y="49" width="4" height="5"/></g>
  </svg>`;
}

function folderModule(folder) {
  const isOpen = workroomState.openFolder === folder.id;
  ensureWorkroomTab(folder);
  const activeId = workroomState.activeTab[folder.id];
  return `<article class="folder-module color-${esc(folder.color || 'apricot')} ${isOpen ? 'is-open' : ''}" data-folder-module="${esc(folder.id)}">
    <button class="folder-cover" type="button" data-folder-toggle="${esc(folder.id)}" aria-expanded="${isOpen}">
      <span class="folder-cover-meta"><span class="mini-label">${esc(folder.subtitle || '')}</span><span class="folder-state">${isOpen ? '正在翻阅' : '点击索引贴翻页'}</span></span>
      <span class="folder-art">${folderArt()}</span>
      <span class="folder-title">${esc(folder.title || '')}</span>
      <span class="folder-hint">${isOpen ? '点击右侧索引贴继续翻页' : '右侧索引贴贴在文件夹上'}</span>
    </button>
    <div class="folder-tabs" role="tablist" aria-label="${esc(folder.title || '')}索引贴">
      ${(folder.tabs || []).map((tab) => `<button type="button" role="tab" class="index-tab ${isOpen && activeId === tab.id ? 'is-active' : ''}" aria-selected="${isOpen && activeId === tab.id}" data-folder-tab="${esc(folder.id)}" data-tab-id="${esc(tab.id)}"><span>${esc(tab.label)}</span></button>`).join('')}
    </div>
  </article>`;
}

function openFolderPage(folder) {
  ensureWorkroomTab(folder);
  const tabs = folder.tabs || [];
  const activeId = workroomState.activeTab[folder.id];
  const tab = tabs.find((item) => item.id === activeId) || tabs[0];
  if (!tab) return '';
  const index = tabs.findIndex((item) => item.id === tab.id);
  if (folder.id === 'design') return openDesignFolderPage(folder, tab, index, tabs.length);
  return `<div class="open-folder-head">
      <div><p class="mini-label">${esc(folder.subtitle || 'OPEN FOLDER')}</p><h3>${esc(folder.title || '')}</h3></div>
      <span class="folder-page-count">${String(index + 1).padStart(2, '0')} / ${String(tabs.length).padStart(2, '0')}</span>
    </div>
    <div class="work-page" role="tabpanel" aria-label="${esc(tab.title || tab.label || '')}">
      <div class="work-page-heading">
        <div><p class="mini-label">${esc(folder.title || '')} · ${esc(tab.typeLabel || '')}</p><h3>${esc(tab.title || tab.label || '')}</h3><p class="work-page-meta">${[tab.role, tab.period].filter(Boolean).map(esc).join(' · ')}</p></div>
        <span class="work-page-stamp">${esc(tab.typeLabel || 'FILE')}</span>
      </div>
      <p class="work-page-intro">${esc(tab.intro || '')}</p>
      <div class="work-page-content">
        <section class="work-page-text"><h4>我做了什么</h4><ul class="work-bullets">${(tab.bullets || []).map((bullet) => `<li>${esc(bullet)}</li>`).join('')}</ul></section>
        ${(tab.highlights || []).length ? `<aside class="work-page-highlights">${tab.highlights.map((item) => `<div class="work-highlight"><span>${esc(item.label || '')}</span><strong>${esc(item.value || '')}</strong></div>`).join('')}</aside>` : ''}
      </div>
      ${renderMediaSlots(tab.media || [], folder.id, tab.id)}
    </div>`;
}

function mediaOpenButton(folderId, tabId, index, label, inner) {
  return `<button type="button" class="media-open-button" data-open-media data-folder-id="${esc(folderId)}" data-tab-id="${esc(tabId)}" data-media-index="${index}" aria-label="${esc(label)}">${inner}<span class="media-zoom-hint" aria-hidden="true">↗ 点击查看</span></button>`;
}

function imageMediaInner(item, index, altText) {
  return item.src
    ? `<img src="${esc(item.src)}" alt="${esc(altText)}" loading="lazy">`
    : '<span class="image-placeholder"><span class="placeholder-icon" aria-hidden="true">▧</span><strong>图片预留位</strong><small>点击单独打开这一格</small></span>';
}

function videoMediaInner(item, index) {
  if (!item.src) {
    return `<span class="video-placeholder"><span class="play-pixel" aria-hidden="true">▶</span><strong>视频预留位 ${String(index + 1).padStart(2, '0')}</strong><small>点击单独打开视频位</small></span>`;
  }
  return `<span class="video-thumb-wrap"><video class="video-thumb" ${item.poster ? `poster="${esc(item.poster)}"` : ''} muted preload="metadata" playsinline><source src="${esc(item.src)}" type="video/mp4"></video><span class="video-thumb-overlay" aria-hidden="true">▶</span></span>`;
}

function openDesignFolderPage(folder, tab, index, total) {
  const mode = tab.displayMode || 'gallery';
  let content = '';
  if (mode === 'notes') content = renderAccountNotes(tab.media || [], folder.id, tab.id);
  else if (mode === 'videos') content = renderVideoGallery(tab.media || [], folder.id, tab.id);
  else content = renderImageGallery(tab.media || [], folder.id, tab.id);
  return `<div class="work-page work-page-media-only" role="tabpanel" aria-label="${esc(tab.label || '设计作品')}">
    <span class="folder-page-count media-page-count">${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}</span>
    ${content}
  </div>`;
}

function renderImageGallery(media, folderId, tabId) {
  if (!media.length) return '<div class="media-empty">还没有图片预留位，可在编辑室添加。</div>';
  return `<div class="work-media-grid image-gallery-grid ${media.length > 4 ? 'is-dense' : ''}">${media.map((item, index) => `
    <figure class="media-slot is-image image-only-slot">
      ${mediaOpenButton(folderId, tabId, index, `打开图片 ${index + 1}`, imageMediaInner(item, index, `图片 ${index + 1}`))}
    </figure>`).join('')}</div>`;
}

function renderVideoGallery(media, folderId, tabId) {
  if (!media.length) return '<div class="media-empty">还没有视频预留位，可在编辑室添加。</div>';
  return `<div class="work-media-grid video-gallery-grid">${media.map((item, index) => `
    <figure class="media-slot is-video video-only-slot">
      ${mediaOpenButton(folderId, tabId, index, `打开视频 ${index + 1}`, videoMediaInner(item, index))}
    </figure>`).join('')}</div>`;
}

function renderAccountNotes(media, folderId, tabId) {
  if (!media.length) return '<div class="media-empty">还没有图片预留位，可在编辑室添加。</div>';
  return `<div class="account-media-list">${media.map((item, index) => {
    const text = (item.description || '').trim();
    return `<article class="account-media-item">
      <figure class="media-slot is-image account-image-slot">
        ${mediaOpenButton(folderId, tabId, index, `打开账号运营图片 ${index + 1} 和说明`, imageMediaInner(item, index, `账号运营图片 ${index + 1}`))}
      </figure>
      <div class="account-note-slot ${text ? 'has-text' : ''}">
        <span class="note-slot-label">说明预留位 · 约 500 字</span>
        ${text ? `<p>${esc(text)}</p>` : '<div class="note-ruled-placeholder" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>'}
      </div>
    </article>`;
  }).join('')}</div>`;
}

function renderMediaSlots(media, folderId, tabId) {
  if (!media.length) return '<p class="media-empty">这个页面还没有放置图片或视频。</p>';
  return `<div class="work-media-grid">${media.map((item, index) => {
    const caption = item.caption || (item.type === 'video' ? '视频预留位' : '图片预留位');
    if (item.type === 'video') {
      return `<figure class="media-slot is-video">${mediaOpenButton(folderId, tabId, index, `打开视频 ${index + 1}`, videoMediaInner(item, index))}<figcaption>${esc(caption)}</figcaption></figure>`;
    }
    return `<figure class="media-slot is-image">${mediaOpenButton(folderId, tabId, index, `打开图片 ${index + 1}`, imageMediaInner(item, index, caption))}<figcaption>${esc(caption)}</figcaption></figure>`;
  }).join('')}</div>`;
}

function renderStats() {
  const target = $('#quick-stats');
  if (!target) return;
  target.innerHTML = (state.content.site.quickStats || []).map((item) => `
    <div class="stat-card">
      <div class="stat-number"><strong>${esc(item.value)}</strong><span>${esc(item.unit || '')}</span></div>
      <p class="stat-label">${esc(item.label || '')}</p>
      <p class="stat-note">${esc(item.note || '')}</p>
    </div>
  `).join('');
}

function renderExperience() {
  const target = $('#experience-list');
  if (!target) return;
  target.innerHTML = (state.content.experience || []).map((exp, index) => `
    <article class="exp-card" data-index="EXPERIENCE 0${index + 1}">
      <div class="exp-head">
        <div>
          <h3 class="exp-org">${esc(exp.org)}</h3>
          <p class="exp-role">${esc(exp.role)}</p>
        </div>
        <p class="exp-period">${esc(exp.period || '')}</p>
      </div>
      <p class="exp-summary">${esc(exp.summary || '')}</p>
      ${listTags(exp.tags || [], 'exp-tags tag-row')}
    </article>
  `).join('');
}
function renderProjectFilters() {
  const target = $('#project-filters');
  if (!target) return;
  const categories = ['全部', ...new Set((state.content.projects || []).flatMap((project) => project.categories || []))];
  target.innerHTML = categories.map((category) => `
    <button type="button" class="filter-chip ${state.projectFilter === category ? 'is-active' : ''}" data-project-filter="${esc(category)}" aria-pressed="${state.projectFilter === category}">${esc(category)}</button>
  `).join('');
}

function projectCover(project) {
  if (project.cover) {
    return `<img src="${esc(project.cover)}" alt="${esc(project.coverAlt || project.title)}" loading="lazy">`;
  }
  return `
    <div class="cover-placeholder palette-${esc(project.palette || 'apricot')}">
      <span class="cover-symbol">${esc((project.label || 'CASE').split('·')[0].trim().slice(0, 6))}</span>
      <span class="cover-caption">图片预留位 · 可在编辑室上传</span>
    </div>`;
}

function renderProjects() {
  const target = $('#project-grid');
  if (!target) return;
  const projects = (state.content.projects || []).filter((project) => state.projectFilter === '全部' || (project.categories || []).includes(state.projectFilter));
  target.innerHTML = projects.map((project) => `
    <article class="project-card" data-label="${esc(project.label || 'PROJECT')}" data-project-id="${esc(project.id)}">
      <div class="project-cover">${projectCover(project)}</div>
      <div class="project-body">
        <h3 class="project-title">${esc(project.title)}</h3>
        <p class="project-meta">${esc(project.role || '')} ${project.period ? `<span class="project-period">· ${esc(project.period)}</span>` : ''}</p>
        <p class="project-summary">${esc(project.summary || '')}</p>
        <div class="project-metrics">
          ${(project.metrics || []).slice(0, 4).map((metric) => `
            <div class="project-metric"><strong>${esc(metric.value)}</strong><span>${esc(metric.label)}</span></div>
          `).join('')}
        </div>
        <div class="project-foot">
          ${listTags((project.categories || []).slice(0, 2))}
          <button class="project-open" type="button" data-open-project="${esc(project.id)}">打开案例 <span aria-hidden="true">↗</span></button>
        </div>
      </div>
    </article>
  `).join('');
}

function renderFeaturedFilters() {
  const target = $('#featured-filters');
  if (!target) return;
  const mediums = ['全部', ...new Set((state.content.featured || []).map((item) => item.medium).filter(Boolean))];
  target.innerHTML = mediums.map((medium) => `
    <button type="button" class="filter-chip ${state.featuredFilter === medium ? 'is-active' : ''}" data-featured-filter="${esc(medium)}" aria-pressed="${state.featuredFilter === medium}">${esc(medium)}</button>
  `).join('');
}

function ticketCover(item) {
  if (item.cover) return `<img class="ticket-cover-image" src="${esc(item.cover)}" alt="${esc(item.title)} 封面" loading="lazy">`;
  return `<span class="ticket-cover-placeholder" aria-hidden="true"><svg viewBox="0 0 64 64" shape-rendering="crispEdges"><rect x="9" y="12" width="46" height="40" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="5 4"/><circle cx="23" cy="24" r="4" fill="currentColor"/><path d="M14 45L27 33L34 40L41 32L51 45Z" fill="currentColor"/></svg></span>`;
}

function featuredPalette(medium = '') {
  if (medium.includes('漫画') || medium.includes('网络小说')) return 'rose';
  if (medium.includes('电影') || medium.includes('动画') || medium.includes('剧')) return 'blue';
  if (medium.includes('书') || medium.includes('文学')) return 'sage';
  return 'apricot';
}

function renderFeatured() {
  const target = $('#featured-grid');
  if (!target) return;
  const items = state.content.featured || [];
  if (!items.length) {
    target.innerHTML = `<div class="library-empty" style="grid-column:1/-1"><span class="empty-cat">· ᴥ ·</span><strong>这里还没有内容</strong><p>打开编辑室，把作品放进来吧。</p></div>`;
    return;
  }
  target.innerHTML = items.map((item, index) => `
    <button type="button" class="ticket-card palette-${featuredPalette(item.medium)}" data-featured-id="${esc(item.id)}" aria-label="打开 ${esc(ticketWorkTitle(item.title))}">
      ${ticketCover(item)}
      <span class="ticket-stub"><strong>${esc(item.medium || '作品')}</strong><span>OUTPUT ${String(index + 1).padStart(2, '0')}</span></span>
      <span class="ticket-main">
        <span class="ticket-topline"><span class="ticket-medium">${ticketIcon(item.medium)}${esc(item.medium || '作品')}</span></span>
        <h3 class="ticket-title">${esc(ticketWorkTitle(item.title))}</h3>
      </span>
    </button>`).join('');
}

function renderLibrary() {
  renderLibraryDrawers();
  renderLibraryList();
}

function renderLibraryDrawers() {
  const target = $('#archive-drawers');
  if (!target) return;
  target.innerHTML = (state.content.library.categories || []).map((category) => {
    const active = state.library.medium === category.id;
    return `<button type="button" class="drawer-card accent-${esc(category.accent || 'apricot')} ${active ? 'is-active' : ''}" data-medium="${esc(category.id)}" aria-pressed="${active}" aria-label="${active ? '已拉开' : '拉开'}${esc(category.name)}抽屉">
      <span class="drawer-handle paw-handle" aria-hidden="true"><svg viewBox="0 0 44 34" shape-rendering="crispEdges"><g fill="currentColor"><rect x="15" y="18" width="14" height="11"/><rect x="9" y="13" width="5" height="7"/><rect x="16" y="7" width="5" height="9"/><rect x="23" y="7" width="5" height="9"/><rect x="30" y="13" width="5" height="7"/></g></svg></span>
      <span class="drawer-name">${esc(category.name)}</span>
      <span class="drawer-state">${active ? '已拉开' : '点击拉开'}</span>
    </button>`;
  }).join('');
}

function filteredLibraryEntries() {
  const { medium, status, query } = state.library;
  if (!medium) return [];
  const q = normalizeText(query);
  return (state.content.library.entries || []).filter((entry) => {
    if (entry.medium !== medium) return false;
    if (status !== 'all' && entry.status !== status) return false;
    if (!q) return true;
    const haystack = normalizeText([entry.title, entry.creator, entry.year, entry.thought, ...(entry.tags || [])].filter(Boolean).join(' '));
    return haystack.includes(q);
  });
}

function libraryRow(entry, index) {
  const medium = mediumName(entry.medium);
  return `
    <button type="button" class="library-row" data-entry-id="${esc(entry.id)}" aria-label="打开 ${esc(entry.title)} 的思考档案">
      <span class="row-index">${String(index + 1).padStart(2, '0')}</span>
      <span class="row-title"><span class="row-title-text">${esc(entry.title)}</span>${entry.sample ? '<span class="sample-badge">示例</span>' : ''}</span>
      <span class="row-medium">${esc(medium)}</span>
      <span class="row-status" data-status="${esc(entry.status || '看完')}">${esc(entry.status || '看完')}</span>
      <span class="row-thought">${esc(entry.thought || '这一条还没有写下想法。')}</span>
      <span class="row-arrow">看想法 →</span>
    </button>`;
}

function renderLibraryList() {
  const list = $('#library-list');
  const title = $('#library-panel-title');
  const sub = $('#library-panel-sub');
  const more = $('#library-more');
  const panel = $('#catalog-panel');
  if (!list || !panel) return;
  const { medium, limit } = state.library;
  const category = (state.content.library.categories || []).find((item) => item.id === medium);
  if (!category) {
    panel.hidden = true;
    list.innerHTML = '';
    if (more) more.hidden = true;
    return;
  }
  panel.hidden = false;
  panel.className = `catalog-panel theme-${category.accent || 'apricot'}`;
  const allFiltered = filteredLibraryEntries();
  const visible = allFiltered.slice(0, limit);
  if (title) title.textContent = category.name;
  if (sub) sub.textContent = '点开任意一条，看看我的想法。';
  if (!visible.length) {
    const noEntries = !(state.content.library.entries || []).some((entry) => entry.medium === medium);
    list.innerHTML = `<div class="library-empty"><span class="empty-cat">· ᴥ ·</span><strong>${noEntries ? '这个抽屉还在整理' : '没有找到匹配的作品'}</strong><p>${noEntries ? '打开编辑室，把作品和想法放进来。' : '换个关键词，或者清空筛选再试试。'}</p></div>`;
    if (more) more.hidden = true;
    return;
  }
  list.innerHTML = visible.map(libraryRow).join('');
  if (more) {
    more.hidden = allFiltered.length <= visible.length;
    more.innerHTML = '再翻一叠 <span aria-hidden="true">↓</span>';
  }
}

function openLibraryRandom() {
  const matches = filteredLibraryEntries();
  if (!matches.length) {
    toast('这个抽屉里还没有可抽取的作品');
    return;
  }
  let pool = matches;
  if (matches.length > 1 && state.library.lastRandomId) {
    const withoutLast = matches.filter((entry) => entry.id !== state.library.lastRandomId);
    if (withoutLast.length) pool = withoutLast;
  }
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  state.library.lastRandomId = chosen.id;
  openEntryDialog(chosen);
}

const WORLD_LANDS = [
  { cls: 'america', points: [[-168,71],[-140,70],[-122,60],[-105,68],[-82,70],[-60,56],[-54,47],[-65,42],[-75,36],[-81,25],[-97,24],[-105,31],[-117,33],[-124,41],[-129,52],[-143,60],[-158,57],[-168,65]] },
  { cls: 'america', points: [[-82,10],[-75,12],[-66,10],[-58,5],[-51,0],[-43,-3],[-36,-7],[-39,-19],[-48,-28],[-56,-38],[-66,-55],[-74,-51],[-75,-32],[-80,-8]] },
  { cls: 'greenland', points: [[-52,83],[-20,80],[-18,66],[-42,60],[-58,69]] },
  { cls: 'europe', points: [[-10,36],[0,44],[8,54],[16,68],[30,71],[42,68],[45,56],[37,46],[29,40],[17,38],[6,36]] },
  { cls: 'africa', points: [[-17,35],[9,37],[32,31],[44,12],[51,10],[42,-10],[38,-22],[30,-34],[18,-35],[10,-28],[8,-5],[-5,5],[-17,15]] },
  { cls: 'asia', points: [[30,71],[62,76],[100,76],[138,71],[168,66],[179,58],[166,51],[146,46],[140,35],[130,30],[122,23],[112,7],[102,4],[96,14],[82,8],[72,20],[58,25],[45,30],[35,40],[42,55]] },
  { cls: 'asia', points: [[68,28],[78,8],[88,21],[81,34],[73,37]] },
  { cls: 'asia', points: [[96,20],[108,6],[122,-3],[143,-8],[142,1],[125,9],[110,20]] },
  { cls: 'asia', points: [[130,31],[135,34],[140,36],[145,43],[141,45],[137,37],[132,33]] },
  { cls: 'europe', points: [[-8,50],[-3,51],[-1,58],[-6,59],[-9,55]] },
  { cls: 'africa', points: [[43,-12],[50,-15],[48,-25],[44,-25]] },
  { cls: 'australia', points: [[113,-22],[130,-12],[145,-15],[153,-28],[145,-39],[132,-35],[116,-35]] },
  { cls: 'australia', points: [[166,-35],[177,-38],[174,-46],[167,-45]] },
  { cls: 'antarctica', points: [[-180,-68],[-120,-72],[-60,-63],[0,-70],[60,-66],[120,-72],[180,-68],[180,-90],[-180,-90]] }
];
const CHINA_OUTLINE = [[73.5,39.5],[75.2,41.2],[79.5,42.5],[82.5,45.2],[86.5,48],[90.5,47.5],[94,45],[96.5,42.8],[100,42.6],[104,42],[108,42.8],[111.5,43.5],[115,45],[118,47.5],[120,50.2],[123,52.5],[126.5,50.5],[130,48],[133.5,46],[134.8,44],[131.5,42],[128,41.5],[124.5,40],[122.2,39.2],[121,38.7],[121.8,39.9],[122.4,40.5],[121,40.9],[119.5,40],[118.2,39.2],[117.6,38.7],[118.8,38],[119.3,37.5],[121,37.8],[122.6,37.4],[122.4,36.7],[120.4,36],[119.2,35],[120.5,33.5],[121.8,31],[121.5,29],[120,27],[118,24.5],[114.5,22.5],[111.5,21.5],[109,21.3],[108,18.8],[106.5,20],[104,22.5],[101.5,22],[99,24],[97.5,26],[95,28],[91.5,28.5],[88.5,28],[85,29],[81.5,31],[79,34],[76,36],[73.5,39.5]];

function sortedTravelPlaces() {
  return (state.content.travel?.places || []).map((place, index) => ({ ...place, _index: index })).sort((a, b) => {
    const ao = Number.isFinite(Number(a.order)) && a.order !== '' && a.order !== null ? Number(a.order) : a._index + 1;
    const bo = Number.isFinite(Number(b.order)) && b.order !== '' && b.order !== null ? Number(b.order) : b._index + 1;
    return ao - bo || a._index - b._index;
  });
}

function projectCoordinates(lng, lat) {
  return [40 + ((Number(lng) + 180) / 360) * 640, 30 + ((90 - Number(lat)) / 180) * 320];
}

function polygonPoints(coords) {
  return coords.map(([lng, lat]) => projectCoordinates(lng, lat).map((n) => n.toFixed(2)).join(',')).join(' ');
}

const MAP_RIVERS = [
  [[96,35.2],[102,36.4],[106,38.0],[110,40.2],[111.2,38.0],[114.2,35.2],[118.2,37.0]],
  [[91,33.4],[96,31.2],[101,29.8],[106,30.2],[110,30.4],[114,30.1],[118,31.2],[121.4,31.4]]
];
const MAP_BASE_VIEW = { x: 462, y: 84, w: 166, h: 87.6 };
const MAP_MAX_ZOOM = 4;

function travelMapInfo(places = sortedTravelPlaces(), cityFeatures = state.mapData.cities?.features || []) {
  return places.map((place) => {
    const feature = findCityFeature(place, cityFeatures);
    const center = feature?.properties?.center;
    return {
      place,
      feature,
      lng: Array.isArray(center) ? center[0] : place.lng,
      lat: Array.isArray(center) ? center[1] : place.lat
    };
  });
}

function mapZoomValue(value = state.mapZoom) {
  return Math.max(1, Math.min(MAP_MAX_ZOOM, Number(value) || 1));
}

function defaultMapCenter() {
  const places = sortedTravelPlaces();
  if (!places.length) return { x: MAP_BASE_VIEW.x + MAP_BASE_VIEW.w / 2, y: MAP_BASE_VIEW.y + MAP_BASE_VIEW.h / 2 };
  const points = travelMapInfo(places).map((info) => projectCoordinates(info.lng ?? 0, info.lat ?? 0));
  const xs = points.map((point) => point[0]);
  const ys = points.map((point) => point[1]);
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
}

function clampMapCenter(center, zoom = mapZoomValue()) {
  const w = MAP_BASE_VIEW.w / zoom;
  const h = MAP_BASE_VIEW.h / zoom;
  return {
    x: Math.max(MAP_BASE_VIEW.x + w / 2, Math.min(MAP_BASE_VIEW.x + MAP_BASE_VIEW.w - w / 2, center.x)),
    y: Math.max(MAP_BASE_VIEW.y + h / 2, Math.min(MAP_BASE_VIEW.y + MAP_BASE_VIEW.h - h / 2, center.y))
  };
}

function mapViewBox() {
  const zoom = mapZoomValue();
  if (zoom <= 1) return { ...MAP_BASE_VIEW };
  const center = clampMapCenter(state.mapCenter || defaultMapCenter(), zoom);
  const w = MAP_BASE_VIEW.w / zoom;
  const h = MAP_BASE_VIEW.h / zoom;
  return { x: center.x - w / 2, y: center.y - h / 2, w, h };
}

function setMapZoom(value) {
  const previous = mapZoomValue();
  const zoom = mapZoomValue(value);
  state.mapZoom = zoom;
  state.mapCenter = zoom <= 1 ? null : clampMapCenter(state.mapCenter || defaultMapCenter(), zoom);
  if (previous !== zoom) renderWorldMap();
}

function geometryToPath(geometry) {
  if (!geometry?.coordinates) return '';
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  const parts = [];
  polygons.forEach((polygon) => {
    polygon.forEach((ring) => {
      if (!ring?.length) return;
      const commands = ring.map(([lng, lat], index) => {
        const [x, y] = projectCoordinates(lng, lat);
        return `${index ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`;
      }).join(' ');
      if (commands) parts.push(`${commands} Z`);
    });
  });
  return parts.join(' ');
}

function normalizeCityKey(value = '') {
  return String(value).replace(/[市省]$/, '').trim();
}

function findCityFeature(place, cityFeatures) {
  const candidates = [place.mapCity, place.city, `${place.name}市`, place.name].filter(Boolean).map(String);
  let match = cityFeatures.find((feature) => candidates.includes(feature.properties?.name));
  if (match) return match;
  const key = normalizeCityKey(place.name);
  return cityFeatures.find((feature) => normalizeCityKey(feature.properties?.name) === key)
    || cityFeatures.find((feature) => normalizeCityKey(feature.properties?.name).includes(key) && key.length > 1)
    || null;
}

function renderWorldMap() {
  const target = $('#world-map');
  if (!target) return;
  const places = sortedTravelPlaces();
  const zoom = mapZoomValue();
  const vb = mapViewBox();
  const cityFeatures = state.mapData.cities?.features || [];
  const placeCityInfo = travelMapInfo(places, cityFeatures);
  const cityGroups = [];
  const cityGroupIndex = new Map();
  placeCityInfo.forEach((info, index) => {
    const key = info.feature?.properties?.adcode || `manual:${normalizeCityKey(info.place.name)}`;
    let group = cityGroupIndex.get(key);
    if (!group) {
      group = {
        key,
        feature: info.feature,
        lng: info.lng,
        lat: info.lat,
        name: info.place.name,
        visits: 0,
        firstOrder: index + 1,
        entries: []
      };
      cityGroupIndex.set(key, group);
      cityGroups.push(group);
    }
    const count = Math.max(1, Math.floor(Number(info.place.visitCount) || 1));
    group.visits += count;
    group.entries.push(info.place);
  });
  const cityVisits = new Map(cityGroups.map((group) => [group.key, group.visits]));
  const countryPaths = (state.mapData.countries?.features || []).map((feature) => `<path class="map-country" d="${geometryToPath(feature.geometry)}"></path>`).join('');
  const cityPaths = cityFeatures.map((feature) => {
    const province = Number(feature.properties?.province) || 0;
    const key = feature.properties?.adcode;
    const visits = cityVisits.get(key) || 0;
    const level = Math.min(4, visits);
    const tone = province ? province % 3 : 0;
    const visitClass = visits ? `is-visited visit-level-${level}` : '';
    return `<path class="map-city tone-${tone} ${visitClass}" data-city-name="${esc(feature.properties?.name || '')}" ${visits ? `data-visits="${visits}"` : ''} d="${geometryToPath(feature.geometry)}"></path>`;
  }).join('');
  const coords = cityGroups.map((group) => projectCoordinates(group.lng ?? 0, group.lat ?? 0));
  const showPins = zoom >= MAP_MAX_ZOOM - 0.001;
  const routeCoords = placeCityInfo.map((info) => projectCoordinates(info.lng ?? 0, info.lat ?? 0));
  const route = showPins && routeCoords.length > 1 ? `<polyline class="map-route" points="${routeCoords.map((point) => point.map((n) => n.toFixed(2)).join(',')).join(' ')}"></polyline>` : '';
  const pinScale = vb.w / 720;
  const offsets = cityGroups.map(() => ({ dx: 0, dy: 0 }));
  const closeThreshold = vb.w * 0.055;
  const groups = [];
  coords.forEach((point, index) => {
    let group = groups.find((items) => items.some((j) => Math.hypot(point[0] - coords[j][0], point[1] - coords[j][1]) < closeThreshold));
    if (!group) { group = []; groups.push(group); }
    group.push(index);
  });
  const spread = [[-24, 0], [24, 0], [-24, 20], [24, 20], [0, -28], [0, 28]];
  groups.filter((group) => group.length > 1).forEach((group) => group.forEach((index, position) => {
    const [dx, dy] = spread[position % spread.length];
    offsets[index] = { dx, dy };
  }));
  const pins = showPins ? cityGroups.map((group, index) => {
    const [x, y] = coords[index];
    const { dx, dy } = offsets[index];
    const leftSide = dx < 0 || (dx === 0 && index % 2 === 0);
    const first = group.entries[0];
    const repeated = group.entries.length > 1;
    const label = `${group.name}${repeated ? ` · ${group.entries.length}次` : first.year ? ` · ${first.year}` : ''}`;
    const labelWidth = Math.max(72, label.length * 13 + 20);
    const labelX = leftSide ? -labelWidth - 12 : 14;
    const labelY = leftSide ? -36 : -27;
    return `<g class="map-pin" data-place-id="${esc(first.id)}" data-city-name="${esc(group.name)}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${pinScale.toFixed(4)})" tabindex="0" role="button" aria-label="打开${esc(group.name)}的旅行日记${repeated ? `，共${group.entries.length}篇` : ''}">
      ${dx || dy ? `<line class="pin-leader" x1="0" y1="0" x2="${dx}" y2="${dy}"></line>` : ''}
      <g class="pin-offset" transform="translate(${dx} ${dy})">
        <rect class="pin-hit" x="-14" y="-14" width="28" height="28" fill="transparent"></rect>
        <circle class="pin-ring" cx="0" cy="0" r="15"></circle>
        <g class="map-paw" transform="translate(-11 -11)"><ellipse cx="11" cy="14" rx="6" ry="5"></ellipse><circle cx="4" cy="9" r="3"></circle><circle cx="8.5" cy="4.5" r="3"></circle><circle cx="13.5" cy="4.5" r="3"></circle><circle cx="18" cy="9" r="3"></circle></g>
        <g class="pin-number" transform="translate(8 -27)"><rect width="17" height="17" rx="4"></rect><text x="8.5" y="12.5" text-anchor="middle">${group.firstOrder}</text></g>
        ${repeated ? `<g class="pin-count" transform="translate(-38 -27)"><rect width="29" height="17" rx="4"></rect><text x="14.5" y="12.5" text-anchor="middle">×${group.entries.length}</text></g>` : ''}
      </g>
      <g class="pin-label" transform="translate(${labelX} ${labelY})"><rect width="${labelWidth}" height="24" rx="4"></rect><text x="10" y="16">${esc(label)}</text></g>
    </g>`;
  }).join('') : '';
  target.classList.toggle('is-zoomed', zoom > 1);
  target.classList.toggle('map-zoomed', showPins);
  target.innerHTML = `<svg viewBox="${vb.x.toFixed(2)} ${vb.y.toFixed(2)} ${vb.w.toFixed(2)} ${vb.h.toFixed(2)}" role="img" aria-label="中国及周边地区常规矢量地图，包含市级行政边界${showPins ? '和猫爪旅行足迹' : ''}">
      <g class="map-countries">${countryPaths}</g>
      <g class="map-cities">${cityPaths}</g>
      ${route}
      <g class="map-pins">${pins}</g>
    </svg>${places.length ? '' : '<div class="map-empty-note">地图已经准备好 · 旅行地点可在编辑室添加</div>'}`;
  const zoomLabel = $('#map-zoom-level');
  if (zoomLabel) zoomLabel.textContent = `${Math.round(zoom * 100)}%${showPins ? ' · 猫爪' : ''}`;
  const zoomIn = $('[data-map-zoom="in"]');
  const zoomOut = $('[data-map-zoom="out"]');
  if (zoomIn) zoomIn.disabled = zoom >= MAP_MAX_ZOOM;
  if (zoomOut) zoomOut.disabled = zoom <= 1;
}

function renderTravel() {
  const intro = $('#travel-intro');
  if (intro) intro.textContent = state.content.travel?.intro || '';
  renderWorldMap();
}

function travelPhotoSources(place = {}) {
  const photos = Array.isArray(place.photos) ? place.photos : [];
  const sources = photos.map((item) => typeof item === 'string' ? item : item?.src).filter(Boolean);
  if (!sources.length && place.photo) sources.push(place.photo);
  return sources.slice(0, 9);
}

function openTravelDiary(placeId, direction = '') {
  const places = sortedTravelPlaces();
  const index = places.findIndex((place) => place.id === placeId);
  const place = places[index];
  if (!place) return;
  const photoSources = travelPhotoSources(place);
  const gallery = photoSources.length
    ? `<div class="diary-gallery count-${photoSources.length}">${photoSources.map((src, photoIndex) => `<figure class="diary-photo-item"><img src="${esc(src)}" alt="${esc(place.name)} 旅行照片 ${photoIndex + 1}" loading="lazy"><span class="diary-photo-index">${String(photoIndex + 1).padStart(2, '0')}</span></figure>`).join('')}</div>`
    : '<div class="diary-photo-placeholder"><span class="placeholder-icon" aria-hidden="true">▧</span><strong>旅行照片预留位</strong><small>可在编辑室上传 1–9 张照片</small></div>';
  const diary = String(place.diary || place.note || '').trim();
  const body = diary
    ? diary.split(/\n{2,}/).map((para) => `<p>${esc(para).replace(/\n/g, '<br>')}</p>`).join('')
    : '<div class="diary-lined-placeholder" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>';
  const meta = [place.region || '', place.date || place.year || '', photoSources.length ? `${photoSources.length} 张照片` : ''].filter(Boolean).map(esc).join(' · ');
  const turnClass = direction ? ` turn-${esc(direction)}` : '';
  openDialog(`
    <article class="travel-diary${turnClass}">
      <div class="diary-tab">我的旅行日记</div>
      <div class="diary-sheet">
        <div class="diary-photos">${gallery}</div>
        <div class="diary-copy">
          <p class="diary-kicker">STOP ${String(index + 1).padStart(2, '0')} · ${esc(place.name)}</p>
          <h2 class="diary-title" id="dialog-title">${esc(place.title || `${place.name}旅行日记`)}</h2>
          ${meta ? `<p class="diary-meta">${meta}</p>` : ''}
          <div class="diary-body">${body}</div>
          ${place.sample ? '<p class="diary-sample-note">示例日记页，可在编辑室替换成真实旅行记录。</p>' : ''}
        </div>
      </div>
      <div class="diary-controls">
        <button type="button" class="btn diary-nav" data-diary-nav="prev" data-place-id="${esc(place.id)}" ${index === 0 ? 'disabled' : ''}>← 上一页</button>
        <span class="diary-page-count">第 ${index + 1} 页 / 共 ${places.length} 页</span>
        <button type="button" class="btn diary-nav" data-diary-nav="next" data-place-id="${esc(place.id)}" ${index === places.length - 1 ? 'disabled' : ''}>下一页 →</button>
      </div>
    </article>`);
}
function sofaSceneMarkup(about = {}) {
  return `
    <div class="sofa-room-stage">
      <svg class="sofa-scene-svg" viewBox="0 0 900 560" shape-rendering="crispEdges" role="img" aria-label="小茴的像素沙发角，包含沙发、小猫抱枕、茶几、音响、日历和盆栽">
        <rect width="900" height="560" fill="#f2e6d6"/>
        <g class="sofa-wall-lines" stroke="#c9a986" stroke-width="2" opacity=".18">
          <path d="M70 0V402M140 0V402M210 0V402M280 0V402M350 0V402M420 0V402M490 0V402M560 0V402M630 0V402M700 0V402M770 0V402M840 0V402"/>
        </g>
        <rect y="402" width="900" height="158" fill="#cda981"/>
        <path d="M0 440H900M0 484H900M0 532H900" fill="none" stroke="#b58f6c" stroke-width="3" opacity=".6"/>
        <rect y="394" width="900" height="16" fill="#f8eee1" stroke="#5b463c" stroke-width="3"/>
        <ellipse cx="450" cy="506" rx="334" ry="43" fill="#d9b3a3" stroke="#5b463c" stroke-width="4"/>
        <ellipse cx="450" cy="506" rx="282" ry="29" fill="none" stroke="#b27d76" stroke-width="4" stroke-dasharray="14 10"/>

        <path d="M28 48Q220 96 440 48T872 55" fill="none" stroke="#7d695b" stroke-width="3"/>
        <g class="sofa-fairy-lights">
          <circle class="sofa-fairy-light" cx="94" cy="63" r="6" fill="#f6d8a2" stroke="#5b463c" stroke-width="2"/>
          <circle class="sofa-fairy-light" cx="185" cy="75" r="6" fill="#f6d8a2" stroke="#5b463c" stroke-width="2"/>
          <circle class="sofa-fairy-light" cx="285" cy="72" r="6" fill="#f6d8a2" stroke="#5b463c" stroke-width="2"/>
          <circle class="sofa-fairy-light" cx="390" cy="57" r="6" fill="#f6d8a2" stroke="#5b463c" stroke-width="2"/>
          <circle class="sofa-fairy-light" cx="500" cy="55" r="6" fill="#f6d8a2" stroke="#5b463c" stroke-width="2"/>
          <circle class="sofa-fairy-light" cx="615" cy="66" r="6" fill="#f6d8a2" stroke="#5b463c" stroke-width="2"/>
          <circle class="sofa-fairy-light" cx="735" cy="70" r="6" fill="#f6d8a2" stroke="#5b463c" stroke-width="2"/>
          <circle class="sofa-fairy-light" cx="838" cy="55" r="6" fill="#f6d8a2" stroke="#5b463c" stroke-width="2"/>
        </g>

        <g class="sofa-wall-frames">
          <rect x="650" y="108" width="108" height="82" fill="#fff7e9" stroke="#5b463c" stroke-width="5"/>
          <rect x="668" y="126" width="72" height="46" fill="#cbd5c5"/>
          <circle cx="699" cy="142" r="10" fill="#e4bc84"/>
          <path d="M672 171L694 151L708 163L720 145L738 171Z" fill="#9eae92"/>
          <rect x="778" y="128" width="66" height="74" fill="#eed8bd" stroke="#5b463c" stroke-width="5"/>
          <path d="M794 184Q809 147 829 184" fill="none" stroke="#b77a70" stroke-width="6"/>
          <rect x="807" y="144" width="8" height="8" fill="#7f9584"/>
        </g>
        <g class="sofa-lamp">
          <circle class="sofa-lamp-glow" cx="104" cy="176" r="94" fill="#f6dca6" opacity=".18"/>
          <path d="M60 151H148L130 104H78Z" fill="#e4c28a" stroke="#4e3e37" stroke-width="4"/>
          <rect x="99" y="151" width="10" height="264" fill="#806657" stroke="#4e3e37" stroke-width="3"/>
          <rect x="70" y="414" width="68" height="12" fill="#6f574b" stroke="#4e3e37" stroke-width="3"/>
          <rect x="92" y="390" width="24" height="24" fill="#b08d71" stroke="#4e3e37" stroke-width="3"/>
        </g>

        <g class="sofa-sofa">
          <rect x="170" y="236" width="570" height="178" rx="20" fill="#b77f70" stroke="#4e3e37" stroke-width="5"/>
          <rect x="192" y="194" width="236" height="116" rx="22" fill="#cc987f" stroke="#4e3e37" stroke-width="5"/>
          <rect x="438" y="188" width="224" height="122" rx="22" fill="#cc987f" stroke="#4e3e37" stroke-width="5"/>
          <rect x="200" y="292" width="510" height="106" rx="20" fill="#d4a18a" stroke="#4e3e37" stroke-width="5"/>
          <rect x="148" y="274" width="74" height="138" rx="20" fill="#c38a75" stroke="#4e3e37" stroke-width="5"/>
          <rect x="688" y="274" width="74" height="138" rx="20" fill="#c38a75" stroke="#4e3e37" stroke-width="5"/>
          <rect x="188" y="396" width="42" height="30" fill="#6c5348" stroke="#4e3e37" stroke-width="4"/>
          <rect x="680" y="396" width="42" height="30" fill="#6c5348" stroke="#4e3e37" stroke-width="4"/>
          <path d="M608 199L670 220L650 303L590 292Z" fill="#ead6b9" stroke="#5b463c" stroke-width="4"/>
          <path d="M620 222L658 232M612 244L654 254M604 266L648 276" fill="none" stroke="#bd9b79" stroke-width="4"/>
          <path d="M242 324Q315 344 392 324M492 326Q570 344 654 324" fill="none" stroke="#a56d62" stroke-width="4" stroke-linecap="round"/>
        </g>

        <g class="sofa-cat-pillow">
          <path d="M452 274L464 236L494 258H530L560 236L574 274L565 326Q514 352 462 326Z" fill="#f5e5d0" stroke="#4e3e37" stroke-width="5" stroke-linejoin="miter"/>
          <path d="M466 253L470 244L484 257Z" fill="#76564b"/>
          <path d="M558 253L554 244L540 257Z" fill="#76564b"/>
          <path d="M479 272L492 264H536L549 272L541 307L522 320H504L485 307Z" fill="#76564b"/>
          <rect x="490" y="280" width="12" height="10" fill="#86b8d0" stroke="#34444c" stroke-width="2"/>
          <rect x="524" y="280" width="12" height="10" fill="#86b8d0" stroke="#34444c" stroke-width="2"/>
          <rect x="494" y="282" width="4" height="6" fill="#28343a"/>
          <rect x="528" y="282" width="4" height="6" fill="#28343a"/>
          <path d="M508 297H520L514 304Z" fill="#d48a84"/>
          <path d="M514 304V311M514 311Q508 317 502 310M514 311Q520 317 526 310" fill="none" stroke="#3d302b" stroke-width="2.5"/>
          <rect x="469" y="298" width="10" height="5" fill="#e2a39c"/>
          <rect x="549" y="298" width="10" height="5" fill="#e2a39c"/>
        </g>

        <g class="sofa-table">
          <rect x="258" y="424" width="396" height="22" rx="4" fill="#9d7358" stroke="#4e3e37" stroke-width="5"/>
          <rect x="286" y="446" width="22" height="84" fill="#7d5d49" stroke="#4e3e37" stroke-width="4"/>
          <rect x="604" y="446" width="22" height="84" fill="#7d5d49" stroke="#4e3e37" stroke-width="4"/>
          <rect x="310" y="492" width="292" height="12" fill="#b38d70" stroke="#4e3e37" stroke-width="4"/>
          <rect x="330" y="508" width="84" height="12" fill="#d19b91" stroke="#4e3e37" stroke-width="3"/>
          <rect x="338" y="520" width="74" height="11" fill="#9eae9d" stroke="#4e3e37" stroke-width="3"/>
          <path d="M345 513H399M346 525H402" fill="none" stroke="#6a5146" stroke-width="2"/>
        </g>
        <g class="sofa-speaker">
          <rect x="318" y="354" width="78" height="72" rx="8" fill="#665850" stroke="#3f332e" stroke-width="5"/>
          <rect x="327" y="363" width="42" height="52" rx="4" fill="#d8c4aa" stroke="#3f332e" stroke-width="3"/>
          <g fill="#806b5e">
            <circle cx="337" cy="374" r="3"/><circle cx="349" cy="374" r="3"/><circle cx="361" cy="374" r="3"/>
            <circle cx="337" cy="387" r="3"/><circle cx="349" cy="387" r="3"/><circle cx="361" cy="387" r="3"/>
            <circle cx="337" cy="400" r="3"/><circle cx="349" cy="400" r="3"/><circle cx="361" cy="400" r="3"/>
          </g>
          <circle cx="382" cy="377" r="7" fill="#bd9675" stroke="#3f332e" stroke-width="3"/>
          <circle cx="382" cy="399" r="5" fill="#8d7361" stroke="#3f332e" stroke-width="2"/>
          <rect x="326" y="420" width="60" height="4" fill="#3f332e"/>
        </g>
        <g class="sofa-sound-waves" fill="none" stroke="#b96d71" stroke-width="4" stroke-linecap="round">
          <path d="M404 370Q420 390 404 410"/><path d="M416 360Q440 390 416 420"/>
        </g>

        <g class="sofa-mug">
          <path d="M418 398H448V426Q433 434 418 426Z" fill="#e9cfb0" stroke="#4e3e37" stroke-width="4"/>
          <path d="M448 404Q466 405 463 418Q460 428 448 423" fill="none" stroke="#4e3e37" stroke-width="4"/>
          <path d="M426 389Q419 379 428 369M439 389Q432 379 441 369" fill="none" stroke="#a9927f" stroke-width="3" stroke-linecap="round"/>
        </g>

        <g class="sofa-table-calendar">
          <path d="M486 421L500 441M584 421L570 441" fill="none" stroke="#4e3e37" stroke-width="5"/>
          <rect x="486" y="340" width="100" height="84" rx="5" fill="#fff8eb" stroke="#4e3e37" stroke-width="5"/>
          <rect x="486" y="340" width="100" height="22" rx="4" fill="#c7837a" stroke="#4e3e37" stroke-width="4"/>
          <path d="M504 333V348M566 333V348" fill="none" stroke="#4e3e37" stroke-width="5" stroke-linecap="square"/>
          <path d="M498 376H574M498 389H574M498 402H574M512 364V412M530 364V412M548 364V412M566 364V412" fill="none" stroke="#c4a98e" stroke-width="2"/>
          <rect x="516" y="391" width="13" height="9" fill="#d99d96"/>
          <rect x="551" y="377" width="12" height="8" fill="#99ad95"/>
        </g>

        <g class="sofa-plant">
          <path d="M774 448H858L846 516H786Z" fill="#a66f57" stroke="#4e3e37" stroke-width="5"/>
          <rect x="766" y="436" width="100" height="18" rx="4" fill="#bd8265" stroke="#4e3e37" stroke-width="5"/>
          <g class="sofa-plant-leaves">
            <path d="M816 437Q812 384 816 318" fill="none" stroke="#536b58" stroke-width="6" stroke-linecap="round"/>
            <path d="M816 392Q782 368 764 337Q798 338 816 367Z" fill="#8ea184" stroke="#4e3e37" stroke-width="4"/>
            <path d="M816 366Q847 338 868 306Q834 309 816 343Z" fill="#a1b394" stroke="#4e3e37" stroke-width="4"/>
            <path d="M816 342Q789 314 782 282Q811 295 816 323Z" fill="#9aad8e" stroke="#4e3e37" stroke-width="4"/>
            <path d="M816 325Q844 301 850 272Q824 286 816 309Z" fill="#879b80" stroke="#4e3e37" stroke-width="4"/>
          </g>
        </g>
      </svg>
      <button type="button" class="sofa-hotspot hotspot-lamp" data-sofa-action="lamp" aria-label="调整落地灯"><span>灯光</span></button>
      <button type="button" class="sofa-hotspot hotspot-pillow" data-sofa-action="trait" aria-label="碰一碰小猫抱枕"><span>小猫抱枕</span></button>
      <button type="button" class="sofa-hotspot hotspot-speaker" data-sofa-action="speaker" aria-label="播放我喜欢的音乐"><span>小音响</span></button>
      <button type="button" class="sofa-hotspot hotspot-calendar" data-sofa-action="calendar" aria-label="翻开桌上的日历"><span>日历</span></button>
      <button type="button" class="sofa-hotspot hotspot-mug" data-sofa-action="collab" aria-label="碰一碰桌上的杯子"><span>协作配方</span></button>
      <button type="button" class="sofa-hotspot hotspot-plant" data-sofa-action="plant" aria-label="碰一碰盆栽"><span>小盆栽</span></button>

      <div class="sofa-music-notes" aria-hidden="true"><span>♪</span><span>♫</span><span>♪</span><span>♫</span><span>♪</span><span>♫</span></div>

      <aside class="sofa-bubble" id="sofa-bubble" data-anchor="pillow" role="status">
        <button type="button" class="sofa-bubble-close" data-sofa-action="dismiss-bubble" aria-label="关闭小茴的提示">×</button>
        <p class="sofa-bubble-kicker">小茴先开口</p>
        <p>${esc(about.text || '碰一碰房间里的东西，慢慢认识我。')}</p>
      </aside>

      <button type="button" class="sofa-now-playing" id="sofa-now-playing" data-sofa-action="toggle-music" aria-label="切换背景音乐">
        <span class="sofa-record" aria-hidden="true">♫</span>
        <span class="sofa-track-copy"><strong id="sofa-track-title">我的循环播放</strong><small id="sofa-track-artist">等待上传音乐</small></span>
        <em id="sofa-music-state">点击音响播放</em>
      </button>

      <div class="sofa-calendar-expanded" id="sofa-calendar-expanded" hidden>
        <button type="button" class="sofa-calendar-backdrop" data-sofa-action="close-calendar" aria-label="收起日历"></button>
        <section class="sofa-calendar-panel" role="dialog" aria-modal="false" aria-labelledby="sofa-calendar-title">
          <header class="sofa-calendar-head">
            <div><p class="mini-label">SPECIAL DAYS &amp; LITTLE PLANS</p><h3 id="sofa-calendar-title">特别的日子与小计划</h3></div>
            <div class="sofa-calendar-tools">
              <div class="sofa-calendar-month-nav" aria-label="切换月份">
                <button type="button" data-sofa-action="calendar-prev" aria-label="上一个月">‹</button>
                <strong id="sofa-calendar-month">2026年6月</strong>
                <button type="button" data-sofa-action="calendar-next" aria-label="下一个月">›</button>
              </div>
              <button type="button" class="sofa-calendar-close" data-sofa-action="close-calendar" aria-label="收起日历">×</button>
            </div>
          </header>
          <div class="sofa-calendar-body">
            <div class="sofa-calendar-month-view">
              <div class="sofa-calendar-weekdays" aria-hidden="true"><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span><span>日</span></div>
              <div class="sofa-calendar-grid" id="sofa-calendar-grid"></div>
            </div>
            <aside class="sofa-calendar-agenda">
              <p class="mini-label">THIS MONTH</p>
              <h4>本月标注</h4>
              <div class="sofa-calendar-items" id="sofa-calendar-items"></div>
            </aside>
          </div>
        </section>
        <div class="calendar-pencil" aria-hidden="true"><svg viewBox="0 0 36 56" shape-rendering="crispEdges"><path d="M8 43L25 8L33 12L16 47L6 51Z" fill="#d7a66b" stroke="#4e3e37" stroke-width="3"/><path d="M8 43L16 47L6 51Z" fill="#f3dfbf" stroke="#4e3e37" stroke-width="3"/><path d="M25 8L33 12L31 17L23 13Z" fill="#c9837b" stroke="#4e3e37" stroke-width="3"/></svg><i></i></div>
      </div>

      <audio id="sofa-audio" preload="metadata"></audio>
    </div>`;
}
function sofaCalendarData() {
  return state.content.about?.sofa?.calendar || { title: '特别的日子与小计划', initialMonth: '', items: [] };
}

function calendarTypeMeta(value = '') {
  const text = String(value || '');
  if (text.includes('生日')) return { key: 'birthday', label: '生日' };
  if (text.includes('节')) return { key: 'festival', label: '节日' };
  if (text.includes('计划')) return { key: 'plan', label: '计划' };
  return { key: 'other', label: text || '其他' };
}

function parseCalendarDate(value = '', fallbackYear = new Date().getFullYear()) {
  const text = String(value || '').trim();
  let match = text.match(/^(\d{4})[-./年](\d{1,2})[-./月](\d{1,2})日?$/);
  let year = match ? Number(match[1]) : fallbackYear;
  let month = match ? Number(match[2]) : 0;
  let day = match ? Number(match[3]) : 0;
  if (!match) {
    match = text.match(/^(\d{1,2})[-./月](\d{1,2})日?$/);
    if (!match) return null;
    month = Number(match[1]);
    day = Number(match[2]);
  }
  const check = new Date(year, month - 1, day);
  if (month < 1 || month > 12 || day < 1 || check.getFullYear() !== year || check.getMonth() !== month - 1 || check.getDate() !== day) return null;
  return { year, month, day, key: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` };
}

function initialCalendarView(calendar = {}, items = []) {
  const monthMatch = String(calendar.initialMonth || '').match(/^(\d{4})[-./](\d{1,2})$/);
  if (monthMatch) return { year: Number(monthMatch[1]), month: Math.max(1, Math.min(12, Number(monthMatch[2]))) };
  const first = items.map((item) => parseCalendarDate(item.date)).find(Boolean);
  if (first) return { year: first.year, month: first.month };
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

function setSofaCalendarView(year, month) {
  let nextMonth = month;
  let nextYear = year;
  while (nextMonth < 1) { nextMonth += 12; nextYear -= 1; }
  while (nextMonth > 12) { nextMonth -= 12; nextYear += 1; }
  sofaState.calendarView = { year: nextYear, month: nextMonth };
  sofaState.calendarSelectedDate = null;
  renderSofaCalendar();
}

function renderSofaCalendar() {
  const grid = $('#sofa-calendar-grid');
  const target = $('#sofa-calendar-items');
  if (!grid || !target) return;
  const calendar = sofaCalendarData();
  const title = $('#sofa-calendar-title');
  if (title) title.textContent = calendar.title || '特别的日子与小计划';
  const items = Array.isArray(calendar.items) ? calendar.items : [];
  const view = sofaState.calendarView || initialCalendarView(calendar, items);
  sofaState.calendarView = view;
  const monthLabel = $('#sofa-calendar-month');
  if (monthLabel) monthLabel.textContent = `${view.year}年${view.month}月`;
  const parsedItems = items.map((item) => ({ ...item, _date: parseCalendarDate(item.date, view.year) })).filter((item) => item._date);
  const monthItems = parsedItems.filter((item) => item._date.year === view.year && item._date.month === view.month)
    .sort((a, b) => a._date.day - b._date.day);
  if (sofaState.calendarSelectedDate && !monthItems.some((item) => item._date.key === sofaState.calendarSelectedDate)) sofaState.calendarSelectedDate = null;
  if (!sofaState.calendarSelectedDate && monthItems.length) sofaState.calendarSelectedDate = monthItems[0]._date.key;
  const itemsByDay = new Map();
  monthItems.forEach((item) => {
    const list = itemsByDay.get(item._date.day) || [];
    list.push(item);
    itemsByDay.set(item._date.day, list);
  });
  const firstWeekday = (new Date(view.year, view.month - 1, 1).getDay() + 6) % 7;
  const totalDays = new Date(view.year, view.month, 0).getDate();
  const cellCount = firstWeekday + totalDays > 35 ? 42 : 35;
  let cells = '';
  for (let index = 0; index < cellCount; index += 1) {
    const day = index - firstWeekday + 1;
    if (day < 1 || day > totalDays) {
      cells += '<span class="calendar-day is-empty" aria-hidden="true"></span>';
      continue;
    }
    const dayItems = itemsByDay.get(day) || [];
    const key = `${view.year}-${String(view.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const types = dayItems.map((item) => calendarTypeMeta(item.type || item.title));
    const markers = types.slice(0, 2).map((meta) => `<span class="calendar-event-tag type-${meta.key}">${esc(meta.label)}</span>`).join('');
    const extra = types.length > 2 ? `<span class="calendar-event-more">+${types.length - 2}</span>` : '';
    cells += `<button type="button" class="calendar-day${dayItems.length ? ' has-event' : ''}${sofaState.calendarSelectedDate === key ? ' is-selected' : ''}" data-sofa-action="calendar-day" data-date="${key}" aria-label="${view.month}月${day}日${dayItems.length ? `，${dayItems.map((item) => item.title || item.type || '标注').join('、')}` : ''}"><span class="calendar-day-number">${day}</span><span class="calendar-day-events">${markers}${extra}</span></button>`;
  }
  grid.innerHTML = cells;
  target.innerHTML = monthItems.length ? monthItems.map((item) => {
    const meta = calendarTypeMeta(item.type || item.title);
    const selected = sofaState.calendarSelectedDate === item._date.key;
    return `<button type="button" class="calendar-agenda-item type-${meta.key}${selected ? ' is-selected' : ''}${item.sample ? ' is-sample' : ''}" data-sofa-action="calendar-day" data-date="${item._date.key}">
      <span class="calendar-agenda-date"><strong>${String(item._date.day).padStart(2, '0')}</strong><small>${item._date.month}月</small></span>
      <span class="calendar-agenda-copy"><em>${esc(meta.label)}${item.sample ? ' · 示例' : ''}</em><strong>${esc(item.title || '待补充的小计划')}</strong><small>${esc(item.note || '可以在编辑室补充这一天的说明。')}</small></span>
    </button>`;
  }).join('') : '<div class="sofa-calendar-empty">这个月还没有标注。<br>可以用左右箭头翻月，或到编辑室添加生日、节日和小计划。</div>';
}
function setSofaMusicPlaying(playing) {
  sofaState.musicPlaying = Boolean(playing);
  const room = $('#sofa-room');
  const audio = $('#sofa-audio');
  if (room) room.classList.toggle('is-music-playing', sofaState.musicPlaying);
  if (!sofaState.musicPlaying && audio && !audio.paused) audio.pause();
  updateSofaMusicUI();
}

function updateSofaMusicUI() {
  const music = state.content.about?.sofa?.music || {};
  const title = $('#sofa-track-title');
  const artist = $('#sofa-track-artist');
  const status = $('#sofa-music-state');
  const control = $('#sofa-now-playing');
  const speaker = $('.hotspot-speaker');
  if (title) title.textContent = music.title || '我的循环播放';
  if (artist) artist.textContent = music.artist || (music.audio ? '我喜欢的音乐' : '等待上传音乐');
  if (status) status.textContent = music.audio ? (sofaState.musicPlaying ? '正在播放' : '点击音响播放') : '音乐预留位';
  if (control) control.classList.toggle('is-playing', sofaState.musicPlaying);
  if (speaker) speaker.setAttribute('aria-label', sofaState.musicPlaying ? '暂停我喜欢的音乐' : '播放我喜欢的音乐');
}

function pauseSofaMusic() {
  const audio = $('#sofa-audio');
  if (audio && !audio.paused) audio.pause();
  if (sofaState.musicPlaying) setSofaMusicPlaying(false);
}

function burstSofaNotes() {
  const room = $('#sofa-room');
  if (!room) return;
  room.classList.remove('is-note-burst');
  void room.offsetWidth;
  room.classList.add('is-note-burst');
  clearTimeout(sofaState.noteTimer);
  sofaState.noteTimer = setTimeout(() => room.classList.remove('is-note-burst'), 2500);
}

function showSofaBubble(anchor, kicker, title, text, detail = '') {
  const bubble = $('#sofa-bubble');
  if (!bubble) return;
  bubble.hidden = false;
  bubble.dataset.anchor = anchor;
  bubble.innerHTML = `<button type="button" class="sofa-bubble-close" data-sofa-action="dismiss-bubble" aria-label="关闭小茴的提示">×</button>
    <p class="sofa-bubble-kicker">${esc(kicker)}</p>
    ${title ? `<h3>${esc(title)}</h3>` : ''}
    <p>${esc(text)}</p>
    ${detail ? `<span class="sofa-bubble-detail">${esc(detail)}</span>` : ''}`;
  bubble.classList.remove('is-popping');
  void bubble.offsetWidth;
  bubble.classList.add('is-popping');
}

function dismissSofaBubble() {
  const bubble = $('#sofa-bubble');
  if (bubble) bubble.hidden = true;
}

function toggleSofaMusic() {
  const music = state.content.about?.sofa?.music || {};
  const audio = $('#sofa-audio');
  burstSofaNotes();
  if (!music.audio || !audio) {
    showSofaBubble('speaker', '音乐预留位', music.title || '我喜欢的音乐', music.note || '音响已经在桌上等歌了。', '在编辑室 → 沙发角 → 沙发角音乐里上传歌曲后，就能从这里播放。');
    return;
  }
  if (!audio.paused) {
    audio.pause();
    setSofaMusicPlaying(false);
    return;
  }
  audio.play().then(() => {
    setSofaMusicPlaying(true);
    showSofaBubble('speaker', '正在播放', music.title || '我喜欢的音乐', music.artist || '我喜欢的音乐', music.note || '');
  }).catch(() => {
    setSofaMusicPlaying(false);
    showSofaBubble('speaker', '音乐暂时没有播放', music.title || '我喜欢的音乐', '请检查音乐文件格式，或重新在编辑室上传。');
  });
}
function cycleSofaTrait() {
  const traits = state.content.about?.traits || [];
  const room = $('#sofa-room');
  if (!traits.length) {
    showSofaBubble('pillow', '小猫抱枕', '', state.content.about?.text || '抱枕软绵绵的，里面装着我的性格关键词。');
    return;
  }
  sofaState.traitIndex = (sofaState.traitIndex + 1) % traits.length;
  const trait = traits[sofaState.traitIndex];
  room?.classList.remove('is-pillow-hugged');
  if (room) { void room.offsetWidth; room.classList.add('is-pillow-hugged'); }
  setTimeout(() => room?.classList.remove('is-pillow-hugged'), 650);
  showSofaBubble('pillow', `小猫抱枕 · ${sofaState.traitIndex + 1}/${traits.length}`, trait.name || trait.symbol || '性格关键词', trait.desc || '', trait.evidence ? `小证据：${trait.evidence}` : '');
}

function cycleSofaCollab() {
  const items = state.content.about?.collaboration || [];
  const room = $('#sofa-room');
  if (!items.length) {
    showSofaBubble('mug', '协作配方', '', '杯子里的配方还没有写好，可以在编辑室补充。');
    return;
  }
  sofaState.collabIndex = (sofaState.collabIndex + 1) % items.length;
  const item = items[sofaState.collabIndex];
  room?.classList.remove('is-mug-clink');
  if (room) { void room.offsetWidth; room.classList.add('is-mug-clink'); }
  setTimeout(() => room?.classList.remove('is-mug-clink'), 650);
  showSofaBubble('mug', `协作配方 · ${sofaState.collabIndex + 1}/${items.length}`, item.title || '合作方式', item.desc || '', item.example ? `真实例子：${item.example}` : '');
}

function showSofaPlantNote() {
  const about = state.content.about || {};
  const room = $('#sofa-room');
  room?.classList.remove('is-plant-wiggle');
  if (room) { void room.offsetWidth; room.classList.add('is-plant-wiggle'); }
  setTimeout(() => room?.classList.remove('is-plant-wiggle'), 900);
  showSofaBubble('plant', '小盆栽听见了', about.title || '关于我', about.text || '我喜欢和具体的人聊天，也喜欢把事情讲得简单一点。');
}

function closeSofaCalendar() {
  const room = $('#sofa-room');
  const panel = $('#sofa-calendar-expanded');
  if (panel) panel.hidden = true;
  room?.classList.remove('is-calendar-open', 'is-calendar-writing');
  clearTimeout(sofaState.calendarTimer);
}

function openSofaCalendar() {
  const room = $('#sofa-room');
  const panel = $('#sofa-calendar-expanded');
  if (!room || !panel) return;
  const calendar = sofaCalendarData();
  sofaState.calendarView = initialCalendarView(calendar, calendar.items || []);
  sofaState.calendarSelectedDate = null;
  renderSofaCalendar();
  closeSofaCalendar();
  panel.hidden = false;
  room.classList.add('is-calendar-open');
  void room.offsetWidth;
  room.classList.add('is-calendar-writing');
  sofaState.calendarTimer = setTimeout(() => room.classList.remove('is-calendar-writing'), 2700);
  setTimeout(() => $('.sofa-calendar-close')?.focus(), 40);
}

function handleSofaAction(action, element = null) {
  if (action === 'trait') { dismissSofaBubble(); cycleSofaTrait(); return; }
  if (action === 'collab') { dismissSofaBubble(); cycleSofaCollab(); return; }
  if (action === 'plant') { dismissSofaBubble(); showSofaPlantNote(); return; }
  if (action === 'speaker' || action === 'toggle-music') { dismissSofaBubble(); toggleSofaMusic(); return; }
  if (action === 'calendar') { dismissSofaBubble(); openSofaCalendar(); return; }
  if (action === 'calendar-prev' || action === 'calendar-next') {
    const view = sofaState.calendarView || initialCalendarView(sofaCalendarData(), sofaCalendarData().items || []);
    setSofaCalendarView(view.year, view.month + (action === 'calendar-next' ? 1 : -1));
    return;
  }
  if (action === 'calendar-day') { sofaState.calendarSelectedDate = element?.dataset.date || null; renderSofaCalendar(); return; }
  if (action === 'close-calendar') { closeSofaCalendar(); return; }
  if (action === 'dismiss-bubble') { dismissSofaBubble(); return; }
  if (action === 'lamp') {
    const room = $('#sofa-room');
    sofaState.lampBright = !sofaState.lampBright;
    room?.classList.toggle('is-lamp-bright', sofaState.lampBright);
  }
}

function renderAbout() {
  const { about } = state.content;
  if (!about) return;
  const title = $('#about-title');
  if (title) title.textContent = about.title || '';
  const room = $('#sofa-room');
  if (!room) return;
  room.innerHTML = sofaSceneMarkup(about);
  sofaState.traitIndex = -1;
  sofaState.collabIndex = -1;
  sofaState.musicPlaying = false;
  sofaState.lampBright = false;
  sofaState.calendarView = null;
  sofaState.calendarSelectedDate = null;
  renderSofaCalendar();
  updateSofaMusicUI();
  const audio = $('#sofa-audio');
  if (audio) {
    const src = about.sofa?.music?.audio || '';
    if (src) { audio.src = src; audio.load(); }
    audio.addEventListener('ended', () => setSofaMusicPlaying(false));
  }
}
function renderContact() {
  const { site } = state.content;
  const contact = site.contact || {};
  const email = contact.email || '';
  const phone = contact.phone || '';
  const emailHref = email ? `mailto:${encodeURIComponent(email).replace('%40', '@')}` : '#';
  const emailLink = $('#contact-email');
  if (emailLink) {
    emailLink.href = emailHref;
    emailLink.hidden = !contact.showEmail || !email;
  }
  const copy = $('#copy-email');
  if (copy) copy.hidden = !contact.showEmail || !email;
  const details = $('#contact-details');
  if (!details) return;
  const pieces = [];
  if (contact.showEmail && email) pieces.push(`<span class="contact-detail">邮箱：<a href="${emailHref}">${esc(email)}</a></span>`);
  if (contact.showPhone && phone) pieces.push(`<span class="contact-detail">电话：<a href="tel:${esc(phone)}">${esc(phone)}</a></span>`);
  if (contact.wechatId) pieces.push(`<span class="contact-detail">微信：${esc(contact.wechatId)}</span>`);
  if (contact.xiaohongshuName) {
    pieces.push(`<span class="contact-detail">小红书：${contact.xiaohongshuUrl ? `<a href="${esc(contact.xiaohongshuUrl)}" target="_blank" rel="noopener">${esc(contact.xiaohongshuName)}</a>` : esc(contact.xiaohongshuName)}</span>`);
  }
  if (contact.wechatQr) pieces.push(`<span class="contact-detail"><a href="${esc(contact.wechatQr)}" target="_blank" rel="noopener">查看微信二维码</a></span>`);
  details.innerHTML = pieces.join('');
  const copyButton = $('#copy-email');
  if (copyButton) copyButton.onclick = async () => {
    if (!email) return;
    try {
      await navigator.clipboard.writeText(email);
      toast('邮箱已复制，可以直接发给我');
    } catch (error) {
      toast(`邮箱：${email}`);
    }
  };
}

const dialog = $('#detail-dialog');
const dialogContent = $('#dialog-content');

function openDialog(html) {
  if (!dialog || !dialogContent) return;
  dialogContent.innerHTML = html;
  if (!dialog.open) dialog.showModal();
  syncBodyLock();
  const shell = $('.dialog-shell', dialog);
  if (shell) shell.scrollTop = 0;
}

function closeDialog() {
  if (dialog?.open) dialog.close();
}

function openProjectDialog(id) {
  const project = (state.content.projects || []).find((item) => item.id === id);
  if (!project) return;
  const gallery = (project.gallery || []).map((item) => `
    <figure>
      ${item.src ? `<img src="${esc(item.src)}" alt="${esc(item.caption || project.title)}" loading="lazy">` : '<div class="gallery-placeholder">图片预留位 · 可在编辑室上传</div>'}
      <figcaption>${esc(item.caption || '项目图片')}</figcaption>
    </figure>`).join('');
  openDialog(`
    <p class="dialog-kicker">${esc(project.label || 'PROJECT FILE')} · ${esc((project.categories || []).join(' / '))}</p>
    <h2 class="dialog-title" id="dialog-title">${esc(project.title)}</h2>
    <div class="dialog-meta"><span><strong>角色</strong> ${esc(project.role || '')}</span>${project.period ? `<span><strong>时间</strong> ${esc(project.period)}</span>` : ''}</div>
    <p class="dialog-lead">${esc(project.summary || '')}</p>
    <div class="dialog-metrics">${(project.metrics || []).map((metric) => `<div class="dialog-metric"><strong>${esc(metric.value)}</strong><span>${esc(metric.label)}${metric.note ? ` · ${esc(metric.note)}` : ''}</span></div>`).join('')}</div>
    <div class="case-sections">
      <section class="case-block"><h3>背景</h3><p>${esc(project.background || '')}</p></section>
      <section class="case-block"><h3>我的任务</h3><p>${esc(project.task || '')}</p></section>
      <section class="case-block is-wide"><h3>我做了什么</h3><ul>${(project.actions || []).map((action) => `<li>${esc(action)}</li>`).join('')}</ul></section>
      <section class="case-block"><h3>结果</h3><p>${esc(project.result || '')}</p></section>
      <section class="case-block is-reflection"><h3>复盘</h3><p>${esc(project.reflection || '')}</p></section>
    </div>
    ${gallery ? `<div class="dialog-gallery">${gallery}</div>` : ''}
  `);
}

function openFeaturedDialog(id) {
  const item = (state.content.featured || []).find((entry) => entry.id === id);
  if (!item) return;
  const thought = (item.thought || '').trim();
  const cover = item.cover
    ? `<img class="featured-detail-cover-image" src="${esc(item.cover)}" alt="${esc(item.title)} 封面">`
    : `<div class="featured-detail-cover-placeholder"><span class="placeholder-icon" aria-hidden="true">▧</span><strong>封面图预留位</strong><small>后续可在编辑室上传作品封面</small></div>`;
  const thoughtBody = thought
    ? `<div class="featured-thought-text">${esc(thought)}</div>`
    : `<div class="featured-thought-empty" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>`;
  openDialog(`
    <article class="featured-detail">
      <p class="dialog-kicker">我的输出 · ${esc(item.medium || '作品')}</p>
      <h2 class="dialog-title" id="dialog-title">${esc(item.title)}</h2>
      <div class="featured-detail-meta">
        <span><strong>作者</strong> ${esc(item.author || '待补充')}</span>
        <span><strong>时间</strong> ${esc(item.time || '待补充')}</span>
      </div>
      <div class="featured-detail-cover">${cover}</div>
      <section class="featured-thought-box">
        <p class="mini-label">我的思考 · 不超过 1000 字</p>
        ${thoughtBody}
      </section>
    </article>`);
}

function openMediaDialog(folderId, tabId, index) {
  const folder = state.content.workroom?.folders?.find((item) => item.id === folderId);
  const tab = folder?.tabs?.find((item) => item.id === tabId);
  const item = tab?.media?.[index];
  if (!folder || !tab || !item) return;
  const isVideo = item.type === 'video';
  const number = String(index + 1).padStart(2, '0');
  const alt = item.caption || `${tab.label || '工作间'} ${isVideo ? '视频' : '图片'} ${number}`;
  const stage = isVideo
    ? (item.src
        ? `<video class="media-dialog-video" controls autoplay playsinline ${item.poster ? `poster="${esc(item.poster)}"` : ''}><source src="${esc(item.src)}" type="video/mp4">你的浏览器不支持视频播放。</video>`
        : `<div class="media-dialog-placeholder video-dialog-placeholder"><span class="play-pixel" aria-hidden="true">▶</span><strong>视频预留位 ${number}</strong><small>后续上传视频后，点击这里就能单独播放</small></div>`)
    : (item.src
        ? `<img class="media-dialog-image" src="${esc(item.src)}" alt="${esc(alt)}">`
        : `<div class="media-dialog-placeholder image-dialog-placeholder"><span class="placeholder-icon" aria-hidden="true">▧</span><strong>图片预留位 ${number}</strong><small>后续上传图片后，点击这里就能单独查看</small></div>`);
  const description = (item.description || '').trim();
  const descriptionHtml = description
    ? `<div class="media-dialog-description"><p class="mini-label">说明</p><p>${esc(description)}</p></div>`
    : (tab.displayMode === 'notes' && !isVideo
        ? `<div class="media-dialog-description is-empty"><p class="mini-label">说明预留位 · 约 500 字</p><div class="note-ruled-placeholder" aria-hidden="true">${'<span></span>'.repeat(8)}</div></div>`
        : '');
  openDialog(`
    <article class="media-dialog">
      <p class="dialog-kicker">${esc(folder.title || '')} · ${esc(tab.label || '')} · ${isVideo ? '视频' : '图片'} ${number}</p>
      <h2 class="dialog-title" id="dialog-title">${esc(tab.label || '工作间')} · ${isVideo ? '视频' : '图片'} ${number}</h2>
      <div class="media-dialog-stage ${isVideo ? 'is-video' : 'is-image'}">${stage}</div>
      ${item.caption && folder.id !== 'design' ? `<p class="media-dialog-caption">${esc(item.caption)}</p>` : ''}
      ${descriptionHtml}
    </article>`);
}

function openEntryDialog(entryOrId) {
  const entry = typeof entryOrId === 'string' ? (state.content.library.entries || []).find((item) => item.id === entryOrId) : entryOrId;
  if (!entry) return;
  openDialog(`
    <article class="thought-dialog">
      <p class="dialog-kicker">暹罗档案 · ${esc(mediumName(entry.medium))}</p>
      <h2 class="dialog-title" id="dialog-title">${esc(entry.title)}</h2>
      <div class="dialog-meta">
        <span><strong>状态</strong> ${esc(entry.status || '看过')}</span>
        ${entry.creator ? `<span><strong>作者 / 主创</strong> ${esc(entry.creator)}</span>` : ''}
        ${entry.year ? `<span><strong>年份</strong> ${esc(entry.year)}</span>` : ''}
        ${entry.sample ? '<span class="sample-badge">示例条目</span>' : ''}
      </div>
      <blockquote class="thought-quote">${esc(entry.thought || '这一条还没有写下想法。')}</blockquote>
      ${listTags(entry.tags || [], 'tag-row thought-tags')}
      ${entry.sample ? '<p class="thought-sample-note">这是一条示例档案。打开编辑室，在「全量片库」里替换成真实作品和你的想法。</p>' : ''}
    </article>
  `);
}

function openPlaceDialog(id) {
  const place = (state.content.travel?.places || []).find((item) => item.id === id);
  if (!place) return;
  openDialog(`
    <article class="thought-dialog">
      <p class="dialog-kicker">TRAVEL LOG · 航行图</p>
      <h2 class="dialog-title" id="dialog-title">${esc(place.name)}</h2>
      <div class="dialog-meta"><span><strong>地区</strong> ${esc(place.region || '')}</span>${place.year ? `<span><strong>年份</strong> ${esc(place.year)}</span>` : ''}</div>
      <div class="travel-dialog-photo">${place.photo ? `<img src="${esc(place.photo)}" alt="${esc(place.name)} 旅行照片">` : '<div class="gallery-placeholder">旅行照片预留位 · 可在编辑室上传</div>'}</div>
      ${place.note ? `<p class="travel-dialog-note">${esc(place.note)}</p>` : ''}
    </article>
  `);
}
function syncBodyLock() {
  document.body.classList.toggle('dialog-open', !!(zoneDialog?.open || dialog?.open));
}

function setActiveZoneUI(zone) {
  $$('[data-nav]').forEach((link) => link.classList.toggle('is-active', link.dataset.nav === zone));
  const tipKey = zone === 'room' ? 'room' : (zone === 'collection' ? 'archive' : zone);
  const tip = state.content.guide?.tips?.[tipKey];
  const petText = $('#pet-text');
  if (petText && tip) petText.textContent = tip;
}

function setupZoneWindows() {
  zoneDialog = $('#zone-dialog');
  zoneDialogBody = $('#zone-dialog-body');
  zoneDialogScroll = $('#zone-dialog-scroll');
  const stats = $('.stats-strip');
  const work = $('#work');
  if (stats && work) work.prepend(stats);
  ZONES.forEach((id) => {
    const section = document.getElementById(id);
    if (section && zoneDialogBody) zoneDialogBody.appendChild(section);
  });
  $('#zone-dialog-close')?.addEventListener('click', closeZone);
  zoneDialog?.addEventListener('click', (event) => {
    if (event.target === zoneDialog) closeZone();
  });
  zoneDialog?.addEventListener('close', () => {
    ZONES.forEach((id) => document.getElementById(id)?.classList.remove('is-current'));
    syncBodyLock();
    setActiveZoneUI('room');
    setPetPanel(false);
    if (isNavigableZone(location.hash.replace('#', '')) && location.hash.replace('#', '') !== 'room') history.replaceState(null, '', location.pathname + location.search);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && zoneDialog?.open) closeZone();
  });
  window.addEventListener('hashchange', () => {
    const id = location.hash.replace('#', '');
    if (isNavigableZone(id) && id !== 'room' && !zoneDialog?.open) openZone(id);
    else if (!id && zoneDialog?.open) closeZone();
  });
  setActiveZoneUI('room');
}

function openZone(zone) {
  if (!isNavigableZone(zone) || zone === 'room' || !zoneDialog) return;
  if (zone !== 'about') { pauseSofaMusic(); closeSofaCalendar(); }
  const sectionIds = zoneSectionIds(zone);
  ZONES.forEach((id) => document.getElementById(id)?.classList.toggle('is-current', sectionIds.includes(id)));
  sectionIds.forEach((id) => document.getElementById(id)?.querySelectorAll('.reveal').forEach((item) => item.classList.add('is-visible')));
  const title = $('#zone-dialog-title');
  if (title) title.textContent = ZONE_TITLES[zone] || '小茴的房间';
  if (!zoneDialog.open) zoneDialog.showModal();
  if (zoneDialogScroll) zoneDialogScroll.scrollTop = 0;
  syncBodyLock();
  setActiveZoneUI(zone);
  hideCatSpeech();
  setPetPanel(false);
  history.replaceState(null, '', `#${zone}`);
}

function closeZone() {
  pauseSofaMusic();
  closeSofaCalendar();
  if (zoneDialog?.open) {
    zoneDialog.close();
  } else {
    syncBodyLock();
    setActiveZoneUI('room');
  }
  if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
}

function jumpTo(id) {
  if (id === 'room') { closeZone(); return; }
  openZone(id);
}

function setPetPanel(open) {
  const panel = $('#pet-panel');
  const button = $('#pet-button');
  if (!panel || !button) return;
  panel.hidden = !open;
  button.setAttribute('aria-expanded', String(open));
}

function showCatSpeech(text, autoHide = 0) {
  const bubble = $('#cat-speech');
  if (!bubble) return;
  if (text) bubble.textContent = text;
  bubble.classList.add('is-visible');
  positionCatSpeech();
  clearTimeout(state.speechTimer);
  if (autoHide) state.speechTimer = setTimeout(() => bubble.classList.remove('is-visible'), autoHide);
}

function hideCatSpeech() {
  clearTimeout(state.speechTimer);
  $('#cat-speech')?.classList.remove('is-visible');
}

function setCatTransform(x, y, facing) {
  if (!catWalker) return;
  const shiftedX = facing < 0 ? x + 29 : x;
  catWalker.setAttribute('transform', `translate(${shiftedX.toFixed(1)} ${y.toFixed(1)}) scale(${(facing * 4.6).toFixed(2)} 4.6)`);
}

function positionCatSpeech() {
  const scene = $('.hero-scene');
  const walker = $('.cat-walker');
  const speech = $('#cat-speech');
  if (!scene || !walker || !speech) return;
  const sr = scene.getBoundingClientRect();
  const wr = walker.getBoundingClientRect();
  if (!sr.width || !sr.height) return;
  speech.style.left = `${wr.left + wr.width / 2 - sr.left}px`;
  speech.style.bottom = `${sr.height - (wr.top - sr.top) + 6}px`;
}

function scheduleCatNextMove() {
  clearTimeout(catTimer);
  if (!catWalker || reduceMotion) return;
  catTimer = setTimeout(() => catMoveOnce(), 900 + Math.random() * 2100);
}

function animateCatMove(toX, toY, duration) {
  return new Promise((resolve) => {
    const fromX = catPos.x;
    const fromY = catPos.y;
    const start = performance.now();
    function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const x = fromX + (toX - fromX) * ease;
      const hop = Math.abs(Math.sin(t * Math.PI * 5)) * 4;
      const y = fromY + (toY - fromY) * ease - hop;
      setCatTransform(x, y, catFacing);
      if ($('#cat-speech')?.classList.contains('is-visible')) positionCatSpeech();
      if (t < 1) requestAnimationFrame(frame);
      else { setCatTransform(toX, toY, catFacing); resolve(); }
    }
    requestAnimationFrame(frame);
  });
}

async function catMoveOnce() {
  if (!catWalker || reduceMotion) return;
  const minX = 90;
  const maxX = 1200;
  const minY = 568;
  const maxY = 648;
  const toX = minX + Math.random() * (maxX - minX);
  const toY = minY + Math.random() * (maxY - minY);
  catFacing = toX < catPos.x ? -1 : 1;
  catWalker.classList.add('is-walking');
  await animateCatMove(toX, toY, 1500 + Math.random() * 1700);
  catWalker.classList.remove('is-walking');
  catPos = { x: toX, y: toY };
  scheduleCatNextMove();
}

function setupCatWander() {
  catWalker = $('.cat-walker');
  if (!catWalker || reduceMotion) return;
  catPos = { x: 642, y: 610 };
  catFacing = 1;
  setCatTransform(catPos.x, catPos.y, catFacing);
  scheduleCatNextMove();
  window.addEventListener('resize', () => { if ($('#cat-speech')?.classList.contains('is-visible')) positionCatSpeech(); });
}

function refreshWorkroomView() {
  renderWorkroom();
  requestAnimationFrame(() => {
    const stage = $('#workroom-page-stage:not([hidden])');
    stage?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
  });
}

function setupMapPan() {
  const map = $('#world-map');
  if (!map) return;
  const finishPan = (event) => {
    if (!mapPanState || (event && event.pointerId !== mapPanState.pointerId)) return;
    mapPanState = null;
    map.classList.remove('is-dragging');
  };
  map.addEventListener('pointerdown', (event) => {
    if (mapZoomValue() <= 1 || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (event.target instanceof Element && event.target.closest('.map-pin')) return;
    const svg = $('svg', map);
    if (!svg) return;
    const vb = mapViewBox();
    const rect = map.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    state.mapCenter = { x: vb.x + vb.w / 2, y: vb.y + vb.h / 2 };
    mapPanState = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      center: { ...state.mapCenter },
      viewWidth: vb.w,
      viewHeight: vb.h,
      rectWidth: rect.width,
      rectHeight: rect.height
    };
    map.setPointerCapture?.(event.pointerId);
    map.classList.add('is-dragging');
    event.preventDefault();
  });
  map.addEventListener('pointermove', (event) => {
    if (!mapPanState || event.pointerId !== mapPanState.pointerId) return;
    const svg = $('svg', map);
    if (!svg) return;
    const dx = event.clientX - mapPanState.startX;
    const dy = event.clientY - mapPanState.startY;
    const nextCenter = clampMapCenter({
      x: mapPanState.center.x - (dx * mapPanState.viewWidth) / mapPanState.rectWidth,
      y: mapPanState.center.y - (dy * mapPanState.viewHeight) / mapPanState.rectHeight
    });
    state.mapCenter = nextCenter;
    const vb = mapViewBox();
    svg.setAttribute('viewBox', `${vb.x.toFixed(2)} ${vb.y.toFixed(2)} ${vb.w.toFixed(2)} ${vb.h.toFixed(2)}`);
    event.preventDefault();
  });
  map.addEventListener('pointerup', finishPan);
  map.addEventListener('pointercancel', finishPan);
  map.addEventListener('lostpointercapture', finishPan);
}
function setupInteractions() {
  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const sofaAction = target.closest('[data-sofa-action]');
    if (sofaAction) {
      event.preventDefault();
      handleSofaAction(sofaAction.dataset.sofaAction, sofaAction);
      return;
    }

    const hashLink = target.closest('a[href^="#"]');
    if (hashLink) {
      const id = hashLink.getAttribute('href').slice(1);
      if (id === 'room') { event.preventDefault(); closeZone(); return; }
      if (isNavigableZone(id) && id !== 'room') { event.preventDefault(); setPetPanel(false); openZone(id); return; }
    }

    const jump = target.closest('[data-jump]');
    if (jump) {
      jumpTo(jump.dataset.jump);
      return;
    }

    const mediaOpen = target.closest('[data-open-media]');
    if (mediaOpen) {
      openMediaDialog(mediaOpen.dataset.folderId, mediaOpen.dataset.tabId, Number(mediaOpen.dataset.mediaIndex));
      return;
    }

    const folderToggle = target.closest('[data-folder-toggle]');
    if (folderToggle) {
      const folderId = folderToggle.dataset.folderToggle;
      workroomState.openFolder = workroomState.openFolder === folderId ? null : folderId;
      const folder = state.content.workroom?.folders?.find((item) => item.id === workroomState.openFolder);
      ensureWorkroomTab(folder);
      refreshWorkroomView();
      return;
    }

    const folderTab = target.closest('[data-folder-tab]');
    if (folderTab) {
      const folderId = folderTab.dataset.folderTab;
      workroomState.openFolder = folderId;
      workroomState.activeTab[folderId] = folderTab.dataset.tabId;
      refreshWorkroomView();
      return;
    }

    const projectFilter = target.closest('[data-project-filter]');
    if (projectFilter) {
      state.projectFilter = projectFilter.dataset.projectFilter;
      renderProjectFilters();
      renderProjects();
      return;
    }

    const featuredFilter = target.closest('[data-featured-filter]');
    if (featuredFilter) {
      state.featuredFilter = featuredFilter.dataset.featuredFilter;
      renderFeaturedFilters();
      renderFeatured();
      return;
    }

    const projectOpen = target.closest('[data-open-project]');
    if (projectOpen) {
      openProjectDialog(projectOpen.dataset.openProject);
      return;
    }

    const projectCard = target.closest('.project-card');
    if (projectCard && !target.closest('a')) {
      openProjectDialog(projectCard.dataset.projectId);
      return;
    }

    const featured = target.closest('[data-featured-id]');
    if (featured) {
      openFeaturedDialog(featured.dataset.featuredId);
      return;
    }

    const drawer = target.closest('[data-medium]');
    if (drawer) {
      state.library.medium = drawer.dataset.medium;
      state.library.status = 'all';
      state.library.query = '';
      state.library.limit = 12;
      const search = $('#library-search');
      const status = $('#library-status');
      if (search) search.value = '';
      if (status) status.value = 'all';
      const clear = $('#library-search-clear');
      if (clear) clear.hidden = true;
      $$('.drawer-card').forEach((card) => {
        const active = card.dataset.medium === state.library.medium;
        card.classList.toggle('is-active', active);
        card.setAttribute('aria-pressed', String(active));
        const stateLabel = $('.drawer-state', card);
        if (stateLabel) stateLabel.textContent = active ? '已拉开' : '点击拉开';
        card.setAttribute('aria-label', `${active ? '已拉开' : '拉开'}${card.querySelector('.drawer-name')?.textContent || ''}抽屉`);
      });
      renderLibraryList();
      return;
    }

    const entryRow = target.closest('[data-entry-id]');
    if (entryRow) {
      openEntryDialog(entryRow.dataset.entryId);
      return;
    }

    if (target.closest('#library-random')) {
      openLibraryRandom();
      return;
    }

    if (target.closest('#library-more')) {
      state.library.limit += 12;
      renderLibraryList();
      return;
    }

    const mapView = target.closest('[data-map-view]');
    if (mapView) {
      state.mapView = mapView.dataset.mapView;
      $$('[data-map-view]').forEach((button) => {
        const active = button.dataset.mapView === state.mapView;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      renderWorldMap();
      return;
    }

    const zoomButton = target.closest('[data-map-zoom]');
    if (zoomButton) {
      const action = zoomButton.dataset.mapZoom;
      const current = mapZoomValue();
      if (action === 'in') setMapZoom(current + 0.5);
      else if (action === 'out') setMapZoom(current - 0.5);
      else setMapZoom(1);
      return;
    }

    const diaryNav = target.closest('[data-diary-nav]');
    if (diaryNav) {
      const places = sortedTravelPlaces();
      const index = places.findIndex((place) => place.id === diaryNav.dataset.placeId);
      const nextIndex = index + (diaryNav.dataset.diaryNav === 'next' ? 1 : -1);
      if (places[nextIndex]) openTravelDiary(places[nextIndex].id, diaryNav.dataset.diaryNav);
      return;
    }

    const place = target.closest('[data-place-id]');
    if (place) {
      openTravelDiary(place.dataset.placeId);
      return;
    }

    const roomZone = target.closest('.room-zone');
    if (roomZone) {
      jumpTo(roomZone.dataset.zone);
      return;
    }

    if (target.closest('.room-cat')) {
      setPetPanel($('#pet-panel')?.hidden ?? true);
      showCatSpeech('我在这儿，随时可以带路。', 2600);
      return;
    }
  });

  $('#library-search')?.addEventListener('input', (event) => {
    state.library.query = event.target.value.trim();
    state.library.limit = 12;
    const clear = $('#library-search-clear');
    if (clear) clear.hidden = !state.library.query;
    renderLibraryList();
  });

  $('#library-search-clear')?.addEventListener('click', () => {
    const input = $('#library-search');
    if (input) input.value = '';
    state.library.query = '';
    state.library.limit = 12;
    const clear = $('#library-search-clear');
    if (clear) clear.hidden = true;
    renderLibraryList();
    input?.focus();
  });

  $('#library-status')?.addEventListener('change', (event) => {
    state.library.status = event.target.value;
    state.library.limit = 12;
    renderLibraryList();
  });

  $('#dialog-close')?.addEventListener('click', closeDialog);
  dialog?.addEventListener('click', (event) => {
    if (event.target === dialog) closeDialog();
  });
  dialog?.addEventListener('close', () => syncBodyLock());

  $('#pet-button')?.addEventListener('click', () => {
    setPetPanel($('#pet-panel')?.hidden ?? true);
  });
  $$('#pet-panel a').forEach((link) => link.addEventListener('click', () => setPetPanel(false)));
  document.addEventListener('pointerover', (event) => {
    const speaker = event.target instanceof Element ? event.target.closest('.hotspot-speaker') : null;
    if (!speaker) return;
    if (event.relatedTarget instanceof Node && speaker.contains(event.relatedTarget)) return;
    burstSofaNotes();
  });
}

function setupRoom() {
  const guide = state.content.guide || {};
  const tips = guide.tips || {};
  $$('.room-zone').forEach((zone) => {
    const show = () => showCatSpeech(tips[zone.dataset.zone] || guide.intro || '');
    zone.addEventListener('mouseenter', show);
    zone.addEventListener('focus', show);
    zone.addEventListener('mouseleave', hideCatSpeech);
    zone.addEventListener('blur', hideCatSpeech);
  });
  const cat = $('.room-cat');
  if (cat) {
    cat.addEventListener('mouseenter', () => showCatSpeech(guide.intro || ''));
    cat.addEventListener('mouseleave', hideCatSpeech);
    cat.addEventListener('focus', () => showCatSpeech(guide.intro || ''));
    cat.addEventListener('blur', hideCatSpeech);
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const zone = target.closest('.room-zone');
    if (zone) {
      event.preventDefault();
      jumpTo(zone.dataset.zone);
      return;
    }
    const catEl = target.closest('.room-cat');
    if (catEl) {
      event.preventDefault();
      setPetPanel($('#pet-panel')?.hidden ?? true);
      showCatSpeech('我在这儿，随时可以带路。', 2600);
      return;
    }
    const pin = target.closest('.map-pin');
    if (pin) {
      event.preventDefault();
      openTravelDiary(pin.dataset.placeId);
    }
  });
  setTimeout(() => showCatSpeech(guide.intro || '欢迎来我的小屋。', 5200), 600);
}

function setupReveal() {
  const items = $$('.reveal');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    items.forEach((item) => item.classList.add('is-visible'));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  items.forEach((item) => observer.observe(item));
}

function setupScrollSpy() {
  const sections = ['room', 'work', 'screening', 'archive', 'travel', 'about', 'contact']
    .map((id) => document.getElementById(id)).filter(Boolean);
  let scheduled = false;
  const update = () => {
    scheduled = false;
    const marker = window.scrollY + Math.min(window.innerHeight * 0.36, 300);
    let current = sections[0]?.id || 'room';
    sections.forEach((section) => { if (section.offsetTop <= marker) current = section.id; });
    if (current === state.activeZone) return;
    state.activeZone = current;
    $$('[data-nav]').forEach((link) => link.classList.toggle('is-active', link.dataset.nav === current));
    const tip = state.content.guide?.tips?.[current] || '';
    const petText = $('#pet-text');
    if (petText && tip) petText.textContent = tip;
  };
  window.addEventListener('scroll', () => {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(update);
    }
  }, { passive: true });
  window.addEventListener('resize', update);
  update();
}

function setupPetGuide() {
  const button = $('#pet-button');
  if (!button) return;
  button.title = '小茴的快捷路线';
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      setPetPanel(false);
      hideCatSpeech();
    }
  });
}

init();
