const CONFIRM_SECONDS = 4;

export interface Confirm {
  /** Zählt die Bedenkzeit herunter. */
  update(dt: number): void;
  reset(): void;
}

/** Knopf, der erst beim zweiten Druck handelt. `onArmed` meldet, ob er gerade auf die Bestätigung wartet. */
export function confirmTwice(button: HTMLButtonElement, onArmed: (armed: boolean) => void, run: () => void): Confirm {
  let left = 0;
  const arm = (seconds: number): void => {
    const changed = seconds > 0 !== left > 0;
    left = seconds;
    if (!changed) return;
    button.classList.toggle('is-armed', seconds > 0);
    onArmed(seconds > 0);
  };
  button.addEventListener('click', () => {
    if (left > 0) {
      arm(0);
      run();
    } else arm(CONFIRM_SECONDS);
  });
  return {
    update(dt) { if (left > 0) arm(Math.max(0, left - dt)); },
    reset: () => arm(0),
  };
}
