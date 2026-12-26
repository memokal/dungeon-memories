import { sfx } from './audio/sfx';
import { computeWeaponGrip, POTION_EFFECT_INFO } from './core/dungeon';
import { Point } from './core/fov';
import { canEquipInSlot, canReinforceArmor, canSharpenWeapon, GameEngine, MAX_ENCHANT } from './core/game';
import { getItemMaterialSpec, getMaterialSlotBg, getQualityLabel, MATERIAL_TIERS } from './core/materials';
import { ROOM_REGISTRY } from './core/rooms';
import { saveGame } from './core/save';
import { ALL_ENEMY_KINDS } from './core/testArena';
import {
  AdjustableStatKey,
  EquipSlotKey,
  Item,
  ItemQuality,
  MagicElement,
  PhysDamageType,
  QuickBeltPageIndex,
  Tile,
  WeaponTraitId,
} from './core/types';
import {
  drawHeroModular,
  drawHudIcon,
  drawItemIcon,
  drawSlotPlaceholder,
  HudIconKind,
  setSessionPotionShapes,
  SlotPlaceholderKind,
} from './render/art';
import { HybridDungeonRenderer } from './render/renderer';

const engine = GameEngine.boot();
setSessionPotionShapes(engine.state.potionShapes);
const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
const renderer = new HybridDungeonRenderer(canvas);
renderer.snapToState(engine.state);

// Draw custom HUD icons (zero system emojis!)
const staticIcons: Array<[string, HudIconKind, number]> = [
  ['icoWait', 'wait', 64],
  ['icoSearch', 'search', 64],
  ['icoSpeed', 'speed', 64],
  ['icoBag', 'bag', 72],
  ['icoSandbox', 'sandbox', 48],
  ['icoJournal', 'journal', 48],
  ['icoMenu', 'menu', 48],
];
for (const [id, kind, sz] of staticIcons) {
  const cv = document.getElementById(id) as HTMLCanvasElement;
  drawHudIcon(cv.getContext('2d')!, kind, sz);
}
const icoGoldBag = document.getElementById('icoGoldBag') as HTMLCanvasElement;
drawItemIcon(icoGoldBag.getContext('2d')!, 'gold', 40);

// HUD elements
const hudHeroCanvas = document.getElementById('hudHeroCanvas') as HTMLCanvasElement;
const hudHeroCtx = hudHeroCanvas.getContext('2d')!;
const btnHeroPortrait = document.getElementById('btnHeroPortrait')!;
const uiLevel = document.getElementById('uiLevel')!;
const uiHpBar = document.getElementById('uiHpBar') as HTMLElement;
const uiHpText = document.getElementById('uiHpText')!;
const uiMpBar = document.getElementById('uiMpBar') as HTMLElement;
const uiMpText = document.getElementById('uiMpText')!;
const uiXpBar = document.getElementById('uiXpBar') as HTMLElement;
const uiStatusBadges = document.getElementById('uiStatusBadges')!;
const uiFloatingLog = document.getElementById('uiFloatingLog')!;
const stairsBtn = document.getElementById('stairsBtn')!;
const forgeBtn = document.getElementById('forgeBtn')!;
const beltAssignBanner = document.getElementById('beltAssignBanner')!;
const throwBanner = document.getElementById('throwBanner')!;
const throwBannerText = document.getElementById('throwBannerText')!;
const btnCancelThrow = document.getElementById('btnCancelThrow')!;
const rangedAimBanner = document.getElementById('rangedAimBanner')!;
const rangedAimText = document.getElementById('rangedAimText')!;
const btnCancelAim = document.getElementById('btnCancelAim')!;

// Ground-item pickup square above Bag
const groundPickupWrap = document.getElementById('groundPickupWrap')!;
const btnGroundPickup = document.getElementById('btnGroundPickup')!;
const icoGroundPickup = document.getElementById('icoGroundPickup') as HTMLCanvasElement;
const uiGroundPickupCnt = document.getElementById('uiGroundPickupCnt')!;

const btnWait = document.getElementById('btnWait')!;
const btnSearch = document.getElementById('btnSearch')!;
const btnSpeed = document.getElementById('btnSpeed')!;
const uiSpeedCnt = document.getElementById('uiSpeedCnt')!;
const btnQuickPage = document.getElementById('btnQuickPage')!;
const pageQuads = [
  document.getElementById('pQuad0')!,
  document.getElementById('pQuad1')!,
  document.getElementById('pQuad2')!,
];
const btnBag = document.getElementById('btnBag')!;
const cntBag = document.getElementById('cntBag')!;
const qSlotBtns = [
  document.getElementById('qSlot0')!,
  document.getElementById('qSlot1')!,
  document.getElementById('qSlot2')!,
  document.getElementById('qSlot3')!,
];

// Bag & Item Pop-up UI
const bagOverlay = document.getElementById('bagOverlay')!;
const bagTitle = document.getElementById('bagTitle')!;
const bagStats = document.getElementById('bagStats')!;
const bagAssignHint = document.getElementById('bagAssignHint')!;
const uiBagGold = document.getElementById('uiBagGold')!;
const equipRowMain = document.getElementById('equipRowMain')!;
const equipRowSpecial = document.getElementById('equipRowSpecial')!;
const bagDropZone = document.getElementById('bagDropZone')!;
const bagGrid = document.getElementById('bagGrid')!;
const dragGhost = document.getElementById('dragGhost')!;
const dragGhostCanvas = document.getElementById('dragGhostCanvas') as HTMLCanvasElement;

const slotPickerOverlay = document.getElementById('slotPickerOverlay')!;
const slotPickerTitle = document.getElementById('slotPickerTitle')!;
const slotPickerSub = document.getElementById('slotPickerSub')!;
const slotPickerList = document.getElementById('slotPickerList')!;

const itemPopupOverlay = document.getElementById('itemPopupOverlay')!;
const itemPopupBody = document.getElementById('itemPopupBody')!;

// Forge / Sharpening UI
const forgeOverlay = document.getElementById('forgeOverlay')!;
const forgeTitle = document.getElementById('forgeTitle')!;
const forgeSub = document.getElementById('forgeSub')!;
const forgeList = document.getElementById('forgeList')!;
const forgeNote = document.getElementById('forgeNote')!;

// Test Panel UI
const btnTestPanel = document.getElementById('btnTestPanel')!;
const btnMenuTestPanel = document.getElementById('btnMenuTestPanel')!;
const testOverlay = document.getElementById('testOverlay')!;
const testModeSub = document.getElementById('testModeSub')!;
const testPanelBody = document.getElementById('testPanelBody')!;

// Character Stats & Stat Tooltip UI
const statsOverlay = document.getElementById('statsOverlay')!;
const statsDepthLine = document.getElementById('statsDepthLine')!;
const statsBody = document.getElementById('statsBody')!;
const statInfoOverlay = document.getElementById('statInfoOverlay')!;
const statInfoTitle = document.getElementById('statInfoTitle')!;
const statInfoBody = document.getElementById('statInfoBody')!;

// Journal, Menu, Title & Exit screens
const btnJournal = document.getElementById('btnJournal')!;
const journalOverlay = document.getElementById('journalOverlay')!;
const journalTitle = document.getElementById('journalTitle')!;
const uiLogHistory = document.getElementById('uiLogHistory')!;

const btnMenu = document.getElementById('btnMenu')!;
const menuOverlay = document.getElementById('menuOverlay')!;
const menuHeading = document.getElementById('menuHeading')!;
const menuMainView = document.getElementById('menuMainView') as HTMLElement;
const menuSettingsView = document.getElementById('menuSettingsView') as HTMLElement;
const btnOpenSettings = document.getElementById('btnOpenSettings')!;
const btnBackMenu = document.getElementById('btnBackMenu')!;
const btnSoundToggle = document.getElementById('btnSoundToggle')!;
const btnSaveToMainMenu = document.getElementById('btnSaveToMainMenu')!;
const btnSaveAndQuit = document.getElementById('btnSaveAndQuit')!;

const mainMenuScreen = document.getElementById('mainMenuScreen')!;
const mainMenuStatus = document.getElementById('mainMenuStatus')!;
const btnContinueRun = document.getElementById('btnContinueRun')!;
const btnNewTestFromTitle = document.getElementById('btnNewTestFromTitle')!;
const btnNewRunFromTitle = document.getElementById('btnNewRunFromTitle')!;

const exitScreen = document.getElementById('exitScreen')!;
const btnReopenGame = document.getElementById('btnReopenGame')!;

// Death & Floor transition UI
const deathOverlay = document.getElementById('deathOverlay')!;
const uiDeathCause = document.getElementById('uiDeathCause')!;
const dsDepth = document.getElementById('dsDepth')!;
const dsLevel = document.getElementById('dsLevel')!;
const dsKills = document.getElementById('dsKills')!;
const dsGoldTurn = document.getElementById('dsGoldTurn')!;
const btnRestart = document.getElementById('btnRestart')!;
const floorFade = document.getElementById('floorFade')!;
const floorFadeTitle = document.getElementById('floorFadeTitle')!;

let walkQueue: Point[] = [];
let walkTimer = 0;
let isTransitioning = false;

// Speed-step state (mobile toggle + Shift hold on PC)
let speedArmed = false;
let shiftHeld = false;

// Direct Blinking Quick-Belt Assignment Mode! (null = inactive)
let beltAssignItemId: number | null = null;
// Direct Empty-Belt-Slot -> Pick-From-Bag Assignment Mode!
let assignTargetBeltSlot: { page: QuickBeltPageIndex; slot: 0 | 1 | 2 | 3 } | null = null;
// Map Throw-Target Mode!
let throwingItemId: number | null = null;

// Quick-Belt Ranged Weapon & Spellbook Free-Aim & Auto-Target Lock!
let rangedAimWeaponId: number | null = null;
let spellAimItemId: number | null = null;
let lockedWeaponId: number | null = null;
let lockedEnemyId: number | null = null;

const ELEMENT_META: Record<MagicElement, { label: string; color: string }> = {
  fire:  { label: 'Ateş', color: '#ff8a3d' },
  water: { label: 'Su / Buz', color: '#6be4ff' },
  earth: { label: 'Toprak', color: '#d4a359' },
  air:   { label: 'Hava', color: '#8ef5d4' },
  light: { label: 'Aydınlık', color: '#ffe885' },
  dark:  { label: 'Karanlık', color: '#c796ff' },
};

function clearRangedLock(): void {
  rangedAimWeaponId = null;
  spellAimItemId = null;
  lockedWeaponId = null;
  lockedEnemyId = null;
  renderer.lockedTargetId = null;
  if (throwingItemId === null) renderer.aimPreview = null;
  rangedAimBanner.classList.remove('show');
}

function makeChargeBadge(charged: boolean): HTMLElement {
  const b = document.createElement('span');
  b.className = `charge-badge${charged ? '' : ' empty'}`;
  const fill = charged ? '#ffdf40' : '#7a8499';
  const stroke = charged ? '#4a3500' : '#1b202e';
  b.innerHTML = `<svg viewBox="0 0 16 16" fill="none"><polygon points="9.6,1 3.4,8.8 7.5,8.8 6.2,15 12.6,7.2 8.5,7.2" fill="${fill}" stroke="${stroke}" stroke-width="0.9" stroke-linejoin="round"/></svg>`;
  return b;
}

type BagTab = 'all' | 'gear' | 'use' | 'special';
let activeBagTab: BagTab = 'all';
let popupItemId: number | null = null;
let popupPreferredSlot: EquipSlotKey | undefined = undefined;

interface ForgeContext {
  mode: 'weapon' | 'armor';
  whetstoneId?: number;
  armorKitId?: number;
  useFloorForge?: boolean;
  useFloorArmory?: boolean;
  label: string;
}
let activeForgeCtx: ForgeContext | null = null;

const WEAPON_TRAIT_LABELS: Record<WeaponTraitId, string> = {
  cleave: 'Savurma: vurduğunda bitişik düşmanlara da hasar verir',
  knockback: 'Geri İtme: düşmanı savurur; duvara çarparsa +3 hasar & 1 tur Sersem',
  pierce_armor: 'Zırh Delme: düşmanın Koruma değerini yok sayar',
  backstab: 'Suikast: kritik vuruşlarda +%50 ekstra hasar',
  staff_int: 'Büyü Asası: hasarı Güç yerine Zeka (INT) ile ölçeklenir',
};

const DMG_TYPE_LABELS: Record<PhysDamageType, string> = {
  slash: 'Kesme',
  pierce: 'Delme',
  crush: 'Ezme',
};

const SLOT_LABELS: Record<EquipSlotKey, string> = {
  weapon: 'Silah',
  head: 'Kafa',
  body: 'Gövde',
  boots: 'Ayakkabı',
  trinket1: 'Takı 1',
  trinket2: 'Takı 2',
  artifact1: 'Artifakt 1',
  artifact2: 'Artifakt 2',
};

const SLOT_PLACEHOLDER: Record<EquipSlotKey, SlotPlaceholderKind> = {
  weapon: 'weapon',
  head: 'head',
  body: 'body',
  boots: 'boots',
  trinket1: 'trinket',
  trinket2: 'trinket',
  artifact1: 'artifact',
  artifact2: 'artifact',
};

const STAT_TOOLTIPS: Record<string, [string, string]> = {
  str: ['GÜÇ (STR)', '• Her +1 Güç, Maks. Canı +4 artırır.<br>• Yakın silah hasarına +1 ekler.<br>• Taşıma yükü kapasitesini +2 artırır (Taban 6 + Güç×2).'],
  int: ['ZEKA (INT)', '• Her +1 Zeka, Büyü Gücünü +%5 artırır.<br>• Maks. Manayı +4 yükseltir.<br>• Asaların yakın hasarına +1 ekler ve tüm büyü kitaplarını güçlendirir.'],
  agi: ['ÇEVİKLİK (DEX)', '• Her +1 Çeviklik, Kaçınma (Evade) şansını +%5 artırır.<br>• Maks. Hız Puanını (SP — Shift ile tur harcamadan yürüme) +1 artırır.<br>• Gizliliği +1 (kritik hasarı +%5) ve yay hasarını +1 artırır.'],
  dmg: ['FİZİKSEL HASAR', 'Silah taban hasarı + ölçeklenen stat (Yakın: Güç, Yay: Çeviklik, Asa: Zeka). Habersiz veya Su/Buz üstündeki düşmanlara vuruşların garanti KRİTİK olur!'],
  def: ['KORUMA (PROTECTION)', 'Gelen her fiziksel darbeden 0 ile Koruma değerin arasında rastgele bir miktar engeller.'],
  crit: ['KRİTİK VURUŞ', 'Habersiz/uyuyan veya Su/Buz (dengesiz zemin) üstündeki düşmanlara garanti Kritik vurursun! Taban +%50 hasar; her Gizlilik puanı +%5 daha ekler.'],
  evade: ['KAÇINMA (EVADE)', 'Gelen fiziksel darbeyi tamamen savuşturma şansıdır (en fazla %75).'],
  prot: ['BÜYÜ KORUMASI', 'Gelen büyüyü tamamen engelleme şansı verir. Büyü tutarsa hasarı azaltır.'],
  mag: ['BÜYÜ GÜCÜ', '6 büyü okulunun hasarını artırır. Aşırı yük (AĞIR!) her fazla yük için Büyü Gücünü -%10 düşürür.'],
  weight: ['TAŞIMA YÜKÜ (ENCUMBRANCE)', 'Üzerine giydiğin ekipmanların toplam yüküdür. Limiti aşarsan <strong>AĞIR!</strong> olursun: <strong>Hız Puanı (SP) kilitlenir</strong> ve aşılan her 1 yük için <strong>Büyü Gücü -%10</strong> düşer!'],
  stealth: ['GİZLİLİK (STEALTH)', 'Çeviklik ve gölge ekipmanlarıyla artar. Düşmanların seni fark etme mesafesini azaltır ve her puan <strong>Kritik Hasarını +%5</strong> artırır!'],
  sight: ['GÖRÜŞ MENZİLİ', 'Karanlık zindanda normal FOV modunda kaç kare uzağı görebileceğini belirler.'],
  hunger: ['TOKLUK (AÇLIK)', 'Yürüdükçe (-0.25) ve savaştıkça (-0.6) acıkırsın. Tokluk <strong>30\'un altına</strong> düşerse Can ve Mana yenilenmez; <strong>0</strong> olunca açlık giderek artan şekilde canını götürür!'],
  el_dark: ['KARANLIK DİRENCİ', 'Gölge, lanet ve karanlık büyü hasarlarını yüzdesel olarak doğrudan azaltır.'],
  el_light: ['AYDINLIK DİRENCİ', 'Işık ve kutsal büyü hasarlarını yüzdesel olarak doğrudan azaltır.'],
  el_fire: ['ATEŞ DİRENCİ', 'Alev ve yanma büyü hasarlarını yüzdesel olarak doğrudan azaltır.'],
  el_water: ['SU DİRENCİ', 'Su, akıntı ve ayaz büyü hasarlarını yüzdesel olarak doğrudan azaltır.'],
  el_earth: ['TOPRAK DİRENCİ', 'Kaya, sarsıntı ve toprak büyü hasarlarını yüzdesel olarak doğrudan azaltır.'],
  el_air: ['HAVA DİRENCİ', 'Rüzgâr, fırtına ve yıldırım büyü hasarlarını yüzdesel olarak doğrudan azaltır.'],
};

function hasOpenModal(): boolean {
  return (
    bagOverlay.classList.contains('show') ||
    slotPickerOverlay.classList.contains('show') ||
    itemPopupOverlay.classList.contains('show') ||
    forgeOverlay.classList.contains('show') ||
    testOverlay.classList.contains('show') ||
    statsOverlay.classList.contains('show') ||
    statInfoOverlay.classList.contains('show') ||
    journalOverlay.classList.contains('show') ||
    menuOverlay.classList.contains('show') ||
    mainMenuScreen.classList.contains('show') ||
    exitScreen.classList.contains('show')
  );
}

let pendingInteractTarget: Point | null = null;

function cancelWalk(): void {
  walkQueue = [];
  pendingInteractTarget = null;
  renderer.previewPath = [];
}

function setBeltAssignMode(itemId: number | null): void {
  beltAssignItemId = itemId;
  const active = itemId !== null;
  if (active) setThrowMode(null);
  beltAssignBanner.classList.toggle('show', active);
  if (active) {
    const it = engine.getItemById(itemId);
    beltAssignBanner.textContent = `${it ? engine.getItemDisplayName(it) : 'Eşya'} → Kemer slotu seç · İptal için haritaya dokun`;
  }
  qSlotBtns.forEach((b) => b.classList.toggle('assign-blink', active));
}

function setThrowMode(itemId: number | null): void {
  throwingItemId = itemId;
  const active = itemId !== null;
  if (active) {
    beltAssignItemId = null;
    beltAssignBanner.classList.remove('show');
    qSlotBtns.forEach((b) => b.classList.remove('assign-blink'));
    clearRangedLock();
    const it = engine.getItemById(itemId);
    throwBannerText.textContent = `Fırlat: ${it ? engine.getItemDisplayName(it) : 'Eşya'} — Haritada bir kare seç`;
    renderer.aimPreview = { range: 7, color: '#f2be54', allowSelf: it?.kind === 'potion' };
  } else if (rangedAimWeaponId === null && spellAimItemId === null) {
    renderer.aimPreview = null;
  }
  throwBanner.classList.toggle('show', active);
}

function isSpeedStepReady(): boolean {
  return (speedArmed || shiftHeld) && engine.state.hero.speed > 0 && !engine.getHeroStats().encumbered;
}

function updateSpeedButtonVisual(): void {
  const sp = engine.state.hero.speed;
  const locked = engine.getHeroStats().encumbered;
  uiSpeedCnt.textContent = locked ? '✕' : String(sp);
  btnSpeed.classList.toggle('speed-empty', sp <= 0 || locked);
  btnSpeed.classList.toggle('speed-armed', sp > 0 && !locked && (speedArmed || shiftHeld));
}

function flushEventsAndSyncUI(): void {
  const evs = engine.consumeEvents();
  const hasCombatBeats = evs.some(
    (e) => e.type === 'hero_attack' || e.type === 'enemy_attack' || e.type === 'enemy_spell'
  );
  if (evs.length) {
    renderer.pushEvents(evs, engine.state, () => syncHUD());
  }
  if (!hasCombatBeats || engine.state.alive) {
    syncHUD();
  }
}

function drawModularPortraitOn(ctx: CanvasRenderingContext2D): void {
  const eq = engine.state.hero.equipment;
  const it = (id: number | null) => engine.getItemById(id);
  const head = it(eq.head);
  const body = it(eq.body);
  const boots = it(eq.boots);
  const weapon = it(eq.weapon);
  ctx.clearRect(0, 0, 100, 100);
  ctx.save();
  ctx.translate(-4, 6);
  ctx.scale(1.08, 1.08);
  drawHeroModular(ctx, {
    head: head?.visual ?? null,
    body: body?.visual ?? null,
    boots: boots?.visual ?? null,
    weapon: weapon?.visual ?? null,
    weaponGrip: weapon ? computeWeaponGrip(weapon.visual, weapon.weight ?? 6, weapon.ranged) : undefined,
    weaponWeight: weapon?.weight,
    headQuality: head?.quality,
    bodyQuality: body?.quality,
    bootsQuality: boots?.quality,
    weaponQuality: weapon?.quality,
  }, 0, { facing: engine.state.hero.facing ?? 1 });
  ctx.restore();
}

function renderQuickBelt(): void {
  const h = engine.state.hero;
  const activePage = h.activeQuickPage;
  const isThrowPage = activePage === 2;
  const qs = engine.getActiveQuickSlots();

  for (let p = 0; p < 3; p++) {
    const q = pageQuads[p];
    const hasAny = h.quickPages[p].some((id) => id !== null && !!engine.getItemById(id));
    q.classList.toggle('active', p === activePage);
    q.classList.toggle('has-items', hasAny && p !== activePage);
  }

  for (let i = 0; i < 4; i++) {
    const btn = qSlotBtns[i];
    const item = engine.getItemById(qs[i]);
    btn.innerHTML = `<span class="q-num">${i + 1}</span>`;
    btn.classList.toggle('assign-blink', beltAssignItemId !== null);
    btn.classList.toggle('throw-mode', isThrowPage);
    btn.classList.toggle(
      'target-locked',
      !isThrowPage && !!item && (
        rangedAimWeaponId === item.id ||
        spellAimItemId === item.id ||
        (lockedWeaponId === item.id && lockedEnemyId !== null)
      )
    );
    if (!item) {
      btn.classList.add('empty');
      btn.style.background = '';
      continue;
    }
    btn.classList.remove('empty');
    btn.style.background = item.material ? getMaterialSlotBg(item.material, item.quality ?? -1) : '';
    const cv = document.createElement('canvas');
    cv.width = 68;
    cv.height = 68;
    drawItemIcon(cv.getContext('2d')!, item.visual, 68, item.quality ?? -1, engine.getIdentifiedPotionEffect(item));
    btn.appendChild(cv);

    if (item.kind === 'artifact') {
      btn.appendChild(makeChargeBadge((item.charge ?? 0) > 0));
    } else if (item.kind === 'spellbook') {
      const mpCost = engine.getSpellEffectiveMpCost(item);
      const badge = document.createElement('span');
      badge.className = 'q-cnt';
      badge.style.color = engine.state.hero.mp >= mpCost ? '#6be4ff' : '#ff6b86';
      badge.textContent = `${mpCost}M`;
      btn.appendChild(badge);
    } else if (item.qty && item.qty > 1) {
      const badge = document.createElement('span');
      badge.className = `q-cnt${item.kind === 'potion' ? ' top-right' : ''}`;
      badge.textContent = String(item.qty);
      btn.appendChild(badge);
    }
  }
}

function renderGroundPickupButton(): void {
  const here = engine.state.alive ? engine.getGroundItemsAtHero() : [];
  if (here.length === 0 || beltAssignItemId !== null) {
    groundPickupWrap.classList.remove('show');
    return;
  }
  const top = here[here.length - 1];
  btnGroundPickup.style.background = top.material ? getMaterialSlotBg(top.material, top.quality ?? -1) : '';
  const ctx = icoGroundPickup.getContext('2d')!;
  ctx.clearRect(0, 0, 68, 68);
  drawItemIcon(ctx, top.visual, 68, top.quality ?? -1, engine.getIdentifiedPotionEffect(top));
  btnGroundPickup.title = `Al: ${engine.getItemDisplayName(top)}`;
  if (here.length > 1) {
    uiGroundPickupCnt.textContent = `+${here.length - 1}`;
    uiGroundPickupCnt.style.color = '#6be4ff';
  } else if (top.kind === 'gold') {
    uiGroundPickupCnt.textContent = String(top.power);
    uiGroundPickupCnt.style.color = '#f2be54';
  } else if (top.qty && top.qty > 1) {
    uiGroundPickupCnt.textContent = `×${top.qty}`;
    uiGroundPickupCnt.style.color = '#fff';
  } else {
    uiGroundPickupCnt.textContent = '';
  }
  groundPickupWrap.classList.add('show');
}

function syncHUD(): void {
  const s = engine.state;
  const h = s.hero;
  const st = engine.getHeroStats();

  drawModularPortraitOn(hudHeroCtx);
  uiLevel.textContent = String(h.level);
  btnHeroPortrait.classList.toggle('has-stat-points', h.statPoints > 0);

  const hpPct = Math.max(0, Math.min(100, (h.hp / h.maxHp) * 100));
  uiHpBar.style.width = `${hpPct}%`;
  uiHpText.textContent = `${h.hp} / ${h.maxHp}`;

  const mpPct = Math.max(0, Math.min(100, (h.mp / h.maxMp) * 100));
  uiMpBar.style.width = `${mpPct}%`;
  uiMpText.textContent = `${h.mp} / ${h.maxMp}`;

  const xpPct = Math.max(0, Math.min(100, (h.xp / h.nextXp) * 100));
  uiXpBar.style.width = `${xpPct}%`;

  cntBag.textContent = String(engine.getUnequippedInventory().length);
  if (h.speed <= 0) speedArmed = false;
  updateSpeedButtonVisual();

  // Keep locked ranged target valid (clear if enemy died or left vision/range)
  if (lockedEnemyId !== null && lockedWeaponId !== null) {
    const target = engine.state.enemies.find((e) => e.id === lockedEnemyId && e.hp > 0);
    const weap = engine.getItemById(lockedWeaponId);
    const maxR = weap?.range ?? 4;
    if (!target || !weap || !engine.isVisible(target.x, target.y) || Math.hypot(target.x - h.x, target.y - h.y) > maxR + 0.5) {
      clearRangedLock();
    }
  }

  uiStatusBadges.innerHTML = '';
  if (h.invisibleTurns > 0) uiStatusBadges.innerHTML += `<span class="s-chip cloak">Gölge ${h.invisibleTurns}</span>`;
  if (h.lanternBoostTurns > 0) uiStatusBadges.innerHTML += `<span class="s-chip light">Fener ${h.lanternBoostTurns}</span>`;
  if (h.burnTurns > 0) uiStatusBadges.innerHTML += `<span class="s-chip burn">Yanıyor ${h.burnTurns}</span>`;
  if (h.frozenTurns > 0) uiStatusBadges.innerHTML += `<span class="s-chip frozen">Dondu ${h.frozenTurns}</span>`;
  else if (h.chillTurns > 0) uiStatusBadges.innerHTML += `<span class="s-chip chill">Üşüyor!</span>`;
  if (h.bleedTurns > 0) uiStatusBadges.innerHTML += `<span class="s-chip bleed">Kanama ${h.bleedTurns}</span>`;
  if (st.encumbered) uiStatusBadges.innerHTML += `<span class="s-chip heavy">AĞIR!</span>`;
  if (h.hunger < 30) uiStatusBadges.innerHTML += `<span class="s-chip hungry">${h.hunger <= 0 ? 'Çok Aç!' : 'Aç!'}</span>`;

  uiFloatingLog.innerHTML = '';
  const recent = s.logs.slice(-2);
  recent.forEach((entry, idx) => {
    const line = document.createElement('div');
    const isOld = recent.length === 2 && idx === 0;
    line.className = `log-line ${entry.tone}${isOld ? ' old' : ''}`;
    line.textContent = entry.text;
    uiFloatingLog.appendChild(line);
  });

  renderQuickBelt();
  renderGroundPickupButton();

  const curTile = engine.getTile(h.x, h.y);
  const onStairs = s.alive && curTile === Tile.StairsDown;
  stairsBtn.classList.toggle('show', onStairs);
  if (onStairs) {
    stairsBtn.textContent = s.floor.depth === 0 ? '▼ Rastgele Zindan (Kat 1)' : `▼ Kat ${s.floor.depth + 1}'e İn`;
  }

  const nearActiveForge = engine.isAdjacentToActiveForge();
  const nearActiveArmory = engine.isAdjacentToActiveArmory();
  forgeBtn.classList.toggle('show', (nearActiveForge || nearActiveArmory) && !onStairs);
  if (nearActiveForge) {
    forgeBtn.textContent = `⚒ Bileme Örsü (${s.floor.forgeCharges} Hak)`;
  } else if (nearActiveArmory) {
    forgeBtn.textContent = `🛡 Sağlamlaştırma Tezgâhı (${s.floor.armoryCharges} Hak)`;
  }

  if (!s.alive) {
    cancelWalk();
    setBeltAssignMode(null);
    setThrowMode(null);
    closeBagOverlay();
    closeSlotPicker();
    closeItemPopup();
    forgeOverlay.classList.remove('show');
    testOverlay.classList.remove('show');
    statsOverlay.classList.remove('show');
    statInfoOverlay.classList.remove('show');
    journalOverlay.classList.remove('show');
    menuOverlay.classList.remove('show');
    deathOverlay.classList.add('show');
    uiDeathCause.textContent = `${s.deathCause} seni alt etti.`;
    dsDepth.textContent = s.sandbox?.isTestMode ? 'Test Odası' : `Kat ${s.floor.depth}`;
    dsLevel.textContent = String(h.level);
    dsKills.textContent = String(h.kills);
    dsGoldTurn.textContent = `${h.gold} / ${s.turn}`;
  } else {
    deathOverlay.classList.remove('show');
  }
}

// =========================================================================
// CHARACTER STATS SHEET (FULL +/- EDITOR FOR EVERY STAT IN THE GAME!)
// =========================================================================
function openStatTooltip(key: string): void {
  const entry = STAT_TOOLTIPS[key];
  if (!entry) return;
  statInfoTitle.textContent = entry[0];
  statInfoBody.innerHTML = entry[1];
  statInfoOverlay.classList.add('show');
}

function renderStatsSheet(): void {
  const prevScroll = statsBody.scrollTop;
  const h = engine.state.hero;
  const st = engine.getHeroStats();
  const depthLbl = engine.state.sandbox?.isTestMode ? 'Test Odası' : `Kat ${engine.state.floor.depth}`;
  statsDepthLine.textContent = `${depthLbl} · Tur ${engine.state.turn}`;

  const defTxt = st.prot > 0 ? `${st.prot} (0–${st.prot})` : '0';
  const weightTxt = `${st.weight} / ${st.maxWeight}${st.encumbered ? ' !' : ''}`;
  const dmgSub = st.isRanged ? `${DMG_TYPE_LABELS[st.dmgType]} · M${st.range}` : DMG_TYPE_LABELS[st.dmgType];

  const ledgerRow = (
    label: string,
    valText: string,
    statKey: AdjustableStatKey,
    step: number,
    color = '#eef3fc',
    ttKey?: string
  ) => `
    <div class="sl-row"${ttKey ? ` data-tt="${ttKey}"` : ''}>
      <span class="k">${label}</span>
      <span class="sl-ctrl">
        <button class="st-btn minus sm" data-adj="${statKey}" data-delta="${-step}">−${step > 1 ? step : ''}</button>
        <span class="v" style="color:${color}">${valText}</span>
        <button class="st-btn plus sm" data-adj="${statKey}" data-delta="${step}">+${step > 1 ? step : ''}</button>
      </span>
    </div>
  `;

  const elemCell = (dotColor: string, label: string, val: number, statKey: AdjustableStatKey, ttKey: string) => `
    <div class="elem-cell" data-tt="${ttKey}">
      <span><i class="elem-dot" style="background:${dotColor}"></i>${label}</span>
      <span class="sl-ctrl">
        <button class="st-btn minus sm" data-adj="${statKey}" data-delta="-10">−</button>
        <span class="elem-val">%${val}</span>
        <button class="st-btn plus sm" data-adj="${statKey}" data-delta="10">+</button>
      </span>
    </div>
  `;

  statsBody.innerHTML = `
    <div class="st-top">
      <div class="st-portrait"><canvas id="statsHeroCanvas" width="100" height="100"></canvas></div>
      <div class="st-vitals">
        <div class="st-vitals-title">Seviye ${h.level} · Test Stat Düzenleyici</div>
        <div>Can <strong>${h.hp}/${h.maxHp}</strong> · Mana <strong>${h.mp}/${h.maxMp}</strong> · Altın <strong>${h.gold}</strong></div>
        <div>Hız <strong style="color:${st.encumbered ? '#ff7a92' : '#6be4ff'}">${st.encumbered ? 'KİLİTLİ' : `${h.speed}/${h.maxSpeed}`}</strong> · Çanta <strong>${engine.getUnequippedInventory().length}/${h.bagCapacity}</strong></div>
      </div>
    </div>

    <div class="stat-quick-row">
      <button class="ibtn primary" id="btnStatFullRestore">Tam Yenile</button>
      <button class="ibtn danger" id="btnStatResetAll">Statları Sıfırla</button>
    </div>

    <div class="attr-strip">
      <div class="attr-line" data-tt="str">
        <div class="attr-left"><span class="attr-lbl">GÜÇ</span><span class="attr-q">?</span></div>
        <div class="attr-right">
          <button class="st-btn minus" data-adj="str" data-delta="-1">−</button>
          <span class="attr-num">${st.str}</span>
          <button class="st-btn plus" data-adj="str" data-delta="1">+</button>
        </div>
      </div>
      <div class="attr-line" data-tt="int">
        <div class="attr-left"><span class="attr-lbl">ZEKA</span><span class="attr-q">?</span></div>
        <div class="attr-right">
          <button class="st-btn minus" data-adj="int" data-delta="-1">−</button>
          <span class="attr-num">${st.int}</span>
          <button class="st-btn plus" data-adj="int" data-delta="1">+</button>
        </div>
      </div>
      <div class="attr-line" data-tt="agi">
        <div class="attr-left"><span class="attr-lbl">ÇEVİKLİK</span><span class="attr-q">?</span></div>
        <div class="attr-right">
          <button class="st-btn minus" data-adj="agi" data-delta="-1">−</button>
          <span class="attr-num">${st.agi}</span>
          <button class="st-btn plus" data-adj="agi" data-delta="1">+</button>
        </div>
      </div>
    </div>

    <div class="elem-head">Kaynaklar &amp; Hayati Statlar</div>
    <div class="stat-ledger">
      ${ledgerRow('Mevcut Can', `${h.hp}`, 'hp', 5, '#ff8599')}
      ${ledgerRow('Maks. Can', `${h.maxHp}`, 'maxHp', 5, '#ff8599')}
      ${ledgerRow('Mevcut Mana', `${h.mp}`, 'mp', 5, '#6be4ff')}
      ${ledgerRow('Maks. Mana', `${h.maxMp}`, 'maxMp', 5, '#6be4ff')}
      ${ledgerRow('Hız Puanı (SP)', `${h.speed}`, 'speed', 1, '#6be4ff')}
      ${ledgerRow('Maks. Hız (SP)', `${h.maxSpeed}`, 'maxSpeed', 1, '#6be4ff')}
      ${ledgerRow('Tokluk', `${Math.round(h.hunger)}`, 'hunger', 10, h.hunger < 30 ? '#ff7a92' : '#8af2b8', 'hunger')}
      ${ledgerRow('Seviye', `${h.level}`, 'level', 1, '#f2be54')}
      ${ledgerRow('Altın', `${h.gold}`, 'gold', 100, '#f2be54')}
    </div>

    <div class="elem-head">Savaş &amp; Keşif Statları</div>
    <div class="stat-ledger">
      ${ledgerRow(`Hasar (${dmgSub})`, `${st.dmg}`, 'dmg', 1, '#f2be54', 'dmg')}
      ${ledgerRow('Koruma', defTxt, 'prot', 1, '#8af2b8', 'def')}
      ${ledgerRow('Kritik Şansı', `%${st.critChance}`, 'critChance', 5, '#f2be54', 'crit')}
      ${ledgerRow('Kritik Hasarı', `+%${st.critDmgPct}`, 'critDmgPct', 10, '#f2be54', 'crit')}
      ${ledgerRow('Kaçınma', `%${st.evade}`, 'evade', 5, '#8af2b8', 'evade')}
      ${ledgerRow('Büyü Koruması', `%${st.protection}`, 'protection', 5, '#6be4ff', 'prot')}
      ${ledgerRow('Büyü Gücü', `%${st.magicPowerPct}`, 'magicPowerPct', 10, st.encumbered ? '#ff7a92' : '#6be4ff', 'mag')}
      ${ledgerRow('Taşıma Kapasitesi', weightTxt, 'maxWeight', 2, st.encumbered ? '#ff7a92' : '#eef3fc', 'weight')}
      ${ledgerRow('Gizlilik', st.stealth > 0 ? `+${st.stealth}` : String(st.stealth), 'stealth', 1, '#6be4ff', 'stealth')}
      ${ledgerRow('Görüş Menzili', `${st.sight}`, 'sight', 1, '#6be4ff', 'sight')}
    </div>

    <div class="elem-head">6 Büyü Elementi Dirençleri (±%10)</div>
    <div class="elem-grid">
      ${elemCell('#b678ff', 'Karanlık', st.resistDark, 'resistDark', 'el_dark')}
      ${elemCell('#ffe787', 'Aydınlık', st.resistLight, 'resistLight', 'el_light')}
      ${elemCell('#ff784f', 'Ateş', st.resistFire, 'resistFire', 'el_fire')}
      ${elemCell('#4dc8ff', 'Su', st.resistWater, 'resistWater', 'el_water')}
      ${elemCell('#c99c5b', 'Toprak', st.resistEarth, 'resistEarth', 'el_earth')}
      ${elemCell('#9bf5d8', 'Hava', st.resistAir, 'resistAir', 'el_air')}
    </div>
  `;

  const scv = document.getElementById('statsHeroCanvas') as HTMLCanvasElement;
  if (scv) drawModularPortraitOn(scv.getContext('2d')!);

  document.getElementById('btnStatFullRestore')?.addEventListener('click', () => {
    engine.fullRestoreHero();
    sfx.pickup(false);
    syncHUD();
    renderStatsSheet();
  });
  document.getElementById('btnStatResetAll')?.addEventListener('click', () => {
    engine.resetAllStats();
    sfx.searchPing();
    syncHUD();
    renderStatsSheet();
  });

  statsBody.querySelectorAll<HTMLButtonElement>('[data-adj]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const key = btn.dataset.adj as AdjustableStatKey;
      const delta = Number(btn.dataset.delta);
      engine.adjustStat(key, delta);
      syncHUD();
      renderStatsSheet();
    });
  });

  statsBody.querySelectorAll<HTMLElement>('[data-tt]').forEach((el) => {
    el.addEventListener('click', () => {
      const k = el.dataset.tt;
      if (k) openStatTooltip(k);
    });
  });

  statsBody.scrollTop = prevScroll;
}

function openStats(): void {
  if (isTransitioning || !engine.state.alive) return;
  cancelWalk();
  setBeltAssignMode(null);
  renderStatsSheet();
  statsOverlay.classList.add('show');
}

// =========================================================================
// DRAG-AND-DROP EQUIP / UNEQUIP INSIDE BAG (TOUCH + MOUSE!)
// =========================================================================
interface DragState {
  item: Item;
  fromSlot?: EquipSlotKey;
  srcEl: HTMLElement;
  startX: number;
  startY: number;
  active: boolean;
}
let dragState: DragState | null = null;

function highlightDropTargets(item: Item, fromSlot?: EquipSlotKey): void {
  const equipable =
    item.kind === 'weapon' || item.kind === 'head' || item.kind === 'body' ||
    item.kind === 'boots' || item.kind === 'trinket' || item.kind === 'artifact';
  document.querySelectorAll<HTMLElement>('[data-equip-slot]').forEach((el) => {
    const sk = el.dataset.equipSlot as EquipSlotKey;
    const valid = equipable && canEquipInSlot(item, sk) && sk !== fromSlot;
    el.classList.toggle('drop-valid', valid);
  });
  bagDropZone.classList.toggle('drop-valid', !!fromSlot);
}

function clearDropTargets(): void {
  document.querySelectorAll<HTMLElement>('.drop-valid').forEach((el) => el.classList.remove('drop-valid'));
  document.querySelectorAll<HTMLElement>('.dragging-src').forEach((el) => el.classList.remove('dragging-src'));
  dragGhost.classList.remove('show');
}

window.addEventListener('pointermove', (e) => {
  if (!dragState || assignTargetBeltSlot !== null) return;
  const dist = Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY);
  if (!dragState.active && dist >= 10) {
    dragState.active = true;
    dragState.srcEl.classList.add('dragging-src');
    const gctx = dragGhostCanvas.getContext('2d')!;
    gctx.clearRect(0, 0, 92, 92);
    drawItemIcon(gctx, dragState.item.visual, 92, dragState.item.quality ?? -1, engine.getIdentifiedPotionEffect(dragState.item));
    dragGhost.classList.add('show');
    highlightDropTargets(dragState.item, dragState.fromSlot);
  }
  if (dragState.active) {
    dragGhost.style.left = `${e.clientX}px`;
    dragGhost.style.top = `${e.clientY}px`;
  }
});

window.addEventListener('pointerup', (e) => {
  if (!dragState) return;
  const ds = dragState;
  dragState = null;
  clearDropTargets();

  if (!ds.active) {
    // If opened by clicking an empty Quick-Belt slot, assign this tapped item immediately!
    if (assignTargetBeltSlot !== null) {
      const { page, slot } = assignTargetBeltSlot;
      engine.assignQuickSlot(page, slot, ds.item.id);
      sfx.equipGear();
      engine.addLog(`${engine.getItemDisplayName(ds.item)} → Kemer S${page + 1} Slot ${slot + 1} atandı.`, 'good');
      assignTargetBeltSlot = null;
      bagAssignHint.classList.remove('show');
      bagOverlay.classList.remove('show');
      syncHUD();
      return;
    }
    // Normal short tap -> open Item Pop-up!
    openItemPopup(ds.item.id);
    return;
  }

  const targetEl = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
  const eqTarget = targetEl?.closest<HTMLElement>('[data-equip-slot]');
  const bagTarget = targetEl?.closest<HTMLElement>('#bagDropZone');

  if (eqTarget) {
    const sk = eqTarget.dataset.equipSlot as EquipSlotKey;
    if (canEquipInSlot(ds.item, sk) && sk !== ds.fromSlot) {
      if (engine.equipItem(ds.item.id, sk)) {
        flushEventsAndSyncUI();
        renderBag();
      }
    }
  } else if (bagTarget && ds.fromSlot) {
    if (engine.unequipSlot(ds.fromSlot)) {
      sfx.equipGear();
      flushEventsAndSyncUI();
      renderBag();
    }
  }
});

window.addEventListener('pointercancel', () => {
  if (!dragState) return;
  dragState = null;
  clearDropTargets();
});

// =========================================================================
// CENTERED 20-SLOT VISUAL BAG (TOP-LEFT QUALITY STAR, ZERO DUPLICATES!)
// =========================================================================
function makeVisualSlot(
  item: Item | undefined,
  opts: { slotKey?: EquipSlotKey }
): HTMLElement {
  const el = document.createElement('div');
  const isArtSlot = opts.slotKey === 'artifact1' || opts.slotKey === 'artifact2';
  const classes = ['slot'];
  if (!item) {
    classes.push('empty');
    if (!opts.slotKey) classes.push('bag-empty');
  }
  if (isArtSlot) classes.push('art-slot');
  el.className = classes.join(' ');
  if (opts.slotKey) el.dataset.equipSlot = opts.slotKey;

  if (!item) {
    if (opts.slotKey) {
      el.title = isArtSlot ? `${SLOT_LABELS[opts.slotKey]} (Takı da takılır)` : SLOT_LABELS[opts.slotKey];
      const cv = document.createElement('canvas');
      cv.width = 88;
      cv.height = 88;
      drawSlotPlaceholder(cv.getContext('2d')!, SLOT_PLACEHOLDER[opts.slotKey], 88);
      el.appendChild(cv);
      const slotKey = opts.slotKey;
      el.addEventListener('click', () => {
        if (assignTargetBeltSlot !== null) return;
        openSlotPicker(slotKey);
      });
    }
    return el;
  }

  el.title = engine.getItemDisplayName(item);
  if (item.material) {
    el.style.background = getMaterialSlotBg(item.material, item.quality ?? -1);
  }

  const cv = document.createElement('canvas');
  cv.width = 88;
  cv.height = 88;
  drawItemIcon(cv.getContext('2d')!, item.visual, 88, item.quality ?? -1, engine.getIdentifiedPotionEffect(item));
  el.appendChild(cv);

  if (item.kind === 'artifact') {
    el.appendChild(makeChargeBadge((item.charge ?? 0) > 0));
  } else if (item.kind === 'spellbook') {
    const mpCost = engine.getSpellEffectiveMpCost(item);
    const tag = document.createElement('span');
    tag.className = 's-tag';
    tag.style.color = engine.state.hero.mp >= mpCost ? '#6be4ff' : '#ff6b86';
    tag.textContent = `${mpCost} MP`;
    el.appendChild(tag);
  } else {
    const tag = document.createElement('span');
    tag.className = `s-tag${item.kind === 'potion' ? ' top-right' : ''}`;
    if (item.qty && item.qty > 1) {
      tag.textContent = `×${item.qty}`;
    } else if (item.dmg !== undefined) {
      tag.textContent = `${item.dmg}`;
    } else if (item.prot !== undefined && item.prot > 0) {
      tag.textContent = `${item.prot}`;
    }
    if (tag.textContent) el.appendChild(tag);
  }

  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    dragState = {
      item,
      fromSlot: opts.slotKey,
      srcEl: el,
      startX: e.clientX,
      startY: e.clientY,
      active: false,
    };
  });
  return el;
}

function filterBagItems(items: Item[]): Item[] {
  if (activeBagTab === 'gear') {
    return items.filter((i) => i.kind === 'weapon' || i.kind === 'head' || i.kind === 'body' || i.kind === 'boots');
  }
  if (activeBagTab === 'use') {
    return items.filter((i) => i.kind === 'potion' || i.kind === 'food' || i.kind === 'whetstone' || i.kind === 'armorkit' || i.kind === 'key');
  }
  if (activeBagTab === 'special') {
    return items.filter((i) => i.kind === 'trinket' || i.kind === 'artifact' || i.kind === 'spellbook');
  }
  return items;
}

function renderBag(): void {
  const h = engine.state.hero;
  const st = engine.getHeroStats();
  const unequipped = engine.getUnequippedInventory();

  bagTitle.textContent = engine.state.sandbox?.isTestMode ? 'ÇANTA · TEST ODASI' : `ÇANTA · KAT ${engine.state.floor.depth}`;
  uiBagGold.textContent = String(h.gold);
  const weightHtml = st.encumbered
    ? `<span class="warn-txt">Yük ${st.weight}/${st.maxWeight} (AĞIR!)</span>`
    : `Yük <strong>${st.weight}/${st.maxWeight}</strong>`;
  bagStats.innerHTML = `<strong>${unequipped.length}/${h.bagCapacity}</strong> Yuva · ${weightHtml}`;

  equipRowMain.innerHTML = '';
  for (const key of ['weapon', 'head', 'body', 'boots'] as EquipSlotKey[]) {
    equipRowMain.appendChild(makeVisualSlot(engine.getItemById(h.equipment[key]), { slotKey: key }));
  }

  equipRowSpecial.innerHTML = '';
  for (const key of ['trinket1', 'trinket2', 'artifact1', 'artifact2'] as EquipSlotKey[]) {
    equipRowSpecial.appendChild(makeVisualSlot(engine.getItemById(h.equipment[key]), { slotKey: key }));
  }

  // Show ONLY unequipped items in the 5x4 backpack grid (no duplicates, no confusing green dot!)
  const filtered = filterBagItems(unequipped);
  bagGrid.innerHTML = '';
  const totalCells = Math.max(h.bagCapacity, Math.ceil(filtered.length / 5) * 5);
  for (let i = 0; i < totalCells; i++) {
    bagGrid.appendChild(makeVisualSlot(filtered[i], {}));
  }
}

function buildStructuredStatBlock(item: Item): HTMLElement | null {
  let primaryLabel = '';
  let primaryVal = '';
  let primaryCls = 'def';
  const rows: Array<{ lbl: string; val: string; color?: string }> = [];
  const passives: string[] = [];

  if (item.kind === 'weapon' && item.dmg !== undefined) {
    const dt = item.dmgType ? DMG_TYPE_LABELS[item.dmgType] : 'Ezme';
    primaryLabel = `Hasar (${dt})`;
    primaryVal = String(item.dmg);
    primaryCls = 'dmg';
    if (item.ranged) rows.push({ lbl: 'Menzil', val: String(item.range ?? 4), color: '#6be4ff' });
    else if (item.range && item.range > 1) rows.push({ lbl: 'Menzil', val: String(item.range), color: '#6be4ff' });
    if (item.weaponTrait) passives.push(WEAPON_TRAIT_LABELS[item.weaponTrait]);
  } else if (item.prot !== undefined && item.prot > 0) {
    primaryLabel = 'Koruma';
    primaryVal = `${item.prot} (0–${item.prot})`;
    primaryCls = 'def';
  } else if (item.kind === 'spellbook' && item.spellElement) {
    const sDmg = engine.getSpellScaledDmg(item);
    const mpCost = engine.getSpellEffectiveMpCost(item);
    const meta = ELEMENT_META[item.spellElement];
    primaryLabel = `${item.spellName ?? item.name} (${meta.label})`;
    primaryVal = String(sDmg);
    primaryCls = 'mag';
    rows.push({ lbl: 'Mana Bedeli', val: `${mpCost} MP`, color: engine.state.hero.mp >= mpCost ? '#6be4ff' : '#ff6b86' });
    rows.push({ lbl: 'Menzil', val: String(item.range ?? 4), color: '#6be4ff' });
    rows.push({ lbl: 'Element', val: meta.label, color: meta.color });
  } else if (item.kind === 'artifact') {
    const ch = item.charge ?? 0;
    const maxCh = item.maxCharge ?? 1;
    const left = Math.max(1, 12 - (engine.state.hero.chargeCounter ?? 0));
    primaryLabel = 'Aktif Yetenek';
    primaryVal = ch >= maxCh ? `Şarj ${ch} / ${maxCh} (Hazır)` : `Şarj ${ch} / ${maxCh} (${left} tur)`;
    primaryCls = 'mag';
  } else if (item.kind === 'food') {
    primaryLabel = 'Beslenme';
    primaryVal = `+${item.power} Tokluk`;
    primaryCls = 'def';
    if (item.visual === 'food_apple') passives.push('+2 Can yeniler');
  } else if (item.kind === 'whetstone') {
    primaryLabel = 'Silah Güçlendirme';
    primaryVal = '+1 Hasar';
    primaryCls = 'gold';
    passives.push(`Her silah en fazla +${MAX_ENCHANT} seviyesine yükseltilebilir`);
  } else if (item.kind === 'armorkit') {
    primaryLabel = 'Zırh Sağlamlaştırma';
    primaryVal = '+1 Koruma';
    primaryCls = 'def';
    passives.push(`Her zırh en fazla +${MAX_ENCHANT} seviyesine yükseltilebilir`);
  } else if (item.kind === 'key') {
    primaryLabel = 'Sandık Anahtarı';
    primaryVal = item.chestTier === 'diamond' ? 'Elmas Sandık' : 'Altın Sandık';
    primaryCls = item.chestTier === 'diamond' ? 'mag' : 'gold';
    passives.push('Kilitli sandığa yaklaşınca otomatik kullanılır');
  } else if (item.kind === 'potion' && item.potionColor) {
    const eff = engine.getIdentifiedPotionEffect(item);
    if (eff) {
      const info = POTION_EFFECT_INFO[eff];
      primaryLabel = 'Tanınmış İksir';
      primaryVal = info.name;
      primaryCls = info.good ? 'def' : 'dmg';
    } else {
      primaryLabel = 'İksir Durumu';
      primaryVal = 'Bilinmeyen';
      primaryCls = 'mag';
      passives.push('İçerek rengin etkisini bu oyun boyunca öğrenirsin');
    }
  }

  // Material tier displayed cleanly inside the stat card alongside Menzil & Yük!
  if (item.material) {
    const mat = getItemMaterialSpec(item.material, item.quality ?? -1);
    const qSign = item.quality !== undefined ? (item.quality > 0 ? ` (+${item.quality})` : ` (${item.quality})`) : '';
    rows.push({
      lbl: 'Malzeme',
      val: item.kind === 'artifact' ? mat.name : `${mat.name}${qSign}`,
      color: mat.badgeColor,
    });
  }

  // Secondary & defensive properties listed cleanly underneath!
  if (item.weight) {
    const is2HLabel = item.kind === 'weapon' && !item.ranged && computeWeaponGrip(item.visual, item.weight, item.ranged) === '2h';
    rows.push({
      lbl: 'Yük',
      val: is2HLabel ? `${item.weight} (Çift El)` : String(item.weight),
      color: is2HLabel ? '#ffd085' : undefined,
    });
  }
  if (item.bonusEvade) rows.push({ lbl: 'Kaçınma', val: `+%${item.bonusEvade}`, color: '#8af2b8' });
  if (item.bonusProtection) rows.push({ lbl: 'Büyü Koruması', val: `+%${item.bonusProtection}`, color: '#6be4ff' });
  if (item.bonusHp) rows.push({ lbl: 'Maks. Can', val: `+${item.bonusHp}`, color: '#8af2b8' });
  if (item.bonusCritChance) rows.push({ lbl: 'Kritik Şans', val: `+%${item.bonusCritChance}`, color: '#f2be54' });
  if (item.bonusCritDmg) rows.push({ lbl: 'Kritik Hasar', val: `+%${item.bonusCritDmg}`, color: '#f2be54' });
  if (item.bonusSight) rows.push({ lbl: 'Görüş Menzili', val: `+${item.bonusSight}`, color: '#6be4ff' });
  if (item.bonusStealth) rows.push({ lbl: 'Gizlilik', val: `+${item.bonusStealth}`, color: '#6be4ff' });
  if (item.bonusStr) rows.push({ lbl: 'Güç', val: `+${item.bonusStr}`, color: '#f2be54' });
  if (item.bonusInt) rows.push({ lbl: 'Zeka', val: `+${item.bonusInt}`, color: '#6be4ff' });
  if (item.bonusMagicPowerPct) rows.push({ lbl: 'Büyü Gücü', val: `+%${item.bonusMagicPowerPct}`, color: '#6be4ff' });
  if (item.bonusAgi) rows.push({ lbl: 'Çeviklik', val: `+${item.bonusAgi}`, color: '#8af2b8' });
  if (item.resistDark) rows.push({ lbl: 'Karanlık Direnci', val: `+%${item.resistDark}`, color: '#b678ff' });
  if (item.resistLight) rows.push({ lbl: 'Aydınlık Direnci', val: `+%${item.resistLight}`, color: '#ffe787' });
  if (item.resistFire) rows.push({ lbl: 'Ateş Direnci', val: `+%${item.resistFire}`, color: '#ff784f' });
  if (item.resistWater) rows.push({ lbl: 'Su Direnci', val: `+%${item.resistWater}`, color: '#4dc8ff' });
  if (item.resistEarth) rows.push({ lbl: 'Toprak Direnci', val: `+%${item.resistEarth}`, color: '#c99c5b' });
  if (item.resistAir) rows.push({ lbl: 'Hava Direnci', val: `+%${item.resistAir}`, color: '#9bf5d8' });
  if (item.enchant && item.enchant > 0) {
    rows.push({ lbl: 'Geliştirme', val: `+${item.enchant} / +${MAX_ENCHANT}`, color: '#f2be54' });
  }

  // Passives cleanly separated at the very bottom!
  if (item.manaOnHit) passives.push(`Yakın vuruşta +${item.manaOnHit} Mana yeniler`);
  if (item.spellMpDiscount) passives.push(`Büyülerin Mana bedelini -${item.spellMpDiscount} azaltır`);
  if (item.physPassive?.slash) passives.push(`Kesme hasarını -${item.physPassive.slash} azaltır`);
  if (item.physPassive?.pierce) passives.push(`Delme hasarını -${item.physPassive.pierce} azaltır`);
  if (item.physPassive?.crush) passives.push(`Ezme hasarını -${item.physPassive.crush} azaltır`);

  if (!primaryLabel && rows.length === 0 && passives.length === 0) return null;

  const box = document.createElement('div');
  box.className = 'item-stat-list';

  if (primaryLabel) {
    const p = document.createElement('div');
    p.className = `is-primary ${primaryCls}`;
    p.innerHTML = `<span>${primaryLabel}</span><span>${primaryVal}</span>`;
    box.appendChild(p);
  }
  for (const r of rows) {
    const row = document.createElement('div');
    row.className = 'is-row';
    const colStyle = r.color ? ` style="color:${r.color}"` : '';
    row.innerHTML = `<span class="lbl">${r.lbl}</span><span class="val"${colStyle}>${r.val}</span>`;
    box.appendChild(row);
  }
  if (passives.length > 0) {
    const pWrap = document.createElement('div');
    pWrap.className = 'is-passives';
    for (const line of passives) {
      const d = document.createElement('div');
      d.className = 'is-passive-line';
      d.textContent = `◆ Pasif: ${line}`;
      pWrap.appendChild(d);
    }
    box.appendChild(pWrap);
  }
  return box;
}

function summarizeItemQuickStat(item: Item): string {
  const bits: string[] = [];
  if (item.kind === 'weapon' && item.dmg !== undefined) {
    const dt = item.dmgType ? DMG_TYPE_LABELS[item.dmgType] : 'Ezme';
    bits.push(`${item.dmg} ${dt}`);
    if (item.ranged) bits.push(`Menzil ${item.range ?? 4}`);
    else if (item.range && item.range > 1) bits.push(`${item.range} Kare`);
  }
  if (item.prot !== undefined && item.prot > 0) {
    bits.push(`${item.prot} Koruma`);
  }
  if (item.kind === 'artifact') bits.push(`Şarj ${item.charge ?? 0}/${item.maxCharge ?? 1}`);
  if (item.bonusEvade) bits.push(`+%${item.bonusEvade} Kaçınma`);
  if (item.bonusProtection) bits.push(`+%${item.bonusProtection} Koruma`);
  if (item.bonusHp) bits.push(`+${item.bonusHp} Can`);
  if (item.bonusCritChance) bits.push(`+%${item.bonusCritChance} Krit`);
  if (item.bonusStr) bits.push(`+${item.bonusStr} Güç`);
  if (item.bonusInt) bits.push(`+${item.bonusInt} Zeka`);
  if (item.bonusAgi) bits.push(`+${item.bonusAgi} Çev`);
  if (item.bonusSight) bits.push(`+${item.bonusSight} Görüş`);
  if (item.bonusStealth) bits.push(`+${item.bonusStealth} Gizlilik`);
  if (item.resistFire) bits.push(`+%${item.resistFire} Ateş`);
  if (item.resistWater) bits.push(`+%${item.resistWater} Su`);
  if (item.resistEarth) bits.push(`+%${item.resistEarth} Toprak`);
  if (item.resistAir) bits.push(`+%${item.resistAir} Hava`);
  if (item.resistDark) bits.push(`+%${item.resistDark} Karanlık`);
  if (item.weight) bits.push(`Yük ${item.weight}`);
  return bits.join(' · ') || item.desc;
}

function closeSlotPicker(): void {
  slotPickerOverlay.classList.remove('show');
}

function openSlotPicker(slotKey: EquipSlotKey): void {
  slotPickerTitle.textContent = `${SLOT_LABELS[slotKey]} Seç`;
  const candidates = engine.getUnequippedInventory().filter((it) => canEquipInSlot(it, slotKey));
  slotPickerSub.textContent = candidates.length > 0
    ? 'Takmak için eşyaya dokun · Statlar için Detay'
    : 'Çantanda bu yuvaya uygun eşya yok';

  slotPickerList.innerHTML = '';
  if (candidates.length === 0) {
    slotPickerList.innerHTML = `<div class="ins-desc" style="padding:8px 2px;">${SLOT_LABELS[slotKey]} yuvasına takılabilecek boşta eşya bulunamadı.</div>`;
  } else {
    for (const it of candidates) {
      const row = document.createElement('div');
      row.className = 'slot-pick-row';

      const mainBtn = document.createElement('button');
      mainBtn.className = 'slot-pick-main';

      const cv = document.createElement('canvas');
      cv.width = 68; cv.height = 68;
      drawItemIcon(cv.getContext('2d')!, it.visual, 68, it.quality ?? -1);
      mainBtn.appendChild(cv);

      const meta = document.createElement('div');
      meta.className = 'slot-pick-meta';
      const nameEl = document.createElement('div');
      nameEl.className = 'slot-pick-name';
      nameEl.textContent = engine.getItemDisplayName(it);
      const mSpec = getItemMaterialSpec(it.material, it.quality ?? -1);
      nameEl.style.color = mSpec.badgeColor;

      const statEl = document.createElement('div');
      statEl.className = 'slot-pick-stat';
      statEl.textContent = summarizeItemQuickStat(it);

      meta.appendChild(nameEl);
      meta.appendChild(statEl);
      mainBtn.appendChild(meta);

      mainBtn.addEventListener('click', () => {
        if (engine.equipItem(it.id, slotKey)) {
          closeSlotPicker();
          flushEventsAndSyncUI();
          renderBag();
        }
      });

      const infoBtn = document.createElement('button');
      infoBtn.className = 'slot-pick-info';
      infoBtn.textContent = 'Detay';
      infoBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openItemPopup(it.id, slotKey);
      });

      row.appendChild(mainBtn);
      row.appendChild(infoBtn);
      slotPickerList.appendChild(row);
    }
  }

  slotPickerOverlay.classList.add('show');
}

function closeItemPopup(): void {
  popupItemId = null;
  popupPreferredSlot = undefined;
  itemPopupOverlay.classList.remove('show');
}

function openItemPopup(itemId: number, preferredSlot?: EquipSlotKey): void {
  popupItemId = itemId;
  popupPreferredSlot = preferredSlot;
  renderItemPopup();
  itemPopupOverlay.classList.add('show');
}

function renderItemPopup(): void {
  const item = engine.getItemById(popupItemId);
  if (!item) {
    closeItemPopup();
    return;
  }

  const eqSlot = engine.getEquippedSlotOf(item.id);
  itemPopupBody.innerHTML = '';

  const head = document.createElement('div');
  head.className = 'ins-head';
  const icoBox = document.createElement('div');
  icoBox.className = 'ins-icon';
  if (item.material) {
    icoBox.style.background = getMaterialSlotBg(item.material, item.quality ?? -1);
  }
  const cv = document.createElement('canvas');
  cv.width = 100; cv.height = 100; cv.style.width = '50px'; cv.style.height = '50px';
  drawItemIcon(cv.getContext('2d')!, item.visual, 100, item.quality ?? -1, engine.getIdentifiedPotionEffect(item));
  icoBox.appendChild(cv);

  const txt = document.createElement('div');
  const title = document.createElement('div');
  title.className = 'ins-title';
  title.textContent = engine.getItemDisplayName(item);
  txt.appendChild(title);

  const sub = document.createElement('div');
  sub.className = 'ins-sub';
  const kindMap: Record<string, string> = {
    weapon: 'Silah', head: 'Kafa Zırhı', body: 'Gövde Zırhı', boots: 'Ayakkabı',
    trinket: 'Takı', artifact: 'Artifakt', spellbook: 'Büyü Kitabı', potion: 'İksir', food: 'Yiyecek',
    whetstone: 'Bileme Taşı', armorkit: 'Sağlamlaştırma Seti', key: 'Anahtar',
  };
  const parts: string[] = [];
  parts.push(kindMap[item.kind] ?? 'Eşya');
  if (item.quality !== undefined && item.kind !== 'potion' && item.kind !== 'food' && item.kind !== 'whetstone' && item.kind !== 'armorkit' && item.kind !== 'key') {
    const mat = getItemMaterialSpec(item.material, item.quality);
    const qSign = item.quality > 0 ? `+${item.quality}` : String(item.quality);
    parts.push(`${item.kind === 'artifact' ? mat.name : `${getQualityLabel(item.quality)} (${qSign})`}`);
  }
  if (eqSlot) {
    const slotLbl = SLOT_LABELS[eqSlot];
    parts.push(slotLbl === kindMap[item.kind] ? 'Kuşanıldı' : slotLbl);
  }
  sub.textContent = parts.join(' · ');
  txt.appendChild(sub);

  head.appendChild(icoBox);
  head.appendChild(txt);
  itemPopupBody.appendChild(head);

  // Description placed cleanly RIGHT BELOW the icon & title header (ABOVE stat box)!
  const desc = document.createElement('div');
  desc.className = 'ins-desc';
  desc.textContent = engine.getItemDisplayDesc(item);
  itemPopupBody.appendChild(desc);

  const statBlock = buildStructuredStatBlock(item);
  if (statBlock) itemPopupBody.appendChild(statBlock);

  // Clean uniform 2-column button grid (zero ugly wrapping or dangling half-rows!)
  const actions = document.createElement('div');
  actions.className = 'act-grid';
  const btns: HTMLButtonElement[] = [];

  const addBtn = (text: string, cls: string, onClick: () => void) => {
    const b = document.createElement('button');
    b.className = `ibtn${cls ? ' ' + cls : ''}`;
    b.textContent = text;
    b.addEventListener('click', onClick);
    btns.push(b);
  };

  const isEquipable =
    item.kind === 'weapon' || item.kind === 'head' || item.kind === 'body' ||
    item.kind === 'boots' || item.kind === 'trinket' || item.kind === 'artifact';
  const isBeltAssignable = true;

  if (item.kind === 'whetstone') {
    addBtn('Silah Güçlendir', 'gold', () => {
      openForgeModal({ mode: 'weapon', whetstoneId: item.id, label: item.name });
    });
  } else if (item.kind === 'armorkit') {
    addBtn('Zırh Sağlamlaştır', 'gold', () => {
      openForgeModal({ mode: 'armor', armorKitId: item.id, label: item.name });
    });
  } else if (item.kind === 'artifact' && eqSlot) {
    addBtn((item.charge ?? 0) > 0 ? 'Aktif Et' : 'Doluyor…', 'primary', () => {
      if (engine.useItem(item.id)) {
        closeItemPopup();
        bagOverlay.classList.remove('show');
        flushEventsAndSyncUI();
      } else {
        syncHUD();
      }
    });
  }

  if (isEquipable) {
    if (eqSlot) {
      addBtn('Çıkar', '', () => {
        if (engine.unequipSlot(eqSlot)) {
          sfx.equipGear();
          closeItemPopup();
          closeSlotPicker();
          flushEventsAndSyncUI();
          renderBag();
        }
      });
    } else {
      addBtn(item.kind === 'trinket' || item.kind === 'artifact' ? 'Tak' : 'Kuşan', 'primary', () => {
        if (engine.equipItem(item.id, popupPreferredSlot)) {
          closeItemPopup();
          closeSlotPicker();
          flushEventsAndSyncUI();
          renderBag();
        }
      });
    }
  } else if (item.kind === 'spellbook') {
    addBtn('Büyü Yap', 'primary', () => {
      closeItemPopup();
      closeSlotPicker();
      closeBagOverlay();
      enterSpellAimMode(item);
    });
  } else if (item.kind !== 'whetstone' && item.kind !== 'armorkit' && item.kind !== 'key') {
    const useLbl = item.kind === 'potion' ? 'İç' : item.kind === 'food' ? 'Ye' : 'Kullan';
    addBtn(useLbl, 'primary', () => {
      if (engine.useItem(item.id)) {
        closeItemPopup();
        closeSlotPicker();
        closeBagOverlay();
        flushEventsAndSyncUI();
      } else {
        syncHUD();
      }
    });
  }

  // DIRECT BLINKING BELT ASSIGNMENT — closes bag & blinks bottom quick slots!
  if (isBeltAssignable) {
    addBtn('Kemere Ata', 'gold', () => {
      closeItemPopup();
      closeSlotPicker();
      closeBagOverlay();
      setBeltAssignMode(item.id);
      renderGroundPickupButton();
    });
  }

  addBtn('Fırlat', '', () => {
    closeItemPopup();
    closeSlotPicker();
    closeBagOverlay();
    setThrowMode(item.id);
    renderGroundPickupButton();
  });

  addBtn('Yere Bırak', 'danger', () => {
    engine.dropItem(item.id);
    closeItemPopup();
    closeSlotPicker();
    syncHUD();
    renderBag();
  });

  // If odd number of buttons, make the last button span 2 columns cleanly!
  if (btns.length % 2 === 1) {
    btns[btns.length - 1].classList.add('span2');
  }
  btns.forEach((b) => actions.appendChild(b));
  itemPopupBody.appendChild(actions);
}

// =========================================================================
// RF3 UPGRADE MODAL (+1 HASAR / +1 KORUMA, MAX +5)
// =========================================================================
function openForgeModal(ctx: ForgeContext): void {
  activeForgeCtx = ctx;
  forgeTitle.textContent = ctx.label;
  forgeSub.textContent = ctx.mode === 'weapon'
    ? `Seçtiğin silaha +1 Hasar ekler (en fazla +${MAX_ENCHANT})`
    : `Seçtiğin zırha +1 Koruma ekler (en fazla +${MAX_ENCHANT})`;
  forgeNote.textContent = ctx.mode === 'weapon'
    ? `Tüm silahlar (yakın, yay, asa) +${MAX_ENCHANT} seviyesine kadar yükseltilebilir.`
    : `Kafa, Gövde ve Ayakkabı zırhları +${MAX_ENCHANT} seviyesine kadar yükseltilebilir.`;

  const targets = engine.state.hero.inventory.filter((it) =>
    ctx.mode === 'weapon' ? canSharpenWeapon(it) : canReinforceArmor(it)
  );
  forgeList.innerHTML = '';

  if (targets.length === 0) {
    forgeList.innerHTML = `<div class="ins-desc" style="padding:10px 2px;">${
      ctx.mode === 'weapon'
        ? `Yükseltilebilecek silah bulunamadı (maksimum +${MAX_ENCHANT}).`
        : `Yükseltilebilecek zırh bulunamadı (maksimum +${MAX_ENCHANT}).`
    }</div>`;
  } else {
    for (const it of targets) {
      const btn = document.createElement('button');
      btn.className = 'forge-item-btn';

      const cv = document.createElement('canvas');
      cv.width = 88; cv.height = 88;
      drawItemIcon(cv.getContext('2d')!, it.visual, 88, it.quality ?? -1);
      btn.appendChild(cv);

      const meta = document.createElement('div');
      meta.className = 'forge-meta';
      const eq = engine.getEquippedSlotOf(it.id) ? ' ●' : '';
      const nameEl = document.createElement('div');
      nameEl.className = 'forge-name';
      nameEl.textContent = `${engine.getItemDisplayName(it)}${eq}`;

      const prevEl = document.createElement('div');
      prevEl.className = 'forge-preview';
      const nextEnch = (it.enchant ?? 0) + 1;
      if (ctx.mode === 'weapon' && it.dmg !== undefined) {
        prevEl.textContent = `Hasar: ${it.dmg}  →  ${it.dmg + 1}  (+${nextEnch})`;
      } else if (it.prot !== undefined) {
        prevEl.textContent = `Koruma: ${it.prot}  →  ${it.prot + 1}  (+${nextEnch})`;
      }

      meta.appendChild(nameEl);
      meta.appendChild(prevEl);
      btn.appendChild(meta);

      btn.addEventListener('click', () => {
        if (!activeForgeCtx) return;
        const ok = activeForgeCtx.mode === 'weapon'
          ? engine.sharpenTarget(it.id, activeForgeCtx.whetstoneId, !!activeForgeCtx.useFloorForge)
          : engine.reinforceArmorTarget(it.id, activeForgeCtx.armorKitId, !!activeForgeCtx.useFloorArmory);
        if (ok) {
          forgeOverlay.classList.remove('show');
          closeItemPopup();
          activeForgeCtx = null;
          flushEventsAndSyncUI();
          if (bagOverlay.classList.contains('show')) renderBag();
        }
      });

      forgeList.appendChild(btn);
    }
  }

  forgeOverlay.classList.add('show');
}

// =========================================================================
// TEST ENVIRONMENT / SANDBOX PANEL (ROOMS, RESET, MONSTERS, TOOLS, GENERATOR)
// =========================================================================
type TestTab = 'rooms' | 'monsters' | 'tools' | 'dungeon';
let activeTestTab: TestTab = 'rooms';

function startFreshMode(mode: 'test' | 'dungeon', depth = 1): void {
  testOverlay.classList.remove('show');
  mainMenuScreen.classList.remove('show');
  deathOverlay.classList.remove('show');
  cancelWalk();
  speedArmed = false;
  setBeltAssignMode(null);
  clearRangedLock();
  engine.restart(undefined, mode, depth);
  setSessionPotionShapes(engine.state.potionShapes);
  renderer.snapToState(engine.state);
  syncHUD();
}

function renderTestPanel(): void {
  const sb = engine.state.sandbox ?? { isTestMode: false, revealAll: false, godMode: false, itemQuality: -1 as ItemQuality };
  testModeSub.textContent = sb.isTestMode
    ? `Test Odası · ${engine.state.enemies.length} Canavar · ${engine.state.groundItems.length} Eşya`
    : `Rastgele Zindan (Kat ${engine.state.floor.depth}) · Level Generator`;

  document.querySelectorAll<HTMLElement>('#testTabs .tab-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.ttab === activeTestTab);
  });

  testPanelBody.innerHTML = '';

  if (activeTestTab === 'rooms') {
    const resetBlock = document.createElement('div');
    resetBlock.className = 'act-grid';
    resetBlock.innerHTML = `
      <button class="ibtn gold" id="tpResetKeep">Odayı Sıfırla<br><small style="font-weight:600;opacity:.8">Karakteri Koru</small></button>
      <button class="ibtn danger" id="tpResetFull">Tam Sıfırla<br><small style="font-weight:600;opacity:.8">Harita + Karakter</small></button>
    `;
    testPanelBody.appendChild(resetBlock);

    document.getElementById('tpResetKeep')!.addEventListener('click', () => {
      cancelWalk();
      engine.resetTestArenaMap(true);
      renderer.snapToState(engine.state);
      sfx.searchPing();
      syncHUD();
      renderTestPanel();
    });
    document.getElementById('tpResetFull')!.addEventListener('click', () => {
      startFreshMode('test');
      sfx.searchPing();
    });

    const lbl = document.createElement('div');
    lbl.className = 'test-sec-lbl';
    lbl.textContent = sb.isTestMode ? 'Odaya / Bölgeye Işınlan' : `Bu Kattaki Odalar (Kat ${engine.state.floor.depth})`;
    testPanelBody.appendChild(lbl);

    const grid = document.createElement('div');
    grid.className = 'test-grid-2';

    const rooms = engine.state.floor.rooms ?? [];
    // Filter out individual monster cells in Test Mode so the room list stays super clean (add 1 "Canavar Arenası" shortcut instead!)
    const shownRooms = sb.isTestMode
      ? rooms.filter((r) => !(r.y === 22 && r.h === 4 && r.w === 4))
      : rooms;

    if (sb.isTestMode) {
      const mBtn = document.createElement('button');
      mBtn.className = 'ibtn primary';
      mBtn.textContent = 'Canavar Arenası (8)';
      mBtn.addEventListener('click', () => {
        cancelWalk();
        engine.state.hero.x = 24;
        engine.state.hero.y = 20;
        engine.addLog('Işınlandın: Canavar Arenası Koridoru (8 hücre).', 'memory');
        testOverlay.classList.remove('show');
        renderer.snapToState(engine.state);
        syncHUD();
      });
      grid.appendChild(mBtn);
    }

    for (const rm of shownRooms) {
      const btn = document.createElement('button');
      btn.className = 'ibtn';
      const name = rm.label ?? ROOM_REGISTRY[rm.roomType]?.name ?? rm.roomType;
      btn.textContent = name;
      btn.addEventListener('click', () => {
        cancelWalk();
        if (engine.teleportToRoom(rm.id)) {
          testOverlay.classList.remove('show');
          renderer.snapToState(engine.state);
          syncHUD();
        }
      });
      grid.appendChild(btn);
    }
    testPanelBody.appendChild(grid);
  } else if (activeTestTab === 'monsters') {
    const topActs = document.createElement('div');
    topActs.className = 'act-grid';
    topActs.innerHTML = `
      <button class="ibtn primary" id="tpRespawnMons">Hücreleri Yenile</button>
      <button class="ibtn danger" id="tpClearMons">Tümünü Temizle</button>
    `;
    testPanelBody.appendChild(topActs);

    document.getElementById('tpRespawnMons')!.addEventListener('click', () => {
      engine.respawnTestArenaMonsters();
      renderer.snapToState(engine.state);
      syncHUD();
      renderTestPanel();
    });
    document.getElementById('tpClearMons')!.addEventListener('click', () => {
      engine.clearAllEnemies();
      renderer.snapToState(engine.state);
      syncHUD();
      renderTestPanel();
    });

    const lbl = document.createElement('div');
    lbl.className = 'test-sec-lbl';
    lbl.textContent = 'Yanıma Canavar Doğur (Tümü)';
    testPanelBody.appendChild(lbl);

    const grid = document.createElement('div');
    grid.className = 'test-grid-2';
    for (const m of ALL_ENEMY_KINDS) {
      const b = document.createElement('button');
      b.className = 'ibtn';
      b.textContent = m.name;
      b.addEventListener('click', () => {
        if (engine.spawnTestEnemyNearHero(m.kind)) {
          renderer.snapToState(engine.state);
          sfx.pickup(false);
          syncHUD();
          renderTestPanel();
        }
      });
      grid.appendChild(b);
    }
    testPanelBody.appendChild(grid);
  } else if (activeTestTab === 'tools') {
    const allPotsKnown = engine.state.activePotionColors.every((c) => engine.state.identifiedPotions.includes(c));

    const grid = document.createElement('div');
    grid.className = 'act-grid';
    grid.innerHTML = `
      <button class="ibtn gold span2" id="tpOpenStats">Tüm Statları Düzenle (+/-)</button>
      <button class="ibtn primary" id="tpFullRestore">Tam Yenile</button>
      <button class="ibtn ${sb.revealAll ? 'primary' : ''}" id="tpRevealToggle">Tam Görüş: ${sb.revealAll ? 'AÇIK' : 'KAPALI'}</button>
      <button class="ibtn ${sb.godMode ? 'gold' : ''}" id="tpGodToggle">Ölümsüzlük: ${sb.godMode ? 'AÇIK' : 'KAPALI'}</button>
      <button class="ibtn" id="tpPotToggle">İksirler: ${allPotsKnown ? 'Tanınmış' : 'Gizli'}</button>
      <button class="ibtn" id="tpWorkshopPlus">Örs/Tezgâh +10</button>
      <button class="ibtn danger" id="tpClearBag">Çantayı Boşalt</button>
    `;
    testPanelBody.appendChild(grid);

    document.getElementById('tpOpenStats')!.addEventListener('click', () => {
      testOverlay.classList.remove('show');
      openStats();
    });
    document.getElementById('tpFullRestore')!.addEventListener('click', () => {
      engine.fullRestoreHero();
      sfx.pickup(false);
      syncHUD();
    });
    document.getElementById('tpRevealToggle')!.addEventListener('click', () => {
      engine.toggleRevealAll();
      syncHUD();
      renderTestPanel();
    });
    document.getElementById('tpGodToggle')!.addEventListener('click', () => {
      engine.toggleGodMode();
      syncHUD();
      renderTestPanel();
    });
    document.getElementById('tpPotToggle')!.addEventListener('click', () => {
      engine.toggleIdentifyAllPotions();
      syncHUD();
      renderTestPanel();
    });
    document.getElementById('tpWorkshopPlus')!.addEventListener('click', () => {
      engine.refillFloorWorkshopCharges();
      syncHUD();
    });
    document.getElementById('tpClearBag')!.addEventListener('click', () => {
      engine.clearUnequippedBag();
      syncHUD();
    });

    const mLbl = document.createElement('div');
    mLbl.className = 'test-sec-lbl';
    mLbl.textContent = 'Eşya Galerisi Malzeme Kademesi';
    testPanelBody.appendChild(mLbl);

    const matGrid = document.createElement('div');
    matGrid.className = 'test-mat-grid';
    for (const q of MATERIAL_TIERS) {
      const p = document.createElement('button');
      p.className = `test-pill${sb.itemQuality === q ? ' active' : ''}`;
      const qSign = q > 0 ? `+${q}` : String(q);
      p.textContent = `${getQualityLabel(q)} (${qSign})`;
      p.addEventListener('click', () => {
        engine.setTestArenaItemQuality(q);
        sfx.equipGear();
        syncHUD();
        renderTestPanel();
      });
      matGrid.appendChild(p);
    }
    testPanelBody.appendChild(matGrid);
  } else if (activeTestTab === 'dungeon') {
    const desc = document.createElement('div');
    desc.className = 'ins-desc';
    desc.style.fontStyle = 'normal';
    desc.textContent = 'Prosedürel Level Generator tamamen korunur. Mevcut karakterinle rastgele kat üretebilir veya dilediğinde Test Odasına dönebilirsin.';
    testPanelBody.appendChild(desc);

    const backBtn = document.createElement('button');
    backBtn.className = 'menu-btn gold';
    backBtn.textContent = 'Test Odasına Dön (Karakteri Koru)';
    backBtn.addEventListener('click', () => {
      cancelWalk();
      engine.resetTestArenaMap(true);
      testOverlay.classList.remove('show');
      renderer.snapToState(engine.state);
      syncHUD();
    });
    testPanelBody.appendChild(backBtn);

    const lbl = document.createElement('div');
    lbl.className = 'test-sec-lbl';
    lbl.textContent = 'Rastgele Zindan Katı Üret (Level Generator)';
    testPanelBody.appendChild(lbl);

    const grid = document.createElement('div');
    grid.className = 'test-grid-2';
    for (const d of [1, 2, 3, 4, 5]) {
      const b = document.createElement('button');
      b.className = 'ibtn primary';
      b.textContent = `Rastgele Kat ${d}`;
      b.addEventListener('click', () => {
        cancelWalk();
        engine.switchToProceduralFloor(d, true);
        testOverlay.classList.remove('show');
        renderer.snapToState(engine.state);
        sfx.stairsDescend();
        syncHUD();
      });
      grid.appendChild(b);
    }
    const freshBtn = document.createElement('button');
    freshBtn.className = 'ibtn';
    freshBtn.textContent = 'Sıfırdan Kat 1';
    freshBtn.addEventListener('click', () => {
      startFreshMode('dungeon', 1);
    });
    grid.appendChild(freshBtn);
    testPanelBody.appendChild(grid);
  }
}

function openTestPanel(): void {
  if (isTransitioning || !engine.state.alive) return;
  cancelWalk();
  setBeltAssignMode(null);
  setThrowMode(null);
  renderTestPanel();
  testOverlay.classList.add('show');
}

document.querySelectorAll('#testTabs .tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeTestTab = (btn as HTMLElement).dataset.ttab as TestTab;
    renderTestPanel();
  });
});

function closeBagOverlay(): void {
  assignTargetBeltSlot = null;
  bagAssignHint.classList.remove('show');
  closeSlotPicker();
  bagOverlay.classList.remove('show');
}

function openBag(keepAssign = false): void {
  if (isTransitioning || !engine.state.alive) return;
  cancelWalk();
  setBeltAssignMode(null);
  setThrowMode(null);
  if (!keepAssign) assignTargetBeltSlot = null;
  closeSlotPicker();
  closeItemPopup();
  if (assignTargetBeltSlot !== null) {
    const pName = assignTargetBeltSlot.page === 2 ? 'ATMA' : `S${assignTargetBeltSlot.page + 1}`;
    bagAssignHint.textContent = `Kemer ${pName} · Slot ${assignTargetBeltSlot.slot + 1} için bir eşyaya dokun`;
    bagAssignHint.classList.add('show');
  } else {
    bagAssignHint.classList.remove('show');
  }
  renderBag();
  bagOverlay.classList.add('show');
}

function openJournal(): void {
  if (isTransitioning) return;
  cancelWalk();
  setBeltAssignMode(null);
  journalTitle.textContent = engine.state.sandbox?.isTestMode
    ? 'Olay Günlüğü · Test Odası'
    : `Olay Günlüğü · Kat ${engine.state.floor.depth}`;
  uiLogHistory.innerHTML = '';
  const list = [...engine.state.logs].reverse();
  for (const entry of list) {
    const row = document.createElement('div');
    row.className = `log-hist-row ${entry.tone}`;
    row.innerHTML = `<small>T${entry.turn}</small>${entry.text}`;
    uiLogHistory.appendChild(row);
  }
  journalOverlay.classList.add('show');
}

function openMenu(): void {
  cancelWalk();
  setBeltAssignMode(null);
  menuHeading.textContent = 'Menü';
  menuMainView.style.display = 'flex';
  menuSettingsView.style.display = 'none';
  menuOverlay.classList.add('show');
}

document.querySelectorAll('#bagTabs .tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeBagTab = (btn as HTMLElement).dataset.tab as BagTab;
    document.querySelectorAll('#bagTabs .tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
    renderBag();
  });
});

// Floor transition
function triggerDescendWithFade(): void {
  if (isTransitioning || !engine.state.alive) return;
  const h = engine.state.hero;
  if (engine.getTile(h.x, h.y) !== Tile.StairsDown) return;

  isTransitioning = true;
  cancelWalk();
  setBeltAssignMode(null);
  sfx.stairsDescend();
  floorFadeTitle.textContent = engine.state.floor.depth === 0 ? 'KAT 1' : `KAT ${engine.state.floor.depth + 1}`;
  floorFade.classList.add('active');

  window.setTimeout(() => {
    engine.descendStairs();
    renderer.snapToState(engine.state);
    flushEventsAndSyncUI();
    window.setTimeout(() => {
      floorFade.classList.remove('active');
      window.setTimeout(() => {
        isTransitioning = false;
      }, 280);
    }, 240);
  }, 300);
}

function openFloorForgeModal(): void {
  openForgeModal({
    mode: 'weapon',
    useFloorForge: true,
    label: 'Bileme Örsü (Silah)',
  });
}

function openFloorArmoryModal(): void {
  openForgeModal({
    mode: 'armor',
    useFloorArmory: true,
    label: 'Sağlamlaştırma Tezgâhı (Zırh)',
  });
}

function executeStep(tx: number, ty: number, useSpeedStep: boolean): { acted: boolean; stopAutoWalk: boolean } {
  clearRangedLock();
  const res = engine.stepToward(tx, ty, useSpeedStep);
  if (res.acted) {
    if (useSpeedStep && engine.state.hero.speed <= 0) speedArmed = false;
    flushEventsAndSyncUI();
    if (res.openedForge && engine.state.floor.forgeCharges > 0) {
      openFloorForgeModal();
    } else if (res.openedArmory && (engine.state.floor.armoryCharges ?? 0) > 0) {
      openFloorArmoryModal();
    }
  }
  return res;
}

function handleTapTile(tile: Point): void {
  if (!engine.state.alive || isTransitioning || hasOpenModal() || renderer.isAnimatingCombat()) return;

  // Map Throw-Target Mode: tapping any tile throws the selected item right toward that tile!
  if (throwingItemId !== null) {
    const id = throwingItemId;
    if (engine.throwItem(id, tile.x, tile.y)) {
      setThrowMode(null);
      flushEventsAndSyncUI();
    } else {
      syncHUD();
    }
    return;
  }

  // Free-Aim Spellbook Mode: tapping ANY tile within range casts the elemental spell!
  if (spellAimItemId !== null) {
    const sid = spellAimItemId;
    const spItem = engine.getItemById(sid);
    const aimedEnemyOnTile = engine.getEnemyAt(tile.x, tile.y);
    const res = engine.castSpellAtTile(sid, tile.x, tile.y);
    if (res.cast) {
      if (spItem && aimedEnemyOnTile && res.hitEnemyId === aimedEnemyOnTile.id && engine.state.hero.mp >= engine.getSpellEffectiveMpCost(spItem)) {
        lockedWeaponId = sid;
        lockedEnemyId = res.hitEnemyId;
        renderer.lockedTargetId = res.hitEnemyId;
        spellAimItemId = sid;
        rangedAimText.textContent = `${spItem.spellName ?? spItem.name}: ${aimedEnemyOnTile.name} — Tekrar bas veya kare seç`;
        rangedAimBanner.classList.add('show');
      } else {
        clearRangedLock();
      }
      flushEventsAndSyncUI();
    } else {
      syncHUD();
    }
    return;
  }

  // Free-Aim Ranged Weapon Mode: tapping ANY tile on the map fires straight toward it!
  if (rangedAimWeaponId !== null) {
    const wid = rangedAimWeaponId;
    const aimedEnemyOnTile = engine.getEnemyAt(tile.x, tile.y);
    const res = engine.fireRangedWeaponAtTile(wid, tile.x, tile.y);
    if (res.fired) {
      if (aimedEnemyOnTile && res.hitEnemyId === aimedEnemyOnTile.id) {
        // Player explicitly shot a living enemy -> keep lock on THAT enemy for follow-up spam!
        lockedWeaponId = wid;
        lockedEnemyId = res.hitEnemyId;
        renderer.lockedTargetId = res.hitEnemyId;
        rangedAimWeaponId = wid;
        const wItem = engine.getItemById(wid);
        rangedAimText.textContent = `Nişan: ${aimedEnemyOnTile.name} — Tekrar bas veya başka kare seç`;
        if (wItem) rangedAimBanner.classList.add('show');
      } else {
        // Shot a non-target/empty/wall tile (or killed target) -> exit aim & clear lock so next belt tap re-selects target!
        clearRangedLock();
      }
      flushEventsAndSyncUI();
    } else {
      syncHUD();
    }
    return;
  }

  // Tapping anywhere in the game world while assigning a belt slot cancels assignment cleanly!
  if (beltAssignItemId !== null) {
    setBeltAssignMode(null);
    renderGroundPickupButton();
    return;
  }

  const h = engine.state.hero;
  const distCheb = Math.max(Math.abs(tile.x - h.x), Math.abs(tile.y - h.y));

  if (distCheb === 0) {
    const cur = engine.getTile(h.x, h.y);
    if (cur === Tile.StairsDown) {
      triggerDescendWithFade();
      return;
    }
    if (engine.isAdjacentToActiveForge()) {
      openFloorForgeModal();
      return;
    }
    if (engine.isAdjacentToActiveArmory()) {
      openFloorArmoryModal();
      return;
    }
    if (engine.getGroundItemsAtHero().length > 0) {
      if (engine.pickupTopGroundItem()) flushEventsAndSyncUI();
      return;
    }
  }

  // Extended-reach attack (2-tile Spear OR 4-tile Bow) on visible enemy within range!
  const st = engine.getHeroStats();
  if (st.range > 1 && distCheb > 0 && engine.isVisible(tile.x, tile.y) && engine.getEnemyAt(tile.x, tile.y)) {
    const inReach = st.isRanged ? Math.hypot(tile.x - h.x, tile.y - h.y) <= st.range + 0.5 : distCheb <= st.range;
    if (inReach) {
      cancelWalk();
      if (engine.tryRangedAttack(tile.x, tile.y)) {
        flushEventsAndSyncUI();
      } else {
        syncHUD();
      }
      return;
    }
  }

  if (distCheb <= 1) {
    cancelWalk();
    const res = executeStep(tile.x, tile.y, isSpeedStepReady());
    if (res.acted) return;
  }

  // If clicking ANY distant interactable object (ArmorRack, ArmoryCrate, ArmoryShields, ForgeAnvil,
  // ArmorBench, StatueInert, Frozen Door, Chest, or Enemy) -> walk right next to it & interact!
  if (distCheb > 1 && engine.isInteractableTile(tile.x, tile.y)) {
    const adjPath = engine.computePathToInteract(tile.x, tile.y);
    if (adjPath.length > 0) {
      walkQueue = adjPath;
      pendingInteractTarget = { x: tile.x, y: tile.y };
      renderer.previewPath = [...adjPath];
      walkTimer = 0.08;
      return;
    }
  }

  const path = engine.computeHeroPath(tile.x, tile.y);
  if (path.length > 0) {
    walkQueue = path;
    pendingInteractTarget = null;
    renderer.previewPath = [...path];
    walkTimer = 0.08;
  }
}

window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
window.addEventListener('keydown', () => sfx.unlock(), { passive: true });

canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') {
    renderer.hoverTile = renderer.screenToTile(e.clientX, e.clientY);
  }
});
canvas.addEventListener('pointerleave', () => { renderer.hoverTile = null; });
canvas.addEventListener('pointerdown', (e) => {
  const tile = renderer.screenToTile(e.clientX, e.clientY);
  if (tile) handleTapTile(tile);
});

btnCancelThrow.addEventListener('click', () => {
  setThrowMode(null);
  renderGroundPickupButton();
});

btnCancelAim.addEventListener('click', () => {
  clearRangedLock();
  renderQuickBelt();
});

// Ground Pickup button directly above Bag!
btnGroundPickup.addEventListener('click', () => {
  if (isTransitioning || !engine.state.alive || hasOpenModal() || renderer.isAnimatingCombat()) return;
  cancelWalk();
  if (engine.pickupTopGroundItem()) {
    flushEventsAndSyncUI();
  }
});

// HUD & Modal handlers (tap outside space closes every modal!)
btnHeroPortrait.addEventListener('click', openStats);
btnBag.addEventListener('click', () => openBag(false));
btnTestPanel.addEventListener('click', openTestPanel);
btnJournal.addEventListener('click', openJournal);
btnMenu.addEventListener('click', openMenu);

bagOverlay.addEventListener('click', (e) => { if (e.target === bagOverlay) closeBagOverlay(); });
slotPickerOverlay.addEventListener('click', (e) => { if (e.target === slotPickerOverlay) closeSlotPicker(); });
itemPopupOverlay.addEventListener('click', (e) => { if (e.target === itemPopupOverlay) closeItemPopup(); });
forgeOverlay.addEventListener('click', (e) => { if (e.target === forgeOverlay) forgeOverlay.classList.remove('show'); });
testOverlay.addEventListener('click', (e) => { if (e.target === testOverlay) testOverlay.classList.remove('show'); });
statsOverlay.addEventListener('click', (e) => { if (e.target === statsOverlay) statsOverlay.classList.remove('show'); });
statInfoOverlay.addEventListener('click', (e) => { if (e.target === statInfoOverlay) statInfoOverlay.classList.remove('show'); });
journalOverlay.addEventListener('click', (e) => { if (e.target === journalOverlay) journalOverlay.classList.remove('show'); });
menuOverlay.addEventListener('click', (e) => { if (e.target === menuOverlay) menuOverlay.classList.remove('show'); });

// Menu sub-actions
btnMenuTestPanel.addEventListener('click', () => {
  menuOverlay.classList.remove('show');
  openTestPanel();
});
btnOpenSettings.addEventListener('click', () => {
  menuHeading.textContent = 'Ayarlar';
  menuMainView.style.display = 'none';
  menuSettingsView.style.display = 'flex';
});
btnBackMenu.addEventListener('click', () => {
  menuHeading.textContent = 'Menü';
  menuMainView.style.display = 'flex';
  menuSettingsView.style.display = 'none';
});
btnSoundToggle.textContent = sfx.enabled ? 'Ses Efektleri: Açık' : 'Ses Efektleri: Kapalı';
btnSoundToggle.addEventListener('click', () => {
  sfx.setEnabled(!sfx.enabled);
  btnSoundToggle.textContent = sfx.enabled ? 'Ses Efektleri: Açık' : 'Ses Efektleri: Kapalı';
});

const btnDifficultyToggle = document.getElementById('btnDifficultyToggle') as HTMLButtonElement;
function syncDifficultyButton(): void {
  const d = engine.state.difficulty ?? 'normal';
  const lbl = d === 'easy' ? 'Kolay (Anahtar Garanti)' : d === 'hard' ? 'Zor (Anahtarsız = Kaliteli/Art.)' : 'Normal (Anahtar Garanti)';
  btnDifficultyToggle.textContent = `Zorluk: ${lbl}`;
}
syncDifficultyButton();

btnDifficultyToggle.addEventListener('click', () => {
  const cur = engine.state.difficulty ?? 'normal';
  const next = cur === 'easy' ? 'normal' : cur === 'normal' ? 'hard' : 'easy';
  engine.setDifficulty(next);
  syncDifficultyButton();
  syncHUD();
});

btnSaveToMainMenu.addEventListener('click', () => {
  saveGame(engine.state);
  menuOverlay.classList.remove('show');
  const loc = engine.state.sandbox?.isTestMode ? 'Test Odası' : `Kat ${engine.state.floor.depth}`;
  mainMenuStatus.textContent = `${loc} · Seviye ${engine.state.hero.level} kaydın hazır.`;
  mainMenuScreen.classList.add('show');
});

btnContinueRun.addEventListener('click', () => {
  mainMenuScreen.classList.remove('show');
  syncHUD();
});

btnNewTestFromTitle.addEventListener('click', () => {
  startFreshMode('test');
});

btnNewRunFromTitle.addEventListener('click', () => {
  startFreshMode('dungeon', 1);
});

btnSaveAndQuit.addEventListener('click', () => {
  saveGame(engine.state);
  menuOverlay.classList.remove('show');
  exitScreen.classList.add('show');
  try { window.close(); } catch { /* Exit screen handles cleanly */ }
});

btnReopenGame.addEventListener('click', () => {
  exitScreen.classList.remove('show');
  syncHUD();
});

// Bottom dock actions
btnWait.addEventListener('click', () => {
  if (beltAssignItemId !== null) { setBeltAssignMode(null); renderGroundPickupButton(); return; }
  if (isTransitioning || hasOpenModal() || renderer.isAnimatingCombat()) return;
  cancelWalk();
  engine.waitTurn();
  flushEventsAndSyncUI();
});

btnSearch.addEventListener('click', () => {
  if (beltAssignItemId !== null) { setBeltAssignMode(null); renderGroundPickupButton(); return; }
  if (isTransitioning || hasOpenModal() || renderer.isAnimatingCombat()) return;
  cancelWalk();
  engine.searchArea();
  flushEventsAndSyncUI();
});

btnSpeed.addEventListener('click', () => {
  if (beltAssignItemId !== null) { setBeltAssignMode(null); renderGroundPickupButton(); return; }
  if (isTransitioning || hasOpenModal() || !engine.state.alive) return;
  if (engine.getHeroStats().encumbered) {
    speedArmed = false;
    engine.addLog('Aşırı yük! Hız Adımı (SP) kilitli — yükünü azalt veya Güç artır.', 'warn');
    syncHUD();
    return;
  }
  if (engine.state.hero.speed <= 0) {
    engine.addLog('Hız enerjin tükendi. Turlar geçtikçe yenilenir.', 'warn');
    syncHUD();
    return;
  }
  speedArmed = !speedArmed;
  updateSpeedButtonVisual();
});

// Switching quick-belt pages works smoothly EVEN during blinking belt assignment!
btnQuickPage.addEventListener('click', () => {
  if (isTransitioning || hasOpenModal()) return;
  engine.cycleQuickPage();
  renderQuickBelt();
});

function enterSpellAimMode(item: Item): void {
  if (!item.spellElement) return;
  const mpCost = engine.getSpellEffectiveMpCost(item);
  if (engine.state.hero.mp < mpCost) {
    engine.addLog(`Yetersiz Mana! ${item.spellName ?? item.name} için ${mpCost} Mana gerekli.`, 'warn');
    syncHUD();
    return;
  }
  setThrowMode(null);
  rangedAimWeaponId = null;
  spellAimItemId = item.id;
  const maxR = item.range ?? 4;
  const elemMeta = ELEMENT_META[item.spellElement];
  renderer.aimPreview = { range: maxR, color: elemMeta.color, allowSelf: item.spellElement === 'light' };

  const nearest = engine.findNearestVisibleEnemyInRange(maxR);
  if (nearest) {
    if (nearest.x !== engine.state.hero.x) engine.state.hero.facing = nearest.x > engine.state.hero.x ? 1 : -1;
    lockedWeaponId = item.id;
    lockedEnemyId = nearest.id;
    renderer.lockedTargetId = nearest.id;
    sfx.searchPing();
    rangedAimText.textContent = `${item.spellName ?? item.name} (${mpCost} MP): ${nearest.name} kilitli — Tekrar bas veya kare seç`;
  } else {
    lockedWeaponId = null;
    lockedEnemyId = null;
    renderer.lockedTargetId = null;
    sfx.searchPing();
    rangedAimText.textContent = `${item.spellName ?? item.name} (${mpCost} MP): Haritada hedef kare seç`;
  }
  rangedAimBanner.classList.add('show');
  syncHUD();
}

function useQuickSlotItem(itemId: number): void {
  const item = engine.getItemById(itemId);
  if (!item) return;
  if (item.kind === 'whetstone') {
    clearRangedLock();
    openForgeModal({ mode: 'weapon', whetstoneId: item.id, label: item.name });
    return;
  }
  if (item.kind === 'armorkit') {
    clearRangedLock();
    openForgeModal({ mode: 'armor', armorKitId: item.id, label: item.name });
    return;
  }

  // SPELLBOOK QUICK-BELT FLOW: Tap 1 enters Spell Aim & auto-locks nearest enemy; Tap 2 casts at locked enemy!
  if (item.kind === 'spellbook' && item.spellElement) {
    const maxR = item.range ?? 4;
    if (spellAimItemId === item.id && lockedWeaponId === item.id && lockedEnemyId !== null) {
      const target = engine.state.enemies.find((e) => e.id === lockedEnemyId && e.hp > 0);
      if (target && engine.isVisible(target.x, target.y) && Math.hypot(target.x - engine.state.hero.x, target.y - engine.state.hero.y) <= maxR + 0.5) {
        const res = engine.castSpellAtTile(item.id, target.x, target.y);
        if (res.cast) {
          if (res.hitEnemyId === null || engine.state.hero.mp < engine.getSpellEffectiveMpCost(item)) {
            clearRangedLock();
          }
          flushEventsAndSyncUI();
          return;
        }
      }
    }
    enterSpellAimMode(item);
    return;
  }

  // RANGED WEAPON QUICK-BELT FLOW:
  //  - Tap 1: equips if unequipped (1 turn!), enters Free-Aim mode & auto-locks nearest visible enemy (if any).
  //    Player can tap ANY tile on map to fire there, OR tap Quick-Belt again to fire at the locked enemy!
  //  - If no enemy is locked (e.g. after shooting an empty tile), tapping again stays in target selection instead of spamming!
  if (item.kind === 'weapon' && item.ranged) {
    const maxR = item.range ?? 4;
    if (engine.state.hero.equipment.weapon !== item.id) {
      if (engine.equipItem(item.id)) {
        spellAimItemId = null;
        rangedAimWeaponId = item.id;
        renderer.aimPreview = { range: maxR, color: '#6be4ff' };
        const nearest = engine.findNearestVisibleEnemyInRange(maxR);
        if (nearest) {
          lockedWeaponId = item.id;
          lockedEnemyId = nearest.id;
          renderer.lockedTargetId = nearest.id;
          if (nearest.x !== engine.state.hero.x) engine.state.hero.facing = nearest.x > engine.state.hero.x ? 1 : -1;
          rangedAimText.textContent = `${item.name}: ${nearest.name} kilitli — Ateş için tekrar bas veya kare seç`;
        } else {
          lockedWeaponId = null;
          lockedEnemyId = null;
          renderer.lockedTargetId = null;
          rangedAimText.textContent = `${item.name}: Haritada ateş etmek istediğin kareye dokun`;
        }
        rangedAimBanner.classList.add('show');
        flushEventsAndSyncUI();
      }
      return;
    }

    // Already equipped AND locked onto a live visible enemy -> FIRE IMMEDIATELY!
    if (lockedWeaponId === item.id && lockedEnemyId !== null) {
      const target = engine.state.enemies.find((e) => e.id === lockedEnemyId && e.hp > 0);
      if (target && engine.isVisible(target.x, target.y) && Math.hypot(target.x - engine.state.hero.x, target.y - engine.state.hero.y) <= maxR + 0.5) {
        const res = engine.fireRangedWeaponAtTile(item.id, target.x, target.y);
        if (res.fired) {
          if (res.hitEnemyId === null) clearRangedLock();
          flushEventsAndSyncUI();
          return;
        }
      }
    }

    // Tap 1 (or after shooting empty/non-target tile): enter Free-Aim mode & auto-lock nearest enemy if available!
    spellAimItemId = null;
    rangedAimWeaponId = item.id;
    renderer.aimPreview = { range: maxR, color: '#6be4ff' };
    const nearest = engine.findNearestVisibleEnemyInRange(maxR);
    if (nearest) {
      if (nearest.x !== engine.state.hero.x) engine.state.hero.facing = nearest.x > engine.state.hero.x ? 1 : -1;
      lockedWeaponId = item.id;
      lockedEnemyId = nearest.id;
      renderer.lockedTargetId = nearest.id;
      sfx.searchPing();
      rangedAimText.textContent = `${item.name}: ${nearest.name} kilitli — Tekrar bas veya kare seç`;
      engine.addLog(`Hedef kilitlendi: ${nearest.name} — Ateş için tekrar bas veya başka kareye dokun!`, 'memory');
    } else {
      lockedWeaponId = null;
      lockedEnemyId = null;
      renderer.lockedTargetId = null;
      sfx.searchPing();
      rangedAimText.textContent = `${item.name}: Haritada ateş etmek istediğin kareye dokun`;
      engine.addLog(`${item.name} hazır — ateş etmek için haritada bir kareye dokun.`, 'info');
    }
    rangedAimBanner.classList.add('show');
    syncHUD();
    return;
  }

  clearRangedLock();
  const acted = engine.useItem(itemId);
  if (!acted && engine.getEquippedSlotOf(itemId) && item.kind !== 'artifact') {
    engine.addLog(`${item.name} zaten kuşanılmış.`, 'info');
  }
  flushEventsAndSyncUI();
}

function handleQuickSlotClick(slotIdx: 0 | 1 | 2 | 3): void {
  if (isTransitioning || !engine.state.alive || hasOpenModal() || renderer.isAnimatingCombat()) return;
  cancelWalk();
  if (beltAssignItemId !== null) {
    const page = engine.state.hero.activeQuickPage;
    const item = engine.getItemById(beltAssignItemId);
    engine.assignQuickSlot(page, slotIdx, beltAssignItemId);
    sfx.equipGear();
    const pName = page === 2 ? 'ATMA' : `S${page + 1}`;
    if (item) engine.addLog(`${engine.getItemDisplayName(item)} → Kemer ${pName} Slot ${slotIdx + 1} atandı.`, 'good');
    setBeltAssignMode(null);
    syncHUD();
    return;
  }
  const id = engine.getActiveQuickSlots()[slotIdx];
  if (id === null) {
    assignTargetBeltSlot = { page: engine.state.hero.activeQuickPage, slot: slotIdx };
    openBag(true);
    return;
  }
  // Tab 3 (page === 2) is the dedicated ATMA (Throw) bar — EVERYTHING placed here opens Throw mode!
  if (engine.state.hero.activeQuickPage === 2) {
    setThrowMode(id);
    renderGroundPickupButton();
    return;
  }
  useQuickSlotItem(id);
}

for (let i = 0; i < 4; i++) {
  qSlotBtns[i].addEventListener('click', () => handleQuickSlotClick(i as 0 | 1 | 2 | 3));
}

stairsBtn.addEventListener('click', () => triggerDescendWithFade());
forgeBtn.addEventListener('click', () => {
  if (engine.isAdjacentToActiveForge()) openFloorForgeModal();
  else if (engine.isAdjacentToActiveArmory()) openFloorArmoryModal();
});

btnRestart.addEventListener('click', () => {
  startFreshMode(engine.state.sandbox?.isTestMode ? 'test' : 'dungeon', 1);
});

// Keyboard support (including Shift-hold Speed-Step & G pickup!)
window.addEventListener('keyup', (e) => {
  if (e.key === 'Shift') {
    shiftHeld = false;
    updateSpeedButtonVisual();
  }
});

window.addEventListener('blur', () => {
  shiftHeld = false;
  updateSpeedButtonVisual();
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Shift') {
    shiftHeld = true;
    updateSpeedButtonVisual();
    return;
  }
  if (isTransitioning || renderer.isAnimatingCombat()) return;
  if (!engine.state.alive) {
    if (e.key === 'Enter' || e.key === ' ') {
      startFreshMode(engine.state.sandbox?.isTestMode ? 'test' : 'dungeon', 1);
    }
    return;
  }
  if (e.key === 'Escape') {
    if (rangedAimWeaponId !== null || spellAimItemId !== null) {
      clearRangedLock();
      renderQuickBelt();
      return;
    }
    if (throwingItemId !== null) {
      setThrowMode(null);
      renderGroundPickupButton();
      return;
    }
    if (beltAssignItemId !== null) {
      setBeltAssignMode(null);
      renderGroundPickupButton();
      return;
    }
    if (statInfoOverlay.classList.contains('show')) {
      statInfoOverlay.classList.remove('show');
    } else if (forgeOverlay.classList.contains('show')) {
      forgeOverlay.classList.remove('show');
    } else if (itemPopupOverlay.classList.contains('show')) {
      closeItemPopup();
    } else if (slotPickerOverlay.classList.contains('show')) {
      closeSlotPicker();
    } else if (hasOpenModal()) {
      closeBagOverlay();
      testOverlay.classList.remove('show');
      statsOverlay.classList.remove('show');
      journalOverlay.classList.remove('show');
      menuOverlay.classList.remove('show');
    }
    return;
  }
  if (hasOpenModal()) return;

  if (e.key === 'Tab') {
    e.preventDefault();
    engine.cycleQuickPage();
    renderQuickBelt();
    return;
  }
  if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
    handleQuickSlotClick((Number(e.key) - 1) as 0 | 1 | 2 | 3);
    return;
  }

  // Any other key cancels belt assign mode cleanly
  if (beltAssignItemId !== null) {
    setBeltAssignMode(null);
    renderGroundPickupButton();
    return;
  }

  const h = engine.state.hero;
  const moveMap: Record<string, [number, number]> = {
    ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
    ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
    ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
    ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
    q: [-1, -1], Q: [-1, -1], e: [1, -1], E: [1, -1],
    z: [-1, 1], Z: [-1, 1], c: [1, 1], C: [1, 1],
  };
  if (moveMap[e.key]) {
    e.preventDefault();
    cancelWalk();
    const [dx, dy] = moveMap[e.key];
    const wantSpeed = (e.shiftKey || speedArmed) && h.speed > 0;
    executeStep(h.x + dx, h.y + dy, wantSpeed);
  } else if (e.key === ' ' || e.key === '.') {
    e.preventDefault();
    cancelWalk();
    engine.waitTurn();
    flushEventsAndSyncUI();
  } else if (e.key === 'f' || e.key === 'F') {
    cancelWalk();
    engine.searchArea();
    flushEventsAndSyncUI();
  } else if (e.key === 'g' || e.key === 'G') {
    if (engine.pickupTopGroundItem()) flushEventsAndSyncUI();
  } else if (e.key === 'i' || e.key === 'I') {
    openBag();
  } else if (e.key === 'p' || e.key === 'P') {
    openStats();
  } else if (e.key === 't' || e.key === 'T') {
    openTestPanel();
  } else if (e.key === 'Enter') {
    const cur = engine.getTile(h.x, h.y);
    if (cur === Tile.StairsDown) triggerDescendWithFade();
    else if (engine.isAdjacentToActiveForge()) {
      openFloorForgeModal();
    } else if (engine.isAdjacentToActiveArmory()) {
      openFloorArmoryModal();
    } else if (engine.getGroundItemsAtHero().length > 0) {
      if (engine.pickupTopGroundItem()) flushEventsAndSyncUI();
    }
  }
});

window.addEventListener('resize', () => renderer.resize());

syncHUD();
let simTime = 0;
let lastNow = performance.now();

function loop(now: number): void {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  simTime += dt;

  if ((walkQueue.length > 0 || pendingInteractTarget !== null) && engine.state.alive && !isTransitioning && !renderer.isAnimatingCombat()) {
    walkTimer += dt;
    if (walkTimer >= 0.125) {
      walkTimer = 0;
      if (walkQueue.length > 0) {
        const next = walkQueue.shift()!;
        renderer.previewPath = [...walkQueue];
        const res = executeStep(next.x, next.y, false);
        if (!res.acted || res.stopAutoWalk) {
          cancelWalk();
        }
      } else if (pendingInteractTarget !== null) {
        const target = pendingInteractTarget;
        pendingInteractTarget = null;
        renderer.previewPath = [];
        const h = engine.state.hero;
        if (Math.max(Math.abs(target.x - h.x), Math.abs(target.y - h.y)) <= 1) {
          executeStep(target.x, target.y, false);
        }
      }
    }
  }

  renderer.render(engine.state, simTime, dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
