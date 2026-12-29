<p align="center">
  <img src="./icon.svg" alt="Padel Planner" width="88" />
</p>

<h1 align="center">🎾 Padel Planner 4.2</h1>

<p align="center">
  <strong>Van spelerslijst naar speelindeling, zonder gedoe.</strong><br />
  Een eenvoudige webapp voor padelavonden, met vier starttegels.
</p>

<p align="center">
  <a href="https://padel.hound83.workers.dev/"><strong>▶️ OPEN DE PADEL PLANNER</strong></a>
</p>

<p align="center">
  <strong>Directe URL:</strong> <a href="https://padel.hound83.workers.dev/">https://padel.hound83.workers.dev/</a><br />
  <em>Werkt op telefoon, tablet en computer. Geen account nodig.</em>
</p>

---

## Kies je speelvorm

| Speelvorm | Wat doet de app? |
| :--- | :--- |
| 🎾 **Toss** | Genereert een speelschema voor de hele groep. Geen uitslagen bijhouden nodig. |
| 🤝 **Teamtoernooi** | Vaste partners met een vast schema of Team Mexicano. |
| 🏆 **Americano / Toss met klassement** | Eén groep met een speelschema, scores en een klassement. |
| 👑 **King of the Court (KOC)** | Kies **Startindeling** of **Rondeplanner** met uitslagen en doorschuiven per ronde. |

Bij **Toss** en **Americano** kies je één groep of **Niveaugroepen**. Met groepen speel je zoals bij Gesplitste Toss in Zilver, Goud en eventueel Platina. Uitslagen staan bij Americano standaard aan. Per niveau kun je dat aanpassen.

### Teamtoernooi

1. Kies **Uit twee groepen** of **Eén lijst** en voer de namen in. Kies **Loot de koppels** voor een loting of **Zelf indelen** om de teams te maken. Sleep een speler met het handvat op een partner of tik twee namen aan. Bij twee groepen krijgt elk team één speler uit A en één uit B. Met het kruisje kun je een team weer losmaken. **Op rating** combineert de laagste met de hoogste rating.
2. Bij **Vaste koppels** kun je twee spelers of twee hele teams wisselen. Sleep of tik daarvoor op de namen of de teamnummers. Bij een A/B-indeling wissel je spelers binnen dezelfde groep. Zet goede koppels vast met het slotje. **Opnieuw loten** mengt de vrije spelers en houdt bij A/B de groepen intact.
3. Kies **Vast schema** voor een volledige of verkorte competitie zonder herhalingen. Bij **Team Mexicano** worden de tegenstanders in ronde 1 geloot. Vul de scores in en kies **Ronde 2 indelen** bij de teamstand. De hoogst geklasseerde beschikbare teams spelen tegen elkaar, daarna de volgende twee, enzovoort. Herhalingen zijn mogelijk. De loting van ronde 1 legt ook het **rustschema** vast. Koppels met de minste wedstrijden en daarna de langste wachttijd spelen eerst. De stand bepaalt uitsluitend de tegenstanders. Bij 9 koppels, 4 banen en 6 rondes spelen zes koppels vijf keer en drie koppels zes keer. Bekijk alle rustbeurten onder het teamklassement. Spelers zien hun rustbeurten bij **Mijn baan**. Een correctie verandert de stand en laat ingedeelde rondes intact. Standaard speel je rondes van 20 minuten inclusief wisselen en tel je de eigen punten bij elkaar op. Onder **Extra instellingen** pas je onder andere de telling, rondeduur, het aantal rondes en de finales aan.
4. In het vaste schema krijg je standaard per overwinning 3 punten, bij gelijkspel 1. Je kunt ook de eigen scores optellen. Bij ongelijke aantallen wedstrijden gebruikt de planner gemiddelden. Daarna tellen saldo, onderling resultaat bij twee gelijke teams en teamnummer.
5. Na de voorrondes kun je de finale of alle plaatsingswedstrijden genereren. De geplaatste teams staan dan vast. Bij een oneven aantal teams speelt het laatste team geen finale. Finales vereisen een winnaar. De cijfers in de stand blijven die uit de voorrondes.
6. Een invaller neemt de plek en teamstand over vanaf een gekozen ronde. Eerdere partijen houden hun eigen namen. Bij begeleide KOC kun je een invaller voor de volgende ronde kiezen.

### Avond beheren

Controleer in een poll de opkomst en eerstvolgende reserve. Bij vier banen heeft de KOC-rondeplanner 16 of 18 aanwezigen nodig. Gebruik in de planner **Namen → Spelers wijzigen** bij een late aankomst of vertrek. Een score op één baan beschermt de hele ronde. Geef bij Toss zelf aan hoeveel rondes gespeeld zijn. Het schema groeit niet mee met late aanmeldingen.

Een gedeeld schema krijgt een QR-code op de kijklink, in de presentatie en op A4 en PDF. Groepsinvoer heeft een aparte QR-code. Beheerlinks en persoonlijke invoerlinks krijgen geen QR-code. Deelnemers die hun naam kiezen zien onder **Mijn baan** waar ze nu en straks spelen. Onder **Meer opties** kun je de huidige ronde voor WhatsApp kopiëren.

De interface gebruikt lokaal meegeleverde bibliotheken en Inter. Bouwinstructies staan in `scripts/ui-libs.mjs`, de licenties in `vendor/LICENSES.txt`.

## Zo werkt het

1. **Open de [webapp](https://padel.hound83.workers.dev/)** en kies een speelvorm.
2. **Stel je avond in:** kies 2 tot en met 12 banen. Toss en Gesplitste Toss starten met 8 spelers per baan (Gesplitste Toss gelijk verdeeld over Zilver en Goud), Americano en KOC met 4 spelers per baan. Je kunt de aantallen met de tellers aanpassen.
3. **Vul de namen in** of klik op **📋 Namenlijst plakken**. Plak één naam per regel in het tijdelijke zijpaneel; lege regels worden overgeslagen. Genereer daarna de indeling.
4. **Speel!** Bekijk het schema, houd bij Americano de scores bij of gebruik de presentatiemodus om de indeling duidelijk te tonen.

### Handig tijdens de toss

- **Namen aanpassen:** ook wanneer de groep op het laatste moment verandert.
- **Namenlijst plakken:** beschikbaar bij Toss, Gesplitste Toss (afzonderlijk per Zilver/Goud/Platina), Americano en KOC. Een tijdelijk paneel rechts laat je de lijst corrigeren, het aantal spelers of banen na bevestiging aanpassen en dubbele namen vóór overnemen oplossen. Sluiten of Escape laat alle bestaande spelersvelden ongemoeid; na overnemen kun je **Ongedaan maken** gebruiken. In **Spelers wijzigen** kun je via hetzelfde paneel meerdere *nieuwe* spelers toevoegen zonder bestaande resultaten te overschrijven.
- **Schema bewaren en terughalen:** je kunt je speelschema opslaan als bestand en later weer laden.
- **Automatisch hervatten:** de app onthoudt je sessie in dezelfde browser.
- **Presentatiemodus:** toon de indeling overzichtelijk op een groter scherm.
- **Nederlands en Engels:** wissel op elk scherm via de taalkeuze rechtsboven.

### Geïllustreerde speelvormkeuze (v2.3)

Het startscherm gebruikt marineblauw en limegroen en toont vier getekende baanillustraties. Na het kiezen blijft dezelfde illustratie klein naast de gekozen speelvorm staan. De Americano-afbeelding toont **26–6**: een puntenscore van samen 32 punten, zonder kloknotatie. Dit is uitsluitend een illustratie; de bestaande score-invoer en klassementberekening veranderen niet.

Alle afbeeldingen gebruiken dezelfde geometrisch opgebouwde basisbaan: 20 × 10 meter, servicelijnen op 6,95 meter van het net, middenservicelijn met 20 centimeter uitloop, glazen achterwanden en zijretours, centraal hekwerk en toegang naast het net. De bron staat in `scripts/build-mode-art.cjs`; opnieuw genereren kan met `node scripts/build-mode-art.cjs`. De lichte SVG-bestanden en de nieuwe stylesheet worden samen met de app offline opgeslagen. Er worden geen externe afbeeldingen of lettertypen geladen.

De baanopbouw volgt de [FIP Rules of Padel, editie 2026](https://www.padelfip.com/wp-content/uploads/2025/12/FIP_Rules-of-Padel-1.pdf), onderdelen Dimensions, Enclosures en Access. De browserchecks bewaren desktop- en mobiele schermafbeeldingen; na een merge controleert CI ook de werkelijk gepubliceerde website, inclusief de nieuwe illustraties en offline laden.

### Americano-klassement (v2.4)

Het klassement scrolt in een eigen paneel. Klik op een speler om te zien hoe de werkelijk behaalde punten en het saldo leiden tot het puntentotaal en het rangsaldo.

De volgorde is punten, rangsaldo en bij een gelijke stand tussen twee spelers het onderlinge puntenverschil. Bij drie of meer spelers met dezelfde punten en hetzelfde rangsaldo blijft de plaats gedeeld. Als die plaats op de grens tussen Goud en Zilver valt, loot de planner eenmalig onder de gelijk geëindigde spelers voor de resterende plekken in Goud. De uitslag van de loting staat bij de overgang naar Goud en Zilver en wordt bewaard met het schema.

Met **Bekijk de voorgestelde splitsing** vergelijk je de lineaire indeling met het voorstel. Je ziet wie rond de grens staat, waar de weging verschil maakt en hoeveel plekken eventueel worden verloot. Je kunt alle spelers tonen of terug naar de uitslagen. De definitieve indeling en eventuele loting volgen bij **Splitsing bevestigen**.

De planner schat spelerssterkte per fase uit de volledig ingevulde potjes, met beide teams in de berekening. De correctie telt mee als voorspellingen voor weggelaten rondes minstens 5% minder gemiddelde absolute fout hebben dan zowel het spelersgemiddelde als een gelijkspel. Bij onvoldoende gegevens blijft de gebruikelijke evenredige omrekening gelden.

Na afloop van een fase kan een deelnemer die door de loting minder potjes kreeg een geschatte uitslag krijgen tegen een gemiddeld duo met een gemiddelde partner. Punten en saldo volgen uit diezelfde uitslag. De spreiding onder de spelersnaam simuleert mogelijke scores op basis van voorspelfouten uit weggelaten rondes. De vaste schatting bepaalt het klassement.

### Oefenmodus

Open de [oefenmodus](https://padel.hound83.workers.dev/?rehearsal=1) om in een schema met score-invoer de volgende open ronde of alle open scores automatisch te vullen. De oefensessie wordt apart bewaard in dezelfde browser. Open de [gewone planner](https://padel.hound83.workers.dev/) om je echte wedstrijdsessie te hervatten.

De [Americano-repetitie](docs/americano-rehearsal.md) toont de gevolgen voor punten, rangsaldo, plek en groepsindeling in 12 gesimuleerde scenario’s.

### Live-presentatiemodus

De presentatiemodus is een afzonderlijke liveweergave, niet het hele lange schema:

- **KOC:** toon de startindeling of speel de actuele ronde met uitslagen en nieuwe koppels in de Rondeplanner.
- **Toss:** huidige ronde en volgende ronde; gebruik **vorige/volgende** om door te schuiven (er zijn geen uitslagen om automatisch af te leiden wanneer een ronde klaar is).
- **Americano:** huidige wedstrijden, volgende ronde en het klassement. De actieve ronde schuift automatisch vooruit zodra alle uitslagen van die ronde compleet zijn. Met de pijlen kun je tijdelijk een andere ronde tonen en daarna **Auto** hervatten.
- **Gesplitste Toss:** de huidige en volgende ronde van alle niveaus. Automatisch doorschuiven kan alleen wanneer alle actieve niveaus resultaten bijhouden; anders gebruik je de pijlen.
- **Goud/Zilver na de Americano-kwalificatie:** elke groep krijgt een nieuw klassement vanaf nul. De kwalificatieresultaten blijven beschikbaar als historie. Een latere scorecorrectie verandert nooit automatisch de al vastgestelde samenstelling van Goud en Zilver.

Dezelfde rondeknoppen staan boven het gewone schema en blijven in beeld tijdens het scrollen. Met de pijlen of **Auto** spring je naar de gekozen ronde. **Volledig schema** brengt je vanuit de presentatiemodus terug naar die ronde. De rondekeuze wordt samen met het schema opgeslagen.

Als de baanindeling groter is dan het scherm, verdeelt de presentatie de kaarten over meerdere schermen. Ze wisselen elke 12 seconden. Met de schermpijlen blader je zelf en met **Pauze** zet je het wisselen stil. Tijdens score-invoer blijft het actieve scherm in beeld.

### Rondeklok en speelregels

Open een bestaand schema via **Beheer → Open planner → Sessie-instellingen**. Pas de rondeklok, duur, wisseltijd en automatisch starten aan. Bij een gestarte klok blijft de resterende tijd staan. De rondeduur geldt voor alle tijdvakken vanaf de geplande starttijd. Voor de eerste score kun je bij Americano en groepen met uitslagen wisselen tussen punten en games. Bij een teamtoernooi, inclusief Team Mexicano, kies je ook hoe het klassement telt. **Opslaan** behoudt de ingedeelde rondes, uitslagen en bestaande kijk- en scorelinks.

- Bij gewone Toss spreken spelers de telling zelf af. De gebruikelijke padeltelling is een optie. Gesplitste Toss en Americano bieden een instelling voor de score-invoer. Het schema toont de gekozen eenheid bij wedstrijden met score-invoer.
- Open **Speelverdeling bekijken** boven het schema voor het aantal wedstrijden per speler, opeenvolgende rustbeurten en terugkerende duo’s.
- **Rondeklok (4.1)** gebruikt de rondeduur van het schema. Bij King of the Court kies je de duur bij de klok. Een losse wijziging in mm:ss of ±1 minuut geldt alleen voor de lopende klok. Start de eerste ronde zelf. Tik op het uitvouwpictogram voor een groot scorebord. De klok wordt oranje bij twee minuten, koraalrood bij dertig seconden en toont **Tijd om** op nul.
- **Geluid** staat per apparaat uit tot je het aanzet. Onder **Geavanceerd** kies je het waarschuwingsmoment, signaal, volume en scherm aanhouden. Gebruik **Beluister signaal** op de telefoon of laptop die met de luidspreker verbonden is. Een browser kan geluid blokkeren en een energiebesparingsstand kan het scherm alsnog uitschakelen. Houd het scherm tijdens het spelen zichtbaar.
- **Wisseltijd** valt binnen de rondeduur. Bij 20 minuten met 1 minuut wisselen speel je 19 minuten, gevolgd door 1 minuut wisselen. Er is geen wisseltijd na de laatste ingeplande ronde of als de gekozen wisseltijd de hele ronde zou beslaan. **Volgende ronde automatisch** staat standaard uit. De klok maakt nooit zelf wedstrijden of uitslagen. Bij de KOC-rondeplanner begint de volgende klok pas nadat de organisator met de uitslagen een nieuwe ronde heeft gemaakt.
- Via de link of QR-code van een gedeeld schema zien deelnemers dezelfde eindtijd. Geluid en volledig scherm bedienen ze zelf. Alleen de beheerder kan de tijd aanpassen. Bij verbindingsverlies loopt de laatst bekende klok lokaal verder. Bij terugkeer haalt het toestel de huidige stand op.

## Extra instellingen en speelschema

Bij Toss, Toss met klassement en Split Toss kun je in **Namen** een speler verslepen of twee handgrepen kiezen. Tik op het schakeltje tussen twee namen om het duo voor de eerste ronde vast te leggen of los te maken. De groene kaart toont wie je verplaatst en welke plekken het duo inneemt. Bij Split Toss kunnen beide partners samen naar een andere groep.

Bij Toss, Gesplitste Toss en Americano staat **Extra instellingen** onder de namen. Kies eventueel een begintijd, rondeduur (standaard 20 minuten) en namen of nummers voor de banen. Bij Gesplitste Toss gelden de spelerskeuzes per groep.

**Start** garandeert een speelplek in ronde 1. Een bevestigd duo speelt de eerste ronde samen. De loting verdeelt de startduo’s over de beschikbare banen. Pas als elke baan een duo heeft, komen twee duo’s tegenover elkaar te staan. Daarna probeert de planner beide spelers in dezelfde rondes te laten spelen en rusten. Met **Laatste vrij** krijgt een speler zo mogelijk rust in de laatste ronde. Banen vullen en twee opeenvolgende wachtrondes voorkomen gaan voor. Een optioneel speelniveau helpt de planner om evenwichtige koppels te kiezen. De organisator ziet de aanduidingen in de instellingen.

**Opnieuw loten** maakt vanaf het schemablad een nieuwe indeling. Eerdere rondes en rondes tot en met de laatste ingevoerde uitslag blijven behouden, ook bij een gedeeltelijke score. De bestaande groepstoewijzing blijft gelden na een Americano-splitsing.

**Schema afdrukken** opent het afdrukvenster. **PDF downloaden** slaat rechtstreeks een A4-bestand op. Beide bevatten de ronde, eventuele tijden, baanaanduidingen, spelers, ingevulde scores en rustbeurten. Een complete ronde blijft waar mogelijk op één pagina. Lange rondes krijgen een herhaalde rondekop. Beide acties werken ook offline.

Bij KOC zijn baanaanduidingen en speelniveau beschikbaar onder **Extra instellingen**. De Rondeplanner gebruikt het niveau bij de start en vermindert het gewicht ervan in de eerste zes gespeelde wedstrijden.

## Speciaal voor KOC

Kies bij **Wie spelen er mee?** de startduo’s met het schakeltje tussen twee namen. In de startindeling zie je het schakeltje naast beide partners. Sleep één van de twee en ze wisselen samen van plek met de groen gemarkeerde spelers. Je kunt ook twee handgrepen aantikken. De loting spreidt vrije startduo’s ook bij KOC. Vaste startbanen, gemarkeerde instromers en wachtplekken hebben voorrang. In de Rondeplanner kun je de startindeling opnieuw loten of handmatig wijzigen tot de eerste uitslag.

- Kies **2 tot en met 4 banen** met dezelfde knoppen als bij de andere speelvormen, of **5 tot en met 12 banen** via de dropdown.
- Vink afwezige spelers uit of pas namen aan; starten met minder spelers kan ook.
- De eerste speler start op de hoogste baan, de tweede op de baan eronder.
- Kies **Baan 1** bij de gewenste spelers in de laatste vier baanplekken. Gemarkeerde spelers beginnen zo laag mogelijk. Bij vier banen zijn dit spelers 13–16.
- Klik op **Wachtduo toevoegen** naast **Namenlijst plakken** om twee extra spelers toe te voegen. Bij volle bezetting wachten de laatste twee spelers de eerste ronde. Bij vier banen zijn dit spelers 17 en 18. Na elke ronde wisselt het verliezende duo van baan 1 met het wachtende duo. De startindeling, presentatie en WhatsApp-tekst tonen het wachtduo en de wisselregel.
- Bij minder deelnemers blijven vrije plekken op de laagste banen. Daardoor kunnen niet altijd alle gemarkeerde spelers op baan 1 starten.
- Gebruik **🎲 Genereer startindeling** opnieuw om een andere willekeurige indeling te maken.
- Kopieer de indeling eenvoudig voor **WhatsApp**.
- Bij **Startindeling** loot je de beginbanen en schuiven de spelers daarna zelf door.
- In **Rondeplanner** voer je de eindstand per baan in. De planner schuift winnaars en verliezers door, wisselt bij baan 1 met het wachtduo als dat meedoet en maakt nieuwe koppels. Bij **Vrij met balans** kiest de planner uit alle koppelcombinaties en probeert hij recente partners te spreiden. Bij **Gekruist met balans** splitst hij de twee duo’s die na het doorschuiven op dezelfde baan aankomen. Hij kiest met de uitslagen welke kruising de beste balans geeft. Twee aangevinkte spelers die op baan 1 starten krijgen een tijdelijke hint voor de koppelkeuze. Die loopt af over zes gespeelde wedstrijden.
- Beide KOC-varianten tellen ieder punt door. De speluitleg voor King of the Court legt de Spaanse toss, de servicevolgorde en het beslissende punt bij gelijkspel uit.

## 📱 Als app gebruiken

De website is het uitgangspunt; je hoeft geen los HTML-bestand te downloaden.

Je kunt de pagina op een geschikt apparaat ook aan je beginscherm toevoegen:

- **Android (Chrome):** open de website en kies via het browsermenu *App installeren* of *Toevoegen aan startscherm*.
- **iPhone/iPad (Safari):** open de website, tik op *Delen* en kies *Zet op beginscherm*.

De app ondersteunt offline gebruik **nadat de benodigde bestanden eerder zijn geladen**. De eerste keer openen vereist een internetverbinding.

## 🔒 Gegevens en privacy

Er is geen account nodig. Ingevoerde spelersnamen en je actuele sessie worden lokaal in je browser bewaard. Een opgeslagen speelschemabestand kun je zelf bewaren of delen. Wis je de browsergegevens, dan kan ook de lokaal bewaarde sessie verdwijnen.

## 🛠️ Over dit project

Padel Planner is een statische webapp, gebouwd met **HTML, CSS en JavaScript** en gehost op **Cloudflare Workers**. De planner maakt lokale speelindelingen in de browser. Gedeelde sessies en aanmeldingen gebruiken Cloudflare D1.

| Bestand | Functie |
| :--- | :--- |
| `index.html` | De volledige webapp en indelingslogica |
| `manifest.webmanifest` | Installeerbare webapp |
| `sw.js` | Offline caching |
| `icon.svg` en `icon-*.png` | App-iconen |
| `tests/koc.test.cjs` | Geautomatiseerde tests voor de KOC-indeling |

KOC-tests uitvoeren met Node.js:

```bash
node --test tests/koc.test.cjs
```

---

<p align="center">
  <strong>Klaar om te spelen?</strong><br />
  <a href="https://padel.hound83.workers.dev/"><strong>🎾 Start de Padel Planner</strong></a><br />
  <em>Gemaakt voor gezellige én goed georganiseerde padelavonden.</em>
</p>


## Verhuizing naar Toss 3.4

Het [oude adres op GitHub Pages](https://hound83.github.io/padel-toss-kotc-americano/) toont een verhuismelding en stuurt door naar Cloudflare. Een oude kijklink opent hetzelfde schema. Bij een lokaal bewaarde indeling op de oude startpagina kun je eerst een JSON-bestand downloaden en dat op Cloudflare openen met **Opgeslagen schema laden**.

GitHub Pages bouwt alleen de verhuismelding uit `pages/` en `_layouts/verhuisd.html`, volgens `_config.yml`. De volledige planner, offlinebestanden en versiegeschiedenis staan nog in deze repository. Voor een latere overstap naar statische hosting kan de planner uit de bronbestanden worden gepubliceerd. Voor aanmeldingen, het beheren van avonden en gedeelde score-invoer is dan ook een sessiedienst nodig.

## Avonden beheren

Open **Beheer** onderaan de site of ga naar [Avonden beheren](https://padel.hound83.workers.dev/beheer). Aanmeldpolls en gedeelde schema’s staan onder de gekozen speeldatum. Een van de vier speelvormen openen of lokaal een indeling maken voegt geen avond toe. Klap een avond open om spelers te verplaatsen, af te melden of toe te voegen. Met **Ga indelen** sluit je de aanmelding en opent de gekozen speelvorm met de spelers onder **Deelnemers**. Wachtlijst en reserves vallen buiten de indeling. Via **Publiceer op de aanmeldlink** verschijnt het speelschema op dezelfde groepslink. **Nieuwe avond** gebruikt dezelfde beheerdersinlog.

Met **Avond verwijderen** verwijder je de gekozen datum en de aanmeldingen. Een speelschema dat uitsluitend bij die avond is gepubliceerd, wordt ook verwijderd. Andere weken in de reeks blijven beschikbaar. Bij een los online speelschema kies je **Schema verwijderen**. Controleer de naam in de bevestiging en kies **Ja, verwijderen** of **Annuleren**.

Het algemene beheerwachtwoord geeft toegang tot alle actieve avonden en online speelschema’s. Gebruik de prullenbak op een avondkaart om de avond te verwijderen. Controleer de titel, speeldatum en maker voordat je bevestigt. Onder **Organisatoren beheren** kan de algemene beheerder een geregistreerde naam na bevestiging verwijderen. De persoonlijke inlog en toegang vervallen. Bestaande avonden en groepslinks blijven in Beheer. Een organisatoraccount vervalt na drie kalendermaanden zonder gebruik, zodra er geen avond voor vandaag of later aan gekoppeld is. De opruiming draait ieder uur. Bij invoering begint voor bestaande accounts een volledige nieuwe termijn. Op de kaart en in de verwijderbevestiging staan de maker en het aanmaaktijdstip in Nederlandse tijd. Bij een oudere avond kan een van die gegevens ontbreken. Bij het aanmaken via gedeeld beheer vult de maker de eigen naam in. Organisatoren kunnen op de startpagina **Mijn polls** kiezen om hun eigen avonden te openen met hun persoonlijke naam en wachtwoord. Voor een avond die vanuit **Avonden beheren → Nieuwe avond** is aangemaakt blijft het algemene beheer beschikbaar.

Het vaste wachtwoord staat in de Cloudflare Worker `padel` als runtime-Secret `PADEL_ADMIN_PASSWORD`. Stel het in via **Settings → Variables and Secrets**. Een wijziging maakt bestaande centrale inlogs ongeldig. Elke inlog vervalt na twaalf uur. Voor een eigen Node-host kan dezelfde omgevingsvariabele worden ingesteld.

## Aanmeldpoll

Op de [sessiesite](https://padel.hound83.workers.dev/) opent **Aanmeldpoll maken** een avond met een speelvorm, datum, tijden, banen en capaciteit. Bij **Jouw naam** vult de organisator de eigen naam in, bijvoorbeeld Werner. **Naam van de avond** kan bijvoorbeeld Donderdagtoss zijn. Kies bij de eerste poll een wachtwoord van minimaal zes tekens. Met dezelfde naam en hetzelfde wachtwoord opent **Mijn polls** op elk apparaat het persoonlijke overzicht. Een volgende avond onder een bestaande naam maken vereist toegang tot die naam. Een naamgenoot kan een initiaal of achternaam toevoegen. De organisator gaat vanuit het overzicht naar een poll of maakt een nieuwe. **Herhaal volgende week** voegt de nieuwe editie automatisch aan het eigen overzicht toe. De groepslink per avond blijft de aanmeldlink voor WhatsApp. Een oudere poll kun je via de oorspronkelijke link en code openen en met **Toevoegen aan Mijn polls** samen met de herhalingen daarvan aan je naam koppelen. Iedereen met die link ziet tijdens de open aanmelding de lijst. Spelers hebben geen account nodig. Bij de eerste reactie bewaart Toss een willekeurige sleutel in de browser. Wie dezelfde WhatsApp-link opnieuw opent met dezelfde browsergegevens ziet de eigen reactie. Kies een antwoord en druk op **Reactie bevestigen**. **Ik kan niet** zet de speler in de uitklapbare lijst **Afgemeld**. Alleen King of the Court biedt een aparte reserveoptie. De wachtlijst voor een volle avond geldt voor alle speelvormen. Alleen openen of een ander antwoord selecteren behoudt het aanmeldtijdstip. Na een bevestigde afmelding komt de plek vrij. Wie binnen tien minuten de eerdere keuze herstelt, krijgt de oorspronkelijke aanmeldtijd terug. Een inmiddels doorgeschoven deelnemer houdt de plek. Vanaf tien minuten geldt het nieuwe tijdstip. Met een optionele viercijferige pincode en de naam op de lijst opent **Mijn inschrijving openen** dezelfde inschrijving op een ander apparaat. De pincode geldt voor één avond. De organisator kan via **Mijn polls** ook helpen bij een vergeten code.

De eerste **Ja**-aanmeldingen vullen de plekken. De overige **Ja**-reacties komen op de wachtlijst, op tijdstip van aanmelding bij die groep. Bij een vrijgekomen plek schuift eerst de wachtlijst door en vervolgens de eerste beschikbare expliciete reserve. Een bewuste reserve blijft tot een afmelding of een beheerbesluit op de reservelijst. Opnieuw aansluiten bij een groep geeft een nieuwe plek achteraan.

Bij King of the Court vult een speler voor **Ja** de actuele rating met twee decimalen in. Tot en met 8,00 kan de speler direct bevestigen. Boven 8,00 legt een rode waarschuwing uit dat de organisator de speler later naar Reserve kan verplaatsen. De speler kan alsnog **Toch Ja bevestigen**. De speler zelf en de organisatoren van de avond kunnen de rating bekijken. Via **Mijn inschrijving openen** geven de naam op de lijst en de optionele pincode ook op een andere telefoon toegang tot het wijzigen van de eigen voornaam, rating of reactie.

Open **Deze avond beheren** met het wachtwoord van de reeks. Voeg een speler toe of kies **Aanpassen** om naam, lijst of positie te wijzigen. De organisator en de algemeen beheerder kunnen ook spelerskaartjes tussen lijsten of binnen een lijst slepen. Gebruik op een aanraakscherm de stippen op het kaartje. Wie met een rating boven 8,00 van Deelnemers of Wachtlijst naar Reserve wordt verplaatst, sluit achteraan aan met het tijdstip van die verplaatsing. Elke nieuwe editie begint met een lege aanmeldlijst.

**Ga indelen** sluit de aanmelding en verbergt de lijsten voor bezoekers. De bestaande planner opent met de bevestigde deelnemers. Bij Gesplitste Toss kun je de speelgroep vooraf kiezen. **Publiceer op de aanmeldlink** maakt het speelschema bereikbaar vanaf dezelfde groepslink. Beheer van een al gepubliceerd speelschema verloopt via **Open planner**. **Herhaal volgende week** neemt de instellingen en het wachtwoord mee naar een verse aanmeldlijst. Een openbare poll vervalt veertien dagen na de speeldatum of laatste wijziging, afhankelijk van welke later is. Online speelsessies hebben hun eigen bewaartermijn.

## Gedeelde score-invoer

Open [Padel Planner](https://padel.hound83.workers.dev/), maak een indeling en kies **Schema delen**. Kies de **Speeldatum** en druk op **Inplannen en delen**. Een indeling vanuit een aanmeldpoll neemt de datum van de poll over. Een bestaand ongedateerd schema kun je via de oorspronkelijke beheerlink alsnog inplannen met behoud van de kijk- en scorelinks. Kopieer **Beheerlink** naar je eigen telefoon. Zodra de sessie online staat kan de laptop dicht. Op de telefoon staan dezelfde banen, rondes, scorevelden, timer en deelknoppen. Met de beheerlink kan iedereen de sessie beheren, dus deel deze alleen met een medeorganisator die dit ook mag.

De kijklink en invullinks hebben de vorm `/s/7KDM-P4WX`. Hoofdletters en het streepje zijn optioneel. Bij Americano, scoregroepen van de Gesplitste Toss en de KOC-rondeplanner kan de organisator kiezen voor één invullink voor de hele groep of een link per speler. Met de groepslink kiest iedere speler zelf een naam. De eerste uitslag telt. De organisator kan deze aanpassen in de planner. Bij een overstap naar een andere invoeroptie vervallen de eerdere invullinks. De kijklink blijft beschikbaar. Gewone Toss en KOC-startindeling hebben alleen een kijklink.

Op een kijk- of invullink wordt de stand direct opgehaald bij openen of terugkomen. Zolang de pagina zichtbaar is, controleert deze iedere 30 seconden op wijzigingen. Bij een ingeschakelde rondeklok gebeurt dat iedere twee seconden met een revisiecontrole. Bij het versturen van een uitslag krijgt de speler direct een bevestiging.

De online links blijven geldig tot ten minste zeven dagen na de speeldatum. Een latere wijziging verlengt de termijn tot zeven dagen na die wijziging. Na **Sessie beëindigen** sluit de invoer direct en tonen de links de eindstand. Verlopen sessies en codes worden elk uur opgeruimd. Een lokale JSON-export blijft bij de organisator.

### Sessiesite draaien

De Cloudflare-site voor 3.4 serveert de planner en de database-API op hetzelfde domein. Een installatie kan meerdere tossavonden bedienen. Bij een losse indeling gaan de namen en het schema online na **Inplannen en delen**.

- Voor Cloudflare Workers en D1 staat de configuratie in `wrangler.jsonc`. Publiceer met een aangemeld Cloudflare-account via `npx wrangler@4 deploy`. Wrangler verpakt de publieke bestanden en koppelt de D1-database. De Worker maakt bij het eerste gebruik de tabellen aan. De Cron Trigger ruimt verlopen gegevens op.
- Op een eigen host met Node.js 22.13 of nieuwer draait `node sessions/local.mjs` dezelfde sessiedienst met SQLite. Geef `SESSION_DB` een pad op permanente opslag. De standaardpoort is 8787. Zet er voor publiek gebruik een HTTPS-proxy voor. De browser maakt de beheerlink en spelerslinks op de publieke hostnaam. Bij gebruik achter een proxy groepeert de Node-server de limiet voor ongeldige codes per direct verbonden IP-adres.
- De server- en browsertests staan in `tests/sessions.test.cjs` en `tests/sessions.browser.test.cjs`. De browsertest gebruikt uitsluitend fictieve spelers en een tijdelijke database.

Deelnemers en hun eventuele pincode horen bij één poll. In **Aanmeldlijst beheren → Aanpassen → Speler verwijderen** kan de maker of algemene beheerder die inschrijving definitief verwijderen. De poll verloopt veertien dagen na de speeldatum of na een latere wijziging.
