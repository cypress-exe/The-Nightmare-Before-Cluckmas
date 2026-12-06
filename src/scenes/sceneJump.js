// Number keys jump straight to a story scene (handy for testing and demos):
//   1  inside the house          3  the shed (placeholder card for now)
//   2  the invasion              4  Mum and Dad go into the portal

// The stand-in card for Scene 3, until its art exists
export const SCENE_3_CARD = {
    title: "Scene 3",
    subtitle: "The Shed:  coming soon (no it's not)",
    next: "PortalScene",
};

const STORY_SCENES = {
    1: ["InsideHouseScene"],
    2: ["OutsideHouseScene", { from: "invasion" }],
    3: ["TitleCardScene", SCENE_3_CARD],
    4: ["PortalScene"],
};

export function jumpToScene(game, number) {
    const target = STORY_SCENES[number];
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