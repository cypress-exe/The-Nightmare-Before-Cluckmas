import * as Phaser from 'phaser';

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

        // Music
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