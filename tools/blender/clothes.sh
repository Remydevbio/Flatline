#!/bin/sh
# Drapes trousers and tee at the same time, then joins them. BLENDER=<path> sh tools/blender/clothes.sh
cd "$(dirname "$0")/../.." || exit 1; export BLENDER_USER_RESOURCES="$PWD/.cache/blender_user"
run() { "$BLENDER" -b .cache/rider_body.blend -P tools/blender/rider_clothes.py -- "$1" 2>&1 | grep -E 'remesh|draped|LOOPS|Error|line ' ; }
run trousers & run tee & wait; run join
