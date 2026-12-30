# Presupuestos de eventos — guía del proyecto

Web interna de **Lucas Di Pardo** (DJ, Chivilcoy) y **Barisone Barbalace** (técnica para eventos: sonido, luces, pantallas LED, estructuras) para armar presupuestos y propuestas de montaje. La usan Lucas y sus socios (Matías Barisone, Juan Ignacio Barbalace). Todo en español rioplatense (vos, sin "che").

- Publicada con **GitHub Pages** desde `main` (raíz): https://lucasdipardo.github.io/PresupuestosEventos/
- Sin build ni dependencias locales: `index.html` (estructura + CSS) y `app.js` (toda la lógica, JS plano en un bloque `{ }`). Librerías por CDN, cargadas recién cuando se usan.
- Fotos iniciales en `img/`; las que suben los usuarios van a Supabase Storage.

## Secciones de la web
| Sección | Qué hace |
|---|---|
| Presupuestos | Packs con líneas del catálogo (cantidad × precio, m² = ancho × alto), ajuste por descuento % o precio final, adicionales que no suman, fotos y armados adjuntos, vista previa A4 en vivo y PDF. |
| Armados | Diseñador de montajes a escala en metros: pantallas LED (de a 0,5 m), escenarios, cabina DJ, Beam, cabezal strobo, strobo, spot, torres Layher, truss, persona de escala, sonido (sub 18" simple y doble, line array V10, QSC K12), mesas (redonda, cuadrada, principal), máscaras para pantallas y formas (caja, cilindro, esfera, cono, panel) para escenografía y techos. Vistas frente / planta / costado / 3D, girar visto de arriba e inclinar de frente, repetir en grilla, selección múltiple, PDF de planos sin precios, exportación `.glb` para Blender, Compartir 3D, grabar recorrido, "Pasar a presupuesto". |
| Precios | Catálogo: categoría, unidad (unidad, m², metro, hora, evento, km), moneda USD/ARS, precio, costo interno, foto. Cotización del dólar en `settings/main.rate`. |
| Stock | Cantidades propias por dueño en cada ítem del catálogo (`item.stock = {ownerId: cantidad}`, dueños en `settings/main.owners`), disponibilidad por rango de fechas y subalquileres/compras (`subs`). Solo informa, nunca bloquea. |
| Fotos | Banco de fotos "Armados" / "Equipos". |
| Marcas | Logo, colores, firma, Instagram y condiciones por marca (Lucas Di Pardo violeta; Barisone Barbalace blanco/gris con logo blanco). |
| Salones | Plantas a escala (zonas rectangulares que pueden formar L, fijos: barra, columnas, puertas; mesas, living, piso metalizado y techo espejado). Se ubican armados (girables de a 90°) o piezas sueltas armadas ahí mismo, y la web avisa si algo se sale de las paredes, pasa el techo o choca con un fijo. Bloqueo con candado, selección múltiple, vista 3D, PDF de planta, `.glb`, Compartir 3D y recorrido. |
| Usuarios | Emails habilitados (`members`). |

## Datos (Supabase, proyecto "Presupuestos", ref `pirbfzakwgmfdywrsppt`, sa-east-1)
- Tabla genérica `public.docs(col, id, data jsonb, updated_at)`, PK `(col,id)`. Colecciones: `items`, `photos`, `brands`, `quotes`, `layouts`, `salones`, `subs`, `settings`.
- `app.js` expone un adaptador tipo `db.collection(col).onSnapshot()` / `db.doc('col/id').set()|delete()` sobre esa tabla + Realtime (`postgres_changes` en `docs`).
- `public.members(email)`: lista blanca. RLS en `docs`, `members` y Storage: solo usuarios autenticados cuyo email está en `members` (`public.is_member()`).
- Triggers: `autoconfirm_member` (confirma el email al registrarse si está en `members`) y `confirm_existing_member` (confirma cuentas ya creadas al agregarlas).
- Storage: bucket público `fotos` (escritura solo miembros). `blob(id)`: `img/...` o `https://` se usan tal cual; otro id = ruta en el bucket.
- La clave en `app.js` es la *publishable* (pública por diseño); la seguridad está en RLS.

## Modelo de un armado (`layouts`)
`{id, name, client, brandId, notes, template, w, h, dep, els:[...]}` — `w` ancho, `h` alto, `dep` profundidad del espacio (m).
Cada elemento: `{id, t, x, y, z, w, h, d, ang, ...}`
- `x` desde la izquierda, `y` altura desde el piso, `z` desde el frente hacia atrás (0 = frente/boca), `w/h/d` ancho/alto/fondo, `yaw` giro visto de arriba (grados, horario) y `ang` inclinación en el plano frontal (grados, horario).
- `yaw`: en Planta se rota el dibujo; en Frente y Costado se dibuja la caja que ocupa girado (`projEl()`, `projBox()`), en 3D `rotation.y = −yaw` (orden YXZ) y en los salones la huella usa la caja girada. Sillas giradas con `rotLocal()`.
- Tipos `t`: `screen` (w,h múltiplos de 0,5; `label`), `stage`, `booth`, `light` (`kind`: beam, mstrobe, strobe, spot, wash, par), `tower`, `truss`, `person`, `shape`, `table`, `speaker`, `mask`.
- `speaker` (`SPK`): `kind` sub18 (0,55×0,7×0,75), sub218 (1,1×0,62×0,8), v10 (Studiomaster/STS V10: módulo 0,81×0,29×0,49; `n` módulos, `h = n × 0,29`, `splay` grados entre módulos, se dibuja colgado con bumper), k12 (QSC K12: 0,36×0,6×0,35). "+ PA V10 izq. y der." agrega dos arrays de 4. Cuentan en el resumen, en "Contra el stock total" y en "Pasar a presupuesto" (V10 en módulos), buscando el ítem por regex de `SPK`.
- `mask` (máscaras para pantallas, `MASKS`/`maskPts()`): `shape` circle | triangle | diamond | hexagon | octagon | star | arch | cross | rrect, `hole` (true = tapa el rectángulo w×h menos la forma; false = forma sólida), `color`, d 0,05. Al agregarla toma el tamaño de la pantalla seleccionada (o la más grande) y queda 6 cm adelante; "Ajustar a la pantalla" la vuelve a encajar. En 3D, `ExtrudeGeometry` con agujero. No pasa al presupuesto ni al stock.
- "Copiar en espejo" duplica el elemento del otro lado (x = W − x − w), invierte giro e inclinación y cambia izquierda/derecha en el nombre.
- `openLayout()` trae de vuelta adentro del espacio los elementos que hayan quedado a más de 3 m afuera (falla vieja del arrastre: el punto inicial se calculaba con el SVG ya reemplazado).
- `table` (mesas dentro de un armado, por ejemplo arriba de un escenario): `kind` round | square | tablon, `w` (diámetro/lado/largo), `d`, `h` (0,75), `seats`, `chairs` back | both (tablón: sillas de un lado mirando al público o de los dos), `color` (mantel), `label`. Sillas con `chairSpots()` (coordenadas locales, +z hacia el público). Al agregarla se apoya sobre el escenario más alto si hay uno. No pasa al presupuesto ni al stock.
- `shape` (escenografía y techos): `shape` box | cylinder | sphere | cone | panel | hexagon, `axis` y | x | z (cilindro parado o acostado), `color`, `finish` mate | espejado | trans, `label`. Diámetro y largo se guardan en w/h/d (`shapeDims()`, `shapeSet()`, `shapeNorm()`). `hexagon`: prisma visto de arriba con puntas a izquierda y derecha (`hexPts()`), w = punta a punta, d = lado a lado, `ring` = ancho de mesada (0 = maciza; `hexIn()` da la escala del hueco). En el salón, "+ Barra hexagonal" crea la pieza (4 × 3,46 m, alto 1,1, mesada 0,6) y el plano la dibuja hexagonal. No pasan al presupuesto ni al stock.
- "Repetir en grilla" copia el elemento seleccionado n veces a lo ancho y hacia atrás con una separación.
- Selección múltiple: `S.laySel` es el principal y `S.layMore` el resto (`layIds()`, `layEls()`, `setMulti()`); asignar `S.laySel` a mano limpia `layMore` (setter en `S`). Se selecciona con recuadro (arrastrar en vacío), Shift/Ctrl+clic, el botón "Seleccionar varios" (para el celular) o Ctrl+A. `multiOp()`: girar cada uno o el conjunto, inclinar, alinear, repartir, altura y color a todos, duplicar, eliminar. Arrastre, flechas, R y Supr actúan sobre todos.
- Lista "Elementos" (`layListHTML()`, `elName()`, `elInfo()`): todos los elementos del armado para elegirlos aunque estén tapados (Shift/Ctrl suma varios); el ojo los oculta solo en el dibujo 2D (`S.layHide`, no se guarda, se vacía al abrir). En salones igual: `salListHTML()`, `salName()`, `S.salHide` (armados, mobiliario y fijos; las zonas no se ocultan).
- "⛶ Agrandar" (`S.big`, botón `#bigv` en la barra de vistas, armados y salones): la grilla `.dz` pasa a `.dz.big` (fija a toda la pantalla), el dibujo ocupa el alto de la ventana, se ocultan las barras de agregar y los datos de abajo, el panel lateral queda con scroll. El 3D toma el alto del contenedor. Esc vuelve (si hay algo seleccionado, primero lo deselecciona).
- Pantallas viejas con `cols/rows/rot` se convierten a metros con `normEl()`.
- En 3D/glb: eje Y arriba, metros, el frente mira a +Z. La cara LED de la pantalla y la rejilla del sonido son el frente de la misma caja (material por cara `[.., .., .., .., frente, ..]`), nunca una lámina pegada adelante: en `model-viewer` con modelos grandes (salones) dos caras a 1 mm parpadean al girar. Acabado espejado con metalness .7 (con 1 el visor sin mapa de entorno lo muestra negro).

## Salón (`salones`)
`{id, name, brandId, notes, zones:[{id,name,x,y,w,d,h}], fixed:[{id,t,name,x,y,w,d,h}], places:[{id,layoutId,x,y,rot}], furn:[{id,t,name,x,y,w,d,h,seats}]}`
- Planta con x hacia la derecha e y hacia abajo (como el plano). `h` de zona = techo (0 = sin dato, no se controla).
- `fixed.t`: barra, columna, puerta (área de paso libre), otro.
- `furn` (mobiliario y áreas, siempre arrastrables): `mesa_r` (w = diámetro), `mesa_c` (w = lado), `tablon`, `living`, `pista` (piso metalizado, m²), `techo` (techo espejado, m², `h` = altura de colgado). `(x,y)` = esquina superior izquierda de lo que ocupa con sillas (`fp()`). Avisos: se sale del salón, choca con fijos/armados, mesa sobre la pista, sillas que se chocan, techo espejado más alto que el techo.
- Selección múltiple igual que en armados: `S.salSel` + `S.salMore` (ids `tipo:id`), `salIds()`, `salObj()`, `salMultiOp()` (alinear, repartir, girar armados, bloquear/desbloquear, duplicar mobiliario, eliminar mobiliario y armados). Con el mouse, arrastrar sobre una zona encierra (no la mueve); zonas y fijos entran al recuadro solo con "Editar paredes y fijos".
- `locked: true` en zonas, fijos, mobiliario o armados ubicados: no se arrastran, no se mueven con flechas ni se giran (candado en el plano).
- Piezas sueltas: escenario, pantalla, cabina, torre, truss o forma creados desde el salón son armados de un solo elemento con `fromSalon: <id del salón>` (`newPiece()`, `fitPiece()`). Se editan en el panel del salón, no aparecen en la lista de Armados ni en "Ubicar un armado", se borran al sacarlos del salón y se copian al duplicarlo.
- "Armado nuevo acá" crea un armado completo, lo ubica y abre el diseñador con `S.backToSal` para volver al salón.
- Vista 3D del salón: `buildSalonScene()` (la misma escena que el `.glb`) + contorno de las zonas.
- Ubicación de un armado: `(x,y)` es la esquina frente-izquierda; `rot` 0/90/180/270 (horario). Con rot 0 el frente mira hacia abajo del plano. `plMap()` pasa coordenadas del armado al salón; al girar se compensa para que gire sobre su centro.
- Primer salón cargado: Vallerga (Chivilcoy) desde el plano de una event planner: salón 24×12 + sector 15×6, deck Summit 4×4, carpa exterior 12×20, barra de cemento fija. Faltan techos y puertas.

## Compartir 3D y recorrido
- "Compartir 3D" (armados y salones): exporta la escena a `.glb`, la sube a `fotos/share/<shareKey>.glb` (upsert, `shareKey` guardado en el armado/salón, así el link no cambia) y arma un link a `ver.html?m=<url pública>&t=<título>&s=<subtítulo>[&ar=fixed]`.
- `ver.html`: página pública sin login con `<model-viewer>` 4.4.0 (girar, zoom y realidad aumentada; en armados a escala real con `ar=fixed`). Solo acepta modelos de `.../public/fotos/share/`. No muestra precios.
- "🎥 Grabar recorrido" (en la pestaña 3D): `recordTour()` mueve la cámara por un camino (`tourPath()`: en armados acercamiento + media vuelta; en salones una persona mirando alrededor hacia los armados y después vista general), graba el canvas con MediaRecorder a 1280×720 (MP4 si el navegador puede, si no WebM) y lo descarga.

## Presupuesto (`quotes`)
`{title, client, contact, date, venue, brandId, status, currency, intro, packs:[{name, desc, rec, adj, adjVal, lines:[{itemId, name, unit, qty, w, h, price, cur, cost, note}]}], extras:[...], showExtraPrices, showLinePrices, photoIds, itemPhotos, layoutIds, conditions}`
- Las líneas copian el precio al agregarse; "↻ Precios del catálogo" los refresca.
- Stock: `chosenPack` (id del pack que cuenta; si falta, el de mayor total), `daysBefore`/`daysAfter` (por defecto 1). `status` aceptado = reserva firme, enviado = tentativo, borrador/perdido no cuentan. Ocupa de `date − daysBefore` a `date + daysAfter`. Los adicionales no reservan.

## Stock (`subs` y cálculo)
- `subs`: `{id, itemId, qty, prov, from, to, note, quoteId}`: suman al stock en esas fechas (subalquiler o compra temporal).
- Libre de un día = stock propio (suma de dueños) + subalquilado − reservado firme. Se informa el peor día del rango. Amarillo si alcanza solo sin los tentativos.
- Armados: "Contra el stock total" compara lo dibujado con el stock total (sin fechas) usando los mismos ítems que "Pasar a presupuesto" (`findItem`).

## PDF
html2canvas 1.4.1 + jsPDF 2.5.1 (cdnjs). Hojas `.a4` de 794×1123 px (apaisadas `.a4.land` 1123×794). Paginación: se agregan secciones y se pasa de hoja si `scrollHeight` desborda. html2canvas no soporta `object-fit`: las imágenes van como `background-image`. Evitar `background-clip:text`.

## Convenciones
- Todo valor de la base se escapa con `esc()` antes de entrar a HTML.
- Guardado con debounce (`touch()` presupuestos, `layTouch()` armados). No volver a renderizar el formulario en el evento `change` de un input de texto: se pierde el click del botón que el usuario está tocando.
- Commits en español; firmados con el co-autor de Claude cuando los hace Claude.
- Probar cambios con una copia local que reemplaza `window.supabase` por un mock en memoria (Supabase no es accesible desde el sandbox de Claude).

## Historial (diciembre 2026)
Catálogo, presupuestos y marcas → migración de artifact a GitHub Pages + Supabase (Matías no veía las fotos) → armados en metros con giro y cabezal strobo → vistas, PDF de planos, `.glb` (Matías lo usa en Blender) → salones a escala (Vallerga) → mobiliario, piso metalizado y techo espejado → stock por dueño y subalquileres → formulario aparte para "+ Ítem" en Precios → salón: bloquear, 3D, piezas sueltas y "Armado nuevo acá" → formas y repetir en grilla → Compartir 3D (link con realidad aumentada) y recorrido en video → mesas en armados → girar visto de arriba (`yaw`) → selección múltiple en armados y salones → arreglo del arrastre que mandaba elementos lejos, sonido (subs, V10, K12) y máscaras para pantallas.

## Pendiente / ideas
- Cargar alturas de techo y puertas de Vallerga (los techos siguen en 0, sin control). Avisar choques entre dos armados ubicados en el mismo salón.
- Agregar el email de Matías Barisone en Usuarios (por ahora están lucasdipardo1994@gmail.com y barisonebarbalace@gmail.com).
- Recuperar contraseña: en Supabase → Authentication → URL Configuration, la Site URL tiene que ser la de GitHub Pages.
- Paso 4 de exportación 3D (Lucas lo ve más adelante): escanear el salón real con Polycam y usarlo de fondo/base.
- Ideas ofrecidas, no pedidas: conectar formas a un ítem de Precios (ej. "techo de esferas"), adicionales que reserven stock, asignar dueño del equipo por evento, girar mobiliario del salón (hoy solo giran los armados).
