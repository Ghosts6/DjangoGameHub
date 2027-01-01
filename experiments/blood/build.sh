#!/bin/sh
set -eu
cd "$(dirname "$0")"
case "$(blood --version)" in
  "blood 0.0.28 ("*) ;;
  *) echo 'Expected Blood 0.0.28' >&2; exit 1 ;;
esac
blood check
blood test
blood build collision.first_hit -o "${1:?Pass an absolute output path}" --cdylib --target wasm32-unknown-unknown
