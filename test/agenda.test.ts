import { test } from "node:test";
import assert from "node:assert/strict";
import { fileIcs, linkGoogleCalendar, linkMappa } from "../src/lib/agenda.ts";
import { barra, intervallo, storico } from "../src/lib/esami.ts";

const imp = { id: "x", titolo: "Visita, controllo", data: "2027-01-22T12:40:00.000Z", luogo: "Niguarda; Blocco Sud", preparazione: "Digiuno\nNiente caffè", portare: "" };

test("calendario: orari, caratteri speciali, avviso il giorno prima", () => {
  const f = fileIcs(imp, new Date("2026-12-29T10:00:00Z"));
  assert.match(f, /DTSTART:20270122T124000Z\r\nDTEND:20270122T134000Z/);
  assert.match(f, /SUMMARY:Visita\\, controllo/);
  assert.match(f, /LOCATION:Niguarda\\; Blocco Sud/);
  assert.match(f, /DESCRIPTION:Prima: Digiuno\\nNiente caffè/);
  assert.match(f, /TRIGGER:-P1D/);
  assert.equal(new URL(linkGoogleCalendar(imp)).searchParams.get("dates"), "20270122T124000Z/20270122T134000Z");
  assert.equal(new URL(linkMappa("Piazza Duomo, 1")).searchParams.get("query"), "Piazza Duomo, 1");
});

test("esami: intervalli e barra", () => {
  assert.deepEqual(intervallo("4,0 - 6,0"), { min: 4, max: 6 });
  assert.deepEqual(intervallo("> 60"), { min: 60 });
  assert.deepEqual(intervallo("< 200"), { max: 200 });
  assert.equal(intervallo("assente"), null);
  const b = barra("7,4", "4,0 - 6,0")!;
  assert.ok(b.punto > b.a, "un valore alto sta a destra della zona normale");
  assert.ok(barra("44", "> 60")!.punto < barra("44", "> 60")!.da);
  assert.equal(barra("negativo", "negativo"), null);
});

test("esami: storico dal più vecchio al più recente", () => {
  const d = (data: string, v: string) => ({ id: data, titolo: "", tipo: "Esami del sangue", specialita: "", data, note: "", file_path: null, file_tipo: "", impegno_id: null, valori: [{ nome: "Glicata", valore: v, unita: "%", riferimento: "4 - 6", fuori: "alto" as const }] });
  assert.deepEqual(storico([d("2026-07-01", "7,4"), d("2026-11-01", "7,1"), d("2026-03-01", "7,8")], "GLICATA").map((m) => m.valore), [7.8, 7.4, 7.1]);
});
