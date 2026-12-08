// `user_data` for a live call (docs/CALL_SCRIPT.md "Variables passed in user_data"; DECISIONS S3, R1, R7,
// R9, C3). Pure. Every value is built here, in code, from enums and numbers we hold: no free text ever
// reaches an agent (S3). Numbers are spoken by lib/numbers.ts, exactly, never rounded (C3), and every
// total a variable carries was computed by lib/pricing.ts (R1): the agent only repeats it.
//
// A brand is spoken only if it is on the city's brand list (BRAND_TIERS, lib/config.ts), under its
// canonical name; a brand an LLM read out of a transcript never reaches a prompt.
import { BRAND_TIERS, DELIVER_BY, type City } from "../config";
import type { DeliverBy, GstMode, Material, OrderItem, QuoteLine, Round, Unit } from "../domain";
import { followUpOpening, followUpSpoken, type Gap } from "../followUp";
import { normaliseContractorName } from "../names";
import { hindiNumberWords, hindiRupees, spokenOrder } from "../numbers";
import { isIndianMobileE164 } from "../phone";
import { sameBrand, type QuoteFacts } from "../pricing";

/** The variables every agent receives. Keys not used by a round are empty strings, so no `{name}` is left unfilled. */
export const USER_DATA_KEYS = [
  "molbhav_call_id",
  "contractor_name",
  "site_area",
  "deliver_by",
  "order_spoken",
  "quote_opening",
  "is_followup",
  "followup_ask",
  "item_keys",
  "credit_wanted",
  "their_total_spoken",
  "competing_total_spoken",
  "competing_terms_spoken",
  "competing_lines_spoken",
  "final_summary_spoken",
  "contractor_phone_spoken",
  // R35: the questions that depend on what was ordered, built here so a prompt never names a material that
  // isn't in the order (a cement-only order is never asked about सरिया).
  "items_list",
  "rate_question",
  "brand_question",
  "weight_question",
  // R57: the credit question exists only when credit was asked for (a live call asked "उधार पे भी यही रेट रहेगा?" on
  // an order without credit), and the line that answers "कितने दिन का उधार चाहिए?".
  "credit_question",
  "credit_answer",
] as const;
export type UserDataKey = (typeof USER_DATA_KEYS)[number];
export type UserData = Record<UserDataKey, string>;

const UNIT_HI: Record<Unit, string> = { kg: "किलो", ton: "टन", quintal: "क्विंटल", bag: "बोरी" };
const MATERIAL_HI: Record<Material, string> = { tmt_steel: "सरिया", cement: "सीमेंट" };
const DIGITS_HI = ["शून्य", "एक", "दो", "तीन", "चार", "पाँच", "छह", "सात", "आठ", "नौ"];

const join = (parts: (string | undefined)[], sep = ", ") => parts.filter((p): p is string => p !== undefined && p !== "").join(sep);
const daysSpoken = (d: number) => `${hindiNumberWords(d)} दिन`;
const gstSpoken = (m: GstMode) => (m === "extra" ? "GST अलग" : m === "included" ? "GST मिलाके" : undefined);
const materialOf = (items: readonly OrderItem[], id: string): Material | undefined => items.find((i) => i.id === id)?.material;

/** The tier words agents use for a steel item (CALL_SCRIPT `competing_terms_spoken`): its listed brand, else the tier. */
function steelTierSpoken(items: readonly OrderItem[]): string | undefined {
  const steel = items.find((i) => i.material === "tmt_steel");
  if (steel === undefined) return undefined;
  return steel.brand ?? (steel.tier === "branded" ? "ब्रांडेड" : steel.tier === "local_isi" ? "लोकल ISI" : undefined);
}

/**
 * `competing_terms_spoken`: the cited quote's terms, never a dealer's name. Word for word the same as the
 * simulator's citedTermsSpoken (convex/sim/script.ts), so sim and live cite alike.
 */
export function termsSpoken(f: Pick<QuoteFacts, "billType" | "creditDays">, items: readonly OrderItem[]): string {
  return join([
    steelTierSpoken(items),
    f.billType === "pakka" ? "पक्का बिल" : undefined,
    "GST, भाड़ा और उतराई जोड़के",
    f.creditDays !== undefined && f.creditDays > 0 ? `${daysSpoken(f.creditDays)} उधार` : undefined,
  ]);
}

/** The rate a line was priced at (the credit rate when the contractor asked for credit and one was quoted, §9). */
const pricedRate = (l: QuoteLine, wantsCredit: boolean) => (wantsCredit && l.creditRate !== undefined ? l.creditRate : l.rate);

/**
 * `competing_lines_spoken`: the cited quote's own per-item rates with units and GST mode. Empty when its
 * total is the dealer's stated all-in figure: then the lines don't add up to the cited total (R1).
 */
export function linesSpoken(f: Pick<QuoteFacts, "lines">, items: readonly OrderItem[], totalSource: "computed" | "stated", wantsCredit: boolean): string {
  if (totalSource === "stated") return "";
  return f.lines
    .filter((l) => l.inStock !== "no" && materialOf(items, l.orderItemId) !== undefined)
    .map((l) => join([MATERIAL_HI[materialOf(items, l.orderItemId)!], hindiRupees(pricedRate(l, wantsCredit)), UNIT_HI[l.rateUnit], gstSpoken(l.gstMode)], " "))
    .join(", ");
}

/** A brand from a quote, spoken only under its canonical name from the city's list; anything else is dropped (S3). */
export function listedBrand(brand: string | undefined, material: Material, city: City): string | undefined {
  if (brand === undefined) return undefined;
  const t = BRAND_TIERS[city];
  const list = material === "tmt_steel" ? [...t.steelBranded, ...t.steelLocalIsi] : t.cementBranded;
  return list.find((b) => sameBrand(b, brand));
}

/**
 * `final_summary_spoken` for the Confirm agent (R9, C5): brand, bill, weighing, the all-in total computed by
 * lib/pricing.ts, and payment. Only what the contractor approved; nothing new.
 */
export function finalSummarySpoken(f: QuoteFacts, totalPaise: number, items: readonly OrderItem[], city: City): string {
  const brands = f.lines
    .filter((l) => l.inStock !== "no")
    .map((l) => {
      const material = materialOf(items, l.orderItemId);
      if (material === undefined) return undefined;
      const brand = listedBrand(l.brandOffered, material, city);
      return brand === undefined ? undefined : `${MATERIAL_HI[material]} ${brand}`;
    });
  return join([
    ...brands,
    f.billType === "pakka" ? "पक्का बिल" : undefined,
    f.weightBasis === "kanta" ? "कांटे की तौल" : f.weightBasis === "standard" ? "standard तौल" : undefined,
    // R51: his percentage discount is already in the total (lib/pricing.ts); the Confirm agent only names it.
    f.discountPct !== undefined && Number.isInteger(f.discountPct) ? `पूरे बिल पे ${hindiNumberWords(f.discountPct)} प्रतिशत छूट` : undefined,
    `सब मिलाके ${hindiRupees(totalPaise / 100)}`,
    f.creditDays === undefined ? undefined : f.creditDays > 0 ? `${daysSpoken(f.creditDays)} उधार` : "कैश",
  ]);
}

/** "+919800000001" → "नौ आठ शून्य शून्य शून्य, शून्य शून्य शून्य शून्य एक" (the ten digits, in two groups). */
export function phoneSpoken(e164: string): string {
  if (!isIndianMobileE164(e164)) throw new Error("phoneSpoken needs a +91 mobile number");
  const d = e164.slice(3).split("").map((c) => DIGITS_HI[Number(c)]);
  return `${d.slice(0, 5).join(" ")}, ${d.slice(5).join(" ")}`;
}

/** "steel = बारह mm सरिया, cement = PPC सीमेंट": the item keys report_quote's `rates` uses. */
export function itemKeysSpoken(items: readonly OrderItem[]): string {
  return items
    .map((i) => {
      const what =
        i.material === "tmt_steel"
          ? join([i.diameterMm === undefined ? undefined : `${hindiNumberWords(i.diameterMm)} mm`, "सरिया"], " ")
          : join([i.cementType, "सीमेंट"], " ");
      return `${i.id} = ${what}`;
    })
    .join(", ");
}

const joinHi = (parts: string[]) => (parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} और ${parts[parts.length - 1]}`);

/** "बारह mm सरिया" / "सरिया"; "PPC सीमेंट" / "सीमेंट": how a question names one ordered item. */
function itemNameSpoken(i: OrderItem): string {
  return i.material === "tmt_steel"
    ? join([i.diameterMm === undefined ? undefined : `${hindiNumberWords(i.diameterMm)} mm`, "सरिया"], " ")
    : join([i.cementType, "सीमेंट"], " ");
}

/**
 * R57: the names of these items as the questions say them, each one different. Two items that would sound the same
 * (an 8 Dec live call asked "PPC सीमेंट और PPC सीमेंट बोरी का क्या रेट है?" for UltraTech and Ambuja PPC) get
 * their brand in front ("UltraTech PPC सीमेंट और Ambuja PPC सीमेंट").
 */
function distinctNames(items: readonly OrderItem[]): string[] {
  const base = items.map(itemNameSpoken);
  return items.map((i, k) => (base.filter((b) => b === base[k]).length > 1 && i.brand ? `${i.brand} ${base[k]}` : base[k]));
}

export interface OrderQuestions {
  items_list: string;
  rate_question: string;
  brand_question: string;
  weight_question: string;
}

/**
 * The questions that depend on what was ordered (R35). Only the ordered materials are ever named: a cement-only
 * order gets "PPC सीमेंट बोरी का क्या रेट है?", no steel question, no weighing question.
 */
/**
 * R57: the brand question. A material whose every item names its company in the order is only confirmed ("सीमेंट
 * UltraTech और Ambuja ही होगा न"); an 8 Dec live call asked "सीमेंट कौन सा?" for an order that named both, then
 * asked again after "जो आपने मांगा, दोनों".
 */
function brandQuestion(steel: readonly OrderItem[], cement: readonly OrderItem[]): string {
  const named = (xs: readonly OrderItem[]) => (xs.length > 0 && xs.every((i) => i.brand) ? [...new Set(xs.map((i) => i.brand!))] : null);
  const sb = named(steel);
  const cb = named(cement);
  const steelQ = steel.length === 0 ? undefined : sb ? `सरिया ${joinHi(sb)} का ही होगा न` : "सरिया किस कंपनी का होगा";
  const cementQ = cement.length === 0 ? undefined : cb ? `सीमेंट ${joinHi(cb)} ही होगा न` : steel.length > 0 ? "सीमेंट कौन सा होगा" : "सीमेंट किस कंपनी का होगा";
  return `${[steelQ, cementQ].filter(Boolean).join(", और ")}?`;
}

export function orderQuestions(items: readonly OrderItem[]): OrderQuestions {
  const steel = items.filter((i) => i.material === "tmt_steel");
  const cement = items.filter((i) => i.material === "cement");
  const both = steel.length > 0 && cement.length > 0;
  const steelPart = steel.length > 0 ? `${joinHi(distinctNames(steel))} किलो या टन के हिसाब से` : undefined;
  const cementPart = cement.length > 0 ? `${joinHi(distinctNames(cement))} बोरी का` : undefined;
  return {
    items_list: both ? "सरिया और सीमेंट" : steel.length > 0 ? "सिर्फ़ सरिया" : "सिर्फ़ सीमेंट",
    rate_question: both ? `${steelPart}, और ${cementPart} क्या रेट है?` : `${steelPart ?? cementPart} क्या रेट है?`,
    brand_question: brandQuestion(steel, cement),
    weight_question: steel.length > 0 ? "तौल कांटे की होगी?" : "",
  };
}

/**
 * R57: `credit_question` (only when the contractor asked for credit; empty otherwise, so no agent asks about credit
 * nobody wanted) and `credit_answer`, the agent's reply when the dealer asks how much credit is wanted. Without a
 * credit wish the agent asks for the cash rate and leaves credit to the contractor (it never commits a term).
 * Values carry no "।" (SAFE_VALUE); the prompt ends the sentence.
 */
export function creditLines(i: { creditDaysWanted: number | undefined; contractorName: string }): { credit_question: string; credit_answer: string } {
  const days = i.creditDaysWanted !== undefined && i.creditDaysWanted > 0 ? daysSpoken(i.creditDaysWanted) : undefined;
  return days !== undefined
    ? { credit_question: `${days} उधार पे भी यही रेट रहेगा?`, credit_answer: `जी, ${days} का उधार चाहिए` }
    : { credit_question: "", credit_answer: `जी, अभी कैश का रेट बता दीजिए, उधार की बात ${i.contractorName} जी खुद कर लेंगे` };
}

/**
 * `quote_opening`: what the Quote agent's welcome says after the disclosure sentence, without the closing "?"
 * (the welcome template in CALL_SCRIPT.md adds it). A normal quote call says only why it calls: the site and the
 * materials, and asks whether he can talk (R44, 4 Dec 2026: the whole order in the opening made it 15 seconds
 * long, the dealer talked over it and asked three times what was needed); the agent says the order in its first
 * reply, once he is listening. A follow-up (R28) says only that a few things were left from the last call.
 */
export function quoteOpening(w: { siteAreaHi: string; items: readonly OrderItem[] }, followUp: boolean): string {
  if (followUp) return followUpOpening(w.items);
  const steel = w.items.some((i) => i.material === "tmt_steel");
  const cement = w.items.some((i) => i.material === "cement");
  const materials = steel && cement ? "सरिया और सीमेंट" : steel ? "सरिया" : cement ? "सीमेंट" : "माल";
  return `${w.siteAreaHi} साइट के लिए ${materials} का रेट चाहिए था, अभी दो मिनट बात हो सकती है`;
}

export interface UserDataInput {
  callId: string;
  round: Round;
  city: City;
  /** The verified contractor's name (S1); refused unless it passes normaliseContractorName (R13). */
  contractorName: string;
  /** The site's area in Hindi, from CITY_AREAS (R7). */
  siteAreaHi: string;
  deliverBy: DeliverBy;
  items: readonly OrderItem[];
  creditDaysWanted?: number;
  /** Haggle calls: this dealer's own earlier landed total (paise). */
  theirTotalPaise?: number;
  /** Haggle and match calls: the citable quote being cited (C3, C4). */
  cited?: { totalPaise: number; facts: QuoteFacts; totalSource: "computed" | "stated" };
  /** Confirm calls: the approved quote and its total (paise), relayed only (C5, R9). */
  approved?: { totalPaise: number; facts: QuoteFacts };
  /** His verified number, for when a dealer asks (R21); absent when he turned sharing off in Settings. */
  contractorPhoneE164?: string;
  /** Quote calls only: a follow-up that asks only these gaps of the dealer's earlier quote (R28, lib/followUp.ts). */
  followUp?: { gaps: readonly Gap[] };
}

/**
 * Letters, marks, digits and a little punctuation: "?" ends the R35 questions, "_" is in a second item's key
 * ("steel_2", lib/parse.ts) that report_quote must echo. Nothing that could carry markup or an instruction.
 */
const SAFE_VALUE = /^[\p{L}\p{M}\p{N} ,.\-=:;()₹?_]*$/u;
const MAX_VALUE = 500;

export class UserDataError extends Error {}

/** The call's `user_data`. Throws UserDataError when a value is missing or unsafe: the dial then fails closed. */
export function buildUserData(i: UserDataInput): UserData {
  const name = normaliseContractorName(i.contractorName);
  if (name === null) throw new UserDataError("contractor_name");
  if (!/^[a-z0-9]{8,64}$/.test(i.callId)) throw new UserDataError("molbhav_call_id");
  if (i.siteAreaHi.trim() === "") throw new UserDataError("site_area");
  const wantsCredit = (i.creditDaysWanted ?? 0) > 0;
  const needsCite = i.round === "haggle" || i.round === "match";
  if (i.round === "haggle" && i.cited === undefined) throw new UserDataError("competing_total_spoken");
  if (i.round === "confirm" && i.approved === undefined) throw new UserDataError("final_summary_spoken");
  // A follow-up is a Quote-agent call with something to ask (R28); anything else fails closed.
  const followUp = i.followUp !== undefined;
  if (followUp && (i.round !== "quote" || i.followUp!.gaps.length === 0)) throw new UserDataError("followup_ask");

  const deliverSpoken = DELIVER_BY[i.deliverBy].spokenHi;
  const orderSpoken = spokenOrder([...i.items]);
  const data: UserData = {
    molbhav_call_id: i.callId,
    contractor_name: name,
    site_area: i.siteAreaHi,
    deliver_by: deliverSpoken,
    order_spoken: orderSpoken,
    quote_opening: i.round === "quote" ? quoteOpening({ siteAreaHi: i.siteAreaHi, items: i.items }, followUp) : "",
    is_followup: followUp ? "हाँ" : "",
    followup_ask: followUp ? followUpSpoken(i.followUp!.gaps, i.items, "hi") : "",
    item_keys: itemKeysSpoken(i.items),
    credit_wanted: wantsCredit ? daysSpoken(i.creditDaysWanted!) : "",
    their_total_spoken: i.round === "haggle" && i.theirTotalPaise !== undefined ? hindiRupees(i.theirTotalPaise / 100) : "",
    competing_total_spoken: needsCite && i.cited !== undefined ? hindiRupees(i.cited.totalPaise / 100) : "",
    competing_terms_spoken: needsCite && i.cited !== undefined ? termsSpoken(i.cited.facts, i.items) : "",
    competing_lines_spoken: needsCite && i.cited !== undefined ? linesSpoken(i.cited.facts, i.items, i.cited.totalSource, wantsCredit) : "",
    final_summary_spoken: i.round === "confirm" && i.approved !== undefined ? finalSummarySpoken(i.approved.facts, i.approved.totalPaise, i.items, i.city) : "",
    contractor_phone_spoken: i.contractorPhoneE164 !== undefined ? phoneSpoken(i.contractorPhoneE164) : "",
    ...orderQuestions(i.items),
    ...creditLines({ creditDaysWanted: wantsCredit ? i.creditDaysWanted : undefined, contractorName: name }),
  };
  for (const key of USER_DATA_KEYS) {
    const value = data[key];
    if (value.length > MAX_VALUE || !SAFE_VALUE.test(value)) throw new UserDataError(key);
  }
  return data;
}
