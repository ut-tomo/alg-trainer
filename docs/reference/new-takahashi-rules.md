# New Takahashi rule specification

Primary reference: [zxa00777, detailed tutorial](https://www.youtube.com/watch?v=Z8Qc5Nq90bU).
The original Japanese automatic captions were retrieved directly from YouTube on
2026-12-05 using yt-dlp. The notes below paraphrase the rules; no transcript is
bundled. The shorter companion tutorial is [5KwiXkSCLGI](https://www.youtube.com/watch?v=5KwiXkSCLGI).

## Operations and stages

- 1:42–4:25: right operation `U R U' R'`; left operation `U' L' U L`.
  A single finger trigger is a U/U' turn, not the entire four-move operation.
- 6:27–10:28: white center up. Gather yellow edge stickers around it as a
  daisy. Move an existing petal aside when necessary. Match each petal's side
  sticker to its center and lower it with a 180-degree side turn.
- 10:32–14:08: put a yellow corner above its matching bottom slot and repeat
  the right operation until inserted/oriented. If none is on top, eject a
  misplaced bottom corner with one right operation first.
- 14:10–17:56: align a non-white top edge's side sticker. Insertion right is
  right operation, bring the right face to the front, left operation. Insertion
  left is the mirror sequence. Eject a misplaced middle edge using the same
  insertion procedure if no eligible top edge remains.
- 18:00–20:26 (4-1): ignore corners. With no white top edges, choose any front.
  With a line, hold it front-to-back (6 o'clock); with an L, hold it back-and-left
  (9 o'clock). Each case uses `F`, right operation, `F'`. Reassess and repeat.
- 20:28–24:44 (4-2): rotate U until two or four side stickers match centers.
  For opposite matches, choose any front. For adjacent matches, put the matched
  sides front and left. Perform right operation, U', right operation, U2, right
  operation (11–12–1 mnemonic). Recheck side alignment and repeat if needed.
- 24:47–27:09 (5-1): flip the hold to yellow up, white down, red front. Keep
  the hold fixed through BOTH Step 5 subphases. Rotate only the bottom layer to
  put an unoriented white corner at bottom-front-right. Repeat right operations
  until white points down; move the next unoriented corner to that position.
  Temporary disruption of the other two layers is expected; they restore when
  all white corners are oriented.
- 27:09–30:16 (5-2): keep that hold. Judge each corner's destination by the
  surrounding EDGE pieces, not the centers while the bottom is offset. Use
  exactly THREE right operations to lift a misplaced white corner into the
  upper work position. Rotate only the bottom layer to bring its proper slot
  underneath; use exactly THREE right operations to insert it. Follow any white
  corner displaced into the work position; otherwise start another misplaced
  corner. Finally align the bottom layer.

## Implementation conventions

The physical cube coordinates do not rotate. White is U, yellow D, red R.
The inverted Step 5 hold maps relative `(U,D,F,B,R,L)` to physical `(D,U,R,L,F,B)`.
Thus its right operation is physical `D F D' F'`.
Turning the lower two layers to align a slot, as demonstrated in the video,
is represented by a whole-cube hold change plus the equivalent opposite U turn.
The UI converts all moves into one suggested hold per chunk; the breakdown
explains the tutorial's operations/regrips. No Sune, corner-swap or edge-cycle
substitutes are used by the new rule engine.

Chunks end with restored earlier layers. Consequently each full Step 5 subphase
is one chunk, not a partial corner action. Hint selection is stateless at chunk
boundaries, so hiding/reopening hints or skipping Adjust position is safe.

`docs/new-takahashi.js` is the practice-mode rule engine. The existing Rust/WASM
cube simulator is reused. Its older generic LBL suggestion API remains for
compatibility but is not used by the practice UI.

## Verification

- `node tests/hint-flow.cjs`: hint toggle, optional hold adjustment, direct apply.
- `SEEDS=1000 node tests/chunk-solve.cjs`: 1,000 complete scrambled-cube solves via
  the actual JS hint/apply handlers and shipped WASM cube simulator.
- `node tests/new-takahashi-rules.cjs`: all 192 white-edge permutation/orientation
  cases, and all 324 legal white-corner permutation/orientation cases after edge
  alignment. Audits the exact macro structure and fixed Step 5 hold.
- `cargo test --workspace`: simulator/library compatibility checks.
