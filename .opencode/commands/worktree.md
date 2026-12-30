---
description: Crea un worktree en .worktrees a partir del contexto indicado.
agent: build
---

Contexto del usuario: $ARGUMENTS

Reglas:
1. Deriva un nombre corto y descriptivo en kebab-case (solo minúsculas, números y guiones; sin acentos ni espacios).
2. Usa la herramienta de bash para ejecutar exactamente:
   `git worktree add .worktrees/<nombre> -b <nombre>`
3. No cambies de directorio, no modifiques archivos y no hagas nada más.
4. Al terminar, responde solo con la ruta creada y el nombre de la rama.
5. Si el argumento es muy largo simpliificalo a algo mas significativo.