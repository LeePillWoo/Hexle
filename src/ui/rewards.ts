// 보상 창에 들어가는 내용: 섬 도감 목록, 선물 카드 석 장
import { GOALS, type World } from '../game/goals';
import { TILE_INFO, type Kind } from '../tiles/kinds';
import { ITEM_INFO, PLACE_NAME, type ItemKind } from '../items/kinds';

export type OfferCard = { type: 'tile' | 'item'; kind: string };
export type Offer = { mode: string; cards: OfferCard[] };

export function atlasList(done: ReadonlySet<string>, w: World) {
  const el = document.createElement('ul');
  el.className = 'atlas';
  el.tabIndex = 0;
  el.replaceChildren(...GOALS.map(g => {
    const li = document.createElement('li'), found = done.has(g.id);
    if (found) li.className = 'found';
    li.innerHTML = `<b>${g.icon}</b><span><strong>${g.name}</strong><small>${g.hint}</small></span><em>${found ? '찾음' : `${Math.min(g.have(w), g.need)}/${g.need}`}</em>`;
    return li;
  }));
  return el;
}

export function giftList(offer: Offer, onPick: (c: OfferCard) => void) {
  const el = document.createElement('div');
  el.className = 'gifts';
  el.replaceChildren(...offer.cards.map(c => {
    const b = document.createElement('button'), info = c.type === 'tile' ? TILE_INFO[c.kind as Kind] : ITEM_INFO[c.kind as ItemKind];
    b.className = `card ${c.type}`;
    b.innerHTML = `<b>${info.icon}</b>${info.name}<small>${c.type === 'tile' ? '타일' : PLACE_NAME[ITEM_INFO[c.kind as ItemKind].medium]}</small>`;
    b.onclick = () => onPick(c);
    return b;
  }));
  return el;
}
