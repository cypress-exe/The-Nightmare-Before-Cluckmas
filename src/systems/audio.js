// Every sound in the game: its file (in public/assets/sounds) and how loud it plays.
//
// The files are loudness-normalized by tools/normalize-audio.sh to about -16 LUFS each, so the
// volumes here are the mix, and nothing else: 1 plays a file as loud as it is, 0.5 is 6 dB under
// that. Roughly where things sit (LUFS): music -25, footsteps -32, everyday sounds (doors, beeps,
// the safe) -20 to -22, the big moments (portals, the jetpack, the rumble) -18.
// Tune a sound here rather than at the call; calls only scale it for a moment (a quieter fire while
// the camera looks around, a slightly random footstep).
//
//   preload:   loadSounds(this.load);
//   playSound(scene, "door-open");                     // one-shot at its mix volume
//   playSound(scene, "egg-crack", { volume: 0.5 });    // half of that
//   const hum = addLoop(scene, "mama-hum");            // looping, stopped when the scene shuts down
//   playSound(scene, "rumble", { scoped: true });      // cut off if the scene ends first
//   playMusic(scene, "town-and-title");                // the one music track (others stop)
//   stopMusic({ scene, fade: 800 });                   // or stopMusic() to cut it
//
// Every scene says what music it wants when it starts (playMusic or stopMusic), so nothing carries
// over by accident, however you get there (number keys included).
export const SOUNDS = {
    // Music
    "town-and-title": { file: "music/town_and_title_screen.mp3", volume: 0.35 },
    "jellyfish-central": { file: "music/jellyfish_central.mp3", volume: 0.35 },
    "minigame-music": { file: "music/yay_benny_boy_song.mp3", volume: 0.45 },   // over Jelly Mama's mini-game
    // The credits song, two versions. The long one (2:20) starts in Scene 9 and carries on into the
    // credits; the short one (1:55, one more repeat of the theme cut) is for credits that start cold
    // (the stupid death, or from the menu).
    "credits-music-long": { file: "music/roll_credits_long.mp3", volume: 0.45 },
    "credits-music": { file: "music/roll_credits.mp3", volume: 0.7 },   // on its own, so louder

    // Sound effects
    "short-kiss": { file: "sfx/short_kiss.mp3", volume: 0.5 },          // too short to normalize; as it was
    "door-open": { file: "sfx/door_opening.mp3", volume: 0.68 },
    "portal-enter-exit": { file: "sfx/portal_enter_and_exit.mp3", volume: 0.7 },
    "snow-step-1": { file: "sfx/snow_footstep1.mp3", volume: 0.09 },
    "snow-step-2": { file: "sfx/snow_footstep2.mp3", volume: 0.09 },
    "snow-step-3": { file: "sfx/snow_footstep3.mp3", volume: 0.09 },
    "digging": { file: "sfx/digging_short.mp3", volume: 0.75 },
    "snow-impact": { file: "sfx/jetpack_landing_in_snow.mp3", volume: 0.8 },
    "jetpack_fire": { file: "sfx/jetpack_fire.mp3", volume: 0.75 },
    "rumble": { file: "sfx/foreboding_rumble.mp3", volume: 0.8 },
    "safe-open": { file: "sfx/safe_opening.mp3", volume: 0.8 },     // its sub-bass thump is turned down in the file, so laptop speakers hear the clicks
    "egg-crack": { file: "sfx/egg_cracking.mp3", volume: 0.7 },
    "egg-frying": { file: "sfx/egg_frying.mp3", volume: 0.28 },
    "powering-down": { file: "sfx/device_powering_down.mp3", volume: 0.6 },
    "fire": { file: "sfx/campfire_crackling.mp3", volume: 0.6 },
    "torch-crackle": { file: "sfx/torch_fire_crackling.mp3", volume: 0.8 },  // this file is ~-30 LUFS (couldn't come all the way up)
    "ladder-creak": { file: "sfx/wood_creaking.mp3", volume: 0.25 },
    "mama-hum": { file: "sfx/jelly_mama_computer_humm.mp3", volume: 0.2 },
    "mama-beep-happy": { file: "sfx/mama_beep_happy.mp3", volume: 0.6 },
    "mama-beep-angry": { file: "sfx/mama_beep_angry.mp3", volume: 0.6 },
    "mama-beep-sad": { file: "sfx/mama_beep_sad.mp3", volume: 0.6 },
};

// Snow underfoot: pass to Character.walkTo or a PlayerController's footsteps, outdoors
export const FOOTSTEPS = ["snow-step-1", "snow-step-2", "snow-step-3"];

export function loadSounds(loader) {
    for (const [key, { file }] of Object.entries(SOUNDS)) loader.audio(key, `sounds/${file}`);
}

// A sound's mix volume, times `scale`
export function volumeOf(key, scale = 1) {
    return (SOUNDS[key]?.volume ?? 1) * scale;
}

// A one-shot at its mix volume (config.volume scales it). Does nothing if it didn't load.
// scoped: stopped if the scene shuts down before it's done (for long sounds tied to a moment).
export function playSound(scene, key, { volume = 1, scoped = false, ...config } = {}) {
    if (!scene.cache.audio.exists(key)) return false;
    if (!scoped) return scene.sound.play(key, { ...config, volume: volumeOf(key, volume) });
    const sound = scene.sound.add(key, { ...config, volume: volumeOf(key, volume) });
    const done = () => {
        scene.events.off("shutdown", done);
        sound.destroy();
    };
    sound.once("complete", done);
    scene.events.once("shutdown", done);
    sound.play();
    return true;
}

// A looping sound that plays until the scene shuts down (or you stop it). config.volume scales its
// mix volume; set it later with sound.setVolume(volumeOf(key, scale)). Null if it didn't load.
export function addLoop(scene, key, { volume = 1, play = true, ...config } = {}) {
    if (!scene.cache.audio.exists(key)) return null;
    const sound = scene.sound.add(key, { ...config, loop: true, volume: volumeOf(key, volume) });
    if (play) sound.play();
    scene.events.once("shutdown", () => sound.destroy());
    return sound;
}

// Sounds belong to the whole game, not a scene, so music carries on from scene to scene. Only one
// track plays at a time: starting another stops it, and starting the one that's already playing
// carries on with it (so coming back into a scene doesn't stack a second copy on top).
let music = null;

// The music that's playing, or null
export function currentMusic() {
    return music?.isPlaying ? music : null;
}

export function playMusic(scene, key, { loop = true, fadeIn = 0 } = {}) {
    if (music?.key === key && music.isPlaying) {
        // Already on. A fade-in cut short by a scene change would leave it quiet: finish it here.
        fadeMusic(scene, volumeOf(key), Math.max(fadeIn, 600));
        return music;
    }
    stopMusic();
    if (!scene.cache.audio.exists(key)) return null;
    music = scene.sound.add(key, { loop, volume: fadeIn ? 0 : volumeOf(key) });
    music.play();
    if (fadeIn) fadeMusic(scene, volumeOf(key), fadeIn);
    return music;
}

// Glides the music to `volume` (a tween on the scene, so it stops if the scene does)
export function fadeMusic(scene, volume, duration) {
    if (!music) return;
    scene.tweens.killTweensOf(music);
    if (Math.abs(music.volume - volume) < 0.001) return;
    scene.tweens.add({ targets: music, volume, duration });
}

// Stops the music: at once, or fading out over `fade` ms (cut off if the scene ends first)
export function stopMusic({ scene = null, fade = 0 } = {}) {
    if (!music) return;
    const sound = music;
    music = null;
    let stopped = false;
    const stop = () => {
        if (stopped) return;
        stopped = true;
        sound.stop();
        sound.destroy();
    };
    if (!scene || !fade) return stop();
    scene.tweens.killTweensOf(sound);
    scene.tweens.add({ targets: sound, volume: 0, duration: fade, onComplete: stop });
    scene.events.once("shutdown", stop);
}

// A looping sound coming from fixed points (torches): as loud as its mix volume right at one, and
// fading out with distance to the nearest, gone by `radius`. Call update(x, y) every frame with
// where the listener is.
export class PointLoop {
    constructor(scene, key, points, { radius = 250 } = {}) {
        this.points = points;
        this.radius = radius;
        this.level = 0;
        this.key = key;
        this.sound = addLoop(scene, key, { volume: 0 });
    }

    update(x, y) {
        if (!this.sound) return;
        let nearest = Infinity;
        for (const p of this.points) nearest = Math.min(nearest, Math.hypot(p.x - x, p.y - y));
        const t = Math.max(0, 1 - nearest / this.radius);
        // Eased in a little each frame, so stepping past a torch doesn't jump
        this.level += (t * t - this.level) * 0.1;
        this.sound.setVolume(volumeOf(this.key, this.level));
    }
}
