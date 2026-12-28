import type { BuildingId, NationId, UnitDef } from '../core/contracts';

/**
 * Alle ausbildbaren Kampfeinheiten der drei Völker. Jedes hat mit `warfare` eine Fern- und eine Nahkampfeinheit.
 * Die Langschwertkämpferin der Sylvaris ist dabei die stärkste und teuerste, dafür fehlt ihnen eine Eliteeinheit.
 */
export const UNITS: readonly UnitDef[] = [
  {
    id: 'azurierArcher', nation: 'azurier', name: 'Bogenschütze', role: 'ranged', trainedAt: 'barracks',
    cost: { gold: 50, weapons: 1 }, trainingSeconds: 22,
    hp: 75, damage: 9.5, buildingDamageFactor: 0.3, range: 6, speed: 1.5,
    requiresTech: 'warfare', upkeep: 1, splash: 0,
  },
  {
    id: 'azurierSwordsman', nation: 'azurier', name: 'Schwertkämpfer', role: 'melee', trainedAt: 'barracks',
    cost: { gold: 60, weapons: 1 }, trainingSeconds: 25,
    hp: 130, damage: 13, buildingDamageFactor: 0.5, range: 1, speed: 1.4,
    requiresTech: 'warfare', upkeep: 1, splash: 0,
  },
  {
    id: 'azurierHammerer', nation: 'azurier', name: 'Hammerträger', role: 'melee', trainedAt: 'barracks',
    cost: { gold: 100, weapons: 2 }, trainingSeconds: 38,
    hp: 225, damage: 28, buildingDamageFactor: 1, range: 1, speed: 1.3,
    requiresTech: 'eliteTraining', upkeep: 2, splash: 0,
  },
  {
    id: 'azurierSaboteur', nation: 'azurier', name: 'Saboteur', role: 'saboteur', trainedAt: 'barracks',
    cost: { gold: 120, weapons: 2 }, trainingSeconds: 40,
    hp: 75, damage: 7, buildingDamageFactor: 9, range: 1, speed: 1.8,
    requiresTech: 'sabotage', upkeep: 2, splash: 0,
  },
  {
    id: 'azurierBlastBeetle', nation: 'azurier', name: 'Sprengkäfer', role: 'siege', trainedAt: 'beastFarm',
    cost: { gold: 150, weapons: 2 }, trainingSeconds: 48,
    hp: 210, damage: 32, buildingDamageFactor: 3.4, range: 2, speed: 1.3,
    requiresTech: 'siegecraft', upkeep: 3, splash: 1.5,
  },
  {
    id: 'azurierSkyDrake', nation: 'azurier', name: 'Flugdrache', role: 'flyer', trainedAt: 'beastFarm',
    cost: { gold: 180, weapons: 2 }, trainingSeconds: 55,
    hp: 190, damage: 30, buildingDamageFactor: 0.8, range: 4, speed: 2.4,
    requiresTech: 'siegecraft', upkeep: 3, splash: 0,
  },
  {
    id: 'azurierNectarHealer', nation: 'azurier', name: 'Nektar-Heiler', role: 'healer', trainedAt: 'beastFarm',
    cost: { gold: 110, weapons: 0 }, trainingSeconds: 42,
    hp: 110, damage: 4, buildingDamageFactor: 0.1, range: 4, speed: 1.6,
    requiresTech: 'siegecraft', upkeep: 2, splash: 0,
  },
  {
    id: 'azurierMage', nation: 'azurier', name: 'Magier', role: 'mage', trainedAt: 'mageTower',
    cost: { gold: 180, weapons: 0 }, trainingSeconds: 50,
    hp: 80, damage: 26, buildingDamageFactor: 1, range: 7, speed: 1.3,
    requiresTech: 'magic', upkeep: 3, splash: 1.2,
  },
  {
    id: 'azurierMasterMage', nation: 'azurier', name: 'Meistermagier', role: 'mage', trainedAt: 'mageTower',
    cost: { gold: 300, weapons: 0 }, trainingSeconds: 75,
    hp: 120, damage: 42, buildingDamageFactor: 1.4, range: 8, speed: 1.3,
    requiresTech: 'masterMagic', upkeep: 4, splash: 1.2,
  },
  {
    id: 'sylvarisCrossbow', nation: 'sylvaris', name: 'Armbrustschützin', role: 'ranged', trainedAt: 'barracks',
    cost: { gold: 60, weapons: 1 }, trainingSeconds: 25,
    hp: 75, damage: 10.5, buildingDamageFactor: 0.35, range: 7, speed: 1.5,
    requiresTech: 'warfare', upkeep: 1, splash: 0,
  },
  {
    id: 'sylvarisLongsword', nation: 'sylvaris', name: 'Langschwertkämpferin', role: 'melee', trainedAt: 'barracks',
    cost: { gold: 75, weapons: 1 }, trainingSeconds: 29,
    hp: 165, damage: 17, buildingDamageFactor: 0.7, range: 1, speed: 1.5,
    requiresTech: 'warfare', upkeep: 1, splash: 0,
  },
  {
    id: 'sylvarisSaboteur', nation: 'sylvaris', name: 'Saboteurin', role: 'saboteur', trainedAt: 'barracks',
    cost: { gold: 120, weapons: 2 }, trainingSeconds: 40,
    hp: 75, damage: 7, buildingDamageFactor: 9, range: 1, speed: 1.9,
    requiresTech: 'sabotage', upkeep: 2, splash: 0,
  },
  {
    id: 'sylvarisCatapult', nation: 'sylvaris', name: 'Katapult', role: 'siege', trainedAt: 'beastFarm',
    cost: { gold: 200, weapons: 3 }, trainingSeconds: 55,
    hp: 180, damage: 22, buildingDamageFactor: 4.9, range: 9, speed: 0.8,
    requiresTech: 'siegecraft', upkeep: 3, splash: 1.5,
  },
  {
    id: 'sylvarisCannon', nation: 'sylvaris', name: 'Kanone', role: 'siege', trainedAt: 'beastFarm',
    cost: { gold: 270, weapons: 5 }, trainingSeconds: 70,
    hp: 220, damage: 31, buildingDamageFactor: 4.6, range: 8, speed: 0.7,
    requiresTech: 'siegecraft', upkeep: 4, splash: 1.5,
  },
  {
    id: 'sylvarisAlchemist', nation: 'sylvaris', name: 'Alchemistin', role: 'mage', trainedAt: 'mageTower',
    cost: { gold: 180, weapons: 0 }, trainingSeconds: 50,
    hp: 85, damage: 24, buildingDamageFactor: 1.2, range: 6, speed: 1.4,
    requiresTech: 'magic', upkeep: 3, splash: 1.2,
  },
  {
    id: 'sylvarisMasterAlchemist', nation: 'sylvaris', name: 'Alchemiemeisterin', role: 'mage', trainedAt: 'mageTower',
    cost: { gold: 300, weapons: 0 }, trainingSeconds: 75,
    hp: 125, damage: 40, buildingDamageFactor: 1.6, range: 7, speed: 1.4,
    requiresTech: 'masterMagic', upkeep: 4, splash: 1.2,
  },
  {
    id: 'khitariFireSpitter', nation: 'khitari', name: 'Feuerspucker', role: 'ranged', trainedAt: 'barracks',
    cost: { gold: 55, weapons: 1 }, trainingSeconds: 23,
    hp: 80, damage: 12, buildingDamageFactor: 0.6, range: 5, speed: 1.5,
    requiresTech: 'warfare', upkeep: 1, splash: 0,
  },
  {
    id: 'khitariClawWarrior', nation: 'khitari', name: 'Klauenkrieger', role: 'melee', trainedAt: 'barracks',
    cost: { gold: 55, weapons: 1 }, trainingSeconds: 22,
    hp: 120, damage: 13, buildingDamageFactor: 0.5, range: 1, speed: 1.6,
    requiresTech: 'warfare', upkeep: 1, splash: 0,
  },
  {
    id: 'khitariBerserker', nation: 'khitari', name: 'Berserker', role: 'melee', trainedAt: 'barracks',
    cost: { gold: 105, weapons: 2 }, trainingSeconds: 38,
    hp: 185, damage: 27, buildingDamageFactor: 0.8, range: 1, speed: 1.7,
    requiresTech: 'eliteTraining', upkeep: 2, splash: 0,
  },
  {
    id: 'khitariSaboteurBeetle', nation: 'khitari', name: 'Saboteur-Käfer', role: 'saboteur', trainedAt: 'beastFarm',
    cost: { gold: 130, weapons: 1 }, trainingSeconds: 42,
    hp: 100, damage: 8, buildingDamageFactor: 8.5, range: 1, speed: 1.7,
    requiresTech: 'sabotage', upkeep: 2, splash: 0,
  },
  {
    id: 'khitariSpitter', nation: 'khitari', name: 'Spuck-Kreatur', role: 'siege', trainedAt: 'beastFarm',
    cost: { gold: 190, weapons: 2 }, trainingSeconds: 52,
    hp: 180, damage: 26, buildingDamageFactor: 3.4, range: 7, speed: 1,
    requiresTech: 'siegecraft', upkeep: 3, splash: 1.5,
  },
  {
    id: 'khitariBroodGuard', nation: 'khitari', name: 'Brutwächter', role: 'melee', trainedAt: 'beastFarm',
    cost: { gold: 180, weapons: 2 }, trainingSeconds: 52,
    hp: 320, damage: 20, buildingDamageFactor: 0.7, range: 1, speed: 1.1,
    requiresTech: 'siegecraft', upkeep: 3, splash: 0,
  },
  {
    id: 'khitariAcolyte', nation: 'khitari', name: 'Anbeter', role: 'mage', trainedAt: 'mageTower',
    cost: { gold: 170, weapons: 0 }, trainingSeconds: 48,
    hp: 75, damage: 24, buildingDamageFactor: 1, range: 6, speed: 1.4,
    requiresTech: 'magic', upkeep: 3, splash: 1.2,
  },
  {
    id: 'khitariSummoner', nation: 'khitari', name: 'Beschwörer', role: 'mage', trainedAt: 'mageTower',
    cost: { gold: 300, weapons: 0 }, trainingSeconds: 75,
    hp: 115, damage: 42, buildingDamageFactor: 1.3, range: 8, speed: 1.2,
    requiresTech: 'masterMagic', upkeep: 4, splash: 1.2,
  },
];

const BY_ID: ReadonlyMap<string, UnitDef> = new Map(UNITS.map((unit) => [unit.id, unit]));

export function unitDef(id: string): UnitDef {
  const unit = BY_ID.get(id);
  if (!unit) throw new Error(`Unbekannte Einheit ${id}.`);
  return unit;
}

/** Was ein Volk in diesem Gebäude ausbilden kann. */
export const unitsOf = (nation: NationId, building: BuildingId): readonly UnitDef[] => (
  UNITS.filter((unit) => unit.nation === nation && unit.trainedAt === building)
);
