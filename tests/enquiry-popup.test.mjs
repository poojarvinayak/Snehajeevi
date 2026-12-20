import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const script = await readFile(new URL('../script.js', import.meta.url), 'utf8');
const popupScript = script.slice(script.indexOf('const contactForms ='), script.indexOf('function showToast'));

function setup({ hasForm = true } = {}) {
    const timers = [];
    const initialized = [];
    const fields = [{ value: '' }];
    const form = {
        visible: false,
        busy: false,
        cloneNode: () => ({ draft: '' }),
        getBoundingClientRect() {
            return this.visible
                ? { top: 0, bottom: 100, left: 0, right: 100 }
                : { top: 1000, bottom: 1100, left: 0, right: 100 };
        },
        contains: () => false,
        querySelectorAll: () => fields,
        querySelector: () => form.busy
    };
    const events = {};
    const dialog = {
        open: false,
        setAttribute() {},
        append(button, popupForm) { this.button = button; this.form = popupForm; },
        addEventListener(type, handler) { events[type] = handler; },
        showModal() { this.open = true; },
        close() { this.open = false; events.close(); }
    };
    const button = {
        setAttribute() {},
        addEventListener(type, handler) { this[type] = handler; },
        focus() { this.focused = true; }
    };
    const document = {
        hidden: false,
        activeElement: { matches: () => false },
        blocked: false,
        querySelectorAll: () => hasForm ? [form] : [],
        querySelector: () => document.blocked,
        createElement: tag => tag === 'dialog' ? dialog : button,
        body: { appendChild() {} }
    };
    function HTMLDialogElement() {}
    HTMLDialogElement.prototype.showModal = () => {};
    vm.runInNewContext(popupScript, {
        document, window: { innerWidth: 800, innerHeight: 600 }, HTMLDialogElement,
        initializeContactForm: value => initialized.push(value),
        setTimeout: (callback, delay) => timers.push({ callback, delay })
    });
    return { document, dialog, button, events, form, fields, initialized, timers };
}

test('opens after 30 seconds, closes, and reopens without losing its draft', () => {
    const state = setup();
    assert.equal(state.timers[0].delay, 30000);
    state.timers.shift().callback();
    assert.equal(state.dialog.open, true);
    assert.equal(state.button.focused, true);
    assert.equal(state.initialized.length, 2);
    state.dialog.form.draft = 'Wedding in June';
    state.button.click();
    assert.equal(state.dialog.open, false);
    assert.equal(state.timers[0].delay, 30000);
    state.timers.shift().callback();
    assert.equal(state.dialog.form.draft, 'Wedding in June');
    assert.equal(state.initialized.length, 2);
    let prevented = false;
    state.events.keydown({ key: 'Escape', preventDefault() { prevented = true; } });
    assert.equal(prevented, true);
    assert.equal(state.dialog.open, false);
});

test('waits for inline form, other dialogs, and background tabs', () => {
    for (const block of [
        state => { state.form.visible = true; },
        state => { state.fields[0].value = 'Draft'; },
        state => { state.form.busy = true; },
        state => { state.document.hidden = true; },
        state => { state.document.blocked = true; }
    ]) {
        const state = setup();
        block(state);
        state.timers.shift().callback();
        assert.equal(state.dialog.open, false);
        assert.equal(state.timers[0].delay, 5000);
    }
});

test('does not create a popup on pages without an enquiry form', () => {
    const state = setup({ hasForm: false });
    assert.equal(state.timers.length, 0);
    assert.equal(state.initialized.length, 0);
});
