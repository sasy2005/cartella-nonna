// Esami del sangue: confronto con quelli precedenti. Senza React: si può testare.
import { TIPO_ESAMI_SANGUE, type Documento, type Valore } from "../../supabase/functions/_shared/tipi.ts";

/** Nome confrontabile: minuscolo, senza accenti, spazi e simboli superflui. */
export function chiave(nome: string): string {
  return nome
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** "7,4" → 7.4; "< 0,5" → 0.5; "negativo" → null */
export function numero(v: string): number | null {
  const m = v.replace(/\s/g, "").replace(",", ".").match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

export function esamiDelSangue(documenti: Documento[]): Documento[] {
  return documenti.filter((d) => d.tipo === TIPO_ESAMI_SANGUE).sort((a, b) => b.data.localeCompare(a.data));
}

export interface Riga extends Valore {
  prima?: string;
  andamento: "su" | "giu" | "uguale" | "";
}

/** I valori dell'ultimo esame, con il confronto con l'esame precedente che li conteneva. */
export function confronta(ultimo: Documento, precedenti: Documento[]): Riga[] {
  return (ultimo.valori ?? []).map((v) => {
    const k = chiave(v.nome);
    const prec = precedenti.map((d) => (d.valori ?? []).find((x) => chiave(x.nome) === k)).find(Boolean);
    const a = numero(v.valore);
    const b = prec ? numero(prec.valore) : null;
    const andamento: Riga["andamento"] = a === null || b === null ? "" : a > b ? "su" : a < b ? "giu" : "uguale";
    return { ...v, prima: prec?.valore, andamento };
  });
}

/** "4,0 - 6,0" → {min:4,max:6}; "> 60" → {min:60}; "< 200" → {max:200}; altro → null */
export function intervallo(rif: string): { min?: number; max?: number } | null {
  const t = rif.replace(/,/g, ".").trim();
  const n = (t.match(/\d+(\.\d+)?/g) ?? []).map(Number);
  if (!n.length) return null;
  if (/^(>|≥|da\b|superiore|maggiore)/i.test(t) && n.length === 1) return { min: n[0] };
  if (/^(<|≤|fino|inferiore|minore)/i.test(t) && n.length === 1) return { max: n[0] };
  return n.length === 2 && n[0] < n[1] ? { min: n[0], max: n[1] } : null;
}

/** Dove disegnare il valore e la zona normale su una barra da 0 a 100. */
export function barra(valore: string, rif: string): { punto: number; da: number; a: number } | null {
  const v = numero(valore);
  const i = intervallo(rif);
  if (v === null || !i) return null;
  let lo: number, hi: number;
  if (i.min !== undefined && i.max !== undefined) {
    const amp = i.max - i.min;
    lo = i.min - amp;
    hi = i.max + amp;
  } else if (i.min !== undefined) {
    lo = 0;
    hi = i.min * 2;
  } else {
    lo = 0;
    hi = i.max! * 1.6;
  }
  if (hi <= lo) return null;
  const p = (x: number) => Math.min(100, Math.max(0, ((x - lo) / (hi - lo)) * 100));
  return { punto: Math.min(98, Math.max(2, p(v))), da: i.min !== undefined ? p(i.min) : 0, a: i.max !== undefined ? p(i.max) : 100 };
}

export interface Misura {
  data: string;
  testo: string;
  valore: number;
  riferimento: string;
  unita: string;
  fuori: Valore["fuori"];
}

/** Tutte le volte che un valore è stato misurato, dalla più vecchia alla più recente. */
export function storico(documenti: Documento[], nome: string): Misura[] {
  const k = chiave(nome);
  return esamiDelSangue(documenti)
    .flatMap((d) => {
      const v = (d.valori ?? []).find((x) => chiave(x.nome) === k);
      const n = v ? numero(v.valore) : null;
      return v && n !== null ? [{ data: d.data, testo: v.valore, valore: n, riferimento: v.riferimento, unita: v.unita, fuori: v.fuori }] : [];
    })
    .reverse();
}
