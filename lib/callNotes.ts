// Which finished calls the contractor reads afterwards, grouped per dealer (R34, R43). Shared by Result, Placed
// and a closed order's calls screen: one group per dealer with that dealer's calls inside, oldest first (the name
// once, not on every call). Dealers named in `dealerOrder` come first, in that order (the comparison's ranking;
// on Placed the dealer the order went to leads); everyone else follows in the order of their first call.
import { noteStatus, type NoteStatusKey, type NoteTone } from "./callSummary";

export interface NoteCallLike {
  _id: string;
  _creationTime: number;
  dealerId: string;
  status: string;
  outcome?: string;
  transcript?: string;
  durationSec?: number;
}

export interface CallNoteEntry<C extends NoteCallLike> {
  call: C;
  status: { key: NoteStatusKey; tone: NoteTone };
}

export interface CallNoteGroupData<C extends NoteCallLike> {
  dealerId: string;
  notes: CallNoteEntry<C>[];
}

export function groupCallNotes<C extends NoteCallLike>(calls: readonly C[], dealerOrder: readonly string[] = []): CallNoteGroupData<C>[] {
  const rank = (dealerId: string) => {
    const i = dealerOrder.indexOf(dealerId);
    return i === -1 ? dealerOrder.length : i;
  };
  const finished = calls
    .map((call) => ({ call, status: noteStatus(call) }))
    .filter((x): x is CallNoteEntry<C> => x.status !== null)
    .sort((a, b) => rank(a.call.dealerId) - rank(b.call.dealerId) || a.call._creationTime - b.call._creationTime);
  const groups: CallNoteGroupData<C>[] = [];
  for (const n of finished) {
    const g = groups.find((x) => x.dealerId === n.call.dealerId);
    if (g) g.notes.push(n);
    else groups.push({ dealerId: n.call.dealerId, notes: [n] });
  }
  return groups;
}
