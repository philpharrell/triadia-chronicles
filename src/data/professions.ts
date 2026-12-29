import type { GamePhase, ProfessionDef, ProfessionId } from '../core/contracts';

/** Entwicklungsstand des Spiels: Schule und Baumenü zeigen nur, was es schon gibt. */
export const CURRENT_PHASE: GamePhase = 4;

export const PROFESSIONS: Record<ProfessionId, ProfessionDef> = {
  carrier: { id: 'carrier', name: 'Träger', task: 'Beliefert Baustellen, erntet, pflückt Beeren und räumt Bauschutt.', cost: 0, trainingSeconds: 6, phase: 2 },
  builder: { id: 'builder', name: 'Baumeister', task: 'Errichtet Gebäude aus geliefertem Holz und Stein.', cost: 30, trainingSeconds: 30, phase: 2 },
  woodcutter: { id: 'woodcutter', name: 'Holzfäller', task: 'Fällt Bäume und bringt Holz ins Lager.', cost: 15, trainingSeconds: 14, phase: 2 },
  stonemason: { id: 'stonemason', name: 'Steinmetz', task: 'Bricht Felsen, gewinnt Stein aus Bauschutt und fördert Eisen in der Mine.', cost: 20, trainingSeconds: 18, phase: 2 },
  hunter: { id: 'hunter', name: 'Jäger', task: 'Erlegt Wildtiere und schützt Plantagen in der Nähe.', cost: 20, trainingSeconds: 18, phase: 2 },
  planter: { id: 'planter', name: 'Plantagenbauer', task: 'Betreibt die Plantage und pflegt die Beete.', cost: 25, trainingSeconds: 22, phase: 2 },
  scout: { id: 'scout', name: 'Späher', task: 'Erkundet die Karte und besetzt den Spähturm.', cost: 20, trainingSeconds: 24, phase: 2 },
  scholar: { id: 'scholar', name: 'Gelehrter', task: 'Forscht im Labor.', cost: 60, trainingSeconds: 80, phase: 3 },
  policeman: { id: 'policeman', name: 'Polizist', task: 'Senkt die Kriminalität.', cost: 45, trainingSeconds: 38, phase: 3 },
  innkeeper: { id: 'innkeeper', name: 'Wirt', task: 'Führt das Wirtshaus.', cost: 25, trainingSeconds: 20, phase: 3 },
  newsboy: { id: 'newsboy', name: 'Zeitungsjunge', task: 'Verteilt Neuigkeiten.', cost: 20, trainingSeconds: 12, phase: 3 },
  banker: { id: 'banker', name: 'Bankier', task: 'Erhöht die Steuereinnahmen.', cost: 70, trainingSeconds: 70, phase: 3 },
  cityFounder: { id: 'cityFounder', name: 'Stadtgründer', task: 'Gründet eine neue Stadt.', cost: 150, trainingSeconds: 100, phase: 3 },
  priest: { id: 'priest', name: 'Priester', task: 'Betreut den Tempel und heilt Verwundete.', cost: 60, trainingSeconds: 65, phase: 3 },
  trader: { id: 'trader', name: 'Händler', task: 'Bringt Waren zu anderen Marktplätzen.', cost: 40, trainingSeconds: 32, phase: 4 },
  diplomat: { id: 'diplomat', name: 'Diplomat', task: 'Verhandelt in der Botschaft.', cost: 60, trainingSeconds: 60, phase: 4 },
  weaponsmith: { id: 'weaponsmith', name: 'Waffenschmied', task: 'Schmiedet Waffen aus Eisen.', cost: 50, trainingSeconds: 48, phase: 4 },
};
