import { Game } from "phaser";
import { Preloader } from "./preloader";
import { CreditsScene } from "./scenes/CreditsScene";
import { MenuScene } from "./scenes/MenuScene";
import { InsideHouseScene } from "./scenes/InsideHouseScene";
import { OutsideHouseScene } from "./scenes/OutsideHouseScene";
import { UIScene } from "./scenes/UIScene";
import { VIEW_WIDTH, VIEW_HEIGHT, RENDER_SCALE } from "./view";
import * as Phaser from 'phaser';

// More information about config: https://newdocs.phaser.io/docs/3.70.0/Phaser.Types.Core.GameConfig
const config = {
    type: Phaser.AUTO,
    parent: "phaser-container",
    // Canvas size: the 960x540 view rendered at 2x (see view.js)
    width: VIEW_WIDTH * RENDER_SCALE,
    height: VIEW_HEIGHT * RENDER_SCALE,
    backgroundColor: "#000000",
    pixelArt: false,
    scale: {
        // Scale the canvas to fill the browser window, keeping 16:9 (black bars if needed).
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        fullscreenTarget: "app",
    },
    physics: {
        default: "arcade",
        arcade: {
            gravity: { y: 0 }
        }
    },
    scene: [
        Preloader,
        MenuScene,
        InsideHouseScene,
        OutsideHouseScene,
        CreditsScene,
        UIScene, // keep last: it draws on top of the other scenes
    ]
};

const game = new Game(config);

// Press F anywhere to toggle true (browser) fullscreen. Esc also exits.
window.addEventListener("keydown", (event) => {
    if (event.key === "f" || event.key === "F") {
        game.scale.toggleFullscreen();
    }
});