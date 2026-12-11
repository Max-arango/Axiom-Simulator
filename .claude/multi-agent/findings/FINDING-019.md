# FINDING-019 — Ambiente raíz desactualizado en el informe

- **id:** FINDING-019
- **severity:** MEDIUM (documental)
- **status:** RESOLVED
- **área:** Documentación del enjambre — informe de auditoría
- **signature:** `docs-root-environment-stale`
- **origen:** QA de artefactos TASK-002 (qa-artifact-2)

## Descripción
El informe original de auditoría no reflejaba que la raíz contaba con `node_modules` (layout pnpm, bins vitest/tsc/eslint/next/prisma/vite) desde 2026-12-06 12:02, con `package.json` y lockfiles sin diff. Actor e integridad de la instalación: UNVERIFIED.

## Método de verificación
`stat`/`ls node_modules` + registro del baseline ejecutado en raíz (permitido con dependencias presentes).

## Historial
- 2026-12-06: abierto por QA de artefactos (ASSIGNED).
- 2026-12-06/07: Orchestrator ejecutó el baseline permitido en raíz y actualizó los entregables. **RESOLVED**; confirmado en RETEST documental (REPORTED — logs perdidos en fsck).
- Nota de recuperación: archivo recreado el 2026-12-07 tras pérdida fsck.
