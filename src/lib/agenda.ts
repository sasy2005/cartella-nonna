// Mappa e calendario del telefono per un appuntamento. Senza React: si può testare.
import type { Impegno } from "../../supabase/functions/_shared/tipi.ts";

export function linkMappa(luogo: string): string {
  return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(luogo);
}

const compatta = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");

function dettagli(imp: Pick<Impegno, "preparazione" | "portare">): string {
  return [imp.preparazione && "Prima: " + imp.preparazione, imp.portare && "Portare: " + imp.portare].filter(Boolean).join("\n");
}

type Appuntamento = Pick<Impegno, "id" | "titolo" | "data" | "luogo" | "preparazione" | "portare">;

/** Google Calendar (Android): si apre l'app con l'appuntamento già scritto, durata un'ora. */
export function linkGoogleCalendar(imp: Appuntamento): string {
  const inizio = new Date(imp.data!);
  const fine = new Date(inizio.getTime() + 3600000);
  const q = new URLSearchParams({ action: "TEMPLATE", text: imp.titolo, dates: `${compatta(inizio)}/${compatta(fine)}`, location: imp.luogo, details: dettagli(imp) });
  return "https://calendar.google.com/calendar/render?" + q;
}

/** File .ics (iPhone e computer), con avviso il giorno prima. */
export function fileIcs(imp: Appuntamento, adesso = new Date()): string {
  const t = (s: string) => s.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");
  const inizio = new Date(imp.data!);
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Cartella della Nonna//IT", "BEGIN:VEVENT",
    `UID:${imp.id}@cartella-nonna`, `DTSTAMP:${compatta(adesso)}`, `DTSTART:${compatta(inizio)}`, `DTEND:${compatta(new Date(inizio.getTime() + 3600000))}`,
    `SUMMARY:${t(imp.titolo)}`, `LOCATION:${t(imp.luogo)}`, `DESCRIPTION:${t(dettagli(imp))}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${t(imp.titolo)}`, "TRIGGER:-P1D", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
}
