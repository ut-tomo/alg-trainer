const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const elements = new Map();
const element = id => {
    if (!elements.has(id)) elements.set(id, {
        innerHTML: '', textContent: '', disabled: false, checked: false,
        classList: { add() {}, remove() {}, toggle() {} },
        style: {}, appendChild() {}, attributes: {},
        setAttribute(key, value) { this.attributes[key] = value; },
        getAttribute(key) { return this.attributes[key]; },
    });
    return elements.get(id);
};
let views = 0, moves = 0;
const context = vm.createContext({
    document: { getElementById: element, querySelectorAll: () => [], createElement: () => ({ style: {} }) },
    highlightHint() {}, renderState() {}, setView() { views++; }, animateMove: async () => {},
    COLOR_NAME: ['yellow', 'white', 'blue', 'green', 'red', 'orange'],
    COLOR_CSS: Array(6).fill('#fff'),
    assert,
});
const source = readFileSync('docs/tk-app.js', 'utf8')
    .replace(/^import .*;$/gm, '')
    .replace(/^export \{.*\};$/gm, '')
    .replace(/export /g, '');
vm.runInContext(source, context);
context.solver = {
    takahashiSuggest: () => ({ found: true, stage: 'FirstLayer', stage_label: 'First layer', plan: [
        { id: 'rt', front: 1, alg: 'B U B\'', rel: 'R U R\'', name: 'Right trigger' },
    ] }),
    applyTo: (state, alg) => ({ ...state, last: alg }),
};
context.countMove = () => { moves++; };
(async () => {
    Object.assign(context, await import('data:text/javascript;base64,' + readFileSync('docs/hint-chunk.js').toString('base64')));
    vm.runInContext(`wasm = solver; setHold(1, 4);`, context);
    const initialViews = views;
    vm.runInContext(`suggest(); assert.equal($('tk-suggest').textContent, 'Hide hint'); suggest(); assert.equal($('tk-suggest').textContent, 'Hint'); assert.equal(pending, null); assert.equal($('tk-hint').innerHTML, ''); assert.equal(history.length, 0);`, context);
    vm.runInContext(`suggest(); assert.equal(top, 1); assert.equal(front, 4); assert.equal($('tk-do-next').disabled, false);`, context);
    assert.equal(views, initialViews, 'Hint must not rotate the view');
    await vm.runInContext(`applyHint()`, context);
    vm.runInContext(`assert.equal(history.length, 1); assert.equal(state.last, "B U B'"); assert.equal(top, 1); assert.equal(front, 4); assert.equal(pending, null); assert.equal($('tk-do-next').disabled, true);`, context);
    vm.runInContext(`suggest(); adjustHintPosition(); assert.equal(top, 0); assert.equal(front, 3); assert.equal($('tk-do-next').disabled, false); assert.equal(history.length, 1);`, context);
    vm.runInContext(`setHold(0, 4); assert.equal($('tk-do-next').disabled, false);`, context);
    await vm.runInContext(`applyHint()`, context);
    vm.runInContext(`assert.equal(history.length, 2); assert.equal(state.last, "B U B'"); assert.equal(pending, null); assert.equal($('tk-do-next').disabled, true);`, context);
    vm.runInContext(`busy = true; suggest(); assert.equal(pending, null);`, context);
    console.log('Hint preview, optional adjustment, direct apply, and reset: passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
