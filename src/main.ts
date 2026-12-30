import { sfx } from './audio/sfx';
import { itemPushPct, BOOK_TIER_LABELS, computeWeaponGrip, CURSE_INFO, isEquippableCurseable, POTION_EFFECT_INFO, SCROLL_EFFECT_INFO, STARTER_OPTIONS, StarterOptionSpec } from './core/dungeon';
import { Point } from './core/fov';
import { MILESTONES, StatKey } from './core/milestones';
import { TraitId, TRAITS, traitsDue } from './core/traits';
import { drawTraitIcon, FAMILY_COLOR } from './render/traitfx';
import { drawTraitScene, SCENE_H, SCENE_W } from './render/traitscenes';
import { drawRubble } from './render/escapefx';
import { canEquipInSlot, canReinforceArmor, canSharpenWeapon, canUpgradeTrinket, GameEngine, getItemRole, getStatWeaponBonus, getWeaponScaleKind, isMeltableArmor, MAX_ENCHANT, MAX_MELTED_POWER, MELT_POWER_PER_PROT } from './core/game';
import { getItemMaterialSpec, getMaterialSlotBg, getQualityLabel, getRobeElementSlotBg, isRobeSetVisual, MATERIAL_TIERS } from './core/materials';
import { getFloorStone } from './core/biomes';
import { DamageKind, FAMILIES, getDominationRestriction, KIND_RULES, KIND_SPECS } from './core/bestiary';
import { getBiome } from './core/biomes';
import { getRegionInfo, ROOM_REGISTRY } from './core/rooms';
import { WEAPON_OILS } from './core/oils';
import { WEAPON_SKILL_CATALOG, WEAPON_SKILL_IDS } from './core/weaponSkills';
import { CLANS } from './core/clans';
import { CALM, drawClanEmblem, drawClanFigure, drawClanScene } from './render/clanfx';
import { drawCoatBasin } from './render/coatfx';
import { hasSavedGame, loadRecords, saveGame, setTutorial, tutorialMode } from './core/save';
import { ALL_ENEMY_KINDS } from './core/testArena';
import { ClanId, GameEvent,
  AdjustableStatKey,
  INFO_MARK,
  Enemy,
  EquipSlotKey,
  GameMode,
  Item,
  ItemQuality,
  LearnedSpell,
  LearnedWeaponSkill,
  MagicElement,
  PhysDamageType,
  QuickBeltPageIndex,
  StarterChoice,
  VisualStyleId,
  Tile,
  WeaponTraitId,
} from './core/types';
import {
  drawBiomeDescentScene,
  drawHeroModular,
  drawHudIcon,
  drawItemIcon,
  drawMerchantCraft,
  drawMonsterCraft,
  drawSlotPlaceholder,
  drawSpellIcon,
  drawTitleGateScene,
  drawWeaponMasterCraft,
  drawWeaponSkillIcon,
  HudIconKind,
  setSessionPotionShapes,
  SlotPlaceholderKind,
} from './render/art';
import { lateStill } from './render/lateMonsters';
import { RARES } from './core/rares';
import { HybridDungeonRenderer } from './render/renderer';
import { GOLEM_STEP_DUR } from './render/golem';
import { toneHex } from './render/tone';
import { DIFFICULTY } from './core/balance';
import { RULE_INFO } from './core/links';
import { RUNE_NAMES } from './core/trials';
import { drawRuneStone, drawTrialMarker } from './render/trialfx';
import { drawSmelterScene } from './render/biomefx';
import { damageIcon, loreProgress, portrait, renderBestiary, weakTo } from './ui/bestiary';
import { foodIcon, renderCook } from './ui/cook';
import { renderHandbook } from './ui/handbook';
import { ingredientOf, IngredientId, MEAL_LAST, mealLines, mealOf, MEALS } from './core/cooking';
import { KIND_LORE } from './core/lore';
import { drawFloatIcon } from './render/floatfx';
import { getStatusChips } from './ui/statusChips';
import { equippedLoad, renderStatsHtml } from './ui/statsSheet';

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
  ['icoBagViewBag', 'bag', 56],
  ['icoBagViewSpells', 'spellbook', 56],
  ['icoSandbox', 'sandbox', 48],
  ['icoBestiary', 'bestiary', 48],
  ['icoMap', 'map', 48],
  ['icoMenu', 'menu', 48],
];
for (const [id, kind, sz] of staticIcons) {
  const cv = document.getElementById(id) as HTMLCanvasElement;
  drawHudIcon(cv.getContext('2d')!, kind, sz);
}
const icoGoldBag = document.getElementById('icoGoldBag') as HTMLCanvasElement;
drawItemIcon(icoGoldBag.getContext('2d')!, 'gold', 40);

// Draw crisp miniature icons inside the Map Legend
function drawMiniAnvilIcon(ctx: CanvasRenderingContext2D, x: number, y: number, sz: number): void {
  ctx.save();
  ctx.translate(x, y);
  const s = sz / 24;
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(255, 138, 61, 0.28)';
  ctx.beginPath(); ctx.arc(12, 13, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#475063';
  ctx.strokeStyle = '#090b12';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(2, 9); ctx.lineTo(7, 7.5); ctx.lineTo(20.5, 7.5); ctx.lineTo(21.5, 11);
  ctx.lineTo(17, 12.5); ctx.lineTo(16.5, 16.5); ctx.lineTo(19.5, 19); ctx.lineTo(19.5, 20.5);
  ctx.lineTo(5.5, 20.5); ctx.lineTo(5.5, 19); ctx.lineTo(8.5, 16.5); ctx.lineTo(8, 12.5);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff9c47';
  ctx.fillRect(8, 8.2, 11.5, 2.2);
  ctx.restore();
}

function drawMiniBenchIcon(ctx: CanvasRenderingContext2D, x: number, y: number, sz: number): void {
  ctx.save();
  ctx.translate(x, y);
  const s = sz / 24;
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(107, 228, 255, 0.25)';
  ctx.beginPath(); ctx.arc(12, 12, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3d5878';
  ctx.strokeStyle = '#090b12';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(12, 3); ctx.lineTo(20, 6.5); ctx.lineTo(19, 14); ctx.quadraticCurveTo(16, 19, 12, 21);
  ctx.quadraticCurveTo(8, 19, 5, 14); ctx.lineTo(4, 6.5); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#8ef0ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(12, 6); ctx.lineTo(12, 18); ctx.moveTo(7.5, 11); ctx.lineTo(16.5, 11); ctx.stroke();
  ctx.restore();
}

function drawMiniTrapIcon(ctx: CanvasRenderingContext2D, x: number, y: number, sz: number): void {
  ctx.save();
  ctx.translate(x, y);
  const s = sz / 24;
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(255, 62, 98, 0.28)';
  ctx.beginPath(); ctx.arc(12, 12, 10, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ff5475';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(6, 6); ctx.lineTo(18, 18);
  ctx.moveTo(18, 6); ctx.lineTo(6, 18);
  ctx.stroke();
  ctx.fillStyle = '#ffd1dc';
  ctx.beginPath(); ctx.arc(12, 12, 2.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

{
  const cStairs = (document.getElementById('icoMapLegStairs') as HTMLCanvasElement | null)?.getContext('2d');
  if (cStairs) drawHudIcon(cStairs, 'stairs', 32);
  const cChest = (document.getElementById('icoMapLegChest') as HTMLCanvasElement | null)?.getContext('2d');
  if (cChest) drawItemIcon(cChest, 'chest', 32);
  const cMerch = (document.getElementById('icoMapLegMerch') as HTMLCanvasElement | null)?.getContext('2d');
  if (cMerch) {
    cMerch.save(); cMerch.scale(32 / 100, 32 / 100); drawMerchantCraft(cMerch, 0); cMerch.restore();
  }
  const cAnvil = (document.getElementById('icoMapLegAnvil') as HTMLCanvasElement | null)?.getContext('2d');
  if (cAnvil) drawMiniAnvilIcon(cAnvil, 2, 2, 28);
}

// HUD elements
const hudHeroCanvas = document.getElementById('hudHeroCanvas') as HTMLCanvasElement;
const hudHeroCtx = hudHeroCanvas.getContext('2d')!;
const btnHeroPortrait = document.getElementById('btnHeroPortrait')!;
const uiLevel = document.getElementById('uiLevel')!;
const uiHpBar = document.getElementById('uiHpBar') as HTMLElement;
const uiHpText = document.getElementById('uiHpText')!;
const uiMpBar = document.getElementById('uiMpBar') as HTMLElement;
const uiMpSealed = document.getElementById('uiMpSealed') as HTMLElement;
const uiMpText = document.getElementById('uiMpText')!;
const uiFoodBar = document.getElementById('uiFoodBar')!;
const uiXpBar = document.getElementById('uiXpBar') as HTMLElement;
const uiStatusBadges = document.getElementById('uiStatusBadges')!;
const uiFloatingLog = document.getElementById('uiFloatingLog')!;
const stairsBtn = document.getElementById('stairsBtn')!;
const forgeBtn = document.getElementById('forgeBtn')!;
const merchantBtn = document.getElementById('merchantBtn')!;
const masterBtn = document.getElementById('masterBtn')!;
const escapeBtn = document.getElementById('escapeBtn')!;
/** Dokunulan sütun: kovalanmıyorken de devirme düğmesi çıkar */
let touchedPillar: Point | null = null;
const tipToast = document.getElementById('tipToast')!;
const merchantOverlay = document.getElementById('merchantOverlay')!;
const merchantSub = document.getElementById('merchantSub')!;
const uiMerchantGold = document.getElementById('uiMerchantGold')!;
const merchantList = document.getElementById('merchantList')!;
const btnCloseMerchant = document.getElementById('btnCloseMerchant')!;
const masterOverlay = document.getElementById('masterOverlay')!;
const masterSub = document.getElementById('masterSub')!;
const masterBody = document.getElementById('masterBody')!;
const clanOverlay = document.getElementById('clanOverlay')!;
const traitOverlay = document.getElementById('traitOverlay')!;
const smelterOverlay = document.getElementById('smelterOverlay')!;
const btnCloseMaster = document.getElementById('btnCloseMaster')!;
const devMenuOverlay = document.getElementById('devMenuOverlay')!;
const btnOpenDevMenu = document.getElementById('btnOpenDevMenu')!;
const btnCloseDevMenu = document.getElementById('btnCloseDevMenu')!;
const btnTitleSettings = document.getElementById('btnTitleSettings')!;
const titleGateCanvas = document.getElementById('titleGateCanvas') as HTMLCanvasElement;
const titleGateCtx = titleGateCanvas.getContext('2d')!;
const volSfx = document.getElementById('volSfx') as HTMLInputElement;
const volAmb = document.getElementById('volAmb') as HTMLInputElement;
const volMusic = document.getElementById('volMusic') as HTMLInputElement;
const volSfxPct = document.getElementById('volSfxPct')!;
const volAmbPct = document.getElementById('volAmbPct')!;
const volMusicPct = document.getElementById('volMusicPct')!;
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
const btnBagCleanseHero = document.getElementById('btnBagCleanseHero')!;
const uiBagGold = document.getElementById('uiBagGold')!;
const bagEquipStack = document.getElementById('bagEquipStack')!;
const bagTabsEl = document.getElementById('bagTabs')!;
const equipRowMain = document.getElementById('equipRowMain')!;
const equipRowSpecial = document.getElementById('equipRowSpecial')!;
const bagDropZone = document.getElementById('bagDropZone')!;
const bagGrid = document.getElementById('bagGrid')!;
const btnBagViewBag = document.getElementById('btnBagViewBag')!;
const btnBagViewSpells = document.getElementById('btnBagViewSpells')!;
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
const chestOverlay = document.getElementById('chestOverlay')!;
const chestTitle = document.getElementById('chestTitle')!;
const chestList = document.getElementById('chestList')!;
const btnTakeChest = document.getElementById('btnTakeChest')!;
const btnLeaveChest = document.getElementById('btnLeaveChest')!;
const chestSub = document.getElementById('chestSub')!;
const forgeTitle = document.getElementById('forgeTitle')!;
const forgeSub = document.getElementById('forgeSub')!;
const forgeList = document.getElementById('forgeList')!;
const forgeNote = document.getElementById('forgeNote')!;

// Test Panel & Mode Switcher UI
const btnTestPanel = document.getElementById('btnTestPanel')!;
const btnModeSwitch = document.getElementById('btnModeSwitch')!;
const uiModeLabel = document.getElementById('uiModeLabel')!;
const modePopover = document.getElementById('modePopover')!;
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

const enemyInfoOverlay = document.getElementById('enemyInfoOverlay')!;
const enemyInfoCanvas = document.getElementById('enemyInfoCanvas') as HTMLCanvasElement;
const enemyInfoName = document.getElementById('enemyInfoName')!;
const enemyInfoFamily = document.getElementById('enemyInfoFamily')!;
const enemyInfoStats = document.getElementById('enemyInfoStats')!;
const enemyInfoHint = document.getElementById('enemyInfoHint')!;
const enemyInfoAffGrid = document.getElementById('enemyInfoAffGrid')!;

// Map, Starter Picker, Journal, Menu, Title & Exit screens
const btnMap = document.getElementById('btnMap')!;
const mapOverlay = document.getElementById('mapOverlay')!;
const mapTitle = document.getElementById('mapTitle')!;
const mapSub = document.getElementById('mapSub')!;
const mapCanvas = document.getElementById('mapCanvas') as HTMLCanvasElement;
const mapCtx = mapCanvas.getContext('2d')!;
const btnCloseMap = document.getElementById('btnCloseMap')!;

const starterPickerOverlay = document.getElementById('starterPickerOverlay')!;
const starterList = document.getElementById('starterList')!;
const btnCancelStarter = document.getElementById('btnCancelStarter')!;
const btnConfirmStarter = document.getElementById('btnConfirmStarter')!;

const btnMenuJournal = document.getElementById('btnMenuJournal')!;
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
const btnNewDummyFromTitle = document.getElementById('btnNewDummyFromTitle')!;
const btnNewTestFromTitle = document.getElementById('btnNewTestFromTitle')!;
const btnNewRunFromTitle = document.getElementById('btnNewRunFromTitle')!;

const exitScreen = document.getElementById('exitScreen')!;
const btnReopenGame = document.getElementById('btnReopenGame')!;

// Death, Victory & Floor transition UI
const deathOverlay = document.getElementById('deathOverlay')!;
const uiDeathCause = document.getElementById('uiDeathCause')!;
const dsDepth = document.getElementById('dsDepth')!;
const dsBestHit = document.getElementById('dsBestHit')!;
const dsBestItem = document.getElementById('dsBestItem')!;
const dsKills = document.getElementById('dsKills')!;
const dsGoldTurn = document.getElementById('dsGoldTurn')!;
const btnRestart = document.getElementById('btnRestart')!;
const btnDeathMainMenu = document.getElementById('btnDeathMainMenu')!;
const victoryOverlay = document.getElementById('victoryOverlay')!;
const uiVictorySub = document.getElementById('uiVictorySub')!;
const vsBestHit = document.getElementById('vsBestHit')!;
const vsBestItem = document.getElementById('vsBestItem')!;
const vsKills = document.getElementById('vsKills')!;
const vsGoldTurn = document.getElementById('vsGoldTurn')!;
const btnVictoryRestart = document.getElementById('btnVictoryRestart')!;
const btnVictoryMainMenu = document.getElementById('btnVictoryMainMenu')!;
const floorFade = document.getElementById('floorFade')!;
const floorFadeArt = document.getElementById('floorFadeArt') as HTMLCanvasElement;
const floorFadeTitle = document.getElementById('floorFadeTitle')!;
const floorFadeSub = document.getElementById('floorFadeSub')!;

let walkQueue: Point[] = [];
let walkTimer = 0;
let isTransitioning = false;

// Speed-step state (mobile toggle + Shift hold on PC)
let speedArmed = false;
let shiftHeld = false;
/** Hız Adımı koşusu: sıradaki kareler tur harcamadan geçilir */
const DASH_STEP = 0.085;
let dashRun = false;
/** Shift ile basılı tutulan yön tuşu */
let dashKey: { code: string; dx: number; dy: number; wait: number } | null = null;
let dashSeen = '';

// Direct Blinking Quick-Belt Assignment Mode! (null = inactive)
let beltAssignItemId: number | null = null;
// Direct Empty-Belt-Slot -> Pick-From-Bag Assignment Mode!
let assignTargetBeltSlot: { page: QuickBeltPageIndex; slot: 0 | 1 | 2 | 3 } | null = null;
// Map Throw-Target Mode!
let throwingItemId: number | null = null;

// Quick-Belt Ranged Weapon & Spellbook Free-Aim & Auto-Target Lock!
let rangedAimWeaponId: number | null = null;
let spellAimItemId: number | null = null;
let weaponSkillAimId: number | null = null;
let galePushOrigin: Point | null = null;
let lockedWeaponId: number | null = null;
let lockedEnemyId: number | null = null;
let castTickTimer = 0;
let spellBeltCycleSlot = 0;

const ELEMENT_META: Record<MagicElement, { label: string; color: string }> = {
  fire:  { label: 'Ateş', color: '#ff8a3d' },
  water: { label: 'Su / Buz', color: '#6be4ff' },
  earth: { label: 'Toprak', color: '#d4a359' },
  air:   { label: 'Hava', color: '#8ef5d4' },
  electric: { label: 'Elektrik', color: '#5ee6ff' },
  light: { label: 'Aydınlık', color: '#ffe885' },
  dark:  { label: 'Karanlık', color: '#c796ff' },
};

function clearRangedLock(): void {
  rangedAimWeaponId = null;
  spellAimItemId = null;
  weaponSkillAimId = null;
  galePushOrigin = null;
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
type BagViewMode = 'bag' | 'spells';
type BagTargetMode = null | { kind: 'identify' | 'upgrade_trinket' | 'remove_curse' | 'transmute'; scrollId: number; label: string; mustConsume?: boolean };
let activeBagTab: BagTab = 'all';
let bagViewMode: BagViewMode = 'bag';
let bagTargetMode: BagTargetMode = null;

const CURSED_SLOT_BG = 'linear-gradient(180deg, #47111e 0%, #24080f 100%)';

function getItemSlotBackground(item: Item): string {
  if (engine.isItemKnownCursed(item)) return CURSED_SLOT_BG;
  if (item.material) return getMaterialSlotBg(item.material, item.quality ?? -1);
  if (isRobeSetVisual(item.visual) && item.bonusElement) return getRobeElementSlotBg(item.bonusElement);
  return '';
}
let popupItemId: number | null = null;
let popupPreferredSlot: EquipSlotKey | undefined = undefined;

interface ForgeContext {
  mode: 'weapon' | 'armor' | 'trinket' | 'identify';
  whetstoneId?: number;
  armorKitId?: number;
  scrollId?: number;
  useFloorForge?: boolean;
  useFloorArmory?: boolean;
  label: string;
}
let activeForgeCtx: ForgeContext | null = null;

const WEAPON_TRAIT_LABELS: Record<Exclude<WeaponTraitId, 'knockback'>, string> = {
  cleave: 'Savurma: vurduğunda bitişik düşmanlara da hasar verir',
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
  str: ['Güç', 'Her puan <strong>+5 can</strong> ve <strong>+2 yük</strong> verir.<br>Kılıç, balta, topuz ve yumruk Güç ile güçlenir.'],
  agi: ['Çeviklik', 'Her puan <strong>+%3 kaçınma</strong>, her 3 puan <strong>+1 hız</strong> verir.<br>Hançer, mızrak ve yay Çeviklik ile güçlenir, puan başına <strong>+%2 kritik şansı</strong> kazanır.'],
  int: ['Zeka', 'Her puan <strong>+%8 büyü gücü</strong>, <strong>+5 mana</strong> ve <strong>+%5 büyü koruması</strong> verir.<br>Büyü kitapları belli bir Zeka ister. Asalar Zeka ile güçlenir.'],
  hp: ['Can', 'Biterse ölürsün. Tokken ve yanında düşman yokken 10 turda 1 yenilenir.'],
  mp: ['Mana', 'Büyüler ve silah becerileri harcar. Tokken 4 turda 1 yenilenir.<br>Dostların yaşadıkça mananın bir kısmını mühürler.'],
  level: ['Seviye', 'Canavar yendikçe dolar. Her seviye <strong>+4 can</strong> ve <strong>1 özellik puanı</strong> verir.'],
  speed: ['Hız', 'Hız Adımı bir puan harcar: yürürsün ama düşmanlar tur kazanmaz ve adımın sessizdir.<br>6 turda 1 yenilenir. Yükün sınırı aşarsa kapanır.'],
  bag: ['Çanta', 'Takmadığın eşyaların sayısı. Çantadakiler yük yapmaz.'],
  gold: ['Altın', 'Gezgin Tüccar\'da harcanır. Tüccara eşya da satabilirsin.'],
  dmg: ['Hasar', 'Silahının hasarı ile özelliklerinden gelen payın toplamı.<br>Ağır silahlar Güç, hafif silahlar Çeviklik, asalar Zeka ister.'],
  def: ['Koruma', 'Gelen her fiziksel vuruştan bu kadar hasar eksiltir.'],
  crit: ['Kritik', 'Kritik vuruş en az <strong>%50</strong> fazla vurur.<br>Seni görmeyen ya da suda ve buzda duran düşmana vuruşun her zaman kritiktir.'],
  evade: ['Kaçınma', 'Fiziksel vuruştan tamamen kurtulma şansı. En çok %95.'],
  prot: ['Büyü koruması', 'Gelen büyüyü tamamen durdurma şansı. En çok %95.'],
  mag: ['Büyü gücü', 'Büyülerinin hasarını ve düşmanı tutma şansını artırır.'],
  weight: ['Yük', 'Üstüne taktığın eşyaların toplam ağırlığı. Çantadakiler sayılmaz.<br>Sınırın <strong>6 + Güç × 2</strong>. Sınırı aşacak eşya takılmaz.'],
  noise: ['Gürültü', 'Adımını kaç kare öteden duyarlar. Suda 1 artar, çimende 1 azalır. 0 kare tamamen sessizdir.'],
  sight: ['Görüş', 'Karanlıkta kaç kare uzağı gördüğün.'],
  hunger: ['Tokluk', '30\'un altında can ve mana yenilenmez. 0\'da açlık canını yer.'],
  el_dark: ['Karanlık direnci', 'Karanlık büyülerden aldığın hasarı bu kadar azaltır.'],
  el_light: ['Aydınlık direnci', 'Aydınlık büyülerden aldığın hasarı bu kadar azaltır.'],
  el_fire: ['Ateş direnci', 'Ateşten, yanmadan ve lavdan aldığın hasarı bu kadar azaltır.'],
  el_water: ['Su direnci', 'Su ve buzdan aldığın hasarı bu kadar azaltır.'],
  el_earth: ['Toprak direnci', 'Toprak büyülerinden aldığın hasarı bu kadar azaltır.'],
  el_air: ['Hava direnci', 'Hava büyülerinden aldığın hasarı bu kadar azaltır.'],
  el_electric: ['Elektrik direnci', 'Elektrikten aldığın hasarı bu kadar azaltır.'],
};

function getLocationLabel(): string {
  const mode = engine.getGameMode();
  if (mode === 'dummy') return 'Kukla Odası';
  if (mode === 'test') return 'Test Odası';
  return `Kat ${engine.state.floor.depth}`;
}

function syncModeSwitcherUI(): void {
  const mode = engine.getGameMode();
  const isSandbox = mode !== 'dungeon';
  uiModeLabel.textContent = mode === 'dummy' ? 'Kukla Odası' : mode === 'test' ? 'Test Odası' : 'Standart Oyun';
  btnModeSwitch.classList.toggle('mode-test', mode === 'test');
  btnModeSwitch.classList.toggle('mode-dungeon', mode === 'dungeon');
  // 7.3 Hide developer mode switcher & test panel controls completely during standard play!
  const modeWrap = btnModeSwitch.closest('.mode-switch-wrap') as HTMLElement | null;
  if (modeWrap) modeWrap.style.display = isSandbox ? '' : 'none';
  modePopover.querySelectorAll<HTMLButtonElement>('.mode-opt').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
}

const bestiaryOverlay = document.getElementById('bestiaryOverlay')!;
const cookOverlay = document.getElementById('cookOverlay')!;

function hasOpenModal(): boolean {
  return (
    bagOverlay.classList.contains('show') ||
    slotPickerOverlay.classList.contains('show') ||
    itemPopupOverlay.classList.contains('show') ||
    forgeOverlay.classList.contains('show') ||
    merchantOverlay.classList.contains('show') ||
    masterOverlay.classList.contains('show') ||
    clanOverlay.classList.contains('show') ||
    traitOverlay.classList.contains('show') ||
    smelterOverlay.classList.contains('show') ||
    chestOverlay.classList.contains('show') ||
    enemyInfoOverlay.classList.contains('show') ||
    mapOverlay.classList.contains('show') ||
    starterPickerOverlay.classList.contains('show') ||
    tutorialOverlay.classList.contains('show') ||
    devMenuOverlay.classList.contains('show') ||
    victoryOverlay.classList.contains('show') ||
    testOverlay.classList.contains('show') ||
    statsOverlay.classList.contains('show') ||
    statInfoOverlay.classList.contains('show') ||
    journalOverlay.classList.contains('show') ||
    menuOverlay.classList.contains('show') ||
    document.getElementById('handbookOverlay')!.classList.contains('show') ||
    bestiaryOverlay.classList.contains('show') ||
    cookOverlay.classList.contains('show') ||
    mainMenuScreen.classList.contains('show') ||
    exitScreen.classList.contains('show')
  );
}

let pendingInteractTarget: Point | null = null;

function cancelWalk(): void {
  walkQueue = [];
  dashRun = false;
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
    const sp = engine.getLearnedSpellById(itemId);
    const lbl = it ? engine.getItemDisplayName(it) : sp ? sp.name : 'Eşya';
    beltAssignBanner.textContent = `${lbl} → Kemer slotu seç · İptal için haritaya dokun`;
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
    renderer.aimPreview = { range: it ? engine.getThrowRange(it) : 7, color: '#f2be54', allowSelf: it?.kind === 'potion' };
  } else if (rangedAimWeaponId === null && spellAimItemId === null) {
    renderer.aimPreview = null;
  }
  throwBanner.classList.toggle('show', active);
}

function isSpeedStepReady(): boolean {
  return (speedArmed || shiftHeld) && engine.state.hero.speed > 0 && !engine.getHeroStats().encumbered;
}

/** Koşu bu adımda kesilmeli mi: yaralandın, savruldun ya da yeni bir düşman gördün */
function dashStep(x: number, y: number): boolean {
  const h = engine.state.hero, hp = h.hp;
  const foes = () => engine.state.enemies.filter((q) => q.hp > 0 && engine.isVisible(q.x, q.y)).map((q) => q.id), known = foes();
  if (engine.state.enemies.some((q) => q.hp > 0 && q.x === x && q.y === y && engine.isVisible(x, y))) return false;
  const res = executeStep(x, y, true);
  return res.acted && h.x === x && h.y === y && h.hp >= hp && engine.state.alive && foes().every((id) => known.includes(id));
}

/** Shift basılıyken nereye varabileceğini yerde gösterir */
function updateDashCue(): void {
  const h = engine.state.hero;
  const on = isSpeedStepReady() && engine.state.alive && !isTransitioning && !hasOpenModal() && !dashRun && walkQueue.length === 0 && !engine.isHeroCasting()
    && throwingItemId === null && rangedAimWeaponId === null && spellAimItemId === null && weaponSkillAimId === null
    && h.frozenTurns <= 0 && (h.stunTurns ?? 0) <= 0 && (h.rootTurns ?? 0) <= 0 && (h.confusedTurns ?? 0) <= 0;
  if (!on) {
    if (dashSeen) renderer.dashCue.set(null);
    dashSeen = '';
    return;
  }
  const at = renderer.hoverTile, key = [engine.state.turn, h.x, h.y, h.speed, at?.x, at?.y].join();
  if (key === dashSeen) return;
  dashSeen = key;
  const cells = engine.dashReach();
  const path = at && (at.x !== h.x || at.y !== h.y) ? engine.dashPath(at.x, at.y, cells).path : [];
  renderer.dashCue.set({ cells, path, speed: h.speed });
}

function updateSpeedButtonVisual(): void {
  const sp = engine.state.hero.speed;
  const locked = engine.getHeroStats().encumbered;
  uiSpeedCnt.textContent = locked ? '✕' : String(sp);
  btnSpeed.classList.toggle('speed-empty', sp <= 0 || locked);
  btnSpeed.classList.toggle('speed-armed', sp > 0 && !locked && (speedArmed || shiftHeld));
}

let tipHideTimer: number | null = null;
function showTipToast(msg: string): void {
  const colonIdx = msg.indexOf(':');
  tipToast.innerHTML = colonIdx > 0
    ? `<strong>${msg.slice(0, colonIdx + 1)}</strong>${msg.slice(colonIdx + 1)}`
    : msg;
  // Patron çubuğu dar ekranda panelin altına iner; bilgi kartı onu örtmesin
  const boss = engine.state.enemies.some((q) => q.isBoss && q.hp > 0 && engine.isVisible(q.x, q.y));
  tipToast.style.top = renderer.topInset && boss ? `${renderer.topInset + 52}px` : '';
  tipToast.classList.add('show');
  if (tipHideTimer !== null) window.clearTimeout(tipHideTimer);
  tipHideTimer = window.setTimeout(() => {
    tipToast.classList.remove('show');
    tipHideTimer = null;
  }, Math.min(12000, 4000 + msg.length * 60));
}
function hideTipToast(): void {
  tipToast.classList.remove('show');
  if (tipHideTimer !== null) { window.clearTimeout(tipHideTimer); tipHideTimer = null; }
}
tipToast.addEventListener('click', hideTipToast);

/** Tanınan canavar ya da yeni tarif: kısa bir bildirim, sırayla. Dokunuşları geçirir. */
const loreToast = document.getElementById('loreToast')!;
const loreQueue: GameEvent[] = [];
let loreBusy = false;
function showNextLore(): void {
  const ev = loreQueue.shift();
  if (!ev) { loreBusy = false; return; }
  loreBusy = true;
  loreToast.innerHTML = '';
  const txt = document.createElement('div');
  if (ev.enemyKind) {
    loreToast.appendChild(portrait(ev.enemyKind, 112));
    txt.innerHTML = `<b>Artık ${KIND_LORE[ev.enemyKind]!.acc} tanıyorsun</b><span></span>`;
    const weak = weakTo(ev.enemyKind).slice(0, 5);
    txt.lastElementChild!.append(weak.length ? 'Zayıf' : 'Günlüğüne yazıldı', ...weak.map((d) => damageIcon(d, 40)));
  } else if (ev.mealId) {
    const m = MEALS[ev.mealId];
    loreToast.appendChild(foodIcon(m.visual, 112));
    txt.innerHTML = `<b>Yeni tarif: ${m.name}</b><span>${mealLines(m).join(' · ')}</span>`;
  }
  loreToast.appendChild(txt);
  loreToast.classList.remove('show');
  void loreToast.offsetWidth;
  loreToast.classList.add('show');
  sfx.loreFound();
  window.setTimeout(() => {
    loreToast.classList.remove('show');
    window.setTimeout(showNextLore, 420);
  }, 3600);
}

/** Ortadaki patron çubuğu yan panellere değiyorsa onların altına iner. */
const hudLeft = document.querySelector<HTMLElement>('.hud-top-left'), hudRight = document.querySelector<HTMLElement>('.hud-top-right-wrap');
function placeTopBar(): void {
  const l = hudLeft?.getBoundingClientRect(), r = hudRight?.getBoundingClientRect(), box = document.getElementById('gameCanvas')?.getBoundingClientRect();
  if (!l?.width || !r?.width || !box?.width) return;
  const half = Math.min(280, box.width - 44) / 2 + 12, mid = box.left + box.width / 2;
  renderer.topInset = l.right > mid - half || r.left < mid + half ? Math.max(0, Math.round(Math.max(l.bottom, r.bottom) - box.top) - 4) : 0;
}

function flushEventsAndSyncUI(): void {
  placeTopBar();
  const evs = engine.consumeEvents();
  const hasCombatBeats = evs.some(
    (e) => e.type === 'hero_attack' || e.type === 'enemy_attack' || e.type === 'enemy_spell'
  );
  if (evs.length) {
    for (const ev of evs) {
      if (ev.type === 'tip' && ev.text && tutorialMode() !== 'off') showTipToast(ev.text);
      if (ev.type === 'trial_tablet' && ev.runes) showTablet(ev.runes);
      if (ev.type === 'cook_open') openCook();
      if (ev.type === 'lore') {
        loreQueue.push(ev);
        if (!loreBusy) { loreBusy = true; window.setTimeout(showNextLore, ev.mealId ? 1300 : 700); }
      }
    }
    if (evs.some((e) => e.type === 'levelup')) {
      btnHeroPortrait.classList.remove('levelup-pulse');
      void btnHeroPortrait.offsetWidth;
      btnHeroPortrait.classList.add('levelup-pulse');
      window.setTimeout(() => btnHeroPortrait.classList.remove('levelup-pulse'), 1150);
    }
    renderer.pushEvents(evs, engine.state, () => syncHUD());
  }
  if (engine.state.chestChoice) window.setTimeout(openChestChoice, evs.some((e) => e.type === 'clan_done') ? 1250 : evs.some((e) => e.type === 'chest') ? 620 : 60);
  if (!hasCombatBeats || engine.state.alive) {
    syncHUD();
  }
  if (engine.state.hero.falling && !isTransitioning) fallToNextFloor();
  if (evs.some((e) => e.type === 'levelup')) traitLater = false;
  queueTraitOffer(evs.some((e) => e.type === 'levelup') ? 1500 : 350);
}

/** Mana yetiyorsa mavi, Kan Bedeli ile candan ödenecekse sarı, hiç yetmiyorsa kırmızı */
function costColor(sp: Item | LearnedSpell): string {
  return engine.state.hero.mp >= engine.getSpellEffectiveMpCost(sp) ? '#6be4ff' : engine.canAffordSpell(sp) ? '#ffc46b' : '#ff6b86';
}
function costText(sp: Item | LearnedSpell): string {
  const cost = engine.getSpellEffectiveMpCost(sp), lack = cost - engine.state.hero.mp;
  return lack > 0 && engine.canAffordSpell(sp) ? `${cost} MP, ${lack} canından` : `${cost} MP`;
}

/** Kahramanın o anki görünüşü: seçim sahnelerinde oyuncunun kendisi oynar */
function heroGearNow(): ReturnType<typeof renderer.getHeroVisualGear> {
  return renderer.getHeroVisualGear(engine.state);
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
    headElement: head?.bonusElement,
    bodyQuality: body?.quality,
    bodyElement: body?.bonusElement,
    bootsQuality: boots?.quality,
    bootsElement: boots?.bonusElement,
    weaponQuality: weapon?.quality,
  }, 0, {
    facing: engine.state.hero.facing ?? 1,
    golemForm: !!engine.state.hero.golemForm,
    electricWeapon: (engine.state.hero.electricWeaponTurns ?? 0) > 0,
    radiantWeapon: engine.isHeroInLightZone(),
  });
  ctx.restore();
}

function renderQuickBelt(): void {
  const h = engine.state.hero;
  const activePage = h.activeQuickPage;
  const isThrowPage = activePage === 2;
  const qs = engine.getActiveQuickSlots();

  for (let p = 0; p < 3; p++) {
    const q = pageQuads[p];
    const hasAny = h.quickPages[p].some((id) => id !== null && (!!engine.getItemById(id) || !!engine.getLearnedSpellById(id) || !!engine.getLearnedWeaponSkillById(id)));
    q.classList.toggle('active', p === activePage);
    q.classList.toggle('has-items', hasAny && p !== activePage);
  }

  for (let i = 0; i < 4; i++) {
    const btn = qSlotBtns[i];
    const slotId = qs[i];
    const item = engine.getItemById(slotId);
    const learnedSpell = !item ? engine.getLearnedSpellById(slotId) : undefined;
    const learnedWeaponSkill = !item && !learnedSpell ? engine.getLearnedWeaponSkillById(slotId) : undefined;
    btn.innerHTML = `<span class="q-num">${i + 1}</span>`;
    btn.classList.toggle('assign-blink', beltAssignItemId !== null);
    btn.classList.toggle('throw-mode', isThrowPage && !learnedSpell && !learnedWeaponSkill);
    btn.classList.toggle(
      'target-locked',
      (!!learnedWeaponSkill && weaponSkillAimId === learnedWeaponSkill.id) ||
      (!!learnedSpell && (spellAimItemId === learnedSpell.id || (lockedWeaponId === learnedSpell.id && lockedEnemyId !== null))) ||
      (!isThrowPage && !!item && (
        rangedAimWeaponId === item.id ||
        spellAimItemId === item.id ||
        (lockedWeaponId === item.id && lockedEnemyId !== null)
      ))
    );

    if (learnedWeaponSkill) {
      btn.classList.remove('empty', 'cursed-slot');
      const matched = engine.getEquippedWeaponClass() === learnedWeaponSkill.weaponClass;
      btn.style.background = matched
        ? 'linear-gradient(180deg, #2d1f14 0%, #170f0a 100%)'
        : 'linear-gradient(180deg, #171922 0%, #0d0f16 100%)';
      const cv = document.createElement('canvas');
      cv.width = 68; cv.height = 68;
      drawWeaponSkillIcon(cv.getContext('2d')!, learnedWeaponSkill.skillId, 68);
      if (!matched) cv.style.opacity = '0.45';
      btn.appendChild(cv);
      const cdLeft = engine.getWeaponSkillCooldown(learnedWeaponSkill.skillId);
      const badge = document.createElement('span');
      badge.className = 'q-cnt';
      if (cdLeft > 0) {
        badge.style.color = '#ff7a92';
        badge.textContent = `${cdLeft}T`;
      } else {
        badge.style.color = matched && engine.state.hero.mp >= learnedWeaponSkill.mpCost ? '#ffe082' : '#ff6b86';
        badge.textContent = `${learnedWeaponSkill.mpCost}M`;
      }
      btn.appendChild(badge);
      continue;
    }

    if (learnedSpell) {
      btn.classList.remove('empty');
      btn.style.background = 'linear-gradient(180deg, #131c30 0%, #0b101d 100%)';
      const cv = document.createElement('canvas');
      cv.width = 68;
      cv.height = 68;
      drawSpellIcon(cv.getContext('2d')!, learnedSpell.spellId, learnedSpell.spellElement, 68);
      btn.appendChild(cv);
      const cdLeft = engine.getSpellCooldown(learnedSpell.spellId);
      const mpCost = engine.getSpellEffectiveMpCost(learnedSpell);
      const badge = document.createElement('span');
      badge.className = 'q-cnt';
      if (cdLeft > 0) {
        badge.style.color = '#ff7a92';
        badge.textContent = `${cdLeft}T`;
      } else {
        badge.style.color = costColor(learnedSpell);
        badge.textContent = `${mpCost}M`;
      }
      btn.appendChild(badge);
      continue;
    }

    if (!item) {
      btn.classList.add('empty');
      btn.classList.remove('cursed-slot');
      btn.style.background = '';
      continue;
    }
    btn.classList.remove('empty');
    btn.classList.toggle('cursed-slot', engine.isItemKnownCursed(item));
    btn.style.background = getItemSlotBackground(item);
    const cv = document.createElement('canvas');
    cv.width = 68;
    cv.height = 68;
    drawItemIcon(
      cv.getContext('2d')!, item.visual, 68, item.quality ?? -1,
      engine.getIdentifiedPotionEffect(item), item.bonusElement,
      item.bookTier ?? 1, engine.getIdentifiedScrollEffect(item)
    );
    btn.appendChild(cv);

    if (!engine.isItemIdentified(item)) {
      const ub = document.createElement('span');
      ub.className = 'unid-badge';
      ub.textContent = '?';
      btn.appendChild(ub);
    } else if (item.enchant && item.enchant > 0) {
      const eb = document.createElement('span');
      eb.className = 'enchant-badge';
      eb.textContent = `+${item.enchant}`;
      btn.appendChild(eb);
    }

    if (item.kind === 'artifact') {
      btn.appendChild(makeChargeBadge((item.charge ?? 0) >= (item.maxCharge ?? 1)));
    } else if (item.kind === 'spellbook') {
      const req = item.intReq ?? 1;
      const badge = document.createElement('span');
      badge.className = 'q-cnt';
      badge.style.color = item.isBlankBook ? '#98a6c4' : (engine.getHeroStats().int >= req ? '#8af2b8' : '#ff6b86');
      badge.textContent = item.isBlankBook ? 'BOŞ' : `Z${req}`;
      btn.appendChild(badge);
    } else if (item.qty && item.qty > 1) {
      const badge = document.createElement('span');
      badge.className = `q-cnt${item.kind === 'potion' || item.kind === 'scroll' ? ' top-right' : ''}`;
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
  btnGroundPickup.style.background = getItemSlotBackground(top);
  const ctx = icoGroundPickup.getContext('2d')!;
  ctx.clearRect(0, 0, 68, 68);
  drawItemIcon(
    ctx, top.visual, 68, top.quality ?? -1,
    engine.getIdentifiedPotionEffect(top), top.bonusElement,
    top.bookTier ?? 1, engine.getIdentifiedScrollEffect(top)
  );
  btnGroundPickup.querySelector('.enchant-badge')?.remove();
  if (engine.isItemIdentified(top) && top.enchant && top.enchant > 0) {
    const eb = document.createElement('span');
    eb.className = 'enchant-badge';
    eb.textContent = `+${top.enchant}`;
    btnGroundPickup.appendChild(eb);
  }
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

/** Kovalanırken yanındaki kapıyı kilitleme ya da sütunu devirme düğmesi */
function renderEscapeButton(busy: boolean): void {
  const moves = busy ? [] : engine.getEscapeMoves();
  const hunted = moves.length > 0 && engine.isHunted();
  const move = moves.find((m) => touchedPillar && m.x === touchedPillar.x && m.y === touchedPillar.y) ?? (hunted ? moves[0] : undefined);
  escapeBtn.classList.toggle('show', !!move);
  if (!move) { touchedPillar = null; return; }
  const key = engine.state.hero.inventory.filter((i) => i.kind === 'key').sort((a, b) => a.power - b.power)[0];
  escapeBtn.textContent = move.kind === 'pillar' ? 'Sütunu devir' : 'Kapıyı kilitle';
  if (move.kind === 'lock' && key) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 48;
    drawItemIcon(cv.getContext('2d')!, key.visual, 48);
    escapeBtn.prepend(cv);
  }
  escapeBtn.onclick = () => {
    if (!engine.state.alive || isTransitioning || renderer.isAnimatingCombat()) return;
    cancelWalk();
    if (move.kind === 'lock' ? engine.lockDoor(move.x, move.y) : engine.pushPillar(move.x, move.y)) flushEventsAndSyncUI();
  };
}

const cookChoice = new Set<IngredientId>();
function openCook(): void {
  if (!engine.getHeat()) return;
  cancelWalk();
  setBeltAssignMode(null);
  setThrowMode(null);
  const have = engine.getIngredients();
  cookChoice.clear();
  for (const k of Object.keys(have) as IngredientId[]) if (have[k]) cookChoice.add(k);
  renderCook(document.getElementById('cookBody')!, engine, cookChoice, () => {
    if (renderer.isAnimatingCombat() || !engine.cookMeal([...cookChoice])) return;
    cookOverlay.classList.remove('show');
    flushEventsAndSyncUI();
  });
  cookOverlay.classList.add('show');
}
cookOverlay.addEventListener('click', (e) => { if (e.target === cookOverlay) cookOverlay.classList.remove('show'); });

function openBestiary(): void {
  cancelWalk();
  document.getElementById('bestiarySub')!.textContent = loreProgress(engine.lore);
  bestiaryOverlay.classList.add('show');
  renderBestiary(document.getElementById('bestiaryPage')!, document.getElementById('bestiaryGrid')!, engine.lore);
  engine.readLore();
  syncHUD();
}
document.getElementById('btnBestiary')!.addEventListener('click', openBestiary);
bestiaryOverlay.addEventListener('click', (e) => { if (e.target === bestiaryOverlay) bestiaryOverlay.classList.remove('show'); });

function syncHUD(): void {
  const s = engine.state;
  const h = s.hero;
  document.getElementById('btnBestiary')!.classList.toggle('has-new', engine.lore.fresh.length > 0);

  const isSandbox = engine.getGameMode() !== 'dungeon';
  btnTestPanel.style.display = isSandbox ? '' : 'none';
  btnMenuTestPanel.style.display = isSandbox ? '' : 'none';

  drawModularPortraitOn(hudHeroCtx);
  uiLevel.textContent = String(h.level);
  btnHeroPortrait.classList.toggle('has-stat-points', h.statPoints > 0 || traitsDue(h.level, h.traits?.length ?? 0) > 0);

  const hpPct = h.maxHp > 0 ? Math.max(0, Math.min(100, (h.hp / h.maxHp) * 100)) : 0;
  uiHpBar.style.width = `${hpPct}%`;
  uiHpBar.classList.toggle('golem-hp', !!h.golemForm);
  uiHpText.textContent = h.golemForm ? `🪨 ${h.hp} / ${h.maxHp}` : `${h.hp} / ${h.maxHp}`;

  const sealedMp = engine.getTotalSealedMana();
  const effMaxMp = engine.getEffectiveMaxMp();
  const mpPct = h.maxMp > 0 ? Math.max(0, Math.min(100, (h.mp / h.maxMp) * 100)) : 0;
  const sealedPct = h.maxMp > 0 ? Math.max(0, Math.min(100, (sealedMp / h.maxMp) * 100)) : 0;
  uiMpBar.style.width = `${mpPct}%`;
  uiMpSealed.style.width = `${sealedPct}%`;
  uiMpText.textContent = sealedMp > 0 ? `${h.mp} / ${effMaxMp} (-${sealedMp})` : `${h.mp} / ${h.maxMp}`;

  uiFoodBar.style.width = `${Math.max(0, Math.min(100, (h.hunger / h.maxHunger) * 100))}%`;
  uiFoodBar.classList.toggle('low', h.hunger < 30);

  const xpPct = Math.max(0, Math.min(100, (h.xp / h.nextXp) * 100));
  uiXpBar.style.width = `${xpPct}%`;

  cntBag.textContent = String(engine.getUnequippedInventory().length);
  if (h.speed <= 0) speedArmed = false;
  updateSpeedButtonVisual();

  // Keep locked ranged/spell target valid (check BOTH inventory items AND learned spells!)
  if (lockedEnemyId !== null && lockedWeaponId !== null) {
    const target = engine.state.enemies.find((e) => e.id === lockedEnemyId && e.hp > 0);
    const weap = engine.getItemById(lockedWeaponId) ?? engine.getLearnedSpellById(lockedWeaponId);
    const maxR = weap?.range ?? 4;
    if (!target || !weap || !engine.isVisible(target.x, target.y) || Math.hypot(target.x - h.x, target.y - h.y) > maxR + 0.5) {
      clearRangedLock();
    }
  }

  uiStatusBadges.innerHTML = getStatusChips(engine).map((c) => `<button class="s-chip ${c.cls}" data-status="${c.id}">${c.label}</button>`).join('');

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
    const onAltStair = !!(s.floor.altStairs && h.x === s.floor.altStairs.x && h.y === s.floor.altStairs.y);
    stairsBtn.textContent = s.floor.depth === 0
      ? '▼ Rastgele Zindan (Kat 1)'
      : s.floor.depth >= 25
        ? '★ Hatıra Kapısından Çık (Zafer)'
        : onAltStair
          ? `▼ Kat ${s.floor.depth + 1} (Zor + Zengin!)`
          : `▼ Kat ${s.floor.depth + 1}'e İn`;
  }

  const nearActiveForge = engine.isAdjacentToActiveForge();
  const nearActiveArmory = engine.isAdjacentToActiveArmory();
  const nearBasin = nearActiveForge || nearActiveArmory ? undefined : engine.getAdjacentBasin();
  const heat = nearActiveForge || nearActiveArmory || nearBasin ? null : engine.getHeat();
  const canCook = !!heat && !engine.isHunted() && (heat.camp || Object.values(engine.getIngredients()).some((n) => n > 0));
  const nearMerchant = s.alive && engine.isAdjacentToMerchant();
  const nearMaster = s.alive && engine.isAdjacentToWeaponMaster();
  forgeBtn.classList.toggle('show', (nearActiveForge || nearActiveArmory || !!nearBasin || (canCook && !nearMerchant && !nearMaster)) && !onStairs);
  if (nearActiveForge) {
    forgeBtn.textContent = `⚒ Bileme Örsü (${s.floor.forgeCharges} Hak)`;
  } else if (nearActiveArmory) {
    forgeBtn.textContent = `🛡 Sağlamlaştırma Tezgâhı (${s.floor.armoryCharges} Hak)`;
  } else if (nearBasin?.oil) {
    forgeBtn.textContent = WEAPON_OILS[nearBasin.oil].basin;
  } else if (canCook) {
    forgeBtn.textContent = 'Ateşte pişir';
  }
  merchantBtn.classList.toggle('show', nearMerchant && !onStairs && !nearActiveForge && !nearActiveArmory && !nearBasin);
  masterBtn.classList.toggle('show', nearMaster && !onStairs && !nearActiveForge && !nearActiveArmory && !nearBasin && !nearMerchant);
  renderEscapeButton(onStairs || nearActiveForge || nearActiveArmory || !!nearBasin || canCook || nearMerchant || nearMaster);

  syncModeSwitcherUI();

  // Keep any currently open modal visually synchronized (e.g. Quick-Belt equip, ally death unsealing mana, auto-ID!)
  if (bagOverlay.classList.contains('show') && !dragState) renderBag();
  if (statsOverlay.classList.contains('show')) renderStatsSheet();
  if (itemPopupOverlay.classList.contains('show') && popupItemId !== null && engine.getItemById(popupItemId)) {
    renderItemPopup();
  }

  // 7.8 Kat 25 Victory Screen
  if (s.victory) {
    cancelWalk();
    victoryOverlay.classList.add('show');
    const recs = loadRecords();
    uiVictorySub.textContent = `25. Katı ve Kendi Hatıranı aştın! (Toplam Zafer: ${recs.victories})`;
    vsBestHit.textContent = h.bestHitDmg ? `${h.bestHitDmg} (${h.bestHitSource ?? 'Vuruş'})` : '—';
    vsBestItem.textContent = h.bestItemName ?? 'Başlangıç Ekipmanı';
    vsKills.textContent = `Sv ${h.level} · ${h.kills}`;
    vsGoldTurn.textContent = `${h.gold}g / ${s.turn}T`;
    return;
  } else {
    victoryOverlay.classList.remove('show');
  }

  if (!s.alive) {
    cancelWalk();
    setBeltAssignMode(null);
    setThrowMode(null);
    closeBagOverlay();
    closeSlotPicker();
    closeItemPopup();
    forgeOverlay.classList.remove('show');
    merchantOverlay.classList.remove('show');
    masterOverlay.classList.remove('show');
    clanOverlay.classList.remove('show');
    traitOverlay.classList.remove('show');
    smelterOverlay.classList.remove('show');
    testOverlay.classList.remove('show');
    statsOverlay.classList.remove('show');
    statInfoOverlay.classList.remove('show');
    journalOverlay.classList.remove('show');
    menuOverlay.classList.remove('show');
    // Wait for 1.5s Hero Death Choreography (tap/key skips immediately!) before showing Death Overlay!
    if (!renderer.isHeroDying()) {
      const recs = loadRecords();
      const isRec = s.floor.depth >= recs.deepestFloor && s.floor.depth > 1;
      deathOverlay.classList.add('show');
      uiDeathCause.textContent = `${s.deathCause} seni alt etti.`;
      dsDepth.innerHTML = `${getLocationLabel()} / K${recs.deepestFloor}${isRec ? '<span class="rec-tag">REKOR!</span>' : ''}`;
      dsBestHit.textContent = h.bestHitDmg ? `${h.bestHitDmg} (${h.bestHitSource ?? 'Vuruş'})` : '—';
      dsBestItem.textContent = h.bestItemName ?? 'Başlangıç Ekipmanı';
      dsKills.textContent = `Sv ${h.level} · ${h.kills}`;
      dsGoldTurn.textContent = `${h.gold}g / ${s.turn}T`;
    }
  } else {
    deathOverlay.classList.remove('show');
  }
}

// =========================================================================
// CHARACTER STATS SHEET (FULL +/- EDITOR FOR EVERY STAT IN THE GAME!)
// =========================================================================
function openInfoCard(title: string, html: string): void {
  statInfoTitle.textContent = title;
  statInfoBody.innerHTML = html;
  statInfoOverlay.classList.add('show');
}

/** Kitabe: rünler basılacak sırayla, taşların üstündeki gibi */
function showTablet(runes: number[]): void {
  openInfoCard('Kitabe', 'Rün taşlarına bu sırayla dokun:<div class="tt-runes"></div>');
  const box = statInfoBody.querySelector('.tt-runes')!;
  for (const r of runes) {
    const cell = document.createElement('div');
    const cv = document.createElement('canvas');
    cv.width = cv.height = 112;
    drawRuneStone(cv.getContext('2d')!, 0, 0, 112, r, 1);
    cell.append(cv, RUNE_NAMES[r]);
    box.appendChild(cell);
  }
}

/** Özellik kartının altı: eldeki silaha katkısı ve eşikler */
function statCardExtra(key: StatKey): string {
  const st = engine.getHeroStats();
  const w = engine.getItemById(engine.state.hero.equipment.weapon);
  const own = getStatWeaponBonus(w?.visual, st.str, st.int, st.agi);
  const next = getStatWeaponBonus(w?.visual, st.str + (key === 'str' ? 2 : 0), st.int + (key === 'int' ? 2 : 0), st.agi + (key === 'agi' ? 2 : 0));
  const lo = next.min - own.min, hi = next.max - own.max;
  const hand = w ? engine.getItemDisplayName(w) : 'Boş el';
  const gain = !lo && !hi ? 'Bu özellikten güçlenmez.'
    : `2 puan daha verirsen ${[lo ? `en düşük hasarı ${lo}` : '', hi ? `en yüksek hasarı ${hi}` : ''].filter(Boolean).join(', ')} artar.`;
  return `<p style="margin-top:8px"><strong>${hand}</strong>: ${gain}</p><ul class="tt-steps">${MILESTONES[key].map((m) => {
    const on = st[key] >= m.at;
    return `<li class="${on ? 'on' : ''}"><b>${m.at}</b><div><strong>${m.name}</strong><br>${m.text}<small>${on ? 'Açık' : `${m.at - st[key]} puan sonra açılır`}</small></div></li>`;
  }).join('')}</ul>`;
}

function openStatTooltip(key: string): void {
  const entry = STAT_TOOLTIPS[key];
  if (!entry) return;
  let html = entry[1];
  if (key === 'str' || key === 'agi' || key === 'int') html += statCardExtra(key);
  if (key === 'weight') {
    const load = equippedLoad(engine.getEquippedItems());
    if (load.length) html += `<ul class="tt-load">${load.map((l) => `<li><span>${l.name}</span><b>${l.weight}</b></li>`).join('')}</ul>`;
  }
  openInfoCard(entry[0], html);
}

uiStatusBadges.addEventListener('click', (e) => {
  const id = (e.target as HTMLElement).closest<HTMLElement>('[data-status]')?.dataset.status;
  const chip = id && getStatusChips(engine).find((c) => c.id === id);
  if (!chip) return;
  cancelWalk();
  if (chip.id === 'trait') { openTraitModal(); return; }
  openInfoCard(chip.title, chip.body);
});

function renderStatsSheet(): void {
  const prevScroll = statsBody.scrollTop;
  const st = engine.getHeroStats();
  const isSandbox = engine.getGameMode() !== 'dungeon';
  statsDepthLine.textContent = `${getLocationLabel()} · Tur ${engine.state.turn}`;
  statsBody.innerHTML = renderStatsHtml({
    engine, sandbox: isSandbox, equipped: engine.getEquippedItems(),
    dmgLabel: st.isRanged ? `${DMG_TYPE_LABELS[st.dmgType]}, ${st.range} kare` : DMG_TYPE_LABELS[st.dmgType],
  });

  const scv = document.getElementById('statsHeroCanvas') as HTMLCanvasElement;
  if (scv) {
    const sctx = scv.getContext('2d')!;
    sctx.scale(2, 2);
    drawModularPortraitOn(sctx);
  }

  if (isSandbox) {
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
  } else {
    statsBody.querySelectorAll<HTMLButtonElement>('[data-alloc]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const attr = btn.dataset.alloc as 'str' | 'agi' | 'int';
        if (engine.allocateStat(attr)) {
          sfx.pickup(false);
          syncHUD();
          renderStatsSheet();
        }
      });
    });
  }

  statsBody.querySelectorAll<HTMLCanvasElement>('[data-traiticon]').forEach((cv) => drawTraitIcon(cv.getContext('2d')!, cv.dataset.traiticon as TraitId, 32, 32, 58));
  statsBody.querySelectorAll<HTMLElement>('[data-trait]').forEach((el) => el.addEventListener('click', () => { const tr = TRAITS[el.dataset.trait as TraitId]; openInfoCard(tr.name, tr.text); }));
  statsBody.querySelectorAll<HTMLElement>('[data-traitpick]').forEach((el) => el.addEventListener('click', () => { statsOverlay.classList.remove('show'); openTraitModal(); }));
  statsBody.querySelectorAll<HTMLElement>('[data-traittoggle]').forEach((el) => el.addEventListener('click', () => {
    const id = el.dataset.traittoggle as TraitId;
    engine.toggleTrait(id);
    flushEventsAndSyncUI();
    renderStatsSheet();
    if (engine.hasTrait(id)) showTipToast(`${TRAITS[id].name}: ${TRAITS[id].text}`);
  }));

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
  pointerType: string;
  active: boolean;
}
let dragState: DragState | null = null;
/** Touch/click safety guard (~360ms) so tapping an item on mobile never instantly closes or misfires the popup */
let itemPopupGuardUntil = 0;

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
  if (!dragState || assignTargetBeltSlot !== null || bagTargetMode !== null) return;
  const dist = Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY);
  const dragThresh = dragState.pointerType === 'touch' ? 18 : 10;
  if (!dragState.active && dist >= dragThresh) {
    dragState.active = true;
    dragState.srcEl.classList.add('dragging-src');
    const gctx = dragGhostCanvas.getContext('2d')!;
    gctx.clearRect(0, 0, 92, 92);
    drawItemIcon(
      gctx, dragState.item.visual, 92, dragState.item.quality ?? -1,
      engine.getIdentifiedPotionEffect(dragState.item), dragState.item.bonusElement,
      dragState.item.bookTier ?? 1, engine.getIdentifiedScrollEffect(dragState.item)
    );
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
    // In-Bag Scroll Target Selection (Identify / Upgrade Trinket)!
    if (bagTargetMode !== null) {
      if (isValidBagTarget(ds.item, bagTargetMode)) {
        applyBagTargetToItem(ds.item);
      } else {
        exitBagTargetMode();
      }
      return;
    }
    // If opened by clicking an empty Quick-Belt slot, assign this tapped item immediately!
    if (assignTargetBeltSlot !== null) {
      const { page, slot } = assignTargetBeltSlot;
      engine.assignQuickSlot(page, slot, ds.item.id);
      sfx.equipGear();
      const pName = page === 2 ? 'ATMA' : `S${page + 1}`;
      engine.addLog(`${engine.getItemDisplayName(ds.item)} → Kemer ${pName} Slot ${slot + 1} atandı.`, 'good');
      assignTargetBeltSlot = null;
      bagAssignHint.classList.remove('show');
      bagOverlay.classList.remove('show');
      syncHUD();
      return;
    }
    // PC Quick-Use Shortcut: Ctrl + Left Click in Inventory immediately learns books, eats food, drinks potions, reads scrolls, equips/activates artifacts!
    if (e.ctrlKey || e.metaKey) {
      const it = ds.item;
      const eqSlot = engine.getEquippedSlotOf(it.id);
      if (it.kind === 'spellbook') {
        if (engine.learnSpellbook(it.id)) {
          flushEventsAndSyncUI();
          if (bagOverlay.classList.contains('show')) renderBag();
        } else {
          syncHUD();
        }
        return;
      }
      if (it.kind === 'food' || it.kind === 'potion') {
        if (engine.useItem(it.id)) {
          flushEventsAndSyncUI();
          if (bagOverlay.classList.contains('show')) renderBag();
        } else {
          syncHUD();
        }
        return;
      }
      if (it.kind === 'scroll') {
        handleReadScroll(it.id, true);
        return;
      }
      if (it.kind === 'whetstone') {
        openForgeModal({ mode: 'weapon', whetstoneId: it.id, label: it.name });
        return;
      }
      if (it.kind === 'armorkit') {
        openForgeModal({ mode: 'armor', armorKitId: it.id, label: it.name });
        return;
      }
      if (it.kind === 'artifact') {
        if (eqSlot) {
          if (engine.useItem(it.id)) {
            closeItemPopup();
            bagOverlay.classList.remove('show');
            flushEventsAndSyncUI();
          } else {
            syncHUD();
          }
        } else {
          engine.equipItem(it.id);
          flushEventsAndSyncUI();
          renderBag();
        }
        return;
      }
      if (it.kind === 'weapon' || it.kind === 'head' || it.kind === 'body' || it.kind === 'boots' || it.kind === 'trinket') {
        if (eqSlot) {
          if (engine.unequipSlot(eqSlot)) sfx.equipGear();
        } else {
          engine.equipItem(it.id);
        }
        flushEventsAndSyncUI();
        renderBag();
        return;
      }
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
      engine.equipItem(ds.item.id, sk);
      flushEventsAndSyncUI();
      renderBag();
    }
  } else if (bagTarget && ds.fromSlot) {
    if (engine.unequipSlot(ds.fromSlot)) {
      sfx.equipGear();
    }
    flushEventsAndSyncUI();
    renderBag();
  }
});

window.addEventListener('pointercancel', () => {
  if (!dragState) return;
  dragState = null;
  clearDropTargets();
});

function isValidBagTarget(item: Item | undefined, mode: BagTargetMode): boolean {
  if (!item || !mode) return false;
  if (mode.kind === 'identify') {
    if (item.id === mode.scrollId) return false;
    if (!engine.isItemIdentified(item)) return true;
    if (item.kind === 'potion' && item.potionColor && !engine.isPotionIdentified(item.potionColor)) return true;
    if (item.kind === 'scroll' && item.scrollGlyph && !engine.isScrollIdentified(item.scrollGlyph)) return true;
    return false;
  }
  if (mode.kind === 'remove_curse') {
    if (engine.isItemKnownCursed(item)) return true;
    if (isEquippableCurseable(item) && !engine.isItemIdentified(item)) return true;
    return false;
  }
  if (mode.kind === 'transmute') return engine.canTransmute(item);
  return canUpgradeTrinket(item);
}

function enterBagTargetMode(kind: NonNullable<BagTargetMode>['kind'], scrollId: number, label: string, mustConsume = false): void {
  closeItemPopup();
  closeSlotPicker();
  assignTargetBeltSlot = null;
  bagViewMode = 'bag';
  activeBagTab = 'all';
  document.querySelectorAll('#bagTabs .tab-btn').forEach((b) => {
    b.classList.toggle('active', (b as HTMLElement).dataset.tab === 'all');
  });
  bagTargetMode = { kind, scrollId, label, mustConsume };
  bagOverlay.classList.add('show');
  renderBag();
}

function exitBagTargetMode(): void {
  if (bagTargetMode === null) return;
  const mode = bagTargetMode;
  bagTargetMode = null;
  bagAssignHint.classList.remove('show');
  btnBagCleanseHero.classList.remove('show');
  if (mode.mustConsume) {
    if (engine.wasteScroll(mode.scrollId)) {
      sfx.scrollBurn();
      flushEventsAndSyncUI();
    }
  }
  renderBag();
}

function applyBagTargetToItem(item: Item): void {
  if (!bagTargetMode) return;
  const mode = bagTargetMode;
  const ok = mode.kind === 'identify'
    ? engine.identifyItemWithScroll(item.id, mode.scrollId)
    : mode.kind === 'remove_curse'
      ? engine.removeCurseWithScroll(item.id, mode.scrollId)
    : mode.kind === 'transmute'
      ? engine.transmuteWithScroll(item.id, mode.scrollId)
      : engine.upgradeTrinketWithScroll(item.id, mode.scrollId);
  bagTargetMode = null;
  bagAssignHint.classList.remove('show');
  btnBagCleanseHero.classList.remove('show');
  if (ok) {
    flushEventsAndSyncUI();
  } else {
    syncHUD();
  }
  renderBag();
}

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
  if (bagTargetMode !== null) {
    classes.push(isValidBagTarget(item, bagTargetMode) ? 'target-valid' : 'target-dimmed');
  }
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
      el.addEventListener('click', (e) => {
        if (bagTargetMode !== null) {
          e.stopPropagation();
          exitBagTargetMode();
          return;
        }
        if (assignTargetBeltSlot !== null) return;
        openSlotPicker(slotKey);
      });
    } else if (bagTargetMode !== null) {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        exitBagTargetMode();
      });
    }
    return el;
  }

  el.title = engine.getItemDisplayName(item);
  const slotBg = getItemSlotBackground(item);
  if (slotBg) el.style.background = slotBg;
  if (engine.isItemKnownCursed(item)) el.classList.add('cursed-slot');

  const cv = document.createElement('canvas');
  cv.width = 88;
  cv.height = 88;
  drawItemIcon(
    cv.getContext('2d')!, item.visual, 88, item.quality ?? -1,
    engine.getIdentifiedPotionEffect(item), item.bonusElement,
    item.bookTier ?? 1, engine.getIdentifiedScrollEffect(item)
  );
  el.appendChild(cv);

  if (!engine.isItemIdentified(item)) {
    const ub = document.createElement('span');
    ub.className = 'unid-badge';
    ub.textContent = '?';
    el.appendChild(ub);
  } else if (item.enchant && item.enchant > 0) {
    const eb = document.createElement('span');
    eb.className = 'enchant-badge';
    eb.textContent = `+${item.enchant}`;
    el.appendChild(eb);
  }

  if (item.kind === 'artifact') {
    el.appendChild(makeChargeBadge((item.charge ?? 0) >= (item.maxCharge ?? 1)));
  } else if (item.kind === 'spellbook') {
    const req = item.intReq ?? 1;
    const tag = document.createElement('span');
    tag.className = 's-tag';
    tag.style.color = item.isBlankBook ? '#98a6c4' : (engine.getHeroStats().int >= req ? '#8af2b8' : '#ff6b86');
    tag.textContent = item.isBlankBook ? 'BOŞ' : `Z${req}`;
    el.appendChild(tag);
  } else {
    const tag = document.createElement('span');
    tag.className = `s-tag${item.kind === 'potion' || item.kind === 'scroll' ? ' top-right' : ''}`;
    if (item.qty && item.qty > 1) {
      tag.textContent = `×${item.qty}`;
    } else if (engine.isItemIdentified(item) && item.prot !== undefined && item.prot > 0) {
      tag.textContent = `${item.prot}`;
    } else if (engine.isItemIdentified(item) && item.kind === 'trinket') {
      // Crisp at-a-glance stat pip on identified rings & necklaces!
      if (item.bonusMaxWeight) { tag.textContent = `+${item.bonusMaxWeight}Y`; tag.style.color = '#f2be54'; }
      else if (item.bonusStr) { tag.textContent = `+${item.bonusStr}G`; tag.style.color = '#f2be54'; }
      else if (item.bonusInt) { tag.textContent = `+${item.bonusInt}Z`; tag.style.color = '#6be4ff'; }
      else if (item.bonusAgi) { tag.textContent = `+${item.bonusAgi}Ç`; tag.style.color = '#8af2b8'; }
      else if (item.bonusHp) { tag.textContent = `+${item.bonusHp}C`; tag.style.color = '#ff8599'; }
      else if (item.bonusMp) { tag.textContent = `+${item.bonusMp}M`; tag.style.color = '#6be4ff'; }
      else if (item.bonusMaxSpeed) { tag.textContent = `+${item.bonusMaxSpeed}H`; tag.style.color = '#6be4ff'; }
      else if (item.bonusCritChance) { tag.textContent = `%${item.bonusCritChance}K`; tag.style.color = '#f2be54'; }
      else if (item.bonusCritDmg) { tag.textContent = `+${item.bonusCritDmg}%`; tag.style.color = '#f2be54'; }
      else if (item.bonusStealth) { tag.textContent = `-${item.bonusStealth}S`; tag.style.color = '#8af2b8'; }
      else if (item.bonusProtection) { tag.textContent = `%${item.bonusProtection}`; tag.style.color = '#6be4ff'; }
      else if (item.lifesteal) { tag.textContent = `+${item.lifesteal}♥`; tag.style.color = '#ff7890'; }
      else if (item.onHitKnockback) { tag.textContent = `%${itemPushPct(item)}İ`; tag.style.color = '#9bf5d8'; }
    }
    if (tag.textContent) el.appendChild(tag);
  }

  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (performance.now() < itemPopupGuardUntil) return;
    e.preventDefault();
    dragState = {
      item,
      fromSlot: opts.slotKey,
      srcEl: el,
      startX: e.clientX,
      startY: e.clientY,
      pointerType: e.pointerType || 'mouse',
      active: false,
    };
  });
  return el;
}

function makeLearnedSpellSlot(sp: LearnedSpell): HTMLElement {
  const el = document.createElement('div');
  el.className = 'slot art-slot';
  el.title = `${sp.name} (Ctrl+Tık: Kemere sırayla ekle)`;
  el.style.background = 'linear-gradient(180deg, #131c30 0%, #0b101d 100%)';

  const cv = document.createElement('canvas');
  cv.width = 88;
  cv.height = 88;
  drawSpellIcon(cv.getContext('2d')!, sp.spellId, sp.spellElement, 88);
  el.appendChild(cv);

  const mpCost = engine.getSpellEffectiveMpCost(sp);
  const tag = document.createElement('span');
  tag.className = 's-tag';
  tag.style.color = costColor(sp);
  tag.textContent = `${mpCost} MP`;
  el.appendChild(tag);

  el.addEventListener('click', (ev) => {
    if (assignTargetBeltSlot !== null) {
      const { page, slot } = assignTargetBeltSlot;
      engine.assignQuickSlot(page, slot, sp.id);
      sfx.equipGear();
      const pName = page === 2 ? 'ATMA' : `S${page + 1}`;
      engine.addLog(`${sp.name} → Kemer ${pName} Slot ${slot + 1} atandı.`, 'good');
      assignTargetBeltSlot = null;
      bagAssignHint.classList.remove('show');
      bagOverlay.classList.remove('show');
      syncHUD();
      return;
    }
    // PC Quick-Belt Cycle: Ctrl + Left Click assigns spells sequentially to slots 1 -> 2 -> 3 -> 4 -> 1!
    if (ev.ctrlKey || ev.metaKey) {
      const activeP = engine.state.hero.activeQuickPage;
      const targetPage: QuickBeltPageIndex = activeP === 2 ? 0 : activeP;
      const slot = (spellBeltCycleSlot % 4) as 0 | 1 | 2 | 3;
      spellBeltCycleSlot = (slot + 1) % 4;
      engine.assignQuickSlot(targetPage, slot, sp.id);
      sfx.equipGear();
      engine.addLog(`${sp.name} → Kemer S${targetPage + 1} Slot ${slot + 1} atandı.`, 'good');
      syncHUD();
      return;
    }
    openLearnedSpellPopup(sp.id);
  });
  return el;
}

function makeLearnedWeaponSkillSlot(sk: LearnedWeaponSkill): HTMLElement {
  const el = document.createElement('div');
  el.className = 'slot art-slot';
  el.title = `${sk.name} (Ctrl+Tık: Kemere sırayla ekle)`;
  el.style.background = 'linear-gradient(180deg, #2b1e13 0%, #140d08 100%)';

  const cv = document.createElement('canvas');
  cv.width = 88;
  cv.height = 88;
  drawWeaponSkillIcon(cv.getContext('2d')!, sk.skillId, 88);
  el.appendChild(cv);

  const tag = document.createElement('span');
  tag.className = 's-tag';
  tag.style.color = '#ffe082';
  tag.textContent = `${sk.mpCost} MP`;
  el.appendChild(tag);

  el.addEventListener('click', (ev) => {
    if (assignTargetBeltSlot !== null) {
      const { page, slot } = assignTargetBeltSlot;
      engine.assignQuickSlot(page, slot, sk.id);
      sfx.equipGear();
      const pName = page === 2 ? 'ATMA' : `S${page + 1}`;
      engine.addLog(`${sk.name} → Kemer ${pName} Slot ${slot + 1} atandı.`, 'good');
      assignTargetBeltSlot = null;
      bagAssignHint.classList.remove('show');
      bagOverlay.classList.remove('show');
      syncHUD();
      return;
    }
    if (ev.ctrlKey || ev.metaKey) {
      const activeP = engine.state.hero.activeQuickPage;
      const targetPage: QuickBeltPageIndex = activeP === 2 ? 0 : activeP;
      const slot = (spellBeltCycleSlot % 4) as 0 | 1 | 2 | 3;
      spellBeltCycleSlot = (slot + 1) % 4;
      engine.assignQuickSlot(targetPage, slot, sk.id);
      sfx.equipGear();
      engine.addLog(`${sk.name} → Kemer S${targetPage + 1} Slot ${slot + 1} atandı.`, 'good');
      syncHUD();
      return;
    }
    openLearnedWeaponSkillPopup(sk.id);
  });
  return el;
}

function openLearnedWeaponSkillPopup(skillEntryId: number): void {
  const sk = engine.getLearnedWeaponSkillById(skillEntryId);
  if (!sk) return;
  popupItemId = null;
  itemPopupGuardUntil = performance.now() + 360;
  itemPopupBody.innerHTML = '';
  const meta = WEAPON_SKILL_CATALOG[sk.skillId];

  const head = document.createElement('div');
  head.className = 'ins-head';
  const icoBox = document.createElement('div');
  icoBox.className = 'ins-icon';
  icoBox.style.background = 'linear-gradient(180deg, #2b1e13 0%, #140d08 100%)';
  const cv = document.createElement('canvas');
  cv.width = 100; cv.height = 100; cv.style.width = '50px'; cv.style.height = '50px';
  drawWeaponSkillIcon(cv.getContext('2d')!, sk.skillId, 100);
  icoBox.appendChild(cv);

  const txt = document.createElement('div');
  const title = document.createElement('div');
  title.className = 'ins-title';
  title.textContent = sk.name;
  const sub = document.createElement('div');
  sub.className = 'ins-sub';
  sub.textContent = [`${meta.classLabel} Sanatı`, meta.self ? '' : `Menzil ${sk.range}`, sk.mpCost ? `${sk.mpCost} MP` : '', `${sk.cooldown}T CD`].filter(Boolean).join(' · ');
  txt.appendChild(title);
  txt.appendChild(sub);
  head.appendChild(icoBox);
  head.appendChild(txt);
  itemPopupBody.appendChild(head);

  const desc = document.createElement('div');
  desc.className = 'ins-desc';
  desc.textContent = sk.desc;
  itemPopupBody.appendChild(desc);

  const actions = document.createElement('div');
  actions.className = 'act-grid';
  const useBtn = document.createElement('button');
  useBtn.className = 'ibtn gold';
  useBtn.textContent = meta.self ? 'Kullan' : 'Hedef Seç';
  useBtn.addEventListener('click', () => {
    closeItemPopup();
    bagOverlay.classList.remove('show');
    activateWeaponSkillFromUI(sk);
  });
  const beltBtn = document.createElement('button');
  beltBtn.className = 'ibtn';
  beltBtn.textContent = 'Kemere Ekle';
  beltBtn.addEventListener('click', () => {
    closeItemPopup();
    bagOverlay.classList.remove('show');
    setBeltAssignMode(sk.id);
  });
  actions.appendChild(useBtn);
  actions.appendChild(beltBtn);
  itemPopupBody.appendChild(actions);
  itemPopupOverlay.classList.add('show');
}

function activateWeaponSkillFromUI(sk: LearnedWeaponSkill): void {
  const meta = WEAPON_SKILL_CATALOG[sk.skillId];
  if (engine.getEquippedWeaponClass() !== sk.weaponClass) {
    engine.addLog(`${sk.name} için elinde ${meta.classLabel} kuşanmalısın!`, 'warn');
    syncHUD();
    return;
  }
  const cd = engine.getWeaponSkillCooldown(sk.skillId);
  if (cd > 0) {
    engine.addLog(`${sk.name} hazır değil (${cd} tur bekleme süresi).`, 'warn');
    syncHUD();
    return;
  }
  if (engine.state.hero.mp < sk.mpCost) {
    engine.addLog(`Yetersiz Mana! (${sk.mpCost} MP gerekli)`, 'warn');
    syncHUD();
    return;
  }
  if (meta.self) {
    clearRangedLock();
    if (engine.useWeaponSkill(sk.skillId)) {
      flushEventsAndSyncUI();
    } else {
      syncHUD();
    }
    return;
  }
  if (weaponSkillAimId === sk.id) {
    clearRangedLock();
    renderQuickBelt();
    return;
  }
  clearRangedLock();
  weaponSkillAimId = sk.id;
  renderer.aimPreview = {
    range: sk.range,
    color: '#f2be54',
    allowSelf: false,
  };
  sfx.searchPing();
  rangedAimText.textContent = `${sk.name}: düşman${sk.skillId === 'axe_split' ? ' ya da kapı' : ''} seç`;
  rangedAimBanner.classList.add('show');
  syncHUD();
}

function filterBagItems(items: Item[]): Item[] {
  if (activeBagTab === 'gear') {
    return items.filter((i) => i.kind === 'weapon' || i.kind === 'head' || i.kind === 'body' || i.kind === 'boots');
  }
  if (activeBagTab === 'use') {
    return items.filter((i) => i.kind === 'potion' || i.kind === 'scroll' || i.kind === 'food' || i.kind === 'whetstone' || i.kind === 'armorkit' || i.kind === 'key' || i.kind === 'stone');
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

  btnBagViewBag.classList.toggle('active', bagViewMode === 'bag');
  btnBagViewSpells.classList.toggle('active', bagViewMode === 'spells');
  uiBagGold.textContent = String(h.gold);

  if (bagTargetMode !== null) {
    const anyValid = h.inventory.some((it) => isValidBagTarget(it, bagTargetMode));
    const hasHeroCurse = bagTargetMode.kind === 'remove_curse' && (h.bloodCurseStacks ?? 0) > 0;
    bagAssignHint.textContent = (anyValid || hasHeroCurse)
      ? bagTargetMode.mustConsume
        ? `${bagTargetMode.label} (Yeni tanındı!): Hedef seç · Vazgeçersen parşömen küle döner`
        : `${bagTargetMode.label}: Parlayan eşyayı seç · İptal için boş yere dokun`
      : bagTargetMode.mustConsume
        ? `${bagTargetMode.label}: Kullanılacak uygun eşya yok · Çıkınca parşömen boşa gider`
        : `${bagTargetMode.label}: Uygun eşya yok · Çıkmak için dokun`;
    bagAssignHint.classList.add('show');
    if (hasHeroCurse) {
      btnBagCleanseHero.textContent = `Kan Mührü Lanetini Kaldır (+${(h.bloodCurseStacks ?? 0) * 10} Maks. Can)`;
      btnBagCleanseHero.classList.add('show');
    } else {
      btnBagCleanseHero.classList.remove('show');
    }
  } else if (assignTargetBeltSlot !== null) {
    const pName = assignTargetBeltSlot.page === 2 ? 'ATMA' : `S${assignTargetBeltSlot.page + 1}`;
    bagAssignHint.textContent = `Kemer ${pName} · Slot ${assignTargetBeltSlot.slot + 1} için bir eşya veya büyü seç`;
    bagAssignHint.classList.add('show');
    btnBagCleanseHero.classList.remove('show');
  } else {
    bagAssignHint.classList.remove('show');
    btnBagCleanseHero.classList.remove('show');
  }

  if (bagViewMode === 'spells') {
    const learned = engine.getLearnedSpells();
    const wSkills = engine.state.hero.learnedWeaponSkills ?? [];
    bagTitle.textContent = wSkills.length > 0 ? 'BÜYÜLER & SİLAH SANATLARI' : 'BÜYÜ KİTABI';
    bagStats.innerHTML = `<strong>${learned.length}</strong> Büyü · <strong>${wSkills.length}</strong> Silah Sanatı · Büyü Gücü <strong>${st.magicPowerPct >= 0 ? `%${st.magicPowerPct}` : `-%${Math.abs(st.magicPowerPct)}`}</strong>`;
    bagEquipStack.style.display = 'none';
    bagTabsEl.style.display = 'none';

    bagGrid.innerHTML = '';
    const combinedCount = learned.length + wSkills.length;
    const totalCells = Math.max(20, Math.ceil(combinedCount / 5) * 5);
    for (let i = 0; i < totalCells; i++) {
      if (i < learned.length) bagGrid.appendChild(makeLearnedSpellSlot(learned[i]));
      else if (i - learned.length < wSkills.length) bagGrid.appendChild(makeLearnedWeaponSkillSlot(wSkills[i - learned.length]));
      else bagGrid.appendChild(makeVisualSlot(undefined, {}));
    }
    return;
  }

  bagEquipStack.style.display = 'flex';
  bagTabsEl.style.display = 'grid';
  bagTitle.textContent = `ÇANTA · ${getLocationLabel().toUpperCase()}`;
  const baseCap = Math.max(1, 6 + h.str * 2 + (h.statOffsets?.maxWeight ?? 0));
  const capBonus = st.maxWeight - baseCap;
  const bonusSpan = capBonus > 0 ? ` <span class="bonus-txt">(+${capBonus})</span>` : '';
  const weightHtml = st.encumbered
    ? `<span class="warn-txt">Taşıma Yükü ${st.weight}/${st.maxWeight} (AĞIR!)</span>${bonusSpan}`
    : `Taşıma Yükü <strong>${st.weight}/${st.maxWeight}</strong>${bonusSpan}`;
  const prevBagKey = bagStats.dataset.wkey ?? '';
  const nextBagKey = `${st.weight}/${st.maxWeight}`;
  bagStats.innerHTML = `<strong>${unequipped.length}/${h.bagCapacity}</strong> Yuva · ${weightHtml}`;
  bagStats.dataset.wkey = nextBagKey;
  if (prevBagKey && prevBagKey !== nextBagKey) {
    bagStats.classList.remove('stat-pulse');
    void bagStats.offsetWidth;
    bagStats.classList.add('stat-pulse');
  }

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

/** Tek cümle rol; uzun açıklama soru işaretinin arkasında */
function buildRoleLine(item: Item): HTMLElement {
  const wrap = document.createElement('div');
  const full = engine.getItemDisplayDesc(item);
  const role = engine.isItemIdentified(item) ? getItemRole(item) : full;
  const row = document.createElement('div');
  row.className = 'ins-role';
  const txt = document.createElement('span');
  txt.textContent = role;
  row.appendChild(txt);
  wrap.appendChild(row);
  if (full.trim() !== role.trim() && engine.isItemIdentified(item)) {
    const more = document.createElement('button');
    more.className = 'ins-more';
    more.textContent = '?';
    more.setAttribute('aria-label', 'Açıklama');
    const long = document.createElement('div');
    long.className = 'ins-desc';
    long.style.cssText = 'display:none;margin-top:6px;';
    long.textContent = full;
    more.addEventListener('click', (ev) => {
      ev.stopPropagation();
      long.style.display = long.style.display === 'none' ? 'block' : 'none';
    });
    row.appendChild(more);
    wrap.appendChild(long);
  }
  return wrap;
}

/** Karttaki eşyanın takılınca yerine geçeceği eşya (kendisi takılıysa yok) */
function getComparedItem(item: Item): Item | undefined {
  if (engine.getEquippedSlotOf(item.id)) return undefined;
  const eq = engine.state.hero.equipment;
  const slot: EquipSlotKey | null =
    item.kind === 'weapon' || item.kind === 'head' || item.kind === 'body' || item.kind === 'boots' ? item.kind
      : item.kind === 'trinket' ? (eq.trinket1 && eq.trinket2 ? 'trinket1' : null) : null;
  const worn = slot ? engine.getItemById(eq[slot]) : undefined;
  return worn && engine.isItemIdentified(worn) ? worn : undefined;
}

function diffBadge(diff: number, lowerIsBetter = false): string {
  if (!diff) return '';
  const good = lowerIsBetter ? diff < 0 : diff > 0;
  const n = Math.round(Math.abs(diff) * 10) / 10;
  return `<span class="${good ? 'stat-up' : 'stat-down'}">${diff > 0 ? '▲' : '▼'}${String(n).replace('.', ',')}</span>`;
}

/** Silahın kaplaması: oda etkisi ya da kitaptan gelen element (ikisi aynı yuvada) */
function coatLabel(item: Item): { text: string; color: string } | null {
  if (item.coatOil) return { text: WEAPON_OILS[item.coatOil].label, color: WEAPON_OILS[item.coatOil].color };
  if (!item.coatElement) return null;
  const cm = ELEMENT_META[item.coatElement];
  const ct = item.coatTier ?? 1;
  return { text: `${cm.label} +${ct}–${ct + 1}`, color: cm.color };
}

function buildStructuredStatBlock(item: Item): HTMLElement | null {
  // Unidentified equipment: hide exact stats & passives until identified by use or Identify scroll!
  if (!engine.isItemIdentified(item)) {
    const box = document.createElement('div');
    box.className = 'item-stat-list';
    const p = document.createElement('div');
    p.className = 'is-primary gold';
    p.innerHTML = '<span>Özellikler</span><span>Bilinmiyor</span>';
    box.appendChild(p);

    const thresh = item.kind === 'trinket' ? 15 : 10;
    const prog = Math.min(100, Math.round(((item.idXp ?? 0) / thresh) * 100));
    const r = document.createElement('div');
    r.className = 'is-row';
    r.innerHTML = `<span class="lbl">Tanıma İlerlemesi</span><span class="val" style="color:#ffd470">%${prog}</span>`;
    box.appendChild(r);

    if (engine.isItemKnownCursed(item) && item.curseId) {
      const ci = CURSE_INFO[item.curseId];
      const cb = document.createElement('div');
      cb.className = 'is-curse-box';
      cb.textContent = `LANETLİ: ${ci.name} — ${ci.desc}`;
      box.appendChild(cb);
    }
    return box;
  }

  let primaryLabel = '';
  let primaryVal = '';
  let primaryCls = 'def';
  const rows: Array<{ lbl: string; val: string; color?: string; diff?: number; low?: boolean }> = [];
  const worn = getComparedItem(item);
  const cmp = (key: keyof Item): number | undefined => (worn ? Number(item[key] ?? 0) - Number(worn[key] ?? 0) : undefined);
  let primaryDiff = 0;
  const passives: string[] = [];

  if (item.kind === 'weapon' && (item.maxDmg !== undefined || item.dmg !== undefined)) {
    const dt = item.dmgType ? DMG_TYPE_LABELS[item.dmgType] : 'Ezme';
    const eff = engine.getEffectiveWeaponDamage(item);
    primaryLabel = `Hasar (${dt})`;
    primaryVal = `${eff.min}–${eff.max}`;
    primaryCls = 'dmg';
    if (worn) {
      const we = engine.getEffectiveWeaponDamage(worn);
      primaryDiff = (eff.min + eff.max - we.min - we.max) / 2;
    }
    if (item.ranged) rows.push({ lbl: 'Menzil', val: String(item.range ?? 4), color: '#6be4ff' });
    else if (item.range && item.range > 1) rows.push({ lbl: 'Menzil', val: String(item.range), color: '#6be4ff' });
    if (item.weaponTrait === 'knockback') passives.push(`Vuruşta %${itemPushPct(item)} ihtimalle iter; duvara çarpan 3 hasar alır, 1 tur sersemler`);
    else if (item.weaponTrait) passives.push(WEAPON_TRAIT_LABELS[item.weaponTrait]);
  } else if (item.prot !== undefined && item.prot > 0) {
    primaryLabel = 'Koruma';
    primaryVal = String(item.prot);
    primaryDiff = cmp('prot') ?? 0;
    primaryCls = 'def';
  } else if (item.kind === 'spellbook' && item.spellElement) {
    const meta = ELEMENT_META[item.spellElement];
    const tier = item.bookTier ?? 1;
    const req = item.intReq ?? 1;
    const heroInt = engine.getHeroStats().int;
    if (item.isBlankBook) {
      primaryLabel = `${BOOK_TIER_LABELS[tier]} (${meta.label})`;
      primaryVal = 'Taslak / Boş';
      primaryCls = 'mag';
      rows.push({ lbl: 'Zeka Gereksinimi', val: `${req}`, color: heroInt >= req ? '#8af2b8' : '#ff6b86' });
      rows.push({ lbl: 'Element', val: meta.label, color: meta.color });
    } else {
      const sDmg = engine.getSpellScaledDmg(item);
      primaryLabel = `${item.spellName ?? item.name} (${meta.label})`;
      primaryVal = (item.dmg ?? 0) > 0 ? `${sDmg} Hasar` : (item.selfCast ? 'Destek / Dönüşüm' : 'Kontrol / Çağrı');
      primaryCls = 'mag';
      rows.push({ lbl: 'Kitap Tipi', val: BOOK_TIER_LABELS[tier], color: '#f2be54' });
      rows.push({ lbl: 'Zeka Gereksinimi', val: `${req} (Sen: ${heroInt})`, color: heroInt >= req ? '#8af2b8' : '#ff6b86' });
      rows.push({ lbl: 'Mana Bedeli', val: costText(item), color: costColor(item) });
      if (item.castTurns) rows.push({ lbl: 'Yoğunlaşma (Cast)', val: `${item.castTurns} Tur`, color: '#ffe082' });
      if (item.cooldown) rows.push({ lbl: 'Bekleme Süresi', val: `${item.cooldown} Tur`, color: '#9bf5d8' });
      if (item.sealedMp) rows.push({ lbl: 'Mühürlü Mana', val: `~${item.sealedMp} MP`, color: '#c796ff' });
      rows.push({ lbl: 'Menzil', val: item.selfCast ? 'Kendisi' : String(item.range ?? 4), color: '#6be4ff' });
      rows.push({ lbl: 'Element', val: meta.label, color: meta.color });
      passives.push('Öğrenilince kalıcı olarak Büyüler sekmesine eklenir');
    }
  } else if (item.kind === 'scroll' && item.scrollGlyph) {
    const eff = engine.getIdentifiedScrollEffect(item);
    if (eff) {
      const info = SCROLL_EFFECT_INFO[eff];
      primaryLabel = 'Tanınmış Parşömen';
      primaryVal = info.name;
      primaryCls = info.good ? 'mag' : 'dmg';
      passives.push('Büyü öğrenmeden ve Büyü Gücü gerekmeden tek seferde çalışır');
    } else {
      primaryLabel = 'Parşömen Durumu';
      primaryVal = 'Bilinmeyen Sembol';
      primaryCls = 'gold';
      passives.push('Okuyarak veya Tanıma Parşömeni ile sembolün etkisini bu oyun boyunca öğrenirsin');
    }
  } else if (item.kind === 'artifact') {
    const ch = item.charge ?? 0;
    const maxCh = item.maxCharge ?? 1;
    primaryLabel = 'Aktif Yetenek';
    primaryVal = ch >= maxCh ? `Dolum ${ch} / ${maxCh} (Hazır)` : `Dolum ${ch} / ${maxCh} (Savaş/Oda)`;
    primaryCls = 'mag';
  } else if (item.kind === 'food') {
    primaryLabel = 'Beslenme';
    primaryVal = `+${item.power} Tokluk`;
    primaryCls = 'def';
    const meal = mealOf(item), left = engine.state.hero.meal;
    if (meal) {
      passives.push(...mealLines(meal).slice(1));
      if (meal.buff && left && left.id !== meal.id) passives.push(`${MEALS[left.id].name} etkisinin yerini alır`);
      else if (meal.buff && left) passives.push(`Süren etkiyi ${MEAL_LAST} tura tamamlar`);
    } else if (item.visual === 'food_apple') passives.push('+2 Can');
    else if (item.visual === 'food_herb') passives.push('+3 Can');
    if (ingredientOf(item)) passives.push('Kamp ateşinde ya da bir alevin yanında pişer');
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
    primaryLabel = item.chestTier ? 'Sandık Anahtarı' : 'Kapı Anahtarı';
    primaryVal = item.chestTier === 'diamond' ? 'Elmas Sandık' : item.chestTier ? 'Altın Sandık' : 'Kapı kilitler';
    primaryCls = item.chestTier === 'diamond' ? 'mag' : 'gold';
    if (item.chestTier) passives.push('Kilitli sandığa yaklaşınca otomatik kullanılır');
    passives.push('Kapalı bir kapının yanında kapıyı kilitler. Canavar kapıyı kırarsa anahtar da kırılır');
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
      diff: cmp('weight'), low: true,
    });
  }
  const coat = coatLabel(item);
  if (coat) rows.push({ lbl: 'Kaplama', val: coat.text, color: coat.color });
  if (item.bonusEvade) rows.push({ lbl: 'Kaçınma', val: `+%${item.bonusEvade}`, color: '#8af2b8', diff: cmp('bonusEvade') });
  if (item.bonusProtection) rows.push({ lbl: 'Büyü Koruması', val: `+%${item.bonusProtection}`, color: '#6be4ff', diff: cmp('bonusProtection') });
  if (item.bonusHp) rows.push({ lbl: 'Maks. Can', val: `+${item.bonusHp}`, color: '#8af2b8', diff: cmp('bonusHp') });
  if (item.bonusMp) rows.push({ lbl: 'Maks. Mana', val: `+${item.bonusMp}`, color: '#6be4ff', diff: cmp('bonusMp') });
  if (item.bonusMaxWeight) rows.push({ lbl: 'Taşıma Kapasitesi', val: `+${item.bonusMaxWeight} Yük`, color: '#f2be54', diff: cmp('bonusMaxWeight') });
  if (item.bonusMaxSpeed) rows.push({ lbl: 'Maks. Hız', val: `+${item.bonusMaxSpeed}`, color: '#6be4ff', diff: cmp('bonusMaxSpeed') });
  if (item.bonusMinDmg !== undefined) {
    rows.push({ lbl: 'Taban Hasar', val: item.bonusMinDmg === 0 ? '+0 (+1/Geliştirme)' : `+${item.bonusMinDmg}`, color: '#ffba8c' });
  }
  if (item.bonusMaxDmg !== undefined) {
    rows.push({ lbl: 'Tavan Hasar', val: item.bonusMaxDmg === 0 ? '+0 (+1/Geliştirme)' : `+${item.bonusMaxDmg}`, color: '#ffba8c' });
  }
  if (item.bonusCritChance) rows.push({ lbl: 'Kritik Şans', val: `+%${item.bonusCritChance}`, color: '#f2be54', diff: cmp('bonusCritChance') });
  if (item.bonusCritDmg) rows.push({ lbl: 'Kritik Hasar', val: `+%${item.bonusCritDmg}`, color: '#f2be54', diff: cmp('bonusCritDmg') });
  if (item.bonusSight) rows.push({ lbl: 'Görüş Menzili', val: `+${item.bonusSight}`, color: '#6be4ff', diff: cmp('bonusSight') });
  if (item.bonusStealth) rows.push({ lbl: 'Gürültü', val: `-${item.bonusStealth} Kare`, color: '#8af2b8', diff: cmp('bonusStealth') });
  if (item.bonusStr) rows.push({ lbl: 'Güç', val: `+${item.bonusStr}`, color: '#f2be54', diff: cmp('bonusStr') });
  if (item.bonusInt) rows.push({ lbl: 'Zeka', val: `+${item.bonusInt}`, color: '#6be4ff', diff: cmp('bonusInt') });
  if (item.bonusMagicPowerPct) rows.push({ lbl: 'Büyü Gücü', val: `+%${item.bonusMagicPowerPct}`, color: '#6be4ff', diff: cmp('bonusMagicPowerPct') });
  if (item.bonusElement && item.bonusElementDmgPct) {
    const em = ELEMENT_META[item.bonusElement];
    rows.push({ lbl: `${em.label} Büyü Hasarı`, val: `+%${item.bonusElementDmgPct}`, color: em.color });
  }
  if (item.bonusAgi) rows.push({ lbl: 'Çeviklik', val: `+${item.bonusAgi}`, color: '#8af2b8', diff: cmp('bonusAgi') });
  if (item.lifesteal) passives.push(`Vuruş başına +${item.lifesteal} Can çalar`);
  if (item.onHitKnockback) passives.push(`Vuruşta %${itemPushPct(item)} ihtimalle düşmanı iter`);
  if (item.waterSplashLevel) {
    const side = item.waterSplashLevel * 2 - 1;
    passives.push(`Vuruşta rakibin altını ${side}×${side} kare suya çevirir`);
  }
  if (item.armorPenPct) passives.push(`Düşmanın fiziksel Korumasının %${item.armorPenPct} kadarını görmezden gelir`);
  if (item.magicPenPct) passives.push(`Düşmanın Büyü Korumasının tesirini %${item.magicPenPct} düşürür`);
  if (item.luckDropPct || item.luckHighTierPct) {
    passives.push(`Eşya düşme +%${item.luckDropPct ?? 0} · Yüksek kalite +%${item.luckHighTierPct ?? 0}`);
  }
  const allElemVal =
    item.resistFire &&
    item.resistFire === item.resistWater &&
    item.resistFire === item.resistEarth &&
    item.resistFire === item.resistAir &&
    item.resistFire === item.resistElectric &&
    item.resistFire === item.resistDark &&
    item.resistFire === item.resistLight
      ? item.resistFire
      : 0;
  if (allElemVal > 0) {
    rows.push({ lbl: 'Tüm Element Direnci', val: `+%${allElemVal}`, color: '#9bf5d8' });
  } else {
    if (item.resistDark) rows.push({ lbl: 'Karanlık Direnci', val: `+%${item.resistDark}`, color: '#b678ff' });
    if (item.resistLight) rows.push({ lbl: 'Aydınlık Direnci', val: `+%${item.resistLight}`, color: '#ffe787' });
    if (item.resistFire) rows.push({ lbl: 'Ateş Direnci', val: `+%${item.resistFire}`, color: '#ff784f' });
    if (item.resistWater) rows.push({ lbl: 'Su Direnci', val: `+%${item.resistWater}`, color: '#4dc8ff' });
    if (item.resistEarth) rows.push({ lbl: 'Toprak Direnci', val: `+%${item.resistEarth}`, color: '#c99c5b' });
    if (item.resistAir) rows.push({ lbl: 'Hava Direnci', val: `+%${item.resistAir}`, color: '#9bf5d8' });
    if (item.resistElectric) rows.push({ lbl: 'Elektrik Direnci', val: `+%${item.resistElectric}`, color: '#5ee6ff' });
  }
  if (item.enchant && item.enchant > 0) {
    rows.push({ lbl: 'Geliştirme', val: `+${item.enchant} / +${MAX_ENCHANT}`, color: '#5ef59b' });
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
    p.innerHTML = `<span>${primaryLabel}</span><span>${primaryVal}${diffBadge(primaryDiff)}</span>`;
    box.appendChild(p);
  }
  for (const r of rows) {
    const row = document.createElement('div');
    row.className = 'is-row';
    const colStyle = r.color ? ` style="color:${r.color}"` : '';
    row.innerHTML = `<span class="lbl">${r.lbl}</span><span class="val"${colStyle}>${r.val}${diffBadge(r.diff ?? 0, r.low)}</span>`;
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
  if (engine.isItemKnownCursed(item) && item.curseId) {
    const ci = CURSE_INFO[item.curseId];
    const cb = document.createElement('div');
    cb.className = 'is-curse-box';
    cb.textContent = `LANETLİ: ${ci.name} — ${ci.desc}`;
    box.appendChild(cb);
  }
  return box;
}

function summarizeItemQuickStat(item: Item): string {
  if (!engine.isItemIdentified(item)) {
    return engine.isItemKnownCursed(item) ? 'Bilinmiyor · LANETLİ!' : 'Özellikleri bilinmiyor';
  }
  const bits: string[] = [];
  if (item.kind === 'weapon' && (item.maxDmg !== undefined || item.dmg !== undefined)) {
    const dt = item.dmgType ? DMG_TYPE_LABELS[item.dmgType] : 'Ezme';
    const eff = engine.getEffectiveWeaponDamage(item);
    bits.push(`${eff.min}–${eff.max} ${dt}`);
    if (item.ranged) bits.push(`Menzil ${item.range ?? 4}`);
    else if (item.range && item.range > 1) bits.push(`${item.range} Kare`);
  }
  if (item.prot !== undefined && item.prot > 0) {
    bits.push(`${item.prot} Koruma`);
  }
  if (item.kind === 'artifact') bits.push(`Şarj ${item.charge ?? 0}/${item.maxCharge ?? 1}`);
  if (item.bonusEvade) bits.push(`+%${item.bonusEvade} Kaçınma`);
  if (item.bonusProtection) bits.push(`+%${item.bonusProtection} BK`);
  if (item.bonusHp) bits.push(`+${item.bonusHp} Can`);
  if (item.bonusMp) bits.push(`+${item.bonusMp} Mana`);
  if (item.bonusMaxWeight) bits.push(`+${item.bonusMaxWeight} Yük Kap.`);
  if (item.bonusMaxSpeed) bits.push(`+${item.bonusMaxSpeed} Hız`);
  if (item.bonusMinDmg !== undefined) bits.push(item.bonusMinDmg === 0 ? '+0 (+1/Gel.) Taban' : `+${item.bonusMinDmg} Taban`);
  if (item.bonusMaxDmg !== undefined) bits.push(item.bonusMaxDmg === 0 ? '+0 (+1/Gel.) Tavan' : `+${item.bonusMaxDmg} Tavan`);
  if (item.bonusCritChance) bits.push(`+%${item.bonusCritChance} Krit`);
  if (item.bonusCritDmg) bits.push(`+%${item.bonusCritDmg} Krit Hasar`);
  if (item.bonusStr) bits.push(`+${item.bonusStr} Güç`);
  if (item.bonusInt) bits.push(`+${item.bonusInt} Zeka`);
  if (item.bonusMagicPowerPct) bits.push(`+%${item.bonusMagicPowerPct} BG`);
  if (item.bonusElement && item.bonusElementDmgPct) {
    bits.push(`+%${item.bonusElementDmgPct} ${ELEMENT_META[item.bonusElement].label} Hasarı`);
  }
  if (item.bonusAgi) bits.push(`+${item.bonusAgi} Çev`);
  if (item.bonusSight) bits.push(`+${item.bonusSight} Görüş`);
  if (item.bonusStealth) bits.push(`-${item.bonusStealth} Gürültü`);
  if (item.lifesteal) bits.push(`+${item.lifesteal} Can Çalma`);
  if (item.onHitKnockback) bits.push(`%${itemPushPct(item)} İtme`);
  if (item.waterSplashLevel) bits.push(`${item.waterSplashLevel * 2 - 1}×${item.waterSplashLevel * 2 - 1} Su Banyosu`);
  if (item.armorPenPct) bits.push(`%${item.armorPenPct} Zırh Delme`);
  if (item.magicPenPct) bits.push(`%${item.magicPenPct} BK Kırma`);
  if (item.luckDropPct) bits.push(`+%${item.luckDropPct} Şans`);
  const allElQuick =
    item.resistFire &&
    item.resistFire === item.resistWater &&
    item.resistFire === item.resistEarth &&
    item.resistFire === item.resistAir &&
    item.resistFire === item.resistElectric &&
    item.resistFire === item.resistDark &&
    item.resistFire === item.resistLight
      ? item.resistFire
      : 0;
  if (allElQuick > 0) {
    bits.push(`+%${allElQuick} Tüm Element`);
  } else {
    if (item.resistFire) bits.push(`+%${item.resistFire} Ateş`);
    if (item.resistWater) bits.push(`+%${item.resistWater} Su`);
    if (item.resistEarth) bits.push(`+%${item.resistEarth} Toprak`);
    if (item.resistAir) bits.push(`+%${item.resistAir} Hava`);
    if (item.resistElectric) bits.push(`+%${item.resistElectric} Elektrik`);
    if (item.resistDark) bits.push(`+%${item.resistDark} Karanlık`);
    if (item.resistLight) bits.push(`+%${item.resistLight} Aydınlık`);
  }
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

      const icoWrap = document.createElement('div');
      icoWrap.className = `slot-pick-ico${engine.isItemKnownCursed(it) ? ' cursed-slot' : ''}`;
      const slotBg = getItemSlotBackground(it);
      if (slotBg) icoWrap.style.background = slotBg;
      const cv = document.createElement('canvas');
      cv.width = 68; cv.height = 68;
      drawItemIcon(cv.getContext('2d')!, it.visual, 68, it.quality ?? -1, null, it.bonusElement, it.bookTier ?? 1);
      icoWrap.appendChild(cv);
      if (!engine.isItemIdentified(it)) {
        const ub = document.createElement('span');
        ub.className = 'unid-badge';
        ub.textContent = '?';
        icoWrap.appendChild(ub);
      } else if (it.enchant && it.enchant > 0) {
        const eb = document.createElement('span');
        eb.className = 'enchant-badge';
        eb.textContent = `+${it.enchant}`;
        icoWrap.appendChild(eb);
      }
      mainBtn.appendChild(icoWrap);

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
      const over = engine.getEquipOverload(it.id, slotKey);
      if (over) {
        row.classList.add('too-heavy');
        statEl.textContent = `Çok ağır: yükün ${over.weight}/${over.max} olur`;
      }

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
  itemPopupGuardUntil = performance.now() + 340;
  itemPopupOverlay.classList.remove('show');
}

function openLearnedSpellPopup(spellId: number): void {
  const sp = engine.getLearnedSpellById(spellId);
  if (!sp) return;
  popupItemId = null;
  popupPreferredSlot = undefined;
  itemPopupGuardUntil = performance.now() + 360;
  renderLearnedSpellPopup(sp);
  itemPopupOverlay.classList.add('show');
}

function renderLearnedSpellPopup(sp: LearnedSpell): void {
  itemPopupBody.innerHTML = '';
  const meta = ELEMENT_META[sp.spellElement];
  const sDmg = engine.getSpellScaledDmg(sp);

  const head = document.createElement('div');
  head.className = 'ins-head';
  const icoBox = document.createElement('div');
  icoBox.className = 'ins-icon';
  icoBox.style.background = 'linear-gradient(180deg, #131c30 0%, #0b101d 100%)';
  const cv = document.createElement('canvas');
  cv.width = 100; cv.height = 100; cv.style.width = '50px'; cv.style.height = '50px';
  drawSpellIcon(cv.getContext('2d')!, sp.spellId, sp.spellElement, 100);
  icoBox.appendChild(cv);

  const txt = document.createElement('div');
  const title = document.createElement('div');
  title.className = 'ins-title';
  title.textContent = sp.name;
  txt.appendChild(title);

  const sub = document.createElement('div');
  sub.className = 'ins-sub';
  sub.textContent = `Öğrenilen Büyü · ${meta.label} · ${BOOK_TIER_LABELS[sp.bookTier]}`;
  txt.appendChild(sub);

  head.appendChild(icoBox);
  head.appendChild(txt);
  itemPopupBody.appendChild(head);

  const desc = document.createElement('div');
  desc.className = 'ins-desc';
  desc.textContent = sp.desc;
  itemPopupBody.appendChild(desc);

  const box = document.createElement('div');
  box.className = 'item-stat-list';
  const cdLeft = engine.getSpellCooldown(sp.spellId);
  box.innerHTML = `
    ${sp.dmg > 0 ? `<div class="is-primary mag"><span>Hasar (${meta.label})</span><span>${sDmg}</span></div>` : `<div class="is-primary mag"><span>Rol</span><span>${sp.selfCast && sp.spellId !== 'soul_bind' ? 'Destek / Dönüşüm' : 'Kontrol / Çağrı'}</span></div>`}
    <div class="is-row"><span class="lbl">Mana Bedeli</span><span class="val" style="color:${costColor(sp)}">${costText(sp)}</span></div>
    ${sp.castTurns ? `<div class="is-row"><span class="lbl">Yoğunlaşma (Cast)</span><span class="val" style="color:#ffe082">${sp.castTurns} Tur</span></div>` : ''}
    ${sp.cooldown ? `<div class="is-row"><span class="lbl">Bekleme Süresi</span><span class="val" style="color:${cdLeft > 0 ? '#ff7a92' : '#9bf5d8'}">${cdLeft > 0 ? `${cdLeft} / ${sp.cooldown} Tur` : `${sp.cooldown} Tur`}</span></div>` : ''}
    ${sp.sealedMp ? `<div class="is-row"><span class="lbl">Mühürlü Mana</span><span class="val" style="color:#c796ff">~${sp.sealedMp} MP</span></div>` : ''}
    <div class="is-row"><span class="lbl">Menzil</span><span class="val" style="color:#6be4ff">${sp.selfCast ? 'Kendisi' : sp.range}</span></div>
    <div class="is-row"><span class="lbl">Element</span><span class="val" style="color:${meta.color}">${meta.label}</span></div>
  `;
  itemPopupBody.appendChild(box);

  const actions = document.createElement('div');
  actions.className = 'act-grid';

  const castBtn = document.createElement('button');
  castBtn.className = 'ibtn primary';
  castBtn.textContent = 'Büyü Yap';
  castBtn.addEventListener('click', () => {
    closeItemPopup();
    closeSlotPicker();
    closeBagOverlay();
    enterSpellAimMode(sp);
  });

  const beltBtn = document.createElement('button');
  beltBtn.className = 'ibtn gold';
  beltBtn.textContent = 'Kemere Ata';
  beltBtn.addEventListener('click', () => {
    closeItemPopup();
    closeSlotPicker();
    closeBagOverlay();
    setBeltAssignMode(sp.id);
    renderGroundPickupButton();
  });

  actions.appendChild(castBtn);
  actions.appendChild(beltBtn);
  itemPopupBody.appendChild(actions);
}

function handleReadScroll(scrollId: number, closeModals = false): void {
  const res = engine.readScroll(scrollId);
  if (res.needsModal === 'identify' && res.scrollId !== undefined) {
    syncHUD();
    enterBagTargetMode('identify', res.scrollId, 'Tanıma Parşömeni', !!res.wasUnidentified);
    return;
  }
  if (res.needsModal === 'trinket' && res.scrollId !== undefined) {
    syncHUD();
    enterBagTargetMode('upgrade_trinket', res.scrollId, 'Takı Güçlendirme', !!res.wasUnidentified);
    return;
  }
  if (res.needsModal === 'remove_curse' && res.scrollId !== undefined) {
    syncHUD();
    enterBagTargetMode('remove_curse', res.scrollId, 'Lanet Kaldırma', !!res.wasUnidentified);
    return;
  }
  if (res.needsModal === 'transmute' && res.scrollId !== undefined) {
    syncHUD();
    enterBagTargetMode('transmute', res.scrollId, 'Dönüştürme', !!res.wasUnidentified);
    return;
  }
  if (res.acted) {
    if (closeModals) {
      closeItemPopup();
      closeSlotPicker();
      closeBagOverlay();
    }
    flushEventsAndSyncUI();
  } else {
    syncHUD();
    if (bagOverlay.classList.contains('show')) renderBag();
    if (popupItemId === scrollId) renderItemPopup();
  }
}

function openItemPopup(itemId: number, preferredSlot?: EquipSlotKey): void {
  popupItemId = itemId;
  popupPreferredSlot = preferredSlot;
  itemPopupGuardUntil = performance.now() + 360;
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
  const pBg = getItemSlotBackground(item);
  if (pBg) icoBox.style.background = pBg;
  if (engine.isItemKnownCursed(item)) icoBox.style.borderColor = '#c43b57';
  const cv = document.createElement('canvas');
  cv.width = 100; cv.height = 100; cv.style.width = '50px'; cv.style.height = '50px';
  drawItemIcon(
    cv.getContext('2d')!, item.visual, 100, item.quality ?? -1,
    engine.getIdentifiedPotionEffect(item), item.bonusElement,
    item.bookTier ?? 1, engine.getIdentifiedScrollEffect(item)
  );
  icoBox.appendChild(cv);
  if (!engine.isItemIdentified(item)) {
    const ub = document.createElement('span');
    ub.className = 'unid-badge';
    ub.textContent = '?';
    icoBox.appendChild(ub);
  } else if (item.enchant && item.enchant > 0) {
    const eb = document.createElement('span');
    eb.className = 'enchant-badge';
    eb.textContent = `+${item.enchant}`;
    icoBox.appendChild(eb);
  }

  const txt = document.createElement('div');
  const title = document.createElement('div');
  title.className = 'ins-title';
  title.textContent = engine.getItemDisplayName(item);
  txt.appendChild(title);

  const sub = document.createElement('div');
  sub.className = 'ins-sub';
  const kindMap: Record<string, string> = {
    weapon: 'Silah', head: 'Kafa Zırhı', body: 'Gövde Zırhı', boots: 'Ayakkabı',
    trinket: 'Takı', artifact: 'Artifakt', spellbook: 'Büyü Kitabı', scroll: 'Parşömen', potion: 'İksir', food: 'Yiyecek',
    whetstone: 'Bileme Taşı', armorkit: 'Sağlamlaştırma Seti', key: 'Anahtar',
  };
  const parts: string[] = [];
  if (item.kind === 'trinket') {
    parts.push(item.trinketType === 'necklace' ? 'Kolye' : item.trinketType === 'ring' ? 'Yüzük' : 'Takı');
  } else {
    parts.push(kindMap[item.kind] ?? 'Eşya');
  }
  if (item.kind === 'spellbook' && item.bookTier) {
    parts.push(BOOK_TIER_LABELS[item.bookTier]);
  }
  if (item.quality !== undefined && item.kind !== 'potion' && item.kind !== 'scroll' && item.kind !== 'food' && item.kind !== 'whetstone' && item.kind !== 'armorkit' && item.kind !== 'key') {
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
  itemPopupBody.appendChild(buildRoleLine(item));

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
    const ready = (item.charge ?? 0) >= (item.maxCharge ?? 1);
    addBtn(ready ? 'Aktif Et' : `Doluyor (${item.charge ?? 0}/${item.maxCharge ?? 1})`, 'primary', () => {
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
      addBtn(engine.isItemKnownCursed(item) ? 'Lanetli (Çıkarılamaz)' : 'Çıkar', engine.isItemKnownCursed(item) ? 'danger' : '', () => {
        if (engine.unequipSlot(eqSlot)) {
          sfx.equipGear();
          closeItemPopup();
          closeSlotPicker();
        }
        flushEventsAndSyncUI();
        renderBag();
      });
    } else {
      const over = engine.getEquipOverload(item.id, popupPreferredSlot);
      if (over) {
        const why = document.createElement('div');
        why.className = 'too-heavy-note';
        why.innerHTML = `Takarsan yükün <strong>${over.weight}/${over.max}</strong> olur. Güç artır ya da ağır bir parçayı çıkar.`;
        itemPopupBody.appendChild(why);
      }
      addBtn(over ? 'Çok ağır' : item.kind === 'trinket' || item.kind === 'artifact' ? 'Tak' : 'Kuşan', over ? 'off' : 'primary', () => {
        if (over) { openStatTooltip('weight'); return; }
        const ok = engine.equipItem(item.id, popupPreferredSlot);
        if (ok) {
          closeItemPopup();
          closeSlotPicker();
        }
        flushEventsAndSyncUI();
        renderBag();
      });
    }
  } else if (item.kind === 'spellbook') {
    const req = item.intReq ?? 1;
    const spId = item.spellId ?? `${item.spellElement}_${item.bookTier ?? 1}`;
    const alreadyKnown = !item.isBlankBook && engine.getLearnedSpells().some((s) => s.spellId === spId);
    const lbl = item.isBlankBook ? 'Boş Taslak Kitap' : alreadyKnown ? 'Zaten Öğrenildi' : `Öğren (Zeka ${req})`;
    const cls = !item.isBlankBook && !alreadyKnown && engine.getHeroStats().int >= req ? 'primary' : '';
    addBtn(lbl, cls, () => {
      if (engine.learnSpellbook(item.id)) {
        closeItemPopup();
        closeSlotPicker();
        flushEventsAndSyncUI();
        if (bagOverlay.classList.contains('show')) renderBag();
      } else {
        syncHUD();
      }
    });
  } else if (item.kind === 'scroll') {
    addBtn('Oku', 'primary', () => {
      handleReadScroll(item.id, true);
    });
  } else if (item.kind !== 'whetstone' && item.kind !== 'armorkit' && item.kind !== 'key' && item.kind !== 'stone') {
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

  const lockable = item.kind === 'key' ? engine.getEscapeMoves().find((m) => m.kind === 'lock') : undefined;
  if (lockable) addBtn('Kapıyı kilitle', 'primary', () => {
    closeItemPopup();
    closeSlotPicker();
    closeBagOverlay();
    if (engine.lockDoor(lockable.x, lockable.y, item.id)) flushEventsAndSyncUI();
  });

  const heavy = engine.getThrowRange(item) < 1;
  addBtn(heavy ? `Fırlat · ${engine.getThrowStrNeed(item)} Güç` : 'Fırlat', heavy ? 'off' : '', () => {
    if (heavy) return;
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
// UPGRADE & IDENTIFY MODAL (WEAPON / ARMOR / TRINKET MAX +2 / IDENTIFY)
// =========================================================================
type AnvilTab = 'sharpen' | 'coat' | 'melt';
let anvilTab: AnvilTab = 'sharpen';

/** Örs iki iş daha görür: kitabı yakıp silaha elementini işler, metal zırhı eritip asaya güç katar. */
function renderAnvilTabs(ctx: ForgeContext): boolean {
  const h = engine.state.hero;
  const held = engine.getItemById(h.equipment.weapon);
  const isStaff = !!held && getWeaponScaleKind(held.visual) === 'staff';
  const loose = h.inventory.filter((it) => !engine.getEquippedSlotOf(it.id));
  const books = loose.filter((it) => it.kind === 'spellbook' && !!it.spellElement);
  const armors = loose.filter((it) => isMeltableArmor(it));
  const tabs = document.createElement('div');
  tabs.style.cssText = 'display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px;margin-bottom:4px;';
  const addTab = (id: AnvilTab, label: string) => {
    const b = document.createElement('button');
    b.className = `ibtn${anvilTab === id ? ' gold' : ''}`;
    b.style.padding = '8px 2px';
    b.textContent = label;
    b.addEventListener('click', () => { anvilTab = id; openForgeModal(ctx); });
    tabs.appendChild(b);
  };
  addTab('sharpen', 'Bile');
  addTab('coat', `Kitap Yak (${books.length})`);
  addTab('melt', `Zırh Erit (${armors.length})`);
  forgeList.appendChild(tabs);
  if (anvilTab === 'sharpen') return false;

  const coat = anvilTab === 'coat';
  forgeSub.textContent = coat ? 'Kitabın elementi elindeki silaha işler' : 'Metal zırh erir, elindeki asaya Büyü Gücü katar';
  forgeNote.textContent = coat
    ? 'Yeni kaplama eskisini siler. 1. seviye +1–2, 2. seviye +2–3, 3. seviye +3–4 element hasarı.'
    : `Koruma başına +%${MELT_POWER_PER_PROT}, bir asada en çok +%${MAX_MELTED_POWER}.`;
  const say = (msg: string) => {
    const d = document.createElement('div');
    d.className = 'ins-desc';
    d.style.padding = '10px 2px';
    d.textContent = msg;
    forgeList.appendChild(d);
  };
  if (coat && (!held || held.ranged)) { say('Kaplama için eline yakın dövüş silahı al.'); return true; }
  if (!coat && !isStaff) { say('Zırh yalnız asaya güç katar; eline asa al.'); return true; }
  const list = coat ? books : armors;
  if (!list.length) { say(coat ? 'Çantanda yakılacak büyü kitabı yok.' : 'Çantanda eritilecek metal zırh yok.'); return true; }
  for (const it of list) {
    const btn = document.createElement('button');
    btn.className = 'forge-item-btn';
    const cv = document.createElement('canvas');
    cv.width = 88; cv.height = 88;
    drawItemIcon(cv.getContext('2d')!, it.visual, 88, it.quality ?? -1, null, it.bonusElement, it.bookTier ?? 1);
    btn.appendChild(cv);
    const meta = document.createElement('div');
    meta.className = 'forge-meta';
    const nm = document.createElement('div');
    nm.className = 'forge-name';
    nm.textContent = engine.getItemDisplayName(it);
    const pv = document.createElement('div');
    pv.className = 'forge-preview';
    if (coat) {
      const t = it.bookTier ?? 1;
      pv.textContent = `${held!.name}: +${t}–${t + 1} ${ELEMENT_META[it.spellElement!].label}`;
    } else {
      const gain = Math.min(MAX_MELTED_POWER - (held!.meltedPowerPct ?? 0), Math.max(1, it.prot ?? 1) * MELT_POWER_PER_PROT);
      pv.textContent = gain > 0 ? `${held!.name}: +%${gain} Büyü Gücü` : 'Asa daha fazlasını taşımaz';
    }
    meta.appendChild(nm);
    meta.appendChild(pv);
    btn.appendChild(meta);
    btn.addEventListener('click', () => {
      const ok = coat ? engine.coatWeaponWithBook(held!.id, it.id) : engine.meltArmorIntoStaff(held!.id, it.id);
      if (!ok) return;
      forgeOverlay.classList.remove('show');
      activeForgeCtx = null;
      flushEventsAndSyncUI();
    });
    forgeList.appendChild(btn);
  }
  return true;
}

function openForgeModal(ctx: ForgeContext): void {
  activeForgeCtx = ctx;
  forgeTitle.textContent = ctx.label;
  if (ctx.mode === 'weapon') {
    forgeSub.textContent = `Seçtiğin silaha +1 Hasar ekler (en fazla +${MAX_ENCHANT})`;
    forgeNote.textContent = `Tüm silahlar (yakın, yay, asa) +${MAX_ENCHANT} seviyesine kadar yükseltilebilir.`;
  } else if (ctx.mode === 'armor') {
    forgeSub.textContent = `Seçtiğin zırha +1 Koruma ekler (en fazla +${MAX_ENCHANT})`;
    forgeNote.textContent = `Kafa, Gövde ve Ayakkabı zırhları +${MAX_ENCHANT} seviyesine kadar yükseltilebilir.`;
  } else if (ctx.mode === 'trinket') {
    forgeSub.textContent = `Seçtiğin takının bonuslarını +1 güçlendirir (en fazla +${MAX_ENCHANT})`;
    forgeNote.textContent = `Her takı en fazla +${MAX_ENCHANT} seviyesine kadar yükseltilebilir.`;
  } else {
    forgeSub.textContent = 'Kimliğini ortaya çıkarmak istediğin bilinmeyen eşyayı seç';
    forgeNote.textContent = 'Tanınan iksir rengi veya parşömen sembolü bu oyun boyunca hatırlanır.';
  }

  const targets =
    ctx.mode === 'weapon'
      ? engine.state.hero.inventory.filter((it) => canSharpenWeapon(it))
      : ctx.mode === 'armor'
        ? engine.state.hero.inventory.filter((it) => canReinforceArmor(it))
        : ctx.mode === 'trinket'
          ? engine.state.hero.inventory.filter((it) => canUpgradeTrinket(it))
          : engine.getUnidentifiedItems(ctx.scrollId);
  // Show currently equipped items FIRST so they are impossible to miss!
  targets.sort((a, b) => Number(!!engine.getEquippedSlotOf(b.id)) - Number(!!engine.getEquippedSlotOf(a.id)));
  forgeList.innerHTML = '';
  if (ctx.useFloorForge && renderAnvilTabs(ctx)) {
    forgeOverlay.classList.add('show');
    return;
  }

  const slotTurkishLabel: Record<EquipSlotKey, string> = {
    weapon: 'GİYİLİ · SİLAH',
    head: 'GİYİLİ · KAFA',
    body: 'GİYİLİ · GÖVDE',
    boots: 'GİYİLİ · AYAK',
    trinket1: 'TAKILI · TAKI',
    trinket2: 'TAKILI · TAKI',
    artifact1: 'TAKILI',
    artifact2: 'TAKILI',
  };

  if (targets.length === 0) {
    forgeList.insertAdjacentHTML('beforeend', `<div class="ins-desc" style="padding:10px 2px;">${
      ctx.mode === 'weapon'
        ? `Yükseltilebilecek silah bulunamadı (maksimum +${MAX_ENCHANT}).`
        : ctx.mode === 'armor'
          ? `Yükseltilebilecek zırh bulunamadı (maksimum +${MAX_ENCHANT}).`
          : ctx.mode === 'trinket'
            ? `Güçlendirilebilecek takı bulunamadı (maksimum +${MAX_ENCHANT}).`
            : 'Çantanda bilinmeyen iksir veya parşömen kalmadı.'
    }</div>`);
  } else {
    for (const it of targets) {
      const eqSlot = engine.getEquippedSlotOf(it.id);
      const btn = document.createElement('button');
      btn.className = `forge-item-btn${eqSlot ? ' is-equipped' : ''}`;

      const cv = document.createElement('canvas');
      cv.width = 88; cv.height = 88;
      drawItemIcon(
        cv.getContext('2d')!, it.visual, 88, it.quality ?? -1,
        engine.getIdentifiedPotionEffect(it), it.bonusElement,
        it.bookTier ?? 1, engine.getIdentifiedScrollEffect(it)
      );
      btn.appendChild(cv);

      const meta = document.createElement('div');
      meta.className = 'forge-meta';
      const nameRow = document.createElement('div');
      nameRow.className = 'forge-name-row';
      const nameEl = document.createElement('div');
      nameEl.className = 'forge-name';
      nameEl.textContent = engine.getItemDisplayName(it);
      nameRow.appendChild(nameEl);
      if (eqSlot) {
        const badge = document.createElement('span');
        badge.className = 'forge-eq-badge';
        badge.textContent = slotTurkishLabel[eqSlot] ?? 'GİYİLİ';
        nameRow.appendChild(badge);
      }

      const prevEl = document.createElement('div');
      prevEl.className = 'forge-preview';
      const nextEnch = (it.enchant ?? 0) + 1;
      if (ctx.mode === 'weapon' && (it.maxDmg !== undefined || it.dmg !== undefined)) {
        const cur = engine.getEffectiveWeaponDamage(it, 0);
        const nxt = engine.getEffectiveWeaponDamage(it, 1);
        prevEl.textContent = `Hasar: ${cur.min}–${cur.max}  →  ${nxt.min}–${nxt.max}  (+${nextEnch})`;
      } else if (ctx.mode === 'armor' && it.prot !== undefined) {
        prevEl.textContent = `Koruma: ${it.prot}  →  ${it.prot + 1}  (+${nextEnch})`;
      } else if (ctx.mode === 'trinket') {
        prevEl.textContent = `${summarizeItemQuickStat(it)}  →  +${nextEnch}`;
      } else {
        prevEl.textContent = it.kind === 'potion' ? 'Bilinmeyen İksir — Tanı' : 'Bilinmeyen Parşömen — Tanı';
      }

      meta.appendChild(nameRow);
      meta.appendChild(prevEl);
      btn.appendChild(meta);

      btn.addEventListener('click', () => {
        if (!activeForgeCtx) return;
        let ok = false;
        if (activeForgeCtx.mode === 'weapon') {
          ok = engine.sharpenTarget(it.id, activeForgeCtx.whetstoneId, !!activeForgeCtx.useFloorForge);
        } else if (activeForgeCtx.mode === 'armor') {
          ok = engine.reinforceArmorTarget(it.id, activeForgeCtx.armorKitId, !!activeForgeCtx.useFloorArmory);
        } else if (activeForgeCtx.mode === 'trinket' && activeForgeCtx.scrollId !== undefined) {
          ok = engine.upgradeTrinketWithScroll(it.id, activeForgeCtx.scrollId);
        } else if (activeForgeCtx.mode === 'identify' && activeForgeCtx.scrollId !== undefined) {
          ok = engine.identifyItemWithScroll(it.id, activeForgeCtx.scrollId);
        }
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

function startFreshMode(mode: GameMode, depth = 1, starter?: StarterChoice): void {
  testOverlay.classList.remove('show');
  mainMenuScreen.classList.remove('show');
  deathOverlay.classList.remove('show');
  victoryOverlay.classList.remove('show');
  starterPickerOverlay.classList.remove('show');
  tutorialAnswered = false;
  modePopover.classList.remove('show');
  cancelWalk();
  speedArmed = false;
  spellBeltCycleSlot = 0;
  setBeltAssignMode(null);
  clearRangedLock();
  engine.restart(undefined, mode, depth, starter);
  setSessionPotionShapes(engine.state.potionShapes);
  renderer.snapToState(engine.state);
  syncHUD();
  // 30. Show 2s Biome Entry Threshold vignette when entering Kat 1, 6, 11, 16, or 21!
  if (mode === 'dungeon' && (depth === 1 || depth === 6 || depth === 11 || depth === 16 || depth === 21)) {
    const b = getBiome(depth);
    const reg = getRegionInfo(depth);
    drawBiomeDescentScene(floorFadeArt.getContext('2d')!, b.id);
    floorFadeArt.classList.add('show');
    floorFadeTitle.textContent = `KAT ${depth}`;
    floorFadeSub.textContent = reg.name;
    floorFade.classList.add('active');
    isTransitioning = true;
    window.setTimeout(() => {
      floorFade.classList.remove('active');
      window.setTimeout(() => {
        floorFadeArt.classList.remove('show');
        isTransitioning = false;
      }, 280);
    }, 1750);
  }
}

// =========================================================================
// STARTER ITEM PICKER (CHOOSE 1 SINGLE STARTING ITEM + ELEMENT FOR SPELLBOOK)
// =========================================================================
let selectedStarter = STARTER_OPTIONS[0];

function renderStarterPicker(): void {
  const icon = (visual: VisualStyleId, quality: ItemQuality, size: number): HTMLCanvasElement => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    drawItemIcon(cv.getContext('2d')!, visual, size, quality);
    return cv;
  };
  const strip = document.createElement('div');
  strip.className = 'starter-strip';
  strip.setAttribute('aria-live', 'polite');
  const grid = document.createElement('div');
  grid.className = 'starter-grid';
  const cells = STARTER_OPTIONS.map((opt) => {
    const b = document.createElement('button');
    b.className = 'starter-cell';
    b.setAttribute('aria-label', opt.label);
    b.appendChild(icon(opt.visual, opt.quality, 96));
    b.addEventListener('click', () => select(opt));
    grid.appendChild(b);
    return b;
  });
  const select = (opt: StarterOptionSpec) => {
    selectedStarter = opt;
    STARTER_OPTIONS.forEach((o, i) => {
      cells[i].classList.toggle('selected', o === opt);
      cells[i].setAttribute('aria-pressed', String(o === opt));
    });
    const text = document.createElement('div');
    text.innerHTML = `<strong>${opt.label}</strong><small>${opt.sub}</small>`;
    strip.replaceChildren(icon(opt.visual, opt.quality, 96), text);
  };
  select(selectedStarter);
  starterList.replaceChildren(strip, grid);
}

function openStarterPicker(): void {
  renderStarterPicker();
  starterPickerOverlay.classList.add('show');
  if (tutorialMode() === 'ask' && !tutorialAnswered) tutorialOverlay.classList.add('show');
}

/** Öğretici sorusu: "Olmasın" denince bir daha sorulmaz, ayarlardan değişir. */
const tutorialOverlay = document.getElementById('tutorialOverlay')!;
const btnTutorialToggle = document.getElementById('btnTutorialToggle')!;
let tutorialAnswered = false;
function syncTutorialButton(): void {
  btnTutorialToggle.textContent = `Öğretici: ${tutorialMode() === 'off' ? 'Kapalı' : 'Açık'}`;
}
function answerTutorial(on: boolean): void {
  tutorialAnswered = true;
  setTutorial(on ? 'ask' : 'off');
  syncTutorialButton();
  tutorialOverlay.classList.remove('show');
}
document.getElementById('btnTutorialYes')!.addEventListener('click', () => answerTutorial(true));
document.getElementById('btnTutorialNo')!.addEventListener('click', () => answerTutorial(false));
btnTutorialToggle.addEventListener('click', () => {
  setTutorial(tutorialMode() === 'off' ? 'on' : 'off');
  if (tutorialMode() === 'off') hideTipToast();
  syncTutorialButton();
});
syncTutorialButton();

// =========================================================================
// INTERACTIVE EXPLORED DUNGEON MAP OVERLAY (M)
// =========================================================================
let mapTransform = { offX: 0, offY: 0, cell: 6 };

function renderDungeonMap(): void {
  const f = engine.state.floor;
  const h = engine.state.hero;
  const W = mapCanvas.width;
  const H = mapCanvas.height;

  // Compute bounding box of explored tiles so the map zooms nicely to fit!
  let minX = f.width, minY = f.height, maxX = 0, maxY = 0;
  let totalWalkable = 0;
  let exploredWalkable = 0;
  for (let y = 0; y < f.height; y++) {
    for (let x = 0; x < f.width; x++) {
      const idx = y * f.width + x;
      const t = f.tiles[idx] as Tile;
      if (t !== Tile.Void && t !== Tile.Wall && t !== Tile.SecretDoor) {
        totalWalkable++;
        if (f.explored[idx] === 1) exploredWalkable++;
      }
      if (f.explored[idx] === 1 && t !== Tile.Void) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (minX > maxX) { minX = 0; maxX = f.width - 1; minY = 0; maxY = f.height - 1; }
  minX = Math.max(0, minX - 1);
  minY = Math.max(0, minY - 1);
  maxX = Math.min(f.width - 1, maxX + 1);
  maxY = Math.min(f.height - 1, maxY + 1);

  const spanW = Math.max(12, maxX - minX + 1);
  const spanH = Math.max(12, maxY - minY + 1);
  const cell = Math.max(8, Math.floor(Math.min((W - 20) / spanW, (H - 20) / spanH)));
  const offX = Math.floor((W - spanW * cell) / 2) - minX * cell;
  const offY = Math.floor((H - spanH * cell) / 2) - minY * cell;
  mapTransform = { offX, offY, cell };

  const pct = totalWalkable > 0 ? Math.round((exploredWalkable / totalWalkable) * 100) : 0;
  const reg = getRegionInfo(Math.max(1, f.depth));
  mapTitle.textContent = engine.getGameMode() === 'dungeon'
    ? `HARİTA · KAT ${f.depth} (${reg.name})`
    : `HARİTA · ${getLocationLabel()}`;
  mapSub.textContent = `Keşif %${pct} · Yürümek için keşfedilmiş bir kareye dokun`;

  mapCtx.fillStyle = '#06080f';
  mapCtx.fillRect(0, 0, W, H);

  const stone = getFloorStone(f.depth);
  const [stoneFloor, stoneFloorDim, stoneWall, stoneWallDim] = ['#273046', '#171d2c', '#556385', '#323c54'].map((c) => toneHex(c, stone));

  // 1. Crisp Architectural Terrain Layer
  const specialTiles: Array<{ x: number; y: number; tile: Tile }> = [];
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const idx = y * f.width + x;
      if (f.explored[idx] !== 1) continue;
      const t = f.tiles[idx] as Tile;
      if (t === Tile.Void) continue;
      const vis = f.visible[idx] === 1;
      const px = offX + x * cell;
      const py = offY + y * cell;

      let col = vis ? stoneFloor : stoneFloorDim;
      if (t === Tile.Wall || t === Tile.SecretDoor) col = vis ? stoneWall : stoneWallDim;
      else if (t === Tile.Pillar) col = vis ? stoneFloor : stoneFloorDim;
      else if (t === Tile.Water) col = vis ? '#2373b8' : '#15436b';
      else if (t === Tile.Chasm) col = vis ? '#04050a' : '#020306';
      else if (t === Tile.DeepWater) col = vis ? '#0f4460' : '#0a2c40';
      else if (t === Tile.WaterHeal) col = vis ? '#269977' : '#175946';
      else if (t === Tile.WaterMana) col = vis ? '#3e62cc' : '#243a7a';
      else if (t === Tile.FrozenWater) col = vis ? '#6be0fa' : '#34768f';
      else if (t === Tile.Grass) col = vis ? '#2f7a4b' : '#1b472d';
      else if (t === Tile.GrassTrampled) col = vis ? '#386342' : '#223b28';
      else if (t === Tile.Bridge) col = vis ? '#8f5e32' : '#57391f';
      else if (t === Tile.CarpetRed) col = vis ? '#96233b' : '#571523';
      else if (t === Tile.ForgeFloor) col = vis ? '#472f2a' : '#2b1c19';
      else if (t === Tile.ArmoryFloor) col = vis ? '#2e3c57' : '#1c2536';
      else if (t === Tile.ForgeAnvil) col = vis ? '#472f2a' : '#2b1c19';
      else if (t === Tile.ArmorBench) col = vis ? '#2e3c57' : '#1c2536';

      mapCtx.fillStyle = col;
      mapCtx.fillRect(px, py, cell, cell);

      // Architectural details per terrain type
      if (t === Tile.Wall || t === Tile.SecretDoor) {
        mapCtx.fillStyle = vis ? 'rgba(215,228,255,0.16)' : 'rgba(180,198,235,0.08)';
        mapCtx.fillRect(px, py, cell, Math.max(1.5, cell * 0.2));
        mapCtx.fillStyle = 'rgba(5,7,14,0.42)';
        mapCtx.fillRect(px, py + cell - Math.max(1.5, cell * 0.18), cell, Math.max(1.5, cell * 0.18));
      } else if (t === Tile.Pillar) {
        const pad = Math.max(1.5, cell * 0.16);
        mapCtx.fillStyle = vis ? '#8191b8' : '#4d5975';
        mapCtx.fillRect(px + pad, py + pad, cell - pad * 2, cell - pad * 2);
        mapCtx.strokeStyle = '#090b12';
        mapCtx.lineWidth = 1;
        mapCtx.strokeRect(px + pad, py + pad, cell - pad * 2, cell - pad * 2);
      } else if (t === Tile.Water || t === Tile.WaterHeal || t === Tile.WaterMana) {
        mapCtx.strokeStyle = vis ? 'rgba(185,235,255,0.42)' : 'rgba(150,205,235,0.22)';
        mapCtx.lineWidth = Math.max(1, cell * 0.08);
        mapCtx.beginPath();
        mapCtx.moveTo(px + cell * 0.2, py + cell * 0.42);
        mapCtx.lineTo(px + cell * 0.8, py + cell * 0.42);
        mapCtx.moveTo(px + cell * 0.3, py + cell * 0.68);
        mapCtx.lineTo(px + cell * 0.72, py + cell * 0.68);
        mapCtx.stroke();
      } else if (t === Tile.FrozenWater) {
        mapCtx.strokeStyle = 'rgba(255,255,255,0.55)';
        mapCtx.lineWidth = Math.max(1, cell * 0.08);
        mapCtx.beginPath();
        mapCtx.moveTo(px + cell * 0.22, py + cell * 0.75);
        mapCtx.lineTo(px + cell * 0.75, py + cell * 0.22);
        mapCtx.stroke();
      } else if (t === Tile.Grass) {
        mapCtx.strokeStyle = vis ? '#5fd484' : '#35784d';
        mapCtx.lineWidth = Math.max(1, cell * 0.09);
        mapCtx.beginPath();
        mapCtx.moveTo(px + cell * 0.32, py + cell * 0.75);
        mapCtx.lineTo(px + cell * 0.24, py + cell * 0.32);
        mapCtx.moveTo(px + cell * 0.62, py + cell * 0.78);
        mapCtx.lineTo(px + cell * 0.72, py + cell * 0.35);
        mapCtx.stroke();
      } else if (t === Tile.Bridge) {
        mapCtx.strokeStyle = 'rgba(26,14,6,0.48)';
        mapCtx.lineWidth = 1;
        mapCtx.beginPath();
        mapCtx.moveTo(px, py + cell * 0.33); mapCtx.lineTo(px + cell, py + cell * 0.33);
        mapCtx.moveTo(px, py + cell * 0.67); mapCtx.lineTo(px + cell, py + cell * 0.67);
        mapCtx.stroke();
      } else if (t === Tile.DoorClosed || t === Tile.DoorFrozen || t === Tile.DoorLocked) {
        const horiz = (x > 0 && (f.tiles[y * f.width + (x - 1)] === Tile.Wall || f.tiles[y * f.width + (x - 1)] === Tile.SecretDoor))
          || (x < f.width - 1 && (f.tiles[y * f.width + (x + 1)] === Tile.Wall || f.tiles[y * f.width + (x + 1)] === Tile.SecretDoor));
        mapCtx.fillStyle = t === Tile.DoorFrozen ? '#8ef5ff' : '#d49042';
        mapCtx.strokeStyle = '#090b12';
        mapCtx.lineWidth = 1;
        if (horiz) {
          mapCtx.fillRect(px + 1, py + cell * 0.3, cell - 2, cell * 0.4);
          mapCtx.strokeRect(px + 1, py + cell * 0.3, cell - 2, cell * 0.4);
        } else {
          mapCtx.fillRect(px + cell * 0.3, py + 1, cell * 0.4, cell - 2);
          mapCtx.strokeRect(px + cell * 0.3, py + 1, cell * 0.4, cell - 2);
        }
      } else if (t === Tile.DoorOpen) {
        mapCtx.fillStyle = '#9c6e38';
        const j = Math.max(2, cell * 0.22);
        mapCtx.fillRect(px, py, j, j);
        mapCtx.fillRect(px + cell - j, py + cell - j, j, j);
      } else if (t === Tile.CarpetRed) {
        mapCtx.strokeStyle = vis ? 'rgba(242,190,84,0.35)' : 'rgba(242,190,84,0.16)';
        mapCtx.lineWidth = 1;
        mapCtx.strokeRect(px + 1.5, py + 1.5, cell - 3, cell - 3);
      } else if (vis) {
        mapCtx.strokeStyle = 'rgba(255,255,255,0.035)';
        mapCtx.lineWidth = 0.7;
        mapCtx.strokeRect(px + 0.35, py + 0.35, cell - 0.7, cell - 0.7);
      }

      if (t === Tile.StairsDown || t === Tile.ForgeAnvil || t === Tile.ArmorBench || t === Tile.CoatBasin || t === Tile.TrapRevealed || t >= Tile.Barricade) {
        if (t === Tile.DeepWater && !(f.trials ?? []).some((q) => q.x === x && q.y === y)) continue;
        specialTiles.push({ x, y, tile: t });
      }
    }
  }

  // Bölgenin sınavını çözen nesneler haritada da görünür.
  for (const p of f.roomProps ?? []) {
    if (f.explored[p.y * f.width + p.x] !== 1) continue;
    if (p.kind === 'valve' || p.kind === 'smelter' || p.kind === 'memory_altar' || p.kind === 'trial_twin' || p.kind === 'sarcophagus' || p.kind === 'well_stone') specialTiles.push({ x: p.x, y: p.y, tile: Tile.TrialStone });
  }

  const landmarkSz = Math.max(cell * 1.35, 16);
  const itemSz = Math.max(cell * 1.45, 17);
  const actorSz = Math.max(cell * 1.85, 22);

  // 2. Real Landmark Icons (Stairs, Forge Anvil, Armor Bench, Revealed Traps)
  for (const st of specialTiles) {
    const cx = offX + (st.x + 0.5) * cell;
    const cy = offY + (st.y + 0.5) * cell;
    if (st.tile === Tile.StairsDown) {
      mapCtx.fillStyle = 'rgba(255, 224, 102, 0.22)';
      mapCtx.beginPath(); mapCtx.arc(cx, cy, landmarkSz * 0.62, 0, Math.PI * 2); mapCtx.fill();
      mapCtx.save();
      mapCtx.translate(cx - landmarkSz / 2, cy - landmarkSz / 2);
      drawHudIcon(mapCtx, 'stairs', landmarkSz);
      mapCtx.restore();
    } else if (st.tile === Tile.ForgeAnvil) {
      drawMiniAnvilIcon(mapCtx, cx - landmarkSz / 2, cy - landmarkSz / 2, landmarkSz);
    } else if (st.tile === Tile.ArmorBench) {
      drawMiniBenchIcon(mapCtx, cx - landmarkSz / 2, cy - landmarkSz / 2, landmarkSz);
    } else if (st.tile === Tile.CoatBasin) {
      const bp = (f.roomProps ?? []).find((p) => p.kind === 'coat_basin' && p.x === st.x && p.y === st.y);
      if (bp?.oil) drawCoatBasin(mapCtx, cx - landmarkSz / 2, cy - landmarkSz / 2, landmarkSz, bp.oil, bp.used ? 0 : 1, -1, 0);
    } else if (st.tile === Tile.DoorLocked) {
      mapCtx.save();
      mapCtx.translate(cx - landmarkSz / 2, cy - landmarkSz / 2);
      drawItemIcon(mapCtx, (f.blocks ?? []).find((b) => b.x === st.x && b.y === st.y)?.key?.visual ?? 'key_rusty', landmarkSz);
      mapCtx.restore();
    } else if (st.tile === Tile.Rubble) {
      drawRubble(mapCtx, cx - landmarkSz / 2, cy - landmarkSz / 2, landmarkSz, 1, 1, st.x + st.y);
    } else if (st.tile >= Tile.Barricade) {
      drawTrialMarker(mapCtx, f, st.x, st.y, cx - landmarkSz / 2, cy - landmarkSz / 2, landmarkSz);
    } else if (st.tile === Tile.TrapRevealed) {
      drawMiniTrapIcon(mapCtx, cx - landmarkSz * 0.45, cy - landmarkSz * 0.45, landmarkSz * 0.9);
    }
  }

  // 3. Ground Items & Chests (REAL Item Sprites via drawItemIcon!)
  const tileItemGroups = new Map<string, Item[]>();
  for (const it of engine.state.groundItems) {
    if (it.x === undefined || it.y === undefined) continue;
    if (f.explored[it.y * f.width + it.x] !== 1) continue;
    const key = `${it.x},${it.y}`;
    const arr = tileItemGroups.get(key) ?? [];
    arr.push(it);
    tileItemGroups.set(key, arr);
  }
  const itemPriority = (it: Item): number => {
    if (it.kind === 'chest') return 10;
    if (it.kind === 'key') return 9;
    if (it.kind === 'weapon' || it.kind === 'head' || it.kind === 'body' || it.kind === 'boots' || it.kind === 'trinket' || it.kind === 'artifact') return 7;
    if (it.kind === 'spellbook') return 6;
    if (it.kind === 'potion' || it.kind === 'scroll' || it.kind === 'whetstone' || it.kind === 'armorkit') return 5;
    if (it.kind === 'food') return 4;
    return 1;
  };
  for (const arr of tileItemGroups.values()) {
    arr.sort((a, b) => itemPriority(b) - itemPriority(a));
    const top = arr[0];
    const cx = offX + (top.x! + 0.5) * cell;
    const cy = offY + (top.y! + 0.5) * cell;
    // Soft dark backing disc so detailed item icons stay sharp over any floor
    mapCtx.fillStyle = top.kind === 'chest' ? 'rgba(242, 190, 84, 0.25)' : 'rgba(8, 12, 22, 0.65)';
    mapCtx.beginPath(); mapCtx.arc(cx, cy, itemSz * 0.46, 0, Math.PI * 2); mapCtx.fill();
    mapCtx.save();
    mapCtx.translate(cx - itemSz / 2, cy - itemSz / 2);
    if (f.mapped && arr.some((it) => it.trialClue)) {
      mapCtx.strokeStyle = '#e8cd8c'; mapCtx.lineWidth = 1.6;
      mapCtx.beginPath(); mapCtx.arc(itemSz / 2, itemSz / 2, itemSz * 0.56, 0, Math.PI * 2); mapCtx.stroke();
    }
    drawItemIcon(
      mapCtx, top.visual, itemSz, top.quality ?? -1,
      engine.getIdentifiedPotionEffect(top), top.bonusElement,
      top.bookTier ?? 1, engine.getIdentifiedScrollEffect(top)
    );
    mapCtx.restore();
    if (arr.length > 1) {
      mapCtx.fillStyle = '#0a0e18';
      mapCtx.beginPath(); mapCtx.arc(cx + itemSz * 0.34, cy - itemSz * 0.32, 6, 0, Math.PI * 2); mapCtx.fill();
      mapCtx.fillStyle = '#ffe066';
      mapCtx.font = 'bold 9px system-ui, sans-serif';
      mapCtx.textAlign = 'center';
      mapCtx.textBaseline = 'middle';
      mapCtx.fillText(`+${arr.length - 1}`, cx + itemSz * 0.34, cy - itemSz * 0.31);
    }
  }

  // 4b. Weapon Master NPC marker on Minimap!
  if (f.weaponMaster && f.explored[f.weaponMaster.y * f.width + f.weaponMaster.x] === 1) {
    const wx = offX + (f.weaponMaster.x + 0.5) * cell;
    const wy = offY + (f.weaponMaster.y + 0.5) * cell;
    mapCtx.fillStyle = 'rgba(242, 190, 84, 0.28)';
    mapCtx.beginPath(); mapCtx.arc(wx, wy, actorSz * 0.48, 0, Math.PI * 2); mapCtx.fill();
    mapCtx.strokeStyle = '#f2be54';
    mapCtx.lineWidth = 1.5;
    mapCtx.stroke();
    mapCtx.save();
    mapCtx.translate(wx - actorSz * 0.48, wy - actorSz * 0.48);
    mapCtx.scale((actorSz * 0.96) / 100, (actorSz * 0.96) / 100);
    drawWeaponMasterCraft(mapCtx, simTime);
    mapCtx.restore();
  }

  // 4. Traveling Merchant (REAL Merchant Sprite!)
  if (f.merchant && f.explored[f.merchant.y * f.width + f.merchant.x] === 1) {
    const mx = offX + (f.merchant.x + 0.5) * cell;
    const my = offY + (f.merchant.y + 0.5) * cell;
    mapCtx.fillStyle = 'rgba(110, 231, 168, 0.24)';
    mapCtx.beginPath(); mapCtx.arc(mx, my, actorSz * 0.48, 0, Math.PI * 2); mapCtx.fill();
    mapCtx.strokeStyle = '#6ee7a8';
    mapCtx.lineWidth = 1.4;
    mapCtx.stroke();
    mapCtx.save();
    mapCtx.translate(mx - actorSz / 2, my - actorSz * 0.56);
    mapCtx.scale(actorSz / 100, actorSz / 100);
    drawMerchantCraft(mapCtx, simTime);
    mapCtx.restore();
  }

  // 5. Visible Enemies & Memory Echoes (REAL Monster Sprites!)
  for (const en of engine.state.enemies) {
    if (en.kind === 'clan_shade' && en.submerged) continue;
    if (en.hp <= 0) continue;
    const isVis = f.visible[en.y * f.width + en.x] === 1;
    if (isVis) {
      const ex = offX + (en.x + 0.5) * cell;
      const ey = offY + (en.y + 0.5) * cell;
      const sz = en.isBoss ? actorSz * 1.28 : actorSz;
      mapCtx.fillStyle = en.isBoss ? 'rgba(255, 46, 94, 0.32)' : 'rgba(255, 92, 120, 0.22)';
      mapCtx.beginPath(); mapCtx.arc(ex, ey, sz * 0.46, 0, Math.PI * 2); mapCtx.fill();
      mapCtx.strokeStyle = en.isBoss ? '#ffe066' : 'rgba(255, 92, 120, 0.72)';
      mapCtx.lineWidth = en.isBoss ? 1.8 : 1.2;
      mapCtx.stroke();
      mapCtx.save();
      mapCtx.translate(ex - sz / 2, ey - sz * 0.55);
      mapCtx.scale(sz / 100, sz / 100);
      drawMonsterCraft(mapCtx, en.kind, simTime, {
        late: lateStill(en),
        rare: en.rare,
        belly: en.swallowed?.map((it) => it.visual),
        facing: en.facing,
        sleeping: en.state === 'sleeping',
        eliteMod: en.eliteMod,
        bossPhase: en.bossPhase,
      });
      mapCtx.restore();
    } else if (en.echoX !== null && en.echoY !== null && f.explored[en.echoY * f.width + en.echoX] === 1) {
      const ex = offX + (en.echoX + 0.5) * cell;
      const ey = offY + (en.echoY + 0.5) * cell;
      const sz = actorSz * 0.92;
      mapCtx.save();
      mapCtx.globalAlpha = 0.72;
      mapCtx.translate(ex - sz / 2, ey - sz * 0.55);
      mapCtx.scale(sz / 100, sz / 100);
      drawMonsterCraft(mapCtx, en.kind, simTime, { echo: true, facing: en.facing });
      mapCtx.restore();
    }
  }

  // 6. Hero (REAL Equipped Modular Hero Sprite + White-Gold Beacon Ring!)
  const hx = offX + (h.x + 0.5) * cell;
  const hy = offY + (h.y + 0.5) * cell;
  const heroSz = Math.max(actorSz * 1.15, 26);
  mapCtx.fillStyle = 'rgba(255, 224, 102, 0.22)';
  mapCtx.beginPath(); mapCtx.arc(hx, hy, heroSz * 0.5, 0, Math.PI * 2); mapCtx.fill();
  mapCtx.strokeStyle = '#ffe066';
  mapCtx.lineWidth = 2;
  mapCtx.stroke();

  const eq = h.equipment;
  const getEq = (id: number | null) => engine.getItemById(id);
  const head = getEq(eq.head);
  const body = getEq(eq.body);
  const boots = getEq(eq.boots);
  const weapon = getEq(eq.weapon);
  mapCtx.save();
  mapCtx.translate(hx - heroSz / 2, hy - heroSz * 0.56);
  mapCtx.scale(heroSz / 100, heroSz / 100);
  drawHeroModular(mapCtx, {
    head: head?.visual ?? null,
    body: body?.visual ?? null,
    boots: boots?.visual ?? null,
    weapon: weapon?.visual ?? null,
    weaponGrip: weapon ? computeWeaponGrip(weapon.visual, weapon.weight ?? 6, weapon.ranged) : undefined,
    weaponWeight: weapon?.weight,
    headQuality: head?.quality,
    headElement: head?.bonusElement,
    bodyQuality: body?.quality,
    bodyElement: body?.bonusElement,
    bootsQuality: boots?.quality,
    bootsElement: boots?.bonusElement,
    weaponQuality: weapon?.quality,
  }, simTime, { facing: h.facing ?? 1 });
  mapCtx.restore();
}

function openMapModal(): void {
  if (isTransitioning || !engine.state.alive) return;
  cancelWalk();
  setBeltAssignMode(null);
  renderDungeonMap();
  mapOverlay.classList.add('show');
}

function renderTestPanel(): void {
  const mode = engine.getGameMode();
  const sb = engine.state.sandbox ?? { mode, isTestMode: false, revealAll: false, godMode: false, itemQuality: -1 as ItemQuality };
  testModeSub.textContent = mode === 'dummy'
    ? 'Kukla Odası · Nötr İnsan (1/1/1 · 25 Can · 10 Mana)'
    : mode === 'test'
      ? `Test Odası · ${engine.state.enemies.length} Canavar · ${engine.state.groundItems.length} Eşya`
      : `Standart Oyun (Kat ${engine.state.floor.depth})`;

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

    const linkLbl = document.createElement('div');
    linkLbl.className = 'test-sec-lbl';
    linkLbl.textContent = 'Bağlı Katlara İn (7. kat)';
    const linkGrid = document.createElement('div');
    linkGrid.className = 'test-grid-2';
    for (const [kind, name] of [['well', 'Kuyu'], ['dark', RULE_INFO.dark.name], ['flood', RULE_INFO.flood.name]] as const) {
      const b = document.createElement('button');
      b.className = 'ibtn';
      b.dataset.link = kind;
      b.textContent = name;
      b.addEventListener('click', () => {
        cancelWalk();
        testOverlay.classList.remove('show');
        engine.visitLinkedFloor(kind);
        renderer.snapToState(engine.state);
        flushEventsAndSyncUI();
      });
      linkGrid.appendChild(b);
    }
    if (sb.isTestMode) testPanelBody.append(linkLbl, linkGrid);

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
        if (engine.spawnTestEnemyNearHero(m.kind, m.rare)) {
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
      <button class="ibtn" id="tpPotToggle">İksir/Parşömen: ${allPotsKnown ? 'Tanınmış' : 'Gizli'}</button>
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
    desc.textContent = 'Mevcut karakterinle rastgele zindan katı üretebilir veya dilediğinde Test Odasına dönebilirsin.';
    testPanelBody.appendChild(desc);

    const dummyBtn = document.createElement('button');
    dummyBtn.className = 'menu-btn';
    dummyBtn.textContent = 'Kukla Odasına Geç (Standart İnsan)';
    dummyBtn.addEventListener('click', () => {
      startFreshMode('dummy');
      sfx.searchPing();
    });
    testPanelBody.appendChild(dummyBtn);

    const backBtn = document.createElement('button');
    backBtn.className = 'menu-btn gold';
    backBtn.textContent = 'Test Odasına Geç (Karakteri Koru)';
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
    lbl.textContent = 'Rastgele Zindan Katı Üret';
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
  if (isTransitioning || !engine.state.alive || engine.getGameMode() === 'dungeon') return;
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
  const pendingMode = bagTargetMode;
  assignTargetBeltSlot = null;
  bagTargetMode = null;
  bagAssignHint.classList.remove('show');
  btnBagCleanseHero.classList.remove('show');
  closeSlotPicker();
  bagOverlay.classList.remove('show');
  if (pendingMode?.mustConsume) {
    if (engine.wasteScroll(pendingMode.scrollId)) {
      sfx.scrollBurn();
      flushEventsAndSyncUI();
    }
  }
}

function openBag(keepAssign = false): void {
  if (isTransitioning || !engine.state.alive) return;
  cancelWalk();
  setBeltAssignMode(null);
  setThrowMode(null);
  bagTargetMode = null;
  if (!keepAssign) assignTargetBeltSlot = null;
  closeSlotPicker();
  closeItemPopup();
  renderBag();
  bagOverlay.classList.add('show');
}

function openJournal(): void {
  if (isTransitioning) return;
  cancelWalk();
  setBeltAssignMode(null);
  journalTitle.textContent = `Olay Günlüğü · ${getLocationLabel()}`;
  uiLogHistory.innerHTML = '';
  const list = [...engine.state.logs].reverse();
  for (const entry of list) {
    const row = document.createElement('div');
    row.className = `log-hist-row ${entry.tone}`;
    const info = entry.text.startsWith(INFO_MARK);
    if (info) row.classList.add('info-row');
    row.innerHTML = `<small>T${entry.turn}</small>${info ? `<span class="log-tag">${INFO_MARK.trim()}</span>${entry.text.slice(INFO_MARK.length)}` : entry.text}`;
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
  btn.addEventListener('click', (e) => {
    if (bagTargetMode !== null) {
      e.stopPropagation();
      exitBagTargetMode();
      return;
    }
    activeBagTab = (btn as HTMLElement).dataset.tab as BagTab;
    document.querySelectorAll('#bagTabs .tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
    renderBag();
  });
});

btnBagViewBag.addEventListener('click', (e) => {
  e.stopPropagation();
  if (bagTargetMode !== null) { exitBagTargetMode(); return; }
  if (bagViewMode !== 'bag') {
    bagViewMode = 'bag';
    renderBag();
  }
});

btnBagViewSpells.addEventListener('click', (e) => {
  e.stopPropagation();
  if (bagTargetMode !== null) { exitBagTargetMode(); return; }
  if (bagViewMode !== 'spells') {
    bagViewMode = 'spells';
    renderBag();
  }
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
  renderer.startStairsDescent();
  const nextD = engine.state.floor.depth === 0 ? 1 : engine.state.floor.depth + 1;
  const reg = getRegionInfo(nextD);
  const isNewBiome = nextD === 1 || nextD === 6 || nextD === 11 || nextD === 16 || nextD === 21;
  if (isNewBiome) {
    drawBiomeDescentScene(floorFadeArt.getContext('2d')!, getBiome(nextD).id);
    floorFadeArt.classList.add('show');
  } else {
    floorFadeArt.classList.remove('show');
  }
  floorFadeTitle.textContent = nextD > 25 ? 'ZAFER' : `KAT ${nextD}`;
  floorFadeSub.textContent = nextD > 25 ? 'Hatıra Sarayı Aşıldı' : reg.name;
  window.setTimeout(() => floorFade.classList.add('active'), 310);

  window.setTimeout(() => {
    engine.descendStairs();
    renderer.snapToState(engine.state);
    renderer.startStairsArrival();
    flushEventsAndSyncUI();
    window.setTimeout(() => {
      floorFade.classList.remove('active');
      window.setTimeout(() => {
        floorFadeArt.classList.remove('show');
        isTransitioning = false;
      }, 280);
    }, isNewBiome ? 1750 : 220);
  }, 560);
}

/** Süzülme boşluğun üstünde bitti: kahraman düşer, alt katta yere çarpar. */
function fallToNextFloor(): void {
  isTransitioning = true;
  cancelWalk();
  setBeltAssignMode(null);
  const nextD = engine.state.floor.depth + 1;
  floorFadeArt.classList.remove('show');
  floorFadeTitle.textContent = `KAT ${nextD}`;
  floorFadeSub.textContent = getRegionInfo(nextD).name;
  const lead = Math.round(renderer.fallAt * 1000) - 180;
  renderer.fallAt = 0.18;
  window.setTimeout(() => { sfx.fallAway(); renderer.startFall(); }, lead + 180);
  window.setTimeout(() => floorFade.classList.add('active'), lead + 640);
  window.setTimeout(() => {
    engine.finishFall();
    renderer.snapToState(engine.state);
    renderer.startStairsArrival();
    renderer.landHard(engine.state);
    flushEventsAndSyncUI();
    window.setTimeout(() => {
      floorFade.classList.remove('active');
      window.setTimeout(() => { isTransitioning = false; }, 280);
    }, 220);
  }, lead + 940);
}

function openFloorForgeModal(): void {
  anvilTab = 'sharpen';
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

/** Kaplama odası: silahını seç, batır. Bir kez kullanılır. */
function openBasinModal(): void {
  const basin = engine.getAdjacentBasin();
  if (!basin?.oil) return;
  cancelWalk();
  setBeltAssignMode(null);
  setThrowMode(null);
  const def = WEAPON_OILS[basin.oil];
  activeForgeCtx = null;
  forgeTitle.textContent = def.basin;
  forgeSub.textContent = def.rule;
  forgeNote.textContent = 'Bir kez kullanılır. Kaplama tek silahta durur, yenisi eskisini siler.';
  forgeList.innerHTML = '';
  const equipped = engine.state.hero.equipment.weapon;
  const weapons = engine.state.hero.inventory.filter((it) => it.kind === 'weapon')
    .sort((a, b) => Number(b.id === equipped) - Number(a.id === equipped));
  const oiled = weapons.find((it) => it.coatOil);
  if (!weapons.length) forgeList.insertAdjacentHTML('beforeend', '<div class="ins-desc" style="padding:10px 2px;">Yanında silah yok.</div>');
  for (const it of weapons) {
    const btn = document.createElement('button');
    btn.className = `forge-item-btn${it.id === equipped ? ' is-equipped' : ''}`;
    const cv = document.createElement('canvas');
    cv.width = 88; cv.height = 88;
    drawItemIcon(cv.getContext('2d')!, it.visual, 88, it.quality ?? -1, null, it.bonusElement, it.bookTier ?? 1);
    btn.appendChild(cv);
    const meta = document.createElement('div');
    meta.className = 'forge-meta';
    const nameRow = document.createElement('div');
    nameRow.className = 'forge-name-row';
    const nm = document.createElement('div');
    nm.className = 'forge-name';
    nm.textContent = engine.getItemDisplayName(it);
    nameRow.appendChild(nm);
    if (it.id === equipped) {
      const badge = document.createElement('span');
      badge.className = 'forge-eq-badge';
      badge.textContent = 'GİYİLİ · SİLAH';
      nameRow.appendChild(badge);
    }
    const pv = document.createElement('div');
    pv.className = 'forge-preview';
    pv.style.color = def.color;
    const lost = [coatLabel(it)?.text, oiled && oiled !== it ? `${oiled.name}: ${coatLabel(oiled)?.text}` : undefined].filter(Boolean);
    pv.textContent = it.coatOil === basin.oil ? `${def.label} zaten var` : lost.length ? `${def.label} işlenir · ${lost.join(', ')} silinir` : `${def.label} işlenir`;
    btn.disabled = it.coatOil === basin.oil;
    meta.appendChild(nameRow);
    meta.appendChild(pv);
    btn.appendChild(meta);
    btn.addEventListener('click', () => {
      if (!engine.dipWeapon(it.id)) return;
      forgeOverlay.classList.remove('show');
      flushEventsAndSyncUI();
    });
    forgeList.appendChild(btn);
  }
  forgeOverlay.classList.add('show');
}

let chestPick = 0;
function renderChestChoice(): void {
  const choice = engine.state.chestChoice;
  if (!choice) return;
  btnLeaveChest.style.display = choice.prices ? '' : 'none';
  btnTakeChest.textContent = choice.prices ? 'Bedeli öde' : 'Bunu Al';
  chestSub.textContent = choice.prices ? 'Açılmak için birini istiyor' : choice.clan ? (choice.options.length > 1 ? 'Usulünce bitirdin. Birini seç' : 'Bunu senin için klan seçti') : 'Birini seç, ötekiler kaybolur';
  chestTitle.textContent = choice.clan ? `${CLANS[choice.clan].name.toLocaleUpperCase('tr')} ARMAĞANI` : choice.prices ? 'KAN MÜHÜRLÜ SANDIK' : choice.tier === 'diamond' ? 'ELMAS SANDIK' : choice.tier === 'gold' ? 'ALTIN SANDIK' : 'SANDIK';
  chestList.innerHTML = '';
  choice.prices?.forEach((p, idx) => {
    const card = document.createElement('button');
    card.className = `forge-item-btn chest-opt${idx === chestPick ? ' selected' : ''}`;
    const row = document.createElement('div');
    row.className = 'chest-opt-head';
    const cv = document.createElement('canvas');
    cv.width = 88; cv.height = 88;
    const c = cv.getContext('2d')!, it = engine.getItemById(p.itemId ?? null);
    if (it) drawItemIcon(c, it.visual, 88, it.quality ?? -1, null, it.bonusElement, it.bookTier ?? 1);
    if (p.id !== 'item') drawFloatIcon(c, p.id === 'life' ? 'blood' : 'dark', p.id === 'life' ? 44 : 70, p.id === 'life' ? 44 : 68, p.id === 'life' ? 58 : 34);
    const meta = document.createElement('div');
    meta.className = 'forge-meta';
    const name = document.createElement('div');
    name.className = 'forge-name';
    name.textContent = p.title;
    const sub = document.createElement('div');
    sub.className = 'forge-preview';
    sub.textContent = p.text;
    meta.append(name, sub);
    row.append(cv, meta);
    card.appendChild(row);
    card.addEventListener('click', () => { chestPick = idx; renderChestChoice(); });
    chestList.appendChild(card);
  });
  choice.options.forEach((it, idx) => {
    const card = document.createElement('button');
    card.className = `forge-item-btn chest-opt${idx === chestPick ? ' selected' : ''}`;
    const headRow = document.createElement('div');
    headRow.className = 'chest-opt-head';
    const cv = document.createElement('canvas');
    cv.width = 88; cv.height = 88;
    drawItemIcon(cv.getContext('2d')!, it.visual, 88, it.quality ?? -1, engine.getIdentifiedPotionEffect(it), it.bonusElement, it.bookTier ?? 1);
    const meta = document.createElement('div');
    meta.className = 'forge-meta';
    const name = document.createElement('div');
    name.className = 'forge-name';
    name.textContent = it.kind === 'gold' ? `${it.power} Altın` : `${engine.getItemDisplayName(it)}${(it.qty ?? 1) > 1 ? ` ×${it.qty}` : ''}`;
    const sub = document.createElement('div');
    sub.className = 'forge-preview';
    sub.textContent = it.kind === 'gold' ? 'Tüccarda harcanır.' : engine.isItemIdentified(it) ? getItemRole(it) : engine.getItemDisplayDesc(it);
    meta.appendChild(name);
    meta.appendChild(sub);
    headRow.appendChild(cv);
    headRow.appendChild(meta);
    card.appendChild(headRow);
    if (idx === chestPick && it.kind !== 'gold') {
      const stats = buildStructuredStatBlock(it);
      if (stats) card.appendChild(stats);
    }
    card.addEventListener('click', () => {
      chestPick = idx;
      renderChestChoice();
    });
    chestList.appendChild(card);
  });
}

/** Sandık kapağı açıldıktan sonra üç seçeneği gösterir. */
function openChestChoice(): void {
  if (!engine.state.chestChoice || !engine.state.alive || chestOverlay.classList.contains('show')) return;
  cancelWalk();
  setBeltAssignMode(null);
  setThrowMode(null);
  chestPick = 0;
  renderChestChoice();
  chestOverlay.classList.add('show');
}
btnTakeChest.addEventListener('click', () => {
  const paying = !!engine.state.chestChoice?.prices;
  if (paying ? !engine.payChestPrice(chestPick) : !engine.takeChestOption(chestPick)) return;
  chestOverlay.classList.remove('show');
  flushEventsAndSyncUI();
});
btnLeaveChest.addEventListener('click', () => {
  engine.leaveChest();
  chestOverlay.classList.remove('show');
  flushEventsAndSyncUI();
});

let merchantTab: 'buy' | 'sell' = 'buy';

function openMerchantModal(): void {
  const m = engine.state.floor.merchant;
  if (!m || !engine.state.alive) return;
  cancelWalk();
  setBeltAssignMode(null);
  setThrowMode(null);
  const h = engine.state.hero;
  uiMerchantGold.textContent = String(h.gold);
  const disc = h.merchantDiscountPct ?? 0;
  merchantSub.textContent = `Kat ${engine.state.floor.depth} · Alım, Satım ve Tanımlama${disc > 0 ? ` · Esir İndirimi -%${disc}!` : ''}`;
  merchantList.innerHTML = '';

  // Buy / Sell Tab Bar
  const tabs = document.createElement('div');
  tabs.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:4px;';
  const btnBuyTab = document.createElement('button');
  btnBuyTab.className = `ibtn${merchantTab === 'buy' ? ' gold' : ''}`;
  btnBuyTab.style.padding = '6px 4px';
  btnBuyTab.textContent = 'Satın Al & Tanı';
  btnBuyTab.addEventListener('click', () => { merchantTab = 'buy'; openMerchantModal(); });
  const btnSellTab = document.createElement('button');
  btnSellTab.className = `ibtn${merchantTab === 'sell' ? ' gold' : ''}`;
  btnSellTab.style.padding = '6px 4px';
  const sellableItems = h.inventory.filter((it) => !engine.getEquippedSlotOf(it.id) && engine.getItemSellValue(it) > 0);
  btnSellTab.textContent = `Eşya Sat (${sellableItems.length})`;
  btnSellTab.addEventListener('click', () => { merchantTab = 'sell'; openMerchantModal(); });
  tabs.appendChild(btnBuyTab);
  tabs.appendChild(btnSellTab);
  merchantList.appendChild(tabs);

  if (merchantTab === 'sell') {
    if (sellableItems.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'ins-desc';
      empty.style.padding = '12px 4px';
      empty.textContent = 'Çantanda satılabilecek boşta eşya yok (giyili eşyalar ve görev/anahtar eşyaları satılamaz).';
      merchantList.appendChild(empty);
    } else {
      for (const si of sellableItems) {
        const val = engine.getItemSellValue(si);
        const row = document.createElement('div');
        row.className = 'shop-row';
        const cv = document.createElement('canvas');
        cv.width = 64; cv.height = 64;
        drawItemIcon(
          cv.getContext('2d')!, si.visual, 64, si.quality ?? -1,
          engine.getIdentifiedPotionEffect(si), si.bonusElement,
          si.bookTier ?? 1, engine.getIdentifiedScrollEffect(si)
        );
        const info = document.createElement('div');
        info.className = 'shop-info';
        const nm = document.createElement('div');
        nm.className = 'shop-name';
        nm.textContent = `${engine.getItemDisplayName(si)}${(si.qty ?? 1) > 1 ? ` ×${si.qty}` : ''}`;
        const sub = document.createElement('div');
        sub.className = 'shop-sub';
        sub.textContent = !engine.isItemIdentified(si)
          ? 'Tanımlanmamış eşya'
          : (summarizeItemQuickStat(si) || si.desc.slice(0, 40));
        info.appendChild(nm); info.appendChild(sub);

        const sellBtn = document.createElement('button');
        sellBtn.className = 'ibtn shop-buy-btn gold';
        sellBtn.textContent = `+${val}g Sat`;
        sellBtn.addEventListener('click', () => {
          if (engine.sellItemToMerchant(si.id)) {
            sfx.pickup(true);
            flushEventsAndSyncUI();
            openMerchantModal();
          }
        });
        row.appendChild(cv); row.appendChild(info); row.appendChild(sellBtn);
        merchantList.appendChild(row);
      }
    }
    merchantOverlay.classList.add('show');
    return;
  }

  for (const offer of m.offers) {
    const row = document.createElement('div');
    row.className = 'shop-row';
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    drawItemIcon(
      cv.getContext('2d')!, offer.item.visual, 64, offer.item.quality ?? -1,
      engine.getIdentifiedPotionEffect(offer.item), offer.item.bonusElement,
      offer.item.bookTier ?? 1, engine.getIdentifiedScrollEffect(offer.item)
    );
    const info = document.createElement('div');
    info.className = 'shop-info';
    const nm = document.createElement('div');
    nm.className = 'shop-name';
    nm.textContent = offer.id === 'heal' ? 'Can İksiri' : engine.getItemDisplayName(offer.item);
    const sub = document.createElement('div');
    sub.className = 'shop-sub';
    sub.textContent = offer.id === 'heal'
      ? offer.sold ? 'Hepsi satıldı' : `Canının üçte biri · ${offer.left ?? 1} tane, aldıkça pahalanır`
      : offer.item.kind === 'weapon' && offer.item.minDmg !== undefined
      ? `Hasar ${offer.item.minDmg}–${offer.item.maxDmg}${offer.item.quality !== undefined ? ` · ${getQualityLabel(offer.item.quality)}` : ''}`
      : offer.item.prot !== undefined
        ? `Koruma ${offer.item.prot}${offer.item.quality !== undefined ? ` · ${getQualityLabel(offer.item.quality)}` : ''}`
        : offer.item.desc;
    info.appendChild(nm); info.appendChild(sub);

    const effPrice = Math.max(1, Math.round(offer.price * (1 - disc / 100)));
    const buyBtn = document.createElement('button');
    buyBtn.className = `ibtn shop-buy-btn${offer.sold ? '' : h.gold >= effPrice ? ' gold' : ''}`;
    buyBtn.disabled = offer.sold || h.gold < effPrice;
    buyBtn.textContent = offer.sold ? 'SATILDI' : disc > 0 ? `${effPrice}g (-%${disc})` : `${offer.price}g`;
    buyBtn.addEventListener('click', () => {
      if (engine.buyMerchantOffer(offer.id)) {
        sfx.pickup(true);
        flushEventsAndSyncUI();
        openMerchantModal();
      }
    });
    row.appendChild(cv); row.appendChild(info); row.appendChild(buyBtn);
    merchantList.appendChild(row);
  }

  // Direct Merchant Identification Service
  const unidItems = h.inventory.filter((it) => !engine.isItemIdentified(it));
  if (unidItems.length > 0) {
    const lbl = document.createElement('div');
    lbl.className = 'test-sec-lbl';
    lbl.textContent = `Eşya Tanımlama Hizmeti (${m.identifyCost}g)`;
    merchantList.appendChild(lbl);
    for (const ui of unidItems) {
      const row = document.createElement('div');
      row.className = 'shop-row';
      const cv = document.createElement('canvas');
      cv.width = 64; cv.height = 64;
      drawItemIcon(cv.getContext('2d')!, ui.visual, 64, ui.quality ?? -1, null, ui.bonusElement);
      const info = document.createElement('div');
      info.className = 'shop-info';
      info.innerHTML = `<div class="shop-name">${engine.getItemDisplayName(ui)}</div><div class="shop-sub">Stat ve lanet durumunu ortaya çıkarır</div>`;
      const idBtn = document.createElement('button');
      idBtn.className = `ibtn shop-buy-btn${h.gold >= m.identifyCost ? ' primary' : ''}`;
      idBtn.disabled = h.gold < m.identifyCost;
      idBtn.textContent = `${m.identifyCost}g`;
      idBtn.addEventListener('click', () => {
        if (engine.merchantIdentifyItem(ui.id)) {
          flushEventsAndSyncUI();
          openMerchantModal();
        }
      });
      row.appendChild(cv); row.appendChild(info); row.appendChild(idBtn);
      merchantList.appendChild(row);
    }
  }

  merchantOverlay.classList.add('show');
}

let smeltPick = 0, smeltRaf = 0;
/** Eritme Ocağı: bir metal seç, ne olacağını söyle */
function openSmelterModal(propId: number): void {
  const s = engine.getSmelter(propId);
  if (!s) return;
  cancelWalk();
  setBeltAssignMode(null);
  setThrowMode(null);
  // Hurda varsa o seçili gelir.
  smeltPick = Math.max(0, s.items.findIndex((i) => i.visual === 'scrap_iron'));
  renderSmelter(propId);
  smelterOverlay.classList.add('show');
  cancelAnimationFrame(smeltRaf);
  const c = (document.getElementById('smeltScene') as HTMLCanvasElement).getContext('2d')!;
  const draw = (ms: number) => {
    if (!smelterOverlay.classList.contains('show')) return;
    drawSmelterScene(c, ms / 1000);
    smeltRaf = requestAnimationFrame(draw);
  };
  drawSmelterScene(c, 0);
  smeltRaf = requestAnimationFrame(draw);
}
function renderSmelter(propId: number): void {
  const s = engine.getSmelter(propId);
  if (!s) { smelterOverlay.classList.remove('show'); return; }
  const el = (n: string) => document.getElementById(n)!, it = s.items[smeltPick] ?? s.items[0];
  const icon = (i: Item) => { const cv = document.createElement('canvas'); cv.width = cv.height = 88; drawItemIcon(cv.getContext('2d')!, i.visual, 88, i.quality ?? -1); return cv; };
  const strip = el('smeltStrip'), grid = el('smeltGrid'), btns = el('smeltBtns');
  strip.innerHTML = grid.innerHTML = btns.innerHTML = '';
  const text = document.createElement('div'), b = document.createElement('strong'), sub = document.createElement('small');
  const canBlade = !!it && it.kind === 'weapon' && !!s.blade;
  b.textContent = it ? engine.getItemDisplayName(it) : 'Eritecek metalin yok';
  sub.textContent = !it ? 'Kuşanmadığın bir metal silah ya da zırh getir.'
    : s.key && canBlade ? 'Anahtar olur ya da elindeki silahı güçlendirir.' : s.key ? 'Anahtara dökülür.' : canBlade ? `Erir, ${engine.getItemDisplayName(s.blade!)} bir kademe yükselir.` : 'Silah olmadığı için elindekine katılmaz.';
  text.append(b, sub);
  if (it) strip.append(icon(it));
  strip.append(text);
  s.items.forEach((i, n) => {
    const cell = document.createElement('button');
    cell.className = `starter-cell${i === it ? ' selected' : ''}`;
    cell.setAttribute('aria-label', engine.getItemDisplayName(i));
    cell.append(icon(i));
    cell.addEventListener('click', () => { smeltPick = n; renderSmelter(propId); });
    grid.appendChild(cell);
  });
  const add = (label: string, gold: boolean, on: () => void) => { const q = document.createElement('button'); q.className = `ibtn${gold ? ' gold' : ''}`; q.textContent = label; q.addEventListener('click', on); btns.appendChild(q); };
  const melt = (into: 'key' | 'blade') => { smelterOverlay.classList.remove('show'); if (it && engine.smeltItem(propId, it.id, into)) flushEventsAndSyncUI(); };
  add('Kapat', false, () => smelterOverlay.classList.remove('show'));
  if (canBlade) add('Silahı yükselt', !s.key, () => melt('blade'));
  if (it && s.key) add('Anahtar dök', true, () => melt('key'));
}

// ---- Huy seçimi: eşikte iki hareketli kart -----------------------------
let traitPick: TraitId | null = null, traitLater = false, traitTimer = 0, traitRaf = 0;
/** Ortalık sakinse pencere kendiliğinden açılır; "Sonra" denirse bir sonraki seviyeye dek açılmaz */
function queueTraitOffer(delay: number): void {
  const h = engine.state.hero;
  if (traitLater || engine.getGameMode() !== 'dungeon' || traitsDue(h.level, h.traits?.length ?? 0) === 0) return;
  window.clearTimeout(traitTimer);
  traitTimer = window.setTimeout(() => {
    const s = engine.state;
    if (!s.alive || traitLater || engine.getGameMode() !== 'dungeon') return;
    if (s.enemies.some((q) => q.hp > 0 && q.state === 'hunting' && !engine.isHeroAlly(q) && engine.isVisible(q.x, q.y))) return;
    if (isTransitioning || hasOpenModal() || renderer.isAnimatingCombat() || s.chestChoice || s.hero.casting) { queueTraitOffer(500); return; }
    openTraitModal();
  }, delay);
}
function openTraitModal(): void {
  const offer = engine.getTraitOffer();
  if (!offer.length || isTransitioning) return;
  cancelWalk();
  setBeltAssignMode(null);
  setThrowMode(null);
  traitPick = null;
  const cards = document.getElementById('traitCards')!, gear = heroGearNow();
  document.getElementById('traitLine')!.textContent = `Seviye ${engine.state.hero.level}`;
  cards.innerHTML = '';
  const scenes = offer.map((id) => {
    const btn = document.createElement('button'), cv = document.createElement('canvas'), mark = document.createElement('canvas'), name = document.createElement('span');
    btn.className = 'trait-card'; btn.dataset.id = id;
    btn.style.setProperty('--trait', FAMILY_COLOR[TRAITS[id].family][1]);
    cv.className = 'scene'; cv.width = SCENE_W; cv.height = SCENE_H;
    mark.className = 'mark'; mark.width = mark.height = 52;
    drawTraitIcon(mark.getContext('2d')!, id, 26, 26, 48);
    name.append(mark, TRAITS[id].name);
    btn.append(cv, name);
    btn.addEventListener('click', () => { traitPick = id; sfx.cardTick(); renderTraitChoice(); });
    cards.appendChild(btn);
    return { id, c: cv.getContext('2d')! };
  });
  renderTraitChoice();
  traitOverlay.classList.add('show');
  cancelAnimationFrame(traitRaf);
  const t0 = performance.now();
  const draw = () => {
    if (!traitOverlay.classList.contains('show')) return;
    const sec = (performance.now() - t0) / 1000 + 0.2;
    for (const q of scenes) drawTraitScene(q.c, q.id, sec, gear);
    traitRaf = requestAnimationFrame(draw);
  };
  draw();
}
function renderTraitChoice(): void {
  const cards = document.getElementById('traitCards')!, strip = document.getElementById('traitText')!, btns = document.getElementById('traitBtns')!;
  cards.classList.toggle('picked', !!traitPick);
  cards.querySelectorAll<HTMLElement>('.trait-card').forEach((q) => q.classList.toggle('sel', q.dataset.id === traitPick));
  strip.classList.toggle('hint', !traitPick);
  strip.textContent = traitPick ? TRAITS[traitPick].text : 'Birine dokun, ne yaptığını oku. Seçtiğin huy bu zindan boyunca seninle kalır.';
  btns.innerHTML = '';
  const add = (label: string, gold: boolean, on: () => void) => { const b = document.createElement('button'); b.className = `ibtn${gold ? ' gold' : ''}`; b.textContent = label; b.disabled = gold && !traitPick; b.addEventListener('click', on); btns.appendChild(b); };
  add('Sonra', false, () => { traitLater = true; traitOverlay.classList.remove('show'); syncHUD(); });
  add('Bunu seç', true, () => {
    if (!traitPick || !engine.chooseTrait(traitPick)) return;
    traitOverlay.classList.remove('show');
    flushEventsAndSyncUI();
    queueTraitOffer(2200);
  });
}

let clanOpen: ClanId | null = null, clanPick = 0, clanAsk = false, clanRaf = 0;
/** Elçinin penceresi: kim, ne istiyor, ne veriyor */
function openClanModal(id: ClanId): void {
  if (!engine.state.clans || !engine.state.alive) return;
  cancelWalk();
  setBeltAssignMode(null);
  setThrowMode(null);
  clanOpen = id; clanPick = Math.min(2, engine.state.clans.sworn === id ? engine.state.clans.rank : 0); clanAsk = false;
  renderClanModal();
  clanOverlay.classList.add('show');
  cancelAnimationFrame(clanRaf);
  const cv = document.getElementById('clanScene') as HTMLCanvasElement, c = cv.getContext('2d')!;
  const draw = (ms: number) => {
    if (!clanOverlay.classList.contains('show') || !clanOpen) return;
    drawClanScene(c, clanOpen, ms / 1000);
    clanRaf = requestAnimationFrame(draw);
  };
  drawClanScene(c, id, 0);
  clanRaf = requestAnimationFrame(draw);
}
function closeClanModal(): void {
  clanOverlay.classList.remove('show');
  clanOpen = null;
}
function renderClanModal(): void {
  const st = engine.state.clans, id = clanOpen;
  if (!st || !id) return;
  const me = CLANS[id], rival = CLANS[st.pair.find((q) => q !== id)!], mine = st.sworn === id, offer = engine.getClanOffer(id);
  const el = (n: string) => document.getElementById(n)!;
  const sheet = clanOverlay.querySelector('.clan-sheet') as HTMLElement;
  sheet.style.setProperty('--clan', me.color); sheet.style.setProperty('--clan-light', me.light);
  el('clanName').textContent = me.name;
  el('clanKin').textContent = me.kin;
  el('clanSay').textContent = !mine ? me.greet : st.missed ? 'Bu kez olmadı. Hesap duruyor, bir daha dene.' : st.task ? 'Yolun açık olsun.' : 'İyi iş çıkardın. Sırada başka bir şey var.';
  const task = el('clanTask');
  task.innerHTML = '';
  if (offer) {
    const b = document.createElement('b'), w = document.createElement('span');
    b.textContent = offer.title; w.textContent = `Usulü: ${offer.way}`;
    task.append(b, offer.text, w);
  }
  const ranks = el('clanRanks');
  ranks.innerHTML = '';
  const notes = ['Usulünce bitirirsen üç armağandan birini seçersin.', `${me.oath.name}: ${me.oath.text}`, `${me.friend} zindanın sonuna dek yanında savaşır.`];
  ['Armağan', me.oath.name, 'Yoldaş'].forEach((label, i) => {
    const btn = document.createElement('button'), cv = document.createElement('canvas'), got = mine && st.rank > i;
    cv.width = cv.height = 76;
    const c = cv.getContext('2d')!;
    if (i === 0) drawItemIcon(c, id === 'warrior' ? 'sword_special' : id === 'mage' ? 'robe' : 'shadow', 76, 1);
    else if (i === 1) drawClanEmblem(c, id, 9, 9, 58);
    else { c.scale(0.76, 0.76); drawClanFigure(c, id, 0.4, { ...CALM, lead: true, guard: true }); }
    btn.className = `${i === clanPick ? 'sel' : ''}${got ? ' got' : ''}`;
    btn.append(cv, got ? `${label} ✓` : label);
    btn.addEventListener('click', () => { clanPick = i; clanAsk = false; renderClanModal(); });
    ranks.appendChild(btn);
  });
  const note = el('clanNote');
  note.classList.toggle('warn', clanAsk);
  note.textContent = clanAsk ? `Bu yemin geri alınmaz. ${rival.name} düşmanın olur, katlarda peşine düşer.` : notes[clanPick];
  const btns = el('clanBtns');
  btns.innerHTML = '';
  const add = (label: string, gold: boolean, on: () => void) => { const b = document.createElement('button'); b.className = `ibtn${gold ? ' gold' : ''}`; b.textContent = label; b.addEventListener('click', on); btns.appendChild(b); };
  add(clanAsk ? 'Vazgeç' : 'Kapat', false, () => { if (clanAsk) { clanAsk = false; renderClanModal(); } else closeClanModal(); });
  if (!st.sworn) add(clanAsk ? 'Yemin ediyorum' : 'Yemin et', true, () => {
    if (!clanAsk) { clanAsk = true; renderClanModal(); return; }
    closeClanModal();
    if (engine.swearToClan(id)) flushEventsAndSyncUI();
  });
  else if (mine && !st.task && offer) add('Görevi al', true, () => { if (engine.takeClanTask()) { flushEventsAndSyncUI(); renderClanModal(); } });
}

function openMasterModal(): void {
  const wm = engine.state.floor.weaponMaster;
  if (!wm || !engine.state.alive) return;
  cancelWalk();
  setBeltAssignMode(null);
  setThrowMode(null);
  masterBody.innerHTML = '';

  const questSword = engine.hasQuestMithrilSword();
  const carrier = engine.state.enemies.find((e) => e.id === wm.carrierEnemyId && e.hp > 0);
  const learnedSet = new Set((engine.state.hero.learnedWeaponSkills ?? []).map((s) => s.skillId));

  // Header portrait + dialogue card
  const intro = document.createElement('div');
  intro.className = 'shop-row';
  const cv = document.createElement('canvas');
  cv.width = 72; cv.height = 72;
  const mctx = cv.getContext('2d')!;
  mctx.save(); mctx.scale(72 / 100, 72 / 100); drawWeaponMasterCraft(mctx, 0); mctx.restore();
  const info = document.createElement('div');
  info.className = 'shop-info';

  if (wm.questCompleted) {
    masterSub.textContent = wm.taughtSkillId
      ? 'Sana silah sanatını öğretti — yolun açık olsun savaşçı!'
      : 'Görev tamamlandı · Öğrenmek istediğin Silah Sanatını seç!';
    info.innerHTML = wm.taughtSkillId
      ? `<div class="shop-name">Savaşçı Usta</div><div class="shop-sub" style="white-space:normal;">"Mitril kılıcımı geri getirdiğin için minnettarım. Öğrettiğim sanatı akıllıca kullan!"</div>`
      : `<div class="shop-name">Savaşçı Usta</div><div class="shop-sub" style="white-space:normal;">"Kılıcımı geri getirdin! Söz verdiğim gibi sana bir silah sınıfının gizli sanatını öğreteyim. Hangisini seçersin?"</div>`;
  } else if (questSword) {
    masterSub.textContent = 'Kayıp Mitril Kılıcını elinde tutuyorsun!';
    info.innerHTML = `<div class="shop-name">Savaşçı Usta</div><div class="shop-sub" style="white-space:normal;">"Bu benim Mitril Kılıcım! Onu o canavarın elinden kurtarmışsın! Kılıcı teslim et, karşılığında sana kadim bir Silah Sanatı öğreteyim!"</div>`;
  } else if (wm.questAccepted) {
    masterSub.textContent = carrier ? `Hedef: ${carrier.name}` : 'Kayıp Mitril Kılıcı bu katta ara';
    info.innerHTML = `<div class="shop-name">Savaşçı Usta</div><div class="shop-sub" style="white-space:normal;">${
      carrier
        ? `"Kılıcımı bu katta dolaşan <strong>${carrier.name}</strong> çaldı. Diğer canavarlardan çok daha güçlüdür, dikkatli ol!"`
        : `"Kılıcımı taşıyan canavar devrilmiş olmalı! Mitril Kılıcımı yerde arayıp bana getir."`
    }</div>`;
  } else {
    masterSub.textContent = 'Görev: Kayıp Mitril Kılıcı bul ve getir';
    info.innerHTML = `<div class="shop-name">Savaşçı Usta</div><div class="shop-sub" style="white-space:normal;">"Hoş geldin gezgin. Bu katta dolaşan çok güçlü bir canavar Mitril Kılıcımı çaldı. Onu yenip kılıcımı bana getirirsen, istediğin bir silah türüne özel bir savaş sanatı öğretirim!"</div>`;
  }
  intro.appendChild(cv);
  intro.appendChild(info);
  masterBody.appendChild(intro);

  if (!wm.questCompleted) {
    if (questSword) {
      const turnInBtn = document.createElement('button');
      turnInBtn.className = 'ibtn gold';
      turnInBtn.style.padding = '9px 10px';
      turnInBtn.textContent = "Usta'nın Mitril Kılıcını Teslim Et";
      turnInBtn.addEventListener('click', () => {
        if (engine.turnInMithrilSword()) {
          flushEventsAndSyncUI();
          openMasterModal();
        }
      });
      masterBody.appendChild(turnInBtn);
    } else if (!wm.questAccepted) {
      const accBtn = document.createElement('button');
      accBtn.className = 'ibtn gold';
      accBtn.style.padding = '9px 10px';
      accBtn.textContent = 'Görevi Kabul Et';
      accBtn.addEventListener('click', () => {
        engine.acceptWeaponMasterQuest();
        flushEventsAndSyncUI();
        openMasterModal();
      });
      masterBody.appendChild(accBtn);
    }
  } else {
    // Eldeki silahın sanatları en üstte
    const held = engine.getEquippedWeaponClass();
    const skillIds = [...WEAPON_SKILL_IDS].sort((a, b) => Number(WEAPON_SKILL_CATALOG[b].weaponClass === held) - Number(WEAPON_SKILL_CATALOG[a].weaponClass === held));
    for (const sid of skillIds) {
      const meta = WEAPON_SKILL_CATALOG[sid];
      const already = learnedSet.has(sid);
      const row = document.createElement('div');
      row.className = 'shop-row';
      const scv = document.createElement('canvas');
      scv.width = 64; scv.height = 64;
      drawWeaponSkillIcon(scv.getContext('2d')!, sid, 64);
      const sinfo = document.createElement('div');
      sinfo.className = 'shop-info';
      sinfo.innerHTML = `<div class="shop-name">${meta.classLabel}: ${meta.name}</div><div class="shop-sub" style="white-space:normal;">${meta.desc}</div>`;
      const btn = document.createElement('button');
      btn.className = `ibtn shop-buy-btn${!already && !wm.taughtSkillId ? ' gold' : ''}`;
      btn.disabled = already || !!wm.taughtSkillId;
      btn.textContent = already ? 'ÖĞRENİLDİ' : wm.taughtSkillId ? 'KİLİTLİ' : 'ÖĞREN';
      btn.addEventListener('click', () => {
        if (engine.learnWeaponSkill(sid)) {
          flushEventsAndSyncUI();
          openMasterModal();
        }
      });
      row.appendChild(scv);
      row.appendChild(sinfo);
      row.appendChild(btn);
      masterBody.appendChild(row);
    }
  }

  masterOverlay.classList.add('show');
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
    } else if (res.openedBasin) {
      openBasinModal();
    } else if (res.openedMerchant) {
      openMerchantModal();
    } else if (res.openedMaster) {
      openMasterModal();
    } else if (res.openedSmelter !== undefined) {
      openSmelterModal(res.openedSmelter);
    } else if (res.openedClan) {
      openClanModal(res.openedClan);
    }
  } else {
    // Flush non-turn feedback events (e.g. locked shortcut door rattle + 'Tıkanmış olmalı...' popup) immediately!
    flushEventsAndSyncUI();
  }
  return res;
}

function handleTapTile(tile: Point): void {
  if (renderer.isHeroDying()) {
    renderer.skipHeroDeath();
    return;
  }
  if (!engine.state.alive || isTransitioning || hasOpenModal() || renderer.isAnimatingCombat() || engine.isHeroCasting()) return;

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

  // Targeted Weapon Skill Aim Mode (Spear Overhead, Fist Concussive, Axe Bleed, Dagger Shadow Leap)!
  if (weaponSkillAimId !== null) {
    const wSkill = engine.getLearnedWeaponSkillById(weaponSkillAimId);
    const h0 = engine.state.hero;
    if (!wSkill || (tile.x === h0.x && tile.y === h0.y)) {
      clearRangedLock();
      renderQuickBelt();
      return;
    }
    if (engine.useWeaponSkill(wSkill.skillId, tile.x, tile.y)) {
      clearRangedLock();
      flushEventsAndSyncUI();
    } else {
      syncHUD();
    }
    return;
  }

  // Free-Aim Spell Mode: tapping hero cancels non-self spells; supports 2-step Gale Force direction push!
  if (spellAimItemId !== null) {
    const sid = spellAimItemId;
    const h0 = engine.state.hero;
    const spObj = engine.getLearnedSpellById(sid);
    if (spObj?.spellId === 'gale_force') {
      if (galePushOrigin === null) {
        const isSelf = tile.x === h0.x && tile.y === h0.y;
        const unit = isSelf ? null : engine.getEnemiesAt(tile.x, tile.y)[0];
        if (!isSelf && (!unit || !engine.isVisible(tile.x, tile.y) || Math.hypot(tile.x - h0.x, tile.y - h0.y) > (spObj.range ?? 7) + 0.5)) {
          engine.addLog('Güçlü İttirme için görünür bir düşman, dostun veya kendini seç!', 'warn');
          syncHUD();
          return;
        }
        galePushOrigin = { x: tile.x, y: tile.y };
        if (renderer.aimPreview) renderer.aimPreview.pushOrigin = galePushOrigin;
        sfx.searchPing();
        const tgtName = isSelf ? 'Kendin' : unit!.name;
        rangedAimText.textContent = `Güçlü İttirme (${tgtName}): İtmek istediğin yöne dokun!`;
        return;
      } else {
        const orig = galePushOrigin;
        if (tile.x === orig.x && tile.y === orig.y && orig.x === h0.x && orig.y === h0.y) {
          clearRangedLock();
          renderQuickBelt();
          return;
        }
        const pdx = tile.x === orig.x && tile.y === orig.y ? Math.sign(orig.x - h0.x) : Math.sign(tile.x - orig.x);
        const pdy = tile.x === orig.x && tile.y === orig.y ? Math.sign(orig.y - h0.y) : Math.sign(tile.y - orig.y);
        const res = engine.castSpellAtTile(sid, orig.x, orig.y, { dx: pdx, dy: pdy });
        if (res.cast) {
          clearRangedLock();
          flushEventsAndSyncUI();
        } else {
          syncHUD();
        }
        return;
      }
    }
    if (tile.x === h0.x && tile.y === h0.y && !renderer.aimPreview?.allowSelf) {
      clearRangedLock();
      renderQuickBelt();
      return;
    }
    const res = engine.castSpellAtTile(sid, tile.x, tile.y);
    if (res.cast) {
      clearRangedLock();
      flushEventsAndSyncUI();
    } else {
      syncHUD();
    }
    return;
  }

  // Free-Aim Ranged Weapon Mode: tapping hero cancels aim cleanly (mobile-friendly!); tapping target fires ONCE & exits!
  if (rangedAimWeaponId !== null) {
    const wid = rangedAimWeaponId;
    const h0 = engine.state.hero;
    if (tile.x === h0.x && tile.y === h0.y) {
      clearRangedLock();
      renderQuickBelt();
      return;
    }
    const res = engine.fireRangedWeaponAtTile(wid, tile.x, tile.y);
    if (res.fired) {
      clearRangedLock();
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

  if (distCheb === 1 && engine.getTile(tile.x, tile.y) === Tile.Pillar) {
    cancelWalk();
    touchedPillar = tile;
    syncHUD();
    return;
  }
  if (distCheb > 1 && isSpeedStepReady()) {
    const { path, whole } = engine.dashPath(tile.x, tile.y);
    if (path.length > 0) {
      cancelWalk();
      walkQueue = path;
      dashRun = true;
      if (whole && engine.isInteractableTile(tile.x, tile.y)) pendingInteractTarget = { x: tile.x, y: tile.y };
      renderer.previewPath = [...path];
      walkTimer = DASH_STEP;
      return;
    }
  }
  if (distCheb <= 1) {
    cancelWalk();
    const res = executeStep(tile.x, tile.y, isSpeedStepReady());
    if (res.acted || res.stopAutoWalk) return;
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
// 8.7 Monster Inspect Card: shows Name, Family, Stats, Elite trait & discovered damage affinities!
const DMG_KIND_LABELS: Array<[DamageKind, string]> = [
  ['slash', 'Kesme'], ['pierce', 'Delme'], ['crush', 'Ezme'],
  ['fire', 'Ateş'], ['water', 'Su'], ['earth', 'Toprak'],
  ['air', 'Hava'], ['electric', 'Elektrik'], ['light', 'Işık'], ['dark', 'Karanlık'], ['poison', 'Zehir'],
];

const ELITE_LABELS: Record<string, string> = {
  armored: 'Zırhlı (+2 Koruma)',
  swift: 'Hızlı (Çift Adım)',
  cursed: 'Lanetli (Kanama/Zayıflatma)',
  flame_trail: 'Alev İzli (Ateş Bırakır)',
  soaked_aura: 'Islak (Su Bırakır)',
  reflecting: 'Yansıtan (%35 Büyü Yansıtır)',
};

function openEnemyInfoModal(enemy: Enemy): void {
  cancelWalk();
  const eCtx = enemyInfoCanvas.getContext('2d')!;
  eCtx.clearRect(0, 0, 96, 96);
  eCtx.save();
  eCtx.scale(96 / 100, 96 / 100);
  drawMonsterCraft(eCtx, enemy.kind, 0, {
    late: lateStill(enemy),
    rare: enemy.rare,
    belly: enemy.swallowed?.map((it) => it.visual),
    facing: 1,
    eliteMod: enemy.eliteMod,
    bossPhase: enemy.bossPhase,
    soaked: enemy.soaked,
    shell: (enemy.shellTurns ?? 0) > 0,
    remembered: enemy.rememberedHit,
  });
  eCtx.restore();

  const spec = KIND_SPECS[enemy.kind];
  const fam = spec?.family ? FAMILIES[spec.family] : null;
  enemyInfoName.textContent = enemy.rare ? `${RARES[enemy.rare].name}, ${RARES[enemy.rare].title}` : enemy.name;
  enemyInfoFamily.textContent = fam ? `Tür: ${fam.name}` : 'Tür: Kukla';
  const eliteBit = enemy.eliteMod ? ` · ${ELITE_LABELS[enemy.eliteMod] ?? enemy.eliteMod}` : '';
  const eStr = enemy.str ?? spec?.str ?? 1;
  const eInt = enemy.int ?? spec?.int ?? 1;
  const eAgi = enemy.agi ?? spec?.agi ?? 1;
  const domRest = getDominationRestriction(enemy);
  const domNote = enemy.dominatedByHero ? ' · DOMİNE DOST' : enemy.summonedServant ? ' · HİZMETKAR' : domRest ? '' : ' · Domine Edilebilir';
  enemyInfoStats.textContent = `Can ${enemy.hp}/${enemy.maxHp} · Hasar ${enemy.dmg} · Koruma ${enemy.prot} · Güç ${eStr} / Zeka ${eInt} / Çev ${eAgi}${eliteBit}${domNote}`;
  const rule = enemy.rare ? `${enemy.name}: ${RARES[enemy.rare].rule}` : KIND_RULES[enemy.kind];
  enemyInfoHint.textContent = fam
    ? `${rule ? `${rule[rule.indexOf(':') + 2].toLocaleUpperCase('tr')}${rule.slice(rule.indexOf(':') + 3)} ` : ''}${engine.lore.known.includes(enemy.kind) ? KIND_LORE[enemy.kind]?.text ?? fam.hint : 'Zaafını bilmiyorsun. Farklı hasar türleri dene.'}${enemy.kind === 'memory_echo' && enemy.rememberedHit ? ` (Son hatırlanan: ${enemy.rememberedHit})` : ''}`
    : 'Hasar testleri için hareketsiz eğitim kuklası.';

  const disc = engine.state.discoveredAffinities?.[enemy.kind] ?? {};
  enemyInfoAffGrid.innerHTML = '';
  for (const [dk, label] of DMG_KIND_LABELS) {
    const cell = document.createElement('div');
    cell.className = 'aff-cell';
    const val = disc[dk];
    let valText = '?';
    let valCls = 'unk';
    if (val !== undefined) {
      if (val === 0) { valText = 'İŞLEMEZ'; valCls = 'immune'; }
      else if (val < 1) { valText = '0,5× Direnç'; valCls = 'resist'; }
      else if (val === 1) { valText = '1× Normal'; valCls = ''; }
      else { valText = `${String(val).replace('.', ',')}× Zaaf`; valCls = 'weak'; }
    }
    cell.innerHTML = `<span class="aff-k">${label}</span><span class="aff-v ${valCls}">${valText}</span>`;
    enemyInfoAffGrid.appendChild(cell);
  }
  enemyInfoOverlay.classList.add('show');
}

function cancelActiveAimModes(): boolean {
  if (rangedAimWeaponId !== null || spellAimItemId !== null || lockedEnemyId !== null) {
    clearRangedLock();
    renderQuickBelt();
    return true;
  }
  if (throwingItemId !== null) {
    setThrowMode(null);
    renderGroundPickupButton();
    return true;
  }
  if (beltAssignItemId !== null) {
    setBeltAssignMode(null);
    renderQuickBelt();
    return true;
  }
  return false;
}

// Right-click anywhere cancels armed skill / ranged aim / throw mode cleanly on PC!
window.addEventListener('contextmenu', (e) => {
  if (!hasOpenModal() && cancelActiveAimModes()) {
    e.preventDefault();
  }
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (hasOpenModal()) return;
  if (cancelActiveAimModes()) return;
  const tile = renderer.screenToTile(e.clientX, e.clientY);
  if (!tile) return;
  const en = engine.getEnemyAt(tile.x, tile.y);
  if (en && engine.isVisible(en.x, en.y)) {
    openEnemyInfoModal(en);
  }
});

let canvasHoldTimer: number | null = null;
let canvasHoldStart: { x: number; y: number } | null = null;
let canvasHoldOpened = false;
function cancelCanvasHold(): void {
  if (canvasHoldTimer !== null) { window.clearTimeout(canvasHoldTimer); canvasHoldTimer = null; }
  canvasHoldStart = null;
}
canvas.addEventListener('pointerdown', (e) => {
  if (e.button === 2) return;
  const tile = renderer.screenToTile(e.clientX, e.clientY);
  if (!tile) return;
  canvasHoldOpened = false;
  const en = engine.getEnemyAt(tile.x, tile.y);
  if (en && engine.isVisible(en.x, en.y) && !hasOpenModal()) {
    canvasHoldStart = { x: e.clientX, y: e.clientY };
    canvasHoldTimer = window.setTimeout(() => {
      canvasHoldTimer = null;
      canvasHoldOpened = true;
      openEnemyInfoModal(en);
    }, 420);
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (canvasHoldStart && Math.hypot(e.clientX - canvasHoldStart.x, e.clientY - canvasHoldStart.y) > 14) {
    cancelCanvasHold();
  }
});
canvas.addEventListener('pointerup', (e) => {
  if (e.button === 2) return;
  const wasHold = canvasHoldOpened;
  cancelCanvasHold();
  canvasHoldOpened = false;
  if (wasHold) return;
  const tile = renderer.screenToTile(e.clientX, e.clientY);
  if (tile) handleTapTile(tile);
});
canvas.addEventListener('pointercancel', cancelCanvasHold);
enemyInfoOverlay.addEventListener('click', (e) => { if (e.target === enemyInfoOverlay) enemyInfoOverlay.classList.remove('show'); });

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
btnTestPanel.addEventListener('click', () => {
  modePopover.classList.remove('show');
  openTestPanel();
});

btnModeSwitch.addEventListener('click', (e) => {
  e.stopPropagation();
  if (isTransitioning) return;
  syncModeSwitcherUI();

  // Keep any currently open modal visually synchronized (e.g. Quick-Belt equip, ally death unsealing mana, auto-ID!)
  if (bagOverlay.classList.contains('show') && !dragState) renderBag();
  if (statsOverlay.classList.contains('show')) renderStatsSheet();
  if (itemPopupOverlay.classList.contains('show') && popupItemId !== null && engine.getItemById(popupItemId)) {
    renderItemPopup();
  }
  modePopover.classList.toggle('show');
});

modePopover.querySelectorAll<HTMLButtonElement>('.mode-opt').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const targetMode = btn.dataset.mode as GameMode;
    modePopover.classList.remove('show');
    if (targetMode === 'dummy') {
      startFreshMode('dummy');
    } else if (targetMode === 'test') {
      startFreshMode('test');
    } else {
      startFreshMode('dungeon', 1);
    }
    sfx.searchPing();
  });
});

document.addEventListener('click', (e) => {
  if (!modePopover.classList.contains('show')) return;
  const t = e.target as Node | null;
  if (t && (modePopover.contains(t) || btnModeSwitch.contains(t))) return;
  modePopover.classList.remove('show');
});
btnMap.addEventListener('click', openMapModal);
btnCloseMap.addEventListener('click', () => mapOverlay.classList.remove('show'));
mapOverlay.addEventListener('click', (e) => { if (e.target === mapOverlay) mapOverlay.classList.remove('show'); });
mapCanvas.addEventListener('click', (e) => {
  const rect = mapCanvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const cx = ((e.clientX - rect.left) / rect.width) * mapCanvas.width;
  const cy = ((e.clientY - rect.top) / rect.height) * mapCanvas.height;
  const tx = Math.floor((cx - mapTransform.offX) / mapTransform.cell);
  const ty = Math.floor((cy - mapTransform.offY) / mapTransform.cell);
  const f = engine.state.floor;
  if (tx >= 0 && ty >= 0 && tx < f.width && ty < f.height && f.explored[ty * f.width + tx] === 1) {
    mapOverlay.classList.remove('show');
    handleTapTile({ x: tx, y: ty });
  }
});
const handbookOverlay = document.getElementById('handbookOverlay')!;
document.getElementById('btnMenuHandbook')!.addEventListener('click', () => {
  menuOverlay.classList.remove('show');
  renderHandbook(document.getElementById('handbookTabs')!, document.getElementById('handbookBody')!, engine.lore.recipes);
  handbookOverlay.classList.add('show');
});
handbookOverlay.addEventListener('click', (e) => { if (e.target === handbookOverlay) handbookOverlay.classList.remove('show'); });
btnMenuJournal.addEventListener('click', () => {
  menuOverlay.classList.remove('show');
  openJournal();
});
btnCancelStarter.addEventListener('click', () => starterPickerOverlay.classList.remove('show'));
starterPickerOverlay.addEventListener('click', (e) => { if (e.target === starterPickerOverlay) starterPickerOverlay.classList.remove('show'); });
btnConfirmStarter.addEventListener('click', () => {
  sfx.unlock();
  startFreshMode('dungeon', 1, { id: selectedStarter.id, element: selectedStarter.element });
});
btnMenu.addEventListener('click', openMenu);

btnBagCleanseHero.addEventListener('click', (e) => {
  e.stopPropagation();
  if (bagTargetMode?.kind === 'remove_curse') {
    const sid = bagTargetMode.scrollId;
    bagTargetMode = null;
    bagAssignHint.classList.remove('show');
    btnBagCleanseHero.classList.remove('show');
    if (engine.removeHeroBloodCurseWithScroll(sid)) {
      flushEventsAndSyncUI();
    } else {
      syncHUD();
    }
    renderBag();
  }
});

bagOverlay.addEventListener('click', (e) => {
  if (bagTargetMode !== null) {
    const targetEl = e.target as HTMLElement | null;
    if (!targetEl?.closest('.slot.target-valid') && !targetEl?.closest('#btnBagCleanseHero')) {
      exitBagTargetMode();
    }
    return;
  }
  if (e.target === bagOverlay) closeBagOverlay();
});
slotPickerOverlay.addEventListener('click', (e) => { if (e.target === slotPickerOverlay) closeSlotPicker(); });
itemPopupOverlay.addEventListener('click', (e) => {
  if (performance.now() < itemPopupGuardUntil) {
    e.stopPropagation();
    e.preventDefault();
    return;
  }
}, true);
itemPopupOverlay.addEventListener('click', (e) => {
  if (performance.now() < itemPopupGuardUntil) return;
  if (e.target === itemPopupOverlay) closeItemPopup();
});
forgeOverlay.addEventListener('click', (e) => { if (e.target === forgeOverlay) forgeOverlay.classList.remove('show'); });
merchantOverlay.addEventListener('click', (e) => { if (e.target === merchantOverlay) merchantOverlay.classList.remove('show'); });
btnCloseMerchant.addEventListener('click', () => merchantOverlay.classList.remove('show'));
clanOverlay.addEventListener('click', (e) => { if (e.target === clanOverlay) closeClanModal(); });
smelterOverlay.addEventListener('click', (e) => { if (e.target === smelterOverlay) smelterOverlay.classList.remove('show'); });
masterOverlay.addEventListener('click', (e) => { if (e.target === masterOverlay) masterOverlay.classList.remove('show'); });
btnCloseMaster.addEventListener('click', () => masterOverlay.classList.remove('show'));
devMenuOverlay.addEventListener('click', (e) => { if (e.target === devMenuOverlay) devMenuOverlay.classList.remove('show'); });
btnCloseDevMenu.addEventListener('click', () => devMenuOverlay.classList.remove('show'));
btnOpenDevMenu.addEventListener('click', () => devMenuOverlay.classList.add('show'));
merchantBtn.addEventListener('click', openMerchantModal);
masterBtn.addEventListener('click', openMasterModal);
testOverlay.addEventListener('click', (e) => { if (e.target === testOverlay) testOverlay.classList.remove('show'); });
// Telefonda parmağı kaldırınca tarayıcı bir de gecikmeli "click" yollar; yeni açılan (ya da yeni kapanan)
// pencere bunu kendine dokunuş sanmasın diye 350 ms boyunca yutulur.
const OVERLAY_TAP_GUARD_MS = 350;
let overlayGuardUntil = 0;
const overlayShown = new Map<Element, boolean>();
const overlayWatch = new MutationObserver((muts) => {
  for (const m of muts) {
    const el = m.target as Element;
    const on = el.classList.contains('show');
    if (overlayShown.get(el) === on) continue;
    overlayShown.set(el, on);
    if (on) overlayGuardUntil = performance.now() + OVERLAY_TAP_GUARD_MS;
  }
});
document.querySelectorAll('.overlay').forEach((el) => {
  overlayShown.set(el, el.classList.contains('show'));
  overlayWatch.observe(el, { attributes: true, attributeFilter: ['class'] });
});
window.addEventListener('click', (ev) => {
  if (!ev.isTrusted || ev.detail === 0 || performance.now() >= overlayGuardUntil) return;
  if ((ev.target as Element | null)?.closest?.('.overlay')) {
    ev.stopPropagation();
    ev.preventDefault();
  }
}, true);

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
  settingsOpenedFromTitle = false;
  menuHeading.textContent = 'Ayarlar';
  menuMainView.style.display = 'none';
  menuSettingsView.style.display = 'flex';
});
btnSoundToggle.textContent = sfx.enabled ? 'Ses: Açık' : 'Ses: Kapalı';
btnSoundToggle.addEventListener('click', () => {
  sfx.setEnabled(!sfx.enabled);
  btnSoundToggle.textContent = sfx.enabled ? 'Ses: Açık' : 'Ses: Kapalı';
});

// 7.6 Separate SFX, Ambience & Music Volume Sliders!
const syncVolumeSliders = () => {
  const v = sfx.getVolumes();
  volSfx.value = String(Math.round(v.sfx * 100));
  volAmb.value = String(Math.round(v.ambience * 100));
  volMusic.value = String(Math.round(v.music * 100));
  volSfxPct.textContent = `${volSfx.value}%`;
  volAmbPct.textContent = `${volAmb.value}%`;
  volMusicPct.textContent = `${volMusic.value}%`;
};
syncVolumeSliders();
volSfx.addEventListener('input', () => {
  sfx.setVolumes({ sfx: Number(volSfx.value) / 100 });
  volSfxPct.textContent = `${volSfx.value}%`;
});
volAmb.addEventListener('input', () => {
  sfx.setVolumes({ ambience: Number(volAmb.value) / 100 });
  volAmbPct.textContent = `${volAmb.value}%`;
});
volMusic.addEventListener('input', () => {
  sfx.setVolumes({ music: Number(volMusic.value) / 100 });
  volMusicPct.textContent = `${volMusic.value}%`;
});

let settingsOpenedFromTitle = false;
function refreshMainMenuUI(): void {
  const hasSave = hasSavedGame() && engine.state.alive && !engine.state.victory;
  btnContinueRun.style.display = hasSave ? '' : 'none';
  const recs = loadRecords();
  if (hasSave) {
    const reg = getRegionInfo(Math.max(1, engine.state.floor.depth));
    mainMenuStatus.textContent = `${getLocationLabel()} (${reg.name}) · Sv ${engine.state.hero.level} · En Derin: Kat ${recs.deepestFloor}`;
  } else {
    mainMenuStatus.textContent = recs.deepestFloor > 1
      ? `En Derin Kat Rekoru: Kat ${recs.deepestFloor}${recs.victories > 0 ? ` · ${recs.victories} Zafer` : ''}`
      : 'Unutulmuş Mahzen’in kapısı aralanıyor…';
  }
}
refreshMainMenuUI();

btnTitleSettings.addEventListener('click', () => {
  settingsOpenedFromTitle = true;
  menuHeading.textContent = 'Ayarlar';
  menuMainView.style.display = 'none';
  menuSettingsView.style.display = 'flex';
  menuOverlay.classList.add('show');
});

btnBackMenu.addEventListener('click', () => {
  if (settingsOpenedFromTitle) {
    settingsOpenedFromTitle = false;
    menuOverlay.classList.remove('show');
    return;
  }
  menuHeading.textContent = 'Menü';
  menuMainView.style.display = 'flex';
  menuSettingsView.style.display = 'none';
});

const btnDifficultyToggle = document.getElementById('btnDifficultyToggle') as HTMLButtonElement;
function syncDifficultyButton(): void {
  const d = engine.state.difficulty ?? 'normal';
  btnDifficultyToggle.textContent = `Zorluk: ${DIFFICULTY[d].label} · ${DIFFICULTY[d].note}`;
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
  refreshMainMenuUI();
  mainMenuScreen.classList.add('show');
});

btnContinueRun.addEventListener('click', () => {
  sfx.unlock();
  mainMenuScreen.classList.remove('show');
  syncHUD();
});

btnNewDummyFromTitle.addEventListener('click', () => {
  sfx.unlock();
  devMenuOverlay.classList.remove('show');
  startFreshMode('dummy');
});

btnNewTestFromTitle.addEventListener('click', () => {
  sfx.unlock();
  devMenuOverlay.classList.remove('show');
  startFreshMode('test');
});

btnNewRunFromTitle.addEventListener('click', () => {
  sfx.unlock();
  openStarterPicker();
});

btnDeathMainMenu.addEventListener('click', () => {
  deathOverlay.classList.remove('show');
  refreshMainMenuUI();
  mainMenuScreen.classList.add('show');
});

btnVictoryRestart.addEventListener('click', () => {
  victoryOverlay.classList.remove('show');
  openStarterPicker();
});

btnVictoryMainMenu.addEventListener('click', () => {
  victoryOverlay.classList.remove('show');
  refreshMainMenuUI();
  mainMenuScreen.classList.add('show');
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
  if (isTransitioning || hasOpenModal() || renderer.isAnimatingCombat() || engine.isHeroCasting()) return;
  cancelWalk();
  engine.waitTurn();
  flushEventsAndSyncUI();
});

btnSearch.addEventListener('click', () => {
  if (beltAssignItemId !== null) { setBeltAssignMode(null); renderGroundPickupButton(); return; }
  if (isTransitioning || hasOpenModal() || renderer.isAnimatingCombat() || engine.isHeroCasting()) return;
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

function enterSpellAimMode(spell: Item | LearnedSpell): void {
  if (!spell.spellElement || engine.isHeroCasting()) return;
  const spName = 'spellName' in spell ? (spell.spellName ?? spell.name) : spell.name;
  const spId = spell.spellId ?? `${spell.spellElement}_${spell.bookTier ?? 1}`;
  const cdLeft = engine.getSpellCooldown(spId);
  if (cdLeft > 0) {
    engine.addLog(`${spName} henüz hazır değil (${cdLeft} tur bekleme süresi).`, 'warn');
    syncHUD();
    return;
  }
  const mpCost = engine.getSpellEffectiveMpCost(spell);
  if (!engine.canAffordSpell(spell)) {
    engine.addLog(`Yetersiz Mana! ${spName} için ${mpCost} Mana gerekli.`, 'warn');
    syncHUD();
    return;
  }
  // Instant Self-Cast spells (Golem Dönüşümü, Yıldırım Yüklemesi): trigger immediately on activation!
  if (spell.selfCast) {
    clearRangedLock();
    const h = engine.state.hero;
    const res = engine.castSpellAtTile(spell.id, h.x, h.y);
    if (res.cast) flushEventsAndSyncUI();
    else syncHUD();
    return;
  }
  setThrowMode(null);
  rangedAimWeaponId = null;
  galePushOrigin = null;
  spellAimItemId = spell.id;
  const maxR = spell.range ?? 4;
  const elemMeta = ELEMENT_META[spell.spellElement];
  const allowSelf =
    (spell.spellElement === 'light' && spId !== 'light_decoy') ||
    spId === 'cyclone_vortex' ||
    spId === 'magma_ground' ||
    spId === 'summon_servants' ||
    spId === 'gale_force';
  renderer.aimPreview = {
    range: maxR,
    color: elemMeta.color,
    allowSelf,
    spellId: spId,
    previewFn: (gx, gy) => engine.getSpellPreviewTiles(spId, gx, gy),
  };

  const nearest = spId === 'gale_force' ? null : engine.findNearestVisibleEnemyInRange(maxR);
  if (nearest && spId !== 'magma_ground' && spId !== 'cyclone_vortex' && spId !== 'radiant_sanctum' && spId !== 'summon_servants' && spId !== 'stone_rampart' && spId !== 'storm_rod' && spId !== 'light_decoy') {
    if (nearest.x !== engine.state.hero.x) engine.state.hero.facing = nearest.x > engine.state.hero.x ? 1 : -1;
    lockedWeaponId = spell.id;
    lockedEnemyId = nearest.id;
    renderer.lockedTargetId = nearest.id;
    sfx.searchPing();
    rangedAimText.textContent = `${spName} (${mpCost} MP): ${nearest.name} kilitli — Tekrar bas veya kare seç`;
  } else {
    lockedWeaponId = null;
    lockedEnemyId = null;
    renderer.lockedTargetId = null;
    sfx.searchPing();
    rangedAimText.textContent = spId === 'gale_force'
      ? `${spName} (${mpCost} MP): Düşman, kendi dostun veya kendini seç`
      : `${spName} (${mpCost} MP): Haritada hedef kare/yön seç`;
  }
  rangedAimBanner.classList.add('show');
  syncHUD();
}

function useQuickSlotItem(itemId: number): void {
  const learnedWSkill = engine.getLearnedWeaponSkillById(itemId);
  if (learnedWSkill) {
    activateWeaponSkillFromUI(learnedWSkill);
    return;
  }

  const learnedSpell = engine.getLearnedSpellById(itemId);
  if (learnedSpell) {
    const maxR = learnedSpell.range ?? 4;
    // Mobile/PC toggle: tapping an already-armed free-aim spell with no locked target cancels aim cleanly!
    if (spellAimItemId === learnedSpell.id && lockedEnemyId === null) {
      clearRangedLock();
      renderQuickBelt();
      return;
    }
    // Quick-Belt spam: if already locked onto a live visible enemy, fire directly from belt!
    // Keeps belt auto-spam lock active while freeing map clicks so tapping elsewhere walks/melees immediately.
    if (lockedWeaponId === learnedSpell.id && lockedEnemyId !== null) {
      const target = engine.state.enemies.find((e) => e.id === lockedEnemyId && e.hp > 0);
      if (target && engine.isVisible(target.x, target.y) && Math.hypot(target.x - engine.state.hero.x, target.y - engine.state.hero.y) <= maxR + 0.5) {
        const res = engine.castSpellAtTile(learnedSpell.id, target.x, target.y);
        if (res.cast) {
          if (res.hitEnemyId === null || !engine.canAffordSpell(learnedSpell)) {
            clearRangedLock();
          } else {
            spellAimItemId = null;
            rangedAimWeaponId = null;
            renderer.aimPreview = null;
            rangedAimText.textContent = `${learnedSpell.name}: ${target.name} kilitli — Kemerden tekrar at veya haritada yürü`;
            rangedAimBanner.classList.add('show');
          }
          flushEventsAndSyncUI();
        } else {
          syncHUD();
        }
        return;
      }
    }
    enterSpellAimMode(learnedSpell);
    return;
  }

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
  if (item.kind === 'scroll') {
    clearRangedLock();
    handleReadScroll(item.id, false);
    return;
  }
  if (item.kind === 'spellbook') {
    clearRangedLock();
    if (engine.learnSpellbook(item.id)) {
      flushEventsAndSyncUI();
    } else {
      syncHUD();
    }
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

    // Mobile/PC toggle: tapping an already-armed free-aim bow with no locked target cancels aim cleanly!
    if (rangedAimWeaponId === item.id && lockedEnemyId === null) {
      clearRangedLock();
      renderQuickBelt();
      return;
    }

    // Already equipped AND locked onto a live visible enemy -> FIRE IMMEDIATELY from Quick-Belt!
    // Keeps belt auto-spam lock active while freeing map clicks so tapping elsewhere walks/melees immediately.
    if (lockedWeaponId === item.id && lockedEnemyId !== null) {
      const target = engine.state.enemies.find((e) => e.id === lockedEnemyId && e.hp > 0);
      if (target && engine.isVisible(target.x, target.y) && Math.hypot(target.x - engine.state.hero.x, target.y - engine.state.hero.y) <= maxR + 0.5) {
        const res = engine.fireRangedWeaponAtTile(item.id, target.x, target.y);
        if (res.fired) {
          if (res.hitEnemyId === null) {
            clearRangedLock();
          } else {
            rangedAimWeaponId = null;
            spellAimItemId = null;
            renderer.aimPreview = null;
            rangedAimText.textContent = `${item.name}: ${target.name} kilitli — Kemerden tekrar at veya haritada yürü`;
            rangedAimBanner.classList.add('show');
          }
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
    const sp = engine.getLearnedSpellById(beltAssignItemId);
    engine.assignQuickSlot(page, slotIdx, beltAssignItemId);
    sfx.equipGear();
    const pName = page === 2 ? 'ATMA' : `S${page + 1}`;
    const lbl = item ? engine.getItemDisplayName(item) : sp ? sp.name : null;
    if (lbl) engine.addLog(`${lbl} → Kemer ${pName} Slot ${slotIdx + 1} atandı.`, 'good');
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
  // Learned spells cast directly on ALL pages (including Page 3 / ATMA)!
  if (engine.getLearnedSpellById(id)) {
    useQuickSlotItem(id);
    return;
  }
  // Tab 3 (page === 2) is the dedicated ATMA (Throw) bar — inventory items placed here open Throw mode!
  if (engine.state.hero.activeQuickPage === 2) {
    if (throwingItemId === id) {
      setThrowMode(null);
    } else {
      setThrowMode(id);
    }
    renderGroundPickupButton();
    return;
  }
  useQuickSlotItem(id);
}

// Drag-and-drop & Long-Press directly on Quick-Belt:
//  - Short tap: use/cast item or spell
//  - Long-press (hold ~420ms without moving): open full Item / Learned Spell details pop-up!
//  - Drag onto another belt slot: swap · Drag OUTSIDE belt: remove from belt immediately!
let beltDragState: {
  page: QuickBeltPageIndex;
  slotIdx: 0 | 1 | 2 | 3;
  entryId: number;
  startX: number;
  startY: number;
  active: boolean;
  longPressTimer: number | null;
} | null = null;
let suppressNextBeltClick = false;

function cancelBeltLongPress(): void {
  if (beltDragState && beltDragState.longPressTimer !== null) {
    window.clearTimeout(beltDragState.longPressTimer);
    beltDragState.longPressTimer = null;
  }
}

function clearBeltDragVisuals(): void {
  qSlotBtns.forEach((b) => {
    b.classList.remove('belt-dragging-src', 'belt-drop-hover');
  });
  dragGhost.classList.remove('show', 'drag-remove');
}

for (let i = 0; i < 4; i++) {
  const slotIdx = i as 0 | 1 | 2 | 3;
  qSlotBtns[i].addEventListener('contextmenu', (e) => e.preventDefault());
  qSlotBtns[i].addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (isTransitioning || !engine.state.alive || hasOpenModal() || beltAssignItemId !== null) return;
    const entryId = engine.getActiveQuickSlots()[slotIdx];
    if (entryId === null) return;
    cancelBeltLongPress();
    const timer = window.setTimeout(() => {
      if (!beltDragState || beltDragState.active || beltDragState.slotIdx !== slotIdx) return;
      const heldId = beltDragState.entryId;
      beltDragState.longPressTimer = null;
      beltDragState = null;
      clearBeltDragVisuals();
      suppressNextBeltClick = true;
      window.setTimeout(() => { suppressNextBeltClick = false; }, 350);
      const sp = engine.getLearnedSpellById(heldId);
      if (sp) {
        openLearnedSpellPopup(sp.id);
      } else if (engine.getItemById(heldId)) {
        openItemPopup(heldId);
      }
    }, 420);
    beltDragState = {
      page: engine.state.hero.activeQuickPage,
      slotIdx,
      entryId,
      startX: e.clientX,
      startY: e.clientY,
      active: false,
      longPressTimer: timer,
    };
  });
  qSlotBtns[i].addEventListener('click', () => {
    if (suppressNextBeltClick) {
      suppressNextBeltClick = false;
      return;
    }
    handleQuickSlotClick(slotIdx);
  });
}

window.addEventListener('pointermove', (e) => {
  if (!beltDragState) return;
  const dist = Math.hypot(e.clientX - beltDragState.startX, e.clientY - beltDragState.startY);
  if (!beltDragState.active && dist >= 12) {
    cancelBeltLongPress();
    beltDragState.active = true;
    qSlotBtns[beltDragState.slotIdx].classList.add('belt-dragging-src');
    const gCtx = dragGhostCanvas.getContext('2d')!;
    gCtx.clearRect(0, 0, 92, 92);
    const it = engine.getItemById(beltDragState.entryId);
    const sp = !it ? engine.getLearnedSpellById(beltDragState.entryId) : undefined;
    if (it) {
      drawItemIcon(
        gCtx, it.visual, 92, it.quality ?? -1,
        engine.getIdentifiedPotionEffect(it), it.bonusElement,
        it.bookTier ?? 1, engine.getIdentifiedScrollEffect(it)
      );
    } else if (sp) {
      drawSpellIcon(gCtx, sp.spellId, sp.spellElement, 92);
    }
    dragGhost.classList.add('show');
  }
  if (!beltDragState.active) return;

  dragGhost.style.left = `${e.clientX}px`;
  dragGhost.style.top = `${e.clientY}px`;
  const under = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
  const hoverBeltBtn = under?.closest<HTMLElement>('.q-btn');
  qSlotBtns.forEach((b) => b.classList.toggle('belt-drop-hover', b === hoverBeltBtn && b !== qSlotBtns[beltDragState!.slotIdx]));
  dragGhost.classList.toggle('drag-remove', !hoverBeltBtn);
});

window.addEventListener('pointerup', (e) => {
  if (!beltDragState) return;
  cancelBeltLongPress();
  const bd = beltDragState;
  beltDragState = null;
  clearBeltDragVisuals();
  if (!bd.active) return;

  suppressNextBeltClick = true;
  window.setTimeout(() => { suppressNextBeltClick = false; }, 120);

  const under = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
  const hoverBeltBtn = under?.closest<HTMLElement>('.q-btn');
  const targetIdx = hoverBeltBtn ? qSlotBtns.indexOf(hoverBeltBtn) : -1;

  if (targetIdx !== -1 && targetIdx !== bd.slotIdx) {
    // Swap the two Quick-Belt slots cleanly!
    const pageArr = engine.state.hero.quickPages[bd.page];
    const otherId = pageArr[targetIdx];
    pageArr[targetIdx] = bd.entryId;
    pageArr[bd.slotIdx] = otherId;
    saveGame(engine.state);
    sfx.equipGear();
    renderQuickBelt();
  } else if (targetIdx === -1) {
    // Dragged OUTSIDE the Quick-Belt -> immediately remove from this slot!
    engine.assignQuickSlot(bd.page, bd.slotIdx, null);
    if (spellAimItemId === bd.entryId || rangedAimWeaponId === bd.entryId || lockedWeaponId === bd.entryId) {
      clearRangedLock();
    }
    if (throwingItemId === bd.entryId) setThrowMode(null);
    sfx.equipGear();
    renderQuickBelt();
    renderGroundPickupButton();
  }
});

window.addEventListener('pointercancel', () => {
  if (!beltDragState) return;
  cancelBeltLongPress();
  beltDragState = null;
  clearBeltDragVisuals();
});

stairsBtn.addEventListener('click', () => triggerDescendWithFade());
forgeBtn.addEventListener('click', () => {
  if (engine.isAdjacentToActiveForge()) openFloorForgeModal();
  else if (engine.isAdjacentToActiveArmory()) openFloorArmoryModal();
  else if (engine.getAdjacentBasin()) openBasinModal();
  else openCook();
});

btnRestart.addEventListener('click', () => {
  if (engine.getGameMode() === 'dungeon') {
    openStarterPicker();
  } else {
    startFreshMode(engine.getGameMode(), 1);
  }
});

// Keyboard support (including Shift-hold Speed-Step & G pickup!)
window.addEventListener('keyup', (e) => {
  if (e.code === dashKey?.code) dashKey = null;
  if (e.key === 'Shift') {
    shiftHeld = false;
    dashKey = null;
    updateSpeedButtonVisual();
  }
});

window.addEventListener('blur', () => {
  shiftHeld = false;
  dashKey = null;
  updateSpeedButtonVisual();
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Shift') {
    shiftHeld = true;
    updateSpeedButtonVisual();
    return;
  }
  if (renderer.isHeroDying()) {
    renderer.skipHeroDeath();
    return;
  }
  if (isTransitioning || renderer.isAnimatingCombat() || engine.isHeroCasting()) return;
  if (!engine.state.alive) {
    if (e.key === 'Enter' || e.key === ' ') {
      startFreshMode(engine.getGameMode(), 1);
    }
    return;
  }
  if (e.key === 'Escape') {
    if (modePopover.classList.contains('show')) {
      modePopover.classList.remove('show');
      return;
    }
    if (rangedAimWeaponId !== null || spellAimItemId !== null || lockedEnemyId !== null) {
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
    } else if (enemyInfoOverlay.classList.contains('show')) {
      enemyInfoOverlay.classList.remove('show');
    } else if (cookOverlay.classList.contains('show')) {
      cookOverlay.classList.remove('show');
    } else if (bestiaryOverlay.classList.contains('show')) {
      bestiaryOverlay.classList.remove('show');
    } else if (document.getElementById('handbookOverlay')!.classList.contains('show')) {
      document.getElementById('handbookOverlay')!.classList.remove('show');
    } else if (forgeOverlay.classList.contains('show')) {
      forgeOverlay.classList.remove('show');
    } else if (merchantOverlay.classList.contains('show')) {
      merchantOverlay.classList.remove('show');
    } else if (mapOverlay.classList.contains('show')) {
      mapOverlay.classList.remove('show');
    } else if (tutorialOverlay.classList.contains('show')) {
      tutorialOverlay.classList.remove('show');
    } else if (starterPickerOverlay.classList.contains('show')) {
      starterPickerOverlay.classList.remove('show');
    } else if (devMenuOverlay.classList.contains('show')) {
      devMenuOverlay.classList.remove('show');
    } else if (itemPopupOverlay.classList.contains('show')) {
      closeItemPopup();
    } else if (slotPickerOverlay.classList.contains('show')) {
      closeSlotPicker();
    } else if (bagTargetMode !== null) {
      exitBagTargetMode();
    } else if (traitOverlay.classList.contains('show')) {
      traitLater = true;
      traitOverlay.classList.remove('show');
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
    // Basılı tuşun yinelemesi: koşuyu oyun döngüsü sürdürür, hız bitince yürümeye dönmez
    if (e.repeat && dashKey?.code === e.code) return;
    cancelWalk();
    const [dx, dy] = moveMap[e.key];
    const wantSpeed = (e.shiftKey || speedArmed) && h.speed > 0;
    dashKey = wantSpeed && isSpeedStepReady() ? { code: e.code, dx, dy, wait: 0.17 } : null;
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
  } else if (e.key === 'b' || e.key === 'B') {
    openBestiary();
  } else if (e.key === 'm' || e.key === 'M') {
    openMapModal();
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

window.addEventListener('resize', () => { renderer.resize(); placeTopBar(); });

syncHUD();
let simTime = 0;
let lastNow = performance.now();

function loop(now: number): void {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  simTime += dt;

  // Unstoppable Casting Auto-Advance (0.30s per casting turn!)
  if (engine.isHeroCasting() && !isTransitioning && !hasOpenModal()) {
    castTickTimer += dt;
    // Önceki turun hareketi bitmeden yoğunlaşma ilerlemez
    if (castTickTimer >= 0.30 && !renderer.isAnimatingCombat()) {
      castTickTimer = 0;
      if (engine.advanceCastingTurn()) {
        flushEventsAndSyncUI();
      }
    }
  } else {
    castTickTimer = 0;
  }

  if ((walkQueue.length > 0 || pendingInteractTarget !== null) && engine.state.alive && !isTransitioning && !renderer.isAnimatingCombat() && !engine.isHeroCasting()) {
    walkTimer += dt;
    if (walkTimer >= (engine.state.hero.golemForm ? GOLEM_STEP_DUR : dashRun ? DASH_STEP : 0.125)) {
      walkTimer = 0;
      if (walkQueue.length > 0) {
        const next = walkQueue.shift()!;
        renderer.previewPath = [...walkQueue];
        if (dashRun) {
          if (!dashStep(next.x, next.y)) cancelWalk();
          else if (walkQueue.length === 0 && pendingInteractTarget === null) dashRun = false;
        } else {
          const res = executeStep(next.x, next.y, false);
          if (!res.acted || res.stopAutoWalk) cancelWalk();
        }
      } else if (pendingInteractTarget !== null) {
        const target = pendingInteractTarget;
        pendingInteractTarget = null;
        dashRun = false;
        renderer.previewPath = [];
        const h = engine.state.hero;
        if (Math.max(Math.abs(target.x - h.x), Math.abs(target.y - h.y)) <= 1) {
          executeStep(target.x, target.y, false);
        }
      }
    }
  }

  // Shift ile basılı tutulan yön: hız bitene ya da tuş kalkana dek koşar
  if (dashKey && (dashKey.wait -= dt) <= 0 && isSpeedStepReady() && engine.state.alive && !isTransitioning && !hasOpenModal() && !renderer.isAnimatingCombat() && !engine.isHeroCasting()) {
    const h = engine.state.hero, x = h.x + dashKey.dx, y = h.y + dashKey.dy;
    dashKey.wait = engine.state.hero.golemForm ? GOLEM_STEP_DUR : DASH_STEP;
    // Koşarken vurmaz, konuşmaz: yalnız boş kareye basar
    if (!engine.dashReach().some((c) => c.d === 1 && c.x === x && c.y === y) || !dashStep(x, y)) dashKey.wait = Infinity;
  }
  updateDashCue();

  if (mainMenuScreen.classList.contains('show')) {
    const rect = mainMenuScreen.getBoundingClientRect();
    const tw = Math.max(260, Math.round(rect.width || 360));
    const th = Math.max(320, Math.round(rect.height || 540));
    if (titleGateCanvas.width !== tw || titleGateCanvas.height !== th) {
      titleGateCanvas.width = tw;
      titleGateCanvas.height = th;
    }
    drawTitleGateScene(titleGateCtx, tw, th, simTime);
  }
  renderer.render(engine.state, simTime, dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
