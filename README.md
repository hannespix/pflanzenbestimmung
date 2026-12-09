# Pflanzenkenntnis — Gärtnerberufe

Zwei **eigenständige HTML-Werkzeuge** rund um die Pflanzenkenntnis-Prüfung der
**Gärtnerberufe** — für alle sieben Gärtner-Fachrichtungen und die jeweiligen
Fachwerker, aus **einer** gemeinsamen Pflanzendatenbank gebaut. Jedes Werkzeug ist **eine einzige
HTML-Datei ohne externe Ressourcen**: Sie rechnet komplett im Browser, lädt nichts
nach und funktioniert nach dem ersten Aufruf **auch ohne Internetverbindung** — ob
online aufgerufen, als App installiert oder als Datei per `file://` geöffnet:

- **`pflanzenkenntnis.html` — Prüfungswerkzeug (für Prüfende).** Prüfungslisten
  ziehen, Prüfungsbogen und Musterlösung drucken, Noten rechnen, Prüfungen nach
  Datum speichern.
- **`pflanzen-lernen.html` — Lern-Tool (für Azubis).** Dieselben Pflanzenlisten
  zum Üben: Karteikarten mit Spaced-Repetition (Leitner), Multiple-Choice-Quiz, Bilder-Quiz
  und Selbst eingeben — **keine** Prüfungslisten-Erstellung, **kein** Notenschlüssel.
  Bewusst nur eine **Lernhilfe für die botanischen Namen**: Pflanzen lernt man draußen an
  der echten Pflanze; das Werkzeug unterstützt beim Wiederholen und Nachschlagen und ersetzt
  die praktische Pflanzenkunde nicht (steht so auch in Einführung und Hilfe).

Die **Wurzel** (`index.html`) ist das Lern-Tool (dieselbe Datei wie
`pflanzen-lernen.html`); Prüfende erreichen ihr Werkzeug über `/pruefung` bzw.
`pflanzenkenntnis.html`. Nur das Prüfungswerkzeug verlinkt zur Lernversion – das
Lern-Tool ist für Azubis bewusst eine Sackgasse. Von jeder Seite führt eine Fußzeile
zu **Impressum & Datenschutz** (`rechtliches.html`).

> Zuständige Stelle: Regierungspräsidium Freiburg · Abschlussprüfung Gärtner/in
> und Fachwerker/in.

Arbeitsanweisungen für die Weiterentwicklung mit Claude Code stehen in
[`CLAUDE.md`](./CLAUDE.md).

---

## Prüfungswerkzeug (`pflanzenkenntnis.html`)

- **Fachrichtung + Ausbildung wählen** (7 Fachrichtungen × Gärtner/in 20 Pflanzen
  / Fachwerker/in 15 Pflanzen = 14 Profile). Jedes Profil hat eigene Liste,
  eigenes Bewertungsschema und eigenen Notenschlüssel — getrennt im Browser
  gespeichert.
- **Hinterlegte Listen** (Seeds) — sofort einsatzbereit, ohne Datei zu laden.
- **Intelligenter Excel-Import** — erkennt Kopfzeile automatisch, trennt Gattung
  (erstes Wort) und Art (Rest inkl. `var.`/`ssp.`/Gruppen), übernimmt Familie,
  deutschen Namen, ZP-Kennzeichen und Kategorie-Überschriften.
- **Zufällig ziehen** (Profil-Anzahl als Vorgabe) oder manuell anhaken, Reihenfolge
  mischen.
- **Auswahl · Bogen-Vorschau (bearbeiten):** eine Extra-Ansicht der aktuellen
  Auswahl – Reihenfolge per ▲▼ (= Spaltenreihenfolge auf dem Bogen), Arten
  bearbeiten (öffnet die Art; Änderungen inkl. Bemerkungen und Synonyme werden in
  die Liste/DB übernommen), aus der Auswahl entfernen oder Arten (bestehend/neu)
  ergänzen.
- **Einstellungen:** Kopf des Bogens anpassbar – Titel, **zuständige Stelle**
  (zwei Zeilen) und der Vermerk auf der Musterlösung; damit auch andere zuständige
  Stellen als das RP Freiburg das Werkzeug nutzen können (geräteweit gespeichert).
- **Druck:** Prüfungsbogen (leer) und Musterlösung (gefüllt, mit Punktespalte); die Musterlösung
  auf Wunsch **sparsam** (ohne Farbflächen, kompakt – Schalter im Druck-Dialog, wird gemerkt).
  Spalten und Punkte richten sich nach dem Prüfungsschema des Profils.
- **Excel-Export** (dritte Variante im Druck-Dialog, auch für gespeicherte Prüfungen): die
  Pflanzenliste der Prüfung als `.xlsx` mit drei Blättern – **Pflanzenliste** (Gattung, Art,
  Familie, deutscher Name, Kategorie, ZP, Synonyme; filterbar), **Bogen** (leerer Bogen in
  Schema-Reihenfolge mit Punktespalte; Gesamtpunkte, Prozent und Note nach dem linearen
  BW-Schlüssel als Formeln) und **Info** (Titel, Fachrichtung, Datum, Bewertung, Notenschlüssel,
  zuständige Stelle). Geschrieben ohne Bibliothek (eigener kleiner `.xlsx`-Schreiber in
  `src/shared.js`: fixierte Kopfzeile, Autofilter, Spaltenbreiten, botanische Namen kursiv) – ohne Netz.
- **Gesamt-Export** (Verwaltung → Liste → »Excel exportieren«): die **ganze Liste des Profils** als
  saubere `.xlsx`-Tabelle (Gattung, Art, Familie, deutscher Name, Kategorie, ZP, Synonyme,
  Bemerkungen; Reihenfolge wie in der Liste, unabhängig von Suche und Filter) plus Blatt »Info«
  (Profil, Artenzahl, Stand). Am Tablet über das Teilen-Menü.
- **Prüfungen speichern (nach Prüfungsdatum):** eine gezogene Liste als
  Momentaufnahme (samt Schema) unter einem Prüfungsdatum sichern – im Tool
  wieder **laden**, **kopieren** (z. B. für den nächsten Prüfungstag), nach dem
  Bearbeiten **aktualisieren**, erneut **drucken** (Bogen/Musterlösung) oder als
  **`.json` herunterladen**. Bleibt exakt reproduzierbar, auch wenn die
  Profil-Liste später geändert wird. Die `.json` lässt sich auf einem **anderen
  Gerät importieren** (»Prüfung importieren« im Prüfungen-Panel oder »JSON
  laden«); beim **Laden** dort fehlende Arten werden automatisch in die
  Profil-Liste übernommen – die Prüfung ist damit überall vollständig nutzbar.
- **Prüfungsschema** einstellbar: welche Felder mit wie vielen Punkten (auch
  Nachkommastellen wie 0,5) bewertet werden, in **welcher Reihenfolge** (▲▼ –
  bestimmt die Spaltenfolge auf dem Bogen) und wie viele Pflanzen je Prüfung.
- **Notenrechner** mit dem **linearen Punkteschlüssel** nach § 12 VOAPLandw (siehe »Notenschlüssel
  und Quelle« unten; ein IHK-Schlüssel wird bewusst nicht angeboten); Grenzen editierbar; zeigt
  Dezimalnote, Notenstufe, Prozent und die Punktbereiche.
- **Browser-Speicher** (localStorage) je Profil, **Sicherung als `.json`**
  (enthält die Profilliste **sowie die gespeicherten Prüfungen und die
  Einstellungen**). **»JSON laden« erkennt den Dateityp automatisch:** eine
  Gesamt-Sicherung wird komplett wiederhergestellt (inkl. Wechsel zum
  gesicherten Profil), eine einzelne Prüfungs-`.json` wird nur den gespeicherten
  Prüfungen hinzugefügt. **Zurücksetzen** auf die hinterlegte Liste. In
  Kiosk-/Sandbox-Umgebungen ohne localStorage bleiben Änderungen wenigstens für
  die laufende Sitzung erhalten.
- **Hilfe & Tooltips:** eingebaute Kurzanleitung (Fragezeichen-Knopf oben rechts) mit Erklärung
  jeder Funktion; nahezu jede Schaltfläche und jedes Feld hat einen erklärenden
  Tooltip.
- **Barrierearm, druckoptimiert (A4)**, herbarium-nahe Gestaltung.

---

## Lern-Tool (`pflanzen-lernen.html`)

Für Auszubildende zum **Üben** derselben Pflanzenlisten — ohne Prüfungslisten-
Erstellung und ohne Noten. Fachrichtung und Ausbildung werden oben gewählt (dieselben
14 Profile und Listen wie im Prüfungswerkzeug). Das Lern-Tool verlinkt bewusst **nicht**
auf das Prüfungswerkzeug (Einbahnstraße – Azubis sollen es nicht sehen).

- **Ein-Knopf-Start (»Weiter lernen«):** Die geführte Lektion zeigt **jede Pflanze als
  Bild**; wie man antwortet, richtet sich nach dem Lernstand der Art – bis Stufe 2 aus
  **vier Namen wählen**, ab Stufe 3 die Namen **selbst eingeben wie in der Prüfung**. Eine
  Auswahlfrage ohne Bild kommt nur für eine **einzelne** Art, zu der es gar kein Bild gibt
  (oder ohne Internet). Die fünf Modi bleiben unter »Selbst wählen« erreichbar.
- **Probeprüfung (zweiter Knopf):** wie am Prüfungstag – so viele Pflanzen wie auf dem Bogen
  (Gärtner 20, Fachwerker 15), zufällig aus der ganzen Liste, jede als Bild, zu jeder alle
  bewerteten Felder des Bogens zum Eingeben (Punkte der Fachrichtung, Schreibfehler halb,
  keine zweite Chance). Am Ende Punkte, Prozent und die **Dezimalnote nach dem linearen
  Punkteschlüssel** (§ 12 VOAPLandw: Note = 6 − 5 × Punkte ÷ Höchstpunkte). Zählt in den Lernstand, teilbar als Duell.
  Das Segment **»nur ZP«** am selben Knopf zieht nur aus den für die Zwischenprüfung markierten
  Arten (fehlt bei Listen ohne ZP-Markierung). Beim Eingeben zählen die Kürzel der botanischen
  Ränge gleich: *ssp.* und *subsp.* sind beides zulässige Abkürzungen der Unterart (ebenso
  *f.*/*forma*, *var.*/*varietas*) – kein Abzug, kein Hinweis.
- **Fortschritt statt Punktekonto:** Die Gärtner-Laufbahn (Keimling → … → Meistergärtner/in)
  richtet sich allein nach dem Lernstand (angefangene Arten, dann der Anteil, der »sitzt«);
  Erfahrungspunkte gibt es nicht mehr. Eine Lernserie zählt Tage mit mindestens 20 Karten.
  Hell/Dunkel folgt der Systemeinstellung (kein eigener Schalter).
- **Lernstand sichern & übertragen:** »Sichern« neben dem Herbarium schreibt den gesamten
  Lernstand (alle Berufe: Stufen, Fälligkeiten, Herbarium, Lernserie) in eine Datei
  `pflanze-bw-lernstand-<Name>-<Datum>.pbwl` – kompakt gepackt, verwürfelt, mit Prüfsumme
  (kein Klartext; eine veränderte Datei lädt nicht). »Datei laden« liest sie auf einem anderen
  Gerät: gleicher Name → zusammenführen (je Art die höhere Stufe), leeres Gerät → übernehmen
  (samt Beruf), anderer Name → nur ersetzen nach Rückfrage. Am Handy läuft das Speichern über das
  Teilen-Menü des Systems.
- **Feste, prüfungsnahe Lernrichtung:** Wie in der Abschlussprüfung erkennt man die
  Pflanze (der greifbarste bildlose Anker ist ihr **deutscher Name**) und nennt die
  **botanische Identität**: **Gattung, Art, Familie**. Genau diese Richtung üben alle
  Modi – kein verwirrendes Richtungs-Dropdown.
- **Fünf Lernmodi:**
  - **Karteikarten** mit **Spaced-Repetition (Leitner-Boxen 1–5).** **Vorne nur der
    deutsche Name**; nach dem Umdrehen zeigt die **Rückseite** den botanischen Namen
    (kursiv) und – klar beschriftet – **Gattung · Art · Familie** (mit deutschem
    Familiennamen) sowie Synonyme. Dann selbst einschätzen: »Nochmal« (heute nochmal) ·
    »Unsicher« (bald) · »Gewusst« (in einigen Tagen). Jede Bewertung plant die Karte
    sofort neu ein – Intervalle 1/3/7/16/35 Tage, und **jeder Knopf zeigt an, wann die
    Karte wiederkommt**. »Nochmal« bringt sie zusätzlich in derselben Sitzung erneut;
    »sitzt« ab Box 4.
  - **Multiple-Choice-Quiz** – zum deutschen Namen den richtigen **botanischen Namen**
    unter plausiblen Ablenkern (bevorzugt aus **demselben Thema**).
  - **Selbst eingeben** – zum deutschen Namen den **botanischen Namen** per Tastatur eingeben;
    tippfehlertolerant (kleine Abweichungen zählen als richtig), Gattung und Art werden
    getrennt geprüft. Ist der **deutsche Name** gesucht, zählt jedes in der Liste
    geführte **Synonym**, Bindestriche/Leerzeichen sind egal, und die zusammengezogenen
    Schreibweisen der Listen werden aufgelöst: »Knollen- / Gemüsefenchel« nimmt
    *Knollenfenchel* **und** *Gemüsefenchel*, »Krauser / gewöhnlicher Rhabarber« beide
    Vollformen sowie das **Grundwort allein** (*Rhabarber*) – letzteres nur, wenn die Liste
    keine zweite Art mit diesem Grundwort führt (bei *Birke* oder *Ahorn* also nicht).
    Ein blankes Adjektiv (»Krauser«) zählt nie.
  - **Bilder** (zusätzlicher Modus, **braucht Internet**) – **die Pflanze am Bild
    erkennen:** zu sehen ist nur ein Bild, sonst nichts. Im Modus »Bilder« wählt man aus
    **vier Namen**; die Namen zum Bild **selbst eingeben – »wie in der Prüfung«** – übt die
    geführte Lektion (ab Stufe 3) und die **Probeprüfung**: dann steht unter dem Bild für jede
    bewertete Spalte ein eigenes Feld (Gattung, Art, Familie, Deutscher Name) mit den
    **Punkten der Fachrichtung**, es gibt **Teilpunkte** und feldweise Rückmeldung. Das ist am
    nächsten an der Prüfung, wo die Pflanze vor einem steht. Nach der Antwort erscheinen der deutsche Name und der **Bildnachweis**
    (Urheber + Lizenz). Die Bilder kommen von **Wikimedia Commons und Wikipedia**,
    ersatzweise von **iNaturalist** (nur Beobachtungsfotos mit freier Lizenz, mit Nachweis);
    geladen wird **erst beim Start des Modus**. Ohne Netz sagt der Modus das klar –
    **die vier anderen Modi laufen ohne Internet weiter**. Gesucht wird **vom Genauen
    zum Groben** (Taxon-Kategorie der Art bzw. Sorte zuerst); Bilder, die eine **andere
    Art** derselben Gattung nennen, Verbreitungskarten und Diagramme werden aussortiert;
    alte Tafeln und Herbarbelege nur, solange es ein Foto gibt – sonst sind sie der
    gekennzeichnete Notnagel (»Zeichnung · kein Foto verfügbar«). Steht neben einer Sorte auch die Art selbst in der Liste (Tomate ↔
    Kirschtomate), wird **kein Bild auf Artniveau** angeboten; findet sich nichts
    Passendes, kommt nur diese eine Art als Auswahlfrage am Namen statt eines falschen
    Bildes. **Sammeleinträge** (»Fuchsia Cultivars«, »Begonia Elatior-Gruppe«) zeigen die
    Gattung in einer **Gartenform** – bei Gruppen genau diese –, eine Wildart nur, wenn sich
    keine Gartenform findet.
- **Liste / Nachschlagen:** ein vierter Tab zeigt **alle** Arten des Profils –
  wahlweise **A–Z** (botanisch/deutsch), nach **Thema** oder nach botanischer
  **Familie** – und **durchsuchbar** (Name, Familie, Synonym; akzent-tolerant). Ein Klick auf eine Art öffnet direkt das Info-Modal
  (Quellen-Links + optionale Online-Infos). Familien lassen sich hier zusätzlich über
  die Familien-Steckbriefe (ℹ) vertiefen. Neben »Liste drucken« speichert **»Excel«** die
  aktuell gefilterte Liste als `.xlsx`-Tabelle (eine Zeile je Art, in der Themen-Ansicht mit
  Thema-Spalte, Familie und Synonyme dazu; Spalten wie beim Drucken gewählt) – zum Sortieren,
  Filtern oder Weitergeben, am Handy über das Teilen-Menü; geschrieben ohne Bibliothek.
- **Thematische Ordnung (wie im Unterricht):** Die Prüfungslisten sind alphabetisch,
  gelernt wird aber nach **Themen** – »große Laubbäume«, »Bodendecker & Zwergsträucher«,
  »Steinobst« … Das Lern-Tool ordnet jede Art zur Laufzeit einem Thema zu: **Gehölze**
  kuratiert nach Verwendung (große Laubbäume · Kleinbäume & Großsträucher · Blüten- &
  Ziersträucher · immergrüne Laubgehölze · Bodendecker & Zwergsträucher · Kletterpflanzen ·
  Rosen · Nadelbäume · Zwerg- & Kriechkoniferen), in den **Obstbau**-Profilen nach Obstart
  (Kern-, Stein-, Beeren-, Schalenobst …), sonst nach der Pflanzengruppe der Liste
  (Stauden, Gräser, Farne, Zwiebel- und Knollenpflanzen, Gemüse …). Die Seeds bleiben
  unverändert – die Zuordnung ist Anzeigelogik.
- **Abfragerichtung wählbar** (»Optionen · Abfrage«): Standard ist die Prüfungsrichtung
  **deutscher Name → botanisch**; umschaltbar auf **botanisch → deutscher Name**. Im
  **Bilder**-Modus ist die Aufgabe fest: **Bild → voller Name** (botanisch + deutsch).
  Beim Eingeben zählt jede in der Liste geführte Schreibweise (auch ohne Bindestrich).
- **Lernstoff eingrenzen** (»Optionen · Lernstoff«): **alle Arten**, ein **Thema** oder eine
  **Pflanzenfamilie** (jeweils mit Artenzahl), dazu optional nur **ZP-relevante** Arten;
  Sitzungslänge einstellbar.
- **»nur Prüfungsstoff« (Fachwerker):** ein optionaler Schalter, der **nur bei
  Fachwerker-Profilen** erscheint. Ist er an, zeigen Karteikarten und Liste nur
  **Deutscher Name, Gattung und Art** – **Familie und Synonyme werden ausgeblendet**,
  weil die Fachwerker-Abschlussprüfung genau diese Felder abfragt. Das reduziert die
  Informationsflut aufs Prüfungsrelevante; die Info-Links (ℹ) bleiben erhalten.
- **Hinweis vor den Lektionen:** Direkt unter »Sitzung starten« steht kurz und
  sichtbar, dass Karteikarten, Quizfragen, Bildauswahl und thematische Zuordnung
  automatisch – teils mithilfe generativer KI – erzeugt werden, dass keine Gewähr und
  keine Haftung für Richtigkeit übernommen wird und allein die offiziellen
  Prüfungslisten verbindlich sind.
- **Fortschritt bleibt erhalten** (localStorage, je Profil getrennt, Namensraum
  `pflanzenlernen.`) – die Leitner-Boxen und Fälligkeiten überleben das Schließen.
- **Mehr zur Pflanze (ℹ):** Zu jeder Art öffnet ein Info-Modal kuratierte Links zu
  geprüften, neutralen Pflanzenquellen (Wikipedia, NaturaDB, iNaturalist;
  öffnen in neuem Tab, also offline-rein).
  **Wikipedia** sucht **fein** (voller Name inkl. Sorte/Unterart – Wikipedia löst das
  sauber auf); die **anderen** Quellen suchen **grob** mit dem reinen Binom (Gattung +
  Art), weil sie bei zu feiner Suche oft nichts finden (mehrere Treffer sind dort ok).
  Optional holt »Online-Infos laden« per Wikipedia einen deutschen Kurztext samt
  Vorschaubild direkt ins Modal (nur online; funktioniert auch als lokale Datei, da
  ohne CORS-Umweg geladen wird; Quelle CC BY-SA).
- **Lernduell – teilen & herausfordern:** Nach einer **Quiz-** oder **Tipp-Sitzung**
  lässt sich das Ergebnis mit einem Klick **teilen** und Kollegen **herausfordern** –
  per **Teilen-Knopf** (Web-Share, mobil inkl. WhatsApp), **WhatsApp** direkt oder
  **Link kopieren**. Der Link enthält **genau dieselbe Lektion** (gleiche Karten,
  gleiche Fragen) samt Trefferquote; wer ihn öffnet, sieht ein Herausforderungs-Banner,
  spielt exakt dieselben Karten und bekommt am Ende einen **Vergleich** (wer liegt
  vorn?) mit »Ergebnis zurückschicken« für die Revanche. Alles **offline** – der Link
  trägt die Lektion selbst; es wird nichts nachgeladen.
- **Hilfe & Tooltips:** eingebauter »Hilfe«-Knopf mit Kurzanleitung und Erklärung
  aller Modi und Einstellungen; nahezu jedes Feld hat einen erklärenden Tooltip.
- Gleiche Leitplanken: **keine externen Ressourcen** (der Lernkern braucht **nie**
  Internet; nur die optionalen »Online-Infos« oben sind eine bewusste, opt-in Ausnahme), kein
  CDN, kein Framework, deutschsprachig, mobiltauglich. Baut **ohne** SheetJS (kein
  Excel-Import nötig) und ist dadurch deutlich kleiner.

---

## Nutzung

**Online:** <https://pflanze-bw.de> — nach jedem Merge lädt die `deploy`-Action den
aktuellen Stand automatisch per **SFTP** auf den eigenen Webspace. Pull Requests
werden zusätzlich als **Vorschau** unter `…/vorschau/pr-<Nummer>/` veröffentlicht, so
dass die Live-Seite erst beim Merge wechselt (Einrichtung siehe *Deployment* unten).
**Zweitadresse:** <https://hannespix.github.io/pflanzenbestimmung/> — derselbe Stand
liegt parallel auf GitHub Pages, weil manche Firmennetze junge Domains sperren.
Die **Wurzel** ist das Lern-Tool; das Prüfungswerkzeug liegt unter `…/pruefung`
bzw. `…/pflanzenkenntnis.html` und verlinkt zur Lernversion (nicht umgekehrt).

### Deployment (eigener Webspace **und** GitHub Pages)

Der Workflow `.github/workflows/deploy.yml` baut, prüft und veröffentlicht auf **zwei
Kanälen** – beide aus demselben Build, in zwei unabhängigen Jobs (fällt einer aus,
veröffentlicht der andere trotzdem):

| Auslöser | Job `deploy` (Webspace) | Job `pages` (GitHub Pages) |
|---|---|---|
| Push auf `main` (Merge) | Live in das Web-Wurzelverzeichnis | Live auf `…github.io/pflanzenbestimmung/` |
| Pull Request | Vorschau unter `vorschau/pr-<Nummer>/` | — (Pages hat nur eine Fassung) |
| *Run workflow* (manuell) | wie Push | wie Push – auch aus einem Zweig |

**Warum beides?** In manchen Firmennetzen werden neu registrierte Domains gesperrt;
die `github.io`-Adresse bleibt dort erreichbar und dient als Zweitweg zum Ansehen.
Der Pages-Job braucht **kein Secret** – nur die Repository-Berechtigung, die der
Workflow selbst setzt (`pages: write`, `id-token: write`). Steht die Pages-Quelle
noch nicht auf *GitHub Actions*, schaltet `actions/configure-pages` sie beim ersten
Lauf selbst frei (Repository → *Settings* → *Pages* → Source: **GitHub Actions**).

**Einmalig einzurichten** — Repository → *Settings* → *Secrets and variables* → *Actions*:

- Reiter **Secrets** → *New repository secret*: Name `DEPLOY_PASSWORD`, Wert = das
  FTP-/SFTP-Passwort des Webspace-Benutzers. **Mehr ist nicht nötig.**
- Reiter **Variables** (optional, nur wenn die Vorgaben nicht passen):
  `DEPLOY_HOST` (Vorgabe `s179.goserver.host`), `DEPLOY_USER` (`web69`),
  `DEPLOY_PORT` (`22`), `DEPLOY_PATH` (`/home/www/pflanze-bw.de` — das
  Dokumentenverzeichnis der Domain; der SFTP-Login landet **darüber**, ein relativer
  Pfad würde also außerhalb des Web-Verzeichnisses landen), `DEPLOY_PROTO` (`sftp`,
  alternativ `ftps`),
  `DEPLOY_TLS_VERIFY` (`yes`, nur für `ftps` relevant).

Übertragen wird per **SFTP über Port 22** (verschlüsselt); das Passwort steht nur in
der Umgebungsvariablen `LFTP_PASSWORD` und nie in der Kommandozeile. Es wird
**nichts gelöscht** — andere Dateien auf dem Webspace bleiben unberührt, unsere
Dateinamen sind stabil und werden überschrieben.

Hochgeladen werden `index.html`, `pflanzenkenntnis.html`, `pflanzen-lernen.html`,
`rechtliches.html` sowie die PWA-Dateien (`manifest.webmanifest`, `sw.js`, Icons).

**Offline:** `pflanzenkenntnis.html` (Prüfende) bzw. `pflanzen-lernen.html`
(= `index.html`, Azubis) aus dem Repo-Root im Browser öffnen (Doppelklick genügt —
die Dateien sind eigenständig und benötigen kein Internet; für den Fußzeilen-Link
zu `rechtliches.html` (Impressum & Datenschutz) müssen alle im selben Ordner liegen). Identisch
gebaut liegen sie auch unter `dist/`. Änderungen bzw. Lernfortschritt bleiben im
Browser gespeichert.

**Als App installieren (PWA):** Auf der veröffentlichten Seite lässt sich das
Werkzeug **zum Home-Bildschirm hinzufügen** und startet danach wie eine App –
**auch ohne Internet**. Möglich machen das ein *Web App Manifest* und ein
*Service Worker*, der die vier Seiten beim ersten Besuch lokal zwischenspeichert
(reiner Datei-Cache, keine personenbezogenen Daten, nur diese Website). Die
Lern-Tool zeigt dafür unten auf der Seite eine **Leiste »Pflanze-BW als App aufs
Handy«**, solange es nicht als App läuft – mit echtem Knopf **»App installieren«**,
wo der Browser es erlaubt (Android/Chrome, Edge: `beforeinstallprompt`), sonst mit
**»So geht's«** (Weg je Gerät; iOS/Safari: *Teilen → Zum Home-Bildschirm*). Dieselbe
Stelle gibt es in der Einführung beim ersten Besuch und in der Hilfe; läuft die
Seite schon als App, sagt sie das. Auf einem Rechner ohne Angebot (Firefox, Safari)
bleibt die Leiste weg. Die Installation ist freiwillig – der Kern funktioniert
ohnehin offline. Diese Assets (`manifest.webmanifest`, `sw.js`, `icon-*.png`) erzeugt
`build.py` nach `dist/`; beim lokalen `file://`-Aufruf sind sie ohne Belang.

## Build

```bash
python3 build.py                                   # erzeugt dist/ + Root-Verteilkopien (beide Tools, Rechtliches, /pruefung-Weiterleitung)
python3 tools/check_offline.py dist/index.html             # prüft: keine externen Ressourcen
python3 tools/check_offline.py dist/pruefung/index.html
python3 tools/check_offline.py dist/pflanzenkenntnis.html
python3 tools/check_offline.py dist/pflanzen-lernen.html
python3 tools/check_offline.py dist/rechtliches.html
node tests/smoke.mjs                               # Puppeteer-Smoke Prüfungswerkzeug
node tests/learn.mjs                               # Puppeteer-Smoke Lern-Tool
node tests/pwa.mjs                                 # PWA: Manifest + Service Worker + Offline-Cache
node tools/bildcheck.mjs                           # Bildcheck: findet das Bilder-Quiz für jede Art ein Bild? (braucht Internet)
```

Der **Bildcheck** führt die echte Bildsuche des Bilder-Quiz für alle Arten aller Listen gegen
Wikipedia und Wikimedia Commons aus und schreibt einen Bericht (Foto · Zeichnung · Herbarbeleg ·
kein Bild, mit Diagnose) samt Kontaktbogen aller Quiz-Bilder. Am bequemsten läuft er auf GitHub:
*Actions → bildcheck → Run workflow*; das Ergebnis steht in der Zusammenfassung des Laufs und im
Artefakt »bildcheck«.

Neue/aktualisierte Fachrichtungsliste einbauen:

```bash
node tools/xlsx_to_seed.mjs data/<datei>.xlsx <profil-id>   # eine Liste
bash tools/rebuild_seeds.sh                                 # oder alle auf einmal
python3 build.py
```

---

## Repo-Struktur

```
├─ CLAUDE.md                 Arbeitsanweisungen für Claude Code
├─ README.md
├─ build.py                  Template + Logik + Seeds (+ SheetJS)  →  dist/ + Root-Kopien
├─ index.html                Verteilkopie Lern-Tool = Wurzel (versioniert, identisch mit pflanzen-lernen.html)
├─ pflanzenkenntnis.html     Verteilkopie Prüfungswerkzeug (versioniert)
├─ pflanzen-lernen.html      Verteilkopie Lern-Tool (versioniert)
├─ rechtliches.html          Verteilkopie Impressum & Datenschutz (versioniert)
├─ src/
│  ├─ shared.js              gemeinsamer Code beider Werkzeuge (DOM-Helfer, Speicher, Icons, JSONP,
│  │                         Wikipedia-Kandidaten, Namensherleitung, Sorten-/Taxon-Erkennung, Lightbox) –
│  │                         build.py stellt ihn app.js und learn.js voran (ein Skript, ein Geltungsbereich)
│  ├─ template.html          HTML-Gerüst Prüfungswerkzeug (CSS, Platzhalter)
│  ├─ app.js                 Logik Prüfungswerkzeug (Vanilla JS; der geteilte Teil liegt in shared.js)
│  ├─ learn.html             HTML-Gerüst Lern-Tool (CSS, Platzhalter)
│  ├─ learn.js               Logik Lern-Tool (Vanilla JS; der geteilte Teil liegt in shared.js)
│  └─ recht.html             Impressum & Datenschutz (statisch, ohne Seeds/JS)
├─ seeds/
│  └─ <profil-id>.json       Pflanzenliste je Profil (14 Dateien, Name = Profil-ID)
├─ lib/
│  └─ xlsx.full.min.js       SheetJS (nur im Prüfungswerkzeug inline, kein CDN)
├─ tools/
│  ├─ xlsx_to_seed.mjs       Excel → seeds/<id>.json
│  ├─ rebuild_seeds.sh       alle Seeds aus data/<id>.<ext> neu erzeugen
│  ├─ categorize_seeds.py    Wuchsform-Kategorien für Listen ohne eigene Kategorien (offengelegt)
│  ├─ fix_source_gaps.py     offengelegte Ergänzungen/Berichtigungen der Quelllisten
│  ├─ fehlermeldung.py       erzeugt daraus docs/quelllisten-fehlermeldung.md (Meldung an die zuständige Stelle)
│  ├─ bildcheck.mjs          Bildcheck: echte Quiz-Bildsuche für alle Arten (Bericht + Kontaktbogen)
│  └─ check_offline.py       CI-Check: keine externen Ressourcen (Datei als Argument)
├─ tests/
│  ├─ smoke.mjs              Puppeteer-Smoke Prüfungswerkzeug + Rechtliches gegen dist/ (file://)
│  ├─ learn.mjs              Puppeteer-Smoke Lern-Tool gegen dist/ (file://)
│  └─ pwa.mjs                PWA-Test (Manifest, Service Worker, Offline-Cache) über lokalen HTTP-Server
├─ data/                     Quell-Excel je Profil (data/<profil-id>.<ext>)
└─ dist/                     Build-Ergebnis (nicht versioniert)
```

Die Dateien **`index.html`** (Lern-Tool, Wurzel), **`pflanzenkenntnis.html`**,
**`pflanzen-lernen.html`** und **`rechtliches.html`** (Impressum & Datenschutz) im
Repo-Root sind die fertigen Offline-Dateien zum direkten Herunterladen und Öffnen.
`build.py` schreibt sie bei jedem Build byte-identisch zu den Kopien in `dist/` mit
(alle aus derselben Pflanzendatenbank).

---

## Stand

**Alle 14 Profile sind mit hinterlegten Listen bestückt** (2114 Arten gesamt,
820 ZP-relevant). Standardschema 3/3/1/3 (Gärtner 20 / Fachwerker 15 Pflanzen),
linearer Punkteschlüssel (§ 12 VOAPLandw); Abweichungen sind pro Profil im Tool einstellbar.

| Fachrichtung | Gärtner/in | Fachwerker/in |
|---|---:|---:|
| Baumschule | 248 | 80 |
| Friedhofsgärtnerei | 251 | 80 |
| Garten- und Landschaftsbau | 304 | 80 |
| Gemüsebau | 148 | 80 |
| Obstbau | 79 | 54 |
| Staudengärtnerei | 248 | 128 |
| Zierpflanzenbau | 254 | 80 |

**Bewertungsschemata** (Vorgabe der zuständigen Stelle, hart hinterlegt):

- **Fachwerker/in – alle sieben Fachrichtungen:** Deutscher Name 3, Gattung 0,5,
  Art 0,5 = 4 P./Pflanze · 15 Pflanzen = **60 Punkte**; Deutscher Name zuerst.
- **Gärtner/in Garten- und Landschaftsbau:** Gattung 1, Art 1, Deutscher Name 2
  = 4 P./Pflanze · 20 Pflanzen = **80 Punkte**.
- **Gärtner/in Produktionsfachrichtungen** (Baumschule, Friedhofsgärtnerei,
  Gemüsebau, Obstbau, Staudengärtnerei, Zierpflanzenbau): Gattung 3, Art 3,
  Familie 1, Deutscher Name 3 = 10 P./Pflanze · 20 Pflanzen = **200 Punkte**
  (Standardschema).

Alle mit dem linearen Punkteschlüssel; im Tool pro Profil weiter anpassbar.

### Notenschlüssel und Quelle

Maßgeblich für die Gärtnerberufe in Baden-Württemberg ist die **Verordnung des Ministeriums für
Ernährung und Ländlichen Raum über die Durchführung von Abschlussprüfungen in den Ausbildungsberufen
der Landwirtschaft (VOAPLandw) vom 17. November 2008, GBl. S. 414**. § 12 Abs. 1 bewertet
Prüfungsleistungen mit Dezimalnoten, »wobei zur Ermittlung der Noten ein linearer Punkteschlüssel
angewandt werden kann«:

| Dezimalnote | Notenstufe | Anteil der Punkte | bei 200 Punkten |
|---|---|---|---|
| 1,0 bis 1,4 | sehr gut | über 90 % | über 180 |
| 1,5 bis 2,4 | gut | über 70 % bis 90 % | über 140 bis 180 |
| 2,5 bis 3,4 | befriedigend | über 50 % bis 70 % | über 100 bis 140 |
| 3,5 bis 4,4 | ausreichend | über 30 % bis 50 % | über 60 bis 100 |
| 4,5 bis 5,4 | mangelhaft | über 10 % bis 30 % | über 20 bis 60 |
| 5,5 bis 6,0 | ungenügend | bis 10 % | bis 20 |

Das Werkzeug rechnet **Note = 6 − 5 × Punkte ÷ Höchstpunkte** und lässt nach § 12 Abs. 2 die zweite
Dezimale unberücksichtigt (abschneiden, nicht runden: 157 von 200 Punkten ergeben 2,075 und damit
2,0). Die Notenstufe folgt aus der Dezimalnote; genau auf einer Grenze gilt deshalb die schlechtere
Stufe (180 von 200 = 1,5 = gut). Die Verordnung nennt die Notenbereiche und erlaubt den linearen
Schlüssel, die Formel selbst steht dort nicht; sie ist die übliche lineare Umrechnung (100 % = 1,0,
0 % = 6,0). Hintergrund der gleichmäßigen Zuordnung ist der **VGH Baden-Württemberg, Urteil vom
24.1.1979 – XI 1690/76**: »Die Zuordnung der erreichbaren Punkte zu den Notenstufen in einem
Umrechnungsschlüssel muß deshalb grundsätzlich gleichmäßig sein, derart, daß jede Note die gleiche
Spannweite hat«. Geprüft ist der Wortlaut der Verordnung im Gesetzblatt von 2008; ob spätere
Änderungen (zuletzt 2021) § 12 berühren, ist auf landesrecht-bw.de nachzulesen. Das Urteil ist nach
einer Sekundärquelle zitiert.

Roadmap siehe TODO-Liste in [`CLAUDE.md`](./CLAUDE.md).

---

## Lizenz

Der Quellcode steht unter der **GNU General Public License, Version 3 oder später**
(`SPDX-License-Identifier: GPL-3.0-or-later`; Volltext in [`LICENSE`](./LICENSE)).
Copyright © 2026 Hannes Pix. Freie Software **ohne jede Gewähr**: weitergeben, ändern,
anpassen (andere Bundesländer, andere Berufe, eigene Listen) – unter derselben Lizenz,
mit Quellcode und Lizenzhinweis. Die ausgelieferten HTML-Dateien enthalten den
Programmcode unverändert; der Lizenzhinweis steht am Anfang jeder Datei, und die Seite
`rechtliches.html` (Fußzeile beider Werkzeuge) erklärt ihn den Nutzern.

**Nicht unter der GPL** (Einzelheiten in [`THIRD-PARTY-NOTICES.md`](./THIRD-PARTY-NOTICES.md)):

- die **amtlichen Prüfungslisten und Leerbögen** der Regierungspräsidien
  Baden-Württemberg (`data/`, daraus `seeds/`, `data/leerboegen/`) – Material der
  zuständigen Stelle, hier als Grundlage genutzt;
- **SheetJS Community Edition 0.18.5** (`lib/xlsx.full.min.js`, nur Excel-Import) –
  Apache License 2.0, mit der GPL vereinbar; Text in `lib/LICENSE.Apache-2.0.txt`;
- Inhalte, die das Lern-Tool auf Wunsch von **Wikipedia/Wikimedia Commons** (CC BY-SA
  bzw. Lizenz je Datei) und **iNaturalist** (Lizenz je Foto) lädt – sie bleiben unter
  ihren eigenen Lizenzen.

---

## Entstehung (Zusammenfassung der Entwicklung)

Das Tool ist iterativ entstanden; die Architektur hat sich dabei bewusst vereinfacht:

1. **Erste Fassung:** einzelne HTML-Datei mit **SQLite via WASM (sql.js)** und
   Datei­zugriff aus dem Browser; intelligenter Excel-Import; 20 Pflanzen zufällig
   ziehen; Druckbogen mit Gattung (3), Art (3), Familie (1), Deutscher Name (3).
2. **Notenschlüssel + Rechner** ergänzt: Punkte → Note, inkl. Punktschwellen und
   Druck-Schlüsselzeile.
3. **Umstellung auf den linearen Punkteschlüssel:** Grundlage ist § 12 VOAPLandw, Hintergrund die
   Rechtsprechung des VGH Baden-Württemberg (gleichmäßige Punkt-Noten-Zuordnung, Urt. v. 24.1.1979 –
   XI 1690/76). Der ungleichmäßige
   IHK-Schlüssel blieb zunächst als Umschaltoption und wurde später auf Wunsch
   entfernt – für die Gärtnerberufe in BW wird immer linear gerechnet.
4. **Listen hartkodiert** und Ergänzungen in den **Browser-Speicher** verlagert
   (zuerst IndexedDB), damit das Tool ohne externe Datei sofort läuft.
5. **SQLite entfernt:** für ein Array von Datensätzen war eine Datenbank-Engine
   überdimensioniert. Seither reines JS-Array, Persistenz per `localStorage`,
   Backup als `.json`. Dateigröße dadurch von ~1,8 MB auf ~0,9 MB (im Wesentlichen
   nur noch SheetJS).
6. **Generalisierung auf Profile:** Auswahl von Fachrichtung und Ausbildung oben,
   je Profil eigene Liste, eigene Bewertungsspalten samt Punkten, eigene
   Pflanzenanzahl (20/15) und eigener Notenschlüssel. Fachwerker als eigene
   Profile mit 15 Pflanzen.

Leitplanken über alle Schritte: **offline, kein CDN, kein Framework, deutschsprachig,
druckbar** — passend zur Zero-Trust-Umgebung der Verwaltung.
