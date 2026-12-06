import * as Phaser from 'phaser';
import { CHARACTERS } from './characters';

// Class to preload all the assets
// Remember you can load this assets in another scene if you need it
export class Preloader extends Phaser.Scene {
    constructor() {
        super({ key: "Preloader" });
    }

    preload() {
        // Load all the assets
        this.load.setPath("assets");

        // Scenes
        this.load.image("outside-house", "scenes/outside-house/outside-house.png");
        this.load.image("outside-house-lights", "scenes/outside-house/layers/tree-lights.png");
        this.load.image("inside-house", "scenes/inside-house/inside-house.png");
        this.load.image("shed-wall", "scenes/shed/layers/scene.png");
        this.load.image("shed-inside", "scenes/shed/layers/inside.png");
        this.load.image("shed-door", "scenes/shed/layers/door.png");
        this.load.image("lair-background", "scenes/the-lair/layers/background.png");
        this.load.image("lair-green-portal", "scenes/the-lair/layers/green-portal.png");
        this.load.image("lair-walls", "scenes/the-lair/layers/walls.png");

        // Portals and items
        this.load.image("sky-portal", "portals/sky-portal/sky-portal.png");
        this.load.image("jetpack-body", "items/activated-jetpack/parts/jetpack.png");
        this.load.image("jetpack-flames", "items/activated-jetpack/parts/flames.png");
        this.load.image("shovel", "items/shovel/shovel.png");
        this.load.image("safe-body", "items/safe/parts/body.png");
        this.load.image("safe-dial", "items/safe/parts/dial.png");
        this.load.image("pan", "items/pan/pan.png");

        // Characters: load each parts.json, then every part image it lists (as "<character>-<part>"),
        // plus the whole character in one image for the credits (as "<character>-portrait")
        for (const key of Object.keys(CHARACTERS)) {
            this.load.json(`${key}-parts`, `characters/${key}/parts.json`);
            this.load.image(`${key}-portrait`, `characters/${key}/${key}.png`);
        }
        this.load.on(Phaser.Loader.Events.FILE_COMPLETE, (key, type, data) => {
            if (type !== "json" || !key.endsWith("-parts")) return;
            const character = key.slice(0, -"-parts".length);
            for (const part of data.parts) {
                this.load.image(`${character}-${part.name}`, `characters/${character}/${part.file}`);
            }
        });

        // Music
        this.load.audio("town-and-title", "sounds/music/town_and_title_screen.mp3");
        this.load.audio("jellyfish-central", "sounds/music/jellyfish_central.mp3");
        this.load.audio("credits-music", "sounds/music/roll_credits.mp3");

        // Event to update the loading bar
        this.load.on("progress", (progress) => {
            console.log("Loading: " + Math.round(progress * 100) + "%");
        });
    }

    create() {
        // Wait for the web fonts (declared in style.css) to load, then go to the menu.
        // Text objects created before this would permanently render in the fallback font.
        Promise.all([
            document.fonts.load('16px "Special Elite"'),
            document.fonts.load('16px "Tapestry"'),
        ])
            .catch((err) => console.warn("Font loading failed, using fallback fonts:", err))
            .then(() => this.scene.start("MenuScene"));
    }
}