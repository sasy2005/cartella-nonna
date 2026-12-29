import { calcolaAvvisi, cosaPortare, scadenzaDi, type Avviso, type Categoria } from "../../supabase/functions/_shared/avvisi.ts";
import { giornoDi, giornoEsteso, oggi, oraDi, relativo } from "../../supabase/functions/_shared/date.ts";
import { righe, useApp } from "../lib/app.tsx";
import { Calendario, ImpegnoRiga } from "./impegni.tsx";
import { Icona } from "./ui.tsx";

const ICONA_CATEGORIA: Record<Categoria, string> = {
  visita: "impegni",
  prenotare: "rubrica",
  richiamare: "ripeti",
  ritiro: "documento",
  ricetta: "documento",
  farmaco: "farmaci",
};

function saluto(): string {
  const h = new Date().getHours();
  return h < 13 ? "Buongiorno" : h < 18 ? "Buon pomeriggio" : "Buonasera";
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function SchermataOggi() {
  const { dati, apri, backend, offline } = useApp();
  const g = oggi();
  const futuri = dati.impegni
    .filter((i) => i.stato === "prenotato" && i.data && giornoDi(i.data) >= g)
    .sort((a, b) => a.data!.localeCompare(b.data!));
  // Il primo appuntamento è scritto grande in alto: non si ripete nell'elenco delle cose da fare.
  const primo = futuri[0];
  const prossimi = futuri.slice(1, 4);
  const avvisi = calcolaAvvisi(dati, g).filter((a) => !(a.categoria === "visita" && a.impegno_id === primo?.id));
  const senzaScadenza = dati.impegni.filter((i) => i.stato === "da_prenotare" && !scadenzaDi(i, dati));
  const manca = primo ? cosaPortare(primo, dati).filter((p) => !p.pronto) : [];

  const tocca = (a: Avviso) => {
    if (a.impegno_id) apri({ k: a.categoria === "richiamare" || a.categoria === "prenotare" ? "chiamata" : "impegno", id: a.impegno_id });
    else if (a.farmaco_id) apri({ k: "messaggioMedico", ids: [a.farmaco_id] });
  };

  return (
    <>
      <header className="testata" style={{ paddingBottom: 24 }}>
        <div className="riga">
          <div>
            <h1 style={{ fontSize: "1.15rem", letterSpacing: 0 }}>{saluto()}</h1>
            <span className="muted">Oggi è {giornoEsteso(g)}</span>
          </div>
          <button className="tondo" onClick={() => apri({ k: "impostazioni" })} aria-label="Impostazioni">
            <Icona nome="ingranaggio" />
          </button>
        </div>
        {offline && (
          <div className="banner-offline" role="status">
            <b>Senza internet.</b> Vedi i dati salvati sul telefono ({new Date(offline).toLocaleString("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}). Le modifiche non vengono salvate finché non torna la rete.
          </div>
        )}
        {primo ? (
          <button className="prossimo" onClick={() => apri({ k: "impegno", id: primo.id })}>
            <span className="quando">
              <span className="evid">
                {cap(relativo(g, giornoDi(primo.data!)))} alle {oraDi(primo.data!)}
              </span>
            </span>
            <span className="cosa">{primo.titolo}</span>
            {primo.luogo && <span>{primo.luogo}</span>}
            {righe(primo.preparazione).length > 0 && <span>{righe(primo.preparazione).join(". ")}</span>}
            {manca.length > 0 && <span className="manca">Manca ancora: {manca.map((m) => m.testo.replace(/^Risultati: /, "")).join(", ")}</span>}
            <span className="apri">
              Apri la visita <Icona nome="freccia" />
            </span>
          </button>
        ) : (
          <div className="prossimo">
            <span className="cosa">Nessun appuntamento in programma</span>
          </div>
        )}
      </header>

      <div className="foglio-pagina">
        <button className="primary big" onClick={() => apri({ k: "ricetta" })}>
          <Icona nome="fotocamera" /> Fotografa una ricetta
        </button>

        <section>
          <h2>{avvisi.length ? `${avvisi.length} ${avvisi.length === 1 ? "cosa" : "cose"} da fare` : "Niente da fare oggi"}</h2>
          {avvisi.length ? (
            <div className="voci">
              {avvisi.map((a) => (
                <button key={a.id} className={"voce " + a.livello} onClick={() => tocca(a)}>
                  <span className="segno">
                    <Icona nome={ICONA_CATEGORIA[a.categoria]} />
                  </span>
                  <span className="testo">
                    <b>{a.titolo}</b>
                    {a.dettaglio.slice(0, 3).map((d) => (
                      <span className="muted" key={d}>{d}</span>
                    ))}
                  </span>
                  <span className="vai">
                    <Icona nome="freccia" />
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="muted">Quando c'è una scadenza, un farmaco che finisce o un referto pronto, lo trovi qui.</p>
          )}
          {senzaScadenza.length > 0 && (
            <p className="nota">
              {senzaScadenza.length === 1 ? "Una cosa da prenotare non ha" : `${senzaScadenza.length} cose da prenotare non hanno`} una data limite. Aprile da Visite e scrivi entro quando vanno fatte: te le ricordo.
            </p>
          )}
        </section>

        {prossimi.length > 0 && (
          <section>
            <h2>Appuntamenti dopo</h2>
            <div className="voci">
              {prossimi.map((i) => (
                <ImpegnoRiga key={i.id} imp={i} />
              ))}
            </div>
          </section>
        )}

        <Calendario compatto />

        {backend.modalita === "demo" && <p className="nota">Modalità prova: i dati sono inventati e restano solo su questo telefono.</p>}
      </div>
    </>
  );
}
