import type { GameController, GameSpeed } from '../core/contracts';
import { el, iconButton, setPressed, type HudPart } from './dom';
import type { HudAction } from './hotkeys';
import type { IconName } from './icons';

const SPEEDS: readonly { speed: GameSpeed; icon: IconName; label: string; action: HudAction }[] = [
  { speed: 0, icon: 'pause', label: 'Pause', action: 'pause' },
  { speed: 1, icon: 'play', label: 'Normales Tempo', action: 'speed1' },
  { speed: 2, icon: 'fast', label: 'Doppeltes Tempo', action: 'speed2' },
  { speed: 4, icon: 'faster', label: 'Vierfaches Tempo', action: 'speed4' },
];

export interface SpeedControl extends HudPart {
  togglePause(): void;
}

export function createSpeedControl(game: GameController): SpeedControl {
  const element = el('div', 'hud-card hud-speed');
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', 'Spielgeschwindigkeit');
  const buttons = SPEEDS.map(({ speed, icon, label, action }) => {
    const button = iconButton(icon, label, () => game.setSpeed(speed), action);
    element.append(button);
    return { speed, button };
  });

  let lastRunning: GameSpeed = 1;
  const show = (speed: GameSpeed): void => {
    if (speed !== 0) lastRunning = speed;
    for (const entry of buttons) setPressed(entry.button, entry.speed === speed);
  };
  show(game.state.clock.speed);
  const offs = [
    game.on('speedChanged', ({ speed }) => show(speed)),
    game.on('stateReplaced', ({ state }) => show(state.clock.speed)),
  ];

  return {
    element,
    togglePause: () => game.setSpeed(game.state.clock.speed === 0 ? lastRunning : 0),
    update: () => undefined,
    destroy: () => offs.forEach((off) => off()),
  };
}
