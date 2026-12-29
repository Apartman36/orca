# The packaged desktop app: published 1.4.326 and a build of 262074f8a28 on the same profile

OLD: published v1.4.326. NEW: 262074f8a28 packaged by scratch-trim-app-pkg.yml, unsigned, version 1.4.327-adhoc.202612290100.
Scripts are copied from lab/up of nwparker/scratch-real-upgrade. Added: a chat agent streaming a 60 s turn when the app quits, a plugin
worker that tries 70-odd Node and Bun APIs, a hash of the bundled orca-runtime after each install, and a list of processes left at the end.
The burst timing is removed: nothing here is a speed test.

One round has three sessions, each with a fresh profile: control (OLD -> OLD), upgrade (OLD -> NEW, then NEW closed and opened again) and
reverse (NEW -> OLD, then closed and opened again). The order rotates. Counted rounds are 1 to 3 on each system. Round 0 is a trial of
the script and counts for nothing.

A session is valid only if the app reports the version expected after each install. The bundled runtime's hash must be equal in every
install of one version and must differ between the two versions.

BLOCKING for a system, if it happens in an upgrade or reverse session and in no control session there:

- any step fails. The steps cover: the app opens and quits; the same shells answer; no line is missing; earlier terminal contents are
  there; chat history, mail, session list and search are kept and work; a new terminal works; the plugin gives the same answers;
- the running agent is still "working" 180 s after the app opens, runs twice in one chat, or its chat gives no new answer;
- after the last quit an agent process is alive, more than one terminal service runs, or a kind of process is left that no control
  session leaves.

The plugin's answers are compared between all its runs on Bun, in every session and version; one that differs is BLOCKING.

What also happens in control is reported as "same as today". Repeated lines on reattaching to a busy terminal are known on every version
and are reported, not judged. An agent whose turn is cut short by the switch passes if its chat says so and works; whether it finished
is reported for each kind of session.

NEW holds more than the two PRs: everything on main since 1.4.326. A blocking result is therefore first checked against a build of main.
A fault of the script or the runner is named, and that round is run once more. Nothing else is rerun or left out.

Settled after the trial (52474270879, control only), before any counted round:

- Agents keep running after the app quits, by design, and finish their turn. So both chats are now closed before the last quit, and
  "closing the chats ends their agents" is a step. No agent may be alive after the last quit.
- 1.4.326 runs the plugin on its Electron Node at the first start and on Bun later, so answers are compared between Bun runs only.
- The chat the test adds after the first listing is left out of the session list comparison.
- Kinds of leftover processes are program names (with Orca's inner program), for Orca's own programs, terminals and agents only.

Written after rounds 1 to 3 on Linux and Windows (52479508695) had been read:

- By this rule both systems were NOT PASSED: in every upgrade and reverse session, and in no control session, the plugin ran on Electron's
  Node at the first start after the switch. All other steps passed.
- Cause, a fault of the test: a profile remembers for each update channel (stable, next) that it runs Bun. 1.4.326 is on stable, NEW's
  test version is on next, so each switch looked like a change of channel. A real update stays on its channel.
- So those rounds never started NEW, or 1.4.326 after NEW, on Bun directly after the switch. They count only for the steps they passed.
- Profiles now start with both channels remembered. The check that failed is unchanged: Bun is required at the first start after the
  switch. The rounds are run once more as 11 to 13 on Linux and Windows. Nothing else in the rule changes.
- macOS, rounds 1 to 3 on macos-15 and macos-15-intel, NEW signed ad hoc: after a runtime file is replaced, Orca itself keeps helpers on
  Node until a background run of that file 15 s later. Control replaces the file too, so "same as today" covers that step there; the
  start after it must be on Bun. Intel runs without the terminal that prints without pause.

Written after the Mac rounds 1 to 3 (52517097322) had been read:

- By this rule both Macs were NOT PASSED: all steps passed, but every reverse session, and no control session, left the app's
  crash handler and orca-terminal-host running from inside Orca.app. NEW's running agent was also cut short when the app quit.
- Cause, a fault of the test package: Orca copies its Mac terminal service out of the app only if the app's signature has a "designated"
  line. An ad hoc signature has none, so NEW ran the service from inside the app ("prepare-failed; forking from the app" in the log).
  For the same reason NEW never took over 1.4.326's service in the upgrade sessions.
- NEW is packaged again, signed with a throwaway self-signed certificate made on the runner. The rounds are run once more as 11 to 13 on
  macos-15 and macos-15-intel. The checks don't change.
