// The solver already searches to a piece-placement milestone. Keep that whole
// plan together instead of exposing just its first primitive operation.
const EDGES = ['UF', 'UR', 'UB', 'UL', 'FL', 'FR', 'BR', 'BL', 'DF', 'DR', 'DB', 'DL'];
const CORNERS = ['UFL', 'UFR', 'UBR', 'UBL', 'DFL', 'DFR', 'DBR', 'DBL'];
const COLORS = { U: 'white', D: 'yellow', F: 'green', R: 'red', B: 'blue', L: 'orange' };
const FACE_NAMES = { U: 'top', D: 'bottom', F: 'front', R: 'right', B: 'back', L: 'left' };
const solved = (state, kind, i) => state[`${kind}_perm`][i] === i && state[`${kind}_ori`][i] === 0;

export function makeHintChunk(state, suggestion, applyTo) {
    const operations = suggestion.plan;
    const alg = operations.map(op => op.alg).join(' ');
    const after = applyTo(state, alg);
    let kind, range, slots;
    if (suggestion.stage === 'Cross') { kind = 'edge'; range = [8, 12]; slots = EDGES; }
    if (suggestion.stage === 'FirstLayer') { kind = 'corner'; range = [4, 8]; slots = CORNERS; }
    if (suggestion.stage === 'SecondLayer') { kind = 'edge'; range = [4, 8]; slots = EDGES; }
    let target = null;
    if (kind) {
        for (let i = range[0]; i < range[1]; i++) {
            if (!solved(state, kind, i) && solved(after, kind, i)) {
                const source = state[`${kind}_perm`].indexOf(i);
                target = { kind, source, destination: i,
                    colors: [...slots[i]].map(face => COLORS[face]).join('–'),
                    from: slots[source], to: slots[i] };
                break;
            }
        }
    }
    return { alg, operations, after, target,
        name: suggestion.stage === 'Cross' ? 'Lower the yellow daisy into the matching bottom cross'
            : target ? `Place the ${target.colors} ${kind}` : `Complete: ${suggestion.stage_label}` };
}

// Slot names are expressed in the displayed hold, not an invisible fixed frame.

export function slotLabel(slot, frame) {
    const inverse = Object.fromEntries(Object.entries(frame).map(([relative, physical]) => [physical, relative]));
    return [...slot].map(face => FACE_NAMES[inverse[face]]).join('–');
}

export function relativeAlg(alg, frame) {
    const inverse = Object.fromEntries(Object.entries(frame).map(([relative, physical]) => [physical, relative]));
    return alg.trim().split(/\s+/).map(move => inverse[move[0]] + move.slice(1)).join(' ');
}
