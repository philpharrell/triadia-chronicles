import type { ProfessionId } from '../../core/contracts';

export type Tool = 'none' | 'axe' | 'pick' | 'hammer' | 'spear' | 'hoe' | 'staff' | 'book' | 'club' | 'mug' | 'paper' | 'flag' | 'spyglass';
export type Hat = 'cap' | 'pointed' | 'straw' | 'hood' | 'helmet' | 'top' | 'band' | 'mitre';

export interface Outfit { cloth: string; trim: string; hat: Hat; hatColor: string; tool: Tool }

/** Kleidung und Werkzeug machen den Beruf auf einen Blick erkennbar. */
export const OUTFITS: Record<ProfessionId, Outfit> = {
  carrier: { cloth: '#c98a4b', trim: '#7a4c33', hat: 'cap', hatColor: '#d8573f', tool: 'none' },
  builder: { cloth: '#e0a93c', trim: '#7a5230', hat: 'helmet', hatColor: '#f2c94e', tool: 'hammer' },
  woodcutter: { cloth: '#b8453a', trim: '#4f3428', hat: 'band', hatColor: '#4f7a3f', tool: 'axe' },
  stonemason: { cloth: '#7d8798', trim: '#4a4552', hat: 'cap', hatColor: '#a9a3b2', tool: 'pick' },
  hunter: { cloth: '#5c7a3c', trim: '#6b4630', hat: 'pointed', hatColor: '#46642f', tool: 'spear' },
  scholar: { cloth: '#6a4c9c', trim: '#e2b93b', hat: 'top', hatColor: '#4b3478', tool: 'book' },
  planter: { cloth: '#8fae4c', trim: '#7a5230', hat: 'straw', hatColor: '#ecc766', tool: 'hoe' },
  scout: { cloth: '#3f8a86', trim: '#e6d3a2', hat: 'hood', hatColor: '#2d6c70', tool: 'spyglass' },
  trader: { cloth: '#b2568a', trim: '#f0c452', hat: 'top', hatColor: '#8a3c6c', tool: 'none' },
  diplomat: { cloth: '#f0e6d2', trim: '#c9a13b', hat: 'mitre', hatColor: '#c9a13b', tool: 'paper' },
  policeman: { cloth: '#38588f', trim: '#f0c452', hat: 'helmet', hatColor: '#2b4675', tool: 'club' },
  innkeeper: { cloth: '#f3e4c8', trim: '#a85a34', hat: 'band', hatColor: '#c9503c', tool: 'mug' },
  newsboy: { cloth: '#8a6a4c', trim: '#e8dcc0', hat: 'cap', hatColor: '#6d5a4c', tool: 'paper' },
  banker: { cloth: '#3b3f52', trim: '#f0c452', hat: 'top', hatColor: '#262a3c', tool: 'none' },
  priest: { cloth: '#fff3dc', trim: '#e2b93b', hat: 'mitre', hatColor: '#fff0cc', tool: 'staff' },
  weaponsmith: { cloth: '#6b4a3a', trim: '#2f2a34', hat: 'band', hatColor: '#a8402f', tool: 'hammer' },
  cityFounder: { cloth: '#d86f35', trim: '#fff0cc', hat: 'top', hatColor: '#a84a28', tool: 'flag' },
};
