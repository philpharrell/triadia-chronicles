import { el, setHidden, setText, textButton } from './dom';

export interface Question {
  readonly element: HTMLElement;
  readonly isOpen: boolean;
  /** Stellt die Frage. `consequences` nennt, was danach gilt, je Zeile ein Satz. */
  ask(question: string, consequences: readonly string[], yes: string, run: () => void): void;
  close(): void;
}

/** Rückfrage vor etwas, das sich nicht zurücknehmen lässt. Sie steht im Fenster, aus dem sie kommt. */
export function createQuestion(onToggle: (open: boolean) => void): Question {
  const element = el('div', 'hud-question');
  element.setAttribute('role', 'alertdialog');
  const title = el('strong');
  const list = el('ul');
  let run: (() => void) | null = null;
  const close = (): void => {
    if (!run) return;
    run = null;
    setHidden(element, true);
    onToggle(false);
  };
  const yes = textButton('check', '', 'hud-wide', () => {
    const action = run;
    close();
    action?.();
  });
  const yesText = yes.querySelector('span') ?? yes;
  const no = textButton('close', 'Lieber nicht', 'hud-quiet', close);
  const buttons = el('div', 'hud-question-buttons');
  buttons.append(yes, no);
  element.append(title, list, buttons);
  element.hidden = true;
  return {
    element,
    get isOpen() { return run !== null; },
    ask(question, consequences, answer, action) {
      run = action;
      setText(title, question);
      element.setAttribute('aria-label', question);
      list.replaceChildren(...consequences.map((text) => el('li', '', text)));
      setText(yesText, answer);
      setHidden(element, false);
      onToggle(true);
      element.scrollIntoView({ block: 'nearest' });
    },
    close,
  };
}
