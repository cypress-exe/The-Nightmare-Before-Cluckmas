import { Game } from "phaser";
import { Preloader } from "./preloader";
import { CreditsScene } from "./scenes/CreditsScene";
import { MenuScene } from "./scenes/MenuScene";
import { InsideHouseScene } from "./scenes/InsideHouseScene";
import { OutsideHouseScene } from "./scenes/OutsideHouseScene";
import { ShedScene } from "./scenes/ShedScene";
import { TitleCardScene } from "./scenes/TitleCardScene";
import { PortalScene } from "./scenes/PortalScene";
import { JellyfishCentralScene } from "./scenes/JellyfishCentralScene";
import { JellyMamaScene } from "./scenes/JellyMamaScene";
import { EndingScene } from "./scenes/EndingScene";
import { UIScene } from "./scenes/UIScene";
import { jumpToScene } from "./scenes/sceneJump";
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
        ShedScene,
        TitleCardScene,
        PortalScene,
        JellyfishCentralScene,
        JellyMamaScene,
        EndingScene,
        CreditsScene,
        UIScene, // keep last: it draws on top of the other scenes
    ]
};

const game = new Game(config);

// Press F anywhere to toggle true (browser) fullscreen. Esc also exits.
// Number keys jump to that story scene, Shift + number to its other version (see scenes/sceneJump.js).
// (event.code, not event.key, so Shift+9 is still 9 rather than "(".)
window.addEventListener("keydown", (event) => {
    const digit = /^Digit([0-9])$/.exec(event.code);
    if (event.key === "f" || event.key === "F") {
        game.scale.toggleFullscreen();
    } else if (digit && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey) {
        jumpToScene(game, Number(digit[1]), { shift: event.shiftKey });
    }
});