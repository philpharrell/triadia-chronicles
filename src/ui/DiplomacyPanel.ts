import type { GameController, SimState, TilePos } from '../core/contracts';
import { artPicture } from '../assets/artRegistry';
import { NATIONS } from '../data/nations';
import { activeView } from './cityView';
import { createThrottle, el, iconButton, setAttr, setHidden, setText, setTip, setTipFacts, textButton, type HudPart } from './dom';
import {
  describeEmbassy, describeNeighbours, describeWarQuestion, PROPOSAL_LABELS, type NeighbourModel,
} from './diplomacyContent';
import type { Feedback } from './Feedback';
import { STANCE_LABELS } from './labels';
import type { Lead, Navigate } from './leads';
import { createQuestion } from './Question';

export interface DiplomacyPanel extends HudPart { refresh(): void }

interface Card { readonly element: HTMLElement; show(model: NeighbourModel, canTalk: boolean): void }

/** Nachbarvölker: wer sie sind, wie ihr zueinander steht und was du ihnen anbieten kannst. */
export function createDiplomacyPanel(game: GameController, feedback: Feedback, navigate: Navigate, onClose: () => void): DiplomacyPanel {
  const element = el('section', 'hud-card hud-panel hud-neighbours');
  element.id = 'hud-panel-neighbours';
  element.setAttribute('aria-label', 'Nachbarvölker');
  const header = el('header', 'hud-panel-header');
  const status = el('p', 'hud-subtitle');
  let lead: Lead | null = null;
  const help = textButton('embassy', '', 'hud-quiet', () => { if (lead) navigate(lead); });
  const helpText = help.querySelector('span') ?? help;
  header.append(el('h2', 'hud-title', 'Nachbarvölker'), status, help, iconButton('close', 'Nachbarvölker schließen', onClose, 'cancel'));
  const list = el('div', 'hud-neighbour-list');
  const nobody = el('p', 'hud-hint', 'Auf dieser Karte lebt sonst niemand.');
  element.append(header, list, nobody);

  const createCard = ({ realmId, nation }: NeighbourModel): Card => {
    const card = el('article', 'hud-neighbour');
    const stance = el('span', 'hud-stance');
    const picture = el('div', 'hud-neighbour-picture');
    picture.append(artPicture(nation, 'hud-nation-art'), stance);
    const stanceText = el('p');
    const placeText = el('p', 'hud-hint');

    const offerText = el('strong');
    const offerEffect = el('p');
    const offerLeft = el('small');
    let offerId = -1;
    const answer = (accept: boolean, control: HTMLElement): void => {
      if (feedback.accept(game.answerOffer(offerId, accept), control)) refresh();
    };
    const accept = textButton('check', 'Annehmen', 'hud-wide', () => answer(true, accept));
    const reject = textButton('close', 'Ablehnen', 'hud-quiet', () => answer(false, reject));
    const answers = el('div', 'hud-question-buttons');
    answers.append(accept, reject);
    const offer = el('div', 'hud-offer');
    offer.append(offerText, offerEffect, offerLeft, answers);

    const pending = el('p', 'hud-hint hud-pending');
    const attitude = el('p');
    let proposal: NeighbourModel['proposal'] = null;
    const propose = textButton('neighbours', '', 'hud-wide', () => {
      if (proposal && feedback.accept(game.propose(realmId, proposal), propose)) refresh();
    });
    const proposeText = propose.querySelector('span') ?? propose;
    let place: TilePos | null = null;
    const visit = textButton('target', 'Hinsehen', 'hud-quiet', () => { if (place) game.camera.focus(place); });
    setTip(visit, 'Kamera zu ihrem Dorf');
    const war = textButton('weapons', 'Krieg erklären', 'hud-quiet hud-danger', () => {
      const { question: text, consequences } = describeWarQuestion(game.state, realmId);
      question.ask(text, consequences, 'Ja, Krieg erklären', () => {
        if (feedback.accept(game.propose(realmId, 'war'), war)) refresh();
      });
    });
    setTip(war, 'Krieg erklären');
    setTipFacts(war, ['Vorher siehst du, was das bedeutet.']);
    const actions = el('div', 'hud-neighbour-actions');
    actions.append(propose, visit, war);
    const question = createQuestion((open) => setHidden(actions, open));

    const text = el('div', 'hud-neighbour-text');
    text.append(el('h3', 'hud-title', NATIONS[nation].name), stanceText, attitude, placeText, offer, pending, actions, question.element);
    card.append(picture, text);
    return {
      element: card,
      show(model, canTalk) {
        setAttr(card, 'data-stance', model.defeated ? 'defeated' : model.stance);
        setText(stance, model.defeated ? 'Besiegt' : STANCE_LABELS[model.stance]);
        setText(stanceText, model.stanceText);
        setText(placeText, model.placeText);
        setHidden(placeText, model.placeText === '');
        setHidden(offer, !model.offer);
        if (model.offer) {
          offerId = model.offer.id;
          setText(offerText, model.offer.text);
          setText(offerEffect, model.offer.effect);
          setText(offerLeft, model.offer.left);
        }
        // Ihre Haltung zu einem Angebot hilft erst, wenn du eins machen kannst.
        setText(attitude, model.attitude);
        setHidden(attitude, !canTalk || model.attitude === '' || model.offer !== null);
        setText(pending, model.pending);
        setHidden(pending, model.pending === '');
        ({ proposal, place } = model);
        setHidden(propose, proposal === null || model.pending !== '' || model.offer !== null);
        if (proposal) {
          setText(proposeText, PROPOSAL_LABELS[proposal]);
          setTip(propose, PROPOSAL_LABELS[proposal]);
          setTipFacts(propose, canTalk ? ['Sie antworten nach kurzer Zeit.'] : ['Dafür brauchst du eine besetzte Botschaft.']);
        }
        setAttr(propose, 'aria-disabled', String(!canTalk));
        setHidden(visit, place === null);
        setHidden(war, model.defeated || model.stance === 'war');
        // Wer schon im Krieg ist, muss nicht mehr gefragt werden.
        if (model.stance === 'war' || model.defeated) question.close();
      },
    };
  };

  let cards = new Map<number, Card>();
  let built: SimState | null = null;
  function refresh(): void {
    const models = describeNeighbours(game.state);
    if (built !== game.state) {
      built = game.state;
      cards = new Map(models.map((model) => [model.realmId, createCard(model)]));
      list.replaceChildren(...[...cards.values()].map((card) => card.element));
    }
    const embassy = describeEmbassy(activeView(game));
    setText(status, embassy.text);
    status.classList.toggle('is-short', !embassy.ready);
    lead = embassy.action?.lead ?? null;
    setHidden(help, embassy.action === null);
    setText(helpText, embassy.action?.label ?? '');
    setHidden(nobody, models.length > 0);
    for (const model of models) cards.get(model.realmId)?.show(model, embassy.ready);
  }

  const isOpen = (): boolean => element.offsetParent !== null;
  const due = createThrottle(0.25);
  const offs = [game.on('diplomacyChanged', () => { if (isOpen()) refresh(); })];
  return {
    element,
    refresh,
    update: (dt) => { if (due(dt) && isOpen()) refresh(); },
    destroy: () => offs.forEach((off) => off()),
  };
}
