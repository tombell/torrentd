#!/bin/sh
# Writes app/assets.blood from the files in ui/. Blood can't embed files, so run this after changing one.
set -eu
cd "$(dirname "$0")/.."
{
    echo '/// Made by scripts/embed.sh from the files in ui/. Change those instead.'
    echo 'namespace torrentd'
    for pair in INDEX:index.html STYLE:style.css SCRIPT:app.js; do
        file="ui/${pair#*:}"
        if grep -q '"###' "$file"; then echo "$file can't hold \"###" >&2; exit 1; fi
        printf '\npub const %s: str = r###"' "${pair%%:*}"
        cat "$file"
        echo '"###'
    done
} > app/assets.blood.new
mv app/assets.blood.new app/assets.blood
