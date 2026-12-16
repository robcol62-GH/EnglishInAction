ENGLISH IN ACTION – VERSION 0.1
AT THE CAFÉ

CONTENUTO
- index.html
- style.css
- app.js

COME PROVARLO SU WINDOWS
1. Estrai la cartella EnglishInAction_0.1.
2. Apri la cartella.
3. Il modo consigliato è avviare un piccolo server locale:
   - Apri il Terminale/Prompt dei comandi dentro la cartella.
   - Se Python è installato, esegui: py -m http.server 8000
   - Apri Chrome e visita: http://localhost:8000
4. Premi "TALK TO THE WAITER" e consenti l'accesso al microfono.
5. Parla in inglese. La trascrizione riconosciuta appare in "WHAT THE SYSTEM HEARD".

NOTE IMPORTANTI
- Prototipo didattico iniziale, non ancora un assistente AI libero.
- Le risposte sono gestite da regole JavaScript semplici e trasparenti.
- Il sistema reagisce al testo riconosciuto dal browser; non corregge intenzionalmente la trascrizione.
- Il riconoscimento Web Speech può dipendere da un servizio online del browser e dalla connessione. Non è garantito che funzioni offline o in ogni browser.
- La sintesi vocale usa la voce inglese disponibile sul dispositivo/browser.
- Non vengono salvati dati o conversazioni da questo codice.
- Prima di usarlo con una classe, testare microfono, browser e rete sui dispositivi della scuola.

PROSSIMI PASSI
1. Testare riconoscimento e risposta su Chrome.
2. Verificare come vengono trattate parole con suoni simili.
3. Ampliare le reazioni del barista.
4. Valutare solo dopo i test se e come aggiungere un motore conversazionale più flessibile, mantenendo il vincolo di costo zero.
