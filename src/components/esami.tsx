import { useState } from "react";
import { TIPO_ESAMI_SANGUE, type Documento } from "../../supabase/functions/_shared/tipi.ts";
import { giornoBreve, giornoEsteso } from "../../supabase/functions/_shared/date.ts";
import { useApp } from "../lib/app.tsx";
import { barra, confronta, esamiDelSangue, intervallo, storico, type Misura, type Riga } from "../lib/esami.ts";
import { Icona, Sheet } from "./ui.tsx";

export const NUOVI_ESAMI: Partial<Documento> = { tipo: TIPO_ESAMI_SANGUE, titolo: TIPO_ESAMI_SANGUE, specialita: "Laboratorio analisi" };

/** Barra con la zona normale in verde e il punto dove cade il valore. */
function Scala({ r }: { r: { valore: string; riferimento: string; fuori: string } }) {
  const b = barra(r.valore, r.riferimento);
  if (!b) return null;
  return (
    <span className={"scala" + (r.fuori ? " fuori" : "")} aria-hidden="true">
      <i style={{ left: b.da + "%", width: b.a - b.da + "%" }} />
      <u style={{ left: b.punto + "%" }} />
    </span>
  );
}

function ValoreRiga({ r }: { r: Riga }) {
  const { apri } = useApp();
  const verso = r.andamento === "su" ? "salito" : r.andamento === "giu" ? "sceso" : r.andamento === "uguale" ? "uguale" : "";
  return (
    <button type="button" className="valore" onClick={() => apri({ k: "valore", nome: r.nome })}>
      <b>{r.nome}</b>
      <span className="n">
        {r.valore} <small>{r.unita}</small>
      </span>
      <span className="sotto">
        {r.fuori ? <span className="t-crit">{r.fuori === "alto" ? "Alto" : "Basso"}</span> : r.riferimento ? "Nella norma" : ""}
        {r.riferimento && `, normale ${r.riferimento}`}
      </span>
      <span className="sotto dx">{r.prima && verso && (verso === "uguale" ? `come prima` : `${verso}, era ${r.prima}`)}</span>
      <Scala r={r} />
    </button>
  );
}

/** Prima i valori fuori norma, poi gli altri (chiusi, se sono tanti). */
export function ElencoValori({ righe, tutte = false }: { righe: Riga[]; tutte?: boolean }) {
  const fuori = righe.filter((r) => r.fuori);
  const dentro = righe.filter((r) => !r.fuori);
  const [aperta, setAperta] = useState(tutte || fuori.length === 0);
  return (
    <div className="gruppo">
      {fuori.map((r, i) => (
        <ValoreRiga key={"f" + i} r={r} />
      ))}
      {aperta && dentro.map((r, i) => <ValoreRiga key={"d" + i} r={r} />)}
      {!aperta && dentro.length > 0 && (
        <button type="button" className="link" style={{ width: "100%", minHeight: 52 }} onClick={() => setAperta(true)}>
          {dentro.length === 1 ? "Mostra anche quello nella norma" : `Mostra anche i ${dentro.length} nella norma`}
        </button>
      )}
    </div>
  );
}

/** Linguetta "Esami del sangue" dell'Archivio. */
export function UltimiEsami() {
  const { dati, apri } = useApp();
  const tutti = esamiDelSangue(dati.documenti);
  const ultimo = tutti[0];
  const nuovo = () => apri({ k: "formDocumento", iniziale: { ...NUOVI_ESAMI } });
  if (!ultimo)
    return (
      <section>
        <h2>Ancora nessun esame</h2>
        <p className="muted">Carica la foto o il PDF: leggo i valori, ti segno quelli fuori norma e la prossima volta ti dico se sono saliti o scesi.</p>
        <button className="primary big" onClick={nuovo}>
          <Icona nome="piu" /> Aggiungi gli esami
        </button>
      </section>
    );
  const righe = confronta(ultimo, tutti.slice(1));
  const fuori = righe.filter((r) => r.fuori).length;
  return (
    <>
      <section>
        <div className="titolo">
          <h2 className="maiuscola">{giornoEsteso(ultimo.data)}</h2>
          {righe.length > 0 && (
            <p>
              {fuori ? (
                <>
                  <span className="t-crit">{fuori} fuori norma</span> su {righe.length} valori letti
                </>
              ) : (
                <span className="t-ok">Tutti i {righe.length} valori letti sono nella norma</span>
              )}
            </p>
          )}
        </div>
        {righe.length ? <ElencoValori righe={righe} /> : <p className="muted">Valori non ancora letti: apri il referto e premi “Leggi i valori”.</p>}
        <div className="row">
          <button className="grow" onClick={() => apri({ k: "documento", id: ultimo.id })}>
            Apri il referto
          </button>
          <button className="grow primary" onClick={nuovo}>
            Nuovi esami
          </button>
        </div>
      </section>
      {tutti.length > 1 && (
        <section>
          <h2>Esami precedenti</h2>
          <div className="gruppo">
          {tutti.slice(1).map((d) => (
            <button key={d.id} className="vai-link" onClick={() => apri({ k: "documento", id: d.id })}>
              <span className="maiuscola">{giornoEsteso(d.data)}</span>
              <Icona nome="freccia" />
            </button>
          ))}
          </div>
        </section>
      )}
    </>
  );
}

const it = (n: number) => n.toLocaleString("it-IT", { maximumFractionDigits: 2 });

/** Un solo valore nel tempo: linea del tema, fascia verde = normale. Tocca un punto per leggerlo. */
function Grafico({ misure }: { misure: Misura[] }) {
  const [scelto, setScelto] = useState(misure.length - 1);
  const L = 340, H = 190, sx = 14, dx = 14, su = 34, giu = 30;
  const rif = intervallo(misure[misure.length - 1].riferimento);
  const valori = misure.map((m) => m.valore);
  const estremi = [...valori, ...(rif ? [rif.min, rif.max].filter((x): x is number => x !== undefined) : [])];
  let lo = Math.min(...estremi), hi = Math.max(...estremi);
  const m = (hi - lo || Math.abs(hi) || 1) * 0.15;
  lo -= m;
  hi += m;
  const t = misure.map((x) => new Date(x.data + "T12:00:00Z").getTime());
  const t0 = t[0], t1 = t[t.length - 1];
  const X = (i: number) => (t1 === t0 ? L / 2 : sx + 14 + ((t[i] - t0) / (t1 - t0)) * (L - sx - dx - 28));
  const Y = (v: number) => su + (1 - (v - lo) / (hi - lo)) * (H - su - giu);
  const alto = rif?.max !== undefined ? Y(rif.max) : su;
  const basso = rif?.min !== undefined ? Y(rif.min) : H - giu;
  return (
    <svg className="grafico" viewBox={`0 0 ${L} ${H}`} role="img" aria-label={`Andamento: ${misure.map((q) => `${giornoBreve(q.data)} ${q.testo}`).join(", ")}`}>
      {rif && (
        <>
          <rect x="0" y={alto} width={L} height={Math.max(2, basso - alto)} rx="6" fill="var(--ok-soft)" />
          <text x="8" y={Math.min(basso - 7, H - giu - 7)} style={{ fill: "var(--ok)" }}>
            Normale
          </text>
        </>
      )}
      <polyline points={misure.map((q, i) => `${X(i)},${Y(q.valore)}`).join(" ")} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
      {misure.map((q, i) => (
        <g key={i} onClick={() => setScelto(i)} onPointerEnter={() => setScelto(i)} style={{ cursor: "pointer" }}>
          <circle cx={X(i)} cy={Y(q.valore)} r="22" fill="transparent" />
          <circle cx={X(i)} cy={Y(q.valore)} r={i === scelto ? 7 : 5} fill="var(--accent)" stroke="var(--carta)" strokeWidth="2" />
        </g>
      ))}
      {/* si scrivono solo il primo, l'ultimo e quello toccato: gli altri si leggono nella tabella */}
      {misure.map((q, i) => {
        const vicino = i !== scelto && Math.abs(X(i) - X(scelto)) < 62;
        if ((i !== 0 && i !== misure.length - 1 && i !== scelto) || vicino) return null;
        const x = X(i);
        const lato = x < 50 ? "start" : x > L - 50 ? "end" : "middle";
        return (
          <g key={"t" + i}>
            <text className={i === scelto ? "forte" : ""} x={x} y={Math.max(16, Y(q.valore) - 14)} textAnchor={lato}>
              {q.testo}
            </text>
            <text x={x} y={H - 9} textAnchor={lato}>
              {giornoBreve(q.data)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function DettaglioValore({ nome }: { nome: string }) {
  const { dati } = useApp();
  const misure = storico(dati.documenti, nome);
  const ultima = misure[misure.length - 1];
  const prima = misure[misure.length - 2];
  const diff = ultima && prima ? ultima.valore - prima.valore : 0;
  return (
    <Sheet titolo={nome}>
      {!ultima ? (
        <p className="muted">Questo valore non è un numero: lo trovi scritto nel referto.</p>
      ) : (
        <>
          <p>
            {ultima.fuori ? <span className="t-crit">{ultima.fuori === "alto" ? "Alto" : "Basso"}</span> : ultima.riferimento ? <span className="t-ok">Nella norma</span> : null}
            {ultima.riferimento && ` (normale: ${ultima.riferimento} ${ultima.unita})`}
            {prima && (diff === 0 ? ". Uguale alla volta prima." : `. ${diff > 0 ? "Salito" : "Sceso"} di ${it(Math.abs(diff))} rispetto a prima.`)}
          </p>
          {misure.length > 1 ? <div className="card"><Grafico misure={misure} /></div> : <p className="muted">C'è una sola misura. Con i prossimi esami vedrai qui se sale o scende.</p>}
          <div className="gruppo"><table className="misure">
            <thead>
              <tr>
                <th>Data</th>
                <th>Valore</th>
              </tr>
            </thead>
            <tbody>
              {[...misure].reverse().map((q, i) => (
                <tr key={i}>
                  <td>{giornoBreve(q.data)}</td>
                  <td>
                    <b className={q.fuori ? "t-crit" : ""}>{q.testo}</b> {q.unita} {q.fuori && `(${q.fuori})`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
          <p className="muted small">Cosa significa per la nonna lo dice il medico: qui vedi solo l'andamento.</p>
        </>
      )}
    </Sheet>
  );
}
