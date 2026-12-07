import { Scene } from "phaser";
import { COLORS, HEX, textStyle, titleStyle } from "../fonts";
import { VIEW_WIDTH, VIEW_HEIGHT, setupCamera } from "../view";
import { CHARACTERS, VOICES } from "../characters";
import { addSnow } from "../systems/snow";
import { currentMusic, fadeMusic, playMusic, stopMusic, volumeOf } from "../systems/audio";

// The cast, in order of appearance. Portraits are each character's full art (loaded as "<key>-portrait"),
// drawn at about the size they are in the game, or just the `layers` listed (parts, as "<key>-<part>")
// when the full art has too much in it. `voice` is someone with no art.
const CAST = [
    { key: "dad", height: 96 },
    { key: "mum", height: 80 },
    { key: "joe", height: 52 },
    { key: "jane", height: 40 },
    { voice: "photographer", name: "The Photographer", note: "Not pictured. Hope he's okay." },
    { key: "drone", height: 58, count: 3, name: "The Jellyfish Drones" },
    { key: "papa", height: 96 },
    // Her full art has every mood's face at once, so: one face. And not flipped (her panel has writing on it).
    { key: "mama", height: 96, flip: false, layers: ["frame", "text-panel", "screen", "face-sympathetic"] },
];

const CREATORS = [
    {
        name: "Thomas Crutcher",
        role: "DevOps · Music",
        about: "Orchestrated game deployment on GoDaddy domain and DigitalOcean server. Also programmed final polish and sound integrations.",
    },
    {
        name: "Caleigh Catanese",
        role: "Art",
        about: "Used MS Paint to draw every character, sprite, and background by hand.",
    },
    {
        name: "Dirk Thayer",
        role: "Programming",
        about: "Orchestrated JavaScript development with Phaser 3 and Vite, writing core game code and managing animation development.",
    },
    {
        name: "Dylan Lavante",
        role: "Story · Music",
        about: "Wrote character dialog, created music, and found sound effects & other music.",
    },
];

// The remarks, spread through the credits (see build())
const REMARKS = [
    "Thank you for playing. We enjoyed making this game; we hope you enjoyed this game as well...",
    "Why is the music still playing?...",
    "Still playing? Dylan, why did you make this so long?",
    "I hope you have a merry Christmas",
    "I have ran out of things to say.",
];

// How fast the credits should roll (view pixels per second). The real speed is fitted so the last line
// reaches the middle of the screen as the song ends; credits are repeated until that's near this pace.
const TARGET_SPEED = 55;
// The "Created by" section rolls slower than that (this fraction of the speed), so it's easy to read.
// RAMP is how many pixels it takes to slow down and speed up again.
const CREATORS_SLOWDOWN = 0.6;
const RAMP = 90;
const SONG_SECONDS = 115;           // fallback, if the song's length can't be read
const LAND_BEFORE_END = 5;          // seconds before the song ends that the last line lands
const MIN_SONG_LEFT = 60;           // seconds: less than this left of Scene 9's song, start the short one instead
const MIN_REPEATS = 1;              // the credits always start over at least once (that's the joke)
const MAX_REPEATS = 6;

// The credits roll for the whole credits song: the cast, the creators, where we're from and where the
// music came from, then the remarks. If the song's still going, the credits literally start again.
//
//   this.scene.start("CreditsScene", { ending: 3 });   // ends on "End of ending 3/3"
export class CreditsScene extends Scene {
    constructor() {
        super("CreditsScene");
    }

    // data.ending: which ending the player reached (1 = the stupid death, 2 = without Mum,
    // 3 = with Mum), or undefined when opened from the menu. Shown as "(End of ending N/3)".
    init(data) {
        setupCamera(this);
        this.ending = data?.ending ?? null;
        this.finished = false;
        this.leaving = false;
        this.cameras.main.fadeIn(1000, 0, 0, 0);
    }

    create() {
        this.cameras.main.setBackgroundColor(HEX.ink);
        addSnow(this);

        // The long version of the song is already going if Scene 9 started it: carry on with it (turned
        // up, now it's all there is), and roll the credits over what's left of it. Otherwise (the
        // stupid death, or from the menu) the short version, from the top. Not looped: the credits
        // keep rolling only while the song does.
        const playing = currentMusic();
        if (playing?.key === "credits-music-long" && playing.duration - playing.seek > MIN_SONG_LEFT) {
            this.music = playing;
            fadeMusic(this, volumeOf("credits-music"), 2000);
        } else {
            this.music = playMusic(this, "credits-music", { loop: false, fadeIn: 2000 });
        }
        this.song_start = this.music.isPlaying ? this.music.seek : 0;
        // Sounds belong to the whole game, not the scene, so stop it ourselves when leaving
        this.events.once("shutdown", () => stopMusic());
        const song = this.music.duration > 0 ? this.music.duration : SONG_SECONDS;
        const seconds = song - this.song_start - LAND_BEFORE_END;

        // Build the column with as many repeats as it takes to roll at about the target pace
        const start_y = VIEW_HEIGHT + 20;
        let best = null;
        for (let repeats = MIN_REPEATS; repeats <= MAX_REPEATS; repeats++) {
            const column = this.build(repeats);
            const timeline = makeTimeline(start_y, column, seconds);
            if (!best || Math.abs(timeline.speed - TARGET_SPEED) < Math.abs(best.timeline.speed - TARGET_SPEED)) {
                best?.column.container.destroy();
                best = { column, timeline };
            } else {
                column.container.destroy();
            }
        }
        this.credits = best.column.container.setY(start_y);
        this.start_y = start_y;
        this.elapsed = 0;
        this.scroll_end_y = best.column.end_y;
        this.timeline = best.timeline;
        this.speed = best.timeline.speed;

        this.addEdges();
        this.prompt = this.add.text(VIEW_WIDTH / 2, VIEW_HEIGHT - 12, "Click to skip",
            textStyle(16, { color: COLORS.mist, strokeThickness: 3 })).setOrigin(0.5, 1).setAlpha(0);
        this.time.delayedCall(1500, () => {
            this.tweens.add({ targets: this.prompt, alpha: 0.6, duration: 600 });
            this.input.once("pointerdown", () => this.restart());
        });
    }

    // One tall column: credits, the first two remarks, then the credits again `repeats` times with the
    // third remark halfway through, and the last two remarks at the end. Returns the container and
    // where it stops (the last line in the middle of the screen).
    build(repeats) {
        const container = this.add.container(VIEW_WIDTH / 2, 0);
        const column = { container, y: 0, slow: [] };

        this.addTitle(column);
        this.addCast(column);
        this.addCreators(column);
        this.addRemark(column, REMARKS[0]);
        this.addRemark(column, REMARKS[1]);
        for (let i = 0; i < repeats; i++) {
            if (i === Math.ceil(repeats / 2)) this.addRemark(column, REMARKS[2]);
            column.y += VIEW_HEIGHT * 0.3;
            this.addTitle(column, i + 1);
            if (i % 2 === 1) this.addCast(column);
            this.addCreators(column);
        }
        if (repeats < 2) this.addRemark(column, REMARKS[2]);
        this.addRemark(column, REMARKS[3]);
        const last = this.addRemark(column, REMARKS[4]);
        let bottom = last.y + last.height;
        if (this.ending) {
            column.y = bottom + 60;
            const tag = this.line(column, `(End of ending ${this.ending}/3)`, textStyle(20, { color: COLORS.mist }), 0);
            bottom = tag.y + tag.height;
        }
        // Stops with the last remark (and the ending tag) in the middle of the screen
        return { container, slow: column.slow, end_y: Math.round(VIEW_HEIGHT / 2 - (last.y + bottom) / 2) };
    }

    // `again`: how many times the credits have already rolled, so a repeat doesn't look like a mistake
    addTitle(column, again = 0) {
        this.line(column, "The Nightmare\nBefore Cluckmas", titleStyle(56, { align: "center" }), again ? 10 : 90);
        if (again) {
            const label = again === 1 ? "(again)" : `(again${", again".repeat(again - 1)})`;
            this.line(column, label, titleStyle(30, { color: COLORS.mist }), 80);
        }
    }

    addCast(column) {
        this.heading(column, "Starring");
        CAST.forEach((member, i) => {
            const info = member.voice ? VOICES[member.voice] : CHARACTERS[member.key];
            const name = member.name ?? info.name;
            // Alternate sides: the portrait on one side of the middle, the name on the other
            const side = i % 2 === 0 ? -1 : 1;
            const height = member.height ?? 0;
            const row_height = Math.max(height, 56);
            const middle_y = column.y + row_height / 2;
            if (member.key) {
                const count = member.count ?? 1;
                for (let k = 0; k < count; k++) {
                    const image = this.add.image(0, column.y + row_height, portraitTexture(this, member)).setOrigin(0.5, 1);
                    image.setScale(height / image.height);
                    const spacing = image.displayWidth * 0.9;
                    image.x = side * (30 + image.displayWidth / 2 + k * spacing);
                    if (side > 0 && member.flip !== false) image.setFlipX(true);     // face the name
                    column.container.add(image);
                }
            }
            // No portrait: the name in the middle
            const label = member.key
                ? this.add.text(-side * 24, middle_y, name, textStyle(30, { color: info.color })).setOrigin(side < 0 ? 0 : 1, 0.5)
                : this.add.text(0, middle_y, name, textStyle(30, { color: info.color })).setOrigin(0.5, member.note ? 1 : 0.5);
            column.container.add(label);
            if (member.note) {
                const note = this.add.text(label.x, middle_y + 4, member.note, textStyle(16, { color: COLORS.mist }))
                    .setOrigin(label.originX, 0);
                column.container.add(note);
            }
            column.y += row_height + 34;
        });
        column.y += 70;
    }

    addCreators(column) {
        const top = column.y;
        this.heading(column, "Created by");
        for (const creator of CREATORS) {
            this.line(column, creator.name, titleStyle(40), 4);
            this.line(column, creator.role.toUpperCase(), textStyle(16, { color: COLORS.gold, letterSpacing: 3 }), 10);
            this.line(column, creator.about, textStyle(19, { color: COLORS.mist, align: "center", wordWrap: { width: 600 } }), 46);
        }
        column.slow.push([top, column.y]);    // rolls slower while this is on screen
        column.y += 30;
        // this.heading(column, "From");
        // this.line(column, "The University of Nebraska at Kearney", textStyle(28), 80);
        this.heading(column, "Music");
        this.line(column, "Pixabay  ·  YouTube  ·  SONNISS", textStyle(28), 8);
        this.line(column, "All royalty free", textStyle(18, { color: COLORS.mist }), 120);
    }

    // A remark gets the screen to itself
    addRemark(column, text) {
        column.y += VIEW_HEIGHT * 0.25;
        const remark = this.line(column, text, textStyle(26, { align: "center", wordWrap: { width: 780 } }), 0);
        column.y += VIEW_HEIGHT * 0.3;
        return remark;
    }

    heading(column, text) {
        this.line(column, text.toUpperCase(), textStyle(18, { color: COLORS.gold, letterSpacing: 4 }), 22);
    }

    line(column, text, style, gap_after) {
        const object = this.add.text(0, column.y, text, style).setOrigin(0.5, 0);
        column.container.add(object);
        column.y += object.height + gap_after;
        return object;
    }

    // Fade the credits out at the top and bottom of the screen, with a solid strip for the prompt
    addEdges() {
        const fade_height = 90;
        const prompt_strip = 40;
        const edges = this.add.graphics();
        edges.fillGradientStyle(HEX.ink, HEX.ink, HEX.ink, HEX.ink, 1, 1, 0, 0);
        edges.fillRect(0, 0, VIEW_WIDTH, fade_height);
        edges.fillGradientStyle(HEX.ink, HEX.ink, HEX.ink, HEX.ink, 0, 0, 1, 1);
        edges.fillRect(0, VIEW_HEIGHT - prompt_strip - fade_height, VIEW_WIDTH, fade_height);
        edges.fillStyle(HEX.ink, 1);
        edges.fillRect(0, VIEW_HEIGHT - prompt_strip, VIEW_WIDTH, prompt_strip);
    }

    restart() {
        if (this.leaving) return;
        this.leaving = true;
        this.tweens.add({ targets: this.music, volume: 0, duration: 800 });
        this.cameras.main.fadeOut(800, 0, 0, 0);
        this.cameras.main.once("camerafadeoutcomplete", () => this.scene.start("MenuScene"));
    }

    update(time, delta) {
        if (this.finished) return;
        // Kept in step with the song (or the clock, if the song isn't playing)
        this.elapsed = this.music.isPlaying ? this.music.seek - this.song_start : this.elapsed + delta / 1000;
        this.credits.y = this.start_y - this.timeline.distanceAt(this.elapsed);
        if (this.credits.y <= this.scroll_end_y) {
            this.credits.y = this.scroll_end_y;
            this.finished = true;
            this.prompt.setText("Click to play again");
            this.tweens.add({ targets: this.prompt, alpha: 1, duration: 600 });
        }
    }
}

// The texture for a cast member's portrait: their full art, or their listed layers stacked into one
// image (all of a character's parts are the size of the whole art, so they line up)
function portraitTexture(scene, member) {
    if (!member.layers) return `${member.key}-portrait`;
    const key = `${member.key}-credits-portrait`;
    if (!scene.textures.exists(key)) {
        const images = member.layers.map((layer) => scene.textures.get(`${member.key}-${layer}`).getSourceImage());
        const texture = scene.textures.createCanvas(key, images[0].width, images[0].height);
        for (const image of images) texture.getContext().drawImage(image, 0, 0);
        texture.refresh();
    }
    return key;
}

// How far the credits have scrolled after a given time, when they roll at `speed` except while a slow
// section (column.slow: [top, bottom] in the column) is in the middle of the screen. `speed` is fitted
// so the whole distance takes `seconds`.
function makeTimeline(start_y, column, seconds) {
    const distance = Math.max(1, Math.ceil(start_y - column.end_y));
    // cost[d]: time to scroll the first d pixels, in units of 1/speed
    const cost = new Float64Array(distance + 1);
    for (let d = 0; d < distance; d++) {
        const middle = d - start_y + VIEW_HEIGHT / 2;     // the column's y in the middle of the screen
        let slowness = 0;
        for (const [top, bottom] of column.slow) {
            const a = top - VIEW_HEIGHT * 0.15, b = bottom + VIEW_HEIGHT * 0.1;
            slowness = Math.max(slowness, Math.min(1, Math.max(0, Math.min(middle - (a - RAMP), b + RAMP - middle) / RAMP)));
        }
        cost[d + 1] = cost[d] + 1 / (1 - (1 - CREATORS_SLOWDOWN) * slowness);
    }
    const speed = cost[distance] / seconds;
    return {
        speed,
        distanceAt(time) {
            const target = time * speed;
            if (target >= cost[distance]) return distance;
            let lo = 0, hi = distance;
            while (hi - lo > 1) {
                const mid = (lo + hi) >> 1;
                if (cost[mid] <= target) lo = mid; else hi = mid;
            }
            return lo + (target - cost[lo]) / (cost[hi] - cost[lo]);
        },
    };
}