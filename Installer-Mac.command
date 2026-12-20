#!/bin/bash
# Deck Factory, installation sur Mac
cd "$(dirname "$0")" || exit 1
NODE="$(command -v node)"
for n in /opt/homebrew/bin/node /usr/local/bin/node; do [ -z "$NODE" ] && [ -x "$n" ] && NODE="$n"; done
if [ -z "$NODE" ]; then
  echo "Il manque Node, le programme qui dessine les pages."
  echo "Installe la version LTS depuis la page qui s'ouvre, puis relance ce fichier."
  open "https://nodejs.org"; exit 1
fi
"$NODE" installer.mjs "$@"
