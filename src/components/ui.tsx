import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Icon } from "@phosphor-icons/react";
import { AddressBookIcon as AddressBook } from "@phosphor-icons/react/dist/csr/AddressBook";
import { AsclepiusIcon as Asclepius } from "@phosphor-icons/react/dist/csr/Asclepius";
import { BellIcon as Bell } from "@phosphor-icons/react/dist/csr/Bell";
import { BookOpenIcon as BookOpen } from "@phosphor-icons/react/dist/csr/BookOpen";
import { BrainIcon as Brain } from "@phosphor-icons/react/dist/csr/Brain";
import { CalendarDotsIcon as CalendarDots } from "@phosphor-icons/react/dist/csr/CalendarDots";
import { CameraIcon as Camera } from "@phosphor-icons/react/dist/csr/Camera";
import { CaretLeftIcon as CaretLeft } from "@phosphor-icons/react/dist/csr/CaretLeft";
import { CaretRightIcon as CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight";
import { CheckIcon as Check } from "@phosphor-icons/react/dist/csr/Check";
import { CheckCircleIcon as CheckCircle } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { ClockIcon as Clock } from "@phosphor-icons/react/dist/csr/Clock";
import { CoffeeIcon as Coffee } from "@phosphor-icons/react/dist/csr/Coffee";
import { DownloadSimpleIcon as DownloadSimple } from "@phosphor-icons/react/dist/csr/DownloadSimple";
import { DropIcon as Drop } from "@phosphor-icons/react/dist/csr/Drop";
import { DropHalfIcon as DropHalf } from "@phosphor-icons/react/dist/csr/DropHalf";
import { EnvelopeSimpleIcon as EnvelopeSimple } from "@phosphor-icons/react/dist/csr/EnvelopeSimple";
import { EyeIcon as Eye } from "@phosphor-icons/react/dist/csr/Eye";
import { FileTextIcon as FileText } from "@phosphor-icons/react/dist/csr/FileText";
import { FirstAidKitIcon as FirstAidKit } from "@phosphor-icons/react/dist/csr/FirstAidKit";
import { FolderSimpleIcon as FolderSimple } from "@phosphor-icons/react/dist/csr/FolderSimple";
import { ForkKnifeIcon as ForkKnife } from "@phosphor-icons/react/dist/csr/ForkKnife";
import { GearSixIcon as GearSix } from "@phosphor-icons/react/dist/csr/GearSix";
import { HeartbeatIcon as Heartbeat } from "@phosphor-icons/react/dist/csr/Heartbeat";
import { HouseIcon as House } from "@phosphor-icons/react/dist/csr/House";
import { MagnifyingGlassIcon as MagnifyingGlass } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { MapPinIcon as MapPin } from "@phosphor-icons/react/dist/csr/MapPin";
import { MinusIcon as Minus } from "@phosphor-icons/react/dist/csr/Minus";
import { MoonStarsIcon as MoonStars } from "@phosphor-icons/react/dist/csr/MoonStars";
import { NoteIcon as Note } from "@phosphor-icons/react/dist/csr/Note";
import { PaletteIcon as Palette } from "@phosphor-icons/react/dist/csr/Palette";
import { PhoneIcon as Phone } from "@phosphor-icons/react/dist/csr/Phone";
import { PhoneOutgoingIcon as PhoneOutgoing } from "@phosphor-icons/react/dist/csr/PhoneOutgoing";
import { PillIcon as Pill } from "@phosphor-icons/react/dist/csr/Pill";
import { PlusIcon as Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { PrescriptionIcon as Prescription } from "@phosphor-icons/react/dist/csr/Prescription";
import { PrinterIcon as Printer } from "@phosphor-icons/react/dist/csr/Printer";
import { PersonArmsSpreadIcon as PersonArmsSpread } from "@phosphor-icons/react/dist/csr/PersonArmsSpread";
import { StethoscopeIcon as Stethoscope } from "@phosphor-icons/react/dist/csr/Stethoscope";
import { SunHorizonIcon as SunHorizon } from "@phosphor-icons/react/dist/csr/SunHorizon";
import { SyringeIcon as Syringe } from "@phosphor-icons/react/dist/csr/Syringe";
import { TestTubeIcon as TestTube } from "@phosphor-icons/react/dist/csr/TestTube";
import { ToteIcon as Tote } from "@phosphor-icons/react/dist/csr/Tote";
import { UserIcon as User } from "@phosphor-icons/react/dist/csr/User";
import { WarningCircleIcon as WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { XIcon as X } from "@phosphor-icons/react/dist/csr/X";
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

/** Titolo della schermata, un'azione a destra e, se servono, le parti in cui è divisa. */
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
    <header className="testata">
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
    <span className="chip" style={coloreSpec(s)}>
      <IconaReparto s={s} />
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

// Icone Phosphor (licenza MIT), tutte piene; frecce e segni sono in grassetto.
const PIENE: Record<string, Icon> = {
  oggi: House, impegni: CalendarDots, farmaci: Pill, archivio: FolderSimple, telefono: Phone, richiama: PhoneOutgoing, fotocamera: Camera,
  documento: FileText, ingranaggio: GearSix, persona: User, goccia: Drop, mappa: MapPin, libretto: AddressBook, stampa: Printer, email: EnvelopeSimple,
  campana: Bell, tavolozza: Palette, scarica: DownloadSimple, guida: BookOpen, attenzione: WarningCircle, fatto: CheckCircle, orologio: Clock,
  colazione: Coffee, pranzo: ForkKnife, cena: SunHorizon, sera: MoonStars, borsa: Tote, provetta: TestTube, ricetta: Prescription, nota: Note,
};
const SEGNI: Record<string, Icon> = { freccia: CaretRight, indietro: CaretLeft, chiudi: X, piu: Plus, meno: Minus, cerca: MagnifyingGlass, spunta: Check };
const REPARTI: Record<string, Icon> = {
  "Medicina generale": Stethoscope, Neurologia: Brain, Diabetologia: Syringe, Cardiologia: Heartbeat, Ematologia: Drop, Epatologia: Asclepius,
  Nefrologia: DropHalf, "Laboratorio analisi": TestTube, "Radiologia / Ecografia": PersonArmsSpread, Oculistica: Eye, Altro: FirstAidKit,
};

export function Icona({ nome }: { nome: string }) {
  const S = SEGNI[nome];
  if (S) return <S weight="bold" aria-hidden="true" />;
  const P = PIENE[nome] ?? FileText;
  return <P weight="fill" aria-hidden="true" />;
}

export function IconaReparto({ s }: { s: string }) {
  const R = REPARTI[s] ?? FirstAidKit;
  return <R weight="fill" aria-hidden="true" />;
}

/** L'icona sul quadratino colorato. `tono` è un significato (crit, warn, ok), `colore` un colore preciso. */
export function Segno({ nome, tono = "", colore, piccolo }: { nome: string; tono?: string; colore?: string; piccolo?: boolean }) {
  return (
    <span className={`segno ${tono}${piccolo ? " piccolo" : ""}`} style={colore ? { ["--c" as string]: colore } : undefined}>
      <Icona nome={nome} />
    </span>
  );
}

/** Il quadratino con l'icona e il colore del reparto. */
export function SegnoReparto({ s }: { s: string }) {
  return (
    <span className="segno" style={coloreSpec(s)}>
      <IconaReparto s={s} />
    </span>
  );
}

/** Titolo di una scheda con la sua icona. */
export function Titoletto({ icona, tono, children }: { icona: string; tono?: string; children: ReactNode }) {
  return (
    <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
      <Segno nome={icona} tono={tono} piccolo />
      <h3>{children}</h3>
    </div>
  );
}
