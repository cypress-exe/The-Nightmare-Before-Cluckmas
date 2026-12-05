import { Scene } from "phaser";
import { COLORS, HEX, textStyle } from "../fonts";

// The HUD scene is the scene that shows the points and the remaining time.
export class HudScene extends Scene {

    remaining_time = 0;

    remaining_time_text;
    points_text;

    constructor() {
        super("HudScene");
    }

    init(data) {
        this.cameras.main.fadeIn(1000, 0, 0, 0);
        this.remaining_time = data.remaining_time;
    }

    create() {
        // Translucent bar behind the HUD so it stays readable over the scenery
        this.add.rectangle(0, 0, this.scale.width, 44, HEX.ink)
            .setAlpha(0.55)
            .setOrigin(0, 0);

        this.points_text = this.add.text(14, 8, "POINTS: 0000", textStyle(24));
        this.remaining_time_text = this.add.text(this.scale.width - 14, 8, `TIME: ${this.remaining_time}s`, textStyle(24))
            .setOrigin(1, 0);
    }

    update_points(points) {
        // Pad the number, not the minus sign (otherwise -10 shows as "0-10")
        const sign = points < 0 ? "-" : "";
        this.points_text.setText(`POINTS: ${sign}${Math.abs(points).toString().padStart(4, "0")}`);
    }

    update_timeout(timeout) {
        this.remaining_time_text.setText(`TIME: ${timeout.toString().padStart(2, "0")}s`);
        // Turn red for the last few seconds
        this.remaining_time_text.setColor(timeout <= 5 ? COLORS.ember : COLORS.bone);
    }
}