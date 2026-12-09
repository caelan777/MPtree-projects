# Play Store listing, ready to paste

Everything below is drafted to drop straight into the Google Play Console. Character
limits are noted where Google enforces them. No em or en dashes anywhere, on purpose.

Privacy policy URL to use in the console: **https://mp-tree.net/privacy**
(the `.html` version 308-redirects to this clean URL, so use the clean one)

---

## Release notes for 1.3.7 (max 500 characters each)

The AAB is `MPTree-App/android/app/build/outputs/bundle/release/MPTree-1.3.7.aab`
(versionCode 137, built 2026-11-05 with `npm run build:play` from `main` after merging `discover`;
the next bundle or test build is 138). Test builds 87 to 104. **Something new to declare:** Discover sends
search words to Audius and the Internet Archive and streams and downloads songs from them
(https://mp-tree.net/privacy#discover). In the Data safety form: App activity, In-app search history,
collected, not shared, for app functionality, encrypted in transit. Ontdekken is hidden on the iPhone.

```
<en-GB>
New: Discover. Tap the download button next to Playlists for music that its makers allow you to share, from Audius and the Internet Archive. Browse popular songs, artists and genres, play a whole song first, and download it straight into your Songs. Search both sources from the header. You can now share a whole playlist, the navigation bar stays visible with the player just above it, and a player you fold away stays folded.
</en-GB>
<nl-NL>
Nieuw: Ontdekken. Tik op de downloadknop naast Playlists voor muziek die de makers laten delen, van Audius en het Internet Archive. Blader door populaire nummers, artiesten en genres, luister eerst een heel nummer en download het meteen naar je Liedjes. Zoek in beide bronnen vanuit de kop. Je kunt nu ook een hele playlist delen, de navigatiebalk blijft zichtbaar met de speler er net boven, en een ingeklapte speler blijft ingeklapt.
</nl-NL>
<es-ES>
Nuevo: Descubrir. Toca el botón de descarga junto a Listas para ver música que sus autores dejan compartir, de Audius y el Internet Archive. Explora canciones, artistas y géneros populares, escucha una canción entera antes y descárgala directamente a tus Canciones. Busca en ambas fuentes desde la cabecera. Ahora también puedes compartir una lista entera, la barra de navegación se queda visible con el reproductor justo encima y un reproductor plegado se queda plegado.
</es-ES>
```

---

## Release notes for 1.3.6 (max 500 characters each)

The AAB is `MPTree-App/android/app/build/outputs/bundle/release/MPTree-1.3.6.aab`
(versionCode 118, built 2026-11-02 with `npm run build:play` from `main` after merging `fixes-startup-swipe`;
the next bundle or test build is 119). Test builds 83 to 86. **Something new to declare:** the anonymous
counter (`src/counter.ts`, https://mp-tree.net/privacy#counter) counts app opens, tabs used and Pro and ad moments,
without any id. Update the Data safety form in Play Console before or with this release.

```
<en-GB>
Your songs load while the logo plays. A shared song carries its name, artist and cover. Hold a playlist and tap its X to delete it, with Undo. Tap the record to switch it with the photo, hold it to change the photo. The photo you choose shows on the lock screen. Everything moves faster, and the player opens and closes with a shorter swipe. New here? A card in Songs explains how to add music. Fixed a screen that could freeze after a very short swipe.
</en-GB>
<nl-NL>
Je liedjes laden terwijl het logo speelt. Een gedeeld liedje heeft zijn naam, artiest en hoes. Houd een playlist vast en tik op het kruisje om hem te verwijderen, met Ongedaan maken. Tik op de plaat om te wisselen met de foto, houd hem vast om de foto te veranderen. Je gekozen foto staat op het vergrendelscherm. Alles gaat sneller en de speler opent en sluit met een kortere veeg. Nieuw? Een kaart bij Liedjes legt uit hoe je muziek toevoegt. Een vastloper na een korte veeg is opgelost.
</nl-NL>
<es-ES>
Tus canciones cargan mientras suena el logo. Una canción compartida lleva su nombre, artista y portada. Mantén pulsada una lista y toca su X para borrarla, con Deshacer. Toca el disco para cambiar a la foto, mantenlo para cambiar la foto. La foto que elijas sale en la pantalla de bloqueo. Todo va más rápido y el reproductor se abre y cierra con un gesto más corto. ¿Eres nuevo? Una tarjeta en Canciones explica cómo añadir música. Arreglado un bloqueo tras un gesto muy corto.
</es-ES>
```

---

## Release notes for 1.3.5 (max 500 characters each)

The AAB is `MPTree-App/android/app/build/outputs/bundle/release/MPTree-1.3.5.aab`
(versionCode 112, built 2026-10-28 with `npm run build:play` from the branch `playlists-redesign`; the next bundle or test
build is 113). Test builds 79 to 81; 1.3.4 never went to Play, so these notes cover both. Nothing new to declare: no new
permissions, the ad is the same rewarded ad, and the TikTok row in About only opens a link.

```
<en-GB>
Playlists have a new look: each one is a card with its photo as a record sleeve, grows open from its row and swipes back. The ⋮ menu and selecting share one card of tiles, with everything for a single song. MPTree starts by flying through its logo. Bigger rows on big phones, with the length under the name. Tap the record in the player to change its photo. TikTok is in About. Next up keeps your playlist after reopening, and the first tap after swiping to Playlists works.
</en-GB>
<nl-NL>
Playlists zien er nieuw uit: elke playlist is een kaart met de foto als platenhoes, groeit open uit zijn rij en swipe je terug. Het ⋮-menu en selecteren delen één kaart met tegels, met alles voor één nummer. MPTree start door het logo heen. Grotere rijen op grote telefoons, met de duur onder de naam. Tik op de plaat in de speler om de foto te wijzigen. TikTok staat bij Over MPTree. Hierna onthoudt je playlist na opnieuw openen.
</nl-NL>
<es-ES>
Las listas tienen un aspecto nuevo: cada una es una tarjeta con su foto como funda de disco, se abre desde su fila y vuelve deslizando. El menú ⋮ y la selección comparten una tarjeta de botones, con todo para una canción. MPTree arranca volando a través de su logo. Filas más grandes en teléfonos grandes, con la duración bajo el nombre. Toca el disco en el reproductor para cambiar su foto. TikTok está en Acerca de. A continuación recuerda tu lista al volver a abrir.
</es-ES>
```

---

## Release notes for 1.3.3 (max 500 characters each)

The AAB is `MPTree-App/android/app/build/outputs/bundle/release/MPTree-1.3.3.aab`
(versionCode 108, built 2026-10-26 with `npm run build:play` from the branch `select-fixes`; the next bundle or test
build is 109). Test builds 77 and 78. Upload by 28 October so the Halloween days (28 October to 1 November) are
live in time. Nothing new to declare: the ad is the same rewarded ad as before.

```
<en-GB>
A Halloween surprise from 28 October to 1 November, with a treat. When your day of Pro ends, MPTree asks first, and one more ad keeps it. Selecting songs in a playlist now looks like the Songs page, a new cover for many songs at once sticks, and Edit no longer opens under the selection bar. Next up is as tall as the player and closes from its top, however far you scrolled.
</en-GB>
<nl-NL>
Een Halloween-verrassing van 28 oktober tot 1 november, met iets lekkers. Loopt je dag Pro af, dan vraagt MPTree het eerst en houdt nog één advertentie Pro aan. Nummers selecteren in een playlist ziet er nu uit als bij Nummers, een nieuwe cover voor veel nummers tegelijk blijft staan en Bewerken opent niet meer onder de selectiebalk. Hierna is even hoog als de speler en sluit vanaf de bovenkant, hoe ver je ook scrolt.
</nl-NL>
<es-ES>
Una sorpresa de Halloween del 28 de octubre al 1 de noviembre, con premio. Cuando acaba tu día de Pro, MPTree pregunta antes y un anuncio más lo mantiene. Seleccionar canciones en una lista se ve ahora como en Canciones, una portada nueva para muchas canciones a la vez se queda y Editar ya no se abre bajo la barra de selección. A continuación es tan alto como el reproductor y se cierra desde arriba, aunque hayas bajado.
</es-ES>
```

---

## Release notes for 1.3.2 (max 500 characters each)

The AAB is `MPTree-App/android/app/build/outputs/bundle/release/MPTree-1.3.2.aab`
(versionCode 105, built 2026-10-25 with `npm run build:play` from the branch `full-player`; the next bundle or test
build is 106). Test builds 72 to 76. It holds everything of 1.3.1 too: if 1.3.1 (versionCode 99) never went up,
this one replaces it, and its notes can say a line about smaller phones as well. Nothing new to declare.

```
<en-GB>
A new player: push up for the whole queue, up to 500 songs, and drag songs into a new order. Repeat now goes round all songs or one. Songs from a playlist play in the playlist, and its cover shows it. Put your playlists in your own order. Scrolling folds the header and the player stays. Removing a song keeps the player open.
</en-GB>
<nl-NL>
Een nieuwe speler: veeg omhoog voor de hele wachtrij, tot 500 nummers, en sleep nummers in een andere volgorde. Herhalen kan nu alles of één nummer. Nummers uit een playlist spelen in die playlist, en de cover laat het zien. Zet je playlists in je eigen volgorde. Scrollen klapt de kop in, de speler blijft staan. Verwijderen houdt de speler open.
</nl-NL>
<es-ES>
Un reproductor nuevo: desliza hacia arriba para ver toda la cola, hasta 500 canciones, y arrástralas a otro orden. Repetir puede ser todo o una canción. Las canciones de una lista suenan en esa lista y su portada lo muestra. Ordena tus listas como quieras. Al bajar se pliega la cabecera y el reproductor se queda. Quitar una canción deja el reproductor abierto.
</es-ES>
```

---

## Release notes for 1.3.1 (max 500 characters each)

The AAB is `MPTree-App/android/app/build/outputs/bundle/release/MPTree-1.3.1.aab`
(versionCode 99, built 2026-10-24 with `npm run build:play` from the branch `small-phones`; the next bundle or test
build is 100). Test builds 70 and 71. It holds everything of 1.3.0 too: if 1.3.0 never went live, use 1.3.0's notes
below instead, they cover the bigger changes. Nothing new to declare.

```
<en-GB>
Fits smaller phones and larger text better: rows in Settings no longer squeeze their text, the button to keep a look in Personalise stays clear of the back arrow, and the search bar stays inside the card at the top. A new app icon now changes quietly the next time you leave MPTree, without a question.
</en-GB>
<nl-NL>
Past beter op kleinere telefoons en bij grotere tekst: de regels in Instellingen persen hun tekst niet meer samen, de knop om een stijl te houden in Personaliseren blijft van de terugpijl af, en de zoekbalk blijft binnen de kaart bovenaan. Een nieuw app-icoon wisselt nu stil de volgende keer dat je MPTree verlaat, zonder vraag.
</nl-NL>
<es-ES>
Se ve mejor en teléfonos pequeños y con texto grande: las filas de Ajustes ya no aprietan su texto, el botón para quedarte un estilo en Personalizar ya no tapa la flecha de volver y la barra de búsqueda se queda dentro de la tarjeta de arriba. Un icono nuevo cambia ahora sin preguntar la próxima vez que sales de MPTree.
</es-ES>
```

---

## Release notes for 1.3.0 (max 500 characters each)

The AAB is `MPTree-App/android/app/build/outputs/bundle/release/MPTree-1.3.0.aab`
(versionCode 92, built 2026-10-22 with `npm run build:play`; the next bundle or test build is 93). Test builds 62 to 65
on the branch `personalise-2`. Nothing new to declare: no new permission, and Google's review card (Play In-App
Review) collects nothing for MPTree.

```
<en-GB>
Personalise is new, laid out like Android's own Wallpaper & style. Put your own photo behind the app and choose how strongly it shows. Pick an app icon, with new ones for Aviela and Lantern. Hold a song to pick several: share them, add them to a playlist or play them next. Backup and restore now sit together. The MPTree logo shows on the lock screen, and black mode is easier to read.
</en-GB>
<nl-NL>
Personaliseren is vernieuwd, net als Achtergrond en stijl van Android. Zet je eigen foto achter de app en kies hoe sterk hij te zien is. Kies een app-icoon, met nieuwe voor Aviela en Lantern. Houd een nummer vast om er meer te kiezen: deel ze, zet ze in een playlist of speel ze hierna. Back-up en terugzetten staan nu bij elkaar. Het MPTree-logo staat op je vergrendelscherm en de zwarte modus leest makkelijker.
</nl-NL>
<es-ES>
Personalizar se renueva, como Fondo y estilo de Android. Pon tu propia foto detrás de la app y elige cuánto se ve. Elige un icono, con nuevos para Aviela y Lantern. Mantén pulsada una canción para elegir varias: compártelas, añádelas a una lista o ponlas a continuación. Copia y restauración están ahora juntas. El logo de MPTree aparece en la pantalla de bloqueo y el modo negro se lee mejor.
</es-ES>
```

---

## Release notes for 1.2.9 (max 500 characters each)

The AAB is `MPTree-App/android/app/build/outputs/bundle/release/MPTree-1.2.9.aab`
(versionCode 87, built 2026-10-20 with `npm run build:play`; the next bundle or test build is 88). 1.2.8 plus the
Pro film (public/pro-video.mp4, 7 MB) on the Pro page. Nothing new to declare.

```
<en-GB>
New: a short film at the top of the Pro page shows everything Pro adds, and the two ways to get it. It plays without internet too.
</en-GB>
<nl-NL>
Nieuw: een korte film bovenaan de Pro-pagina laat alles zien wat Pro toevoegt, en de twee manieren om het te krijgen. Hij speelt ook zonder internet.
</nl-NL>
<es-ES>
Novedad: un vídeo corto arriba en la página Pro muestra todo lo que añade Pro y las dos formas de conseguirlo. Funciona también sin internet.
</es-ES>
```

---

## Release notes for 1.2.8 (max 500 characters each)

The AAB is `MPTree-App/android/app/build/outputs/bundle/release/MPTree-1.2.8.aab`
(versionCode 85, built 2026-10-18 with `npm run build:play`; the next bundle or test build is 86). The first
bundle with ads: everything of 1.2.7 plus the ad for a day of Pro instead of the free week. **Declare in Play Console
before sending it for review**: Ads yes, Advertising ID yes, and the Data safety rows for AdMob (all further down in
this file). Upload this one in place of 1.2.5 to 1.2.7.

```
<en-GB>
Try Pro for free: watch one ad and all of Pro is on for 24 hours, as often as you like. Or buy it once, for good.
The Pro page shows both side by side, full screen.
Account & sync is a page of its own: your devices in a triangle, with the songs moving between them.
Fixes: crossfade no longer cuts songs off, a cut MP3 keeps its own length and name, and signing in again keeps the bin.
</en-GB>
<nl-NL>
Probeer Pro gratis: kijk één advertentie en alles van Pro staat 24 uur aan, zo vaak als je wilt. Of koop het één keer, voor altijd.
De Pro-pagina laat ze naast elkaar zien, op het hele scherm.
Account en sync is een eigen pagina: je apparaten in een driehoek, met de nummers die ertussen gaan.
Verbeteringen: crossfade breekt niets meer af, een geknipte MP3 houdt zijn lengte en naam, en opnieuw inloggen bewaart de prullenbak.
</nl-NL>
<es-ES>
Prueba Pro gratis: mira un anuncio y todo Pro se activa 24 horas, tantas veces como quieras. O cómpralo una vez, para siempre.
La página Pro muestra las dos opciones juntas, a pantalla completa.
Cuenta y sincronización es una página propia: tus dispositivos en un triángulo, con las canciones pasando entre ellos.
Correcciones: el fundido ya no corta canciones, un MP3 recortado conserva su duración y nombre, y volver a iniciar sesión mantiene la papelera.
</es-ES>
```

---

## Release notes for 1.2.7 (max 500 characters each)

The AAB is `MPTree-App/android/app/build/outputs/bundle/release/MPTree-1.2.7.aab`
(versionCode 81, built 2026-10-18 with `npm run build:play`; the next bundle or test build is 82). 1.2.6 with the
Account & sync page full screen. Upload this one in place of 1.2.5 and 1.2.6; the notes cover all three.
Nothing new to declare.

```
<en-GB>
Account & sync is a page of its own now, and clearer: your devices in a triangle, with the songs moving between them, and plain words for what is going on.
Fixes.
Crossfade no longer cuts the ending song off on some phones.
A cut MP3 keeps its own length and name. Cuts made before this update are best made again.
Signing in again no longer brings back songs your other devices binned or deleted.
</en-GB>
<nl-NL>
Account en sync is nu een eigen pagina, en duidelijker: je apparaten in een driehoek, met de nummers die ertussen gaan, en gewone woorden voor wat er gebeurt.
Verbeteringen.
Crossfade breekt het nummer dat eindigt niet meer af op sommige telefoons.
Een geknipte MP3 houdt zijn eigen lengte en naam. Knipsels van voor deze update kun je het best opnieuw maken.
Opnieuw inloggen haalt geen nummers meer terug die je andere apparaten hebben weggegooid of verwijderd.
</nl-NL>
<es-ES>
Cuenta y sincronización es ahora una página propia, y más clara: tus dispositivos en un triángulo, con las canciones pasando entre ellos, y palabras sencillas para lo que ocurre.
Correcciones.
El fundido ya no corta la canción que termina en algunos teléfonos.
Un MP3 recortado conserva su propia duración y nombre. Mejor vuelve a hacer los recortes anteriores.
Volver a iniciar sesión ya no recupera canciones que tus otros dispositivos tiraron o borraron.
</es-ES>
```

---

## Release notes for 1.2.6 (max 500 characters each)

The AAB is `MPTree-App/android/app/build/outputs/bundle/release/MPTree-1.2.6.aab`
(versionCode 79, built 2026-10-18 with `npm run build:play`; the next bundle or test build is 80). It has everything
of 1.2.5 except the white with black header start (back to plain white), plus the new Account & sync page, so these
notes cover both: upload this one in place of 1.2.5 if that was not sent yet. Nothing new to declare.

```
<en-GB>
Account & sync is clearer: your devices in a triangle, with the songs moving between them, and plain words for what is going on.
Fixes.
Crossfade no longer cuts the ending song off on some phones.
A cut MP3 keeps its own length and name. Cuts made before this update are best made again.
Signing in again no longer brings back songs your other devices binned or deleted.
</en-GB>
<nl-NL>
Account en sync is duidelijker: je apparaten in een driehoek, met de nummers die ertussen gaan, en gewone woorden voor wat er gebeurt.
Verbeteringen.
Crossfade breekt het nummer dat eindigt niet meer af op sommige telefoons.
Een geknipte MP3 houdt zijn eigen lengte en naam. Knipsels van voor deze update kun je het best opnieuw maken.
Opnieuw inloggen haalt geen nummers meer terug die je andere apparaten hebben weggegooid of verwijderd.
</nl-NL>
<es-ES>
Cuenta y sincronización es más clara: tus dispositivos en un triángulo, con las canciones pasando entre ellos, y palabras sencillas para lo que ocurre.
Correcciones.
El fundido ya no corta la canción que termina en algunos teléfonos.
Un MP3 recortado conserva su propia duración y nombre. Mejor vuelve a hacer los recortes anteriores a esta actualización.
Volver a iniciar sesión ya no recupera canciones que tus otros dispositivos tiraron o borraron.
</es-ES>
```

---

## Release notes for 1.2.5 (max 500 characters each)

The AAB is `MPTree-App/android/app/build/outputs/bundle/release/MPTree-1.2.5.aab`
(versionCode 78, built 2026-10-17 with `npm run build:play`; the next bundle or test build is 79). Nothing new to declare:
no new permission, no ads yet (those are on the `rewarded-ads` branch), and the data safety answers for 1.2.0 still hold.

```
<en-GB>
Fixes.
Crossfade no longer cuts the ending song off on some phones, and the next song no longer starts over.
A cut MP3 keeps its own length and name, also after you delete the original. Cuts made before this update are best made again.
Signing in again no longer brings back songs your other devices binned or deleted.
New to MPTree? It now opens in white with a black header card, free for everyone.
</en-GB>
<nl-NL>
Verbeteringen.
Crossfade breekt het nummer dat eindigt niet meer af op sommige telefoons, en het volgende nummer begint niet meer opnieuw.
Een geknipte MP3 houdt zijn eigen lengte en naam, ook als je het origineel verwijdert. Knipsels van voor deze update kun je het best opnieuw maken.
Opnieuw inloggen haalt geen nummers meer terug die je andere apparaten hebben weggegooid of verwijderd.
Nieuw bij MPTree? De app opent nu in wit met een zwarte kopkaart, gratis voor iedereen.
</nl-NL>
<es-ES>
Correcciones.
El fundido ya no corta la canción que termina en algunos teléfonos, y la siguiente ya no empieza de nuevo.
Un MP3 recortado conserva su propia duración y nombre, también si borras el original. Mejor vuelve a hacer los recortes anteriores a esta actualización.
Volver a iniciar sesión ya no recupera canciones que tus otros dispositivos tiraron o borraron.
¿Nuevo en MPTree? Ahora se abre en blanco con una tarjeta de cabecera negra, gratis para todos.
</es-ES>
```

---

## Release notes for 1.2.4 (max 500 characters each)

The AAB is `MPTree-App/android/app/build/outputs/bundle/release/MPTree-1.2.4.aab`
(versionCode 75, built 2026-10-15 with `npm run build:play`; test builds 55 and 56 took 76 and 77, so the next bundle is 78). Nothing new to declare:
no new permission, and the data safety answers for 1.2.0 still hold.

```
<en-GB>
Lantern has a question for you. Turn it on with Pro and find out.
Lantern now comes in black, white or paper, with a figure in the dark behind your songs.
Under Custom the free colours come first.
Fixes.
Crossfade works every time: it no longer switches itself off after a restart, keeps up with faster playback, and a song that ends early fades into the next.
</en-GB>
<nl-NL>
Lantern heeft een vraag voor je. Zet het aan met Pro en ontdek het.
Lantern is er nu in zwart, wit of papier, met een figuur in het donker achter je nummers.
Bij Aangepast staan de gratis kleuren voorop.
Verbeteringen.
Crossfade werkt altijd: het gaat niet meer vanzelf uit na een herstart, houdt hogere snelheden bij, en een nummer dat vroeg stopt vloeit over in het volgende.
</nl-NL>
<es-ES>
Lantern tiene una pregunta para ti. Actívalo con Pro y descúbrelo.
Lantern ahora viene en negro, blanco o papel, con una figura en la oscuridad detrás de tus canciones.
En Personalizado los colores gratis van primero.
Correcciones.
El fundido funciona siempre: ya no se apaga solo tras reiniciar, sigue el ritmo a más velocidad y una canción que acaba antes se funde con la siguiente.
</es-ES>
```

---

## Release notes for 1.2.3 (max 500 characters each)

The AAB is `MPTree-App/android/app/build/outputs/bundle/release/MPTree-1.2.3.aab`
(versionCode 68, built 2026-10-14 with `npm run build:play`; test builds 49 to 54 took 69 to 74, so a rebuilt bundle is 75). It is the first
Play bundle with R8 on; its mapping file is inside the bundle, so Play needs no
separate upload. Nothing new to declare: no new permission (Lantern's voice is a
sound file in the app, nothing is recorded), and the data safety answers for
1.2.0 still hold.

```
<en-GB>
Personalise is new: pick a style and see it on the whole app before you keep it. Black, White, Paper and Stone, and with Pro two with a name: Aviela, pink with flowers, and Lantern, in green. Lantern has a question for you.
Crop a cover to fit when you set one.
Shuffle and repeat each have their own button, and shuffle stays in the playlist you are playing.
Skipping songs is smoother.
</en-GB>
<nl-NL>
Personaliseren is nieuw: kies een stijl en zie hem op de hele app voor je hem houdt. Zwart, Wit, Papier en Steen, en met Pro twee met een naam: Aviela, roze met bloemen, en Lantern, in groen. Lantern heeft een vraag voor je.
Snijd een cover bij als je er een kiest.
Shuffle en herhalen hebben elk een eigen knop, en shuffle blijft in de afspeellijst die je speelt.
Nummers overslaan gaat soepeler.
</nl-NL>
<es-ES>
Personalizar es nuevo: elige un estilo y míralo en toda la app antes de quedártelo. Negro, Blanco, Papel y Piedra, y con Pro dos con nombre: Aviela, rosa con flores, y Lantern, en verde. Lantern tiene una pregunta para ti.
Recorta una portada para que encaje al elegirla.
Aleatorio y repetir tienen cada uno su botón, y el aleatorio se queda en la lista que estás escuchando.
Saltar canciones va más fluido.
</es-ES>
```

---

## Release notes for 1.2.2 (max 500 characters each)

The AAB is `MPTree-App/android/app/build/outputs/bundle/release/MPTree-1.2.2.aab`
(versionCode 50; test builds 32 to 48 took 51 to 67, and 1.2.3 is 68). Nothing new to declare: no new permission, and the data safety
answers for 1.2.0 still hold. The `es-ES` block is only of use once the listing
itself has a Spanish translation in the console.

```
<en-GB>
MPTree now speaks Spanish. Pick it in Settings, Language.
Cutting a song is simpler: one bar with two grips, and a button to hear the piece before you save it.
Fixes.
A cut now plays only the part you cut, also with the screen off.
A song that is moved to the bin or deleted leaves the queue, so it is not played when its turn comes.
</en-GB>
<nl-NL>
MPTree spreekt nu Spaans. Kies het in Instellingen, Taal.
Een nummer knippen is eenvoudiger: één balk met twee grepen, en een knop om het stuk te beluisteren voor je het opslaat.
Verbeteringen.
Een knipsel speelt nu alleen het stuk dat je hebt geknipt, ook met het scherm uit.
Een nummer dat naar de prullenbak gaat of verwijderd wordt, verdwijnt uit de wachtrij en wordt dus niet meer gespeeld als het aan de beurt is.
</nl-NL>
<es-ES>
MPTree ahora habla español. Elígelo en Ajustes, Idioma.
Recortar una canción es más sencillo: una barra con dos tiradores y un botón para escuchar el trozo antes de guardarlo.
Correcciones.
Un recorte ahora reproduce solo la parte que recortaste, también con la pantalla apagada.
Una canción que va a la papelera o se elimina sale de la cola, así que ya no suena cuando le toca.
</es-ES>
```

---

## Release notes for 1.2.1 (max 500 characters each)

The AAB is `MPTree-App/android/app/build/outputs/bundle/release/MPTree-1.2.1.aab`
(versionCode 46). Fixes only: nothing new to declare, and the data safety answers
for 1.2.0 still hold. The one change to the manifest is the WAKE_LOCK permission,
which needs no declaration.

```
<en-GB>
Fixes.
Music keeps playing when you swipe MPTree away, and comes back after another app has made a sound.
Deleting a song for good now takes one go.
Opening MPTree while music is playing brings the queue back, so Next works again.
Deleting a cut no longer deletes the song it was cut from.
A memory card that is taken out no longer counts as deleted songs on your other devices.
</en-GB>
<nl-NL>
Verbeteringen.
Muziek speelt door als je MPTree wegveegt, en komt terug nadat een andere app geluid heeft gemaakt.
Een nummer voorgoed verwijderen kan nu in één keer.
Open je MPTree terwijl er muziek speelt, dan is de wachtrij er weer en werkt Volgende.
Een knipsel verwijderen verwijdert niet meer het nummer waaruit het geknipt is.
Een geheugenkaart die eruit is telt niet meer als verwijderde nummers op je andere apparaten.
</nl-NL>
```

---

## Release notes for 1.2.0 (max 500 characters each)

The AAB is `MPTree-App/android/app/build/outputs/bundle/release/MPTree-1.2.0.aab`
(versionCode 42).

```
<en-GB>
New with Pro: the MPTree account. Sign in with Google on up to three devices and they share one library: playlists, likes and settings. Your songs go from one device to the others by themselves, over wifi. Everything stays in your own Google Drive. Buy Pro once and every device on your account has it.
Deleted a song for good? The bin now has a Permanently deleted tab, so you can get it back from your other devices.
</en-GB>
<nl-NL>
Nieuw met Pro: het MPTree-account. Log in met Google op maximaal drie apparaten en ze delen één bibliotheek: afspeellijsten, likes en instellingen. Je nummers gaan vanzelf van het ene apparaat naar de andere, via wifi. Alles blijft in je eigen Google Drive. Koop Pro één keer en elk apparaat op je account heeft het.
Een nummer voorgoed verwijderd? In de prullenbak staat nu Permanent verwijderd, zodat je het terughaalt van je andere apparaten.
</nl-NL>
```

---

## Store listing text

### App name (max 30 characters)

```
MPTree
```

Alternative if you want keywords in the title (28 chars):

```
MPTree: Offline Music Player
```

### Short description (max 80 characters)

```
A private, offline music player for the songs already on your phone.
```
(67 characters)

### Full description (max 4000 characters)

```
MPTree plays the music that is already on your phone. No streaming, no subscription,
and no internet needed. It is free, and nothing you listen to is ever sent to us.

Open MPTree, allow it to find your audio files, and your whole library is ready to play.
That is the entire setup.

WHAT YOU GET

Works fully offline
Your music plays without a connection, anywhere, anytime.

Automatic playlists
Favourites, Recently Played, Most Played, and Last Added keep themselves up to date, so
your music is organised without any work from you.

Equaliser and crossfade
Shape the sound with a built in equaliser, fade smoothly between tracks, and change the
playback speed to taste.

Cut tracks
Trim any song and save the result as a new file. The original is left untouched.

Home screen widget and media controls
Control playback from your lock screen, your notifications, and a home screen widget.
Playback keeps going with the screen off.

Backups
Save your playlists, artwork, and music to a single file, and restore it later or on a
new phone.

MPTREE PRO

One purchase, no subscription. Pro adds styles such as Aviela and Lantern, records and
colours, and never takes a free feature away. Want to try it first? Watch one ad and
Pro is on for 24 hours, as often as you like.

With Pro you can also sign in with Google and use MPTree on up to three devices. Your
playlists, likes and settings are the same on all of them, and your songs go from one
device to the others by themselves. Everything is kept in your own Google Drive, not
with us. Buy Pro once and every device you sign in on has it.

PRIVATE BY DESIGN

MPTree has no tracking and no analytics, and shows an ad only when you ask for one to
try Pro. There is no server, so your music and your listening are never sent to us. Signing in is optional, and even then your library
only goes to your own Google Drive and your own devices. See the full privacy policy at
mp-tree.net/privacy.

MADE FOR YOUR OWN MUSIC

MPTree is a player for audio files you already have on your device. It is perfect if you
keep your own music collection and want a fast, clean, private way to listen to it.

Free, no catch. Just your music, on your devices.
```

---

## Store listing in Russian (ru-RU)

Added November 2026, with the Russian app. Play Console → Store presence → Main store
listing → Manage translations → Russian. Written fresh rather than translated line by
line: it names Discover, and it says "anonymous counter" where the English still says
"no analytics" (the English needs that fix too).

### App name (max 30 characters)

```
MPTree: офлайн-плеер музыки
```
(27 characters)

### Short description (max 80 characters)

```
Плеер для музыки на вашем телефоне. Без интернета, без подписки, без слежки.
```
(76 characters)

### Full description (max 4000 characters)

```
MPTree играет музыку, которая уже есть на вашем телефоне. Без стриминга, без подписки и
без интернета. Это бесплатно, и то, что вы слушаете, никуда не отправляется.

Откройте MPTree, разрешите ему найти аудиофайлы, и вся медиатека готова. Это вся
настройка.

ЧТО ВНУТРИ

Работает без интернета
Музыка играет без связи: в метро, в самолёте, где угодно.

Бесплатная музыка в «Обзоре»
Нет своих песен? В «Обзоре» есть бесплатная музыка с Audius и Internet Archive: только
то, что исполнители сами разрешают скачивать. Послушайте, скачайте одним нажатием, и
песня останется на телефоне.

Автоплейлисты
Избранное, Недавно играли, Чаще всего и Последние добавленные обновляются сами.

Эквалайзер и плавный переход
Настройте звук встроенным эквалайзером, смешивайте треки на стыке и меняйте скорость.

Обрезка треков
Обрежьте любую песню и сохраните результат как новый файл. Оригинал не меняется.

Виджет и управление
Управляйте музыкой с экрана блокировки, из уведомлений и с виджета. Музыка играет и с
выключенным экраном.

Резервные копии
Сохраните плейлисты, обложки и музыку в одну папку и восстановите позже или на новом
телефоне.

MPTREE PRO

Один платёж, без подписки. Pro добавляет стили Aviela и Lantern, пластинки, цвета и
значки и никогда не отнимает бесплатные функции. Хотите попробовать? Нажмите «Смотреть
рекламу», и Pro включится на 24 часа. Если рекламы для вас нет, день Pro всё равно
включится.

С Pro можно войти через Google и пользоваться MPTree на трёх устройствах. Плейлисты,
лайки и настройки на всех одинаковые, а песни сами переходят с одного устройства на
другое. Всё хранится в вашем собственном Google Диске, а не у нас.

ПРИВАТНОСТЬ

В MPTree нет слежки. Есть только анонимный счётчик: он узнаёт, сколько людей открыли
приложение за день, без ID, без cookie и без данных о ваших песнях. Реклама показывается,
только когда вы сами просите. Вход в аккаунт необязателен. Полная политика
конфиденциальности: mp-tree.net/privacy (на английском).

ДЛЯ ВАШЕЙ МУЗЫКИ

MPTree играет аудиофайлы, которые у вас уже есть. Быстро, чисто и только для вас.

Бесплатно и без подвоха. Просто ваша музыка на ваших устройствах.
```

---

## Store listing in Brazilian Portuguese (pt-BR)

Added December 2026, with the Portuguese app. Play Console → Store presence → Main store
listing → Manage translations → Portuguese (Brazil), pt-BR. Written fresh like the Russian
one: it names Discover (Descobrir) and says "contador anônimo" for the counter.

### App name (max 30 characters)

```
MPTree: música offline
```
(22 characters)

### Short description (max 80 characters)

```
Toca as músicas do seu celular. Sem internet, sem assinatura, sem rastreio.
```
(75 characters)

### Full description (max 4000 characters)

```
O MPTree toca as músicas que já estão no seu celular. Sem streaming, sem assinatura e
sem internet. É grátis, e o que você ouve não é enviado para ninguém.

Abra o MPTree, deixe ele encontrar seus arquivos de áudio, e toda a sua biblioteca está
pronta. É só isso.

O QUE TEM DENTRO

Funciona sem internet
Suas músicas tocam sem conexão: no ônibus, no metrô, no avião, em qualquer lugar.

Música grátis no Descobrir
Ainda não tem músicas? No Descobrir tem música grátis do Audius e do Internet Archive:
só o que os próprios artistas deixam baixar. Ouça, baixe com um toque, e a música fica
no seu celular.

Playlists automáticas
Favoritas, Tocadas recentemente, Mais tocadas e Adicionadas por último se atualizam
sozinhas.

Equalizador e crossfade
Ajuste o som com o equalizador, misture uma música com a próxima e mude a velocidade.

Cortar músicas
Corte qualquer música e salve o resultado como um arquivo novo. O original não muda.

Widget e controles
Controle a música pela tela de bloqueio, pelas notificações e pelo widget. A música
continua tocando com a tela desligada.

Backups
Salve suas playlists, capas e músicas numa pasta só, e restaure depois ou num celular
novo.

MPTREE PRO

Um pagamento só, sem assinatura. O Pro traz os estilos Aviela e Lantern, discos, cores e
ícones, e nunca tira nada do que é grátis. Quer experimentar antes? Toque em Ver anúncio
e o Pro fica ligado por 24 horas. Se não houver anúncio para você, o dia de Pro liga
mesmo assim.

Com o Pro, você pode entrar com o Google e usar o MPTree em até três aparelhos.
Playlists, curtidas e configurações ficam iguais em todos, e as músicas passam sozinhas
de um aparelho para o outro. Tudo fica no seu próprio Google Drive, não com a gente.

PRIVACIDADE

O MPTree não rastreia você. Só existe um contador anônimo: ele conta quantas pessoas
abriram o app no dia, sem ID, sem cookie e sem nada sobre as suas músicas. Anúncio só
aparece quando você mesmo pede. Entrar numa conta é opcional. Política de privacidade
completa: mp-tree.net/privacy (em inglês).

PARA A SUA MÚSICA

O MPTree toca os arquivos de áudio que você já tem. Rápido, limpo e só seu.

Grátis e sem pegadinha. Só a sua música, nos seus aparelhos.
```

---

## Data safety form (Play Console → App content → Data safety)

Accurate from 1.2.0, the version with the MPTree account. (Up to 1.1.0 the answer was
simply "No data collected".)

Why anything counts as collected: Play calls data "collected" when the app sends it off
the device, even to the user's own Google Drive. Signing in to an MPTree account sends
the library to the Drive app folder and the songs to the user's other devices, so those
types are declared. Nothing reaches us.

**Data collection and security**
- Does your app collect or share any of the required user data types? **Yes.**
- Is all of the user data collected by your app encrypted in transit? **Yes.** (Drive is
  HTTPS; songs sent directly go over WebRTC, which is always encrypted.)
- Which of the following methods of account creation does your app support? **OAuth**
  (Sign in with Google). There is no username or password of our own.
- Delete account URL: **https://mp-tree.net/privacy#delete-account** (the steps, and what
  is deleted and what stays).
- Delete some data without deleting the account (optional): leave empty.
- Do you provide a way for users to request that their data is deleted? **Yes.**
  (Delete hidden app data in Google Drive, see the same page.)

**Data types.** Tick exactly these. For each one: **Collected: yes. Shared: no** (it only
goes to the user's own Drive and own devices, at their request). **Processed
ephemerally: no. Required or optional: optional** (only when signed in). **Purpose: App
functionality.**

| Category | Data type | What it is in MPTree |
|---|---|---|
| Audio | Music files | Songs moving between the user's devices, sometimes waiting in their Drive |
| Photos and videos | Photos | Covers the user sets, saved in the library |
| App activity | App interactions | Likes and play counts |
| App activity | Other user-generated content | Playlists, song names, lyrics, the bin, settings |
| Device or other IDs | Device or other IDs | A number per device in the list of devices, so they can tell each other apart |
| Personal info | User IDs | A hash of the MPTree account's email, kept by Google Play with the Pro purchase (obfuscated account id) so one purchase goes to one account. Purpose: App functionality and Fraud prevention, security, and compliance |

**Ads (Google AdMob, the ad for a day of Pro).** Google's SDK collects these itself,
only when someone asks for an ad. Tick them as Google lists them for AdMob
(support.google.com/admob/answer/11128377; check it again before filling in, it changes).
For each: **Collected: yes. Shared: yes** (with Google). **Processed ephemerally: no.
Required or optional: optional** (only when an ad is asked for). **Purpose: Advertising
or marketing, Analytics, Fraud prevention, security, and compliance.**

| Category | Data type | What it is |
|---|---|---|
| Location | Approximate location | Worked out by Google from the IP address |
| App activity | App interactions | Whether the ad was watched, tapped |
| App info and performance | Crash logs, Diagnostics | The ad SDK's own |
| Device or other IDs | Device or other IDs | The advertising ID (also tick Advertising in the row above) |

Not ticked, on purpose:
- **Email address / Name:** MPTree reads them from Google only to show which account is
  signed in. They are not sent anywhere.
- **Purchase history:** Google Play handles Pro; MPTree only asks Play whether it is owned.
- **Precise location, contacts, messages, health, financial info, web history:** none of
  it. MPTree itself sends no crash logs or diagnostics; only the ad SDK does (above).

If Google asks about the audio files permission: audio is read on the device to play it.
It only leaves the device when the user signs in, and then only to their own devices
and Drive.

---

## Content rating questionnaire (Play Console → App content → Content rating)

Category to pick: **Utility, Productivity, Communication, or Other** (a music player is a
utility). Then answer the questionnaire:

- Violence: No
- Sexuality: No
- Language (profanity): No
- Controlled substances: No
- Gambling: No
- User generated content or user to user communication: No (the account only syncs
  between the user's own devices; nobody can see or reach anyone else)
- Shares user location: No
- Digital purchases: **Yes** (MPTree Pro, a one-time purchase through Google Play)

Expected outcome: rated for **Everyone / PEGI 3 / all ages**.

---

## App content declarations (Play Console → App content)

- Privacy policy: **https://mp-tree.net/privacy**
- Ads: **Yes, this app contains ads.** (Rewarded video only, and only when asked for.)
- Advertising ID (App content → Advertising ID): **Yes, it uses an advertising ID**, for
  **Advertising or marketing**. The ads SDK adds the AD_ID permission itself.
- App access: **All functionality is available without special access.** Nothing needs a
  login of ours. Pro is a purchase, and it can be tried for 24 hours by watching one ad:
  tap anything Pro (a Pro record in Personalise, say), then Watch an ad. Buying Pro starts with signing in with Google (the reviewer's own
  account, it is the MPTree account that keeps Pro), so no test credentials are
  needed. Granting the audio permission on first launch reveals the full library.
- Content ratings: complete the questionnaire above.
- Target audience and content: choose the age groups you want. MPTree is fine for all
  ages, but if you select an age group that includes children you take on extra Play
  policy obligations, so the simplest choice is **13 and older**.
- News app: No.
- COVID-19 contact tracing or status app: No.
- Data safety: complete the form above.
- Government app: No.
- Financial features: None.
- Health: No.

### Permissions declaration

- READ_MEDIA_AUDIO / READ_EXTERNAL_STORAGE: used to find and play the user's local audio
  files. Core function of a music player.
- FOREGROUND_SERVICE + FOREGROUND_SERVICE_MEDIA_PLAYBACK: used to keep music playing and
  show media controls while the app is in the background or the screen is off. This is the
  standard, allowed use for a media player. If prompted, select the **Media playback** use
  case.
- INTERNET: Google Play for Pro, and the MPTree account when the user signs in: their
  own Google Drive app folder, and songs sent directly to their own other devices. No
  streaming, no analytics, nothing sent to a server of ours (there is none).
- ACCESS_NETWORK_STATE: to move songs on wifi only, unless the user allows mobile data.

---

## Store settings

- App category: **Music & Audio**
- Tags: music player, offline, audio, equalizer (pick from Play's tag list)
- Contact email: **caelanverycool@gmail.com**
- Website: **https://mp-tree.net**
- External marketing: your call

---

## Graphics checklist (what still needs a file)

| Asset | Size | Status |
|---|---|---|
| App icon | 512 x 512 PNG | Have it: `Branding/icon/app-icon-512.png` |
| Feature graphic | 1024 x 500 PNG | See `Branding/store/` (generated), regenerate if branding changes |
| Phone screenshots | min 2, up to 8, min 320px side | TODO: capture from the app on a device or emulator |
| Tablet screenshots | optional | Skip unless you want tablet featuring |

For phone screenshots, capture the real app: the Songs list, a playing track, Playlists,
and the equaliser make a strong set of four.
