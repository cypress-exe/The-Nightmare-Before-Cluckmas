// Every scene lays itself out in this 960x540 "view".
// The canvas is RENDER_SCALE times bigger, so text and art are drawn with more detail
// instead of being stretched up by the browser.
export const VIEW_WIDTH = 960;
export const VIEW_HEIGHT = 540;
export const RENDER_SCALE = 2;

// Call at the start of every scene (in init): zooms the camera so the 960x540 view fills the canvas.
// The camera is also kept inside the view, so zooming in near an edge never shows past the backdrop.
// Note: pointer.x/y are canvas pixels now; use pointer.worldX/worldY for positions in the view.
export function setupCamera(scene) {
    scene.cameras.main
        .setBounds(0, 0, VIEW_WIDTH, VIEW_HEIGHT)
        .setZoom(RENDER_SCALE)
        .centerOn(VIEW_WIDTH / 2, VIEW_HEIGHT / 2);
}