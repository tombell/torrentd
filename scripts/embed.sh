#!/bin/sh
# Builds the web UI and writes it to app/assets.blood, as Blood can't embed files. Run this after
# changing anything in ui/. Needs pnpm, unlike building torrentd itself.
set -eu
cd "$(dirname "$0")/.."
(cd ui && pnpm install --frozen-lockfile --silent && pnpm build --logLevel warn)
{
    echo '/// Made by scripts/embed.sh from the files in ui/. Change those instead.'
    echo 'namespace torrentd'
    for pair in INDEX:index.html STYLE:style.css SCRIPT:app.js; do
        file="ui/dist/${pair#*:}"
        if grep -q '"###' "$file"; then echo "$file can't hold \"###" >&2; exit 1; fi
        printf '\npub const %s: str = r###"' "${pair%%:*}"
        cat "$file"
        echo '"###'
    done
} > app/assets.blood.new
mv app/assets.blood.new app/assets.blood
