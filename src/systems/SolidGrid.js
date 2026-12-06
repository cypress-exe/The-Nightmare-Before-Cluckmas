// Which parts of a level are solid wall, as a grid of square cells. Used for collision (walking,
// landing, bumping your head) and for blocking light. No Phaser in here, so it can be unit-tested.
//
//   const grid = new SolidGrid(cells, cols, rows, cellSize);   // cells: 1 = solid, 0 = open
//   grid.isSolid(x, y);                     // world units; anything outside the grid is solid
//   grid.surfaceBelow(x, y, y + 50);        // the top of the first solid cell below, or null
//   grid.raycast(x, y, dx, dy, 300);        // how far a ray goes before it hits a wall
//
// Coordinates are world units with y pointing down; (0, 0) is the grid's top-left corner.
export class SolidGrid {
    constructor(cells, cols, rows, cellSize) {
        this.cells = cells;
        this.cols = cols;
        this.rows = rows;
        this.cellSize = cellSize;
    }

    get width() {
        return this.cols * this.cellSize;
    }

    get height() {
        return this.rows * this.cellSize;
    }

    // Cell coordinates
    solidCell(cx, cy) {
        if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) return true;
        return this.cells[cy * this.cols + cx] !== 0;
    }

    isSolid(x, y) {
        return this.solidCell(Math.floor(x / this.cellSize), Math.floor(y / this.cellSize));
    }

    // Scanning down from fromY to toY at column x: the y where solid ground starts, or null.
    // If fromY is already inside something solid, returns fromY.
    surfaceBelow(x, fromY, toY) {
        const size = this.cellSize;
        const cx = Math.floor(x / size);
        for (let cy = Math.floor(fromY / size); cy <= Math.floor(toY / size); cy++) {
            if (this.solidCell(cx, cy)) return Math.max(cy * size, fromY);
        }
        return null;
    }

    // Scanning up from fromY to toY (toY < fromY) at column x: the y where solid ceiling ends, or null.
    ceilingAbove(x, fromY, toY) {
        const size = this.cellSize;
        const cx = Math.floor(x / size);
        for (let cy = Math.floor(fromY / size); cy >= Math.floor(toY / size); cy--) {
            if (this.solidCell(cx, cy)) return Math.min((cy + 1) * size, fromY);
        }
        return null;
    }

    // Distance from (x, y) along the unit direction (dx, dy) to the first solid cell, or maxDist if
    // nothing is hit that close. Walks the grid one cell boundary at a time (a "DDA" raycast), so
    // it can't skip over thin walls.
    raycast(x, y, dx, dy, maxDist) {
        const size = this.cellSize;
        let cx = Math.floor(x / size);
        let cy = Math.floor(y / size);
        if (this.solidCell(cx, cy)) return 0;

        const stepX = dx > 0 ? 1 : -1;
        const stepY = dy > 0 ? 1 : -1;
        // Distance along the ray between vertical (x) and horizontal (y) cell boundaries
        const deltaX = dx !== 0 ? Math.abs(size / dx) : Infinity;
        const deltaY = dy !== 0 ? Math.abs(size / dy) : Infinity;
        // Distance along the ray to the first boundary of each kind
        let nextX = dx !== 0 ? ((dx > 0 ? (cx + 1) * size - x : x - cx * size) / Math.abs(dx)) : Infinity;
        let nextY = dy !== 0 ? ((dy > 0 ? (cy + 1) * size - y : y - cy * size) / Math.abs(dy)) : Infinity;

        for (;;) {
            let travelled;
            if (nextX < nextY) {
                travelled = nextX;
                nextX += deltaX;
                cx += stepX;
            } else {
                travelled = nextY;
                nextY += deltaY;
                cy += stepY;
            }
            if (travelled >= maxDist) return maxDist;
            if (this.solidCell(cx, cy)) return travelled;
        }
    }
}

// Builds a SolidGrid from a mask image (white = solid), e.g. a loaded solid.png.
// cellSize is in world units. Needs a browser (draws the image to a canvas to read its pixels).
export function solidGridFromImage(image, cellSize) {
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, image.width, image.height).data;
    const cells = new Uint8Array(image.width * image.height);
    for (let i = 0; i < cells.length; i++) {
        cells[i] = pixels[i * 4] > 127 ? 1 : 0;
    }
    return new SolidGrid(cells, image.width, image.height, cellSize);
}
