#!/bin/bash
# Checks the proofs in specs/Lib.antt, and writes the reference table that the app's tests read.
# Usage: ANTT=/path/to/rattle-checkout/antt rattle/check.sh
# Build the checker there first: cargo build --release -p antt
set -euo pipefail
cd "$(dirname "$0")"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/src"
cat > "$work/antt-project.json" <<END
{"name": "readiness", "mounts": {"std": "$ANTT/lib", "native": "$ANTT/lib/native"}, "native-extensions": ["nat"]}
END
antt=$ANTT/target/release/antt
cp specs/Lib.antt "$work/src/Spec.antt"
cp Table.antt "$work/src/"
printf 'pub mod Spec\npub mod Table\n' > "$work/src/Lib.antt"
"$antt" check --no-cache "$work/src"
"$antt" nf --no-cache --whole "$work/src/Table.antt" table > "$work/table"
grep -oE '[0-9]+' "$work/table" | tr -d '\n' > "$work/digits"
[ "$(wc -c < "$work/digits")" -eq 37500 ] || { echo "error: the table has the wrong size" >&2; head -c 2000 "$work/table" >&2; exit 1; }
mv "$work/digits" reference.txt
echo "Wrote reference.txt"
