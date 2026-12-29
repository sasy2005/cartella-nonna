# Cartella della Nonna

App per il telefono che tiene in ordine visite, esami, ricette, farmaci e documenti della nonna, così la mamma non deve ricordarsi tutto a memoria.

- **Oggi**: cosa fare adesso. Visite di domani con la preparazione, esami da prenotare in tempo per la visita, richiamate, referti da ritirare, farmaci che finiscono.
- **Visite ed esami**: ogni visita con gli esami da fare prima. L'app calcola entro quando farli.
- **Fotografa una ricetta**: Claude legge codice, esame e priorità e compila tutto.
- **Sto chiamando**: tutti i dati da dire al CUP a caratteri grandi, i numeri da chiamare, il registro dei "nessun posto, richiamare lunedì".
- **Farmaci**: scorte e avviso 10 giorni prima che finiscano, con il messaggio per il medico già pronto.
- **Archivio** dei referti, con gli esami del sangue e il loro andamento nel tempo. **Rubrica** da Visite e da Impostazioni.
- **Notifiche** sul telefono ogni mattina (e WhatsApp facoltativo).

Per metterla online segui **[GUIDA.md](GUIDA.md)**.

## Prove

- `npm test`: la logica (scadenze, farmaci, esami, calendario).
- `npm run test:app`: tutta l'app in un browser vero con dati inventati (serve Playwright). Con `SCATTI=cartella` salva anche le foto delle schermate.
