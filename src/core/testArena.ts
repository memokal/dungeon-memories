import {
  applyQualityToItem,
  applyUnidentifiedAndCurse,
  computeWeaponGrip,
  createChestItem,
  createEnemyForDepth,
  createFoodItem,
  createKeyItem,
  createPotionItem,
  createScrollItem,
  createSpellbookItem,
  createTrinketItem,
  GeneratedFloorData,
  METAL_ARMOR_CATALOG,
  rollQualityEquipmentDrop,
  SPELLBOOK_CATALOG,
  THEME_ARMOR_CATALOG,
  TRINKET_CATALOG,
  WEAPON_CATALOG,
} from './dungeon';
import { MATERIAL_TIERS } from './materials';
import { decorateRoomTiles, RoomRect } from './rooms';
import {
  Enemy,
  EnemyKind,
  RareId,
  Item,
  ItemQuality,
  MagicElement,
  PotionColorId,
  PotionEffectId,
  RoomPlacementMeta,
  ScrollGlyphId,
  Tile,
} from './types';
import { RARES } from './rares';

export interface TestMonsterCellSpec {
  kind: EnemyKind;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  doorX: number;
  doorY: number;
}

export const TEST_MONSTER_CELLS: TestMonsterCellSpec[] = [
  { kind: 'rat',            label: 'Kül Sıçanı',     x: 4,  y: 22, w: 4, h: 4, doorX: 5,  doorY: 21 },
  { kind: 'slime',          label: 'Gölge Balçığı',  x: 9,  y: 22, w: 4, h: 4, doorX: 10, doorY: 21 },
  { kind: 'skeleton',       label: 'İskelet',        x: 14, y: 22, w: 4, h: 4, doorX: 15, doorY: 21 },
  { kind: 'wraith',         label: 'Gölge Tayfı',    x: 19, y: 22, w: 4, h: 4, doorX: 20, doorY: 21 },
  { kind: 'warden',         label: 'Boşluk Muh.',    x: 27, y: 22, w: 4, h: 4, doorX: 28, doorY: 21 },
  { kind: 'statue',         label: 'Taş Heykel',     x: 32, y: 22, w: 4, h: 4, doorX: 33, doorY: 21 },
  { kind: 'duelist',        label: 'Kızıl Düellocu', x: 37, y: 22, w: 4, h: 4, doorX: 38, doorY: 21 },
  { kind: 'duelist_archer', label: 'Nişancı',        x: 42, y: 22, w: 4, h: 4, doorX: 43, doorY: 21 },
];

export const ALL_ENEMY_KINDS: Array<{ kind: EnemyKind; name: string; rare?: RareId }> = [
  { kind: 'dummy', name: 'Eğitim Kuklası' },
  { kind: 'rat', name: 'Kül Sıçanı' },
  { kind: 'slime', name: 'Gölge Balçığı' },
  { kind: 'skeleton', name: 'Kalkanlı İskelet' },
  { kind: 'wraith', name: 'Gölge Tayfı' },
  { kind: 'warden', name: 'Boşluk Muhafızı' },
  { kind: 'statue', name: 'Taş Heykel' },
  { kind: 'duelist', name: 'Kızıl Düellocu' },
  { kind: 'duelist_archer', name: 'Düellocu Nişancısı' },
  { kind: 'weapon_master', name: 'Savaşçı Usta' },
  { kind: 'merchant', name: 'Gezgin Tüccar' },
  { kind: 'prisoner', name: 'Zincirli Esir' },
  { kind: 'deer', name: 'Orman Geyiği' },
  { kind: 'crypt_archer', name: 'Mahzen Okçusu' },
  { kind: 'spore_sac', name: 'Spor Kesesi' },
  { kind: 'grave_priest', name: 'Mezar Rahibi' },
  { kind: 'crypt_bat', name: 'Mezar Yarasası' },
  { kind: 'cistern_stalker', name: 'Sarnıç Avcısı' },
  { kind: 'drowned_bellman', name: 'Boğulmuş Çan Taşıyıcı' },
  { kind: 'cistern_crab', name: 'Taşkabuk Yengeç' },
  { kind: 'ember_beetle', name: 'Köz Böceği' },
  { kind: 'cinder_hound', name: 'Köz Tazısı' },
  { kind: 'clan_guard', name: 'Sancak Eri' },
  { kind: 'clan_adept', name: 'Meclis Büyücüsü' },
  { kind: 'clan_shade', name: 'Gece Eli Fedaisi' },
  { kind: 'rune_golem', name: 'Rün Golemi' },
  { kind: 'bellows_man', name: 'Körükçü' },
  { kind: 'lode_anvil', name: 'Mıknatıslı Örs' },
  { kind: 'silver_weaver', name: 'Gümüş Örücü' },
  { kind: 'marble_maiden', name: 'Mermer Bakire' },
  { kind: 'moon_monk', name: 'Ay Keşişi' },
  { kind: 'mirror_wraith', name: 'Ayna Tayfı' },
  { kind: 'moon_moth', name: 'Ay Güvesi' },
  { kind: 'memory_echo', name: 'Unutulmuş Yankı' },
  { kind: 'chain_warden', name: 'Zincirli Gardiyan (Patron)' },
  { kind: 'cistern_mother', name: 'Sarnıç Anası (Patron)' },
  { kind: 'forge_master', name: 'Ocak Ustası (Patron)' },
  { kind: 'eclipsed_priestess', name: 'Tutulmuş Rahibe (Patron)' },
  { kind: 'memory_self', name: 'Kendi Hatıran (Patron)' },
  ...(Object.keys(RARES) as RareId[]).map((rare) => ({ kind: RARES[rare].kind, name: `${RARES[rare].name}, ${RARES[rare].title}`, rare })),
];

/**
 * Builds the complete showcase item gallery laid out cleanly in rows inside (x: 3..46, y: 2..11).
 * Every ground item (except chests) is marked droppedByHero=true so walking across rows never
 * spams the bag — stepping onto an item shows it in the Pickup Square (or press G/Enter).
 */
export function buildAllShowcaseItems(
  startId: number,
  itemQuality: ItemQuality,
  potionTable: Partial<Record<PotionColorId, PotionEffectId>>,
  activePotionColors: PotionColorId[],
  activeScrollGlyphs: ScrollGlyphId[] = ['kael', 'vorn', 'syr', 'thul', 'oth', 'nyx']
): { items: Item[]; nextId: number } {
  let nextId = startId;
  const items: Item[] = [];

  const place = (it: Item, x: number, y: number) => {
    it.x = x;
    it.y = y;
    if (it.kind !== 'chest') it.droppedByHero = true;
    items.push(it);
  };

  // ROW y = 3: ALL 31 WEAPONS grouped by class (4 Swords, 4 Spears, 4 Axes, 4 Maces, 4 Daggers, 4 Fists, 4 Bows, 3 Staves)
  const weaponGroupSizes = [4, 4, 4, 4, 4, 4, 4, 3];
  let wx = 5;
  let wIdx = 0;
  for (const gSize of weaponGroupSizes) {
    for (let i = 0; i < gSize && wIdx < WEAPON_CATALOG.length; i++, wIdx++) {
      const bp = WEAPON_CATALOG[wIdx];
      const effQ = Math.max(itemQuality, bp.minQuality) as ItemQuality;
      const wItem = applyQualityToItem(
        {
          id: nextId++,
          kind: 'weapon',
          visual: bp.visual,
          name: bp.name,
          desc: bp.desc,
          power: bp.maxDmg,
          minDmg: bp.minDmg,
          maxDmg: bp.maxDmg,
          dmg: bp.maxDmg,
          dmgType: bp.dmgType,
          weaponTrait: bp.weaponTrait,
          grip: computeWeaponGrip(bp.visual, bp.weight, bp.ranged),
          ranged: bp.ranged,
          range: bp.range,
          weight: bp.weight,
          minQuality: bp.minQuality,
          isSpecial: bp.isSpecial,
          bonusInt: bp.bonusInt,
          bonusStealth: bp.bonusStealth,
          bonusCritChance: bp.bonusCritChance,
          manaOnHit: bp.manaOnHit,
          bonusMagicPowerPct: bp.bonusMagicPowerPct,
          spellMpDiscount: bp.spellMpDiscount,
          rarity: bp.rarity,
        },
        effQ
      );
      place(wItem, wx++, 3);
    }
    wx += 1; // 1-tile gap between weapon classes
  }

  // ROW y = 5: ALL 12 METAL ARMORS (4 sets × 3) + ALL 15 THEME ARMORS (5 sets × 3)
  let ax = 5;
  for (let i = 0; i < METAL_ARMOR_CATALOG.length; i++) {
    const bp = METAL_ARMOR_CATALOG[i];
    if (i > 0 && i % 3 === 0) ax += 1;
    const effQ = Math.max(itemQuality, bp.minQuality) as ItemQuality;
    const aItem = applyQualityToItem(
      {
        id: nextId++,
        kind: bp.kind,
        visual: bp.visual,
        name: bp.name,
        desc: bp.desc,
        power: bp.prot,
        prot: bp.prot,
        weight: bp.weight,
        minQuality: bp.minQuality,
        isSpecial: bp.isSpecial,
        rarity: bp.rarity,
      },
      effQ
    );
    place(aItem, ax++, 5);
  }
  ax += 2; // Clear gap between Metal Sets and Theme Sets
  for (let i = 0; i < THEME_ARMOR_CATALOG.length; i++) {
    if (i > 0 && i % 3 === 0) ax += 1;
    const bp = THEME_ARMOR_CATALOG[i];
    place({ id: nextId++, ...bp }, ax++, 5);
  }

  // ROW y = 7: 7 TIER-1 SPELLBOOKS + ALL 15 RINGS + ALL 8 NECKLACES + 3 ARTIFACTS
  let sx = 5;
  for (const sp of SPELLBOOK_CATALOG.filter((s) => s.bookTier === 1)) {
    place(createSpellbookItem(nextId++, sp.spellElement, 1), sx++, 7);
  }
  sx += 1;
  for (const tr of TRINKET_CATALOG) {
    place({ id: nextId++, ...tr }, sx++, 7);
  }
  sx += 1;
  const artifacts: Array<Omit<Item, 'id'>> = [
    { kind: 'artifact', visual: 'art_cloak', name: 'Gölge Pelerini', desc: 'Aktif: 3 tur görünmezlik (düşmanlar görmez).', power: 3, charge: 1, maxCharge: 1, material: 'shadowweave', isSpecial: true, rarity: 'memory' },
    { kind: 'artifact', visual: 'art_chalice', name: 'Kan Kadehi', desc: 'Aktif: Anında +14 Can yeniler.', power: 14, charge: 1, maxCharge: 1, material: 'blood_gold', isSpecial: true, rarity: 'memory' },
    { kind: 'artifact', visual: 'art_lantern', name: 'Parlak Fener', desc: 'Aktif: 14 tur boyunca +3 Görüş menzili verir.', power: 14, charge: 1, maxCharge: 1, material: 'sun_brass', isSpecial: true, rarity: 'memory' },
  ];
  for (const art of artifacts) {
    place({ id: nextId++, ...art }, sx++, 7);
  }

  // ROW y = 9: ALL 4 POTIONS (×5) + 2 FOODS (×5) + 2 UPGRADES (×5) + 2 KEYS (×3) + GOLD + 3 CHESTS
  const findColor = (eff: PotionEffectId, fallbackIdx: number): PotionColorId =>
    activePotionColors.find((c) => potionTable[c] === eff) ?? activePotionColors[fallbackIdx] ?? 'red';

  const cxPotions: PotionEffectId[] = ['heal', 'mana', 'fire', 'frost', 'levitate', 'smoke', 'rain', 'oil', 'acid'];
  let ux = 5;
  cxPotions.forEach((eff, idx) => {
    place(createPotionItem(nextId++, findColor(eff, idx), 5), ux++, 9);
  });
  ux += 1;
  place(createFoodItem(nextId++, 'ration', 5), ux++, 9);
  place(createFoodItem(nextId++, 'apple', 5), ux++, 9);
  place(createFoodItem(nextId++, 'raw_meat', 5), ux++, 9);
  place(createFoodItem(nextId++, 'cooked_meat', 5), ux++, 9);
  ux += 1;
  place(
    { id: nextId++, kind: 'whetstone', visual: 'whetstone_fine', name: 'Bileme Taşı', desc: 'Bir silahın hasarını +1 artırır (en fazla +2).', power: 1, qty: 5, rarity: 'rare' },
    ux++, 9
  );
  place(
    { id: nextId++, kind: 'armorkit', visual: 'armorkit_fine', name: 'Sağlamlaştırma Seti', desc: 'Bir zırhın korumasını +1 artırır (en fazla +2).', power: 1, qty: 5, rarity: 'rare' },
    ux++, 9
  );
  ux += 1;
  const gKey = createKeyItem(nextId++, 'gold');
  gKey.qty = 3;
  place(gKey, ux++, 9);
  const dKey = createKeyItem(nextId++, 'diamond');
  dKey.qty = 3;
  place(dKey, ux++, 9);
  ux += 1;
  place(
    { id: nextId++, kind: 'gold', visual: 'gold', name: 'Altın Kesesi', desc: '500 Altın.', power: 500, rarity: 'rare' },
    ux++, 9
  );
  ux += 1;
  place(createChestItem(nextId++, 'normal', ux, 9, 1), ux, 9);
  ux += 2;
  place(createChestItem(nextId++, 'gold', ux, 9, 1), ux, 9);
  ux += 2;
  place(createChestItem(nextId++, 'diamond', ux, 9, 1), ux, 9);
  ux += 2;
  place(createChestItem(nextId++, 'food', ux, 9, 1), ux, 9);

  // ROW y = 11: ALL 6 ANCIENT-GLYPH SCROLLS (×3) + 7 TIER-2 & 7 TIER-3 SPELLBOOKS + 7 MATERIAL SWORDS + 4 CURSED/UNID TEST ITEMS!
  let rx = 5;
  for (const glyph of activeScrollGlyphs) {
    place(createScrollItem(nextId++, glyph, 3), rx++, 11);
  }
  rx += 1;
  const bookElems: MagicElement[] = ['fire', 'water', 'earth', 'air', 'electric', 'light', 'dark'];
  for (const el of bookElems) {
    place(createSpellbookItem(nextId++, el, 2), rx++, 11);
  }
  rx += 1;
  for (const el of bookElems) {
    place(createSpellbookItem(nextId++, el, 3), rx++, 11);
  }
  rx += 1;
  for (const q of MATERIAL_TIERS) {
    const sample = applyQualityToItem(
      {
        id: nextId++,
        kind: 'weapon',
        visual: 'runeblade',
        name: 'Kısa Kılıç',
        desc: 'Malzeme kademesi karşılaştırma kılıcı.',
        power: 5,
        minDmg: 2,
        maxDmg: 5,
        dmg: 5,
        dmgType: 'slash',
        grip: '1h',
        weight: 4,
        minQuality: -3,
        rarity: q >= 1 ? 'memory' : q >= -1 ? 'rare' : 'common',
      },
      q
    );
    place(sample, rx++, 11);
  }
  rx += 1;
  // 4 Dedicated Unidentified & Cursed Test Items (Loud Steps Sword, Vines Armor, Brittle Ring, Clean UnID Ring)
  place(
    applyUnidentifiedAndCurse(
      applyQualityToItem({
        id: nextId++, kind: 'weapon', visual: 'sword_curved', name: 'Eğri Kılıç',
        desc: 'Kılıç felsefesine aykırı: yüksek 1–7 kesme tavanı ve +%10 kritik şansı.',
        power: 7, minDmg: 1, maxDmg: 7, dmg: 7, dmgType: 'slash', grip: '1h', weight: 5,
        bonusCritChance: 10, minQuality: -3, rarity: 'rare',
      }, -1),
      1, 'loud_steps'
    ),
    rx++, 11
  );
  place(
    applyUnidentifiedAndCurse(
      applyQualityToItem({
        id: nextId++, kind: 'body', visual: 'plate', name: 'Şövalye Plakası',
        desc: 'Dengeli ağır plaka gövde zırhı.',
        power: 3, prot: 3, weight: 8, minQuality: -2, rarity: 'rare',
      }, -1),
      1, 'vines'
    ),
    rx++, 11
  );
  place(
    applyUnidentifiedAndCurse(createTrinketItem(nextId++, 'ring_crit_chance', 'ring_obsidian'), 1, 'brittle'),
    rx++, 11
  );
  place(
    applyUnidentifiedAndCurse(createTrinketItem(nextId++, 'neck_lifesteal', 'amulet_fire'), 0),
    rx++, 11
  );

  return { items, nextId };
}

/**
 * Generates the complete Sandbox / Test Arena (50×50):
 *  - North Wing: Eşya Galerisi (ALL items in the game laid out neatly in walkable rows)
 *  - Center Hub: Merkez Meydan (Spawn)
 *  - Middle Wing: Canavar Arenası (8 individual closed-door cells, 1 per EnemyKind)
 *  - South Wing: ALL 10 special room types built with the real room decorators & mechanics!
 */
export function generateTestArena(
  startEntityId: number,
  potionTable: Partial<Record<PotionColorId, PotionEffectId>>,
  activePotionColors: PotionColorId[],
  itemQuality: ItemQuality = -1,
  activeScrollGlyphs: ScrollGlyphId[] = ['kael', 'vorn', 'syr', 'thul', 'oth', 'nyx']
): GeneratedFloorData {
  const width = 50;
  const height = 50;
  const tiles = new Array<number>(width * height).fill(Tile.Void);
  const explored = new Array<number>(width * height).fill(0);
  const visible = new Array<number>(width * height).fill(0);

  const setTile = (x: number, y: number, t: Tile) => {
    if (x >= 0 && y >= 0 && x < width && y < height) tiles[y * width + x] = t;
  };
  const getTile = (x: number, y: number): Tile => {
    if (x < 0 || y < 0 || x >= width || y >= height) return Tile.Void;
    return tiles[y * width + x] as Tile;
  };
  const carveRect = (x: number, y: number, w: number, h: number, t: Tile = Tile.Floor) => {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) setTile(xx, yy, t);
    }
  };

  // 1. Carve North Item Gallery Hall (x: 3..46, y: 2..11)
  carveRect(3, 2, 44, 10);

  // 2. Carve Central Spawn Hub (x: 21..28, y: 14..18) + North passage (x: 24..25, y: 12..13) + South passage (x: 24..25, y: 19)
  carveRect(21, 14, 8, 5);
  carveRect(24, 12, 2, 2);
  carveRect(24, 19, 2, 1);

  // 3. Carve Monster Hallway (y = 20, x: 2..47) + Central Spine (x: 24..25, y: 20..27) + West/East Connectors (x = 2 & 47, y: 20..37)
  carveRect(2, 20, 46, 1);
  carveRect(24, 20, 2, 8);
  carveRect(2, 20, 1, 18);
  carveRect(47, 20, 1, 18);

  // 4. Carve 8 Monster Cells (y: 22..25) + their doorway tiles at y = 21
  for (const cell of TEST_MONSTER_CELLS) {
    carveRect(cell.x, cell.y, cell.w, cell.h);
    setTile(cell.doorX, cell.doorY, Tile.Floor);
  }

  // 5. Carve Room Hallway 1 (y = 27) & Room Hallway 2 (y = 37)
  carveRect(2, 27, 46, 1);
  carveRect(2, 37, 46, 1);

  // 6. Define ALL 10 Special Room Types across Row 1 (y: 29..35) & Row 2 (y: 39..45)
  interface SpecialRoomDef {
    roomType: RoomRect['roomType'];
    label: string;
    x: number;
    y: number;
    w: number;
    h: number;
    doorX: number;
    doorY: number;
  }
  const specialDefs: SpecialRoomDef[] = [
    // Row 1 (doors at y = 28)
    { roomType: 'flooded_bridge',    label: 'Su Geçidi',        x: 4,  y: 29, w: 8, h: 7, doorX: 7,  doorY: 28 },
    { roomType: 'pillar_arena',      label: 'Sütunlu Salon',    x: 13, y: 29, w: 7, h: 7, doorX: 16, doorY: 28 },
    { roomType: 'overgrown_grove',   label: 'Sık Çimenlik',     x: 21, y: 29, w: 7, h: 7, doorX: 24, doorY: 28 },
    { roomType: 'submerged_chamber', label: 'Su Baskını',       x: 29, y: 29, w: 7, h: 7, doorX: 32, doorY: 28 },
    { roomType: 'trap_vault',        label: 'Tuzak Mahzeni',    x: 37, y: 29, w: 9, h: 7, doorX: 41, doorY: 28 },
    // Row 2 (doors at y = 38)
    { roomType: 'forge',             label: 'Bileme Odası',     x: 4,  y: 39, w: 8, h: 7, doorX: 7,  doorY: 38 },
    { roomType: 'armory',            label: 'Sağlamlaştırma',   x: 13, y: 39, w: 7, h: 7, doorX: 16, doorY: 38 },
    { roomType: 'duelist_hall',      label: 'Düellocu Salonu',  x: 21, y: 39, w: 7, h: 7, doorX: 24, doorY: 38 },
    { roomType: 'key_vault',         label: 'Anahtar Odası',    x: 29, y: 39, w: 7, h: 7, doorX: 32, doorY: 38 },
    { roomType: 'exit',              label: 'Merdiven & Buz',   x: 37, y: 39, w: 9, h: 7, doorX: 41, doorY: 38 },
  ];

  for (const sr of specialDefs) {
    carveRect(sr.x, sr.y, sr.w, sr.h);
    setTile(sr.doorX, sr.doorY, Tile.Floor);
  }

  // 7. Surround ALL open floor tiles with watertight Tile.Wall
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (getTile(x, y) === Tile.Void) {
        let touches = false;
        for (let dy = -1; dy <= 1 && !touches; dy++) {
          for (let dx = -1; dx <= 1 && !touches; dx++) {
            if (getTile(x + dx, y + dy) !== Tile.Void && getTile(x + dx, y + dy) !== Tile.Wall) {
              touches = true;
            }
          }
        }
        if (touches) setTile(x, y, Tile.Wall);
      }
    }
  }

  // 8. Place Doors on all Monster Cells & Special Rooms
  for (const cell of TEST_MONSTER_CELLS) {
    setTile(cell.doorX, cell.doorY, Tile.DoorClosed);
  }
  for (const sr of specialDefs) {
    setTile(sr.doorX, sr.doorY, Tile.DoorClosed);
  }

  // 9. Decorate every Special Room using the REAL decorateRoomTiles()!
  const torches: Array<{ x: number; y: number }> = [];
  const moonShafts: Array<{ x: number; y: number }> = [];
  const sewerDrains: Array<{ x: number; y: number }> = [];

  // Torches along Item Gallery north wall & Spawn Hub
  for (const tx of [6, 14, 22, 30, 38, 44]) {
    if (getTile(tx, 1) === Tile.Wall) torches.push({ x: tx, y: 1 });
  }
  if (getTile(22, 13) === Tile.Wall) torches.push({ x: 22, y: 13 });
  if (getTile(27, 13) === Tile.Wall) torches.push({ x: 27, y: 13 });
  moonShafts.push({ x: 24, y: 16 });

  const roomMetas: RoomPlacementMeta[] = [];
  let roomId = 1;

  roomMetas.push({ id: roomId++, roomType: 'start', label: 'Merkez Meydan', x: 21, y: 14, w: 8, h: 5, entered: true });
  roomMetas.push({ id: roomId++, roomType: 'standard', label: 'Eşya Galerisi', x: 3, y: 2, w: 44, h: 10, entered: true });

  for (const cell of TEST_MONSTER_CELLS) {
    roomMetas.push({
      id: roomId++,
      roomType: 'standard',
      label: cell.label,
      x: cell.x,
      y: cell.y,
      w: cell.w,
      h: cell.h,
      entered: true,
    });
    if (getTile(cell.x + 2, cell.y - 1) === Tile.Wall) {
      torches.push({ x: cell.x + 2, y: cell.y - 1 });
    }
  }

  const specialRects: Array<{ rect: RoomRect; def: SpecialRoomDef }> = [];
  for (const sr of specialDefs) {
    const rect: RoomRect = {
      id: roomId++,
      x: sr.x,
      y: sr.y,
      w: sr.w,
      h: sr.h,
      cx: sr.x + ((sr.w / 2) | 0),
      cy: sr.y + ((sr.h / 2) | 0),
      roomType: sr.roomType,
      entered: false,
    };
    decorateRoomTiles(rect, getTile, setTile, sewerDrains);
    specialRects.push({ rect, def: sr });
    roomMetas.push({
      id: rect.id,
      roomType: sr.roomType,
      label: sr.label,
      x: sr.x,
      y: sr.y,
      w: sr.w,
      h: sr.h,
      entered: false,
    });
    const tx1 = sr.x + 1;
    const tx2 = sr.x + sr.w - 2;
    if (getTile(tx1, sr.y - 1) === Tile.Wall) torches.push({ x: tx1, y: sr.y - 1 });
    if (tx2 !== tx1 && getTile(tx2, sr.y - 1) === Tile.Wall) torches.push({ x: tx2, y: sr.y - 1 });
    if (sr.roomType === 'forge' || sr.roomType === 'duelist_hall' || sr.roomType === 'exit') {
      moonShafts.push({ x: rect.cx, y: rect.cy });
    }
  }

  // Remove torches colliding with sewer drains
  const drainSet = new Set(sewerDrains.map((d) => `${d.x},${d.y}`));
  for (let i = torches.length - 1; i >= 0; i--) {
    if (drainSet.has(`${torches[i].x},${torches[i].y}`)) torches.splice(i, 1);
  }

  // 10. Populate Showcase Items, Monster Cells, and Special Room Interactive Entities!
  const showcase = buildAllShowcaseItems(startEntityId, itemQuality, potionTable, activePotionColors, activeScrollGlyphs);
  let nextId = showcase.nextId;
  const items: Item[] = showcase.items;
  const enemies: Enemy[] = [];

  // Spawn all 8 Monster Kinds in their individual test cells (calm/sleeping until provoked or door opened)
  for (const cell of TEST_MONSTER_CELLS) {
    const e = createEnemyForDepth(cell.kind, 1, nextId++, cell.x + 2, cell.y + 2);
    e.state = 'sleeping';
    e.facing = -1;
    enemies.push(e);
  }

  // Room-specific mechanics & entities
  const trappedRacks: string[] = [];
  const armoryTriggerPlates: string[] = [];
  let rackKitPos: string | null = null;
  const grassHiddenKeys: Record<string, 'gold' | 'diamond'> = {};
  const doorHp: Record<string, number> = {};
  let stairsX = 40;
  let stairsY = 42;

  for (const { rect, def } of specialRects) {
    if (def.roomType === 'forge') {
      // Flanking statues: West = Inert Statue, East = Dormant Living Statue carrying Whetstone!
      setTile(rect.cx - 1, rect.cy - 1, Tile.StatueInert);
      const livingStatue = createEnemyForDepth('statue', 1, nextId++, rect.cx + 1, rect.cy - 1);
      livingStatue.guaranteedDrop = {
        id: nextId++, kind: 'whetstone', visual: 'whetstone_fine', name: 'Bileme Taşı',
        desc: 'Bir silahın hasarını +1 artırır (en fazla +2).', power: 1, qty: 1, rarity: 'rare',
      };
      enemies.push(livingStatue);

      // Guaranteed Secret Door on South wall (rect.cx, rect.y + rect.h) -> Secret Alcove with Whetstone!
      const sDoorX = rect.cx;
      const sDoorY = rect.y + rect.h;
      const alcX = rect.cx;
      const alcY = rect.y + rect.h + 1;
      setTile(sDoorX, sDoorY, Tile.SecretDoor);
      setTile(alcX, alcY, Tile.ForgeFloor);
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          if (getTile(alcX + ox, alcY + oy) === Tile.Void) {
            setTile(alcX + ox, alcY + oy, Tile.Wall);
          }
        }
      }
      items.push({
        id: nextId++, kind: 'whetstone', visual: 'whetstone_fine', name: 'Bileme Taşı',
        desc: 'Gizli bölmeden çıkan bileme taşı.', power: 1, qty: 1, rarity: 'rare', x: alcX, y: alcY,
      });
    } else if (def.roomType === 'armory') {
      const racks: Array<[number, number]> = [
        [rect.x + 1, rect.y + 1],
        [rect.x + rect.w - 2, rect.y + 1],
        [rect.x + 1, rect.y + rect.h - 2],
        [rect.x + rect.w - 2, rect.y + rect.h - 2],
      ];
      for (const [rx, ry] of racks) setTile(rx, ry, Tile.ArmorRack);
      // Rack 0 hides Armor Kit, Rack 1 is Trapped Rack, and adjacent tile beside Rack 2 is Hidden Pressure Plate!
      rackKitPos = `${racks[0][0]},${racks[0][1]}`;
      trappedRacks.push(`${racks[1][0]},${racks[1][1]}`);
      armoryTriggerPlates.push(`${racks[2][0] + 1},${racks[2][1]}`);
    } else if (def.roomType === 'duelist_hall') {
      const duelist = createEnemyForDepth('duelist', 1, nextId++, rect.cx + 1, rect.cy);
      duelist.guaranteedDrop = rollQualityEquipmentDrop(1, nextId++);
      enemies.push(duelist);

      const archer = createEnemyForDepth('duelist_archer', 1, nextId++, rect.cx + 2, rect.cy + 1);
      archer.guaranteedDrop = {
        id: nextId++, kind: 'gold', visual: 'gold', name: 'Düellocu Altın Kesesi',
        desc: 'Ağır altın sikke kesesi.', power: 75,
      };
      enemies.push(archer);

      const dKey = createKeyItem(nextId++, 'gold', rect.cx - 1, rect.cy + 1);
      dKey.belongsToDuelist = true;
      items.push(dKey);
    } else if (def.roomType === 'key_vault') {
      items.push(createKeyItem(nextId++, 'gold', rect.cx - 1, rect.cy));
      items.push(createKeyItem(nextId++, 'diamond', rect.cx + 1, rect.cy));
      items.push(createChestItem(nextId++, 'gold', rect.x + 1, rect.y + rect.h - 2, 1));
      items.push(createChestItem(nextId++, 'diamond', rect.x + rect.w - 2, rect.y + rect.h - 2, 1));
    } else if (def.roomType === 'trap_vault') {
      // Guarantee all 4 corner traps around center chest so player can test Search & Traps reliably!
      const ring: Array<[number, number]> = [
        [rect.cx - 1, rect.cy - 1], [rect.cx + 1, rect.cy - 1],
        [rect.cx - 1, rect.cy + 1], [rect.cx + 1, rect.cy + 1],
      ];
      for (const [tx, ty] of ring) setTile(tx, ty, Tile.TrapHidden);
      items.push(createChestItem(nextId++, 'gold', rect.cx, rect.cy, 1));
    } else if (def.roomType === 'exit') {
      stairsX = rect.cx - 1;
      stairsY = rect.cy;
      setTile(stairsX, stairsY, Tile.StairsDown);

      // Inside East side of Exit room: a Frozen Door showcase chamber so player can test smashing/melting DoorFrozen!
      const wallX = rect.x + rect.w - 3;
      for (let wy = rect.y; wy < rect.y + rect.h; wy++) {
        setTile(wallX, wy, Tile.Wall);
      }
      setTile(wallX, rect.cy, Tile.DoorFrozen);
      doorHp[`${wallX},${rect.cy}`] = 3;
      items.push(createChestItem(nextId++, 'diamond', wallX + 1, rect.cy, 2));
    }
  }

  return {
    floor: {
      depth: 0,
      width,
      height,
      tiles,
      explored,
      visible,
      torches,
      moonShafts,
      stairsX,
      stairsY,
      spawnX: 24,
      spawnY: 16,
      forgeCharges: 99,
      forgeQuality: 2,
      armoryCharges: 99,
      armoryQuality: 2,
      trappedRacks,
      armoryTriggerPlates,
      revealedRacks: [],
      rackKitPos,
      armorySpikes: [],
      grassHiddenKeys,
      profileId: 'test_arena',
      respawnCounter: 0,
      rooms: roomMetas,
      hazards: [],
      fireWaves: [],
      doorHp,
      decals: {},
      sewerDrains,
    },
    enemies,
    items,
    nextId,
  };
}

/**
 * Generates a clean, empty stone training room with a single Training Dummy (Eğitim Kuklası)
 * so the player can cleanly test foot-planted combat animations, weapons, spells, and neutral Human stats!
 */
export function generateDummyRoom(startEntityId: number): GeneratedFloorData {
  const width = 15;
  const height = 13;
  const tiles = new Array<number>(width * height).fill(Tile.Void);
  const explored = new Array<number>(width * height).fill(0);
  const visible = new Array<number>(width * height).fill(0);

  const setTile = (x: number, y: number, t: Tile) => {
    if (x >= 0 && y >= 0 && x < width && y < height) tiles[y * width + x] = t;
  };

  // Room interior: x: 2..12 (11 wide), y: 2..10 (9 tall)
  for (let y = 1; y <= 11; y++) {
    for (let x = 1; x <= 13; x++) {
      const isBorder = x === 1 || x === 13 || y === 1 || y === 11;
      setTile(x, y, isBorder ? Tile.Wall : Tile.Floor);
    }
  }

  let nextId = startEntityId;
  const spawnX = 5;
  const spawnY = 6;
  const dummyX = 8;
  const dummyY = 6;

  const dummy = createEnemyForDepth('dummy', 1, nextId++, dummyX, dummyY);
  dummy.facing = -1;

  return {
    floor: {
      depth: 0,
      width,
      height,
      tiles,
      explored,
      visible,
      torches: [
        { x: 4, y: 1 },
        { x: 10, y: 1 },
      ],
      moonShafts: [{ x: 7, y: 6 }],
      stairsX: -1,
      stairsY: -1,
      spawnX,
      spawnY,
      forgeCharges: 0,
      forgeQuality: 1,
      armoryCharges: 0,
      armoryQuality: 1,
      trappedRacks: [],
      armoryTriggerPlates: [],
      revealedRacks: [],
      rackKitPos: null,
      armorySpikes: [],
      grassHiddenKeys: {},
      profileId: 'dummy_room',
      respawnCounter: 0,
      rooms: [
        { id: 1, roomType: 'start', label: 'Kukla Odası', x: 2, y: 2, w: 11, h: 9, entered: true },
      ],
      hazards: [],
      fireWaves: [],
      doorHp: {},
      decals: {},
      sewerDrains: [],
    },
    enemies: [dummy],
    items: [],
    nextId,
  };
}
