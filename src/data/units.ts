import type { TechId, UnitDef } from '../core/contracts';

/** Alle ausbildbaren Kampfeinheiten der drei Völker. */
export const UNITS: readonly UnitDef[] = [
  {
    id: 'azurierArcher', nation: 'azurier', name: 'Bogenschütze', role: 'ranged', trainedAt: 'barracks',
    cost: { gold: 50, weapons: 1 }, trainingSeconds: 22,
    hp: 70, damage: 9, buildingDamageFactor: 0.3, range: 6, speed: 1.5,
  },
  {
    id: 'azurierSwordsman', nation: 'azurier', name: 'Schwertkämpfer', role: 'melee', trainedAt: 'barracks',
    cost: { gold: 60, weapons: 1 }, trainingSeconds: 25,
    hp: 130, damage: 13, buildingDamageFactor: 0.5, range: 1, speed: 1.4,
  },
  {
    id: 'azurierHammerer', nation: 'azurier', name: 'Hammerträger', role: 'melee', trainedAt: 'barracks',
    cost: { gold: 100, weapons: 2 }, trainingSeconds: 38,
    hp: 190, damage: 22, buildingDamageFactor: 1.1, range: 1, speed: 1.2,
  },
  {
    id: 'azurierSaboteur', nation: 'azurier', name: 'Saboteur', role: 'saboteur', trainedAt: 'barracks',
    cost: { gold: 120, weapons: 2 }, trainingSeconds: 40,
    hp: 75, damage: 7, buildingDamageFactor: 9, range: 1, speed: 1.8,
  },
  {
    id: 'azurierBlastBeetle', nation: 'azurier', name: 'Sprengkäfer', role: 'siege', trainedAt: 'beastFarm',
    cost: { gold: 170, weapons: 2 }, trainingSeconds: 48,
    hp: 160, damage: 30, buildingDamageFactor: 3.5, range: 2, speed: 1.3,
  },
  {
    id: 'azurierSkyDrake', nation: 'azurier', name: 'Flugdrache', role: 'flyer', trainedAt: 'beastFarm',
    cost: { gold: 210, weapons: 2 }, trainingSeconds: 55,
    hp: 170, damage: 24, buildingDamageFactor: 0.9, range: 4, speed: 2.4,
  },
  {
    id: 'azurierNectarHealer', nation: 'azurier', name: 'Nektar-Heiler', role: 'healer', trainedAt: 'beastFarm',
    cost: { gold: 140, weapons: 0 }, trainingSeconds: 42,
    hp: 110, damage: 4, buildingDamageFactor: 0.1, range: 4, speed: 1.6,
  },
  {
    id: 'azurierMage', nation: 'azurier', name: 'Magier', role: 'mage', trainedAt: 'mageTower',
    cost: { gold: 180, weapons: 0 }, trainingSeconds: 50,
    hp: 80, damage: 26, buildingDamageFactor: 1, range: 7, speed: 1.3,
  },
  {
    id: 'azurierMasterMage', nation: 'azurier', name: 'Meistermagier', role: 'mage', trainedAt: 'mageTower',
    cost: { gold: 300, weapons: 0 }, trainingSeconds: 75,
    hp: 120, damage: 42, buildingDamageFactor: 1.4, range: 8, speed: 1.3,
  },
  {
    id: 'sylvarisCrossbow', nation: 'sylvaris', name: 'Armbrustschützin', role: 'ranged', trainedAt: 'barracks',
    cost: { gold: 60, weapons: 1 }, trainingSeconds: 25,
    hp: 80, damage: 12, buildingDamageFactor: 0.35, range: 7, speed: 1.5,
  },
  {
    id: 'sylvarisLongsword', nation: 'sylvaris', name: 'Langschwertkämpferin', role: 'melee', trainedAt: 'barracks',
    cost: { gold: 95, weapons: 2 }, trainingSeconds: 36,
    hp: 180, damage: 20, buildingDamageFactor: 0.6, range: 1, speed: 1.5,
  },
  {
    id: 'sylvarisSaboteur', nation: 'sylvaris', name: 'Saboteurin', role: 'saboteur', trainedAt: 'barracks',
    cost: { gold: 120, weapons: 2 }, trainingSeconds: 40,
    hp: 75, damage: 7, buildingDamageFactor: 9, range: 1, speed: 1.9,
  },
  {
    id: 'sylvarisCatapult', nation: 'sylvaris', name: 'Katapult', role: 'siege', trainedAt: 'beastFarm',
    cost: { gold: 200, weapons: 3 }, trainingSeconds: 55,
    hp: 190, damage: 30, buildingDamageFactor: 3.6, range: 9, speed: 0.8,
  },
  {
    id: 'sylvarisCannon', nation: 'sylvaris', name: 'Kanone', role: 'siege', trainedAt: 'beastFarm',
    cost: { gold: 270, weapons: 5 }, trainingSeconds: 70,
    hp: 230, damage: 48, buildingDamageFactor: 3, range: 8, speed: 0.7,
  },
  {
    id: 'sylvarisAlchemist', nation: 'sylvaris', name: 'Alchemistin', role: 'mage', trainedAt: 'mageTower',
    cost: { gold: 180, weapons: 0 }, trainingSeconds: 50,
    hp: 85, damage: 24, buildingDamageFactor: 1.2, range: 6, speed: 1.4,
  },
  {
    id: 'sylvarisMasterAlchemist', nation: 'sylvaris', name: 'Alchemiemeisterin', role: 'mage', trainedAt: 'mageTower',
    cost: { gold: 300, weapons: 0 }, trainingSeconds: 75,
    hp: 125, damage: 40, buildingDamageFactor: 1.6, range: 7, speed: 1.4,
  },
  {
    id: 'khitariFireSpitter', nation: 'khitari', name: 'Feuerspucker', role: 'ranged', trainedAt: 'barracks',
    cost: { gold: 55, weapons: 1 }, trainingSeconds: 23,
    hp: 75, damage: 11, buildingDamageFactor: 0.6, range: 5, speed: 1.5,
  },
  {
    id: 'khitariClawWarrior', nation: 'khitari', name: 'Klauenkrieger', role: 'melee', trainedAt: 'barracks',
    cost: { gold: 55, weapons: 1 }, trainingSeconds: 22,
    hp: 120, damage: 13, buildingDamageFactor: 0.5, range: 1, speed: 1.6,
  },
  {
    id: 'khitariBerserker', nation: 'khitari', name: 'Berserker', role: 'melee', trainedAt: 'barracks',
    cost: { gold: 105, weapons: 2 }, trainingSeconds: 38,
    hp: 170, damage: 26, buildingDamageFactor: 0.8, range: 1, speed: 1.7,
  },
  {
    id: 'khitariSaboteurBeetle', nation: 'khitari', name: 'Saboteur-Käfer', role: 'saboteur', trainedAt: 'beastFarm',
    cost: { gold: 130, weapons: 1 }, trainingSeconds: 42,
    hp: 100, damage: 8, buildingDamageFactor: 8.5, range: 1, speed: 1.7,
  },
  {
    id: 'khitariSpitter', nation: 'khitari', name: 'Spuck-Kreatur', role: 'siege', trainedAt: 'beastFarm',
    cost: { gold: 190, weapons: 2 }, trainingSeconds: 52,
    hp: 180, damage: 28, buildingDamageFactor: 3.2, range: 7, speed: 1,
  },
  {
    id: 'khitariBroodGuard', nation: 'khitari', name: 'Brutwächter', role: 'melee', trainedAt: 'beastFarm',
    cost: { gold: 180, weapons: 2 }, trainingSeconds: 52,
    hp: 320, damage: 20, buildingDamageFactor: 0.7, range: 1, speed: 1.1,
  },
  {
    id: 'khitariAcolyte', nation: 'khitari', name: 'Anbeter', role: 'mage', trainedAt: 'mageTower',
    cost: { gold: 170, weapons: 0 }, trainingSeconds: 48,
    hp: 75, damage: 24, buildingDamageFactor: 1, range: 6, speed: 1.4,
  },
  {
    id: 'khitariSummoner', nation: 'khitari', name: 'Beschwörer', role: 'mage', trainedAt: 'mageTower',
    cost: { gold: 300, weapons: 0 }, trainingSeconds: 75,
    hp: 115, damage: 42, buildingDamageFactor: 1.3, range: 8, speed: 1.2,
  },
];

/**
 * Benötigte Technologie je Einheit, zusätzlich zum Ausbildungsgebäude.
 * Genauer als `TechDef.unlocks.unitRoles`, weil Grund- und Eliteeinheiten dieselbe Rolle haben können.
 */
export const UNIT_REQUIRED_TECH: Readonly<Record<string, TechId>> = {
  azurierArcher: 'warfare',
  azurierSwordsman: 'warfare',
  azurierHammerer: 'eliteTraining',
  azurierSaboteur: 'sabotage',
  azurierBlastBeetle: 'siegecraft',
  azurierSkyDrake: 'siegecraft',
  azurierNectarHealer: 'siegecraft',
  azurierMage: 'magic',
  azurierMasterMage: 'masterMagic',
  sylvarisCrossbow: 'warfare',
  sylvarisLongsword: 'eliteTraining',
  sylvarisSaboteur: 'sabotage',
  sylvarisCatapult: 'siegecraft',
  sylvarisCannon: 'siegecraft',
  sylvarisAlchemist: 'magic',
  sylvarisMasterAlchemist: 'masterMagic',
  khitariFireSpitter: 'warfare',
  khitariClawWarrior: 'warfare',
  khitariBerserker: 'eliteTraining',
  khitariSaboteurBeetle: 'sabotage',
  khitariSpitter: 'siegecraft',
  khitariBroodGuard: 'siegecraft',
  khitariAcolyte: 'magic',
  khitariSummoner: 'masterMagic',
};
