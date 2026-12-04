Demo: https://ut-tomo.github.io/alg-trainer/


## Hint chunks

Hints follow the original New Takahashi tutorial through yellow daisy, yellow cross, yellow corners, middle edges, white cross orientation, white cross side alignment, white corner orientation, and white corner placement. The rule engine is `docs/new-takahashi.js`; it uses the Rust/WASM cube simulator, not the older generic LBL search exposed by the compatibility API. For the
cross, first-layer corners, and second-layer edges, the UI identifies a newly
placed piece and its source/destination. Daisy and last-layer stages use stage-level goals. Step 5 is chunked by full subphase so its temporary disruption cannot be mistaken for regression to an earlier stage.
Gold/blue outlines mark the piece/slot. `Apply chunk` runs the remaining plan;
`Adjust position` is optional. Displayed moves and slot names use one suggested hold throughout the
chunk, even if individual solver operations use different fronts.

Verification (run from the repository root):

```sh
node tests/hint-flow.cjs
node tests/new-takahashi-rules.cjs
SEEDS=1000 node tests/chunk-solve.cjs
cargo test --workspace
```

The integration test loads the site's actual WASM artifact and JavaScript hint
handlers. It checks consecutive hints through a fully solved cube, already-solved piece preservation at chunk boundaries, optional
orientation adjustment, and hiding/reopening hints. Intermediate individual moves
may temporarily displace solved pieces; the completed chunk restores them.

Source rules, hold conventions, and tests: [New Takahashi specification](docs/reference/new-takahashi-rules.md).
