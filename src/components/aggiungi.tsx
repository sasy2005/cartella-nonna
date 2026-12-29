import { useApp, type Vista } from "../lib/app.tsx";
import { NUOVI_ESAMI } from "./esami.tsx";
import { Icona, Segno, Sheet } from "./ui.tsx";

/** Il tasto + in mezzo alla barra: tutto quello che si può aggiungere, da qualsiasi schermata. */
export function SchermataAggiungi() {
  const { sostituisci } = useApp();
  const voci: [string, string, string, string, Vista][] = [
    ["fotocamera", "", "Una ricetta", "Fai la foto: leggo codice, esame e scadenza", { k: "ricetta" }],
    ["impegni", "#0f766e", "Un foglio di prenotazione", "Leggo data, ora, dove andare e istruzioni", { k: "ricetta", stato: "prenotato" }],
    ["goccia", "#d92d20", "Esami del sangue", "Foto o PDF: leggo i valori", { k: "formDocumento", iniziale: { ...NUOVI_ESAMI } }],
    ["documento", "#b45309", "Un referto o un altro documento", "Lo metto in archivio", { k: "formDocumento", iniziale: {} }],
    ["orologio", "#7c3aed", "Una visita senza ricetta", "Per esempio un controllo tra 6 mesi", { k: "formImpegno", iniziale: { stato: "da_prenotare" } }],
    ["farmaci", "#0369a1", "Un farmaco", "Quante pillole prende e quante ce ne sono", { k: "farmaco" }],
  ];
  return (
    <Sheet titolo="Cosa vuoi aggiungere?">
      <div className="voci">
        {voci.map(([icona, colore, t, d, v]) => (
          <button key={t} className="voce" onClick={() => sostituisci(v)}>
            <Segno nome={icona} colore={colore} />
            <span className="testo">
              <b>{t}</b>
              <span className="muted">{d}</span>
            </span>
            <span className="vai">
              <Icona nome="freccia" />
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
