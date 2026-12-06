import { speakerInfo } from "../characters";
import { RENDER_SCALE, VIEW_WIDTH, VIEW_HEIGHT } from "../view";

// Write a scene as a script, one step after another:
//
//   const cs = new Cutscene(this, { ui, cast: { dad, mum }, controller });
//   await cs.play(async () => {
//       await cs.say("mum", "Are you guys ready?");
//       await cs.narrate("Jane just sits there because she is an egg.");
//       await cs.focus(jane, { zoom: 1.8 });
//       await mum.walkTo(500);
//       await cs.resetCamera();
//   });
//
// While a cutscene plays, the player can't move (the controller is disabled).
export class Cutscene {
    constructor(scene, { ui, cast = {}, controller = null }) {
        this.scene = scene;
        this.ui = ui;
        this.cast = cast;           // speaker key -> Character on screen (shows the speaking marker)
        this.controller = controller;
        this.playing = false;
    }

    get camera() {
        return this.scene.cameras.main;
    }

    async play(script) {
        this.playing = true;
        this.controller?.setEnabled(false);
        try {
            await script(this);
        } finally {
            this.ui.dialogue.hide();
            Object.values(this.cast).forEach((c) => c.setSpeaking(false));
            this.controller?.setEnabled(true);
            this.playing = false;
        }
    }

    // A spoken line. A speaker who isn't in the cast (e.g. the photographer) is just a voice.
    // Options: autoAdvance: ms  continue by itself this long after the line finishes typing
    async say(speaker, text, { autoAdvance = null } = {}) {
        const { name, color } = speakerInfo(speaker);
        const character = this.cast[speaker];
        character?.setSpeaking(true);
        try {
            await this.ui.dialogue.say({ name, color, text, autoAdvance });
        } finally {
            character?.setSpeaking(false);
        }
    }

    narrate(text) {
        return this.ui.dialogue.narrate(text);
    }

    hideDialogue() {
        this.ui.dialogue.hide();
    }

    wait(ms) {
        return new Promise((resolve) => this.scene.time.delayedCall(ms, resolve));
    }

    // Pan + zoom the camera onto a Character (its middle) or a point { x, y }.
    // (Camera effects only accept the older ease names like "Sine.easeInOut", not "Sine.InOut".)
    // zoom is relative to normal (1 = no zoom, 2 = twice as close).
    focus(target, { zoom = 1.6, duration = 700, ease = "Sine.easeInOut" } = {}) {
        const x = target.x;
        const y = target.displayHeight ? target.y - target.displayHeight / 2 : target.y;
        this.camera.pan(x, y, duration, ease, true);
        this.camera.zoomTo(RENDER_SCALE * zoom, duration, ease, true);
        return this.wait(duration);
    }

    resetCamera({ duration = 700, ease = "Sine.easeInOut" } = {}) {
        this.camera.pan(VIEW_WIDTH / 2, VIEW_HEIGHT / 2, duration, ease, true);
        this.camera.zoomTo(RENDER_SCALE, duration, ease, true);
        return this.wait(duration);
    }

    fadeOut(duration = 800) {
        return new Promise((resolve) => {
            this.camera.fadeOut(duration, 0, 0, 0);
            this.camera.once("camerafadeoutcomplete", resolve);
        });
    }

    fadeIn(duration = 800) {
        return new Promise((resolve) => {
            this.camera.fadeIn(duration, 0, 0, 0);
            this.camera.once("camerafadeincomplete", resolve);
        });
    }
}