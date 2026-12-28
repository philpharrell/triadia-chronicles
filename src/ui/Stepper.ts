import { el, iconButton, setText } from './dom';

export interface Stepper { readonly element: HTMLElement; show(value: number): void }

/** Zahl mit Minus und Plus. Grenzen kennt nur die Simulation, sie begrenzt den Wert selbst. */
export function createStepper(label: string, step: number, onChange: (value: number) => void): Stepper {
  const element = el('span', 'hud-stepper');
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', label);
  const value = el('b');
  let current = 0;
  const change = (by: number): void => onChange(current + by);
  element.append(
    iconButton('minus', `${label}: ${step} weniger`, () => change(-step)), value,
    iconButton('plus', `${label}: ${step} mehr`, () => change(step)),
  );
  return {
    element,
    show(next) {
      current = next;
      setText(value, String(next));
    },
  };
}
