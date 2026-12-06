import { GameObjects, Loader } from "phaser";
import { solidGridFromImage } from "./SolidGrid";

// Loads and draws scene art that's too big for one GPU texture (see TILED_SCENES in
// tools/export_paint.py): each layer comes as tiles, plus a solid.png walls mask.
//
//   preload() { loadTiledScene(this, "jc", "scenes/jellyfish-central"); }
//   create() {
//       const walls = addTiledLayer(this, "jc", "walls", LEVEL_SCALE).setDepth(5);
//       const grid = tiledSceneGrid(this, "jc", LEVEL_SCALE);
//   }
//
// Positions in tiles.json are full-size art pixels; `scale` turns them into world units.
export function loadTiledScene(scene, key, dir) {
    const manifestKey = `${key}-tiles`;
    const onFile = (fileKey, type, data) => {
        if (fileKey !== manifestKey) return;
        for (const layer of data.layers) {
            for (const tile of layer.tiles) {
                scene.load.image(`${key}-${tile.file}`, `${dir}/${tile.file}`);
            }
        }
    };
    scene.load.on(Loader.Events.FILE_COMPLETE, onFile);
    scene.load.once(Loader.Events.COMPLETE, () => scene.load.off(Loader.Events.FILE_COMPLETE, onFile));
    scene.load.json(manifestKey, `${dir}/tiles.json`);
    scene.load.image(`${key}-solid`, `${dir}/solid.png`);
}

function manifest(scene, key) {
    const data = scene.cache.json.get(`${key}-tiles`);
    if (!data) throw new Error(`Tiled scene "${key}" isn't loaded. Call loadTiledScene in preload().`);
    return data;
}

// One layer as a Container of its tiles (or a filled rectangle, for a flat-colour layer).
export function addTiledLayer(scene, key, layerName, scale) {
    const data = manifest(scene, key);
    const layer = data.layers.find((l) => l.name === layerName);
    if (!layer) throw new Error(`Tiled scene "${key}" has no layer "${layerName}"`);
    const container = scene.add.container(0, 0);
    if (layer.color) {
        const [x0, y0, x1, y1] = layer.bbox;
        container.add(new GameObjects.Rectangle(scene, x0 * scale, y0 * scale, (x1 - x0) * scale, (y1 - y0) * scale,
            parseInt(layer.color.slice(1), 16)).setOrigin(0));
    }
    for (const tile of layer.tiles) {
        container.add(new GameObjects.Image(scene, tile.x * scale, tile.y * scale, `${key}-${tile.file}`)
            .setOrigin(0)
            .setDisplaySize(tile.w * scale, tile.h * scale));
    }
    return container;
}

// The level's size in world units
export function tiledSceneSize(scene, key, scale) {
    const [w, h] = manifest(scene, key).size;
    return { width: w * scale, height: h * scale };
}

// The walls as a SolidGrid in world units
export function tiledSceneGrid(scene, key, scale) {
    const image = scene.textures.get(`${key}-solid`).getSourceImage();
    return solidGridFromImage(image, manifest(scene, key).cell * scale);
}
