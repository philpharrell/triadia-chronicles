import { describe, expect, it } from 'vitest';
import { BUILDING_IDS, NATION_IDS, TECH_IDS, type TechId } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { TECHNOLOGIES } from '../data/technologies';

describe('Völker', () => {
  it('sind vollständig und unterscheidbar', () => {
    expect(Object.keys(NATIONS).sort()).toEqual([...NATION_IDS].sort());
    for (const id of NATION_IDS) {
      const nation = NATIONS[id];
      expect(nation.id).toBe(id);
      expect(nation.tagline.trim()).not.toBe('');
      for (const color of Object.values(nation.colors)) expect(color).toMatch(/^#[0-9a-f]{6}$/i);
      for (const good of Object.values(nation.goods)) expect(good.trim()).not.toBe('');
    }
    for (const pick of ['special', 'luxury'] as const) {
      expect(new Set(NATION_IDS.map((id) => NATIONS[id].goods[pick])).size).toBe(3);
    }
  });
});

describe('Gebäudekatalog', () => {
  it('enthält genau die 25 Gebäude', () => {
    expect(BUILDING_IDS).toHaveLength(25);
    expect(Object.keys(BUILDINGS).sort()).toEqual([...BUILDING_IDS].sort());
  });

  it.each(BUILDING_IDS)('%s hat Namen für alle Völker und gültige Werte', (id) => {
    const def = BUILDINGS[id];
    expect(def.id).toBe(id);
    for (const nation of NATION_IDS) expect(def.names[nation].trim()).not.toBe('');
    expect(def.description.trim()).not.toBe('');
    expect([1, 2, 3]).toContain(def.size);
    expect(def.maxHp).toBeGreaterThan(0);
    expect(def.sight).toBeGreaterThan(0);
    for (const amount of [def.cost.wood, def.cost.stone, def.cost.gold, def.buildSeconds, def.upkeep,
      def.population, def.storageBonus, def.territory]) expect(amount).toBeGreaterThanOrEqual(0);
  });

  it('verwendet je Volk keinen Gebäudenamen doppelt', () => {
    for (const nation of NATION_IDS) {
      expect(new Set(BUILDING_IDS.map((id) => BUILDINGS[id].names[nation])).size).toBe(25);
    }
  });
});

describe('Technologien', () => {
  it('sind genau 30 mit gültigen Voraussetzungen', () => {
    expect(TECH_IDS).toHaveLength(30);
    expect(Object.keys(TECHNOLOGIES).sort()).toEqual([...TECH_IDS].sort());
    for (const id of TECH_IDS) {
      const tech = TECHNOLOGIES[id];
      expect(tech.id).toBe(id);
      expect(tech.name.trim()).not.toBe('');
      expect(tech.cost).toBeGreaterThan(0);
      expect(new Set(tech.requires).size).toBe(tech.requires.length);
      for (const required of tech.requires) {
        expect(TECH_IDS).toContain(required);
        expect(TECHNOLOGIES[required].tier).toBeLessThanOrEqual(tech.tier);
      }
    }
  });

  it('lassen sich ohne Kreis nacheinander erforschen', () => {
    const known = new Set<TechId>();
    for (let round = 0; round < TECH_IDS.length; round += 1) {
      for (const id of TECH_IDS) {
        if (TECHNOLOGIES[id].requires.every((required) => known.has(required))) known.add(id);
      }
    }
    expect(TECH_IDS.filter((id) => !known.has(id))).toEqual([]);
  });

  it('stimmen in beide Richtungen mit den Gebäuden überein', () => {
    for (const id of BUILDING_IDS) {
      const unlockedBy = TECH_IDS.filter((tech) => TECHNOLOGIES[tech].unlocks.buildings.includes(id));
      const { requiresTech } = BUILDINGS[id];
      expect(unlockedBy, id).toEqual(requiresTech ? [requiresTech] : []);
    }
  });

  it('schalten den Betreiber spätestens mit seinem Gebäude frei', () => {
    const closure = (id: TechId): Set<TechId> => {
      const all = new Set<TechId>([id]);
      for (const tech of all) for (const required of TECHNOLOGIES[tech].requires) all.add(required);
      return all;
    };
    for (const id of BUILDING_IDS) {
      const { operator, requiresTech } = BUILDINGS[id];
      if (!operator) continue;
      const unlockedBy = TECH_IDS.filter((tech) => TECHNOLOGIES[tech].unlocks.professions.includes(operator));
      if (unlockedBy.length === 0) continue;
      const known = requiresTech ? closure(requiresTech) : new Set<TechId>();
      expect(unlockedBy.some((tech) => known.has(tech)), `${id} braucht ${operator}`).toBe(true);
    }
  });
});
