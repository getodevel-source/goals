# architecture-docs-init

Inicializar la documentación de arquitectura de Goals en `docs/` con la skill `architecture-docs init`, en español, incluyendo `docs/api/http-api.md` y 12 carpetas de features.

## Specs

- **S1**: El humano invocó la skill `architecture-docs` con el comando `init` en `C:\PROYECTOS\pumpum`.
- **S2**: Respuestas del humano al plan (verbatim):
  - "crear todos los documentos y borrar los que contradigan lo que fuese . de ahora en mas en español respondeme , guardar eso globalmente"
  - "12 folders, one per capability" (today, goals, habits, calendar, reset, vision, money, health, notifications, settings, updates, launcher)
  - "Add docs/api/http-api.md"
  - "TBD (fill later)" para `owner`
- **S3**: Reglas de la skill, obligatorias en todo documento: cada afirmación se fundamenta en el código citado (`archivo:símbolo` o `archivo:línea`); nunca inventar números, SLOs, políticas ni valores (van como `TBD (owner: TBD)` bajo **Open questions**); lo inferido se marca `> Inferred: …`; diagramas Mermaid solo `flowchart`, `sequenceDiagram`, `stateDiagram-v2`, `erDiagram`, `classDiagram` (sin emoji, ≤ ~25 nodos); un hecho en un solo lugar (enlazar); documentos en español (convención del repo); no editar código ni otros documentos; si un documento contradice el código, se corrige o se borra.
- **S4**: Front matter en todo documento (salvo `docs/README.md` si el template no lo pide): `title`, `owner: TBD`, `sources` (globs de código que describe), `verified: cf02ee2`, `status: current`. Todo `sources` literal debe existir. `docs/README.md` lista cada documento con una línea y cómo correr el proyecto. Sin `docs/api/` generado: `docs/api/http-api.md` es referencia mantenida a mano derivada de `main.blood`.

## Tasks

- T1 | S1,S3,S4 | writer | done (commit `7e5a5ef`) — `docs/architecture/c4-context.md`, `c4-containers.md`, `deployment.md`, `nfr.md` (55 docs total, verificados en 74c49c4)
- T2 | S3,S4 | writer | done — `docs/security/auth.md`, `data-classification.md`, `threat-model.md`
- T3 | S3,S4 | writer | done — `docs/operations/local-setup.md`, `deploy-and-rollback.md`, `config.md`, `errors.md`
- T4 | S2,S3,S4 | writer | done — `docs/api/http-api.md`
- T5 | S2,S3,S4 | writer | done — `docs/features/{today,goals,habits,calendar}/**`
- T6 | S2,S3,S4 | writer | done — `docs/features/{reset,vision,money,health}/**`
- T7 | S2,S3,S4 | writer | done — `docs/features/{notifications,settings,updates,launcher}/**`
- T8 | S2,S4 | writer | done — `docs/README.md`, `docs/glossary.md`
- T9 | S3,S4 | verify | blocked — `docs-check`: 55 documentos, 0 findings de front matter/links/Mermaid; 50 `[stale]` por cambios sin commitear de la feature concurrente `blood-native-app` en `domain.blood` (37) y `app/main.blood`+`domain.blood` (13). Re-verificar cuando esa feature commitee.

## Log

- L1: `init` (skill architecture-docs, `C:\PROYECTOS\pumpum`).
- L2: Respuestas al plan: "crear todos los documentos y borrar los que contradigan lo que fuese . de ahora en mas en español respondeme , guardar eso globalmente"; 12 carpetas de features; agregar `docs/api/http-api.md`; `owner: TBD`.
- L3: Preferencia global guardada (Engram `preference/reply-language-spanish`): responder siempre en español.
- L5: Docs commiteados en `7e5a5ef` (55 documentos + este archivo). T9 sigue bloqueado por los cambios sin commitear de `blood-native-app`.
- L4: T1–T8 completados (55 docs en `docs/`, verificados contra HEAD 74c49c4). docs-check: sin findings de estructura/links/Mermaid. T9 bloqueado por cambios sin commitear de la feature concurrente `blood-native-app` (`domain.blood`, `app/main.blood`, `app/app_tests.blood`); las citas de nuestros docs siguen siendo válidas para 74c49c4.
