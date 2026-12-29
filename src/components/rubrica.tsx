import { SPECIALITA, type Contatto } from "../../supabase/functions/_shared/tipi.ts";
import { useApp } from "../lib/app.tsx";
import { uuid } from "../lib/backend.ts";
import { Elimina, Icona, Modulo, Segno, SegnoReparto, Sheet, type Campo } from "./ui.tsx";

function Riga({ c }: { c: Contatto }) {
  const { apri } = useApp();
  return (
    <div className="voce" style={{ alignItems: "flex-start" }}>
      {c.tipo === "medico" ? <SegnoReparto s={c.specialita} /> : <Segno nome="telefono" />}
      <span className="testo">
        <b>{c.nome}</b>
        {c.tipo === "medico" && <span className="muted">{c.specialita}</span>}
        {c.orari && <span className="muted">{c.orari}</span>}
        {c.note && <span className="muted">{c.note}</span>}
        <span className="row" style={{ gap: "0 18px" }}>
          {c.telefono && (
            <a className="phone" href={"tel:" + c.telefono.replace(/[^\d+]/g, "")}>
              <Icona nome="telefono" /> {c.telefono}
            </a>
          )}
          {c.email && <a href={"mailto:" + c.email}>{c.email}</a>}
          {c.sito && (
            <a href={c.sito} target="_blank" rel="noreferrer">
              Prenota online
            </a>
          )}
          <button className="link" aria-label={"Modifica " + c.nome} onClick={() => apri({ k: "contatto", id: c.id })}>
            Modifica
          </button>
        </span>
      </span>
    </div>
  );
}

export function SchermataRubrica() {
  const { dati, apri } = useApp();
  const strutture = dati.contatti.filter((c) => c.tipo === "struttura");
  const medici = dati.contatti.filter((c) => c.tipo === "medico").sort((a, b) => a.specialita.localeCompare(b.specialita));
  return (
    <Sheet titolo="Rubrica">
      <section>
        <h3>Per prenotare</h3>
        {strutture.length ? (
          <div className="voci">
            {strutture.map((c) => (
              <Riga key={c.id} c={c} />
            ))}
          </div>
        ) : (
          <p className="muted">Aggiungi il numero del CUP: lo ritrovi quando premi “Sto chiamando”.</p>
        )}
      </section>
      <section>
        <h3>Medici</h3>
        {medici.length ? (
          <div className="voci">
            {medici.map((c) => (
              <Riga key={c.id} c={c} />
            ))}
          </div>
        ) : (
          <p className="muted">Aggiungi il medico di base con la sua email: dai Farmaci gli mandi la richiesta delle ricette già scritta.</p>
        )}
      </section>
      <button className="big" onClick={() => apri({ k: "contatto" })}>
        <Icona nome="piu" /> Aggiungi un contatto
      </button>
    </Sheet>
  );
}

export function FormContatto({ id }: { id?: string }) {
  const { dati, salva, elimina, chiudi } = useApp();
  const trovato = dati.contatti.find((x) => x.id === id);
  const c: Contatto = trovato ? { ...trovato, email: trovato.email ?? "" } : { id: uuid(), nome: "", tipo: "medico", specialita: "Medicina generale", telefono: "", email: "", orari: "", sito: "", note: "" };
  const campi: Campo[] = [
    { k: "nome", l: "Nome", hint: "Es: Dott.ssa Bianchi (così il messaggio inizia con «Buongiorno Dott.ssa Bianchi»)" },
    { k: "tipo", l: "È un", tipo: "select", opzioni: [["medico", "Medico"], ["struttura", "Numero per prenotare (CUP, ospedale)"]] },
    { k: "specialita", l: "Reparto", tipo: "select", opzioni: SPECIALITA.map((s) => [s, s]) },
    { k: "telefono", l: "Telefono", tipo: "tel" },
    { k: "email", l: "Email", tipo: "email", hint: "Per il medico di base: l'indirizzo a cui chiedere le ricette" },
    { k: "orari", l: "Orari e come contattarlo", hint: "Es: chiamare dopo le 10, premere 2" },
    { k: "sito", l: "Sito per prenotare online", tipo: "url" },
    { k: "note", l: "Note", tipo: "textarea", hint: "Es: Visite: prenotare con l'app Healthy" },
  ];
  return (
    <Sheet titolo={id ? c.nome : "Nuovo contatto"}>
      <Modulo
        campi={campi}
        iniziali={{ ...c }}
        onSalva={async (v) => {
          await salva("contatti", {
            ...c,
            nome: String(v.nome).trim(),
            tipo: v.tipo as Contatto["tipo"],
            specialita: String(v.specialita),
            telefono: String(v.telefono).trim(),
            email: String(v.email).trim(),
            orari: String(v.orari).trim(),
            sito: String(v.sito).trim(),
            note: String(v.note).trim(),
          });
          chiudi();
        }}
        extra={
          id &&
          <Elimina
            testo="Elimina contatto"
            onElimina={async () => {
              await elimina("contatti", c.id);
              chiudi();
            }}
          />
        }
      />
    </Sheet>
  );
}
