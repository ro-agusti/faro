# Faro

Web app para que los alumnos de **una escuela náutica en Argentina** estudien y practiquen la teoría de **Timonel, Conductor náutico y después Patrón** (exámenes de Prefectura Naval Argentina), al estilo de las apps tipo Nave Lite. Gratis por ahora, una sola escuela, online (sin offline en el MVP).

Tablero de diseño (fuente de verdad visual): https://claude.ai/artifact/5kTuCo9aMXg8B6CsiTbboD

## Reglas de código

- **Reutilizar siempre.** Nada se escribe más de 3 veces: si algo se repite, se extrae a un componente, helper o servicio. Refactorizar antes de duplicar.
- Código, nombres de tablas/columnas y **URLs en inglés**. Textos que ve el usuario en **español rioplatense** (voseo: "navegás", "pedile").
- Lógica de servidor en `src/lib/server/services/`. Las rutas no llaman a Drizzle directo: llaman a services.
- Todo lo que toca la base vive en `src/lib/server/` (SvelteKit impide importarlo desde el cliente).
- Rutas protegidas con los guards de `src/lib/server/guards.ts` (`requireProfile`, `requireRole`), nunca con lógica repetida en cada load. **Las form actions y los `+server.ts` también llaman al guard**: el `load` del layout no corre para las actions.
- Tests de services con DB: `createTestDb()` de `src/lib/server/db/test-db.ts` (PGlite, Postgres en memoria con el esquema de Drizzle).
- Svelte 5 (runes), TypeScript estricto.
- Colores de la escuela como variables CSS en `src/app.css`; los componentes las leen.

## Stack

- SvelteKit + TypeScript, un solo repo (`faro`).
- Supabase: Postgres + Auth (`@supabase/ssr`). Supabase se usa **solo para el login**; los datos se leen y escriben con **Drizzle** directo a Postgres.
- Drizzle ORM + `drizzle-kit` para migraciones (conexión directa, puerto 5432, `DIRECT_DATABASE_URL`).
  - Migraciones en `drizzle/` (`npm run db:generate` → revisar el SQL → `npm run db:migrate`; drizzle-kit lee `.env` solo). `DIRECT_DATABASE_URL` apunta al **Session pooler** (puerto 5432): el host directo `db.<ref>.supabase.co` es solo IPv6.
  - Las tablas se declaran con `appTable` (no `pgTable`): activa **RLS sin políticas**, así la API pública de Supabase (la clave publicable viaja al navegador) no lee ni escribe nada. Drizzle entra como dueño de las tablas y saltea RLS.
  - `auth.users` es de Supabase: el esquema solo la declara para la FK de `profiles`. La primera migración se editó para no crearla; si drizzle-kit alguna vez genera `CREATE TABLE "auth"."users"` o `CREATE SCHEMA "auth"`, sacarlo del SQL antes de migrar.
- Deploy en **Cloudflare Workers** (`@sveltejs/adapter-cloudflare`, `nodejs_compat`). En runtime, un cliente `postgres` por request (`prepare: false`) a través de **Hyperdrive** (binding `HYPERDRIVE` en `wrangler.jsonc`, config `faro-db`), que mantiene abiertas las conexiones al **Session pooler** de Supabase (São Paulo, puerto 5432) y las comparte. Sin el binding usa `DATABASE_URL` (`databaseUrl` en `db/index.ts`). **No usar el Transaction pooler (6543)**: dejaba consultas colgadas hasta el timeout de 2 minutos.
  - En desarrollo la app usa siempre `DATABASE_URL`, con un solo cliente reutilizado entre requests. El emulador de Cloudflare igual exige una conexión local para `HYPERDRIVE`: `vite.config.ts` le pasa `DATABASE_URL` (`CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE`).
  - Hyperdrive con **caché apagado** (`--caching-disabled`): guardaría hasta 60 s lo leído, y la app lee justo lo que el alumno acaba de escribir (respuestas, cambio de contraseña). Y con `--origin-connection-limit 10`: el Session pooler de Supabase acepta 15 clientes en total, así quedan 5 para desarrollo y migraciones.
  - En desarrollo el cliente vive en `globalThis` (Vite recarga `hooks.server.ts` en cada cambio; con una variable del módulo cada recarga abría conexiones nuevas sin cerrar las viejas hasta llenar el pooler: `EMAXCONNSESSION`) y cierra las conexiones quietas a los 20 s.
  - Si cambia la base (otra región, otra contraseña): `npx wrangler hyperdrive update e7d8351982db495ebaea77250807daf9 --connection-string=...` y el secret `DATABASE_URL`.
- Repetición espaciada con `ts-fsrs`. Tests con Vitest.

## Acceso (auth)

- **Contraseña temporal (el modo por defecto)**: el instructor crea las cuentas desde `/instructor/students` (pega una lista, hasta 40 por vez) y le da a cada alumno su contraseña temporal, que se muestra una sola vez y se puede imprimir o copiar. La cuenta queda con `must_change_password = true` y el guard lleva a `/change-password` hasta que el alumno elige la suya. Si se la olvida, el instructor le genera otra (no hay "recuperar contraseña" porque no se mandan emails). El alumno la puede cambiar cuando quiera desde la barra de arriba ("Contraseña").
- **Primer admin**: `npm run create-admin -- email` (`scripts/create-admin.ts`, usa `ensureAdminAccount`). Si el email ya tiene cuenta, la hace admin y le da una contraseña temporal nueva.
- **Google (apagado)**: con `GOOGLE_LOGIN=true` vuelve el botón del login y "habilitar emails" del panel (`allowed_emails`, con rol y grupo). Al volver de Google, `/auth/callback` llama a `finishSignIn` (`services/sign-in.ts`), que usa `claimAccess` (`services/access.ts`): si el email no está habilitado, **cierra la sesión en el servidor**. Si se prende, falta el *Before User Created Hook* en Supabase para que Google no cree usuarios en `auth.users` que no están en la lista.
- En Supabase, "Allow new users to sign up" va **apagado**: las cuentas solo las crea el panel con la clave secreta.
- No se envían emails (sin SMTP).

## Modelo de datos (`src/lib/server/db/schema.ts`)

- Enums: `role` (student, instructor, admin) · `category` (timonel, conductor_nautico, patron) · `attempt_mode` (quick, subject, mistakes, review, exam) · `question_type` (choice, numeric, paper) · `question_source` (csv, manual).
- `profiles` (id = auth.users.id, email, role, group_id, target_category, must_change_password) · `groups` · `allowed_emails`.
- `topics` (slug, name, `subject` = materia del programa de Prefectura, categories[], `content` = ficha teórica en markdown).
- `questions` (type, prompt, image_url, `visual` jsonb, options[], correct_index, answer_value, tolerance, unit, explanation, source, `external_id` = columna `codigo` del CSV, import_batch_id, `archived_at`).
- `import_batches`, `exam_configs` (por categoría: question_count, time_limit_min, pass_percent, distribution por materia).
- `attempts` (mode, category, subject, deadline_at, pass_percent, score en %), `attempt_answers` (position, item_key, `item` = copia de la pregunta mostrada, selected_index, entered_value, is_correct: null sin responder y en `paper`, answered_at), `review_cards` (estado FSRS por usuario e `item_key`, con scheduled_days y learning_steps de ts-fsrs 5).
- **`item_key`** une preguntas del banco (`q:<uuid>`) y las generadas por el motor (p. ej. `vessel:trawling:bow:night`): repetición espaciada y estadísticas funcionan igual para las dos.
- **No borrar preguntas**: archivar con `archived_at` para no romper el historial de los alumnos.

## Tipos de pregunta

- `choice`: multiple choice (A–D).
- `numeric`: el alumno resuelve en papel (p. ej. cálculos de carta) y escribe el número; se corrige con `tolerance`.
- `paper`: trazados en la carta. La app muestra enunciado + recorte y el cartel **"Resolvelo en papel y mostráselo al instructor"**. `is_correct` queda null y no suma al puntaje. No entran al simulacro.

## CSV de preguntas

Columnas: `codigo, pregunta, opcion_a, opcion_b, opcion_c, opcion_d, correcta, tema, tipo, respuesta, tolerancia, unidad, explicacion, visual`.

- `correcta` es una letra (A = primera opción → `correct_index` 0). Opciones vacías se ignoran.
- `tipo` vacío = `choice`. `tema` se busca por nombre en `topics` (o se crea).
- `codigo` existente → **actualiza** la pregunta en vez de duplicarla.
- Importación con vista previa y errores marcados; cada carga queda en `import_batches` (se puede archivar una carga entera).
- Implementación: `services/csv.ts` (lector CSV: comillas, saltos de línea, `;` de Excel en español, UTF-8 o Windows-1252) → `services/question-csv.ts` (validación por fila y plan puro: nueva / actualiza / sin cambios / con errores, más la plantilla descargable) → `services/question-import.ts` (vista previa, importación en una transacción, archivar carga, listar cargas).
- Página: `/instructor/content/import` (plantilla en `/instructor/content/import/template.csv`). Las filas con errores se saltean y el resto se importa. La importación recalcula el plan en el servidor, así que no confía en lo que vio la vista previa.
- Reimportar una pregunta archivada la vuelve a activar. Una pregunta actualizada pasa a la carga nueva: archivar una carga vieja no la toca.
- Encabezados en cualquier orden y sin importar mayúsculas; números con coma o punto (`1,5`); `tolerancia` vacía = 0; código `visual` validado con el motor (incluido que el ritmo entre en el período).
- Bancos base ya armados (pendientes de revisión del instructor): `preguntas_base.csv` (78: luces y marcas, balizamiento, señales sonoras; 32 con visual) y `preguntas_rumbo_y_navegacion.csv` (44).

## Motor (`src/lib/engine/`, TS puro, sin DB)

Es el diferenciador: genera luces, marcas, balizas y sonidos **a partir de datos**, así salen preguntas infinitas desde cualquier ángulo. Renderer en SVG.

Códigos `visual` (tipados en `engine/visual.ts`, con `parseVisual` / `formatVisual`):
- `vessel:<tipo>:<bow|stern|port|starboard>:<night|day>` — sectores: tope 225°, costados 112,5°, alcance 135°.
- `buoy:<tipo>:<night|day>` — IALA **región B** (entrando a puerto, roja a estribor).
- `light:<ritmo>:<periodo_s>:<color>` — parser + animación (F, Fl, Fl(2+1), LFl, Q, VQ, Q(n)+LFl, Iso, Oc, Mo(A), Al); p. ej. `light:Q(6)+LFl:15:white`. Las alternativas llevan dos colores: `light:Al:3:blue+yellow`.
- `sound:<patrón>` — Web Audio, `S` corta (~1 s), `L` larga (4–6 s); p. ej. `sound:LSS`.

Archivos (todo se importa desde `$lib/engine`, salvo `audio.ts`, que es solo de navegador):
- Datos: `vessels.ts` (luces y marcas de cada buque), `buoys.ts` (región B), `sound.ts` (señales y significados), `labels.ts` (nombres en español).
- Lógica: `sectors.ts` (qué luz se ve desde cada vista), `rhythm.ts` (ritmo → segmentos encendido/apagado), `questions.ts` (generador de preguntas con RNG con semilla; los distractores nunca se ven iguales a la respuesta).
- Dibujo: `scene.ts` (spec → primitivas en un recuadro de 200×140) → `svg.ts` (string SVG, con parpadeo por SMIL, sin JS) → `components/engine/Visual.svelte` (además reproduce los sonidos).
- Supuestos a validar con el instructor: buques en navegación **con arrancada** (muestran costados y alcance); pesquero y remolcador de menos de 50 m (sin segundo tope); el de menos de 12 m usa la todo horizonte blanca; los ritmos de las boyas son ejemplos típicos (`BUOYS[*].light`).

Exploradores (`/practice/lights`, `/practice/buoys`, `/practice/sounds`): el motor sin preguntas, para estudiar.
- Lo que se ve vive en la URL (`?vessel=trawling&view=bow&time=night`, `?buoy=cardinal_e`, `&hide=1`): anda sin JS y se puede compartir. `$lib/explorer.ts` (`oneOf`, `withParams`, `neighbors`) valida y arma los links.
- Con `hide=1` la respuesta queda detrás de "Tocá para ver" (`components/engine/Reveal.svelte`) y la lista de opciones se numera, para estudiar adivinando. Un test verifica que el nombre no aparezca fuera de la respuesta.
- Textos: `describeVessel` (`questions.ts`), `describeBuoy`, `BUOY_MEANING` y `soundNotation` (`labels.ts`).
- `src/lib/server/explorer-page.ts` (`loadExplorer`) busca la ficha y la materia de la familia (`ENGINE_TOPIC_SLUG`) para "Ponete a prueba" y "Leer la ficha" (`ExplorerFooter.svelte`).
- `explorers.test.ts` renderiza cada buque × vista × momento y cada boya.

Alcance del MVP (lo valida el instructor; está en el tablero):
- Luces y marcas: propulsión mecánica (<12 m, <50 m, ≥50 m, aerodeslizador), remolque (≤200 m y >200 m), velero (tricolor, a motor), pesca (arrastre / otra), sin gobierno, maniobra restringida, restringido por calado, práctico, fondeado, varado. Cada caso de día y de noche, desde las 4 vistas.
- Balizamiento región B: laterales, canal preferido, cardinales, peligro aislado, aguas seguras, especial, nuevo peligro, ritmos.
- Sonidos: maniobra (1, 2, 3 y 5 cortas) y visibilidad reducida.
- Afuera: dragado con lado obstruido, convoyes, hidroaviones, reglas propias de río de Prefectura.

Cada código `visual` del CSV es también un caso de test en Vitest (`engine/csv-visuals.test.ts`; p. ej. `vessel:trawling:bow:night` debe mostrar verde sobre blanca y las dos luces de costado). Si el instructor agrega un código al CSV, se suma ahí.

## Rutas

```
(auth)        /login · /auth/callback · /change-password · /logout
(app)         /  · /study/[topic] · /practice/lights · /practice/buoys · /practice/sounds
              /review · /exam → /exam/[attemptId] → /exam/[attemptId]/result · /progress
(instructor)  /instructor · /instructor/students · /instructor/groups → /instructor/groups/[id]
              /instructor/content → /instructor/content/topics/[id] · /instructor/content/questions → /instructor/content/questions/[id]
              /instructor/content/import · /instructor/exam
```

- Los ids de la URL pasan por *param matchers* (`src/params/`): `[id=uuid]` y `[id=edit]` (`new` o uuid). Un id mal formado da 404 y no llega a Postgres (que tiraría error). Los ids que vienen por query (`?group=`, `?topic=`) se validan con `isUuid` (`$lib/uuid`).

## Simulacro, práctica y repetición espaciada

- **Oficial** (`/exam`): elegir categoría → armar con `exam_configs` (preguntas por materia, banco + motor, orden y opciones al azar) → tiempo límite, sin ver aciertos hasta el final (solo `choice` y `numeric`) → resultado (`/exam/[id]/result`) y repaso de cada error con link a la ficha (`/study/[topic]`).
- **Práctica** (`/practice`): rápida (10 al azar), por materia, repaso de errores (ítems cuya última respuesta fue mal). Cada respuesta es definitiva y muestra la solución al toque. Acá sí entran las `paper`.
- **Repaso del día** (`/review`): las tarjetas FSRS vencidas (`ts-fsrs`): bien = Good, mal = Again. En práctica se actualiza en cada respuesta; en el simulacro, una sola vez al entregar (solo las respondidas).
- El formato real (cantidad, tiempo, % para aprobar) lo confirma la escuela; sin fila en `exam_configs` se usan los valores de prueba: 40 preguntas, 60 min, 70 % (`services/exam-config.ts`).

Cómo está armado:
- Al empezar un intento se crean todas sus filas de `attempt_answers` con `position` e `item` (copia de la pregunta tal como se muestra: opciones mezcladas, respuesta, explicación). El historial no cambia si después se edita la pregunta, y las del motor no se pueden regenerar distinto.
- `quiz/item.ts` (puro, cliente y servidor): `QuizItem`, `toPublic` (sin respuesta), `gradeAnswer`, `shuffleOptions`. `numeric` se corrige con `tolerance`; `paper` queda con `is_correct` null.
- `services/quiz-builder.ts` (puro): reparte por materia según `distribution` (las claves no distinguen mayúsculas ni acentos) y toma la mitad del motor en las materias que tienen familia (`ENGINE_TOPIC_SLUG` en `quiz-pool.ts`: luces-y-marcas, balizamiento, senales-sonoras). Si falta banco completa con el motor y, si falta todo, con otras materias. Nunca repite `item_key`.
- `services/attempts.ts`: empezar, responder, entregar. El simulacro vence a `deadline_at` + 15 s de gracia: después se entrega solo, al cargarlo o al intentar responder. Puntaje (`attempts.score`) = % sobre las corregibles. En el simulacro las sin responder cuentan como mal; en práctica solo cuenta lo respondido.
- `services/attempt-view.ts` decide qué viaja al navegador: **durante el simulacro nunca la respuesta ni la explicación** (tiene test).
- El motor rearma una pregunta desde su `item_key` (`questionForItemKey`) para el repaso y los errores.
- Rutas: `src/lib/server/attempt-page.ts` tiene el load y las actions compartidas (responder, entregar, empezar práctica).
- Temas sin `categories` valen para todas las categorías (los temas importados del CSV empiezan así).

## Progreso del alumno (`/progress`)

- `services/progress.ts` (`studentProgress`) junta: respondidas y % de acierto de los últimos 30 días, actividad por día de las últimas 2 semanas, precisión por tema (de lo más flojo a lo mejor; con menos de 5 respuestas, "pocos datos"), errores y tarjetas para repasar, y los últimos 10 simulacros.
- Reusa las consultas del panel: `studentStats` y `topicAccuracy` (`services/stats.ts`) aceptan `userId` (una persona, cualquier rol) o `groupId` (los alumnos del grupo). `weakTopics` = `topicAccuracy` ordenado por `byWeakest` y filtrado por mínimo de respuestas.
- Los días se cuentan en hora argentina (`SCHOOL_TIME_ZONE`). La zona va escrita en el SQL con `sql.raw` (es una constante): como parámetro, Postgres no reconoce que la expresión del `select` y la del `group by` son la misma.
- Cada tema tiene "Practicar <materia>" (form a `/practice?/subject`) y link a su ficha.

## Panel del instructor

- Lo ven `instructor` y `admin` (una sola escuela: ven todo). Cada load y cada action llama a `requireStaff` (`src/lib/server/staff.ts`). Solo un admin puede dar roles de staff, y nadie se puede bajar el rol a sí mismo.
- **Alumnos** (`services/accounts.ts`): crear cuentas con contraseña temporal en lote (`parseAccountList`: email y nombre opcional por línea, también dos columnas pegadas de una planilla; `createPasswordAccounts`: si una falla sigue con las demás, para no perder las contraseñas ya creadas; máximo `MAX_ACCOUNTS_PER_BATCH` = 40 por el límite de subrequests de Cloudflare Workers en el plan gratis), resetearla, cambiar grupo y rol, y habilitar emails si Google está prendido. La contraseña temporal no se guarda: se muestra una sola vez en `PasswordSheet` (copiar o imprimir una tirita por alumno; `.print-area` en `app.css`). Para crear usuarios en Supabase Auth hace falta `SUPABASE_SERVICE_ROLE_KEY` (solo servidor, `wrangler secret put`): `auth-admin.ts` (sin imports de SvelteKit, lo usa también el script) la envuelve en la interfaz `AuthAdmin`, que en los tests se reemplaza por un fake; `supabase-admin.ts` le pasa las variables de entorno.
- **Grupos** (`services/groups.ts`): nombre, fecha de examen, instructor a cargo; cada grupo muestra sus alumnos y temas flojos.
- **Estadísticas** (`services/stats.ts`): últimos 30 días; por alumno (respondidas, % de acierto, último simulacro) y temas flojos (`item->>'topicId'` del snapshot, así cuentan también las del motor; mínimo 5 respuestas por tema).
- **Contenido** (`services/topics.ts`, `services/question-admin.ts`): fichas en markdown y preguntas. El formulario de pregunta usa los nombres de columna del CSV y la misma validación que el importador (`validateQuestionFields`), con vista previa del código `visual`. Las preguntas nuevas quedan con `source = manual`. Editar a mano una pregunta del CSV está permitido, pero reimportar el mismo código la pisa.
- **Simulacro** (`/instructor/exam`): formato por categoría en `exam_configs` (`parseExamConfigForm`, `saveExamConfig`); la distribución viene en campos `dist:<materia>` y no puede sumar más que el total.
- UI compartida: `SelectField`, `TextAreaField`, `Badge`, `Button` (`inline`, `danger`, `icon`) y las clases de `app.css` (`.page`, `.card`, `.actions`, `.tiles`, `.icon-circle`, `.table`, `.row`, `.hint`, `.field`; los campos de formulario tienen estilo global).
- Drizzle: en una subconsulta correlacionada con `sql` sobre un select de una sola tabla, la columna sale sin calificar y compara contra la tabla equivocada. Para conteos por fila usar una consulta agrupada aparte y unir en JS (`listGroups`, `listTopicsWithCounts`).

## UI

- Moderna y simple: fondo gris suave (`--color-bg`), tarjetas blancas con radio grande (`--radius`) y sombra suave; botones, campos y chips en forma de pastilla (`--radius-pill`). Todo sale de las variables de `app.css`.
- `layout/AppShell.svelte` (lo usan los layouts del alumno y del panel): logo arriba (lleva al inicio del área), menú con ícono + nombre + una línea que explica para qué sirve (`NavLink` en `$lib/nav.ts`; `activeHref` marca el más profundo). En escritorio (≥1024 px) es una columna a la **derecha** (`side="left"` la pasa a la izquierda); en celular y tablet es un cajón que abre la hamburguesa. El cajón es un `popover` nativo: anda sin JS y se cierra con Esc, tocando afuera o al navegar.
- Botones y links "didácticos": `ui/ActionCard.svelte` (ícono, título, qué pasa al tocarlo y flecha; link con `href` o form con `action`; `featured` = lo principal de la página). `engine/ExploreCards.svelte` agrupa los tres exploradores.
- `layout/PageHeader.svelte`: título y una línea que dice para qué es la página.
- Íconos: `ui/Icon.svelte` con los trazos de `ui/icons.ts` (estilo Lucide, sin dependencia). Para sumar uno, agregá su `path` ahí.

## Orden de trabajo

1. ✅ Scaffold: SvelteKit + Drizzle + Supabase Auth + deploy en Cloudflare.
2. ✅ Motor de luces, balizas y sonidos con tests en Vitest.
3. ✅ Importador del CSV.
4. ✅ Simulacro y repetición espaciada.
5. ✅ Panel del instructor (alta de alumnos, grupos, fichas, gestión de preguntas).

Fase 2: escenarios interactivos de rumbo y gobierno. Fase 3: vista 3D (Threlte), modo offline (PWA), varias escuelas (multi-tenant), app nativa (Capacitor).

## Pendientes con la escuela

- Lista de temas por materia según el programa de Prefectura (para `topics`).
- Formato real del examen.
- Revisión de los bancos base y del alcance del motor por el instructor.
- Antes de abrir a alumnos reales: política de privacidad (Ley 25.326) y acuerdo sobre la propiedad del banco y los recortes de carta.
