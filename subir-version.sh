#!/bin/sh
# Ponlo en la carpeta del repo Muebles-Elohim y ábrelo con Git Bash.
# Sube en 1 la versión (?v=N) de las imágenes de previsualización.
cd "$(dirname "$0")" || exit 1
fin() { echo; echo "$1"; printf "Presiona Enter para cerrar..."; read -r _; exit "${2:-0}"; }
[ -d .git ] || fin "Este archivo debe estar en la carpeta del repo." 1
git diff --quiet && git diff --cached --quiet || fin "Tienes cambios sin guardar. Haz commit primero." 1
git pull --ff-only || fin "No se pudo actualizar el repo." 1
archivos=$(git grep -lE '\.jpg\?v=[0-9]+' -- wwwroot functions)
[ -n "$archivos" ] || fin "No encontré imágenes con versión." 1
perl -pi -e 's/(\.jpg\?v=)(\d+)/$1.($2+1)/ge' $archivos || fin "No se pudo cambiar la versión." 1
git diff --stat
git diff -U0 | grep '^+[^+]' | grep -oE '[^/"`]+\.jpg\?v=[0-9]+'
printf "¿Subir estos cambios a GitHub? (s/n): "; read -r r
[ "$r" = "s" ] || { git checkout -- $archivos; fin "No se subió nada. Se deshicieron los cambios."; }
git commit -m "Sube la versión de las previsualizaciones" -- $archivos && git push || fin "Falló el commit o el push." 1
fin "Listo. Espera a que Cloudflare publique el cambio."
