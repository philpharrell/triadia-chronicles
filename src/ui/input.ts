import { actionFor, HOTKEYS, type HudAction } from './hotkeys';

const isSlider = (target: EventTarget | null): target is HTMLInputElement =>
  target instanceof HTMLInputElement && target.type === 'range';

function isTextField(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && !isSlider(target)
    && (target.isContentEditable || target.matches('input, textarea, select'));
}

/** Tasten aus der zentralen Liste sowie Schutz vor Seitenzoom, Browsermenü und hängendem Fokus. */
export function bindInput(root: HTMLElement, actions: Readonly<Record<HudAction, () => void>>): () => void {
  const abort = new AbortController();
  const { signal } = abort;

  window.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || isTextField(event.target)) return;
    const action = actionFor(event);
    if (!action) return;
    const { repeat, yieldsToFocus } = HOTKEYS[action];
    // Wer das HUD mit Tab durchläuft, bedient den Knopf und wechselt nicht den Bürger.
    if (yieldsToFocus && event.target instanceof Node && root.contains(event.target)) return;
    event.preventDefault();
    if (!event.repeat || repeat) actions[action]();
  }, { signal });

  // Mausklicks sollen Knöpfe nicht fokussieren, sonst löst die Leertaste sie erneut aus.
  window.addEventListener('mousedown', (event) => {
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && focused !== event.target && root.contains(focused)) focused.blur();
    // Textfelder und Schieberegler brauchen das Standardverhalten. Schieberegler geben den Fokus beim Loslassen zurück.
    if (event.target instanceof Element && root.contains(event.target) && !isSlider(event.target) && !isTextField(event.target)) event.preventDefault();
  }, { signal, capture: true });
  window.addEventListener('mouseup', () => {
    if (isSlider(document.activeElement) && root.contains(document.activeElement)) document.activeElement.blur();
  }, { signal });

  const block = (event: Event): void => event.preventDefault();
  root.addEventListener('gesturestart', block, { signal });
  root.addEventListener('dblclick', block, { signal });
  root.addEventListener('contextmenu', block, { signal });
  root.addEventListener('wheel', (event) => {
    if (event.ctrlKey) event.preventDefault();
  }, { signal, passive: false });

  return () => abort.abort();
}
