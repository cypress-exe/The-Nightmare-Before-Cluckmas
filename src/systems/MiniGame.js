// Jelly Mama's mini-game, "Christmas Jellyfish vs Benny Boy": a whole web page of its own
// (public/assets/Christmas_Jellyfish_vs_Benny_Boy_Game.html), shown in a frame over the game, with
// a bar along the top to come back. The page is left exactly as it is; everything here is the glue.
//
//   await playMiniGame(scene);     // resolves when the player comes back (or the scene ends)
//
// While it's open:
//   - keys go to the mini-game (it has focus), so they don't walk Dad around or jump scenes
//   - Esc, or the button in the bar, closes it
//   - the arrow keys and space don't scroll its page (they move and shoot in it)
//   - the game's sounds keep playing even though the game's window has lost focus to the frame
const PAGE = "assets/Christmas_Jellyfish_vs_Benny_Boy_Game.html";
const SCROLL_KEYS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "];

export function playMiniGame(scene) {
    return new Promise((resolve) => {
        const host = document.getElementById("app") ?? document.body;
        const overlay = document.createElement("div");
        overlay.className = "minigame";
        overlay.innerHTML = `
            <div class="minigame-bar">
                <span class="minigame-title">Jelly Mama's Mini-game</span>
                <button class="minigame-back" type="button">&larr; Back to Jelly Mama <kbd>Esc</kbd></button>
            </div>
            <iframe class="minigame-frame" src="${PAGE}" title="Christmas Jellyfish vs Benny Boy"></iframe>`;
        const frame = overlay.querySelector("iframe");

        // Sounds normally pause when the window loses focus, and clicking into the frame does that
        const pauseOnBlur = scene.sound.pauseOnBlur;
        scene.sound.pauseOnBlur = false;

        let closed = false;
        const onKey = (event) => {
            if (event.key === "Escape") {
                event.preventDefault();
                close();
                return;
            }
            const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName ?? "");
            if (!typing && SCROLL_KEYS.includes(event.key)) event.preventDefault();
        };
        const close = () => {
            if (closed) return;
            closed = true;
            window.removeEventListener("keydown", onKey);
            frame.contentWindow?.removeEventListener("keydown", onKey);
            scene.events.off("shutdown", close);
            scene.sound.pauseOnBlur = pauseOnBlur;
            overlay.classList.remove("shown");
            setTimeout(() => overlay.remove(), 300);
            window.focus();
            resolve();
        };

        frame.addEventListener("load", () => {
            // Same site, so the frame's window can be listened to directly
            frame.contentWindow.addEventListener("keydown", onKey);
            frame.contentWindow.focus();
            // When a round starts (its menu overlay goes away), scroll the health bars and the whole
            // arena into view: the arrow keys can't scroll the page any more
            const doc = frame.contentDocument;
            doc.addEventListener("click", (event) => {
                if (!event.target.closest?.("button")) return;
                setTimeout(() => {
                    if (doc.getElementById("overlay")?.classList.contains("hidden")) {
                        doc.querySelector(".hud")?.scrollIntoView({ block: "start", behavior: "smooth" });
                    }
                }, 0);
            });
        });
        overlay.querySelector(".minigame-back").addEventListener("click", close);
        window.addEventListener("keydown", onKey);
        // A number-key jump (or anything else) ending the scene takes the mini-game with it
        scene.events.once("shutdown", close);

        host.appendChild(overlay);
        requestAnimationFrame(() => overlay.classList.add("shown"));
    });
}
