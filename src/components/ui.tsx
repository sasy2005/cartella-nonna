import { useEffect, useRef, useState, type ReactNode } from "react";
import { COLORE_SPECIALITA, type Impegno } from "../../supabase/functions/_shared/tipi.ts";
import { useApp } from "../lib/app.tsx";

/** C'è un modulo con modifiche non salvate? Serve a non perderle toccando fuori per sbaglio. */
let daSalvare = false;

export function Sheet({ titolo, children, sopra }: { titolo: string; children: ReactNode; sopra?: ReactNode }) {
  const { chiudi, toast } = useApp();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prima = document.activeElement as HTMLElement | null;
    if (!ref.current?.contains(prima)) ref.current?.focus({ preventScroll: true });
    return () => prima?.focus?.({ preventScroll: true });
  }, []);
  const fuori = () => (daSalvare ? toast("Hai scritto qualcosa: premi Salva, oppure la X per uscire") : chiudi());
  return (
    <div className="scrim" onClick={(e) => e.target === e.currentTarget && fuori()} onKeyDown={(e) => e.key === "Escape" && fuori()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={titolo} tabIndex={-1} ref={ref}>
        <div className="sheet-testa">
          <div className="grow">
            <h2>{titolo}</h2>
            {sopra}
          </div>
          <button className="tondo" onClick={() => chiudi()} aria-label="Chiudi">
            <Icona nome="chiudi" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Testata sulla cartellina: titolo, un'azione a destra e, se servono, le linguette. */
export function Testata<T extends string>({
  titolo,
  azione,
  linguette,
  attiva,
  scegli,
}: {
  titolo: string;
  azione?: ReactNode;
  linguette?: [T, string, number?][];
  attiva?: T;
  scegli?: (t: T) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (el && ref.current) ref.current.scrollLeft = el.offsetLeft - (ref.current.clientWidth - el.offsetWidth) / 2;
  }, [attiva]);
  return (
    <header className={"testata" + (linguette ? " con-linguette" : "")}>
      <div className="riga">
        <h1>{titolo}</h1>
        {azione}
      </div>
      {linguette && (
        <div className="linguette" ref={ref}>
          {linguette.map(([k, l, n]) => (
            <button key={k} aria-pressed={attiva === k} onClick={() => scegli?.(k)}>
              {l} {n ? <b>{n}</b> : null}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}

export function coloreSpec(s: string) {
  return { ["--c" as string]: COLORE_SPECIALITA[s] ?? COLORE_SPECIALITA.Altro };
}

/** Pulsante "Elimina" con conferma: il secondo tocco elimina davvero. */
export function Elimina({ testo, onElimina, className = "" }: { testo: string; onElimina: () => void | Promise<void>; className?: string }) {
  const [conferma, setConferma] = useState(false);
  return (
    <button type="button" className={"danger " + className} onClick={() => (conferma ? onElimina() : setConferma(true))} onBlur={() => setConferma(false)}>
      {conferma ? "Sì, elimina" : testo}
    </button>
  );
}

export function SpecChip({ s }: { s: string }) {
  return (
    <span className="chip">
      <span className="dot" style={coloreSpec(s)} />
      {s}
    </span>
  );
}

const STATO: Record<Impegno["stato"], [string, string]> = {
  da_prenotare: ["Da prenotare", "warn"],
  prenotato: ["Prenotato", "acc"],
  fatto: ["Fatto", "ok"],
  annullato: ["Annullato", ""],
};
export function StatoChip({ s }: { s: Impegno["stato"] }) {
  return <span className={"chip " + STATO[s][1]}>{STATO[s][0]}</span>;
}

export function TipoChip({ t }: { t: Impegno["tipo"] }) {
  return <span className="chip">{t === "visita" ? "Visita" : "Esame"}</span>;
}

export function Vuoto({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

/* ---------- Moduli ---------- */

export type Campo =
  | { k: string; l: string; tipo?: "text" | "tel" | "email" | "url" | "number" | "date" | "datetime-local"; hint?: string; rapidi?: { l: string; v: string }[] }
  | { k: string; l: string; tipo: "textarea"; hint?: string }
  | { k: string; l: string; tipo: "select"; opzioni: [string, string][]; hint?: string }
  | { k: string; l: string; tipo: "check"; hint?: string };

export type Valori = Record<string, string | boolean>;

export function Modulo({
  campi: campiDa,
  iniziali,
  onSalva,
  etichetta = "Salva",
  extra,
}: {
  /** I campi, oppure una funzione che li sceglie in base ai valori attuali (es. secondo lo stato). */
  campi: Campo[] | ((v: Valori) => Campo[]);
  iniziali: Valori;
  onSalva: (v: Valori) => void | Promise<void>;
  etichetta?: string;
  extra?: ReactNode;
}) {
  const [v, setV] = useState<Valori>(iniziali);
  const [salvo, setSalvo] = useState(false);
  const campi = typeof campiDa === "function" ? campiDa(v) : campiDa;
  const set = (k: string, x: string | boolean) => {
    daSalvare = true;
    setV((o) => ({ ...o, [k]: x }));
  };
  useEffect(() => () => void (daSalvare = false), []);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setSalvo(true);
        try {
          await onSalva(v);
        } finally {
          setSalvo(false);
        }
      }}
    >
      {campi.map((c) => {
        const id = "f-" + c.k;
        if (c.tipo === "check")
          return (
            <label key={c.k} className="check-label" htmlFor={id}>
              <input id={id} type="checkbox" checked={Boolean(v[c.k])} onChange={(e) => set(c.k, e.target.checked)} />
              <span>
                {c.l}
                {c.hint && <span className="hint"> ({c.hint})</span>}
              </span>
            </label>
          );
        return (
          <label key={c.k} htmlFor={id}>
            {c.l}
            {c.hint && <span className="hint">{c.hint}</span>}
            {c.tipo === "textarea" ? (
              <textarea id={id} value={String(v[c.k] ?? "")} onChange={(e) => set(c.k, e.target.value)} />
            ) : c.tipo === "select" ? (
              <select id={id} value={String(v[c.k] ?? "")} onChange={(e) => set(c.k, e.target.value)}>
                {c.opzioni.map(([val, lab]) => (
                  <option key={val} value={val}>
                    {lab}
                  </option>
                ))}
              </select>
            ) : (
              <>
                <input
                  id={id}
                  type={c.tipo ?? "text"}
                  inputMode={c.tipo === "number" ? "decimal" : undefined}
                  value={String(v[c.k] ?? "")}
                  onChange={(e) => set(c.k, e.target.value)}
                />
                {"rapidi" in c && c.rapidi && (
                  <span className="quick">
                    {c.rapidi.map((r) => (
                      <button type="button" key={r.l} onClick={() => set(c.k, r.v)} aria-pressed={v[c.k] === r.v}>
                        {r.l}
                      </button>
                    ))}
                  </span>
                )}
              </>
            )}
          </label>
        );
      })}
      <div className="salva-fisso">
        <button className="primary big" type="submit" disabled={salvo}>
          {salvo ? "Salvo…" : etichetta}
        </button>
      </div>
      {extra}
    </form>
  );
}

/** Mostra una foto/PDF salvato (chiede l'indirizzo temporaneo al backend). */
export function FileSalvato({ path, tipo, alt }: { path: string; tipo?: string; alt: string }) {
  const { backend } = useApp();
  const [url, setUrl] = useState<string>("");
  useEffect(() => {
    let vivo = true;
    backend.urlFile(path).then((u) => vivo && setUrl(u)).catch(() => {});
    return () => {
      vivo = false;
    };
  }, [backend, path]);
  if (!url) return <div className="empty">Carico…</div>;
  if ((tipo ?? "").includes("pdf"))
    return (
      <a className="btn primary big" href={url} target="_blank" rel="noreferrer">
        Apri il PDF
      </a>
    );
  return (
    <a href={url} target="_blank" rel="noreferrer">
      <img className="preview-img" src={url} alt={alt} />
    </a>
  );
}

export function Miniatura({ path, tipo }: { path: string | null; tipo: string }) {
  const { backend } = useApp();
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!path || tipo.includes("pdf")) return;
    let vivo = true;
    backend.urlFile(path).then((u) => vivo && setUrl(u)).catch(() => {});
    return () => {
      vivo = false;
    };
  }, [backend, path, tipo]);
  if (url) return <img src={url} alt="" loading="lazy" />;
  return tipo.includes("pdf") ? <span>PDF</span> : <Icona nome="documento" />;
}

export const ICONE: Record<string, ReactNode> = {
  oggi: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  impegni: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  farmaci: (
    <>
      <rect x="3" y="8" width="18" height="8" rx="4" />
      <path d="M12 8v8" />
    </>
  ),
  rubrica: <path d="M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a1 1 0 0 1-1 1A17 17 0 0 1 4 5a1 1 0 0 1 1-1z" />,
  archivio: <path d="M3 7a1 1 0 0 1 1-1h5l2 2.5h9a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />,
  fotocamera: (
    <>
      <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  ripeti: <path d="M4 12a8 8 0 0 1 14-5.3M20 4v4h-4M20 12a8 8 0 0 1-14 5.3M4 20v-4h4" />,
  documento: <path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h4" />,
  ingranaggio: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </>
  ),
  freccia: <path d="M9 5l7 7-7 7" />,
  persona: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20.5c.8-4 3.8-6 7.5-6s6.7 2 7.5 6" />
    </>
  ),
  goccia: <path d="M12 3c3.6 4.3 6 7.3 6 10.5a6 6 0 0 1-12 0C6 10.3 8.4 7.3 12 3z" />,
  chiudi: <path d="M6 6l12 12M18 6L6 18" />,
  piu: <path d="M12 5v14M5 12h14" />,
  meno: <path d="M5 12h14" />,
  indietro: <path d="M15 5l-7 7 7 7" />,
  cerca: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </>
  ),
  mappa: (
    <>
      <path d="M12 21c4.5-4.6 7-8 7-11a7 7 0 1 0-14 0c0 3 2.5 6.4 7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  libretto: <path d="M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM3 8h4M3 12h4M3 16h4M10.5 15.5c.4-1.6 5.6-1.6 6 0M13.5 11.5a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4z" />,
  spunta: <path d="M5 12.5l4.5 4.5L19 7.5" />,
};

export function Icona({ nome }: { nome: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONE[nome]}
    </svg>
  );
}
