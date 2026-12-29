#!/bin/sh
# Runs the random-game suite in parallel, one process per script. Usage: GAMES=40 sh scripts/fuzz.sh
cd "$(dirname "$0")/.."
for s in tb snv bmr cat ext booz tv ecp ngj; do echo $s; done | xargs -P "$(nproc)" -I{} sh -c 'ONLY={} node --test test/fuzz.test.js 2>&1 | grep -E "^(not )?ok|error:|AssertionError|Error:|engine/|inputs|lie|Vortox|bad|^    .\{" | cut -c1-900'
