#!/usr/bin/env bash
# Second half of the upgrade test: quick exits, scanner, plugin. On macOS also terminals, format-on-save and ownership records.
set -u
R="$RUNNER_TEMP/up"; mkdir -p "$R/tools"; ROOT=$PWD; X=""; [ "$RUNNER_OS" = Windows ] && X=.exe
export ORCAD_BUN_EXECUTABLE="$ROOT/node_modules/bun/bin/bun.exe" ORCA_BACKGROUND_LAUNCH=1; BUN=$ORCAD_BUN_EXECUTABLE
cp config/scripts/trim-review/{up.mjs,own.ts,spec.ts,scan.mjs,live-plugin.ts,bun-api-probe.mjs} "$R/tools/"; N="node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON"
case $RUNNER_OS in Windows) P=win32;; macOS) P=darwin;; *) P=linux;; esac; A=$(node -p process.arch)
U=https://github.com/stablyai/orca/releases/download/v1.4.326; mkdir -p "$R/old/rt"
curl -fsSL -o "$R/old/rt/orca-runtime$X" "$U/orca-runtime-$P-$A$X"; echo "OLD runtime $?"; chmod +x "$R/old/rt/orca-runtime$X"
[ $P = darwin ] && { curl -fsSL -o "$R/old/rt/orca-runtime.libsqlite3.dylib" "$U/orca-runtime-darwin-$A.libsqlite3.dylib"; echo "OLD sqlite $?"; }
src() { case $1 in old) echo v1.4.326;; main) echo da8e8100f878d2707900477efd06c6be7897cca0;; new) echo 262074f8a28f6b58a517cbf480c596cb118ca322;; esac; }
for v in old main new; do
  git checkout -qf --detach $(src $v) || exit 1; mkdir -p "$R/$v"
  [ $v = old ] || { $N config/scripts/desktop-build/build-desktop-bun-aot-runtime.mjs --smoke --out-dir "$R/$v/rt" >"$R/$v/rt.log" 2>&1; echo "BUILD $v runtime $?"; }
  if [ $P = darwin ]; then
    t=darwin-$A; mkdir -p "$R/$v/rust/$t"
    node config/scripts/native-build/build-orca-terminal-host.mjs >"$R/$v/rust.log" 2>&1 && cp "native/orca-terminal-host/.build/$t/orca-terminal-host" "$R/$v/rust/$t/"; echo "RUST $v host $?"
    node config/scripts/native-build/build-orca-sidecar.mjs >>"$R/$v/rust.log" 2>&1 && cp "native/orca-sidecar/.build/$t/orca-sidecar" "$R/$v/rust/$t/"; echo "RUST $v sidecar $?"
    node config/scripts/native-build/macos/build-process-query-macos.mjs --target "$t" >>"$R/$v/rust.log" 2>&1 && cp "native/process-query-macos/.build/$t/orca-process-query" "$R/$v/rust/$t/"; echo "RUST $v query $?"
    node --input-type=module -e "import { buildSqliteMacos } from './config/scripts/native-build/macos/build-sqlite-macos.mjs'; await buildSqliteMacos({ arch: process.arch, output: process.argv[1] })" "$R/$v/rust/$t/orcad.libsqlite3.dylib" >>"$R/$v/rust.log" 2>&1
    rm -rf out/tr; ORCAD_RUST_BIN_DIR="$R/$v/rust" $N config/scripts/orcad-distribution/server-bundle/build-orcad-bun.mjs --aot --out-dir "$ROOT/out/tr" >"$R/$v/orcad.log" 2>&1; echo "BUILD $v orcad $?"; mkdir -p "$R/$v/orcad"; cp -R out/tr/. "$R/$v/orcad/"; [ -f "$R/$v/orcad/orcad" ] || tail -20 "$R/$v/orcad.log"
  fi
done
b() { echo "$R/$1/rt/orca-runtime$X"; }
run() { local d=config/scripts/trim-review; git checkout -qf --detach "$(src $1)"; rm -rf $d; mkdir -p $d; cp "$R/tools/"* $d/; "$BUN" $d/$2 "${@:3}"; local e=$?; rm -rf $d; return $e; }
if [ $P != win32 ]; then for p in "old old" "old new" "new old" "new new" "old main"; do set -- $p; echo "== launcher $1, supervisor $2"; run $1 spec.ts "$(b $2)" quick 2>&1; done; fi
for i in 1 2 3; do node "$R/tools/scan.mjs" main-control-$i "$(b old)" "$(b main)" "$(b old)"; node "$R/tools/scan.mjs" old-new-old-$i "$(b old)" "$(b new)" "$(b old)"; node "$R/tools/scan.mjs" new-old-new-$i "$(b new)" "$(b old)" "$(b new)"; done
for p in "old old" "old main" "old new" "new old" "new new"; do set -- $p; l="$R/plug-$1-$2.log"; run $1 live-plugin.ts "$(b $2)" >"$l" 2>&1; echo "PLUG host $1 worker $2 rc $? lines $(grep -c '^PLUGIN' "$l") throws $(grep -c THROW "$l")"; diff "$R/plug-old-old.log" "$l" >"$l.diff" && echo "PLUG SAME AS OLD" || { echo "PLUG DIFFERS"; head -20 "$l.diff"; }; done
if [ $P = darwin ]; then
  for p in "old new" "new old" "old main"; do set -- $p; echo "== record written by $1, recovered by $2"; rm -rf "$R/od"; run $1 own.ts write "$R/od" 2>&1 | tail -3; run $2 own.ts recover "$R/od" 2>&1 | tail -3; done
  for p in "old old" "old new" "new old" "new new"; do set -- $p; run $1 spec.ts "$(b $2)" >"$R/spec-$1-$2.log" 2>&1; diff "$R/spec-old-old.log" "$R/spec-$1-$2.log" && echo "SPEC $1 $2 SAME AS OLD"; done
  o() { echo "$R/$1/orcad/orcad"; }; export UPCLI=
  for i in 1 2 3; do node "$R/tools/up.mjs" main-control-$i "$(o old)" "$(o main)" "$(o old)"; node "$R/tools/up.mjs" old-new-old-$i "$(o old)" "$(o new)" "$(o old)"; node "$R/tools/up.mjs" new-old-new-$i "$(o new)" "$(o old)" "$(o new)"; done
fi
