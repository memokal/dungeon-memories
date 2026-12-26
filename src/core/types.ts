export enum Tile {
  Void = 0,
  Wall = 1,
  Floor = 2,
  Water = 3,
  DoorClosed = 4,
  DoorOpen = 5,
  Pillar = 6,
  StairsDown = 7,
  Bridge = 8,
  Grass = 9,
  TrapHidden = 10,
  TrapRevealed = 11,
  TrapTriggered = 12,
  ForgeAnvil = 14, // Special sharpening room anvil!
  ForgeFloor = 15, // Distinct volcanic basalt & ember floor for Forge rooms!
  SecretDoor = 16, // Looks like Wall until Search reveals it as DoorClosed!
  StatueInert = 17, // Harmless stone statue beside Forge Anvil (can be tested/probed)
  FrozenWater = 18, // Water frozen by Frost Potion (slippery! increasing slide chance!)
  GrassTrampled = 19, // Tall grass after being stepped on (no longer blocks sight, still flammable!)
  WaterHeal = 20, // Crimson-rose water puddle left by Heal Potion (same water behavior, colored look!)
  WaterMana = 21, // Sapphire-cyan water puddle left by Mana Potion (same water behavior, colored look!)
  DoorFrozen = 22, // Door encased in solid ice (must be smashed 2-3 times to shatter!)
  ArmoryFloor = 23, // Cool steel-slate armorer workshop stone floor!
  ArmorBench = 24, // Solid armor reinforcement workbench (armor only, cannot walk over!)
  ArmorRack = 25, // Uninspected steel armor rack in Armory
  ArmorRackEmpty = 26, // Already-inspected empty armory prop
  CarpetRed = 27, // Ornate royal crimson carpet with gold fringe (Duelist Hall!)
  ArmoryCrate = 28, // Uninspected riveted tool crate in Armory
  ArmoryShields = 29, // Uninspected shield & helm display stand in Armory
  BanquetTable = 30, // Ornate feast table in Duelist Hall (solid!)
  OrnateChair = 31, // Grand velvet-and-gold chair at head of banquet table (solid!)
}

export type GameDifficulty = 'easy' | 'normal' | 'hard';
export type ChestTier = 'normal' | 'gold' | 'diamond';
export type WeaponTraitId = 'cleave' | 'knockback' | 'pierce_armor' | 'backstab' | 'staff_int';

export type PhysDamageType = 'slash' | 'pierce' | 'crush';
export type MagicElement = 'dark' | 'light' | 'fire' | 'water' | 'earth' | 'air';

export type RoomTypeId =
  | 'start'
  | 'exit'
  | 'standard'
  | 'forge'
  | 'armory'
  | 'duelist_hall'
  | 'key_vault'
  | 'trap_vault'
  | 'flooded_bridge'
  | 'pillar_arena'
  | 'overgrown_grove'
  | 'submerged_chamber';

export interface RoomPlacementMeta {
  id: number;
  roomType: RoomTypeId;
  label?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  entered: boolean;
}

export type EnemyKind = 'rat' | 'slime' | 'skeleton' | 'warden' | 'wraith' | 'statue' | 'duelist' | 'duelist_archer';
export type EnemyAIState = 'sleeping' | 'wandering' | 'hunting';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  dmg: number;
  dmgType: PhysDamageType;
  magicElement?: MagicElement; // Optional ranged/spell attack element
  prot: number;
  xpValue: number;
  state: EnemyAIState;
  lastSeenX: number;
  lastSeenY: number;
  echoX: number | null;
  echoY: number | null;
  facing?: 1 | -1;
  charging: boolean;
  hitFlash: number;
  /** True when the monster had clear sight of the hero on the previous turn (false -> next attack is a Surprise Attack!) */
  sawHeroLastTurn?: boolean;
  /** If true, regular physical attacks miss/phase through; ONLY Surprise Attacks or Magic can hurt this monster! */
  requiresSurpriseForPhysical?: boolean;
  /** If true (e.g. Forge Statue), stays dormant & harmless until the hero attacks it! */
  passiveUntilHit?: boolean;
  /** Optional guaranteed item dropped on death (e.g. hidden Whetstone inside a Forge Statue) */
  guaranteedDrop?: Item;
  /** Optional pack/group tag (e.g. 'duelist_hall') so provoking one wakes their partner too! */
  allyGroup?: string;
  /** Optional ranged bow attack range for archer enemies */
  rangedRange?: number;
  /** Duelist key-theft rage countdown (5-6 turns warning/swearing before attacking!) */
  angryTurns?: number;
  stolenKeyTier?: 'gold' | 'diamond';
  /** Elemental & control status effects */
  burnTurns?: number;
  chillTurns?: number;
  frozenTurns?: number;
  stunTurns?: number;
  /** Per-monster perception & stealth detection stats */
  visionRange?: number;
  sleepNoticeDist?: number;
  hearingRange?: number;
  lookDx?: number;
  lookDy?: number;
}

export type ItemQuality = -3 | -2 | -1 | 0 | 1 | 2 | 3; // -3 Bronz, -2 Demir, -1 Çelik, 0 Mitril, +1 Ay Çeliği, +2 Adamantium, +3 Yeşimtaşı

export type ItemMaterialId =
  | 'bronze'        // -3 Bronz
  | 'iron'          // -2 Demir
  | 'steel'         // -1 Çelik
  | 'mithril'       //  0 Mitril
  | 'moonsteel'     // +1 Ay Çeliği
  | 'adamantium'    // +2 Adamantium
  | 'jade'          // +3 Yeşimtaşı
  | 'shadowweave'   // Özel Artifakt: Gölge Dokuması
  | 'blood_gold'    // Özel Artifakt: Kan Altını
  | 'sun_brass';    // Özel Artifakt: Güneş Pirinci

export type PotionColorId = 'red' | 'green' | 'blue' | 'amber' | 'violet' | 'silver';
export type PotionEffectId = 'heal' | 'mana' | 'fire' | 'frost';
export type PotionBottleShape = 'round' | 'diamond' | 'teardrop' | 'square' | 'tall' | 'gourd';

export interface TileHazard {
  x: number;
  y: number;
  kind: 'fire' | 'frost' | 'heal' | 'mana';
  turns: number;
}

export interface FireWave {
  cx: number;
  cy: number;
  stage: number; // 0 = center already lit, next tick lights ring 1, then ring 2!
}

export type ItemKind =
  | 'weapon'
  | 'head'
  | 'body'
  | 'boots'
  | 'trinket'
  | 'artifact'
  | 'spellbook'
  | 'potion'
  | 'food'
  | 'whetstone'
  | 'armorkit'
  | 'key'
  | 'gold'
  | 'chest';

export type EquipSlotKey =
  | 'weapon'
  | 'head'
  | 'body'
  | 'boots'
  | 'trinket1'
  | 'trinket2'
  | 'artifact1'
  | 'artifact2';

export type VisualStyleId =
  // Weapons — 7 Classes × 4 Archetypes = 28 Weapons (+ Legacy Staff)
  | 'runeblade' | 'greatsword' | 'sword_curved' | 'sword_special'
  | 'spear' | 'trident' | 'halberd' | 'dragon_lance'
  | 'axe' | 'cleaver_axe' | 'battleaxe_double' | 'executioner_axe'
  | 'mace' | 'spiked_maul' | 'flail' | 'warhammer'
  | 'dagger' | 'dagger_stiletto' | 'dagger_assassin' | 'dagger_kris'
  | 'fist_knuckle' | 'fist_claw' | 'fist_cestus' | 'fist_titan'
  | 'bow' | 'bone_bow' | 'longbow' | 'crossbow'
  | 'staff' | 'staff_rune' | 'staff_astral'
  // Spellbooks — 6 Elemental Grimoires
  | 'tome_fire' | 'tome_water' | 'tome_earth' | 'tome_air' | 'tome_light' | 'tome_dark'
  // Headgear — 4 Metal Warrior sets (2 Light + 2 Heavy) + 5 Original Theme sets
  | 'helm_chain' | 'helm_scale' | 'helm' | 'helm_bastion'
  | 'hood' | 'wizard' | 'head_robe' | 'crown' | 'head_day'
  // Body — 4 Metal Warrior sets (2 Light + 2 Heavy) + 5 Original Theme sets
  | 'body_chain' | 'body_scale' | 'plate' | 'body_bastion'
  | 'tunic' | 'body_star' | 'robe' | 'shadow' | 'body_day'
  // Boots — 4 Metal Warrior sets (2 Light + 2 Heavy) + 5 Original Theme sets
  | 'boots_chain' | 'boots_scale' | 'steel' | 'boots_bastion'
  | 'leather' | 'boots_star' | 'crimson' | 'rune' | 'boots_day'
  // Trinkets / Artifacts / Consumables
  | 'ring_atk' | 'amulet_def' | 'ring_hp' | 'ring_sight' | 'ring_crit' | 'amulet_fire'
  | 'art_lantern' | 'art_cloak' | 'art_chalice'
  | 'potion_red' | 'potion_green' | 'potion_blue' | 'potion_amber' | 'potion_violet' | 'potion_silver'
  | 'food_ration' | 'food_apple'
  | 'scroll_cyan' | 'whetstone_rough' | 'whetstone_fine' | 'armorkit_rough' | 'armorkit_fine'
  | 'key_gold' | 'key_diamond' | 'gold' | 'chest' | 'chest_gold' | 'chest_diamond';

export type WeaponPhilosophy = 'balanced' | 'ceiling' | 'fixed' | 'tight' | 'heavy_balanced';
export type ArmorPhilosophy = 'ceiling' | 'balanced';
export type UpgradeActionMode = 'sharpen' | 'boost_min' | 'boost_max';

export interface Item {
  id: number;
  kind: ItemKind;
  visual: VisualStyleId;
  name: string;
  desc: string;
  x?: number;
  y?: number;
  power: number; // Utility scalar (heal, gold, food hunger, etc.)
  // Weapon fields (RF3 clean single damage + trait!)
  dmg?: number;
  dmgType?: PhysDamageType;
  weaponTrait?: WeaponTraitId;
  grip?: '1h' | '2h';
  ranged?: boolean;
  range?: number;
  // Armor / Protection fields (RF3 clean single Protection!)
  prot?: number;
  // Weight (Encumbrance vs STR carrying capacity!)
  weight?: number;
  // RF3 Enchantment / Upgrade level (+0 .. +5)
  enchant?: number;
  // Secondary & magical stats
  bonusHp?: number;
  bonusSight?: number;
  bonusCritChance?: number; // percentage points (e.g. 6 = +6%)
  bonusCritDmg?: number;    // percentage points (e.g. 25 = +25% crit dmg)
  bonusProtection?: number; // % magic protection
  bonusEvade?: number;      // % evade
  bonusStealth?: number;    // Reduces enemy notice/hearing distance!
  resistDark?: number;      // % Karanlık direnci
  resistLight?: number;     // % Aydınlık direnci
  resistFire?: number;      // % Ateş direnci
  resistWater?: number;     // % Su direnci
  resistEarth?: number;     // % Toprak direnci
  resistAir?: number;       // % Hava direnci
  // Physical damage-type passive reduction (e.g. slash: 1 -> always ignores 1 slash dmg!)
  physPassive?: Partial<Record<PhysDamageType, number>>;
  // Stat bonuses
  bonusStr?: number;
  bonusInt?: number;
  bonusAgi?: number;
  // Spellbook & Staff magic fields
  spellElement?: MagicElement;
  spellName?: string;
  mpCost?: number;
  manaOnHit?: number;
  bonusMagicPowerPct?: number;
  spellMpDiscount?: number;
  // Active artifacts
  charge?: number;
  maxCharge?: number;
  tier?: number;
  qty?: number;
  quality?: ItemQuality;    // -3 Bronz .. +3 Yeşimtaşı
  minQuality?: ItemQuality; // Minimum material tier this item can exist in (e.g. -1 Çelik+, +1 Ay Çeliği+)
  material?: ItemMaterialId; // Craft-ready material identity (drives visuals directly!)
  isSpecial?: boolean;      // True for unique relic items with distinct silhouettes!
  potionColor?: PotionColorId; // For unidentified potion class!
  rarity?: 'common' | 'rare' | 'memory';
  chestTier?: ChestTier; // For chests ('normal' | 'gold' | 'diamond') and matching keys ('gold' | 'diamond')!
  keyGuaranteedQuality?: boolean; // True on Hard difficulty when key was absent on floor -> guaranteed Quality/Artifact!
  belongsToDuelist?: boolean; // True when key was placed in Duelist Hall (picking it up angers Red Duelist!)
  droppedByHero?: boolean; // True when hero dropped item (stays on tile + shows pickup square above Bag!)
  lastEquipSlot?: EquipSlotKey; // Remembers last slot this item was equipped in for smart Quick-Belt re-equipping!
}

export interface EquipmentSlots {
  weapon: number | null;
  head: number | null;
  body: number | null;
  boots: number | null;
  trinket1: number | null;
  trinket2: number | null;
  artifact1: number | null;
  artifact2: number | null;
}

export type QuickBeltPage = [number | null, number | null, number | null, number | null];
export type QuickBeltPageIndex = 0 | 1 | 2; // 0 = Sekme 1, 1 = Sekme 2, 2 = ATMA (Always Throw!)
export type TileDecal = 'ash' | 'ice_shards';

export interface SandboxStatOffsets {
  maxHp?: number;
  maxMp?: number;
  dmg?: number;
  prot?: number;
  critChance?: number;
  critDmgPct?: number;
  evade?: number;
  protection?: number;
  magicPowerPct?: number;
  maxWeight?: number;
  stealth?: number;
  sight?: number;
  maxSpeed?: number;
  resistDark?: number;
  resistLight?: number;
  resistFire?: number;
  resistWater?: number;
  resistEarth?: number;
  resistAir?: number;
}

export type AdjustableStatKey =
  | 'str'
  | 'int'
  | 'agi'
  | 'level'
  | 'hp'
  | 'mp'
  | 'speed'
  | 'hunger'
  | 'gold'
  | keyof SandboxStatOffsets;

export interface SandboxState {
  isTestMode: boolean;
  revealAll: boolean;
  godMode: boolean;
  itemQuality: ItemQuality;
}

export interface HeroStatsSummary {
  str: number;
  int: number;
  agi: number;
  weight: number;
  maxWeight: number;
  overweight: number;
  encumbered: boolean;
  dmg: number;
  dmgType: PhysDamageType;
  weaponTrait?: WeaponTraitId;
  isRanged: boolean;
  range: number;
  magicPowerPct: number;
  spellMpDiscount: number;
  manaOnHit: number;
  critChance: number;
  critDmgPct: number;
  prot: number;
  physPassive: Record<PhysDamageType, number>;
  protection: number;
  evade: number;
  resistDark: number;
  resistLight: number;
  resistFire: number;
  resistWater: number;
  resistEarth: number;
  resistAir: number;
  sight: number;
  maxSpeed: number;
  stealth: number;
}

export interface Hero {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  level: number;
  xp: number;
  nextXp: number;
  // Core attributes
  str: number;
  int: number;
  agi: number;
  statPoints: number;
  // Direct stat overrides/offsets for Test Mode tweaking
  statOffsets?: SandboxStatOffsets;
  // Speed-step (Shift-walk without advancing enemy turn!)
  speed: number;
  maxSpeed: number;
  speedRegenCounter: number;
  // Hunger & Food system (regen stops below 30; escalating starvation at 0!)
  hunger: number;
  maxHunger: number;
  starveTick: number;
  starveHits: number;
  // Artifact 12-turn recharge clock
  chargeCounter: number;
  bagCapacity: number;
  gold: number;
  kills: number;
  regenCounter: number;
  bleedTurns: number;
  burnTurns: number;
  chillTurns: number;
  frozenTurns: number;
  iceStreak: number;
  invisibleTurns: number;
  lanternBoostTurns: number;
  inventory: Item[];
  equipment: EquipmentSlots;
  quickPages: [QuickBeltPage, QuickBeltPage, QuickBeltPage];
  activeQuickPage: QuickBeltPageIndex;
  facing?: 1 | -1;
  hitFlash: number;
}

export interface TorchLight {
  x: number;
  y: number;
}

export interface LogEntry {
  text: string;
  tone: 'info' | 'good' | 'warn' | 'danger' | 'memory';
  turn: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
  duration: number;
}

export interface GameEvent {
  type:
    | 'hero_step'
    | 'hero_attack'
    | 'hero_spell'
    | 'enemy_attack'
    | 'enemy_spell'
    | 'knockback'
    | 'stun'
    | 'evade'
    | 'resist'
    | 'damage'
    | 'heal'
    | 'search'
    | 'levelup'
    | 'chest'
    | 'pickup'
    | 'door'
    | 'equip'
    | 'sharpen'
    | 'spark'
    | 'trap'
    | 'stairs'
    | 'death'
    | 'telegraph'
    | 'cloak'
    | 'throw'
    | 'potion_shatter'
    | 'fire_burst'
    | 'frost_burst'
    | 'ice_shatter'
    | 'steam_hiss'
    | 'ice_slide'
    | 'fire_extinguish'
    | 'heal_burst'
    | 'mana_burst'
    | 'trap_found';
  phase?: 'hero' | 'enemy';
  x: number;
  y: number;
  fromX?: number;
  fromY?: number;
  targetX?: number;
  targetY?: number;
  actorId?: number;
  enemyKind?: EnemyKind;
  dmgType?: PhysDamageType;
  element?: MagicElement;
  potionEffect?: PotionEffectId;
  ranged?: boolean;
  speedStep?: boolean;
  surface?: 'stone' | 'water' | 'grass';
  value?: number;
  crit?: boolean;
  surprise?: boolean;
  physImmune?: boolean;
  zeroReason?: 'miss' | 'blocked' | 'evaded' | 'stopped';
  weaponVisual?: VisualStyleId;
  weaponGrip?: '1h' | '2h';
  killed?: boolean;
  isGold?: boolean;
  chestTier?: ChestTier;
  itemVisual?: VisualStyleId;
  itemQuality?: ItemQuality;
  scannedTiles?: Array<{ x: number; y: number }>;
  text?: string;
}

export interface DungeonFloor {
  depth: number;
  width: number;
  height: number;
  tiles: number[];
  explored: number[];
  visible: number[];
  torches: TorchLight[];
  moonShafts: { x: number; y: number }[];
  stairsX: number;
  stairsY: number;
  spawnX: number;
  spawnY: number;
  forgeCharges: number;    // How many free uses the floor's weapon sharpening anvil has
  forgeQuality: 1 | 2;     // 1 = Simple/Rough Forge, 2 = Master Ornate Forge!
  armoryCharges: number;   // How many free uses the floor's armor reinforcement bench has
  armoryQuality: 1 | 2;    // 1 = Simple Armorer Bench, 2 = Master Armorer Bench!
  trappedRacks: string[];  // Keys "x,y" of Armory props wired to trigger the full-room spike trap!
  armoryTriggerPlates: string[]; // Keys "x,y" of hidden floor pressure plates in Armory wired to trigger room spikes!
  revealedRacks: string[]; // Keys "x,y" of trapped Armory props/plates spotted via Search!
  rackKitPos: string | null; // Key "x,y" of the Armory prop hiding an Armor Reinforcement Kit (30% chance)
  armorySpikes: Array<{ x: number; y: number; turns: number }>; // Active room-wide floor spikes (2 turns, 10+10 = 20 dmg!)
  grassHiddenKeys: Record<string, 'gold' | 'diamond'>; // Keys "x,y" of tall grass tiles concealing a hidden key!
  profileId: string;       // Which FloorGenerationProfile generated this depth
  respawnCounter: number;  // Turn counter for gradual monster respawning
  rooms: RoomPlacementMeta[]; // Room metadata for room-entry mechanics & inspection
  hazards: TileHazard[];   // Active fire / frost / heal / mana tiles on the floor
  fireWaves: FireWave[];   // Expanding circular fire waves from shattered Fire Potions
  doorHp: Record<string, number>; // Remaining HP of frozen doors ("x,y" -> hp)
  decals: Record<string, TileDecal>; // Persistent floor/water decals ("x,y" -> 'ash' | 'ice_shards'); water cleans ash!
  sewerDrains: Array<{ x: number; y: number }>; // Wall-mounted sewer grates pouring water into rooms!
}

export interface GameState {
  version: number;
  difficulty: GameDifficulty;
  turn: number;
  alive: boolean;
  deathCause: string;
  nextEntityId: number;
  hero: Hero;
  floor: DungeonFloor;
  enemies: Enemy[];
  groundItems: Item[];
  logs: LogEntry[];
  /** Per-session randomized potion color -> effect mapping (changes every new run!) */
  potionTable: Partial<Record<PotionColorId, PotionEffectId>>;
  /** Per-session randomized potion color -> bottle shape mapping (changes every new run!) */
  potionShapes: Partial<Record<PotionColorId, PotionBottleShape>>;
  /** Colors actively used in this run's potion pool */
  activePotionColors: PotionColorId[];
  /** Colors the player has already tasted/identified in this run */
  identifiedPotions: PotionColorId[];
  /** Test Arena / Sandbox configuration */
  sandbox?: SandboxState;
}
