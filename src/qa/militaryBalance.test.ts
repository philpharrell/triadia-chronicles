/** Kein Volk darf dauerhaft klar stärker sein. Gemessen auf freiem Feld mit gleichem Goldeinsatz. */
import { describe, expect, it } from 'vitest';
import type { NationId, UnitState } from '../core/contracts';
import { NATION_IDS } from '../core/contracts';
import { unitDef } from '../data/units';
import { idsOf, must, realmAt, troop, warWorld } from './militaryHelpers';

type Armies = Record<NationId, readonly string[]>;
/** Truppen, wie sie ein Volk auf derselben Ausbaustufe stellen würde. */
const ARMIES: Record<string, Armies> = {
  Anfang: {
    azurier: ['azurierSwordsman', 'azurierArcher'],
    sylvaris: ['sylvarisLongsword', 'sylvarisCrossbow'],
    khitari: ['khitariClawWarrior', 'khitariFireSpitter'],
  },
  Fernkampf: { azurier: ['azurierArcher'], sylvaris: ['sylvarisCrossbow'], khitari: ['khitariFireSpitter'] },
  Elite: {
    azurier: ['azurierHammerer', 'azurierArcher', 'azurierSwordsman'],
    sylvaris: ['sylvarisLongsword', 'sylvarisCrossbow'],
    khitari: ['khitariBerserker', 'khitariFireSpitter', 'khitariClawWarrior'],
  },
  Tierfarm: {
    azurier: ['azurierHammerer', 'azurierArcher', 'azurierSkyDrake', 'azurierNectarHealer', 'azurierBlastBeetle'],
    sylvaris: ['sylvarisLongsword', 'sylvarisCrossbow', 'sylvarisCatapult', 'sylvarisCannon'],
    khitari: ['khitariBerserker', 'khitariFireSpitter', 'khitariSpitter', 'khitariBroodGuard'],
  },
  Magie: {
    azurier: ['azurierHammerer', 'azurierArcher', 'azurierMage'],
    sylvaris: ['sylvarisLongsword', 'sylvarisCrossbow', 'sylvarisAlchemist'],
    khitari: ['khitariBerserker', 'khitariFireSpitter', 'khitariAcolyte'],
  },
  Meister: {
    azurier: ['azurierHammerer', 'azurierArcher', 'azurierMasterMage'],
    sylvaris: ['sylvarisLongsword', 'sylvarisCrossbow', 'sylvarisMasterAlchemist'],
    khitari: ['khitariBerserker', 'khitariFireSpitter', 'khitariSummoner'],
  },
};
const PAIRS: readonly [NationId, NationId][] = [['azurier', 'sylvaris'], ['azurier', 'khitari'], ['sylvaris', 'khitari']];
const BUDGETS = [600, 1200];
const SEEDS = [1, 2, 3, 4];

/** Verteilt das Gold möglichst gleichmäßig auf die Arten. */
function buy(kinds: readonly string[], budget: number): string[] {
  const spent = kinds.map((unitId) => ({ unitId, price: unitDef(unitId).cost.gold, gold: 0 }));
  const army: string[] = [];
  let left = budget;
  for (;;) {
    const [next] = spent.filter(({ price }) => price <= left).sort((a, b) => a.gold - b.gold);
    if (!next) return army;
    army.push(next.unitId);
    next.gold += next.price;
    left -= next.price;
  }
}

const worth = (units: readonly UnitState[]): number => (
  units.reduce((sum, { hp, maxHp, unitId }) => sum + (Math.max(0, hp) / maxHp) * unitDef(unitId).cost.gold, 0)
);

interface Side { readonly nation: NationId; readonly kinds: readonly string[] }

/** Was vom ersten Heer mehr übrig bleibt als vom zweiten, als Anteil des Einsatzes von -1 bis 1. */
function fight(first: Side, second: Side, budget: number, seed: number): number {
  const world = warWorld({ nations: [first.nation, second.nation], seed });
  for (const { finance } of world.state.realms) finance.gold = 1e6;
  const isSwapped = seed % 2 === 0;
  const a = troop(world, realmAt(world.state, 0), buy(first.kinds, budget), isSwapped ? 38 : 22, 26);
  const b = troop(world, realmAt(world.state, 1), buy(second.kinds, budget), isSwapped ? 22 : 38, 26);
  world.step();
  world.military.command(idsOf(a), { kind: 'tile', x: 31, y: 28 });
  world.military.command(idsOf(b), { kind: 'tile', x: 32, y: 28 });
  world.run(180, () => [a, b].some((side) => side.every(({ hp }) => hp <= 0)));
  return (worth(a) - worth(b)) / budget;
}

/** Mittel über kleine und große Heere, mit getauschten Seiten. */
function edgeOf(first: Side, second: Side): number {
  const edges = BUDGETS.flatMap((budget) => SEEDS.map((seed) => fight(first, second, budget, seed)));
  return edges.reduce((sum, edge) => sum + edge, 0) / edges.length;
}

describe('Gleichgewicht der Völker', () => {
  it('kein Volk gewinnt über alle Ausbaustufen deutlich, und keine Paarung ist einseitig', () => {
    const totals: Record<NationId, number> = { azurier: 0, sylvaris: 0, khitari: 0 };
    const edges: Record<string, number> = {};
    for (const [stage, armies] of Object.entries(ARMIES)) {
      for (const pair of PAIRS) {
        const edge = edgeOf({ nation: pair[0], kinds: armies[pair[0]] }, { nation: pair[1], kinds: armies[pair[1]] });
        edges[`${stage}: ${pair.join(' gegen ')}`] = Number(edge.toFixed(2));
        totals[pair[0]] += edge;
        totals[pair[1]] -= edge;
      }
    }
    const matches = Object.keys(ARMIES).length * 2;
    console.info(edges, NATION_IDS.map((nation) => `${nation} ${(totals[nation] / matches).toFixed(2)}`));
    expect(Object.entries(edges).filter(([, edge]) => Math.abs(edge) > 0.4)).toEqual([]);
    for (const nation of NATION_IDS) expect(Math.abs(totals[nation] / matches), nation).toBeLessThan(0.15);
  }, 60_000);

  it('teure Einheiten sind ihr Gold wert', () => {
    const [basic, elite] = [must(ARMIES.Anfang, 'Anfang'), must(ARMIES.Elite, 'Elite')];
    const edges = (['azurier', 'khitari'] as const).map((nation) => (
      edgeOf({ nation, kinds: elite[nation] }, { nation, kinds: basic[nation] })
    ));
    console.info(edges);
    for (const edge of edges) expect(edge).toBeGreaterThan(-0.2);
  });
});
