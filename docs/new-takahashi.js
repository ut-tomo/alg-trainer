// Rules from zxa00777's New Takahashi tutorial, Z8Qc5Nq90bU.
// Physical coordinates stay fixed: white U, yellow D, red R.
const RT = "U R U' R'";
const LT = "U' L' U L";
const SIDES = ['F', 'R', 'B', 'L'];
const CORNER_BOTTOM = [5, 6, 7, 4];
const CORNER_TOP = [1, 2, 3, 0];
const edgeOK = (s, i) => s.edge_perm[i] === i && s.edge_ori[i] === 0;
const cornerOK = (s, i) => s.corner_perm[i] === i && s.corner_ori[i] === 0;
const all = (lo, hi, f) => Array.from({ length: hi - lo }, (_, i) => i + lo).every(f);
const petals = s => s.edge_perm.slice(0, 4).filter((p, i) => p >= 8 && s.edge_ori[i] === 0);
const cross = s => all(8, 12, i => edgeOK(s, i));
const first = s => cross(s) && all(4, 8, i => cornerOK(s, i));
const second = s => first(s) && all(4, 8, i => edgeOK(s, i));
const topCross = s => all(0, 4, i => s.edge_ori[i] === 0);
const topEdges = s => all(0, 4, i => edgeOK(s, i));
const topWhite = s => all(0, 4, i => s.corner_ori[i] === 0);
const solved = s => all(0, 8, i => cornerOK(s, i)) && all(0, 12, i => edgeOK(s, i));
const labels = {
    Daisy: '1a. Gather the yellow daisy', Cross: '1b. Lower the yellow petals into the cross',
    FirstLayer: '2. Yellow corners (right-hand operation)', SecondLayer: '3. Middle-layer edges',
    TopCross: '4-1. White cross: 0 → 6 → 9 → cross', TopEdges: '4-2. Align the white cross side colors',
    TopFace: '5-1. Turn white corners downward (fixed hold)', TopCorners: '5-2. Place white corners (right operation ×3)',
    Solved: 'Solved',
};

export function newTakahashiSuggest(input, wasm) {
    let state = input;
    const plan = [];
    const add = (alg, name, front = 0, top = 0) => {
        const physical = top === 1
            ? alg.split(/\s+/).map(m => ({ U: 'D', D: 'U', F: 'R', B: 'L', R: 'F', L: 'B' })[m[0]] + m.slice(1)).join(' ')
            : wasm.mapFront(alg, front);
        state = wasm.applyTo(state, physical);
        plan.push({ id: 'nt', name, rel: alg, alg: physical, front, top });
    };
    const finish = (stage, explanation) => ({ stage, stage_label: labels[stage], found: true, plan, explanation,
        holdTop: ['TopFace', 'TopCorners'].includes(stage) ? 1 : 0,
        holdFront: ['TopFace', 'TopCorners'].includes(stage) ? 3 : [4, 3, 5, 2][plan[0]?.front || 0] });
    const turnUUntil = predicate => {
        for (let k = 0; k < 4; k++) {
            const next = wasm.applyTo(state, ['','U','U2',"U'"][k]);
            if (predicate(next)) {
                if (k) add(['','U','U2',"U'"][k], 'Align the top layer');
                return true;
            }
        }
        return false;
    };
    if (solved(state)) return finish('Solved', 'All six faces are solved.');
    if (!cross(state)) {
        if (petals(state).length < 4) {
            const startPetals = petals(state);
            // Intuitive face turns: lift one petal without losing earlier petals.
            const moves = ['U', "U'", 'U2', ...SIDES.flatMap(f => [f, f + "'", f + '2'])];
            let result = null;
            const search = (s, depth, path, last) => {
                const p = petals(s);
                if (p.length > startPetals.length && startPetals.every(id => p.includes(id))) { result = path; return true; }
                if (!depth) return false;
                for (const m of moves) {
                    if (m[0] === last) continue;
                    if (search(wasm.applyTo(s, m), depth - 1, [...path, m], m[0])) return true;
                }
                return false;
            };
            for (let depth = 1; depth <= 4 && !result; depth++) search(state, depth, [], '');
            if (!result) throw new Error('Could not lift a yellow petal');
            add(result.join(' '), 'Lift a yellow edge to the white center');
            return finish('Daisy', 'Gather four yellow petals around the white center; move an existing petal out of the way before lifting another.');
        }
        // Once the daisy is complete, lower every aligned petal in one chunk.
        while (!cross(state)) {
            const i = state.edge_perm.slice(0, 4).findIndex((p, j) => p >= 8 && state.edge_ori[j] === 0);
            if (i < 0) throw new Error('Missing daisy petal');
            const piece = state.edge_perm[i], side = piece - 8;
            if (!turnUUntil(s => s.edge_perm[side] === piece)) throw new Error('Petal alignment failed');
            add(SIDES[side] + '2', 'Lower the aligned yellow petal');
        }
        return finish('Cross', 'Match each petal’s side color to its center, then turn that side 180° to lower it.');
    }
    if (!first(state)) {
        let source = state.corner_perm.slice(0, 4).findIndex(p => p >= 4);
        if (source < 0) {
            const destination = [4, 5, 6, 7].find(i => !cornerOK(state, i));
            const front = CORNER_BOTTOM.indexOf(destination);
            add(RT, 'Lift the misplaced yellow corner', front);
            source = CORNER_TOP[front];
        }
        const piece = state.corner_perm[source], front = CORNER_BOTTOM.indexOf(piece);
        if (!turnUUntil(s => s.corner_perm[CORNER_TOP[front]] === piece)) throw new Error('Corner alignment failed');
        for (let n = 0; !cornerOK(state, piece) && n < 5; n++) add(RT, 'Right-hand operation: insert the yellow corner', front);
        if (!first(state) && !cornerOK(state, piece)) throw new Error('Corner insertion failed');
        return finish('FirstLayer', 'Put the yellow corner above its matching slot and repeat the right-hand operation until it is inserted and oriented.');
    }
    if (!second(state)) {
        // An eligible top edge has no white. Align its side sticker with a center.
        let source = state.edge_perm.slice(0, 4).findIndex(p => p >= 4 && p < 8);
        if (source < 0) {
            const slot = [4, 5, 6, 7].find(i => !edgeOK(state, i));
            const front = [3, 0, 1, 2][slot - 4];
            add(RT, 'Right-hand operation: eject the misplaced edge', front);
            add(LT, 'Turn the right side to the front; left-hand operation', (front + 1) % 4);
            source = state.edge_perm.slice(0, 4).findIndex(p => p >= 4 && p < 8);
        }
        const piece = state.edge_perm[source];
        // Find the aligned front and insertion side by checking the two legal
        // right/left-operation pairs. No alternative insertion algorithms.
        const before = state;
        for (let k = 0; k < 4; k++) for (let front = 0; front < 4; front++) for (const right of [true, false]) {
            const setup = ['', 'U', 'U2', "U'"][k];
            const firstAlg = wasm.mapFront(right ? RT : LT, front);
            const secondAlg = wasm.mapFront(right ? LT : RT, (front + (right ? 1 : 3)) % 4);
            const next = wasm.applyTo(before, [setup, firstAlg, secondAlg].filter(Boolean).join(' '));
            if (edgeOK(next, piece) && first(next) && all(4, 8, i => !edgeOK(before, i) || edgeOK(next, i))) {
                if (setup) add(setup, 'Align the edge with its side center');
                add(right ? RT : LT, right ? 'Right-hand operation' : 'Left-hand operation', front);
                add(right ? LT : RT, right ? 'Bring the right side to the front; left-hand operation' : 'Bring the left side to the front; right-hand operation', (front + (right ? 1 : 3)) % 4);
                return finish('SecondLayer', 'Insert right: right operation, turn the right side to the front, left operation. Insert left: the mirror sequence.');
            }
        }
        throw new Error('Middle-layer insertion failed');
    }
    if (!topCross(state)) {
        const count = state.edge_ori.slice(0, 4).filter(o => o === 0).length;
        let front = 0;
        if (count === 2) {
            front = [0, 1, 2, 3].find(k => state.edge_ori[k] === 0 && state.edge_ori[(k + 2) % 4] === 0);
            if (front === undefined) front = [0, 1, 2, 3].find(k => state.edge_ori[(k + 2) % 4] === 0 && state.edge_ori[(k + 3) % 4] === 0);
        }
        add('F', 'Wind the front face', front);
        add(RT, 'Right-hand operation', front);
        add("F'", 'Unwind the front face', front);
        return finish('TopCross', '0: any front. 6 o’clock: white edges front and back. 9 o’clock: white edges back and left. Wind front, right operation, unwind front.');
    }
    if (!topEdges(state)) {
        if (!turnUUntil(s => s.edge_perm.slice(0, 4).filter((p, i) => p === i).length >= 2)) throw new Error('Cross side alignment failed');
        if (!topEdges(state)) {
            const matches = [0, 1, 2, 3].filter(i => edgeOK(state, i));
            const adjacentFront = [0, 1, 2, 3].find(k => matches.includes(k) && matches.includes((k + 3) % 4));
            const front = adjacentFront === undefined ? 0 : adjacentFront;
            add(RT, '11 o’clock: right operation', front);
            add("U'", '11 o’clock: left trigger once', front);
            add(RT, '12 o’clock: right operation', front);
            add('U2', '12 o’clock: left trigger twice', front);
            add(RT, '1 o’clock: right operation', front);
            turnUUntil(s => s.edge_perm.slice(0, 4).filter((p, i) => p === i).length >= 2);
        }
        return finish('TopEdges', 'Align at least two sides. Opposite matching sides: any front. Adjacent matching sides: hold them front and left. Use right–U′–right–U2–right, then check again.');
    }
    if (!topWhite(state)) {
        // Flip the hold: yellow up, white down, red front; keep it fixed for Step 5.
        for (let n = 0; n < 4; n++) {
            const bad = [0, 1, 2, 3].find(i => state.corner_ori[i] !== 0);
            if (bad === undefined) break;
            if (!turnUUntil(s => s.corner_ori[1] !== 0)) throw new Error('No twisted corner at work slot');
            for (let repeat = 0; repeat < 6; repeat++) {
                add(RT, 'Fixed hold: repeat right operation until white points down', 0, 1);
                if (state.corner_perm[1] < 4 && state.corner_ori[1] === 0) break;
            }
        }
        turnUUntil(topEdges);
        if (!second(state) || !topWhite(state) || !topEdges(state)) throw new Error('White-corner orientation failed');
        return finish('TopFace', 'Yellow up, white down, red front. Turn only the bottom layer to bring a twisted white corner to bottom-front-right; repeat the right operation until white points down. Do not change hold. The other layers restore at the end of this chunk.');
    }
    // Fixed-hold buffer insertion: exactly three right operations per transfer.
    const expectedCorners = s => {
        for (const alg of ['', 'U', 'U2', "U'"]) {
            const reference = wasm.applyTo(wasm.stateAfter(''), alg);
            if (reference.edge_perm.slice(0, 4).every((p, i) => p === s.edge_perm[i])) return reference.corner_perm;
        }
        throw new Error('Step 5 edge frame lost');
    };
    for (let transfers = 0; transfers < 12; transfers++) {
        const expected = expectedCorners(state), buffer = state.corner_perm[5];
        const bad = [0, 1, 2, 3].find(i => state.corner_perm[i] !== expected[i]);
        if (buffer >= 4 && bad === undefined) break;
        const destination = buffer < 4 ? expected.indexOf(buffer) : bad;
        const targetPiece = expected[destination];
        if (!turnUUntil(s => expectedCorners(s)[1] === targetPiece)) throw new Error('White-corner destination alignment failed');
        add([RT, RT, RT].join(' '), buffer < 4 ? 'Right operation ×3: place the white corner' : 'Right operation ×3: lift a misplaced white corner', 0, 1);
    }
    turnUUntil(topEdges);
    if (!solved(state)) throw new Error('White-corner placement failed');
    return finish('TopCorners', 'Keep yellow up and red front. Lift a misplaced white corner using exactly three right operations. Turn only the bottom layer to put its matching edge-defined slot below it, then use exactly three right operations to insert it. Repeat; finally align the bottom layer.');
}
