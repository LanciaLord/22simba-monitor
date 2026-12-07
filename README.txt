22SIMBA — controllo VIP Early Entry Parterre

STATO: distribuzione GitHub in preparazione; esecuzione cloud da verificare.

Obiettivo: cercare almeno un biglietto del pacchetto VIP Early Entry Parterre
per il 20 ottobre 2027, evento TicketOne 22409137. Obiettivo finale: due biglietti.
Controlla TicketOne e il widget fanSALE presente nella stessa pagina.
Non invia notifiche e non mette biglietti nel carrello.

Esecuzione: npm install; npx playwright install --with-deps chromium
Singolo controllo: npm run check
Controllo continuo: npm start (intervallo di 300 secondi tra gli inizi dei controlli).
Le dipendenze devono essere installate prima dell'esecuzione.
Per il container usare un host che supporti Chromium sandbox e utenti non root.
Se l'host non lo supporta, non disabilitare automaticamente il sandbox: scegliere
un ambiente compatibile.

Risultati: data/latest.json e data/history.jsonl. Conservare data su un volume
persistente del server. Gli errori e le letture ambigue producono unknown,
mai un falso "esaurito". Ogni esecuzione scrive un risultato nel log del server,
senza creare messaggi nella chat e senza usare il modello Codex.

Verifiche eseguite: pagina reale letta attraverso il browser Codex; VIP a 89 euro,
Sold out; widget fanSALE caricato con solo invito a vendere, senza offerte.
Test automatici della classificazione: npm test.
Il programma completo non è ancora stato eseguito da un server cloud.
Il riconoscimento di disponibilità e offerte VIP positive deve essere verificato
su un'offerta reale; i test usano casi simulati. La struttura del sito può cambiare.
Blocchi del sito, timeout o CAPTCHA non vengono aggirati e restano unknown.

Manca per attivarlo a PC spento:
1. Scegliere/collegare un account cloud e verificare eventuali costi/limiti.
2. Distribuire il programma e verificare una prima esecuzione reale e una seconda
   dopo 10 minuti; verificare lettura di TicketOne e fanSALE.
3. Solo dopo dichiarare il monitoraggio attivo.
4. Collegare in seguito l'allarme per iPhone.
