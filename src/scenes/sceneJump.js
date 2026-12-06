// Number keys jump straight to a story scene (handy for testing and demos):
//   1  inside the house          3  the shed
//   2  the invasion              4  Mum and Dad go into the portal
//   5  Jellyfish Central         6  Jellyfish Central, standing by the portal (no tumble)
//   7  Jelly Mama (scene 7.1)    Shift+7  scene 7: the basement, just after the drop
//   8  scene 8: back through the green portal, having talked to Jelly Mama (heads for Ending 3)
//                          Shift+8  scene 8, having skipped Jelly Mama (heads for Ending 2)
//   9  the ending: Dad and Mum come home (Ending 3)
//                          Shift+9  the ending: Dad comes home alone (Ending 2)

const STORY_SCENES = {
    1: ["InsideHouseScene"],
    2: ["OutsideHouseScene", { from: "invasion" }],
    3: ["ShedScene"],
    4: ["PortalScene"],
    5: ["JellyfishCentralScene"],
    6: ["JellyfishCentralScene", { from: "hallway" }],
    7: ["JellyMamaScene"],
    8: ["JellyfishCentralScene", { from: "portal", metMama: true }],
    9: ["EndingScene", { ending: 3 }],
};

// Shift + number: another version of that scene
const OTHER_VERSIONS = {
    7: ["JellyfishCentralScene", { from: "basement" }],
    8: ["JellyfishCentralScene", { from: "portal", metMama: false }],
    9: ["EndingScene", { ending: 2 }],
};

export function jumpToScene(game, number, { shift = false } = {}) {
    const target = (shift && OTHER_VERSIONS[number]) || STORY_SCENES[number];
    // Nothing to jump to, or the art is still loading
    if (!target || game.scene.isActive("Preloader")) return false;

    // Drop whatever line is showing without finishing it, so the old scene's script stops there
    // instead of carrying on into the new scene
    const ui = game.scene.getScene("UI");
    ui.dialogue?.reset();
    ui.viewfinder?.setVisible(false);

    for (const scene of game.scene.getScenes(true)) {
        if (scene.scene.key !== "UI") game.scene.stop(scene.scene.key);
    }
    game.scene.start(...target);
    return true;
}