import { Game } from "phaser";
import { Preloader } from "./preloader";
import { CreditsScene } from "./scenes/CreditsScene";
import { HudScene } from "./scenes/HudScene";
import { MainScene } from "./scenes/MainScene";
import { MenuScene } from "./scenes/MenuScene";
import { SplashScene } from "./scenes/SplashScene";
import * as Phaser from 'phaser';

// More information about config: https://newdocs.phaser.io/docs/3.70.0/Phaser.Types.Core.GameConfig
const config = {
    type: Phaser.AUTO,
    parent: "phaser-container",
    width: 960,
    height: 540,
    backgroundColor: "#000000",
    pixelArt: false,
    scale: {
        // Scale the 960x540 game up to fill the browser window, keeping 16:9 (black bars if needed).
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
        SplashScene,
        MainScene,
        MenuScene,
        HudScene,
        CreditsScene
    ]
};

const game = new Game(config);

// Press F anywhere to toggle true (browser) fullscreen. Esc also exits.
window.addEventListener("keydown", (event) => {
    if (event.key === "f" || event.key === "F") {
        game.scale.toggleFullscreen();
    }
});