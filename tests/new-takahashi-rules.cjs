const fs = require('node:fs');
const assert = require('node:assert/strict');
const load = async path => import('data:text/javascript;base64,' + fs.readFileSync(path).toString('base64'));
const permutations = values => values.length ? values.flatMap((v, i) => permutations(values.filter((_, j) => j !== i)).map(rest => [v, ...rest])) : [[]];
const parity = a => a.reduce((n, v, i) => n + a.slice(i + 1).filter(w => w < v).length, 0) % 2;
(async () => {
    const wasm = await load('docs/pkg/trainer_wasm.js');
    wasm.initSync({ module: fs.readFileSync('docs/pkg/trainer_wasm_bg.wasm') });
    const { newTakahashiSuggest } = await load('docs/new-takahashi.js');
    const identity = () => wasm.stateAfter('');
    const apply = (state, s) => wasm.applyTo(state, s.plan.map(op => op.alg).join(' '));
    let crossCases = 0, cornerCases = 0;
    const audit = s => {
        assert.ok(s.found);
        if (s.stage === 'TopCross') {
            assert.equal(s.plan.length, 3);
            assert.equal(s.plan[0].rel, 'F');
            assert.equal(s.plan[1].rel, "U R U' R'");
            assert.equal(s.plan[2].rel, "F'");
        }
        if (s.stage === 'TopEdges') {
            const core = s.plan.filter(op => op.name.includes('o’clock'));
            if (core.length) assert.deepEqual(core.map(op => op.rel), ["U R U' R'", "U'", "U R U' R'", 'U2', "U R U' R'"]);
        }
        if (['TopFace', 'TopCorners'].includes(s.stage)) {
            assert.equal(s.holdTop, 1);
            assert.equal(s.holdFront, 3);
            for (const op of s.plan) if (op.top === 1) {
                assert.equal(op.rel, Array(s.stage === 'TopFace' ? 1 : 3).fill("U R U' R'").join(' '));
                assert.equal(op.alg, Array(s.stage === 'TopFace' ? 1 : 3).fill("D F D' F'").join(' '));
            }
        }
    };
    for (const perm of permutations([0, 1, 2, 3])) for (let mask = 0; mask < 8; mask++) {
        let state = identity();
        state.edge_perm.splice(0, 4, ...perm);
        const ori = [mask & 1, (mask >> 1) & 1, (mask >> 2) & 1];
        ori.push(ori.reduce((a, b) => a ^ b, 0));
        state.edge_ori.splice(0, 4, ...ori);
        if (parity(perm)) [state.corner_perm[0], state.corner_perm[1]] = [1, 0];
        assert.ok(wasm.isLegal(state));
        let complete = false;
        for (let step = 0; step < 10; step++) {
            if (state.edge_perm.slice(0, 4).every((p, i) => p === i && state.edge_ori[i] === 0)) { complete = true; break; }
            const s = newTakahashiSuggest(state, wasm); audit(s);
            assert.ok(['TopCross', 'TopEdges'].includes(s.stage));
            state = apply(state, s);
            for (let i = 4; i < 12; i++) assert.equal(state.edge_perm[i], i);
            for (let i = 4; i < 8; i++) assert.equal(state.corner_perm[i], i);
        }
        assert.ok(complete, 'Cross rules did not converge'); crossCases++;
    }
    for (const perm of permutations([0, 1, 2, 3]).filter(p => parity(p) === 0)) for (let orientation = 0; orientation < 27; orientation++) {
        let state = identity(), value = orientation, ori = [];
        state.corner_perm.splice(0, 4, ...perm);
        for (let i = 0; i < 3; i++) { ori.push(value % 3); value = Math.floor(value / 3); }
        ori.push((3 - ori.reduce((a, b) => a + b, 0) % 3) % 3);
        state.corner_ori.splice(0, 4, ...ori);
        assert.ok(wasm.isLegal(state));
        let complete = false;
        for (let step = 0; step < 3; step++) {
            const s = newTakahashiSuggest(state, wasm); audit(s);
            if (s.stage === 'Solved') { complete = true; break; }
            assert.ok(['TopFace', 'TopCorners'].includes(s.stage));
            state = apply(state, s);
        }
        assert.ok(complete, 'Fixed-hold corner rules did not converge');
        assert.deepEqual(state, identity()); cornerCases++;
    }
    console.log(`PASS: all ${crossCases} white-cross cases and ${cornerCases} legal white-corner cases; audited tutorial macros, phase order, fixed hold, and triple repetitions.`);
})().catch(e => { console.error(e); process.exitCode = 1; });
