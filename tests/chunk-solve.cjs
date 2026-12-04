const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const load = async path => import('data:text/javascript;base64,' + fs.readFileSync(path).toString('base64'));
(async () => {
    const wasm = await load('docs/pkg/trainer_wasm.js');
    wasm.initSync({ module: fs.readFileSync('docs/pkg/trainer_wasm_bg.wasm') });
    const chunks = await load('docs/hint-chunk.js');
    const elements = new Map();
    const element = id => {
        if (!elements.has(id)) elements.set(id, {
            innerHTML: '', textContent: '', disabled: false, checked: false, attributes: {},
            classList: { add() {}, remove() {}, toggle() {} }, style: {}, appendChild() {},
            setAttribute(k, v) { this.attributes[k] = v; }, getAttribute(k) { return this.attributes[k]; },
        });
        return elements.get(id);
    };
    let views = 0;
    const context = vm.createContext({ ...chunks, document: {
        getElementById: element, querySelectorAll: () => [], createElement: () => ({ style: {} }),
    }, renderState() {}, highlightHint() {}, setView() { views++; }, animateMove: async () => {},
    COLOR_NAME: ['white', 'yellow', 'orange', 'red', 'green', 'blue'], COLOR_CSS: Array(6).fill('#fff'),
    assert, actualWasm: wasm });
    vm.runInContext(fs.readFileSync('docs/tk-app.js', 'utf8').replace(/^import .*;$/gm, '').replace(/^export \{.*\};$/gm, '').replace(/export /g, ''), context);
    vm.runInContext('wasm = actualWasm;', context);
    const faces = ['U', 'D', 'R', 'L', 'F', 'B'], suffix = ['', "'", '2'];
    const solved = state => JSON.stringify(state) === JSON.stringify(wasm.stateAfter(''));
    let totalChunks = 0, totalSteps = 0;
    const seedCount = Number(process.env.SEEDS || 100);
    for (let seed = 1; seed <= seedCount; seed++) {
        let random = seed, previous = -1, scramble = [];
        for (let j = 0; j < 25; j++) {
            random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
            const face = random % 6;
            if (face === previous) continue;
            previous = face;
            scramble.push(faces[face] + suffix[(random >>> 8) % 3]);
        }
        context.initialState = wasm.stateAfter(scramble.join(' '));
        vm.runInContext(`setState(initialState, 'test'); setHold(1, 5);`, context);
        for (let chunkIndex = 0; chunkIndex < 60; chunkIndex++) {
            const before = vm.runInContext('state', context);
            if (solved(before)) break;
            const initialViews = views;
            vm.runInContext('suggest(); assert.ok(pending, "No hint found"); assert.equal($("tk-do-next").disabled, false);', context);
            assert.equal(views, initialViews, 'Hint changed view');
            const pending = vm.runInContext('pending', context);
            assert.ok(pending.alg.trim());
            const expected = wasm.applyTo(before, pending.alg);
            assert.notDeepEqual(expected, before, 'Chunk made no progress');
            if (pending.target) {
                const { kind, destination } = pending.target;
                assert.equal(expected[kind + '_perm'][destination], destination);
                assert.equal(expected[kind + '_ori'][destination], 0);
                // Preserve previously solved pieces in this and earlier layers.
                const ranges = kind === 'corner' ? [['edge', 8, 12], ['corner', 4, 8]]
                    : pending.target.destination < 8 ? [['edge', 4, 12], ['corner', 4, 8]] : [['edge', 8, 12]];
                for (const [k, lo, hi] of ranges) for (let i = lo; i < hi; i++) {
                    if (before[k + '_perm'][i] === i && before[k + '_ori'][i] === 0) {
                        assert.equal(expected[k + '_perm'][i], i, `seed ${seed}: displaced solved ${k} ${i}`);
                        assert.equal(expected[k + '_ori'][i], 0);
                    }
                }
            }
            // Hiding/revealing must not mutate the cube or change the chunk.
            if (chunkIndex === 0) {
                vm.runInContext('suggest(); assert.equal(pending, null); suggest();', context);
                assert.deepEqual(vm.runInContext('state', context), before);
                assert.equal(vm.runInContext('pending.alg', context), pending.alg);
            }
            if (seed <= 5 || (seed % 10 === 0 && chunkIndex % 2 === 0)) {
                // Optional adjustment and per-move stepping use exactly the same plan.
                vm.runInContext('adjustHintPosition(); assert.equal(toPhysical(relativeAlg(pending.alg, frame())), pending.alg);', context);
                const moveCount = pending.alg.split(/\s+/).length;
                for (let move = 0; move < moveCount; move++) {
                    await vm.runInContext('stepHint()', context);
                    totalSteps++;
                }
                assert.equal(vm.runInContext('pending', context), null);
            } else {
                await vm.runInContext('applyHint()', context);
            }
            assert.deepEqual(vm.runInContext('state', context), expected);
            totalChunks++;
        }
        assert.ok(solved(vm.runInContext('state', context)), `seed ${seed} failed to solve`);
        vm.runInContext(`suggest(); assert.equal(pending, null); assert.equal($('tk-hint').textContent, 'Already solved 🎉'); suggest();`, context);
        if (seed % 100 === 0) console.log(`${seed}/${seedCount} scrambles solved`);
    }
    console.log(`PASS: ${seedCount} scrambles fully solved, ${totalChunks} chunks, ${totalSteps} individual steps; preserved solved pieces; tested hint toggle and optional adjustment.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
