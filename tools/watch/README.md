# Operator-run circuit monitor

From the repository root, use Node 20+ with a private working directory on a filesystem supporting hard links.

    node tools/watch/run.mjs 0 3151 3

The first argument selects the pinned processor from LIVE_EXAMPLES (0 and 1 BSC, 2 X Layer). The second is the positive circuit ID. The optional third requests 1–60 checks, default 1, spaced 60 seconds after each completed check. Ctrl+C stops it. No service starts automatically. Do not overlap jobs. The chain endpoint sees requests for the processor and IDs.

The first complete snapshot creates an atomic, non-overwriting reference at .tapemind-state/watch/0-3151.json. Preserve the file between runs. Examine its block, code reference, sealed state, pin status and netlist digest before relying on comparisons. This is an observed reference from one endpoint. It does not establish correctness, finality, provenance or spec equivalence. Pin mismatches and upgradeability can exist at baseline. Archive the file manually only after investigation to intentionally establish a new reference. Keep these files out of public directories.

Exit 0 indicates baseline recorded or unchanged. Exit 2 indicates drift. Exit 1 indicates a failed check, storage error or notification failure. The monitor prints public JSON lines, stops at first change or error, and never retries rate limits. A future manual run can report the same unresolved change again.

Optional: set TAPEMIND_WATCH_WEBHOOK privately in the operator's environment to a trusted HTTPS receiver. A changed snapshot is posted once with a 10-second timeout and redirects refused. No web configuration or credentials are needed. Review receiver privacy before enabling. No trial, remote alerts, or scheduling is enabled by installing this CLI.

Run offline checks with node --test tools/watch/monitor.test.mjs.
