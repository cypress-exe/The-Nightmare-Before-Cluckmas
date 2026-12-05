import { Scene } from "phaser";
import { Dialogue } from "../systems/Dialogue";
import { setupCamera } from "../view";

// Overlay scene drawn on top of the story scenes. Holds UI that shouldn't move or zoom with the
// story scene's camera (the dialogue box). Story scenes get it with `await openUI(this)`.
export class UIScene extends Scene {
    dialogue = null;

    constructor() {
        super("UI");
    }

    init() {
        setupCamera(this);
    }

    create() {
        this.dialogue = new Dialogue(this);
    }
}

// Starts the UI overlay (if it isn't running yet), keeps it drawn on top of every other scene,
// and resolves with it once it's ready.
export function openUI(scene) {
    const ui = scene.scene.get("UI");
    if (ui.sys.isActive() && ui.dialogue) {
        scene.scene.bringToTop("UI");
        return Promise.resolve(ui);
    }
    return new Promise((resolve) => {
        ui.events.once("create", () => {
            scene.scene.bringToTop("UI");
            resolve(ui);
        });
        scene.scene.launch("UI");
    });
}

// Hides and stops the UI overlay (e.g. before the credits)
export function closeUI(scene) {
    const ui = scene.scene.get("UI");
    ui.dialogue?.hide();
    scene.scene.stop("UI");
}