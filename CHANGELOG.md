# Changelog

Tutte le modifiche rilevanti del progetto sono elencate in questo file.

Il formato segue [Keep a Changelog](https://keepachangelog.com/it-IT/1.1.0/) e il progetto usa il [versionamento semantico](https://semver.org/lang/it/). I codici tra parentesi (A-04, C-09, N-06…) rimandano ai requisiti in `docs/requisiti.md`.

## [Non rilasciato]

### Modificato

- Informativa privacy 1.0 (1° dicembre 2026) al posto della bozza: titolare, dati trattati, basi giuridiche, fornitori (Supabase, DigitalOcean, Brevo) e trasferimenti, conservazione, diritti. I dati del titolare (nome, qualifica, partita IVA, sede, email) e il nome dell'app si impostano per studio nel database. All'attivazione una sola casella di consenso, non pre-spuntata e obbligatoria; chiudere l'informativa non la spunta più.
- Attivazione dell'account: anche la data di nascita è obbligatoria, come nome, cognome, email e altezza. I clienti già attivi non devono fare nulla; lo staff può continuare a creare clienti senza data di nascita.

## [1.3.0] - 2026-11-30

Percorso del cliente con check e Meet, preparazione della chiamata di onboarding, foto di avanzamento, note cliniche, libreria video, notifiche e promemoria, visualizzatore PDF nell'app e nuovo sistema colore.

### Aggiunto

- **Percorso del cliente** (A17–A19, C19–C21): percorsi di 3 mesi, 6 mesi o 1 anno con onboarding, check e check omaggio; date calcolate e modificabili, stato Da fare / Completata / Saltata, nota per sessione, cancellazione insieme al cliente. Il cliente vede le date, aggiunge le sessioni al calendario (file .ics, Google, Apple) e riceve i promemoria del percorso.
- **Pannello del check in tre passaggi** nella scheda Percorso: dettagli della sessione, "Crea l'appuntamento in calendario" e, solo per gli appuntamenti online, il link Google Meet; chip con l'avanzamento ed emoji negli eventi del calendario.
- **Tipo di appuntamento** per ogni sessione: online (Meet, predefinito) o in ambulatorio. In ambulatorio il cliente non riceve il link Meet.
- **Link Google Meet** del cliente (valido per tutti i check) o della singola sessione, visibile al cliente nella sessione e nell'evento del calendario.
- **Preparazione della chiamata di onboarding** (C28–C32, A27, A5): in Onboarding il cliente invia le misure di partenza (tutte le misure mensili dello studio) e le foto di partenza; il nutrizionista vede lo stato nella scheda e un chip nell'elenco clienti, sposta la data della chiamata; promemoria alle 18 due giorni e un giorno prima se manca qualcosa. Segnare l'onboarding come completato porta il cliente In percorso.
- **Foto di avanzamento** (A20–A23, C22–C27): fronte, lato e retro all'onboarding, ogni 3 check e all'ultimo; set aperto 3 giorni prima, salvataggio con conferma e foto non più modificabili dopo il salvataggio; metadati e posizione GPS tolti sul telefono prima del caricamento; promemoria giornaliero alle 8 finché il set non è salvato; scheda Foto del nutrizionista con caricamento e completamento.
- **Note cliniche** (solo nutrizionista): anamnesi con traccia e note di visita, editor con titoli, elenchi, grassetto ed evidenziatore, salvataggio manuale con avviso prima di uscire, gestione dei conflitti fra due dispositivi, editor a tutto schermo su smartphone. Il cliente non le vede.
- **Libreria video** (A13–A16, C14–C18): video YouTube dello studio in cartelle e sottocartelle con ordinamento per trascinamento, cartelle visibili anche in Onboarding, nota formattata con link, badge dei video nuovi nel menu del cliente e notifica "Nuovo video disponibile".
- **Check delle misure**: data del prossimo check di peso e circonferenze scelta dal nutrizionista (o presa dal percorso), visibile al cliente; promemoria alle 6 tre e due giorni prima, il giorno prima e il giorno stesso. Il nutrizionista può inserire peso e circonferenze anche con una data futura (il giorno del check).
- **Notifiche push per tipo**: nuovo piano alimentare, scheda di allenamento o report con il link alla sezione e un badge per tipo su Android; promemoria serale alle 20 se mancano le abitudini del giorno; preferenze nel profilo del cliente ("Nuovi file", "Promemoria serale", "Check delle misure"); registro con deduplicazione e conservazione di 90 giorni.
- **Visualizzatore PDF nell'app** (PDF.js): link interni ed esterni funzionanti anche su iPhone e Android, zoom con due dita, con i pulsanti e con Ctrl/Cmd + rotellina, testo nitido a ogni ingrandimento.
- **Trascina giù per aggiornare** nell'app installata (iOS non offre il gesto nelle app aperte dalla schermata Home).
- Ritaglio del logo nelle Impostazioni studio con anteprime di menu e icone; PNG quadrato da 1024 px ricontrollato dal server.
- Paginazione di elenco clienti, scheda File, storico delle misure, archivio dei file, storico delle fasi e anteprima dell'import CSV.
- Schermata di avvio con il logo dello studio su iPhone e icona dell'app anche agli indirizzi fissi che iOS cerca da sé.

### Modificato

- **Home del cliente**: il riquadro grande mostra sempre la dieta in corso ("In arrivo" se non c'è ancora); sotto, "Gli altri tuoi file" in una griglia a due colonne nei colori pieni di allenamento e report, con il chip "Nuovo" pesca finché il file non è aperto.
- **Nuovo sistema colore** (`docs/mockups/mockup-v2.html`, `mockup-v2-admin.html`): sfondo Perla, testo Profondo, menta derivata dal colore dello studio per le superfici in evidenza, pesca solo per ciò che richiede attenzione, colori propri per Allenamento e Report, verde acqua per le abitudini; menu laterale dell'admin bianco con voce attiva su tinta; elenco clienti con le pill di filtro (Tutti, In percorso, Onboarding, Invito scaduto) e chip ridisegnate. Colore predefinito `#1F7A5C`; errori dei form color mattone invece del rosso.
- Tracking del cliente riordinato per frequenza: card "Oggi" con check-in e allenamento, allenamenti della settimana, avviso delle misure in ritardo, abitudini con la media nella riga, peso e circonferenze in fondo con un riepilogo.
- Obiettivi predefiniti delle abitudini: 10.000 passi, 8 ore di sonno e 3 L di acqua. Gli studi esistenti con i vecchi valori vengono aggiornati; gli obiettivi personali non cambiano.
- "Nuovo cliente": un solo form con la scelta della fase (In percorso o Onboarding) e "Invia invito su WhatsApp" subito dopo la creazione; l'import CSV applica la fase scelta a tutto il file. Il messaggio dell'invito usa il nome del professionista.
- "Esci" lascia attive le notifiche del dispositivo; "Esci da tutti i dispositivi" continua a eliminarle.
- Impostazioni studio: solo nome e logo (il colore si imposta con `pnpm studio:create --color` o nel database).
- File PDF senza il limite di 10 MB dell'app: vale quello del progetto Supabase (50 MB sul piano gratuito).
- Guida all'installazione per iPhone aggiornata ai menu di Safari attuali ("Condividi", "Visualizza altro", "Aggiungi alla schermata Home"); nome completo dello studio sotto l'icona.
- Il check omaggio "incluso" non si sceglie più per i nuovi percorsi.

### Corretto

- Su smartphone lo zoom con le dita nel PDF poteva bloccarsi dopo l'uso dei pulsanti.
- Avvio su schermo nero dell'app installata su iPhone: le schermate di avvio ora sono nell'intestazione statica della pagina.

### Sviluppo

- Migrazioni `20261106000000_notifiche.sql`, `20261110000000_obiettivi_predefiniti.sql`, `20261111000000_video.sql`, `20261111100000_video_fasi.sql`, `20261112000000_check_misure.sql`, `20261112100000_acqua_3_litri.sql`, `20261113000000_percorsi.sql`, `20261113100000_percorsi_cancellazione.sql`, `20261114000000_file_senza_limite.sql`, `20261115000000_percorsi_meet.sql`, `20261116000000_note_cliniche.sql`, `20261117000000_foto.sql`, `20261118000000_foto_partenza.sql`, `20261119000000_foto_ultimo_check.sql`, `20261120000000_preparazione_chiamata.sql`, `20261121000000_nota_video_formattata.sql`, `20261122000000_check_misure_percorso.sql`, `20261125000000_misure_staff_data_futura.sql`, `20261125100000_percorso_3_mesi.sql`, `20261129000000_tipo_appuntamento.sql`; test pgTAP da `20_notifiche.sql` a `32_tipo_appuntamento.sql`.
- Job di pg_cron per i promemoria (serale, misure, percorso, foto, preparazione): URL dell'app e `CRON_SECRET` vanno salvati nel **Vault** di ogni progetto (`docs/operativita.md`, sezione 8).
- `pdfjs-dist` 6.3.289 al posto di react-pdf; asset in `public/pdfjs` copiati da `scripts/copy-pdfjs-assets.mjs`. Tiptap per gli editor di note cliniche e video.
- Nuovi test e2e: percorsi, note cliniche, foto, preparazione, video, nota video, visualizzatore PDF, schermata di avvio iOS, notifiche, trascina giù per aggiornare.
- Nuovi valori `DA CONFERMARE`: formati e peso delle foto, orari dei promemoria delle foto e della preparazione.

## [1.2.0] - 2026-11-03

Nuova interfaccia per tutte le schermate, peso, spalle e altezza del cliente, attivazione più robusta e app installata con il marchio dello studio.

### Aggiunto

- Peso tra le misure periodiche (in kg, ogni 30 giorni, come le circonferenze) e nuova circonferenza delle spalle.
- Altezza del cliente: dato anagrafico obbligatorio all'attivazione, modificabile dal cliente nel profilo e dallo staff nella scheda; il nutrizionista la vede accanto a peso e circonferenze e nel dettaglio di ogni misura (se manca, il collegamento porta al profilo).
- Home del cliente con le card degli altri file in corso (uno per categoria, con "Nuovo" finché non è aperto) oltre al file in evidenza (C5).
- Informativa privacy leggibile in un pannello durante l'attivazione, con il pulsante "Ho letto l'informativa"; la pagina `/privacy` ha i pulsanti per chiuderla.
- Favicon generata dal logo dello studio; schermata di avvio con logo e nome dello studio su iPhone e, subito dopo quella di sistema, su Android.

### Modificato

- Interfaccia di area cliente, area del nutrizionista e pagine di accesso portata al nuovo mockup (`docs/mockups/mockup.html`): colori derivati da quello dello studio, intestazioni e menu del cliente, card del tracking con mini-grafici, elenchi raggruppati, dialog e pulsanti ridisegnati.
- Nella scheda Tracking dello staff i grafici e i pulsanti delle card sono allineati anche quando una card non ha variazione, nota o voto.
- "Circ. Gluteo" si chiama ora "Circ. Fianchi"; la sezione diventa "Peso e circonferenze" e l'avviso parla di "misure in ritardo".
- Email obbligatoria all'attivazione, così ogni cliente può accedere e recuperare la password da solo.
- Messaggio dell'invito WhatsApp: "{studio} e il suo team ti invitano ad attivare l'account".
- Il titolo della scheda del browser è il nome dello studio (prima "Area riservata").

### Corretto

- Dopo l'attivazione l'app poteva restare nell'account usato in precedenza sullo stesso telefono: ora la sessione precedente viene chiusa e si entra con il nuovo account, oppure si torna al login.
- I link degli inviti generati su Netlify non possono più puntare a un indirizzo locale (la build si ferma).

### Sviluppo

- Migrazioni `20261102000000_misure_peso_spalle.sql` (peso, spalle, nome "Fianchi"; la chiave resta `circ_glutes`) e `20261102100000_altezza.sql` (`clients.height_cm`, viste, `guard_client`, `update_my_client_profile`, `activate_client`); test pgTAP `19_altezza.sql`.
- Schemi condivisi dell'altezza in `height.schema.ts`; immagini di avvio per iOS da `src/app/splash/[size]/route.tsx`; `LaunchSplash` per Android.
- Nuovi valori `DA CONFERMARE`: limiti del peso (20–300 kg), delle spalle (10–250 cm) e dell'altezza (100–230 cm).

## [1.1.0] - 2026-10-30

Il nutrizionista può inserire e correggere le registrazioni del tracking dei clienti.

### Aggiunto

- Inserimento di circonferenze, allenamenti e voti delle abitudini dalla scheda Tracking del cliente ("Aggiungi registrazione"), in ogni fase e anche prima dell'attivazione dell'account (A-15).
- Correzione ed eliminazione di qualsiasi registrazione da parte dello staff (T-03).
- Autore di ogni registrazione salvato dal database (cliente o nutrizionista) ed etichette "Inserita dal nutrizionista" / "Modificata dal nutrizionista" visibili in entrambe le aree (A-16).
- Pannelli dal basso su smartphone per inserimento e correzioni; grafici con tooltip al tocco e assi leggibili su schermi stretti (A-17, NF-08).

### Modificato

- Il cliente modifica ed elimina solo le registrazioni inserite da lui; nel check-in i voti inseriti dal nutrizionista compaiono bloccati.
- Lo storico delle registrazioni usa lo stesso elenco nelle due aree (la tabella dello storico admin è stata rimossa).

### Sviluppo

- Migrazione `20261030000000_tracking_autore.sql` (colonne dell'autore, policy aggiornate, `save_daily_checkin` rispetta le registrazioni dello staff) e test pgTAP `18_tracking_autore.sql`.
- Regola unica dei permessi in `src/lib/domain/tracking/permissions.ts`; test e2e `e2e/tracking-staff.spec.ts` su viewport da smartphone.

## [1.0.0] - 2026-10-30

Prima versione completa: area del nutrizionista, area del cliente installabile come app, notifiche push, strumenti GDPR e preparazione alla produzione.

### Aggiunto

#### Accesso e branding

- Login con email o cellulare, recupero e nuova password via email (link verificato solo all'invio del modulo, così l'anteprima dei client di posta non lo consuma).
- Smistamento per ruolo su tre livelli: proxy, controllo nei layout di area, Row Level Security.
- Branding per studio letto dal database (nome, logo, colore principale), con colore del testo scelto per il contrasto; icone dell'app e manifest generati dallo studio (A-14).
- Impostazioni dello studio con anteprima per il cliente.

#### Clienti (area del nutrizionista)

- Elenco clienti con stato, fase, ultimo file e ultima misura in una sola query; filtri, ricerca e conteggi a faccette nell'URL (NF-11).
- Creazione di un cliente nuovo o già seguito (A-04) e import da CSV con anteprima, correzioni e scarti motivati, inserimento atomico (A-05).
- Scheda cliente con profilo, file e tracking; modifica di contatti e dati, disattivazione e riattivazione dell'account (A-06, A-07).
- Fasi del percorso (Onboarding, In percorso, In pausa, Concluso) con storico delle transizioni (ST-01…ST-04).

#### Inviti e attivazione

- Invito via WhatsApp con link monouso valido 14 giorni; un nuovo invito revoca i precedenti (N-01, N-02).
- Pagina di attivazione con correzione dei dati, scelta della password e consensi separati per informativa e dati sanitari (C-08, NF-06); un nuovo link a un cliente già attivo serve a reimpostare la password.

#### File

- Caricamento di PDF fino a 10 MB direttamente su Storage con avanzamento, verificato sul server prima della pubblicazione.
- Categorie, data di validità, nota, file "in corso" e archivio; badge "Nuovo" fino alla prima apertura.
- Apertura e download tramite URL firmati di 60 secondi, solo dopo il controllo dei permessi (C-05, NF-02); in Onboarding il cliente non vede i file (C-09).
- Eliminazione dei file (A-11).

#### Tracking

- Circonferenze con scadenza a 30 giorni, abitudini giornaliere (acqua, passi, sonno) con un voto rispetto all'obiettivo e allenamenti (T-01…T-08).
- Check-in giornaliero di oggi o di ieri, salvato in modo atomico (T-06).
- Grafici con tabella equivalente per gli screen reader, storico e correzione delle registrazioni.
- Obiettivi personali delle abitudini, impostati dal nutrizionista (T-07); consultazione del tracking dalla scheda cliente (A-12, A-13).
- Scrittura consentita solo In percorso; In pausa e Concluso in sola lettura.

#### Profilo e sessione

- Profilo del cliente (nome, cognome, data di nascita) e del professionista (titolo, nome, cognome) (C-07).
- Cambio email con doppia conferma, cambio password con chiusura delle altre sessioni.
- "Esci" ed "Esci da tutti i dispositivi"; una sessione chiusa non legge più dati, anche con un token ancora valido.
- Nessun dato visibile dopo il logout (no-store, back/forward cache, navigazione con replace); sessione scaduta riconosciuta anche nelle Server Actions.

#### App installabile e notifiche push

- Service worker con scope `/app` che mette in cache solo la pagina offline, mai pagine o dati.
- Guida all'installazione per iPhone, Android e desktop (C3) e banner per attivare le notifiche (C5).
- Notifica push alla pubblicazione di un file, con testo generico e senza dati sanitari (N-04, N-05, N-06); al tocco l'app si apre sulla home ricaricata.

#### Sicurezza, accessibilità e GDPR

- Header di sicurezza: CSP, HSTS, `X-Frame-Options`, `Permissions-Policy` restrittiva.
- Accessibilità WCAG 2.1 AA verificata con axe su entrambe le aree e con colori dello studio chiari e scuri (NF-09).
- Registro dei consensi non modificabile; pagina `/privacy`.
- Script per l'esportazione dei dati di un cliente (`client:export`), la cancellazione completa (`client:delete`) e il backup dello Storage (`storage:backup`).
- Manutenzione giornaliera (GitHub Action): keep-alive di Supabase, pulizia dei caricamenti non confermati e degli inviti scaduti.
- Email di Auth in italiano con il nome dello studio, inviate tramite SMTP dedicato (N-07).

#### Sviluppo

- Migrazioni Supabase da `20261011000000_schema_iniziale.sql` a `20261029200000_manutenzione.sql`, con RLS su ogni tabella.
- Test pgTAP del database, Vitest per funzioni pure e service, Playwright per i flussi principali, la sicurezza e l'accessibilità.
- Seed di sviluppo con due studi e clienti inventati; script `studio:create` e `seed:files`.

### Note per la messa in produzione

Il codice della 1.0 è completo, ma prima di usarlo con clienti e dati sanitari reali restano aperte queste questioni (elenco aggiornato in `CLAUDE.md`, sezione "Valori da confermare e questioni aperte"):

- regione UE delle funzioni Netlify, oppure valutazione del trasferimento dei dati (NF-04);
- testi dell'informativa privacy, tempi di conservazione e DPA con Supabase, Netlify e Brevo, da verificare con il consulente;
- progetto Supabase di produzione allineato alle migrazioni, dominio e DNS per l'email, provider Phone e registrazioni pubbliche disattivate;
- checklist su iPhone e Android reali (`docs/checklist-dispositivi.md`);
- valori `DA CONFERMARE` (limiti delle circonferenze, obiettivi predefiniti e limiti degli obiettivi personali).

[Non rilasciato]: https://github.com/mgondolini/bionutriapp/compare/v1.3.0...HEAD
[1.3.0]: https://github.com/mgondolini/bionutriapp/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/mgondolini/bionutriapp/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/mgondolini/bionutriapp/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/mgondolini/bionutriapp/releases/tag/v1.0.0
