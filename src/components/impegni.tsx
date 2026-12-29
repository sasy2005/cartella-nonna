import { useState, type ReactNode } from "react";
import { PRIORITA, SPECIALITA, type Documento, type Impegno } from "../../supabase/functions/_shared/tipi.ts";
import { chiamateDi, cosaPortare, ritiroDi, scadenzaDi } from "../../supabase/functions/_shared/avvisi.ts";
import { aggiungiGiorni, aggiungiMesi, diffGiorni, giornoBreve, giornoDi, giornoEsteso, giornoSettimana, oggi, oraDi, relativo } from "../../supabase/functions/_shared/date.ts";
import { inputIso, isoInput, righe, useApp } from "../lib/app.tsx";
import { uuid } from "../lib/backend.ts";
import { fileIcs, linkGoogleCalendar, linkMappa } from "../lib/agenda.ts";
import { Elimina, FileSalvato, Icona, IconaReparto, Modulo, SegnoReparto, Sheet, SpecChip, StatoChip, Testata, Titoletto, Vuoto, coloreSpec, type Campo, type Valori } from "./ui.tsx";

export function nuovoImpegno(p: Partial<Impegno> = {}): Impegno {
  return {
    id: uuid(),
    tipo: "visita",
    titolo: "",
    specialita: "Altro",
    stato: "da_prenotare",
    data: null,
    luogo: "",
    contatto_id: null,
    preparazione: "",
    portare: "",
    per_visita_id: null,
    entro: null,
    giorni_referto: 0,
    referto_ritirato: false,
    nre: "",
    priorita: null,
    data_ricetta: null,
    scadenza_ricetta: null,
    prescrittore: "",
    ricetta_path: null,
    note: "",
    documenti_da_portare: [],
    ...p,
  };
}

const maiuscola = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
const nGiorni = (n: number) => `${n} ${n === 1 ? "giorno" : "giorni"}`;

/** Colonna a destra della riga: il giorno dell'appuntamento, oppure quanti giorni restano per prenotare. */
function Giornata({ imp }: { imp: Impegno }) {
  const { dati } = useApp();
  if (imp.stato === "da_prenotare") {
    const sc = scadenzaDi(imp, dati);
    if (!sc)
      return (
        <span className="giornata">
          <Icona nome="telefono" />
        </span>
      );
    const n = diffGiorni(oggi(), sc.giorno);
    return (
      <span className={"giornata " + (n <= 14 ? "crit" : n <= 30 ? "warn" : "")}>
        <b>{Math.abs(n)}</b>
        <span>{n < 0 ? "di ritardo" : Math.abs(n) === 1 ? "giorno" : "giorni"}</span>
      </span>
    );
  }
  if (!imp.data)
    return (
      <span className="giornata">
        <Icona nome="spunta" />
      </span>
    );
  const d = new Date(giornoDi(imp.data) + "T12:00:00Z");
  return (
    <span className="giornata">
      <b>{d.getUTCDate()}</b>
      <span>{d.toLocaleDateString("it-IT", { month: "short", timeZone: "UTC" })}</span>
    </span>
  );
}

/** La cosa più importante da sapere su questo impegno, in una o due frasi. */
export function StatoRiga({ imp }: { imp: Impegno }) {
  const { dati } = useApp();
  const g = oggi();
  if (imp.stato === "da_prenotare") {
    const sc = scadenzaDi(imp, dati);
    const ch = chiamateDi(imp.id, dati.chiamate);
    const ultima = ch[ch.length - 1];
    return (
      <>
        {sc ? (
          <span>
            Da fare entro il {giornoBreve(sc.giorno, g)}{sc.motivo !== "data limite" && <span className="muted">: {sc.motivo}</span>}
          </span>
        ) : (
          <span className="muted">Nessuna data limite</span>
        )}
        {ultima && (
          <span className="muted">
            {ultima.richiamare_il
              ? `Richiamare ${relativo(g, ultima.richiamare_il)}`
              : `${ch.length === 1 ? "Una chiamata" : `${ch.length} chiamate`}, l'ultima ${relativo(g, giornoDi(ultima.quando))}: ${ultima.esito || "nessun posto"}`}
          </span>
        )}
      </>
    );
  }
  if (imp.stato === "prenotato" && imp.data)
    return (
      <span className="muted">
        {giornoEsteso(giornoDi(imp.data)).split(" ")[0]} alle {oraDi(imp.data)}
        {imp.luogo && `, ${imp.luogo}`}
      </span>
    );
  const rit = ritiroDi(imp);
  if (rit) return <span className={rit <= g ? "t-warn" : "muted"}>{rit <= g ? "Referto pronto, da ritirare" : "Referto pronto dal " + giornoBreve(rit, g)}</span>;
  if (imp.stato === "annullato") return <span className="muted">Annullato</span>;
  return null;
}

export function ImpegnoRiga({ imp }: { imp: Impegno }) {
  const { apri, dati } = useApp();
  const visita = imp.per_visita_id ? dati.impegni.find((v) => v.id === imp.per_visita_id) : null;
  const mancanti = imp.tipo === "visita" && imp.stato !== "fatto" ? dati.impegni.filter((e) => e.per_visita_id === imp.id && e.stato !== "annullato" && e.stato !== "fatto").length : 0;
  return (
    <button className="voce" onClick={() => apri({ k: "impegno", id: imp.id })}>
      <SegnoReparto s={imp.specialita} />
      <span className="testo">
        <b>{imp.titolo || "(senza titolo)"}</b>
        <StatoRiga imp={imp} />
        {visita && !scadenzaDi(imp, dati) && <span className="muted">Serve per: {visita.titolo}</span>}
        {mancanti > 0 && <span className="t-warn">{mancanti === 1 ? "Un esame da fare prima" : `${mancanti} esami da fare prima`}</span>}
      </span>
      <Giornata imp={imp} />
    </button>
  );
}

/* ---------- Scheda Visite ---------- */

export type Filtro = "calendario" | "da_prenotare" | "prenotato" | "ritirare" | "fatto";

const nomeMese = (iso: string) => new Intl.DateTimeFormat("it-IT", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(iso + "-01T12:00:00Z"));

export function SchermataImpegni({ inizio = "da_prenotare" }: { inizio?: Filtro }) {
  const { dati, apri } = useApp();
  const [filtro, setFiltro] = useState<Filtro>(inizio);
  const [spec, setSpec] = useState("Tutte");

  function passa(i: Impegno, f: Filtro) {
    if (f === "calendario") return false;
    if (f === "ritirare") return ritiroDi(i) !== null;
    if (f === "fatto") return i.stato === "fatto" || i.stato === "annullato";
    return i.stato === f;
  }
  const conta = (f: Filtro) => dati.impegni.filter((i) => passa(i, f)).length;
  const lista = dati.impegni.filter((i) => passa(i, filtro) && (spec === "Tutte" || i.specialita === spec));
  if (filtro === "da_prenotare") lista.sort((a, b) => (scadenzaDi(a, dati)?.giorno ?? "9999").localeCompare(scadenzaDi(b, dati)?.giorno ?? "9999"));
  else if (filtro === "fatto") lista.sort((a, b) => (b.data ?? "").localeCompare(a.data ?? ""));
  else lista.sort((a, b) => (a.data ?? "").localeCompare(b.data ?? ""));
  const specUsate = SPECIALITA.filter((s) => dati.impegni.some((i) => i.specialita === s));

  // Appuntamenti e cose fatte: divisi per mese, come in un'agenda
  const gruppi: [string, Impegno[]][] = [];
  for (const i of lista) {
    const k = (filtro === "prenotato" || filtro === "fatto") && i.data ? giornoDi(i.data).slice(0, 7) : "";
    if (gruppi.length && gruppi[gruppi.length - 1][0] === k) gruppi[gruppi.length - 1][1].push(i);
    else gruppi.push([k, [i]]);
  }

  return (
    <>
      <Testata<Filtro>
        titolo="Visite ed esami"
        azione={
          <button className="tondo" aria-label="Rubrica" onClick={() => apri({ k: "rubrica" })}>
            <Icona nome="libretto" />
          </button>
        }
        attiva={filtro}
        scegli={setFiltro}
        linguette={[
          ["da_prenotare", "Da prenotare", conta("da_prenotare")],
          ["prenotato", "In programma", conta("prenotato")],
          ["ritirare", "Referti", conta("ritirare")],
          ["calendario", "Calendario"],
          ["fatto", "Fatti"],
        ]}
      />
      <div className="corpo" style={{ gap: 20 }}>
        {specUsate.length > 1 && (
          <select className="filtro-reparto" aria-label="Reparto" value={spec} onChange={(e) => setSpec(e.target.value)}>
            <option value="Tutte">Tutti i reparti</option>
            {specUsate.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
        {filtro === "calendario" ? (
          <Calendario spec={spec} />
        ) : lista.length ? (
          gruppi.map(([m, xs]) => (
            <section key={m || "tutti"} style={{ gap: 8 }}>
              {m && <h2 className="mese-titolo maiuscola">{nomeMese(m)}</h2>}
              <div className="voci">
                {xs.map((i) => (
                  <ImpegnoRiga key={i.id} imp={i} />
                ))}
              </div>
            </section>
          ))
        ) : (
          <Vuoto>
            {spec !== "Tutte"
              ? "Niente per questo reparto."
              : filtro === "da_prenotare"
                ? "Niente da prenotare. Quando arriva una ricetta, tocca il tasto + e fotografala."
                : filtro === "ritirare"
                  ? "Nessun referto da ritirare."
                  : filtro === "prenotato"
                    ? "Nessun appuntamento. Quando prenoti, lo trovi qui con data e posto."
                    : "Qui restano le visite e gli esami già fatti."}
          </Vuoto>
        )}
        {(filtro === "da_prenotare" || filtro === "prenotato") && (
          <button className="link" style={{ alignSelf: "flex-start" }} onClick={() => apri({ k: "formImpegno", iniziale: { stato: filtro } })}>
            <Icona nome="piu" /> Aggiungi senza ricetta
          </button>
        )}
      </div>
    </>
  );
}

/* ---------- Dettaglio ---------- */

/** Android apre Google Calendar già compilato; iPhone e computer ricevono il file dell'appuntamento. */
function aggiungiAlCalendario(imp: Impegno) {
  if (/Android/i.test(navigator.userAgent)) return void window.open(linkGoogleCalendar(imp), "_blank", "noopener");
  const url = URL.createObjectURL(new Blob([fileIcs(imp)], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "appuntamento.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** La data che conta, in grande, con l'icona del reparto. */
function Eroe({ imp, quando, children }: { imp: Impegno; quando: string; children: ReactNode }) {
  return (
    <div className="eroe">
      <div className="sopra">
        <div className="testi">
          <span className="quando">{quando}</span>
          {children}
        </div>
        <IconaReparto s={imp.specialita} />
      </div>
    </div>
  );
}

export function DettaglioImpegno({ id }: { id: string }) {
  const { dati, apri, salva, elimina, chiudi, backend } = useApp();
  const imp = dati.impegni.find((i) => i.id === id);
  if (!imp)
    return (
      <Sheet titolo="Non c'è più">
        <p>Questa visita è stata eliminata.</p>
      </Sheet>
    );
  const g = oggi();
  const visita = imp.per_visita_id ? dati.impegni.find((v) => v.id === imp.per_visita_id) : null;
  const esami = dati.impegni.filter((e) => e.per_visita_id === imp.id);
  const storico = chiamateDi(imp.id, dati.chiamate);
  const contatto = dati.contatti.find((c) => c.id === imp.contatto_id);
  const docs = dati.documenti.filter((d) => d.impegno_id === imp.id);
  const prep = righe(imp.preparazione);
  const port = cosaPortare(imp, dati);
  const rit = ritiroDi(imp);
  const sc = imp.stato === "da_prenotare" ? scadenzaDi(imp, dati) : null;
  const nomeC = (cid: string | null) => dati.contatti.find((c) => c.id === cid)?.nome;
  const modifica = () => apri({ k: "formImpegno", iniziale: imp, titolo: "Modifica" });

  return (
    <Sheet
      titolo={imp.titolo || "(senza titolo)"}
      sopra={
        <div className="row">
          <SpecChip s={imp.specialita} />
          <StatoChip s={imp.stato} />
        </div>
      }
    >
      <div className="stack" style={{ gap: 8 }}>
        {imp.stato === "prenotato" && imp.data ? (
          <Eroe imp={imp} quando={`${maiuscola(giornoEsteso(giornoDi(imp.data)))} alle ${oraDi(imp.data)}`}>
            <span>{[relativo(g, giornoDi(imp.data)), imp.luogo].filter(Boolean).join(", ").replace(/^./, (x) => x.toUpperCase())}</span>
          </Eroe>
        ) : sc ? (
          <Eroe imp={imp} quando={`Entro il ${giornoBreve(sc.giorno, g)}`}>
            <span>
              {diffGiorni(g, sc.giorno) < 0 ? `In ritardo di ${nGiorni(-diffGiorni(g, sc.giorno))}` : `Restano ${nGiorni(diffGiorni(g, sc.giorno))}`}{sc.motivo !== "data limite" && `: ${sc.motivo}`}
            </span>
          </Eroe>
        ) : (
          <>
            {imp.data && <span>Fatto il {giornoBreve(giornoDi(imp.data), g)}{imp.luogo && `, ${imp.luogo}`}</span>}
            <StatoRiga imp={imp} />
          </>
        )}
        {contatto && contatto.nome !== imp.luogo && <span className="muted">Presso: {contatto.nome}</span>}
        {visita && (
          <button className="link" onClick={() => apri({ k: "impegno", id: visita.id })}>
            Serve per: {visita.titolo}
          </button>
        )}
      </div>

      {/* Azioni principali in base allo stato */}
      {imp.stato === "da_prenotare" && (
        <div className="stack" style={{ gap: 8 }}>
          <button className="primary big" onClick={() => apri({ k: "chiamata", id: imp.id })}>
            <Icona nome="telefono" /> Sto chiamando per prenotare
          </button>
          <div className="row">
            <button className="grow" onClick={() => apri({ k: "prenotato", impegnoId: imp.id, contattoId: null })}>
              Ho già prenotato
            </button>
            <button className="grow" onClick={() => apri({ k: "esito", impegnoId: imp.id, contattoId: null })}>
              Segna una chiamata
            </button>
          </div>
        </div>
      )}
      {imp.stato === "prenotato" && (
        <div className="stack" style={{ gap: 10 }}>
          <div className="azioni">
            {imp.luogo && (
              <a className="btn" href={linkMappa(imp.luogo)} target="_blank" rel="noreferrer">
                <Icona nome="mappa" /> Strada
              </a>
            )}
            {imp.data && (
              <button onClick={() => aggiungiAlCalendario(imp)}>
                <Icona nome="impegni" /> Calendario
              </button>
            )}
            {contatto?.telefono && (
              <a className="btn" href={"tel:" + contatto.telefono.replace(/[^\d+]/g, "")}>
                <Icona nome="telefono" /> Chiama
              </a>
            )}
            {!docs.some((d) => d.tipo === "Prenotazione") && (
              <button onClick={() => apri({ k: "foglio", id: imp.id })}>
                <Icona nome="fotocamera" /> Foto del foglio
              </button>
            )}
          </div>
          <button className="primary big" onClick={() => apri({ k: "fatto", impegnoId: imp.id })}>
            <Icona nome="fatto" /> {imp.tipo === "visita" ? "Visita fatta" : "Esame fatto"}
          </button>
        </div>
      )}
      {rit && (
        <button
          className="primary big"
          onClick={async () => {
            await salva("impegni", { ...imp, referto_ritirato: true });
            apri({ k: "formDocumento", iniziale: { titolo: "Referto " + imp.titolo.toLowerCase(), tipo: "Referto", specialita: imp.specialita, impegno_id: imp.id } });
          }}
        >
          Ho ritirato il referto: aggiungi la foto
        </button>
      )}
      {imp.stato === "fatto" && imp.tipo === "visita" && (
        <button className="big" onClick={() => apri({ k: "prossimo", visitaId: imp.id })}>
          Programma il prossimo controllo
        </button>
      )}

      {prep.length > 0 && imp.stato !== "fatto" && (
        <div className="alert">
          <Titoletto icona="attenzione" tono="warn">Prima {imp.tipo === "visita" ? "della visita" : "dell'esame"}</Titoletto>
          <ul className="check">{prep.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      )}
      {(imp.tipo === "visita" || port.length > 0) && imp.stato !== "fatto" && (
        <div className="card">
          <Titoletto icona="borsa">Da portare</Titoletto>
          {port.length ? (
            <div className="stack" style={{ gap: 4 }}>
              {port.map((x, i) => (
                <div key={i} className="row" style={{ flexWrap: "nowrap", minHeight: 36 }}>
                  {x.documento_id ? (
                    <button className="link grow" onClick={() => apri({ k: "documento", id: x.documento_id! })}>
                      {x.testo}
                    </button>
                  ) : (
                    <span className="grow">{x.testo}</span>
                  )}
                  {x.fonte !== "nota" && <span className={x.pronto ? "t-ok" : "t-crit"}>{x.pronto ? "in archivio" : "manca"}</span>}
                </div>
              ))}
            </div>
          ) : (
            <span className="muted">Se ti hanno chiesto di portare qualcosa, scrivilo qui: te lo ricordo prima della visita.</span>
          )}
          <div className="row">
            <button className="grow mini" onClick={() => apri({ k: "portare", id: imp.id })}>
              Scegli dall'archivio
            </button>
            <button className="grow mini" onClick={modifica}>
              Scrivi cosa portare
            </button>
          </div>
        </div>
      )}

      {imp.tipo === "visita" && (imp.stato !== "fatto" || esami.length > 0) && (
        <div className="card">
          <div className="row between">
            <Titoletto icona="provetta" tono="ok">Esami da fare prima</Titoletto>
            <button
              className="link"
              onClick={() => apri({ k: "formImpegno", titolo: "Esame richiesto", iniziale: { tipo: "esame", per_visita_id: imp.id, specialita: "Laboratorio analisi" } })}
            >
              <Icona nome="piu" /> Esame
            </button>
          </div>
          {esami.length ? (
            esami.map((e) => (
              <button key={e.id} className="link" style={{ color: "inherit", width: "100%", fontWeight: 400 }} onClick={() => apri({ k: "impegno", id: e.id })}>
                <span className="grow">{e.titolo}</span>
                <StatoChip s={e.stato} />
              </button>
            ))
          ) : (
            <span className="muted">Se lo specialista vuole degli esami, aggiungili qui: calcolo io entro quando farli.</span>
          )}
          {imp.stato !== "fatto" && (
            <button className="link" onClick={() => apri({ k: "ricetta", perVisitaId: imp.id })}>
              Fotografa una ricetta per questa visita
            </button>
          )}
        </div>
      )}

      {storico.length > 0 && (
        <div className="card">
          <Titoletto icona="telefono">Chiamate</Titoletto>
          <div className="timeline">
            {storico
              .slice()
              .reverse()
              .map((c) => (
                <div key={c.id}>
                  <b className="maiuscola">{relativo(g, giornoDi(c.quando))}</b>
                  {nomeC(c.contatto_id) && ` (${nomeC(c.contatto_id)})`}: {c.esito || "nessun posto"}
                  {c.richiamare_il && <span className="muted">. Richiamare il {giornoBreve(c.richiamare_il, g)}</span>}
                </div>
              ))}
          </div>
        </div>
      )}

      {(imp.nre || imp.priorita || imp.data_ricetta || imp.ricetta_path) && (
        <div className="card">
          <Titoletto icona="ricetta">Ricetta</Titoletto>
          {imp.nre && <span>Codice (NRE): <b>{imp.nre}</b></span>}
          {imp.priorita && <span>Priorità {imp.priorita}. {PRIORITA[imp.priorita]}</span>}
          {imp.data_ricetta && <span>Fatta il {giornoBreve(imp.data_ricetta, g)}{imp.prescrittore && ` da ${imp.prescrittore}`}</span>}
          {imp.scadenza_ricetta && <span>Scade il {giornoBreve(imp.scadenza_ricetta, g)}</span>}
          {imp.ricetta_path && <FileSalvato path={imp.ricetta_path} alt="Foto della ricetta" />}
        </div>
      )}

      {docs.length > 0 && (
        <div className="card">
          <Titoletto icona="documento" tono="warn">Documenti</Titoletto>
          {docs.map((d) => (
            <button key={d.id} className="link" onClick={() => apri({ k: "documento", id: d.id })}>
              <Icona nome="documento" /> {d.titolo}
            </button>
          ))}
        </div>
      )}
      {imp.note && (
        <div className="card">
          <Titoletto icona="nota">Note</Titoletto>
          <span style={{ whiteSpace: "pre-wrap" }}>{imp.note}</span>
        </div>
      )}

      <div className="row">
        <button className="grow" onClick={modifica}>
          Modifica
        </button>
        <Elimina
          className="grow"
          testo="Elimina"
          onElimina={async () => {
            if (imp.ricetta_path) await backend.eliminaFile(imp.ricetta_path).catch(() => {});
            await elimina("impegni", imp.id);
            chiudi();
          }}
        />
      </div>
    </Sheet>
  );
}

/* ---------- Modulo ---------- */

export function FormImpegno({
  iniziale,
  titolo,
  documento,
  altreDate = [],
}: {
  iniziale: Partial<Impegno>;
  titolo?: string;
  documento?: Partial<Documento>;
  altreDate?: string[];
}) {
  const { dati, salva, chiudi, toast, sostituisci, pila } = useApp();
  const [imp] = useState(() => nuovoImpegno(iniziale));
  /** Altre date con le stesse informazioni (es. un lavaggio ogni 3 mesi): diventano appuntamenti separati. */
  const [altre, setAltre] = useState<string[]>(() => altreDate.map((d) => isoInput(d)));
  const esistente = dati.impegni.some((i) => i.id === imp.id);
  const g = oggi();
  const visite = dati.impegni.filter((v) => v.tipo === "visita" && v.stato !== "fatto" && v.stato !== "annullato" && v.id !== imp.id);

  const C: Record<string, Campo> = {
    tipo: { k: "tipo", l: "È una", tipo: "select", opzioni: [["visita", "Visita"], ["esame", "Esame (sangue, ecografia, …)"]] },
    titolo: { k: "titolo", l: "Cosa", hint: "Es: Visita cardiologica, Ecografia addome" },
    specialita: { k: "specialita", l: "Reparto", tipo: "select", opzioni: SPECIALITA.map((x) => [x, x]) },
    stato: {
      k: "stato",
      l: "Stato",
      tipo: "select",
      opzioni: [
        ["da_prenotare", "Da prenotare"],
        ["prenotato", "Prenotato"],
        ["fatto", "Fatto"],
        ["annullato", "Annullato"],
      ],
    },
    data: { k: "data", l: "Data e ora", tipo: "datetime-local" },
    dataFatto: { k: "data", l: "Quando è stata fatta", tipo: "datetime-local", hint: "Anche solo il giorno, se non ricordi l'ora" },
    luogo: { k: "luogo", l: "Dove", hint: "Ospedale, padiglione, piano, ambulatorio" },
    per_visita_id: { k: "per_visita_id", l: "Serve per la visita", tipo: "select", hint: "Se i risultati vanno portati a una visita", opzioni: [["", "— nessuna"], ...visite.map((v) => [v.id, v.titolo + (v.data ? " (" + giornoBreve(giornoDi(v.data), g) + ")" : "")] as [string, string])] },
    giorni_referto: { k: "giorni_referto", l: "Dopo quanti giorni è pronto il referto", tipo: "number", hint: "0 se lo danno subito", rapidi: [{ l: "Subito", v: "0" }, { l: "3 giorni", v: "3" }, { l: "1 settimana", v: "7" }, { l: "2 settimane", v: "14" }] },
    entro: { k: "entro", l: "Da fare entro", tipo: "date", hint: "Se c'è una data limite (es. controllo tra 6 mesi)", rapidi: [{ l: "1 mese", v: aggiungiMesi(g, 1) }, { l: "3 mesi", v: aggiungiMesi(g, 3) }, { l: "6 mesi", v: aggiungiMesi(g, 6) }, { l: "1 anno", v: aggiungiMesi(g, 12) }] },
    preparazione: { k: "preparazione", l: "Istruzioni prima", tipo: "textarea", hint: "Una per riga. Es: Digiuno dalla mezzanotte" },
    portare: { k: "portare", l: "Cosa portare", tipo: "textarea", hint: "Solo le richieste particolari, una per riga (tessera, impegnativa e documentazione precedente non servono: le porti sempre)" },
    nre: { k: "nre", l: "Codice ricetta (NRE)", hint: "In alto sulla ricetta, sotto il codice a barre" },
    priorita: { k: "priorita", l: "Priorità sulla ricetta", tipo: "select", opzioni: [["", "—"], ...(Object.entries(PRIORITA) as [string, string][]).map(([k, v]) => [k, `${k}: ${v}`] as [string, string])] },
    data_ricetta: { k: "data_ricetta", l: "Data della ricetta", tipo: "date" },
    scadenza_ricetta: { k: "scadenza_ricetta", l: "La ricetta scade il", tipo: "date", hint: "Se non lo sai, chiedi al medico o al CUP" },
    prescrittore: { k: "prescrittore", l: "Chi l'ha prescritta" },
    note: { k: "note", l: "Note", tipo: "textarea" },
  };

  /** Solo i campi che servono per quello stato: gli altri restano salvati ma nascosti. */
  const campi = (v: Valori): Campo[] => {
    const esame = v.tipo === "esame";
    const lista: (string | false)[] =
      v.stato === "prenotato"
        ? ["tipo", "titolo", "specialita", "stato", "data", "luogo", "preparazione", "portare", esame && "per_visita_id", esame && "giorni_referto", "note"]
        : v.stato === "fatto"
          ? ["tipo", "titolo", "specialita", "stato", "dataFatto", "luogo", esame && "giorni_referto", "note"]
          : v.stato === "annullato"
            ? ["titolo", "stato", "note"]
            : [
                "tipo", "titolo", "specialita", "stato", esame && "per_visita_id", esame && "giorni_referto",
                // con una ricetta basta la sua scadenza; "entro" serve solo per i controlli senza ricetta
                !v.nre && !v.scadenza_ricetta && !v.data_ricetta && "entro",
                "nre", "priorita", "data_ricetta", "scadenza_ricetta", "prescrittore", "portare", "note",
              ];
    return lista.filter((x): x is string => Boolean(x)).map((k) => C[k]);
  };

  const iniz: Valori = {
    ...Object.fromEntries(Object.entries(imp).map(([k, v]) => [k, v === null ? "" : typeof v === "boolean" ? v : String(v)])),
    data: isoInput(imp.data),
  };

  const salvaV = async (v: Valori) => {
    const s = (k: string) => String(v[k] ?? "").trim();
    const nuovo: Impegno = {
      ...imp,
      tipo: s("tipo") as Impegno["tipo"],
      titolo: s("titolo"),
      specialita: s("specialita"),
      stato: s("stato") as Impegno["stato"],
      data: inputIso(s("data")),
      luogo: s("luogo"),
      per_visita_id: s("per_visita_id") || null,
      giorni_referto: Number(s("giorni_referto")) || 0,
      entro: s("entro") || null,
      preparazione: s("preparazione"),
      portare: s("portare"),
      nre: s("nre"),
      priorita: (s("priorita") || null) as Impegno["priorita"],
      data_ricetta: s("data_ricetta") || null,
      scadenza_ricetta: s("scadenza_ricetta") || null,
      prescrittore: s("prescrittore"),
      note: s("note"),
    };
    if (!nuovo.titolo) return toast("Scrivi almeno cosa c'è da fare");
    if (nuovo.stato === "prenotato" && !nuovo.data) return toast("Inserisci data e ora della prenotazione");
    const extra = nuovo.stato === "prenotato" ? altre.map((x) => inputIso(x)).filter((x): x is string => Boolean(x) && x !== nuovo.data) : [];
    await salva("impegni", nuovo);
    for (const d of extra)
      await salva("impegni", {
        ...nuovo,
        id: uuid(),
        data: d,
        documenti_da_portare: [],
        note: [nuovo.note, `Stesso foglio di prenotazione dell'appuntamento del ${giornoBreve(giornoDi(nuovo.data!))}`].filter(Boolean).join("\n"),
      });
    const prima = dati.impegni.find((i) => i.id === nuovo.id);
    if (prima?.stato === "da_prenotare" && nuovo.stato === "prenotato" && nuovo.data)
      await salva("chiamate", { id: uuid(), impegno_id: nuovo.id, contatto_id: null, quando: new Date().toISOString(), esito: `Prenotato per il ${giornoBreve(giornoDi(nuovo.data))} alle ${oraDi(nuovo.data)}`, richiamare_il: null });
    // la foto del foglio di prenotazione va in archivio, collegata alla visita
    if (documento?.file_path)
      await salva("documenti", {
        id: uuid(), tipo: "Prenotazione", data: oggi(), note: "", file_tipo: "image/jpeg", ...documento,
        titolo: "Foglio di prenotazione – " + nuovo.titolo,
        specialita: nuovo.specialita, impegno_id: nuovo.id,
      } as Documento);
    toast(extra.length ? `Salvati ${extra.length + 1} appuntamenti` : "Salvato");
    chiudi(pila[pila.length - 2]?.k === "chiamata" ? 2 : 1);
  };

  return (
    <Sheet titolo={titolo ?? (esistente ? "Modifica" : "Nuova visita o esame")}>
      {documento?.file_path && <p className="small chip blocco ok">Foto del foglio di prenotazione: verrà salvata con la visita</p>}
      {esistente && imp.stato === "prenotato" && !documento && (
        <button className="mini" onClick={() => sostituisci({ k: "foglio", id: imp.id })}>
          Compila dal foglio di prenotazione (foto)
        </button>
      )}
      {(imp.stato === "prenotato" || altre.length > 0) && (
        <div className="card">
          <span className="eyebrow">{altre.length ? `Altre ${altre.length} date sullo stesso foglio` : "Ci sono altre date?"}</span>
          <span className="small muted">
            {altre.length
              ? "Per ognuna creo un appuntamento uguale (stesso posto e istruzioni). Togli quelle sbagliate."
              : "Se la stessa prestazione è prenotata più volte (es. ogni 3 mesi), aggiungi qui le altre date."}
          </span>
          {altre.map((d, i) => (
            <div key={i} className="row" style={{ flexWrap: "nowrap" }}>
              <input
                type="datetime-local"
                aria-label={`Data ${i + 2}`}
                value={d}
                onChange={(e) => setAltre((a) => a.map((x, j) => (j === i ? e.target.value : x)))}
                style={{ flex: 1, minWidth: 0 }}
              />
              <button className="ghost mini" aria-label="Togli questa data" onClick={() => setAltre((a) => a.filter((_, j) => j !== i))}>
                <Icona nome="chiudi" />
              </button>
            </div>
          ))}
          <button className="mini" onClick={() => setAltre((a) => [...a, ""])}>
            Aggiungi un'altra data
          </button>
        </div>
      )}
      <Modulo campi={campi} iniziali={iniz} onSalva={salvaV} />
    </Sheet>
  );
}

/* ---------- Scegli dall'archivio cosa portare ---------- */

export function SceltaDaPortare({ id }: { id: string }) {
  const { dati, salva, chiudi, toast } = useApp();
  const imp = dati.impegni.find((i) => i.id === id);
  const [scelti, setScelti] = useState<string[]>(imp?.documenti_da_portare ?? []);
  const [tutti, setTutti] = useState(false);
  if (!imp) return null;
  const docs = dati.documenti
    .filter((d) => tutti || d.specialita === imp.specialita || d.tipo === "Esami" || d.specialita === "Laboratorio analisi" || scelti.includes(d.id))
    .sort((a, b) => b.data.localeCompare(a.data));
  return (
    <Sheet titolo="Cosa portare dall'archivio">
      <p className="small muted">Spunta i referti da portare a: {imp.titolo}. Te li ricordo nel promemoria e li ritrovi nella scheda della visita.</p>
      <div className="card">
        {docs.length ? (
          docs.map((d) => (
            <label key={d.id} className="check-label">
              <input type="checkbox" checked={scelti.includes(d.id)} onChange={(e) => setScelti((s) => (e.target.checked ? [...s, d.id] : s.filter((x) => x !== d.id)))} />
              <span>
                {d.titolo} <span className="hint">({d.specialita}, {giornoBreve(d.data)})</span>
              </span>
            </label>
          ))
        ) : (
          <span className="muted">Nessun documento in archivio{tutti ? "" : " per questo reparto"}.</span>
        )}
      </div>
      {!tutti && (
        <button className="ghost" onClick={() => setTutti(true)}>
          Mostra tutto l'archivio
        </button>
      )}
      <button
        className="primary big"
        onClick={async () => {
          await salva("impegni", { ...imp, documenti_da_portare: scelti });
          toast("Salvato");
          chiudi();
        }}
      >
        Salva
      </button>
    </Sheet>
  );
}

/* ---------- Calendario del mese ---------- */

export function Calendario({ spec = "Tutte", compatto = false }: { spec?: string; compatto?: boolean }) {
  const { dati } = useApp();
  const g = oggi();
  const [mese, setMese] = useState(g.slice(0, 7));
  const [scelto, setScelto] = useState<string | null>(compatto ? null : g);
  const appuntamenti = dati.impegni.filter((i) => i.data && i.stato !== "annullato" && (spec === "Tutte" || i.specialita === spec));
  const perGiorno = new Map<string, Impegno[]>();
  for (const i of appuntamenti) {
    const k = giornoDi(i.data!);
    perGiorno.set(k, [...(perGiorno.get(k) ?? []), i]);
  }
  const primo = mese + "-01";
  const inizio = aggiungiGiorni(primo, 1 - giornoSettimana(primo));
  const giorni = Array.from({ length: 42 }, (_, i) => aggiungiGiorni(inizio, i));
  const settimane = giorni[35].slice(0, 7) === mese ? 6 : 5;
  const titolo = new Intl.DateTimeFormat("it-IT", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(primo + "T12:00:00Z"));
  const delGiorno = scelto ? (perGiorno.get(scelto) ?? []).sort((a, b) => a.data!.localeCompare(b.data!)) : [];
  const nelMese = appuntamenti.filter((i) => giornoDi(i.data!).startsWith(mese) && i.stato === "prenotato").length;
  const cambia = (n: number) => {
    setMese(aggiungiMesi(primo, n).slice(0, 7));
    setScelto(null);
  };
  return (
    <section>
      <div className="cal-testa">
        <button className="tondo" onClick={() => cambia(-1)} aria-label="Mese precedente">
          <Icona nome="indietro" />
        </button>
        <div style={{ textAlign: "center" }} aria-live="polite">
          <h2 className="maiuscola">{titolo}</h2>
          <div className="small muted">
            {nelMese === 0 ? "nessun appuntamento" : nelMese === 1 ? "un appuntamento" : `${nelMese} appuntamenti`}
          </div>
        </div>
        <button className="tondo" onClick={() => cambia(1)} aria-label="Mese successivo">
          <Icona nome="freccia" />
        </button>
      </div>
      <div className="mese">
        {["lun", "mar", "mer", "gio", "ven", "sab", "dom"].map((d) => (
          <span key={d} className="gs">
            {d}
          </span>
        ))}
        {giorni.slice(0, settimane * 7).map((d) => {
          const imp = perGiorno.get(d) ?? [];
          return (
            <button
              key={d}
              className={"giorno" + (d.slice(0, 7) !== mese ? " fuori" : "") + (d === g ? " oggi" : "") + (imp.length ? " con-visite" : "")}
              aria-pressed={scelto === d}
              aria-label={`${giornoEsteso(d)}${imp.length ? `, ${imp.length} appuntamenti` : ""}`}
              onClick={() => setScelto(compatto && scelto === d ? null : d)}
            >
              <span>{Number(d.slice(8))}</span>
              <span className="punti">
                {imp.slice(0, 3).map((i) => (
                  <i key={i.id} style={coloreSpec(i.specialita)} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      {scelto && (
        <>
          <h3 className="maiuscola">{giornoEsteso(scelto)}</h3>
          {delGiorno.length ? (
            <div className="voci">
              {delGiorno.map((i) => (
                <ImpegnoRiga key={i.id} imp={i} />
              ))}
            </div>
          ) : (
            <p className="muted">Nessun appuntamento in questo giorno.</p>
          )}
        </>
      )}
    </section>
  );
}
