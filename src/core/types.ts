import type { MilestoneId } from './milestones';
import type { TraitId } from './traits';
import type { FloorRule } from './links';
import type { FloorTrial, StagePlan } from './trials';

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
  Lava = 32, // Molten lava floor from Magma Zemin (burns & high fire dmg; 1st water -> steam, 2nd water -> CooledLava!)
  LavaSteamed = 33, // Steaming crusted lava after 1st water hit (still hot; 2nd water cools to CooledLava!)
  CooledLava = 34, // Solidified dark basalt/obsidian floor after 2nd water hit (safe, no longer burns!)
  Meadow = 35, // Flat lush green meadow ground tile (Av Odası / Geyik Odası zemin çimeni — does NOT block sight!)
  HutFloor = 36, // Warm hand-hewn timber floor for Savaşçı Usta Kulübesi!
  ShrineFloor = 37, // Arcane-inlaid stone floor for Büyü Mabedi!
  CoatBasin = 38, // Silah kaplama nesnesi (Zehir Kazanı, Köz Yalağı, Ay Suyu, Kan Taşı): üstünden geçilmez
  Barricade = 39, // Sınav odası: kütük barikat (ateş yakar, balta parçalar)
  FlameGate = 40, // Sınav odası: sönmez alev (buz ya da su söndürür)
  IronGate = 41, // Sınav odası: demir kapı (levha, kol ya da rünlerle kalkar)
  TrialStone = 42, // Sınav nesnesi: kol, rün taşı, kitabe, ayna (üstünden geçilmez)
  DoorLocked = 43,
  Rubble = 44,
  Chasm = 45, // Uçurum: yalnız süzülen geçer
  EyeGate = 46, // Sınav odası: gözlü taş kapı (göz görmezken açılır)
  DeepWater = 47, // Batık Kapı: vana çekene ya da donana kadar geçilmez; süzülen üstünden geçer
}

export type GameDifficulty = 'easy' | 'normal' | 'hard';
export type GameMode = 'dummy' | 'test' | 'dungeon';

export type StarterItemId =
  | 'sword'
  | 'spear'
  | 'axe'
  | 'mace'
  | 'dagger'
  | 'fist'
  | 'bow'
  | 'staff'
  | 'chain_body'
  | 'chain_helm'
  | 'chain_boots'
  | 'traveler_body'
  | 'traveler_boots'
  | 'spellbook';

export interface StarterChoice {
  id: StarterItemId;
  element?: MagicElement;
}
export type RaceId = 'human';
export type ChestTier = 'normal' | 'gold' | 'diamond' | 'food';
export type WeaponTraitId = 'cleave' | 'knockback' | 'pierce_armor' | 'backstab' | 'staff_int';

export type PhysDamageType = 'slash' | 'pierce' | 'crush';
export type MagicElement = 'dark' | 'light' | 'fire' | 'water' | 'earth' | 'air' | 'electric';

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
  | 'submerged_chamber'
  | 'feast_grove'
  | 'boss_arena'
  | 'sarcophagus_crypt'
  | 'valve_chamber'
  | 'smelter_room'
  | 'mirror_corridor'
  | 'memory_chamber'
  | 'silent_library'
  | 'prison_cell'
  | 'scales_chamber'
  | 'crumbling_floor'
  | 'monster_sanctuary'
  | 'spell_shrine'
  | 'master_hut'
  | 'venom_vat'
  | 'ember_trough'
  | 'moon_basin'
  | 'blood_altar'
  | 'trial_vault';

/** Sınav odasının girişini kapatan engel */
export type TrialId = 'barricade' | 'flame' | 'plate' | 'lever' | 'runes' | 'chasm' | 'eye' | 'mirror'
  // Bölgelerin kendi sınavları: Mahzen, Sarnıç, Ocaklar, Tapınak, Saray
  | 'tomb' | 'flood' | 'cast' | 'twin' | 'memory'
  /** Bağlı katlar: levhası üst kattaki kuyunun altında */
  | 'well';
/** Sınav sandığının türü */
export type TrialRewardId = 'gear' | 'book' | 'trinket' | 'kit';

/** Elmas sandığın görevi: uyuyan bekçi · iç içe iki sınav · katlara dağılmış üç parça · kan bedeli */
export type DiamondQuestId = 'guard' | 'chain' | 'shards' | 'price';

/** Kamp ateşinde pişen yemekler */
export type MealId = 'roast' | 'ember_mushroom' | 'brew' | 'stew' | 'herb_roast' | 'soup' | 'feast';

/** Kaplama odalarında silaha işlenen etki */
export type WeaponOilId = 'venom' | 'ember' | 'moon' | 'blood';

export type ClanId = 'warrior' | 'mage' | 'shadow';

/** Klan görevi: 1 avcı, 2 klana özel iş, 3 rakip lider */
export interface ClanTask {
  rank: 1 | 2 | 3;
  depth: number;
  /** Avcının ya da liderin adı */
  foe?: string;
  /** Usulünce gidiyor mu */
  proper: boolean;
  /** Sancak dikildi: kalan tur · Mühür: ilk dokunuştan beri geçen tur */
  hold?: number;
  timer?: number;
  lit?: number;
}

export interface ClanState {
  pair: [ClanId, ClanId];
  sworn?: ClanId;
  /** Bitirilen son rütbe */
  rank: 0 | 1 | 2 | 3;
  task?: ClanTask;
  /** Görev kaçırıldı, elçi yeniden verecek */
  missed?: boolean;
  /** Rakip lider öldü, devriye gelmez */
  broken?: boolean;
  /** Son Kale'nin bu oyunda en son işlediği kat */
  stoodAt?: number;
  freeCasts?: number;
  veiledAt?: number;
}

export type FloorRoomPropKind =
  | 'clan_envoy'
  | 'clan_plinth'
  | 'clan_seal'
  | 'clan_box'
  | 'clan_flag'
  | 'sarcophagus'
  | 'valve'
  | 'smelter'
  | 'mirror_panel'
  | 'memory_altar'
  | 'lectern'
  | 'prisoner'
  | 'scales'
  | 'crumble'
  | 'coat_basin'
  | 'campfire'
  | 'trial_lever'
  | 'trial_plate'
  | 'trial_rune'
  | 'trial_tablet'
  | 'trial_lamp'
  | 'trial_mirror'
  | 'trial_twin'
  | 'well'
  | 'well_stone'
  | 'great_brazier'
  | 'floor_plug';

export interface FloorRoomProp {
  id: number;
  kind: FloorRoomPropKind;
  x: number;
  y: number;
  roomId: number;
  used?: boolean;
  hasReward?: boolean;
  revealed?: boolean;
  crumbleTimer?: number;
  element?: MagicElement;
  oil?: WeaponOilId;
  /** Sınav nesnesi: kattaki kaçıncı sınava ait, hangi rün (lambada yön, aynada eğim) */
  trial?: number;
  rune?: number;
  /** Levha: son uyarı hangi yığın içindi */
  lightPile?: number;
  /** Klan nesnesi: kimin, altında hangi kare vardı */
  clan?: ClanId;
  under?: Tile;
  /** Esir ya da elçi dövüşürse alacağı kimlik */
  bodyId?: number;
}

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

export type EnemyKind =
  | 'rat'
  | 'slime'
  | 'skeleton'
  | 'warden'
  | 'wraith'
  | 'statue'
  | 'duelist'
  | 'duelist_archer'
  | 'weapon_master'
  | 'merchant'
  | 'prisoner'
  | 'deer'
  | 'crypt_archer'
  | 'spore_sac'
  | 'grave_priest'
  | 'chain_warden'
  | 'crypt_bat'
  // Region 2: Boğuk Sarnıç (Kat 6–10)
  | 'cistern_stalker'
  | 'drowned_bellman'
  | 'cistern_crab'
  | 'cistern_mother'
  // Region 3: Köz Ocakları (Kat 11–15)
  | 'ember_beetle'
  | 'clan_guard'
  | 'clan_adept'
  | 'clan_shade'
  | 'cinder_hound'
  | 'rune_golem'
  | 'bellows_man'
  | 'lode_anvil'
  | 'forge_master'
  // Region 4: Ay Tapınağı (Kat 16–20)
  | 'moon_monk'
  | 'moon_moth'
  | 'mirror_wraith'
  | 'silver_weaver'
  | 'marble_maiden'
  | 'eclipsed_priestess'
  // Region 5: Hatıra Sarayı (Kat 21–25)
  | 'memory_echo'
  | 'memory_self'
  // Summoned & Sandbox
  | 'shadow_servant'
  | 'dummy';

/** Olay günlüğündeki bilgi satırlarının başı */
export const INFO_MARK = 'Bilgi › ';

/** Adı olan nadir düşmanlar */
export type RareId = 'harun' | 'dipsiz' | 'kel_riza' | 'suskun' | 'dun';
export type TipId = 'affinity' | 'surprise' | 'noise' | 'water_crit' | 'heavy_attack' | 'search' | 'lock_door' | 'pillar' | 'hide' | 'bait' | 'wet' | 'oil' | 'smoke' | 'float' | 'pit' | 'limp' | 'mood' | 'pack' | 'dread' | 'web' | 'gaze' | 'magnet' | 'gust' | 'well' | 'rule_dark' | 'rule_flood';
export type TrialTipId = `trial_${TrialId}`;

/** Hız Adımı'nın ulaştığı kare: kaçıncı adımda, hangi kareden */
export interface DashCell {
  x: number;
  y: number;
  d: number;
  from?: DashCell;
}

export interface MerchantOffer {
  id: string;
  price: number;
  sold: boolean;
  /** Kalan adet; her alışta fiyatı artar */
  left?: number;
  item: Item;
}

export interface FloorMerchant {
  x: number;
  y: number;
  offers: MerchantOffer[];
  identifyCost: number;
  bodyId?: number;
}

/** Kızan sakinin ardında kalan: tezgâh halısı, elçi sancağı, kırık ya da açık kafes */
export interface FloorRemain {
  kind: 'rug' | 'banner' | 'cage';
  x: number;
  y: number;
  clan?: ClanId;
  broken?: boolean;
}

export type WeaponClassId = 'sword' | 'spear' | 'fist' | 'axe' | 'dagger' | 'mace' | 'bow' | 'staff';
export type WeaponSkillId =
  | 'sword_whirlwind'
  | 'spear_overhead'
  | 'fist_concussive'
  | 'axe_cleave_bleed'
  | 'dagger_shadow_leap'
  | 'sword_parry'
  | 'spear_brace'
  | 'fist_flurry'
  | 'axe_split'
  | 'dagger_throw'
  | 'mace_quake'
  | 'mace_sunder'
  | 'bow_pin'
  | 'bow_volley'
  | 'staff_drain'
  | 'staff_overflow';

export interface LearnedWeaponSkill {
  id: number;
  skillId: WeaponSkillId;
  weaponClass: WeaponClassId;
  name: string;
  desc: string;
  range: number;
  cooldown: number;
  mpCost: number;
}

export interface HeroWeaponChannel {
  skillId: 'sword_whirlwind';
  turnsRemaining: number;
  totalTurns: number;
}

/** Karşılama ve Siper: kahraman beklerken açık kalan duruş */
export interface HeroGuard {
  skillId: 'sword_parry' | 'spear_brace';
  turnsRemaining: number;
  /** Bu tur bekleyerek korundu */
  held: boolean;
}

export interface FloorWeaponMaster {
  x: number;
  y: number;
  roomId: number;
  questAccepted: boolean;
  questCompleted: boolean;
  carrierEnemyId?: number;
  swordItemId?: number;
  taughtSkillId?: WeaponSkillId;
  /** Dövüşürse alacağı kimlik */
  bodyId?: number;
}

export interface FloorRaidSchedule {
  thresholds: number[]; // e.g. [0.40, 0.70] — triggers when explored ratio crosses threshold!
  triggeredCount: number;
}
export type EliteMod = 'armored' | 'swift' | 'cursed' | 'flame_trail' | 'soaked_aura' | 'reflecting';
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
  /** Vuruşla son itildiği tur: hemen ardından yeniden itilmez */
  pushedAt?: number;
  hitFlash: number;
  /** True when the monster had clear sight of the hero on the previous turn (false -> next attack is a Surprise Attack!) */
  sawHeroLastTurn?: boolean;
  /** If true, regular physical attacks miss/phase through; ONLY Surprise Attacks or Magic can hurt this monster! */
  requiresSurpriseForPhysical?: boolean;
  /** Bu tura kadar ete bürünmüş: silah işler */
  solidUntil?: number;
  /** If true (e.g. Forge Statue), stays dormant & harmless until the hero attacks it! */
  passiveUntilHit?: boolean;
  /** Savaşçı Usta: ağır darbeden bu yana kaç kez vurdu */
  blows?: number;
  /** Optional guaranteed item dropped on death (e.g. hidden Whetstone inside a Forge Statue) */
  guaranteedDrop?: Item;
  /** Optional pack/group tag (e.g. 'duelist_hall') so provoking one wakes their partner too! */
  allyGroup?: string;
  /** Optional ranged bow attack range for archer enemies */
  rangedRange?: number;
  /** Duelist key-theft rage countdown (5-6 turns warning/swearing before attacking!) */
  angryTurns?: number;
  stolenKeyTier?: 'gold' | 'diamond';
  /** Son gördüğü yerde seni bulamadı, birkaç tur çevreyi arar */
  searchTurns?: number;
  searchGoal?: { x: number; y: number };
  /** Üst üste yerinden kıpırdayamadığı tur */
  stuckTurns?: number;
  bashTurn?: number;
  /** Yerdeki ete gidiyor ya da yiyor */
  eating?: { id: number; hp: number; turns: number };
  refusesBait?: boolean;
  calledHelp?: boolean;
  retreatTurns?: number;
  /** Elemental & control status effects */
  burnTurns?: number;
  /** Yanmanın tur başına hasarı; onu başlatan ateşten gelir */
  burnDmg?: number;
  /** Uzaktan vurulunca o tur bir adım fazla koşar */
  rushSteps?: number;
  chillTurns?: number;
  frozenTurns?: number;
  stunTurns?: number;
  /** Optional % magic protection chance to negate incoming spells (reduced by hero's magicPenPct!) */
  magicProt?: number;
  /** Per-monster perception & stealth detection stats */
  visionRange?: number;
  sleepNoticeDist?: number;
  hearingRange?: number;
  lookDx?: number;
  lookDy?: number;
  /** 6.1–6.5 Region 1 New Monster, Elite & Boss State */
  eliteMod?: EliteMod;
  moveCounter?: number;
  aimTargetX?: number;
  aimTargetY?: number;
  ritualTargetX?: number;
  ritualTargetY?: number;
  ritualTurns?: number;
  bossPhase?: 1 | 2 | 3;
  bossSpinTurns?: number;
  bossWhipDx?: number;
  bossWhipDy?: number;
  isBoss?: boolean;
  /** 7.7 Region 2–5 Special States */
  submerged?: boolean;
  soaked?: boolean;
  mirroredElement?: MagicElement;
  bellCooldown?: number;
  /** Unutulmuş Yankı: son yediği hasar türü (ona direnir) */
  rememberedHit?: PhysDamageType | MagicElement;
  rare?: RareId;
  /** Oyuncu onu gördü, adı duyuruldu */
  rareSeen?: boolean;
  /** Harun kalktı ya da Dün geri döndü: ikinci kez yapamaz */
  rareSpent?: boolean;
  /** Harun'un kafatası kaç tur daha yuvarlanır */
  skullTurns?: number;
  /** Dipsiz'in karnındakiler */
  swallowed?: Item[];
  /** Dün'ün son turları */
  past?: Array<{ x: number; y: number; hp: number }>;
  /** Türün kendi hamlesine kalan tur (körük, mıknatıs, ağ) */
  skillCd?: number;
  /** Körüğü patladı: artık üfleyemez */
  torn?: boolean;
  /** Mıknatıslı Örs kızdı: çekmez, gövdesi yumuşak */
  hotTurns?: number;
  /** Mermer Bakire kaç turdur bakış altında (0 = canlı) */
  stoneTurns?: number;
  /** Vuruşunun kıymığı gözünü kırptırdı: bu tur bakış onu tutmaz */
  blinked?: boolean;
  /** Ağa takılı: pinTurns boyunca kıpırdayamaz */
  webbed?: boolean;
  /** Taşkabuk Yengeç: kabuğa çekildiği kalan tur (hareketsiz, +4 koruma; ezme kabuğu açar) */
  shellTurns?: number;
  shellUsed?: boolean;
  /** Uçan ısırıp kaçanlar: kaç tur uzaklaşacak */
  fleeTurns?: number;
  /** Patronun haber verdiği büyü: gelecek tur atılır, sütun arkasına geçen kurtulur */
  pendingSpell?: { element: MagicElement; name: string; range: number; floods?: boolean; blinks?: boolean };
  /** Patronun dondurma/sersemletmeye bağışık olduğu son tur */
  controlGuard?: number;
  /** Kemik Düdük: bu canavar oyuncunun yanında geçici dost olarak savaşır */
  allyTurns?: number;
  /** Tür Merceği: ilk vuruş 1,5× işler */
  lensMarked?: boolean;
  /** Canavar temel nitelikleri (Domine Et ve taktiksel bilgi kartı için) */
  str?: number;
  int?: number;
  agi?: number;
  /** Su Hapsi: su baloncuğunda havada asılı (her tur 2 hasar, dışarıdan vurulabilir) */
  waterPrisonTurns?: number;
  /** Islak durum: su hasarına karşı +%25 zayıf */
  wetTurns?: number;
  /** Şaşkınlık: rastgele yönlere sapar, kafasında şaşırma animasyonu */
  confusedTurns?: number;
  /** Körlük: rastgele gezinir ve etrafındaki herkese (diğer canavarlar dahil) saldırır */
  blindTurns?: number;
  /** Süzülme İksiri çarptı: yerden kalktı, çaresiz */
  floatTurns?: number;
  /** Üst kattan düştü; ilk görüldüğünde söylenir */
  fallen?: boolean;
  clan?: ClanId;
  clanRole?: 'hunter' | 'leader' | 'envoy';
  /** Tüccarın elindeki şişe, ölünce saçılacak altını; atışı ya da zinciri için bekleme */
  flask?: 'fire' | 'water';
  purse?: number;
  folkCd?: number;
  /** Kat sakiniyken kızdırıldı */
  folk?: boolean;
  /** İlk vuruşu görmeden mi yedi */
  firstBlood?: boolean;
  /** Kalkanı önde */
  guardUp?: boolean;
  /** Büyücünün sıçraması ve fedainin görünür kaldığı tur */
  clanCd?: number;
  clanHp?: number;
  /** Nöbet yeri: avlanmıyorken buradan ayrılmaz */
  post?: { x: number; y: number };
  called?: boolean;
  /** Asit zırhını eritti */
  corroded?: boolean;
  /** Yavaşlama: 1 turda atacağı adımı 2 turda atar (Hortum dış halkası) */
  slowedTurns?: number;
  slowParity?: number;
  /** Karanlık 2. Kitap: Domine edilmiş kalıcı dost canavar */
  dominatedByHero?: boolean;
  dominateOrder?: number;
  /** Karanlık 3. Kitap: Çağrılmış Gölge Hizmetkarı */
  summonedServant?: boolean;
  /** Bu dost canavarın kilitlediği (mühürlediği) Mana miktarı */
  sealedMana?: number;
  /** Balta Sanatı: 3 tur boyunca kanama hasarı */
  bleedTurns?: number;
  /** Çivileme: yürüyemez, ama yanındakine vurur */
  pinTurns?: number;
  /** Kalkan Ezme: geçici düşen koruma */
  sunderTurns?: number;
  sunderAmt?: number;
  /** Zehir kaplaması */
  poisonTurns?: number;
  poisonDmg?: number;
  /** Büyü Mabedi koruyucusu: sürpriz saldırı yemez (daima tetikte) */
  immuneToSurprise?: boolean;
  /** Büyü Mabedi koruyucusu: büyülere tam bağışık */
  magicImmune?: boolean;
  /** Büyü Mabedi lideri */
  isShrineLeader?: boolean;
  /** Savaşçı Usta görevi: Mitril Kılıç taşıyan 2x güçlendirilmiş canavar */
  isMithrilCarrier?: boolean;
  /** Üstünde sandık anahtarı ya da anahtar parçası taşıyor */
  carriesKey?: 'gold' | 'diamond' | 'shard';
  /** Baskın (Raid) mangası üyesi */
  isRaidEnemy?: boolean;
  /** Topallarken son duraksamadan beri attığı adım */
  limpSteps?: number;
  /** Arkadaşının ölümüne tepkisi. moodShock: o turu irkilerek ya da böğürerek geçirir. Bir canavar bir kez yaşar. */
  mood?: 'fear' | 'rage';
  moodTurns?: number;
  moodShock?: boolean;
  grieved?: boolean;
  /** Kahraman onu gördü / o kahramanın peşine düştü: gizlice geçme tecrübesi için */
  glimpsed?: boolean;
  /** İz Silen: kaç tur sırtını dönük tutar */
  dullTurns?: number;
  roused?: boolean;
  /** Sürüsünü beklerken çevrende dolaştığı tur ve o andaki canı */
  stalkTurns?: number;
  stalkHp?: number;
  stalking?: boolean;
  /** Ateşin önünde geçirdiği tur; dolunca alışır */
  fireNerve?: number;
  /** Bu tur ateşten çekiniyor */
  cowed?: boolean;
  /** Son tutuşup paniklediği tur */
  panicAt?: number;
  /** Güve ateşe kapıldı */
  drawn?: boolean;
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

export type PotionColorId = 'red' | 'green' | 'blue' | 'amber' | 'violet' | 'silver' | 'teal' | 'onyx' | 'rose';
export type PotionEffectId = 'heal' | 'mana' | 'fire' | 'frost' | 'levitate' | 'smoke' | 'rain' | 'oil' | 'acid';
export type PotionBottleShape = 'round' | 'diamond' | 'teardrop' | 'square' | 'tall' | 'gourd';

/** 4: kitabı yok, bir elementin üç büyüsü öğrenilince kendiliğinden açılır */
export type SpellBookTier = 1 | 2 | 3 | 4;
export type ScrollGlyphId = 'kael' | 'vorn' | 'syr' | 'thul' | 'oth' | 'nyx' | 'mor' | 'zeth' | 'ild' | 'runa';
export type ScrollEffectId = 'identify' | 'upgrade_trinket' | 'invisibility' | 'teleport' | 'blood_curse' | 'remove_curse' | 'discovery' | 'transmute' | 'awakening' | 'flash';

export type WeaponCurseId = 'disorient' | 'dull' | 'blink' | 'volatile' | 'loud_steps';
export type GearCurseId = 'brittle' | 'stagger' | 'vines' | 'phase' | 'hemorrhage';
export type ItemCurseId = WeaponCurseId | GearCurseId;

export type TrinketPassiveId =
  // 15 Ring Passives
  | 'ring_str'
  | 'ring_agi'
  | 'ring_int'
  | 'ring_crit_chance'
  | 'ring_crit_dmg'
  | 'ring_noise'
  | 'ring_elem_res'
  | 'ring_elem_dmg'
  | 'ring_min_dmg'
  | 'ring_max_dmg'
  | 'ring_weight'
  | 'ring_mp'
  | 'ring_hp'
  | 'ring_speed'
  | 'ring_magic_prot'
  // 8 Rare Niche Necklace Passives
  | 'neck_lifesteal'
  | 'neck_knockback'
  | 'neck_water_bath'
  | 'neck_armor_pen'
  | 'neck_elem_res'
  | 'neck_magic_prot'
  | 'neck_magic_pen'
  | 'neck_luck';

export interface LearnedSpell {
  id: number;
  spellId: string;
  name: string;
  desc: string;
  spellElement: MagicElement;
  bookTier: SpellBookTier;
  visual: VisualStyleId;
  dmg: number;
  mpCost: number;
  range: number;
  castTurns?: number;
  cooldown?: number;
  selfCast?: boolean;
  sealedMp?: number;
}

export interface HeroCastingState {
  spellId: string;
  learnedId: number;
  spellName: string;
  element: MagicElement;
  targetX: number;
  targetY: number;
  dirX?: number;
  dirY?: number;
  turnsRemaining: number;
  totalTurns: number;
  mpCost: number;
  /** Tek hedefli büyülerde izlenen düşman: kareyi değil onu takip eder */
  targetId?: number;
  previewTiles: Array<{ x: number; y: number }>;
}

export interface HeroGolemForm {
  turnsRemaining: number;
  golemHp: number;
  golemMaxHp: number;
  savedHp: number;
  savedMaxHp: number;
}

export interface TsunamiWave {
  id: number;
  frontX: number;
  frontY: number;
  dirX: number;
  dirY: number;
  turnsRemaining: number;
  dmg: number;
  hitEnemyIds: number[];
  /** Which of the 5 perpendicular lanes (-2..+2) are still flowing (a lane stops permanently when it hits a wall!) */
  activeLanes?: boolean[];
}

export interface VortexField {
  id: number;
  cx: number;
  cy: number;
  turnsRemaining: number;
  maxTurns: number;
}

export interface LightZone {
  id: number;
  cx: number;
  cy: number;
  turnsRemaining: number;
  maxTurns: number;
}

export interface TileHazard {
  x: number;
  y: number;
  kind: 'fire' | 'frost' | 'heal' | 'mana' | 'poison';
  turns: number;
  /** Büyüden doğdu: büyü yemeyen muhafızlara işlemez */
  spell?: boolean;
  /** Senin yüzünden çıktı: Usta'ya değerse kızar */
  hero?: boolean;
  /** Bu tur bırakıldı: üstündekine ancak gelecek tur işler */
  fresh?: boolean;
  /** Bu ateşin tur başına yakma gücü (yoksa sıradan ateş) */
  power?: number;
  /** Bu ateşin daha önce tutuşturduğu düşmanlar: aynı ateş aynı düşmanı ikinci kez yakmaz */
  litIds?: number[];
}

/** Zemini örten ince tabaka. Ateş ve ayazdan ayrı durur: aynı karede yağ ile alev buluşabilir. */
export type FilmKind = 'oil' | 'acid' | 'smoke' | 'steam';
export interface TileFilm {
  x: number;
  y: number;
  kind: FilmKind;
  turns: number;
}

/** Yağmur İksiri'nin yağdırdığı alan */
export interface RainField {
  cx: number;
  cy: number;
  r: number;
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
  | 'scroll'
  | 'potion'
  | 'food'
  | 'whetstone'
  | 'armorkit'
  | 'key'
  | 'gold'
  | 'stone'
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
  // Spellbooks — 7 Elemental Grimoires
  | 'tome_fire' | 'tome_water' | 'tome_earth' | 'tome_air' | 'tome_electric' | 'tome_light' | 'tome_dark'
  // Headgear — 4 Metal Warrior sets (2 Light + 2 Heavy) + 5 Original Theme sets
  | 'helm_chain' | 'helm_scale' | 'helm' | 'helm_bastion'
  | 'hood' | 'wizard' | 'head_robe' | 'crown' | 'head_day'
  // Body — 4 Metal Warrior sets (2 Light + 2 Heavy) + 5 Original Theme sets
  | 'body_chain' | 'body_scale' | 'plate' | 'body_bastion'
  | 'tunic' | 'body_star' | 'robe' | 'shadow' | 'body_day'
  // Boots — 4 Metal Warrior sets (2 Light + 2 Heavy) + 5 Original Theme sets
  | 'boots_chain' | 'boots_scale' | 'steel' | 'boots_bastion'
  | 'leather' | 'boots_star' | 'crimson' | 'rune' | 'boots_day'
  // Trinkets (6 Ring Styles + 5 Necklace Styles) / Artifacts / Consumables
  | 'ring_atk' | 'ring_hp' | 'ring_sight' | 'ring_crit' | 'ring_obsidian' | 'ring_ivory'
  | 'amulet_def' | 'amulet_fire' | 'amulet_crescent' | 'amulet_fang' | 'amulet_medallion'
  | 'art_lantern' | 'art_cloak' | 'art_chalice'
  | 'art_whistle' | 'art_bell' | 'art_brazier' | 'art_mirror'
  | 'art_anvil_heart' | 'art_lens' | 'art_hourglass' | 'art_lockpick'
  | 'potion_red' | 'potion_green' | 'potion_blue' | 'potion_amber' | 'potion_violet' | 'potion_silver'
  | 'potion_teal' | 'potion_onyx' | 'potion_rose' | 'scroll_mor' | 'scroll_zeth' | 'scroll_ild' | 'scroll_runa'
  | 'food_ration' | 'food_apple' | 'food_raw_meat' | 'food_cooked_meat'
  | 'food_mushroom' | 'food_herb' | 'food_ember_mushroom' | 'food_brew' | 'food_stew' | 'food_herb_roast' | 'food_soup' | 'food_feast'
  | 'scroll_cyan' | 'scroll_kael' | 'scroll_vorn' | 'scroll_syr' | 'scroll_thul' | 'scroll_oth' | 'scroll_nyx'
  | 'weight_stone' | 'scrap_iron' | 'key_cast' | 'key_shard_1' | 'key_shard_2' | 'whetstone_rough' | 'whetstone_fine' | 'armorkit_rough' | 'armorkit_fine'
  | 'key_gold' | 'key_diamond' | 'key_rusty' | 'gold' | 'chest' | 'chest_gold' | 'chest_diamond' | 'chest_food';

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
  // Weapon fields (min–max range, min >= 1: zero random weapon miss!)
  minDmg?: number;
  maxDmg?: number;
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
  bonusMp?: number;
  bonusMaxWeight?: number;
  bonusMaxSpeed?: number;
  bonusMinDmg?: number;
  bonusMaxDmg?: number;
  bonusSight?: number;
  bonusCritChance?: number; // percentage points (e.g. 6 = +6%)
  bonusCritDmg?: number;    // percentage points (e.g. 25 = +25% crit dmg)
  bonusProtection?: number; // % magic protection
  bonusEvade?: number;      // % evade
  bonusStealth?: number;    // Reduces enemy notice/hearing distance!
  // Trinket metadata & niche necklace passives
  trinketType?: 'ring' | 'necklace';
  trinketPassive?: TrinketPassiveId;
  lifesteal?: number;        // Heals +N HP per physical hit
  onHitKnockback?: number;   // Darbe Kolyesi'nin kademesi; şansa çeviren itemPushPct
  waterSplashLevel?: number; // 1 = 1x1 under target, 2 = 3x3 square, 3 = 5x5 square
  armorPenPct?: number;      // Ignores % of target physical protection
  magicPenPct?: number;      // Reduces target magic protection effectiveness by %
  luckDropPct?: number;      // +% item drop rate
  luckHighTierPct?: number;  // +% high-tier item drop rate
  resistDark?: number;      // % Karanlık direnci
  resistLight?: number;     // % Aydınlık direnci
  resistFire?: number;      // % Ateş direnci
  resistWater?: number;     // % Su direnci
  resistEarth?: number;     // % Toprak direnci
  resistAir?: number;       // % Hava direnci
  resistElectric?: number;  // % Elektrik direnci
  // Physical damage-type passive reduction (e.g. slash: 1 -> always ignores 1 slash dmg!)
  physPassive?: Partial<Record<PhysDamageType, number>>;
  // Stat bonuses
  bonusStr?: number;
  bonusInt?: number;
  bonusAgi?: number;
  // Spellbook & Staff magic fields
  spellElement?: MagicElement;
  spellName?: string;
  spellId?: string;
  bookTier?: SpellBookTier;
  intReq?: number;
  isBlankBook?: boolean;
  mpCost?: number;
  castTurns?: number;
  cooldown?: number;
  selfCast?: boolean;
  sealedMp?: number;
  manaOnHit?: number;
  bonusMagicPowerPct?: number;
  bonusElement?: MagicElement;
  bonusElementDmgPct?: number;
  spellMpDiscount?: number;
  /** Kitap yakılarak silaha işlenen element kaplaması (kitabın seviyesi kadar güçlü) */
  coatElement?: MagicElement;
  coatTier?: SpellBookTier;
  /** Kaplama odasından gelen etki; element kaplamasıyla aynı yuvayı paylaşır */
  coatOil?: WeaponOilId;
  /** Beceriyle fırlatıldı: yerden alınınca ele döner */
  thrownBySkill?: boolean;
  /** Zırh eritilerek asaya katılan büyü gücü (%, en çok 20) */
  meltedPowerPct?: number;
  // Scroll fields (per-session randomized ancient glyph!)
  scrollGlyph?: ScrollGlyphId;
  // Equipment Identification & Curses
  identified?: boolean;      // false = unknown stats/passive/curse until identified by use or Identify scroll
  idXp?: number;             // usage progress toward auto-identification
  cursed?: boolean;          // true = cursed item (cannot be unequipped once worn until Remove Curse!)
  cursedKnown?: boolean;     // true once curse status is known (via Identify scroll or equipping)
  curseId?: ItemCurseId;     // specific weapon or gear curse effect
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
  belongsToDuelist?: boolean; // Düellocu Odası'ndaki anahtar: alınca düellocu kızar
  /** Avcının kütüğe sapladığı balta */
  inStump?: boolean;
  /** Kahramanın bıraktığı et: et yiyen canavarları çeker */
  bait?: boolean;
  trialClue?: boolean; // Sınavın çözümü: kırılmaz, alınca iksirin adı öğrenilir
  trialReward?: TrialRewardId; // Anahtarsız sandığın içindekilerin türü
  /** Başında uyuyan bekçi: eşya alınınca uyanır */
  guardedBy?: number;
  /** Kan mühürlü elmas sandık: anahtar yerine bedel ister */
  priceLock?: boolean;
  pricePaid?: boolean;
  /** Av Kulübesi yandı: sandıktaki kâğıtlar da yanmış olabilir */
  scorched?: boolean;
  isQuestMithrilSword?: boolean; // True for Savaşçı Usta'nın kayıp Mitril Kılıcı görev eşyası!
  isSpellShrineChest?: boolean; // True for Büyü Mabedi ortasındaki en az 2. seviye kitap sandığı!
  droppedByHero?: boolean; // True when hero dropped item (stays on tile + shows pickup square above Bag!)
  lastEquipSlot?: EquipSlotKey; // Remembers last slot this item was equipped in for smart Quick-Belt re-equipping!
}

/** Kan mühürlü sandığın istediği bedellerden biri */
export interface ChestPrice {
  id: 'life' | 'item' | 'curse';
  itemId?: number;
  title: string;
  text: string;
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
  noise?: number;
  stealth?: number;
  sight?: number;
  maxSpeed?: number;
  resistDark?: number;
  resistLight?: number;
  resistFire?: number;
  resistWater?: number;
  resistEarth?: number;
  resistAir?: number;
  resistElectric?: number;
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
  mode?: GameMode;
  isTestMode: boolean;
  revealAll: boolean;
  godMode: boolean;
  itemQuality: ItemQuality;
  /** Test odasından çıktı: rekora yazılmaz */
  tried?: boolean;
}

export interface HeroStatsSummary {
  str: number;
  int: number;
  agi: number;
  weight: number;
  maxWeight: number;
  overweight: number;
  encumbered: boolean;
  /** Yük basamağı: 0 rahat · 1 aşırı yük · 2 çok aşırı yük (sınırın 1,5 katı) */
  loadTier: 0 | 1 | 2;
  minDmg: number;
  maxDmg: number;
  dmg: number;
  dmgType: PhysDamageType;
  weaponTrait?: WeaponTraitId;
  isRanged: boolean;
  range: number;
  magicPowerPct: number;
  elementDmgBonus: Record<MagicElement, number>;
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
  resistElectric: number;
  sight: number;
  maxSpeed: number;
  noiseRange: number;
  stealth: number;
  bonusHp: number;
  bonusMp: number;
  bonusMaxWeight: number;
  bonusMaxSpeed: number;
  bonusMinDmg: number;
  bonusMaxDmg: number;
  lifesteal: number;
  /** Vuruşta düşmanı itme şansı (%) */
  pushPct: number;
  waterSplashLevel: number;
  armorPenPct: number;
  magicPenPct: number;
  luckDropPct: number;
  luckHighTierPct: number;
  bloodCurseStacks: number;
  hasLoudStepsCurse: boolean;
  hasBrittleCurse: boolean;
  hasDullCurse: boolean;
}

export interface Hero {
  race: RaceId;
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
  /** Etkisi süren yemek; yenisi eskisinin yerini alır */
  meal?: { id: MealId; turns: number };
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
  confusedTurns?: number;
  stunTurns?: number;
  rootTurns?: number;
  /** Ayağı ağda (rootTurns boyunca) */
  webbed?: boolean;
  iceStreak: number;
  invisibleTurns: number;
  lanternBoostTurns: number;
  /** Gölge Pelerini'nden çıkarken ilk vuruş sürpriz sayılır */
  cloakAmbushReady?: boolean;
  /** Son 5 turda verilen hasar geçmişi (Kan Kadehi için) */
  recentDmgLog?: number[];
  /** Ay Aynası: gelen bir sonraki düşman büyüsünü yansıtır */
  spellReflectTurns?: number;
  /** Örs Kalbi: 3 tur +6 koruma ve tüm vuruşlar Ezme sayılır */
  anvilHeartTurns?: number;
  /** Kemik Düdük: son öldürülen çağrılabilir canavar türü */
  lastSlainAllyKind?: EnemyKind;
  /** Kırık Kum Saati: son 4 tur konum ve can geçmişi + kullanılan kat */
  timeHistory?: Array<{ x: number; y: number; hp: number; mp: number }>;
  hourglassUsedDepth?: number;
  /** Zindan Hücresi esir kurtarma ödülü: sonraki tüccarda indirim % */
  merchantDiscountPct?: number;
  /** Kan Taşı kaplamasının şu an düşürdüğü azami can */
  oilHpPenalty?: number;
  /** Kan mühürlü sandıklara verilen azami can; geri gelmez */
  bloodPrice?: number;
  /** Duyurulmuş özellik eşikleri */
  milestonesSeen?: MilestoneId[];
  /** Seviye huyları: seçilenler, şimdiye dek gösterilenler ve seçim bekleyen ikili */
  traits?: TraitId[];
  traitsShown?: TraitId[];
  traitOffer?: TraitId[];
  /** Koçbaşı: aynı yöne art arda kaç adım, son adım hangi turda */
  run?: { dx: number; dy: number; n: number; turn: number };
  /** Sağlam Duruş: bu tur bekledi */
  braced?: boolean;
  /** Büyülü Çelik: son büyünün elementi silahta kaç tur daha durur */
  bladeCharge?: { element: MagicElement; turns: number };
  /** Islak: elektrik daha çok çarpar, alev tutmaz */
  wetTurns?: number;
  /** Süzülüyor: tuzağa, suya, uçuruma basmaz */
  floatTurns?: number;
  /** Asit zırhı yedi: koruma düşük */
  acidTurns?: number;
  /** Uçuruma düştü: alt kata iniş bekliyor */
  falling?: boolean;
  /** Çimenlerin arasında kıpırdamadan duruyor */
  hidden?: boolean;
  /** Bir kez itilmiş, devrilmek üzere olan sütun ("x,y") */
  pillarPush?: string;
  /** Karşı Hamle: bu tura kadar ilk vuruş kritik */
  counterUntil?: number;
  bloodCurseStacks?: number;
  inventory: Item[];
  learnedSpells?: LearnedSpell[];
  learnedWeaponSkills?: LearnedWeaponSkill[];
  weaponChannel?: HeroWeaponChannel;
  guard?: HeroGuard;
  /** Taşma: bedava büyünün kaç tur daha hazır durduğu ve büyüden sonraki kilit */
  freeSpellTurns?: number;
  spellLockTurns?: number;
  weaponSkillCooldowns?: Record<string, number>;
  /** Aşırı yükte atılan adım sayacı: üçüncüde düşmanlar bir tur kazanır */
  heavySteps?: number;
  /** Kılıcın karşılığı: sana en son saldıran düşman ve tur */
  lastAttackerId?: number;
  lastAttackedTurn?: number;
  /** Yumruk serisi: aynı düşmana art arda vuruş */
  comboTargetId?: number;
  comboHits?: number;
  starterElement?: MagicElement;
  equipment: EquipmentSlots;
  quickPages: [QuickBeltPage, QuickBeltPage, QuickBeltPage];
  activeQuickPage: QuickBeltPageIndex;
  facing?: 1 | -1;
  hitFlash: number;
  /** 7.4 Run summary tracking & 7.7 Mirror Wraith memory */
  bestHitDmg?: number;
  bestHitSource?: string;
  bestItemName?: string;
  bestItemScore?: number;
  lastCastElement?: MagicElement;
  /** Casting, Golem Dönüşümü, Elektrikli Silah ve Büyü Bekleme Süreleri */
  casting?: HeroCastingState;
  golemForm?: HeroGolemForm;
  electricWeaponTurns?: number;
  /** Köz Yürüyüşü: ateş ve lav işlemez, geçtiği yer yanar */
  emberWalk?: number;
  /** Rüzgâr Kalkanı: ok ve büyü döner, dibine gelen savrulur */
  windWall?: number;
  spellCooldowns?: Record<string, number>;
  dominateSeq?: number;
}

export interface TorchLight {
  x: number;
  y: number;
  /** Karanlık katta sönük meşale */
  out?: boolean;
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
  subtle?: boolean;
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
    | 'door_locked'
    | 'equip'
    | 'sharpen'
    | 'weapon_dip'
    | 'weapon_guard'
    | 'weapon_counter'
    | 'weapon_flurry'
    | 'weapon_split'
    | 'weapon_throw'
    | 'weapon_quake'
    | 'weapon_sunder'
    | 'weapon_pin'
    | 'weapon_volley'
    | 'weapon_drain'
    | 'weapon_overflow'
    | 'coat_proc'
    | 'spark'
    | 'trap'
    | 'stairs'
    | 'death'
    | 'enemy_death'
    | 'telegraph'
    | 'cloak'
    | 'curse_bind'
    | 'curse_cleanse'
    | 'vine_root'
    | 'throw'
    | 'potion_shatter'
    | 'item_burn'
    | 'lore'
    | 'cook'
    | 'cook_open'
    | 'camp_douse'
    | 'camp_light'
    | 'item_freeze'
    | 'item_fling'
    | 'gate_open'
    | 'valve_turn'
    | 'flood_freeze'
    | 'washed_out'
    | 'key_cast'
    | 'memory_show'
    | 'memory_step'
    | 'twin_on'
    | 'twin_off'
    | 'gate_close'
    | 'plate_light'
    | 'sarc_open'
    | 'door_lock'
    | 'door_bash'
    | 'door_break'
    | 'door_burnt'
    | 'pillar_push'
    | 'pillar_fall'
    | 'rubble_clear'
    | 'bait_eat'
    | 'hide'
    | 'film_burst'
    | 'rain_start'
    | 'water_spray'
    | 'wind_clear'
    | 'levitate'
    | 'corrode'
    | 'light_bounce'
    | 'chasm_fall'
    | 'well_push'
    | 'well_stuck'
    | 'well_drop'
    | 'well_land'
    | 'floor_rule'
    | 'torch_light'
    | 'torch_douse'
    | 'great_light'
    | 'floor_drain'
    | 'clan_oath'
    | 'clan_done'
    | 'clan_plant'
    | 'clan_seal'
    | 'clan_box'
    | 'clan_blast'
    | 'npc_flask'
    | 'npc_mad'
    | 'npc_free'
    | 'npc_spill'
    | 'clan_blink'
    | 'clan_veil'
    | 'clan_guard'
    | 'clan_stand'
    | 'clan_join'
    | 'floor_crack'
    | 'floor_collapse'
    | 'hero_shoved'
    | 'pit_leap'
    | 'mirror_turn'
    | 'scroll_flash'
    | 'scroll_awaken'
    | 'scroll_map'
    | 'scroll_morph'
    | 'trial_lever'
    | 'trial_rune'
    | 'trial_tablet'
    | 'blood_price'
    | 'shard_join'
    | 'fire_burst'
    | 'frost_burst'
    | 'ice_shatter'
    | 'steam_hiss'
    | 'ice_slide'
    | 'fire_extinguish'
    | 'heal_burst'
    | 'mana_burst'
    | 'poison_burst'
    | 'chain_whip'
    | 'boss_roar'
    | 'enemy_alert'
    | 'enemy_mood'
    | 'limp_hitch'
    | 'pack_stalk'
    | 'fire_dread'
    | 'rare_seen'
    | 'harun_skull'
    | 'harun_rise'
    | 'dipsiz_gulp'
    | 'hush_cast'
    | 'dun_rewind'
    | 'trait_gain'
    | 'trait_fire'
    | 'trait_hear'
    | 'trial_solved'
    | 'slip_past'
    | 'bellows_gust'
    | 'bellows_burst'
    | 'magnet_pull'
    | 'magnet_dead'
    | 'magnet_catch'
    | 'maiden_freeze'
    | 'web_shot'
    | 'web_catch'
    | 'web_cut'
    | 'web_burn'
    | 'enemy_hurt'
    | 'bell_ring'
    | 'vent_burst'
    | 'tip'
    | 'victory'
    | 'trap_found'
    | 'spell_cast_tick'
    | 'spell_cast_interrupt'
    | 'fireball_blast'
    | 'magma_erupt'
    | 'water_prison_cast'
    | 'tsunami_surge'
    | 'boulder_kick'
    | 'golem_transform'
    | 'golem_shatter'
    | 'vortex_pull'
    | 'gale_push'
    | 'chain_lightning'
    | 'shock_imbue'
    | 'thunder_dash'
    | 'light_sanctum'
    | 'solar_flash'
    | 'dominate_bind'
    | 'summon_servants'
    | 'spell_mastery'
    | 'ember_walk'
    | 'deep_freeze'
    | 'stone_rampart'
    | 'rampart_fall'
    | 'wind_wall'
    | 'wind_return'
    | 'storm_rod'
    | 'rod_strike'
    | 'light_decoy'
    | 'decoy_hit'
    | 'decoy_burst'
    | 'soul_bind'
    | 'soul_pain'
    | 'raid_alert'
    | 'weapon_whirlwind'
    | 'weapon_spear_overhead'
    | 'weapon_fist_blast'
    | 'weapon_axe_bleed'
    | 'weapon_dagger_leap';
  phase?: 'hero' | 'enemy';
  target?: 'hero' | 'enemy' | 'item';
  x: number;
  y: number;
  fromX?: number;
  fromY?: number;
  targetX?: number;
  targetY?: number;
  actorId?: number;
  enemyKind?: EnemyKind;
  facing?: 1 | -1;
  deathCause?: 'physical' | 'fire' | 'magic' | 'bleed' | 'trap' | 'wall';
  droppedItemId?: number;
  dmgType?: PhysDamageType;
  element?: MagicElement;
  potionEffect?: PotionEffectId;
  film?: FilmKind;
  ranged?: boolean;
  speedStep?: boolean;
  loudStep?: boolean;
  surface?: 'stone' | 'water' | 'grass';
  value?: number;
  clan?: ClanId;
  rule?: FloorRule;
  rare?: RareId;
  trait?: TraitId;
  /** Adımın sesi yok (Duvar Dibi) */
  hushStep?: boolean;
  mood?: 'fear' | 'rage';
  proper?: boolean;
  /** Boşluğa düştü ama ölmedi */
  survived?: boolean;
  /** İtilen kahraman nereye çarptı */
  into?: 'wall' | 'pit';
  crit?: boolean;
  surprise?: boolean;
  physImmune?: boolean;
  /** Tür çarpanı (1 = düz): yazı rengini ve sesini belirler */
  affinity?: number;
  zeroReason?: 'miss' | 'blocked' | 'evaded' | 'stopped';
  /** Kapının ya da molozun kalan dayanımı, 0-1 */
  left?: number;
  weaponVisual?: VisualStyleId;
  weaponGrip?: '1h' | '2h';
  killed?: boolean;
  /** Yeni öğrenilen tarif ya da pişen yemek */
  mealId?: MealId;
  isGold?: boolean;
  chestTier?: ChestTier;
  itemVisual?: VisualStyleId;
  itemQuality?: ItemQuality;
  scannedTiles?: Array<{ x: number; y: number }>;
  areaTiles?: Array<{ x: number; y: number }>;
  chainPoints?: Array<{ x: number; y: number }>;
  castStage?: number;
  castTotal?: number;
  spellId?: string;
  oil?: WeaponOilId;
  prevOil?: WeaponOilId;
  propId?: number;
  /** Seri Yumruk: her yumruğun hasarı */
  hits?: number[];
  subtle?: boolean;
  tipId?: TipId;
  trial?: TrialId;
  /** Kapı kırıldı, yanmadı */
  broken?: boolean;
  /** Fırlatılan eşyanın yükü */
  weight?: number;
  /** Bu düşman, üstüne itilen şu düşmanın çarpmasıyla vuruldu */
  bumpBy?: number;
  rune?: number;
  runes?: number[];
  good?: boolean;
  text?: string;
  /** world: tur sonunda olanlar (yanma, düşman sırası) · cast: yoğunlaşması biten büyünün sonucu. Boşsa kahramanın hamlesi. */
  stage?: 'world' | 'cast';
  /** Eşyayı ne uçurdu: Kel Rıza'nın soluğu ya da Dipsiz'in yarılan karnı */
  flung?: 'gust' | 'belly';
}

export type FloorLayoutId =
  | 'standard'
  | 'ring'
  | 'river_split'
  | 'cavern'
  | 'courtyard'
  | 'foundry_line'
  | 'shifting';

export interface FloorBlock {
  x: number;
  y: number;
  hp: number;
  max: number;
  /** Kilitte duran anahtar */
  key?: Item;
  /** Taş Sur: kaç tur daha ayakta ve altındaki zemin */
  turns?: number;
  under?: Tile;
}

/** Işık Sureti: düşmanların kahraman sandığı kopya */
export interface LightDecoy {
  id: number;
  x: number;
  y: number;
  turns: number;
  hits: number;
  facing: 1 | -1;
}

export interface StormRod {
  id: number;
  x: number;
  y: number;
  turns: number;
  dmg: number;
}

/** Ruh Bağı: bağlı düşmanların en son bilinen canı ve yeri */
export interface SoulLink {
  turns: number;
  links: Array<{ id: number; hp: number; x: number; y: number }>;
}

export interface OneWayDoor {
  x: number;
  y: number;
  /** Direction vector pointing toward the unlockable back side (hero must stand at x + openDx, y + openDy) */
  openDx: number;
  openDy: number;
  unlocked?: boolean;
  /** Önden denendi: yol artık buradan çizilmez */
  tried?: boolean;
}

export interface DungeonFloor {
  /** Son Nefes: yenilen düşmanın yerinde kalan soluk */
  breaths?: Array<{ x: number; y: number; turns: number }>;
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
  films?: TileFilm[];
  /** Gümüş Örücü'nün gerdiği ağlar */
  webs?: Array<{ x: number; y: number }>;
  /** Bu katta çimenden çıkan ot sayısı */
  herbs?: number; // Yağ, asit, duman, buhar
  /** Keşif Parşömeni okundu: sandık, anahtar ve çözümler haritada */
  mapped?: boolean;
  rains?: RainField[];
  /** Uyanış Parşömeni okundu: bu katta kazanılan tecrübe iki kat */
  awakened?: boolean;
  /** Kilitlenen kapılar ve devrilen sütunların molozu */
  blocks?: FloorBlock[];
  doorHp: Record<string, number>; // Remaining HP of frozen doors ("x,y" -> hp)
  decals: Record<string, TileDecal>; // Persistent floor/water decals ("x,y" -> 'ash' | 'ice_shards'); water cleans ash!
  sewerDrains: Array<{ x: number; y: number }>; // Wall-mounted sewer grates pouring water into rooms!
  fallenSkeletons?: Array<{ x: number; y: number }>; // Fallen skeleton tiles that a Grave Priest can channel to resurrect!
  emberVents?: Array<{ x: number; y: number; timer: number }>; // Köz çatlakları: timer 1 = kızardı, 0 = fışkırdı
  roomProps?: FloorRoomProp[]; // 10. Aşama: 9 yeni oda türünün etkileşimli nesneleri
  layoutId?: FloorLayoutId; // 11. Aşama: kat mimari düzeni
  altStairs?: { x: number; y: number }; // 11. Aşama (#29): Zor + zengin 2. merdiven
  oneWayDoors?: OneWayDoor[]; // 11. Aşama (#30): Arkadan açılan kestirme kapılar
  richHardMode?: boolean; // Zor + zengin merdivenden inilen kat
  lastRoomId?: number; // Değişen kat (Saray) için son bulunulan oda id'si
  merchant?: FloorMerchant; // 7.1 Traveling Merchant on odd floors >= 3!
  tsunamis?: TsunamiWave[]; // Su 3. Kitap: aktif ilerleyen tsunami dalgaları
  vortices?: VortexField[]; // Hava 2. Kitap: aktif çekim hortumları
  decoy?: LightDecoy;
  rods?: StormRod[];
  soulLink?: SoulLink;
  lightZones?: LightZone[]; // Aydınlık 2. Kitap: aktif 4x4 kutsal aydınlık alanları
  weaponMaster?: FloorWeaponMaster; // Savaşçı Usta kulübesi NPC & Mitril Kılıç görevi
  remains?: FloorRemain[];
  trials?: FloorTrial[]; // Sınav odaları
  /** Tavandaki delikler: üst kattan buraya bir şey düştü */
  holes?: Array<{ x: number; y: number }>;
  /** Kuyu: taşın oluğu, taşın sırası, düştü mü */
  well?: { path: Array<{ x: number; y: number }>; at: number; done?: boolean };
  /** Kurallı kat: karanlık ya da su basmış. ruleDone: kuralı bozan nesne kullanıldı */
  rule?: FloorRule;
  ruleDone?: boolean;
  /** Su basmış katta suyun altında kalanlar (kare sırası) */
  sunk?: number[];
  raidSchedule?: FloorRaidSchedule; // Kat baskın zamanlaması (%5 kat / %25 çift baskın)
}

export interface GameState {
  version: number;
  /** Metal zırhlar parça başına +1 malzeme payıyla hesaplandı (eski kayıtlarda yok) */
  armorPerPiece?: boolean;
  difficulty: GameDifficulty;
  turn: number;
  alive: boolean;
  victory?: boolean;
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
  /** Per-session randomized ancient scroll glyph -> effect mapping (changes every new run!) */
  scrollTable?: Partial<Record<ScrollGlyphId, ScrollEffectId>>;
  /** Glyphs actively used in this run's scroll pool */
  activeScrollGlyphs?: ScrollGlyphId[];
  /** Glyphs the player has already read/identified in this run */
  identifiedScrolls?: ScrollGlyphId[];
  /** Test Arena / Sandbox configuration */
  /** Bilinen canavar × hasar türü değerleri: günlükten gelir, denedikçe dolar */
  /** Bu koşuda çıkmış adlı düşmanlar */
  rares?: RareId[];
  discoveredAffinities?: Partial<Record<EnemyKind, Partial<Record<string, number>>>>;
  sandbox?: SandboxState;
  /** Boşluktan düşüp alt katta bekleyenler: canavar ve eşya, düştükleri kareyle */
  below?: { depth: number; foes: Array<{ en: Enemy; x: number; y: number; turn: number }>; items: Array<{ it: Item; x: number; y: number }>; w: number; h: number };
  /** Bu oyunda çıkabilecek özel odalar (oyun başında seçilir) */
  runRooms?: RoomTypeId[];
  clans?: ClanState;
  /** İçinde bulunulan aşamanın sınav, ödül ve atölye payı */
  stagePlan?: StagePlan;
  /** Bileme ya da Sağlamlaştırma Odası çıkan son kat */
  lastWorkshopDepth?: number;
  /** Açılan sandığın üç seçeneği; seçilene kadar oyun bekler */
  chestChoice?: { x: number; y: number; tier: ChestTier; trial?: boolean; options: Item[]; prices?: ChestPrice[]; chestId?: number; clan?: ClanId };
}
