# Coolify

Coolify eraldi ehitusrakendus ehitab ja testib selle repo Dockerfile'i ning
avaldab tõmmise privaatses registris. Salvesti rakendus tõmbab valitud tõmmise
ja käivitab ühe isikliku salvesti koos veebiliidesega. GitHub Actions kontrollib
koodi ja paigaldajaid; konteineritõmmist GitHubis ei ehitata ega avaldata.

## Register ja ehitamine

Registry teenus kasutab Coolify Docker Registry malli (`registry:3`),
genereeritud kasutajanime/parooli ning püsivat `registry-data` volume'it.
Privaatse HTTPS-aadressi valid oma Coolify seadistuses. Kohtvõrgu pöördproksi
lõpetab TLS-i ja edastab päringud registri HTTP-pordile, säilitades `Host`
ning määrates `X-Forwarded-Proto: https`. Luba mahukad voogedastusega
üleslaadimised ning piisav ajapiirang. Ära ava seda teenust ruuterist internetti.

Logi Coolify server Dockeriga registrisse (Servers → Registries), kasutades
Registry teenuse keskkonnamuutujates olevaid genereeritud andmeid. Need ei
käi reposse, ehitusargumentidesse ega vestlusesse.

Loo eraldi Git-põhine Compose application **Raadio image builder**:

- Repository ja branch: `https://github.com/OWNER/raadio`, `main`.
- Compose location: `/compose.coolify.build.yaml`.
- `RAADIO_IMAGE_REPOSITORY`: registri host ja tõmmise nimi, näiteks
  `registry.example.com/raadio` (ilma `https://` prefiksita). Sea see nii
  build-time kui runtime muutujaks. Tegelik privaatne aadress jääb Coolifysse.
- Custom Build Command: `docker compose build`.
- Custom Start Command: `sh docker/publish-image.sh`.
- Source commit availability: saadaval ehitamise ajal. Compose kasutab
  Coolify `SOURCE_COMMIT` väärtust tõmmise sildis; `.git` kausta pole vaja.
- Inject build arguments, preview deployments ja auto deploy: välja lülitatud.
- Ära lisa salvestuste/oleku volume'eid ega salvesti parooli.

Ehituskäsk käitab testid enne avaldamist. Tõmmised avaldatakse kujul
`<RAADIO_IMAGE_REPOSITORY>:<täispikk-commit>` ning siltidega `main` ja `latest`.
Olemasolevat commit-silti ehituskäsk üle ei kirjuta. Ehitusrakendus ei
käivita püsivat konteinerit: selle runtime-olek võib seega olla `exited`,
kuigi ehituse deployment on `finished`.

Register ja ehitamine asuvad samas serveris salvestiga. Nende eraldamine
rakendusteks ei eralda CPU-, mälu- ega kettakasutust. Varunda registri volume
ning eemalda aegunud tõmmiseid läbimõeldult, jättes kasutatavad versioonid alles.

## Seadistus

Loo Git-põhine Application, build pack **Docker Compose**:

- Repository: `https://github.com/OWNER/raadio`, branch `main`.
- Base directory: `/`, Compose location: `/compose.coolify.runtime.yaml`.
- `RAADIO_IMAGE_REPOSITORY`: sama registri host ja tõmmise nimi mis ehitajal;
  sea runtime-muutujaks. Vaikimisi tõmmatakse selle `latest` silt.
- `RAADIO_IMAGE`: valikuline täielik tõmmise aadress, kui soovid `latest` asemel
  kindlat commit-silti või SHA256 digestit. Tavakasutuses jäta see määramata.
- Auto deploy ja preview deployments: välja lülitatud.
- Inject build arguments to Dockerfile: välja lülitatud. Runtime-seadeid
  pole ehitamiseks vaja; see hoiab ka Dockeri kihtide vahemälu kasutuses.
- Consistent container names: sisse lülitatud.
- `WEB_USER`: vaikimisi `raadio`.
- `SERVICE_PASSWORD_RAADIO`: Coolify genereeritud parool; vaata või muuda seda
  Coolify Environment Variables vaates. Ära lisa parooli reposse ega vestlusesse.
- `WEB_URL`: telefoni jaoks kasutatav HTTPS-aadress, ilma lõpu kaldkriipsuta.
- `WEB_BIND_ADDRESS`: hosti kohtvõrgu IP. Vaikimisi `127.0.0.1` lubab
  ligipääsu ainult serverist endast.

Sea `WEB_URL`, `WEB_BIND_ADDRESS` ja `SERVICE_PASSWORD_RAADIO` ainult
runtime-muutujateks, mitte build-time-muutujateks. `.dockerignore` välistab
Coolify loodud keskkonnafailid konteineritõmmisest.

Varasem `compose.coolify.yaml` jääb üherakendusega kohapealse ehituse
variandiks. Ehituse eraldamisel muuda olemasoleva salvesti Compose-faili
asukohta, säilitades rakenduse UUID, teenuse nime ning volume'id; ära loo
teist tootmise salvestit uute volume'itega.

Kohalikuks kasutamiseks sea `WEB_URL=http://<serveri-LAN-IP>:8788` ning
`WEB_BIND_ADDRESS=<serveri-LAN-IP>`. Hoia parool sisse lülitatud ning ära
suuna ruuterist seda porti internetti. Avalikku domeeni pole vaja.
HTTP kaudu saab MP3-faile salvestada, kuid telefoni offline-laadimine vajab
HTTPS-i. Hiljem saab Tailscale Serve'i suunata loopback pordile 8788 ning
seada `WEB_URL` vastavale privaatsele HTTPS-aadressile.

Salvestused ja rakenduse andmed (sh `config.json`, lukud ja podcasti võti)
asuvad `/recordings` volume'is. Salvesti `done.json`, tervisekontrolli ajatempel
ja protsessilukk asuvad eraldi `/state` volume'is. Mõlemad peavad säilima
konteineri uuesti loomisel. Failid kirjutab UID/GID 1000.

## Uuendamine

1. Vali ehitusrakenduses **Deploy** ning oota edukat ehitamist, teste ja push'i.
   See ei taaskäivita salvestit.
2. Kontrolli lehelt, et ühtegi salvestust pole pooleli, ning vali salvesti
   rakenduses **Deploy**. Coolify tõmbab `latest` tõmmise uuesti ja loob
   konteineri uuesti samade volume'itega. Avaldamine ise salvestit ei taaskäivita.
   Kui `RAADIO_IMAGE` on määratud, kasutatakse selle asemel valitud versiooni.
3. Kontrolli, et konteiner on healthy, veebileht küsib parooli ja salvesti
   olek uueneb. Proovi lühikest salvestust ning helifailis edasi liikumist.

Salvesti jagatud faililukk takistab sama `/state` peal teist põhiprotsessi.
SIGTERM lõpetab pooleliolevad salvestused ja säilitab salvestatu enne väljumist;
see **ei oota saate lõpuni**. Konteiner annab selleks kuni 120 sekundit.
Deploy keset saadet võib seega saate lühemaks jätta; uuenda saadete vahel.
Tervisekontroll nõuab töötavat protsessi ja viimase 3 minuti edukat põhitsüklit.
Käivitumisele on kava laadimiseks antud 3 minutit.

Esimesel käivitusel saab Coolify terminalis kontrollida ligipääsu, õigusi,
salvestamist ja helifailis liikumist käsuga `python docker/smokecheck.py`.
See loob tühjas paigalduses ühe 20-sekundilise Vikerraadio testsalvestuse ja
märgib selle `/state/deployment-smoke.json` faili. Pärast konteineri uuesti
loomist sama käsku korrates kontrollitakse olemasoleva faili ja oleku säilimist.
Käsk ei salvesta kasutaja tellimuste kõrvale uut testi ega väljasta paroole.

## Taastamine ja varundus

- Varunda mõlemad volume'id ning Coolify keskkonnaseaded enda privaatsesse
  varunduskohta. Salvestused ja podcasti võti peavad jääma privaatseks.
- Eelmisele koodile naasmiseks sea `RAADIO_IMAGE` eelmisele edukale
  commit-sildile või digestile ning juuruta salvesti uuesti.
  Koodi tagasipööramine ei taasta volume'ite eelmist sisu.
- Ära kustuta rakendust koos volume'itega ega käivita `docker compose down -v`.
- ERR-i kava imporditakse endiselt kasutaja brauseris järjehoidjaga;
  Coolify ei lisa ERR-i kaitsemeetmetest mööduvat päringut.

## Domeeni vahetamine ja Apple Podcastsi tellimused

Sama isikliku salvesti domeeni vahetamisel säilita rakendus, mõlemad volume'id,
`config.json` podcasti võti ja salvestuste failinimed. Episoodi GUID tuleb
failinimest ega sõltu domeenist. Ära loo uut salvestit ega vaheta feedi võtit.

1. Lisa uue domeeni DNS ja HTTPS marsruut samale Traefikule ning salvestile.
   Kontrolli uut aadressi telefonist samas võrgus või Tailscale'i kaudu.
   Hoia olemasolev paroolikaitse; domeeni vahetus ei vaja avalikku porti.
2. Sea olemasoleva runtime'i `WEB_URL=https://new.example.com` ning
   `FEED_MIGRATION_URL=https://new.example.com` (ainult HTTPS algusaadress,
   ilma `/feed/...` osata). Coolify Compose-failid edastavad mõlemad.
   Muus Compose-paigalduses lisa ka `FEED_MIGRATION_URL` teenuse keskkonda.
   Komodo kasutamisel uuenda keskkonnaseaded ka stack'i püsiseadistuses.
3. Ehita ja juuruta muudetud kood saadete vahel. Migratsiooniseade lisab iga
   feedi sisse selle uue aadressiga `<itunes:new-feed-url>` märgendi ning
   kasutab uut domeeni ka feedi enda ja helifailide linkides. Tühjad feedid ja
   saate-/taimerifeedid saavad sama käsitluse. Ilma seadeta on käitumine endine.
   R2/Pages puhul sea sama muutuja Pages'i runtime-keskkonnas ja juuruta leht.
4. Asenda vana domeeni Traefiku marsruut ümbersuunamisega, säilitades terve
   tee ja päringuparameetrid. Näidis: `traefik-raadio-migration.example.yaml`.
   Näidistes on reserveeritud domeenid `old.example.com` ja `new.example.com`.
   Säilita olemasolev salvesti teenus ning kasuta oma entry point'i ja
   sertifikaadi resolveri nimesid. Näidis on dünaamilise faili jaoks;
   Docker Compose'i label'ites peab `${1}` asemel olema `$${1}`.
5. Kontrolli GET-päringuga (ilma `-I` valikuta):

   ```sh
   curl -sS -D - -o /dev/null 'https://old.example.com/feed/test/koik.xml?check=1'
   ```

   Oodatud vastus on 301 ning Location
   `https://new.example.com/feed/test/koik.xml?check=1`. Traefik 3.8 annab
   HEAD-päringule 308, GET-päringule 301. Testvõti ei ava päris salvestusi.
   Kontrolli päris feedi privaatselt: uus XML sisaldab uut aadressi, episoodide
   GUID-id on samad, heli töötab ning vale võti saab 404. Ära kopeeri päris
   feedi aadressi logisse ega vestlusesse. Kontrolli ka paroolita `/api/config`
   ja `/api/recordings` päringute keelamist, kui parool on seadistatud.
6. Värskenda olemasolevat Apple Podcastsi tellimust ja esita üks episood.
   Tellimust pole vaja eemaldada ega uuesti lisada.

Apple soovitab säilitada ümbersuunamise ja migratsioonimärgendi vähemalt neli
nädalat: https://podcasters.apple.com/support/837-change-the-rss-feed-url.
Hoia vana domeeni DNS ja HTTPS ümbersuunamine võimalusel alaliselt alles,
sest varem salvestatud helilingid võivad endiselt vana domeeni kasutada.
Traefiku seade: https://doc.traefik.io/traefik/reference/routing-configuration/http/middlewares/redirectregex/.

Tagasipööramine: enne püsiva ümbersuunamise aktiveerimist saab eemaldada
`FEED_MIGRATION_URL` ja taastada vana `WEB_URL` ning marsruudi. Pärast
migratsiooni algust võivad kliendid uut aadressi juba mäletada; siis hoia
mõlemad domeenid sama salvesti küljes, eemalda ümbersuunamine ja taga uue
feed-aadressi töö ka koodi tagasipööramisel.
