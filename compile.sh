#!/bin/sh
set -eu
python -m ziglang c++ -target wasm32-freestanding -nostdlib -O3 -s -fno-exceptions -fno-rtti -Wl,--no-entry -Wl,--export=prepare -Wl,--export=clean -Wl,--export=__heap_base -Wl,--export-memory extension/clean.cpp -o extension/clean.wasm
