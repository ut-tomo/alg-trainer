Demo: https://ut-tomo.github.io/alg-trainer/


## Hint chunks

Hints use the existing Takahashi solver's complete next-milestone plan. For the
cross, first-layer corners, and second-layer edges, the UI identifies a newly
placed piece and its source/destination. Later stages use stage-level goals.
Gold/blue outlines mark the piece/slot. `Apply chunk` runs the remaining plan;
`Next move` runs one physical move and retains the rest. `Adjust position` is
optional. Displayed moves and slot names use one suggested hold throughout the
chunk, even if individual solver operations use different fronts.

Verification (run from the repository root):

```sh
node tests/hint-flow.cjs
SEEDS=1000 node tests/chunk-solve.cjs
cargo test --workspace
```

The integration test loads the site's actual WASM artifact and JavaScript hint
handlers. It checks consecutive hints through a fully solved cube, chunk/step
agreement, already-solved piece preservation at chunk boundaries, optional
orientation adjustment, and hiding/reopening hints. Intermediate individual moves
may temporarily displace solved pieces; the completed chunk restores them.
