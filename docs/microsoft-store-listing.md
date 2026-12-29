# Microsoft Store listing, ready to paste

For MPTree for Windows in Partner Center. How the package itself is made and sent
in is in [Desktop/store/README.md](../Desktop/store/README.md). No em or en dashes
anywhere, on purpose.

Privacy policy URL: **https://mp-tree.net/privacy**
Website: **https://mp-tree.net**
Support contact: the address MPTree's feedback emails go to.

The package says it speaks English, Dutch and Spanish, so Partner Center asks for a
listing in each of the three. All three are below.

---

## Properties

- Category: **Music**
- Privacy policy: yes, the URL above (the app goes online for the account and the
  update check, so one is required).
- System requirements: Windows 10 version 1809 or later, 64-bit. Nothing else to tick.
- Product declarations: none of them apply. The app does not depend on a
  Microsoft account, and it is not for children in particular.

## Pricing and availability

- Price: **Free**.
- Pro is not sold through the Store's own system. Non-game apps may use their own
  payment (Microsoft Store Policies 10.8.1), and MPTree Pro on Windows is a web
  checkout tied to the MPTree account. Until that shop is open the Store build has no
  Buy button and no free week: Pro only arrives by signing in to an account that has
  it. So there is nothing to declare yet. When the shop opens, put the free week back
  in the three descriptions.

## Restricted capability: runFullTrust

Partner Center asks why the package needs it. Paste:

```
MPTree is a desktop app (Win32, built with Tauri) and runs as a regular desktop
program. It reads the user's own audio files from their user folder or the folder
they pick, saves cut tracks as new files in Music\MPTree, and keeps a cache of song
tags so the library opens quickly. None of that works inside the app container.
```

## Age rating questionnaire (IARC)

Answered again on 29 December 2026 for 0.1.6, because Discover shows songs from the
internet and nothing filters out explicit ones. App type: **All other app types**.

- Downloaded app (rated content inside the package): No
- Users exchanging content with each other: No (the account only syncs between the
  user's own devices)
- Online content: **Yes** (Discover)
  - Violence, sexuality, drugs: Yes. In words: Yes. In pictures: No. Main purpose: No
  - Language: Yes to minor, moderate, discriminatory and sexual. Focus of the app: No
- Promoting or selling age restricted things: No
- Shares location: No
- Digital purchases: **Yes** (MPTree Pro), no random items
- Cash rewards, browser or search engine, news or education: No

Result: Microsoft Store 12+, PEGI parental guidance, ESRB Teen, USK 12+, Brazil 14,
Chile 14+, **Russia 18+**.

---

## en-us

### Product name

```
MPTree
```

### Short description

```
A private, offline music player for the songs already on your computer.
```

### Description (max 10000 characters)

```
MPTree plays the music that is already on your computer. No streaming, no
subscription, no ads, and no internet needed. It is free, and nothing you listen to
is ever sent to us.

Open MPTree and it finds the songs on your computer by itself, or in a folder you pick.
That is the entire setup. Then there is one large record that turns while your music
plays, with your songs along its edge.

WHAT YOU GET

Works fully offline
Your music plays without a connection.

Free music in Discover
No music of your own yet? Discover has free music from Audius and the Internet Archive:
only what may be downloaded there. Listen, download, and the song stays on your
computer. This part does need internet.

Lyrics
Add the words of a song and read them large, in the place of the record.

Small player
Minimise MPTree and a small player stays on your screen. You can switch it off.

Automatic playlists
Favourites, Recently Played, Most Played and Last Added keep themselves up to date.

Equaliser and crossfade
Shape the sound, fade smoothly from one song into the next, and change the speed.

Cut tracks
Trim a song and keep the piece as a new file. The original is left alone.

Backups
Keep a backup in your own OneDrive, Google Drive or Dropbox folder, and restore it later.

Make it yours
Black or white, and your own covers, cropped to fit.

Media keys
Play, pause and skip with your keyboard's media keys and Windows' own controls.

MPTREE PRO

Do you have Pro in MPTree on Android? Sign in with Google here and it works on this
computer too. Pro adds styles, records and stickers, and never takes a free feature
away. You can use MPTree on up to three devices, your phone included: playlists, likes
and song names are the same everywhere, and your songs go from one device to the others
by themselves. How MPTree looks and sounds on this computer stays on this computer.
Everything is kept in your own Google Drive, not with us.

PRIVATE BY DESIGN

No ads, no tracking, no analytics. Your music and your listening are never sent to
us. Signing in is optional, and even then your library only goes to your own Google
Drive and your own devices. The full privacy policy is at mp-tree.net/privacy.
```

### Features (one per line, max 20)

```
Plays your own music, fully offline
Free music to download in Discover
Lyrics in large type
Small player that stays on your screen
Automatic playlists
Equaliser, crossfade and playback speed
Cut tracks into new files
Backups in your own OneDrive, Google Drive or Dropbox
Media keys
Sync with your phone through your own Google Drive (Pro)
```

### Keywords (max 7)

```
music player, offline music, mp3 player, local music, audio player, playlist, equaliser
```

### What's new in this version (0.1.6, max 1500 characters)

```
MPTree has a whole new look: one large record that turns while your music plays, with
your songs along its edge.

New
- Discover: free music from Audius and the Internet Archive to listen to and download.
- Lyrics in large type, in the place of the record.
- Your playlists as a crate of sleeves.
- A small player when you minimise MPTree. You can switch it off in Settings.
- Backups in your own OneDrive, Google Drive or Dropbox folder.
- Several stickers at once, ready-made and your own (Pro).
- MPTree in Russian.

Better
- Covers inside your song files now show.
- Song and artist are read from the file name when a file has no tags.
- MPTree opens faster after the first time.
- Settings and looks now stay on this computer. Playlists, likes and song names still
  sync with your phone (Pro).
```

---

## nl-nl

### Productnaam

```
MPTree
```

### Korte beschrijving

```
Een privé muziekspeler zonder internet, voor de nummers die al op je computer staan.
```

### Beschrijving

```
MPTree speelt de muziek die al op je computer staat. Geen streaming, geen abonnement,
geen advertenties en geen internet nodig. Het is gratis, en wat je luistert wordt
nooit naar ons gestuurd.

Open MPTree en het vindt de nummers op je computer vanzelf, of in een map die je kiest.
Meer hoef je niet te doen. Daarna draait er één grote plaat mee met je muziek, met je
nummers langs de rand.

WAT JE KRIJGT

Werkt helemaal offline
Je muziek speelt zonder verbinding.

Gratis muziek in Ontdekken
Nog geen eigen muziek? In Ontdekken vind je gratis muziek van Audius en het Internet
Archive: alleen wat je daar mag downloaden. Luister, download, en het nummer blijft op
je computer. Voor dit deel heb je wel internet nodig.

Songteksten
Voeg de tekst van een nummer toe en lees hem groot, op de plek van de plaat.

Kleine speler
Maak MPTree klein en er blijft een kleine speler op je scherm staan. Je kunt hem
uitzetten.

Automatische afspeellijsten
Favorieten, Onlangs gespeeld, Meest gespeeld en Laatst toegevoegd houden zichzelf bij.

Equalizer en crossfade
Stel het geluid in, laat het ene nummer in het volgende overvloeien en verander de
snelheid.

Nummers knippen
Knip een stuk uit een nummer en bewaar het als nieuw bestand. Het origineel blijft
zoals het was.

Back-ups
Bewaar een back-up in je eigen map van OneDrive, Google Drive of Dropbox, en zet hem
later terug.

Maak het van jou
Zwart of wit, en je eigen covers, bijgesneden zoals jij wilt.

Mediatoetsen
Afspelen, pauzeren en overslaan met de mediatoetsen van je toetsenbord en de
bediening van Windows zelf.

MPTREE PRO

Heb je Pro in MPTree op Android? Log hier in met Google en het werkt ook op deze
computer. Pro voegt stijlen, platen en stickers toe en neemt nooit iets weg dat gratis
is. Je gebruikt MPTree op maximaal drie apparaten, je telefoon ook: afspeellijsten,
likes en namen van nummers zijn overal hetzelfde, en je nummers gaan vanzelf van het
ene apparaat naar het andere. Hoe MPTree er op deze computer uitziet en klinkt, blijft
op deze computer. Alles staat in je eigen Google Drive, niet bij ons.

PRIVÉ VAN OPZET

Geen advertenties, geen tracking, geen analytics. Je muziek en wat je luistert worden
nooit naar ons gestuurd. Inloggen hoeft niet, en ook dan gaat je bibliotheek alleen
naar je eigen Google Drive en je eigen apparaten. Het privacybeleid staat op
mp-tree.net/privacy.
```

### Functies

```
Speelt je eigen muziek, helemaal offline
Gratis muziek downloaden in Ontdekken
Songteksten in grote letters
Kleine speler die op je scherm blijft
Automatische afspeellijsten
Equalizer, crossfade en afspeelsnelheid
Nummers knippen tot nieuwe bestanden
Back-ups in je eigen OneDrive, Google Drive of Dropbox
Mediatoetsen
Synchroniseren met je telefoon via je eigen Google Drive (Pro)
```

### Zoekwoorden

```
muziekspeler, offline muziek, mp3 speler, eigen muziek, audiospeler, afspeellijst, equalizer
```

### Nieuw in deze versie (0.1.6)

```
MPTree ziet er helemaal nieuw uit: één grote plaat die meedraait met je muziek, met je
nummers langs de rand.

Nieuw
- Ontdekken: gratis muziek van Audius en het Internet Archive om te luisteren en te
  downloaden.
- Songteksten in grote letters, op de plek van de plaat.
- Je afspeellijsten als een bak vol hoezen.
- Een kleine speler als je MPTree klein maakt. Je zet hem uit bij Instellingen.
- Back-ups in je eigen map van OneDrive, Google Drive of Dropbox.
- Meerdere stickers tegelijk, kant-en-klare en je eigen (Pro).
- MPTree in het Russisch.

Beter
- Covers die in je muziekbestanden zitten, zijn nu te zien.
- Nummer en artiest komen uit de bestandsnaam als een bestand geen gegevens heeft.
- MPTree opent sneller na de eerste keer.
- Instellingen en stijlen blijven nu op deze computer. Afspeellijsten, likes en namen
  van nummers gaan nog steeds gelijk op met je telefoon (Pro).
```

---

## es-es

### Nombre del producto

```
MPTree
```

### Descripción breve

```
Un reproductor de música privado y sin conexión para las canciones que ya tienes en tu ordenador.
```

### Descripción

```
MPTree reproduce la música que ya tienes en tu ordenador. Sin streaming, sin
suscripción, sin anuncios y sin necesidad de internet. Es gratis, y nada de lo que
escuchas se nos envía nunca.

Abre MPTree y encuentra solo las canciones de tu ordenador, o las de una carpeta que
elijas. No hace falta nada más. Después, un gran disco gira mientras suena tu música,
con tus canciones a lo largo del borde.

LO QUE TIENES

Funciona sin conexión
Tu música suena sin conexión.

Música gratis en Descubrir
¿Aún no tienes música? En Descubrir hay música gratis de Audius y del Internet Archive:
solo la que se puede descargar allí. Escucha, descarga, y la canción se queda en tu
ordenador. Esta parte sí necesita internet.

Letras
Añade la letra de una canción y léela en grande, en el lugar del disco.

Reproductor pequeño
Minimiza MPTree y un reproductor pequeño se queda en tu pantalla. Puedes desactivarlo.

Listas automáticas
Favoritas, Escuchadas hace poco, Las más escuchadas y Últimas añadidas se
mantienen al día solas.

Ecualizador y fundido
Ajusta el sonido, pasa suavemente de una canción a la siguiente y cambia la velocidad.

Recortar canciones
Recorta una canción y guarda el trozo como un archivo nuevo. El original no se toca.

Copias de seguridad
Guarda una copia en tu propia carpeta de OneDrive, Google Drive o Dropbox, y restáurala
más tarde.

A tu manera
En negro o en blanco, y con tus propias portadas, recortadas a tu gusto.

Teclas multimedia
Reproduce, pausa y salta con las teclas multimedia del teclado y los controles de
Windows.

MPTREE PRO

¿Tienes Pro en MPTree para Android? Inicia sesión aquí con Google y también funciona en
este ordenador. Pro añade estilos, discos y pegatinas, y nunca quita nada de lo
gratuito. Puedes usar MPTree en hasta tres dispositivos, también tu móvil: las listas,
los me gusta y los nombres de las canciones son iguales en todos, y tus canciones pasan
solas de un dispositivo a otro. El aspecto y el sonido de MPTree en este ordenador se
quedan en este ordenador. Todo se guarda en tu propio Google Drive, no con nosotros.

PRIVADO POR DISEÑO

Sin anuncios, sin rastreo, sin analíticas. Tu música y lo que escuchas nunca se nos
envían. Iniciar sesión es opcional, y aun así tu biblioteca solo va a tu propio Google
Drive y a tus propios dispositivos. La política de privacidad está en
mp-tree.net/privacy.
```

### Características

```
Reproduce tu propia música, sin conexión
Música gratis para descargar en Descubrir
Letras en grande
Reproductor pequeño que se queda en tu pantalla
Listas automáticas
Ecualizador, fundido y velocidad de reproducción
Recorta canciones en archivos nuevos
Copias en tu propio OneDrive, Google Drive o Dropbox
Teclas multimedia
Sincroniza con tu móvil a través de tu propio Google Drive (Pro)
```

### Palabras clave

```
reproductor de música, música sin conexión, reproductor mp3, música local, reproductor de audio, lista de reproducción, ecualizador
```

### Novedades de esta versión (0.1.6)

```
MPTree tiene un aspecto totalmente nuevo: un gran disco que gira mientras suena tu
música, con tus canciones a lo largo del borde.

Nuevo
- Descubrir: música gratis de Audius y del Internet Archive para escuchar y descargar.
- Letras en grande, en el lugar del disco.
- Tus listas como una caja llena de discos.
- Un reproductor pequeño al minimizar MPTree. Puedes desactivarlo en Ajustes.
- Copias en tu propia carpeta de OneDrive, Google Drive o Dropbox.
- Varias pegatinas a la vez, las ya hechas y las tuyas (Pro).
- MPTree en ruso.

Mejor
- Ahora se ven las portadas que están dentro de tus archivos de música.
- La canción y el artista se leen del nombre del archivo si no tiene etiquetas.
- MPTree se abre más rápido después de la primera vez.
- Los ajustes y estilos ahora se quedan en este ordenador. Las listas, los me gusta y
  los nombres de las canciones se siguen sincronizando con tu móvil (Pro).
```

---

## Screenshots

The same five for each language, from `Desktop/store/screenshots/`, in this order.
Take the old ones out first.

| File | Description (max 200 characters) |
|---|---|
| `1-songs.png` | Your songs along one large record |
| `2-lyrics.png` | Lyrics in large type |
| `3-playlists.png` | Your playlists as a crate of sleeves |
| `4-white.png` | The same in white |
| `5-aviela.png` | Aviela, a style of MPTree Pro |

In Dutch: Je nummers langs één grote plaat / Songteksten in grote letters / Je
afspeellijsten als een bak vol hoezen / Hetzelfde in het wit / Aviela, een stijl van
MPTree Pro.

In Spanish: Tus canciones a lo largo de un gran disco / Letras en grande / Tus listas
como una caja llena de discos / Lo mismo en blanco / Aviela, un estilo de MPTree Pro.

Made on 29 December 2026 by `node Desktop/scripts/store-shots.mjs`, with invented songs
and artists. Discover has no picture (it shows real artists), and neither has Lantern
(the man in it is made from Caelan's own photo).
