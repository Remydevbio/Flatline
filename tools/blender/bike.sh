#!/bin/sh
# All bike parts, side by side. BLENDER=<path> tools/blender/bike.sh [--fast]   (--fast leaves out the corner shading)
cd "$(dirname "$0")/../.." || exit 1
run() { nice "$BLENDER" -b --factory-startup -P tools/blender/bike.py -- "$@" 2>&1 | grep -E 'PART|Error|error|Traceback|line ' ; }
run frame-classic frame-swing $1 & run frame-twin frame-truss $1 & run seat-slim seat-pad seat-grab link-chain sprocket-spider sprocket-guard sprocket-wave $1 & run fork-straight fork-bow fork-deck stem-front stem-top bars-two bars-box bars-hoop $1 &
run grips-rib grips-tape $1 & run grips-mushroom crank-tube crank-milled pedal-plastic pedal-cage $1 & run wheel-36 wheel-48 $1 & run wheel-five wheel-tri wheel-disc tyre-street $1 & run peg-knurl peg-flute peg-drill peg-tape peg-sleeve $1 & run --json &
wait
