import { useEffect, useRef, useState } from "react";
import { SPECIALITA, TIPO_ESAMI_SANGUE, type Documento, type Valore } from "../../supabase/functions/_shared/tipi.ts";
import { giornoBreve, oggi } from "../../supabase/functions/_shared/date.ts";
import { blobBase64, comprimiImmagine, useApp } from "../lib/app.tsx";
import { uuid } from "../lib/backend.ts";
import { confronta, esamiDelSangue } from "../lib/esami.ts";
import { ElencoValori, UltimiEsami } from "./esami.tsx";
import { Elimina, FileSalvato, Icona, Miniatura, Modulo, Segno, Sheet, SpecChip, Testata, Vuoto, type Campo, type Valori } from "./ui.tsx";

export const TIPI_DOC = ["Referto", TIPO_ESAMI_SANGUE, "Esami", "Prenotazione", "Ricetta", "Piano terapeutico", "Lettera di dimissione", "Certificato", "Altro"];

type Parte = "documenti" | "esami";

export function SchermataArchivio() {
  const { dati, apri } = useApp();
  const [parte, setParte] = useState<Parte>("documenti");
  const [spec, setSpec] = useState("Tutte");
  const [cerca, setCerca] = useState("");
  const g = oggi();
  const q = cerca.trim().toLowerCase();
  const lista = dati.documenti
    .filter((d) => (spec === "Tutte" || d.specialita === spec) && (!q || (d.titolo + " " + d.specialita + " " + d.note + " " + d.tipo + " " + (d.valori ?? []).map((v) => v.nome).join(" ")).toLowerCase().includes(q)))
    .sort((a, b) => b.data.localeCompare(a.data));
  const usate = SPECIALITA.filter((s) => dati.documenti.some((d) => d.specialita === s));
  const anni = [...new Set(lista.map((d) => d.data.slice(0, 4)))];
  const sangue = esamiDelSangue(dati.documenti)[0];
  const fuori = (sangue?.valori ?? []).filter((v) => v.fuori).length;
  return (
    <>
      <Testata<Parte>
        titolo="Archivio"
        attiva={parte}
        scegli={setParte}
        linguette={[
          ["documenti", "Documenti", dati.documenti.length],
          ["esami", "Esami del sangue"],
        ]}
      />
      <div className="corpo" style={{ gap: 24 }}>
        {parte === "esami" ? (
          <UltimiEsami />
        ) : (
          <>
            {!q && spec === "Tutte" && (
              <button className="voce" onClick={() => setParte("esami")}>
                <Segno nome="goccia" tono={fuori ? "crit" : "ok"} />
                <span className="testo">
                <b>{sangue ? `Ultimi esami del sangue: ${giornoBreve(sangue.data, g)}` : "Esami del sangue"}</b>
                <span className="muted">
                  {!sangue ? "Carica foto o PDF: leggo io i valori" : fuori ? `${fuori} valori fuori norma. Tocca per vederli` : sangue.valori?.length ? "Tutto nella norma" : "Tocca per vederli"}
                </span>
                </span>
                <span className="vai">
                  <Icona nome="freccia" />
                </span>
              </button>
            )}
            {dati.documenti.length > 0 && (
              <div className="stack" style={{ gap: 10 }}>
                <div className="cerca">
                  <Icona nome="cerca" />
                  <input type="search" aria-label="Cerca un documento" value={cerca} onChange={(e) => setCerca(e.target.value)} placeholder="Cerca: ecografia, glicata…" />
                </div>
                {usate.length > 1 && (
                  <select className="filtro-reparto" aria-label="Reparto" value={spec} onChange={(e) => setSpec(e.target.value)}>
                    <option value="Tutte">Tutti i reparti</option>
                    {usate.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                )}
              </div>
            )}
            {anni.map((anno) => (
              <section key={anno} style={{ gap: 8 }}>
                <h2 className="mese-titolo">{anno}</h2>
                <div className="voci">
                  {lista
                    .filter((d) => d.data.startsWith(anno))
                    .map((d) => (
                      <button key={d.id} className="voce" onClick={() => apri({ k: "documento", id: d.id })}>
                        <span className="thumb">
                          <Miniatura path={d.file_path} tipo={d.file_tipo} />
                        </span>
                        <span className="testo">
                          <b>{d.titolo}</b>
                          <span className="muted">
                            {d.tipo !== d.titolo && `${d.tipo}, `}
                            {giornoBreve(d.data, g)}
                          </span>
                          <span className="row" style={{ gap: 6 }}>
                            <SpecChip s={d.specialita} />
                          </span>
                        </span>
                        <span className="vai">
                          <Icona nome="freccia" />
                        </span>
                      </button>
                    ))}
                </div>
              </section>
            ))}
            {!lista.length && <Vuoto>{q || spec !== "Tutte" ? "Non trovo documenti così. Prova con un'altra parola o togli il reparto." : "Ancora nessun documento. Fotografa un referto o carica un PDF: lo ritrovi qui."}</Vuoto>}
            <button className="big" onClick={() => apri({ k: "formDocumento", iniziale: { specialita: spec !== "Tutte" ? spec : "Medicina generale" } })}>
              <Icona nome="piu" /> Aggiungi un documento
            </button>
          </>
        )}
      </div>
    </>
  );
}

/** Chiede all'AI i valori degli esami (foto o PDF già salvati). */
async function leggiValori(backend: ReturnType<typeof useApp>["backend"], path: string, tipo: string) {
  const r = await fetch(await backend.urlFile(path));
  const blob = await r.blob();
  return backend.leggiEsami(await blobBase64(blob), tipo.includes("pdf") ? "application/pdf" : "image/jpeg");
}

export function DettaglioDocumento({ id }: { id: string }) {
  const { dati, apri, elimina, chiudi, backend, salva, toast } = useApp();
  const [leggo, setLeggo] = useState(false);
  const d = dati.documenti.find((x) => x.id === id);
  if (!d) return null;
  const imp = d.impegno_id ? dati.impegni.find((i) => i.id === d.impegno_id) : null;
  const esami = d.tipo === TIPO_ESAMI_SANGUE;
  const precedenti = esamiDelSangue(dati.documenti).filter((x) => x.data < d.data);
  return (
    <Sheet titolo={d.titolo} sopra={<div className="row"><SpecChip s={d.specialita} /><span className="muted">{giornoBreve(d.data)}</span></div>}>
      {esami && (d.valori?.length ?? 0) > 0 && (
        <div className="card">
          <h3>{d.valori!.length} valori</h3>
          <ElencoValori righe={confronta(d, precedenti)} tutte />
        </div>
      )}
      {esami && d.file_path && backend.modalita === "cloud" && (
        <button
          disabled={leggo}
          onClick={async () => {
            setLeggo(true);
            try {
              const l = await leggiValori(backend, d.file_path!, d.file_tipo);
              await salva("documenti", { ...d, valori: l.valori, data: /^\d{4}-\d{2}-\d{2}$/.test(l.data_prelievo) ? l.data_prelievo : d.data });
              toast(`Letti ${l.valori.length} valori`);
            } catch (e) {
              toast("Non riesco a leggerli: " + (e as Error).message);
            } finally {
              setLeggo(false);
            }
          }}
        >
          {leggo ? "Leggo i valori…" : d.valori?.length ? "Rileggi i valori" : "Leggi i valori"}
        </button>
      )}
      {d.file_path ? <FileSalvato path={d.file_path} tipo={d.file_tipo} alt={d.titolo} /> : <Vuoto>Nessuna foto o PDF.</Vuoto>}
      {d.note && <div className="card" style={{ whiteSpace: "pre-wrap" }}>{d.note}</div>}
      {imp && (
        <button className="link" onClick={() => apri({ k: "impegno", id: imp.id })}>
          Fa parte di: {imp.titolo}
        </button>
      )}
      <div className="row">
        <button className="grow" onClick={() => apri({ k: "formDocumento", iniziale: { ...d } })}>
          Modifica
        </button>
        <Elimina
          className="grow"
          testo="Elimina"
          onElimina={async () => {
            if (d.file_path) await backend.eliminaFile(d.file_path).catch(() => {});
            await elimina("documenti", d.id);
            chiudi();
          }}
        />
      </div>
    </Sheet>
  );
}

export function FormDocumento({ iniziale, file: fileCondiviso }: { iniziale: Partial<Documento>; file?: File }) {
  const { dati, salva, chiudi, backend, toast } = useApp();
  const g = oggi();
  const [doc] = useState<Documento>(() => ({ id: uuid(), titolo: "", tipo: "Referto", specialita: "Medicina generale", data: g, note: "", file_path: null, file_tipo: "", impegno_id: null, valori: [], ...iniziale }));
  const [file, setFile] = useState<{ path: string; tipo: string } | null>(doc.file_path ? { path: doc.file_path, tipo: doc.file_tipo } : null);
  const [carico, setCarico] = useState(false);
  const [leggo, setLeggo] = useState(false);
  const [valori, setValori] = useState<Valore[]>(doc.valori ?? []);
  // i valori del modulo: si aggiornano quando l'AI legge data e laboratorio
  const [modulo, setModulo] = useState<{ v: Valori; n: number }>({ v: { titolo: doc.titolo, tipo: doc.tipo, specialita: doc.specialita, data: doc.data, note: doc.note }, n: 0 });
  const tipoAttuale = useRef(doc.tipo);
  const foto = useRef<HTMLInputElement>(null);
  const altro = useRef<HTMLInputElement>(null);
  const esistente = dati.documenti.some((x) => x.id === doc.id);

  async function leggiEsami(path: string, tipo: string, attuali: Valori) {
    if (backend.modalita !== "cloud") return;
    setLeggo(true);
    try {
      const l = await leggiValori(backend, path, tipo);
      setValori(l.valori);
      const data = /^\d{4}-\d{2}-\d{2}$/.test(l.data_prelievo) ? l.data_prelievo : String(attuali.data);
      const note = [String(attuali.note ?? ""), l.laboratorio && `Laboratorio: ${l.laboratorio}`, l.note_lettura && `Da controllare: ${l.note_lettura}`].filter(Boolean).join("\n");
      setModulo((m) => ({ v: { ...attuali, data, note, tipo: TIPO_ESAMI_SANGUE, specialita: "Laboratorio analisi" }, n: m.n + 1 }));
      const fuori = l.valori.filter((x) => x.fuori).length;
      toast(l.valori.length ? `Letti ${l.valori.length} valori${fuori ? `, ${fuori} fuori norma` : ""}` : "Non trovo valori in questo documento");
    } catch (e) {
      toast("Non riesco a leggere i valori: " + (e as Error).message);
    } finally {
      setLeggo(false);
    }
  }

  async function scegli(f?: File) {
    if (!f) return;
    setCarico(true);
    try {
      let caricato: { path: string; tipo: string };
      if (f.type === "application/pdf") caricato = { path: await backend.caricaFile(f, "pdf"), tipo: "application/pdf" };
      else caricato = { path: await backend.caricaFile(await comprimiImmagine(f), "jpg"), tipo: "image/jpeg" };
      setFile(caricato);
      if (fileCondiviso && f === fileCondiviso && f.name) {
        const nome = f.name.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim();
        if (nome && !modulo.v.titolo) setModulo((m) => ({ v: { ...m.v, titolo: nome }, n: m.n + 1 }));
      }
      if (tipoAttuale.current === TIPO_ESAMI_SANGUE) await leggiEsami(caricato.path, caricato.tipo, modulo.v);
    } catch (e) {
      toast("Caricamento non riuscito: " + (e as Error).message);
    } finally {
      setCarico(false);
    }
  }

  // file arrivato da "Condividi" (Android): si carica subito
  useEffect(() => {
    if (fileCondiviso) scegli(fileCondiviso);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const campi = (v: Valori): Campo[] => {
    tipoAttuale.current = String(v.tipo);
    const esami = v.tipo === TIPO_ESAMI_SANGUE;
    return [
      { k: "tipo", l: "Tipo", tipo: "select", opzioni: TIPI_DOC.map((t) => [t, t]) },
      { k: "titolo", l: "Titolo", hint: esami ? "Es: Esami del sangue" : "Es: Referto ecografia addome" },
      { k: "specialita", l: "Reparto", tipo: "select", opzioni: SPECIALITA.map((s) => [s, s]) },
      { k: "data", l: esami ? "Data del prelievo" : "Data", tipo: "date" },
      { k: "note", l: "Cosa dice in breve", tipo: "textarea", hint: esami ? "I valori li leggo io dal referto" : "Valori importanti, cosa ha detto il medico" },
    ];
  };

  return (
    <Sheet titolo={esistente ? "Modifica documento" : doc.tipo === TIPO_ESAMI_SANGUE ? "Nuovi esami del sangue" : "Nuovo documento"}>
      <input ref={foto} type="file" accept="image/*" capture="environment" hidden onChange={(e) => scegli(e.target.files?.[0])} />
      <input ref={altro} type="file" accept="image/*,application/pdf" hidden onChange={(e) => scegli(e.target.files?.[0])} />
      {carico && !leggo ? (
        <div className="row">
          <div className="spinner" /> Carico…
        </div>
      ) : file ? (
        <div className="stack">
          <FileSalvato path={file.path} tipo={file.tipo} alt="Anteprima" />
          <button type="button" className="ghost" onClick={() => altro.current?.click()}>
            Cambia file
          </button>
        </div>
      ) : (
        <div className="row">
          <button type="button" className="primary grow" onClick={() => foto.current?.click()}>
            Scatta una foto
          </button>
          <button type="button" className="grow" onClick={() => altro.current?.click()}>
            Scegli foto o PDF
          </button>
        </div>
      )}
      {leggo && (
        <div className="row">
          <div className="spinner" /> Leggo i valori degli esami…
        </div>
      )}
      {valori.length > 0 && (
        <div className="card">
          <h3>
            {valori.length} valori letti{valori.some((x) => x.fuori) ? `, ${valori.filter((x) => x.fuori).length} fuori norma` : ""}
          </h3>
          <ElencoValori righe={valori.map((x) => ({ ...x, andamento: "" as const }))} />
          <span className="small muted">Controlla che corrispondano al foglio.</span>
        </div>
      )}
      {file && !leggo && tipoAttuale.current === TIPO_ESAMI_SANGUE && valori.length === 0 && backend.modalita === "cloud" && (
        <button type="button" onClick={() => leggiEsami(file.path, file.tipo, modulo.v)}>
          Leggi i valori
        </button>
      )}
      <Modulo
        key={modulo.n}
        campi={campi}
        iniziali={modulo.v}
        onSalva={async (v) => {
          if (carico || leggo) return toast("Aspetta che finisca");
          await salva("documenti", {
            ...doc,
            titolo: String(v.titolo).trim() || String(v.tipo),
            tipo: String(v.tipo),
            specialita: String(v.specialita),
            data: String(v.data) || g,
            note: String(v.note).trim(),
            file_path: file?.path ?? null,
            file_tipo: file?.tipo ?? "",
            valori: String(v.tipo) === TIPO_ESAMI_SANGUE ? valori : doc.valori ?? [],
          });
          toast("Documento salvato");
          chiudi();
        }}
      />
    </Sheet>
  );
}
