// Prova di tutta l'app in un browser vero, in modalità prova (dati inventati).
// Uso: npm run test:app            (serve Playwright con Chromium)
//      SCATTI=cartella npm run test:app   salva anche le foto delle schermate
const { spawn, execSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
let pw;
try { pw = require("playwright"); } catch { pw = require(execSync("npm root -g").toString().trim() + "/playwright"); }

const PORTA = 4179;
const URL_APP = `http://localhost:${PORTA}/`;
const SCATTI = process.env.SCATTI;
const axe = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
let ok = 0;
const errori = [];
const verifica = (nome, vero, extra = "") => {
  if (vero) ok++;
  else errori.push(nome + (extra ? ": " + extra : ""));
  console.log((vero ? "  ok   " : "  NO   ") + nome + (vero || !extra ? "" : "  " + extra));
};

(async () => {
  execSync("npx vite build --logLevel error", { stdio: "inherit", env: { ...process.env, VITE_SUPABASE_URL: "", VITE_SUPABASE_ANON_KEY: "" } });
  const server = spawn("npx", ["vite", "preview", "--port", String(PORTA), "--strictPort"], { stdio: "ignore", detached: true });
  const browser = await pw.chromium.launch();
  try {
    for (let i = 0; i < 40; i++) { try { await fetch(URL_APP); break; } catch { await new Promise((r) => setTimeout(r, 250)); } }
    await Promise.all([flussi(browser), aspetto(browser)]);
  } finally {
    await browser.close();
    process.kill(-server.pid);
  }
  console.log(`\n${ok} controlli a posto, ${errori.length} no`);
  errori.forEach((e) => console.log(" - " + e));
  process.exit(errori.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC", "base64");
const foto = { name: "foto.png", mimeType: "image/png", buffer: png };

async function pagina(browser, opz = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "it-IT", timezoneId: "Europe/Rome", ...opz });
  const p = await ctx.newPage();
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => verifica("errore nella pagina", false, e.message));
  p.on("console", (m) => m.type() === "error" && verifica("errore in console", false, m.text()));
  await p.goto(URL_APP);
  await p.getByRole("button", { name: "Fotografa una ricetta" }).waitFor();
  return p;
}
const b = (p, name, exact = false) => p.getByRole("button", { name, exact });
const vai = (p, n) => p.locator("nav.tabs").getByRole("button", { name: n }).click();
const foglio = (p) => p.locator(".sheet");
const sparito = async (p) => { await foglio(p).waitFor({ state: "detached" }); return true; };
const testo = async (p, t) => { try { await p.getByText(t).first().waitFor({ timeout: 4000 }); return true; } catch { return false; } };

async function passo(nome, f) {
  try { const r = await f(); verifica(nome, r !== false); } catch (e) { verifica(nome, false, e.message.split("\n")[0]); }
}

async function flussi(browser) {
  const p = await pagina(browser);
  await passo("Oggi: il prossimo appuntamento è in grande", () => testo(p, "Domani alle 09:15"));
  await passo("Oggi: l'appuntamento in grande non è ripetuto fra le cose da fare", async () => (await p.locator(".voci .voce", { hasText: "Visita cardiologica" }).count()) === 0);

  await passo("Indietro chiude una schermata alla volta", async () => {
    await b(p, "Apri la visita").click();
    await b(p, "Scrivi cosa portare").click();
    await p.goBack();
    await p.getByRole("heading", { name: "Visita cardiologica" }).waitFor();
    await p.goBack();
    return sparito(p);
  });
  await passo("Chiudere con la X non lascia pagine vuote nella cronologia", async () => {
    const prima = await p.evaluate(() => history.state);
    await b(p, "Impostazioni").click();
    await b(p, "Chiudi").click();
    await sparito(p);
    await p.waitForTimeout(100);
    return JSON.stringify(await p.evaluate(() => history.state)) === JSON.stringify(prima);
  });

  await passo("+ : visita senza ricetta", async () => {
    await b(p, "Aggiungi", true).click();
    await b(p, "Una visita senza ricetta").click();
    await p.getByLabel("Cosa", { exact: false }).first().fill("Visita oculistica");
    await p.locator("#f-specialita").selectOption("Oculistica");
    await b(p, "6 mesi").click();
    await b(p, "Salva", true).click();
    await sparito(p);
    await vai(p, "Visite");
    return testo(p, "Visita oculistica");
  });
  await passo("Toccare fuori non perde quello che si è scritto", async () => {
    await b(p, "Visita oculistica").click();
    await b(p, "Modifica", true).click();
    await p.locator("#f-titolo").fill("Visita oculistica annuale");
    await p.mouse.click(195, 10);
    if (!(await testo(p, "Hai scritto qualcosa"))) return false;
    await b(p, "Salva", true).click();
    return testo(p, "Visita oculistica annuale");
  });
  await passo("Ho già prenotato: data, luogo, resta in programma", async () => {
    await b(p, "Ho già prenotato").click();
    await p.locator("#f-data").fill("2030-05-10T09:30");
    await p.locator("#f-luogo").fill("Ospedale di prova, piano 1");
    await b(p, "Salva la prenotazione").click();
    if (!(await testo(p, "Strada"))) return false;
    const href = await p.getByRole("link", { name: "Strada" }).getAttribute("href");
    return href.includes("Ospedale%20di%20prova");
  });
  await passo("Calendario: si scarica l'appuntamento", async () => {
    const [d] = await Promise.all([p.waitForEvent("download"), foglio(p).getByRole("button", { name: "Calendario" }).click()]);
    const t = fs.readFileSync(await d.path(), "utf8");
    return t.includes("SUMMARY:Visita oculistica annuale") && t.includes("DTSTART:20300510T073000Z");
  });
  await passo("Elimina chiede conferma e poi elimina", async () => {
    await b(p, "Elimina", true).click();
    await b(p, "Sì, elimina").click();
    await sparito(p);
    return (await p.getByText("Visita oculistica annuale").count()) === 0;
  });

  await passo("Sto chiamando: dati, limite, niente posto con richiamata", async () => {
    await b(p, /Ecografia addome completo/).click();
    await b(p, "Sto chiamando per prenotare").click();
    await p.locator(".full").getByText("XXXXXX40C52X000X").waitFor();
    await p.locator(".full").getByText(/^Entro il/).waitFor();
    await b(p, "Niente posto").click();
    await b(p, "Domani", true).click();
    await b(p, "Salva", true).click();
    return testo(p, "te lo ricordo domani");
  });
  await passo("Sto chiamando: prenotato, torna alla scheda", async () => {
    await b(p, "Prenotato!").click();
    await p.locator("#f-data").fill("2030-01-15T10:00");
    await b(p, "Salva la prenotazione").click();
    await p.locator(".full").waitFor({ state: "detached" });
    return testo(p, "Esame fatto");
  });
  await passo("Esame fatto: referto tra 7 giorni", async () => {
    await b(p, "Esame fatto").click();
    await b(p, "1 settimana").click();
    await b(p, "Segna come fatto").click();
    if (!(await testo(p, "Ti ricordo di ritirare il referto"))) return false;
    await b(p, "Fine", true).click();
    await foglio(p).getByRole("button", { name: "Chiudi" }).click();
    return sparito(p);
  });
  await passo("Referto da ritirare: foto e archivio", async () => {
    await b(p, /^Referti/).click();
    await b(p, /Ecocardiogramma/).click();
    await b(p, /Ho ritirato il referto/).click();
    await p.locator('input[type=file][accept*="pdf"]').setInputFiles(foto);
    await p.locator(".preview-img").waitFor();
    await b(p, "Salva", true).click();
    if (!(await testo(p, "Documento salvato"))) return false;
    await b(p, "Chiudi", true).click();
    await sparito(p);
    await vai(p, "Archivio");
    return testo(p, "Referto ecocardiogramma");
  });
  await passo("Visita fatta: prossimo controllo con esami", async () => {
    await vai(p, "Visite");
    await b(p, /^In programma/).click();
    await b(p, /Visita cardiologica/).click();
    await b(p, "Visita fatta").click();
    await b(p, "Segna come fatto").click();
    await b(p, /nuovo controllo o degli esami/).click();
    await p.locator("#f-esami").fill("Esami del sangue\nEcocardiogramma di controllo");
    await b(p, "Aggiungi", true).last().click();
    await testo(p, "Aggiunti la visita e 2 esami");
    await b(p, "Chiudi", true).click();
    await sparito(p);
    await b(p, /^Da prenotare/).click();
    return testo(p, "Controllo cardiologia");
  });
  await passo("Filtro per reparto", async () => {
    await p.getByLabel("Reparto").selectOption("Neurologia");
    const n = await p.locator(".voce").count();
    await p.getByLabel("Reparto").selectOption("Tutte");
    return n === 1;
  });
  await passo("Calendario: giorno con visita", async () => {
    await b(p, "Calendario").click();
    await b(p, "Mese successivo").click();
    await p.locator(".giorno.con-visite").first().click();
    return (await p.locator(".voce").count()) > 0;
  });

  await passo("Ricetta: foto, modulo, salvata da prenotare", async () => {
    await b(p, "Aggiungi", true).click();
    await b(p, "Una ricetta").click();
    await b(p, /^Da prenotare/).last().click();
    await p.locator('.sheet input[type=file]').last().setInputFiles(foto);
    await p.locator("#f-titolo").fill("Holter pressorio");
    await b(p, "Salva", true).click();
    await sparito(p);
    await b(p, /^Da prenotare/).click();
    return testo(p, "Holter pressorio");
  });
  await passo("Foglio di prenotazione dal +: più date", async () => {
    await b(p, "Aggiungi", true).click();
    await b(p, "Un foglio di prenotazione").click();
    await p.locator('.sheet input[type=file]').last().setInputFiles(foto);
    await p.locator("#f-titolo").fill("Lavaggio port");
    await p.locator("#f-data").fill("2030-02-01T09:00");
    await b(p, "Aggiungi un'altra data").click();
    await p.getByLabel("Data 2").fill("2030-05-01T09:00");
    await b(p, "Salva", true).click();
    if (!(await testo(p, "Salvati 2 appuntamenti"))) return false;
    await sparito(p);
    await b(p, /^In programma/).click();
    return (await p.locator(".voce", { hasText: "Lavaggio port" }).count()) === 2;
  });
  await passo("Da portare: documento dall'archivio", async () => {
    await b(p, /Visita epatologica/).click();
    await b(p, "Scegli dall'archivio").click();
    await b(p, "Mostra tutto l'archivio").click();
    await p.getByLabel(/Referto visita nefrologica/).check();
    await b(p, "Salva", true).click();
    if (!(await testo(p, "in archivio"))) return false;
    await b(p, "Chiudi", true).click();
    return sparito(p);
  });

  await vai(p, "Farmaci");
  await passo("Pillole del giorno: cambiare momento mostra le pillole giuste", async () => {
    await p.locator(".scatolina").getByRole("button", { name: /Pranzo/ }).click();
    return (await p.locator(".pillole").innerText()).includes("Cardioaspirina");
  });
  await passo("Ho comprato 2 scatole: il conto sale", async () => {
    const c = p.locator(".farmaco", { hasText: "Metformina" });
    if (!(await c.innerText()).match(/\b4\s+giorni/)) return false;
    await c.getByRole("button", { name: "Ho comprato" }).click();
    await b(p, "Una scatola in più").click();
    await b(p, "Aggiungi 60 pillole").click();
    await sparito(p);
    return (await c.innerText()).match(/\b34\s+giorni/) !== null;
  });
  await passo("Scatola diversa, solo questa volta", async () => {
    await p.locator(".farmaco", { hasText: "Ramipril" }).getByRole("button", { name: "Ho comprato" }).click();
    await b(p, "Questa volta la scatola è diversa").click();
    await p.locator("#f-pillole-diverse").fill("14");
    await b(p, "Aggiungi 14 pillole").click();
    await sparito(p);
    return (await p.locator(".farmaco", { hasText: "Ramipril" }).innerText()).match(/\b60\s+giorni/) !== null;
  });
  await passo("Correggi il conteggio", async () => {
    await p.locator(".farmaco", { hasText: "Ramipril" }).getByRole("button", { name: "Correggi" }).click();
    await p.locator("#f-n").fill("3");
    await b(p, "Salva", true).click();
    await sparito(p);
    return (await p.locator(".farmaco", { hasText: "Ramipril" }).innerText()).match(/\b3\s+giorni/) !== null;
  });
  await passo("Farmaco nuovo ed eliminato", async () => {
    await b(p, "Farmaco", true).click();
    await p.locator("#f-nome").fill("Vitamina D");
    await p.locator("#f-m_colazione").fill("1");
    await p.locator("#f-scorta").fill("30");
    await b(p, "Salva", true).click();
    await sparito(p);
    await p.locator(".farmaco", { hasText: "Vitamina D" }).getByRole("button", { name: "Modifica" }).click();
    await b(p, "Elimina farmaco").click();
    await b(p, "Sì, elimina").click();
    await sparito(p);
    return (await p.getByText("Vitamina D").count()) === 0;
  });
  await passo("Email al medico già scritta", async () => {
    await b(p, /^Chiedi .* al medico$/).first().click();
    const href = decodeURIComponent(await p.getByRole("link", { name: "Apri l'email pronta" }).getAttribute("href"));
    await b(p, "Chiudi", true).click();
    await sparito(p);
    return href.startsWith("mailto:medico.esempio@example.com") && href.includes("Cardioaspirina");
  });
  await passo("Foglio delle pillole da stampare", async () => {
    await b(p, "Foglio delle pillole da stampare").click();
    const n = await p.locator("table.terapia tbody tr").count();
    await b(p, "Chiudi", true).click();
    return n === 4;
  });

  await vai(p, "Archivio");
  await passo("Cerca nei documenti (anche nei valori)", async () => {
    await p.getByLabel("Cerca un documento").fill("glicata");
    const n = await p.locator(".voce").count();
    await p.getByLabel("Cerca un documento").fill("");
    return n === 2;
  });
  await passo("Esami: fuori norma, poi andamento di un valore", async () => {
    await b(p, "Esami del sangue", true).click();
    await p.getByText("5 fuori norma").waitFor();
    await b(p, /Mostra anche i 5/).click();
    if ((await p.locator(".valore").count()) !== 10) return false;
    await b(p, /Emoglobina glicata/).click();
    await p.getByText("Sceso di 0,4").waitFor();
    const punti = await p.locator(".grafico polyline").count();
    await b(p, "Chiudi", true).click();
    await sparito(p);
    return punti === 1;
  });
  await passo("Documento nuovo con PDF", async () => {
    await b(p, /^Documenti/).click();
    await b(p, "Aggiungi un documento").click();
    await p.locator('input[type=file][accept*="pdf"]').setInputFiles({ name: "x.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") });
    await p.getByRole("link", { name: "Apri il PDF" }).waitFor();
    await p.locator("#f-titolo").fill("Lettera di prova");
    await b(p, "Salva", true).click();
    await sparito(p);
    return testo(p, "Lettera di prova");
  });

  await passo("Rubrica dalle impostazioni: contatto nuovo ed eliminato", async () => {
    await vai(p, "Oggi");
    await b(p, "Impostazioni").click();
    await b(p, /^Rubrica/).click();
    await b(p, "Aggiungi un contatto").click();
    await p.locator("#f-nome").fill("Nefrologo di prova");
    await b(p, "Salva", true).click();
    await b(p, "Modifica Nefrologo di prova").click();
    await b(p, "Elimina contatto").click();
    await b(p, "Sì, elimina").click();
    await p.getByRole("heading", { name: "Rubrica" }).waitFor();
    return (await p.getByText("Nefrologo di prova").count()) === 0;
  });
  await passo("Dati della nonna si salvano", async () => {
    await p.goBack();
    await b(p, /^Dati della nonna/).click();
    await p.locator("#f-nome").fill("Nonna Prova");
    await b(p, "Salva", true).click();
    await testo(p, "Salvato");
    await p.reload();
    await b(p, "Impostazioni").click();
    await b(p, /^Dati della nonna/).click();
    return (await p.locator("#f-nome").inputValue()) === "Nonna Prova";
  });
  await passo("Colore e aspetto restano dopo la riapertura", async () => {
    await p.goBack();
    await b(p, "Corallo").click();
    await b(p, "Scuro", true).click();
    await p.reload();
    return p.evaluate(() => document.documentElement.dataset.tema === "corallo" && document.documentElement.dataset.aspetto === "scuro" && document.querySelector('meta[name="theme-color"]').content === "#16100e");
  });
  await p.context().close();
}

const VISTE = [
  ["oggi", async () => {}],
  ["aggiungi", async (p) => b(p, "Aggiungi", true).click()],
  ["impostazioni", async (p) => b(p, "Impostazioni").click()],
  ["rubrica", async (p) => { await b(p, "Impostazioni").click(); await b(p, /^Rubrica/).click(); }],
  ["ricetta", async (p) => b(p, "Fotografa una ricetta").click()],
  ["visite", async (p) => vai(p, "Visite")],
  ["programma", async (p) => { await vai(p, "Visite"); await b(p, /^In programma/).click(); }],
  ["calendario", async (p) => { await vai(p, "Visite"); await b(p, "Calendario").click(); await p.locator(".giorno.con-visite").last().click(); }],
  ["visita", async (p) => { await vai(p, "Visite"); await b(p, /^In programma/).click(); await b(p, /Visita ematologica/).click(); }],
  ["da-prenotare", async (p) => { await vai(p, "Visite"); await b(p, /Ecografia addome/).click(); }],
  ["chiamata", async (p) => { await vai(p, "Visite"); await b(p, /Ecografia addome/).click(); await b(p, "Sto chiamando per prenotare").click(); }],
  ["prenotato", async (p) => { await vai(p, "Visite"); await b(p, /Ecografia addome/).click(); await b(p, "Ho già prenotato").click(); }],
  ["modulo", async (p) => { await vai(p, "Visite"); await b(p, /Ecografia addome/).click(); await b(p, "Modifica", true).click(); }],
  ["farmaci", async (p) => vai(p, "Farmaci")],
  ["farmaco", async (p) => { await vai(p, "Farmaci"); await b(p, "Farmaco", true).click(); }],
  ["comprato", async (p) => { await vai(p, "Farmaci"); await b(p, "Ho comprato").first().click(); }],
  ["email", async (p) => { await vai(p, "Farmaci"); await b(p, /^Chiedi .* al medico$/).first().click(); }],
  ["stampa", async (p) => { await vai(p, "Farmaci"); await b(p, "Foglio delle pillole da stampare").click(); }],
  ["archivio", async (p) => vai(p, "Archivio")],
  ["esami", async (p) => { await vai(p, "Archivio"); await b(p, "Esami del sangue", true).click(); }],
  ["valore", async (p) => { await vai(p, "Archivio"); await b(p, "Esami del sangue", true).click(); await b(p, /Emoglobina glicata/).click(); }],
  ["documento", async (p) => { await vai(p, "Archivio"); await b(p, "Aggiungi un documento").click(); }],
];

// niente fuori dallo schermo, contrasti e accessibilità, su telefoni di misure diverse
async function aspetto(browser) {
  const casi = [[320, "light", "cartoncino"], [360, "dark", "corallo"], [390, "light", "indaco"], [390, "dark", "indaco"], [768, "light", "grafite"], [360, "dark", "grafite"], [360, "dark", "cartoncino"], [390, "light", "corallo", "-corallo"]];
  await Promise.all(casi.map(async ([w, colorScheme, tema, suffisso = ""]) => {
    const p = await pagina(browser, { viewport: { width: w, height: 780 }, colorScheme, reducedMotion: "reduce", deviceScaleFactor: SCATTI ? 2 : 1 });
    await p.evaluate((t) => localStorage.setItem("cartella-nonna-tema", t), tema);
    const problemi = [];
    for (const [nome, apri] of VISTE) {
      await p.goto("about:blank");
      await p.goto(URL_APP);
      try { await apri(p); } catch (e) { problemi.push(`${nome}: ${e.message.split("\n")[0]}`); continue; }
      await p.waitForTimeout(120);
      if (SCATTI) await p.screenshot({ path: path.join(SCATTI, `${nome}-${w}-${colorScheme}${suffisso}.png`) });
      const larghi = await p.evaluate(() => {
        const out = [];
        for (const e of document.querySelectorAll("#root *")) {
          const r = e.getBoundingClientRect();
          if (r.width && r.right > innerWidth + 1 && !e.closest(".linguette, .solo-voce, svg") && !e.closest('[style*="overflow-x"]')) out.push(e.tagName + "." + e.className);
        }
        return out.slice(0, 3);
      });
      if (larghi.length) problemi.push(`${nome}: esce dallo schermo ${larghi.join(", ")}`);
      await p.evaluate(axe);
      const v = await p.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa"], resultTypes: ["violations"] }));
      for (const x of v.violations) problemi.push(`${nome}: ${x.id} ${x.nodes.slice(0, 2).map((n) => n.target.join(" ") + " " + (n.any[0]?.data?.contrastRatio ?? "")).join(" | ")}`);
    }
    verifica(`${w}px ${colorScheme} ${tema}`, problemi.length === 0, problemi.join("\n         "));
    await p.context().close();
  }));
}
