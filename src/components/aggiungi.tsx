import { useApp, type Vista } from "../lib/app.tsx";
import { NUOVI_ESAMI } from "./esami.tsx";
import { Icona, Sheet } from "./ui.tsx";

/** Il tasto + in mezzo alla barra: tutto quello che si può aggiungere, da qualsiasi schermata. */
export function SchermataAggiungi() {
  const { sostituisci } = useApp();
  const voci: [string, string, string, Vista][] = [
    ["fotocamera", "Una ricetta", "Fai la foto: leggo codice, esame e scadenza", { k: "ricetta" }],
    ["impegni", "Un foglio di prenotazione", "Leggo data, ora, dove andare e istruzioni", { k: "ricetta", stato: "prenotato" }],
    ["goccia", "Esami del sangue", "Foto o PDF: leggo i valori", { k: "formDocumento", iniziale: { ...NUOVI_ESAMI } }],
    ["documento", "Un referto o un altro documento", "Lo metto in archivio", { k: "formDocumento", iniziale: {} }],
    ["spunta", "Una visita senza ricetta", "Per esempio un controllo tra 6 mesi", { k: "formImpegno", iniziale: { stato: "da_prenotare" } }],
    ["farmaci", "Un farmaco", "Quante pillole prende e quante ce ne sono", { k: "farmaco" }],
  ];
  return (
    <Sheet titolo="Cosa vuoi aggiungere?">
      <div className="voci scelte">
        {voci.map(([icona, t, d, v]) => (
          <button key={t} className="voce" onClick={() => sostituisci(v)}>
            <span className="segno">
              <Icona nome={icona} />
            </span>
            <span className="testo">
              <b>{t}</b>
              <span className="muted">{d}</span>
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
