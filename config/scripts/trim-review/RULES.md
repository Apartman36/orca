# Counted comparison: pass rule (committed before the first run)

Variants, built on the same runner from one checkout and one lockfile:

- `base` origin/main 2017aa53d8e, `pr` 8c3c95e0c25 (both PRs merged with main), `fix` this branch
- `ctl` is a byte copy of `base`, so it shows the runner's own noise

31 rounds, every variant once per round, order rotated each round, 3 warm-up rounds dropped.
Metrics: wall time, CPU time (user+system), peak resident memory. Medians are compared.

For `pr` and `fix`, each against `base`, per OS, program and command:

- Size: file bytes must not exceed base. No tolerance.
- Wall and CPU: median must not exceed base by more than the larger of 3% and 1 ms.
- Memory: median must not exceed base by more than 2%.
- If `ctl` breaks a limit for a metric, that metric is INCONCLUSIVE there, not a pass.
- A gain is claimed only if the median is lower and the value is lower in at least 21 of 31 rounds.
- A command that exits with another code than base is a FAIL.

No reruns to turn a FAIL into a pass. A rerun is allowed only for a broken job, and is reported.

# Round 2 (committed before its first run)

Round 1 stands as reported, including its FAILs. It had two flaws: `ctl` was written by `cp` while the
others were written by the bundler, which on Linux changed start time and memory by itself; and on macOS
orcad lacked its staged SQLite library, so it exited 1 and its times mean nothing.

Round 2 therefore runs every variant from a fresh `cp`, stages orcad fully on macOS, and uses 101 rounds.
A gain needs at least 67 of 101 rounds lower. All limits above are unchanged. `fix` now also has the
re-recorded `orca-runtime-aot.order` and `orcad-aot.order`.

# Intel Mac follow-up (committed before its first run)

Round 1 on macos-15-intel had `pr`/`fix` up to twice as slow, but also gave two nearly identical daemon
binaries a 40% difference, so single files cannot settle it. `intel.py` makes 5 full (not cloned) copies
of each binary, half the variants also re-signed ad hoc as a release build would be, and runs 25
interleaved rounds. Per variant it takes the median of each copy, then the median of those 5.

- SLOWER: that value exceeds base by more than 3% and 1 ms, and at least 4 of 5 copies exceed every base copy.
- UNSETTLED: it exceeds the limit but the copies overlap. NOT SLOWER: within the limit.
- Instructions retired (`/usr/bin/time -l`) are reported beside the time as the tie-breaker for a cause.

The same check with the same rule also runs on macos-15 (arm64), because round 2 there showed `pr` about
1 ms slower on most commands within wide noise. It adds builds without a startup order, to name the cause.

# Final heads (committed before the run)

`base` is main e931d284814a75741b1b1967e9026dbd41071251, `pr` is the pushed #89158 head 612d85073c8d2356c6f8e15711c85d69b453196f, `fix` is the pushed
#89457 head 98d8af23d76619b26135f338bc75a7f3b5ad39be. Linux and Windows run ci.sh and bench.py under the round 2 limits. Both Mac
chips run intel.sh under the many-copy rule, with orcad added. macOS now keeps main's trim settings, so the
expected Mac result is NOT SLOWER; anything else is reported as it is.

# Mac recheck (committed before its run)

intel.py had a flaw: every file always ran right after the same neighbour. On the last Intel run the #89158
and #89457 daemons, same size and nearly the same source, came out 54 and 69 ms, so earlier Mac verdicts may be position
effects. macrecheck.py shuffles all files every round (seeded) and adds `ctl`, five more copies of main.

Variants, all re-signed: `base` main, `ctl` main again, `old` 8c3c95e0c25 (both PRs before the fixes, on an
older main), `pr` 86c418889671f3f45a68fb0fa04bbfe618708b84, `fix` 8bd78319953e60ac0be2de1590142e2ba92ce188. 5 copies, 40 rounds after 3 warm-ups.
SLOWER: the median of copy medians exceeds base by more than 3% and 1 ms, and also exceeds ctl by that much.
If ctl itself exceeds base by that much, or base exceeds ctl by that much, the row is INCONCLUSIVE.

The Linux and Windows comparison is repeated on these same two heads, because the first #89158 head failed the
memory limit for orcad load on all four; the only change is a re-recorded orcad order file. That FAIL stands
for the first head. Limits are unchanged.

# Round 3 (committed before its run)

Heads: `base` main 27265536a30d476370cc9d2fdd9c4051551137a8, `pr` 5af677389001dc4cfb48e7e8a68aef176760fadd, `fix` 1a84a114aa2f8b53b8f9ac99ecb402a2ea5ca7fe. Changes since the last run: programs that
host plugins keep main's trim setting everywhere, macOS uses main's flags, daemon Intl is no longer listed.

Linux and Windows: same limits as round 2 (3% or 1 ms for time, 2% for memory, no growth in size). bench.py now
shuffles the order each round, because the old rotation always ran each file after the same neighbour.
Live checks must match main: format-on-save through a running orcad, a real plugin worker, 0 guard differences.

macOS: 5 copies, 40 shuffled rounds, `ctl` is main again. Per row, against `base`:
- NOT SLOWER if the median is at or below base.
- CAN'T TELL if `ctl` differs from base by at least as much as the row does. This is not a pass.
- SLOWER if it exceeds both base and ctl by more than 3% and 1 ms. Otherwise NOT SLOWER.
Extra variants of `fix`, to name a cause: `nots` without the new tsconfig, `mainorder` with main's orcad order
file, `both` with both undone.

# Round 4 (committed before its run)

Round 3 stands: arm64 Mac runtime (`pr`) and daemon (`fix`) were SLOWER, and Linux x64 `orcad --version` memory FAILED
for `pr`. Since then macOS builds are untrimmed, because main's `--trim` removed almost nothing there. Heads: `base` main
72cedc99e6206800791d099030b71d35b41ef4e2, `pr` 9879b2abf5c907db2a2d88e179a2ddcf2561a99c, `fix` 7289c5251908ae2df4973e087483eda41b3ec9bc.
Same rules and limits as round 3, without the extra variants.

# Round 5, macOS only (committed before its run)

All earlier Mac timing verdicts are withdrawn. The `pr` and `fix` daemons are byte-identical, yet round 4 on Intel
called one CAN'T TELL (32.8 ms) and the other SLOWER (37.4 ms). Copies were written group after group, main first.

macblocks.py writes 12 blocks (10 for orcad), each holding one copy of every variant in a rotated order, then runs all
files in shuffled order, 30 rounds after 3 warm-ups. A row is the median over blocks of (variant - main copy in the same block).
- NOT SLOWER at or below 0. CAN'T TELL if main against main (`ctl`) differs by at least as much; this is not a pass.
- SLOWER above max(3%, 1 ms), both alone and after subtracting `ctl`. Otherwise WITHIN LIMIT.
- The tool is sound only if the identical `pr` and `fix` daemon and CLI rows differ by less than the limit.

Variants: `trim` is `fix` with main's macOS trim flags, `old` is both PRs as first opened (8c3c95e0c25).
Decision: if no `trim` row is SLOWER on either chip, macOS returns to exactly main's flags. Otherwise it stays untrimmed.

# Round 5, Intel orcad only (committed before its run)

The Intel `orcad` row was never measured: the old PR's orcad failed to build there and the tool stopped. This reruns only
that row, without `old`, with 12 blocks and the same rule.

# Round 6, macOS only (committed before its run)

By its own soundness rule, round 5 does not count for the Intel daemon: the two byte-identical daemons read 2.57 ms apart, limit
2.17. The PRs now use exactly main's trim flags on macOS whatever this run shows. Question: is either PR slower to start than main?

`base` main da8e8100f878d2707900477efd06c6be7897cca0, `ctl` main again, `pr` 32f8cdff2ad3c6525789fa13c7ee038009d4a829, `fix` 5ff92092382bfa24a18d94bd4185eb121b6ff3bf,
`untrim` is `fix` without trim, for information only. 48 blocks (24 for orcad) in batches, 15 rounds after 3 warm-ups.
Limit: 3% of main or 1 ms, whichever is larger. All differences are medians over blocks of paired differences.
Validity, checked first:
- `ctl` must be within the limit of `base`, else that program's rows do not count.
- `pr` and `fix` daemons must be byte-identical and within the limit of each other, else nothing in that chip's small-program job counts.
Verdict as in round 5: NOT SLOWER, CAN'T TELL (not a pass), SLOWER, WITHIN LIMIT.
A program byte-identical to main's needs no timing; SIZE lines list full SHA-256 hashes.

# Round 7, Intel daemon, CLI and runtime (committed before its run)

Round 6 result: every `orcad` row and every arm64 row counts. The Intel small-program job does NOT count: its byte-identical daemons
read 1.59 ms apart, limit 1.38. A bootstrap says that is more than chance. Rotating the write order kept the same neighbours, so each
block now gets its own random order. 120 blocks instead of 48. `twin` is a second copy of `pr` in every job.

Same heads, limits and verdicts as round 6. A job counts only if `ctl` is within the limit of `base` and `twin` within the limit of `pr`.
This is the last timing run: if a job fails its check, that program is reported as unsettled. Rounds 5 and 6 are reported too.

# Rounds 6 and 7, change of judged arm (written AFTER both results were read)

The team lead asked for main against the untrimmed build to be the judged arm. That request arrived after rounds 6 and 7 had been read, so
this is not a pre-registered change. The validity checks, limits and verdict formula are unchanged, and the tool already printed a verdict for
`untrim`. `untrim` is head 5ff92092382 with trim off, the same settings as 262074f8a28.

# Upgrade test (committed before its run)

old v1.4.326, main da8e8100f878d2707900477efd06c6be7897cca0, new 262074f8a28f6b58a517cbf480c596cb118ca322.
Passes when every UP and OWN line is OK in all three repeats of both directions, and every SPEC log matches old launcher + old supervisor.
A check that also fails in main-control is reported as main's own; any other failure is a regression until explained. No retries.
Main's Mac flag "removes nothing" for a program only if building main with and without it gives the same size and segment count.

# Upgrade test, second half (committed before its run)

Same versions: old is published v1.4.326, main da8e8100f878d2707900477efd06c6be7897cca0, new 262074f8a28f6b58a517cbf480c596cb118ca322. Not timing.
Passes when, in every pairing of old and new:
- 150 instant exits, 80 exits with code 3 and 20 missing commands all give the right code, with no hang and no process left (Linux, macOS).
- The scanner: one index opened by three versions in turn finds every session and every line added meanwhile, with 0 failed files, three times.
- The plugin worker prints exactly what old host with old worker prints.
- macOS also: terminals, format-on-save, ownership records and the 8 supervisor cases, under the first half's rule. The old Mac orcad is
  built from the tag, because none is published.
A difference that main shows in the same pairing is main's own; any other is a regression until explained. No retries.
Known and excluded: repeated lines when the app reattaches to a very busy terminal; these tests do not measure it.
