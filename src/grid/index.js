// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

const DIRS4 = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const DIRS8 = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

export class GridBoard {
  constructor(rows, cols, fill = null) {
    this.rows = Math.max(1, rows | 0);
    this.cols = Math.max(1, cols | 0);
    this._cells = new Array(this.rows * this.cols);
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        this._cells[r * this.cols + c] = typeof fill === 'function' ? fill(r, c) : fill;
      }
    }
  }

  inBounds(r, c) {
    return r >= 0 && r < this.rows && c >= 0 && c < this.cols;
  }

  get(r, c) {
    return this.inBounds(r, c) ? this._cells[r * this.cols + c] : undefined;
  }

  set(r, c, value) {
    if (!this.inBounds(r, c)) return false;
    this._cells[r * this.cols + c] = value;
    return true;
  }

  swap(r1, c1, r2, c2) {
    if (!this.inBounds(r1, c1) || !this.inBounds(r2, c2)) return false;
    const i1 = r1 * this.cols + c1;
    const i2 = r2 * this.cols + c2;
    const tmp = this._cells[i1];
    this._cells[i1] = this._cells[i2];
    this._cells[i2] = tmp;
    return true;
  }

  neighbors4(r, c) {
    const out = [];
    for (let i = 0; i < 4; i++) {
      const nr = r + DIRS4[i][0];
      const nc = c + DIRS4[i][1];
      if (this.inBounds(nr, nc)) out.push({ r: nr, c: nc, value: this._cells[nr * this.cols + nc] });
    }
    return out;
  }

  neighbors8(r, c) {
    const out = [];
    for (let i = 0; i < 8; i++) {
      const nr = r + DIRS8[i][0];
      const nc = c + DIRS8[i][1];
      if (this.inBounds(nr, nc)) out.push({ r: nr, c: nc, value: this._cells[nr * this.cols + nc] });
    }
    return out;
  }

  forEach(fn) {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        fn(this._cells[r * this.cols + c], r, c);
      }
    }
  }

  clone() {
    const next = new GridBoard(this.rows, this.cols);
    for (let i = 0; i < this._cells.length; i++) next._cells[i] = this._cells[i];
    return next;
  }

  findMatches(minLength = 3, eq = (a, b) => a !== null && a !== undefined && a === b) {
    const matched = new Set();
    // Horizontal runs
    for (let r = 0; r < this.rows; r++) {
      let run = 1;
      for (let c = 1; c <= this.cols; c++) {
        if (c < this.cols && eq(this.get(r, c), this.get(r, c - 1))) {
          run += 1;
        } else {
          if (run >= minLength) {
            for (let k = c - run; k < c; k++) matched.add(r * this.cols + k);
          }
          run = 1;
        }
      }
    }
    // Vertical runs
    for (let c = 0; c < this.cols; c++) {
      let run = 1;
      for (let r = 1; r <= this.rows; r++) {
        if (r < this.rows && eq(this.get(r, c), this.get(r - 1, c))) {
          run += 1;
        } else {
          if (run >= minLength) {
            for (let k = r - run; k < r; k++) matched.add(k * this.cols + c);
          }
          run = 1;
        }
      }
    }
    const coords = [];
    matched.forEach((idx) => {
      coords.push({ r: Math.floor(idx / this.cols), c: idx % this.cols });
    });
    return coords;
  }

  collapseGravity(isEmpty = (v) => v === null || v === undefined, spawn = null) {
    const moves = [];
    for (let c = 0; c < this.cols; c++) {
      let writeR = this.rows - 1;
      for (let r = this.rows - 1; r >= 0; r--) {
        const val = this.get(r, c);
        if (!isEmpty(val)) {
          if (writeR !== r) {
            this.set(writeR, c, val);
            this.set(r, c, null);
            moves.push({ fromR: r, toR: writeR, c, value: val });
          }
          writeR -= 1;
        }
      }
      for (let r = writeR; r >= 0; r--) {
        const created = typeof spawn === 'function' ? spawn(r, c) : null;
        this.set(r, c, created);
        if (typeof spawn === 'function') {
          moves.push({ fromR: -1, toR: r, c, value: created, spawned: true });
        }
      }
    }
    return moves;
  }

  cellToDesign(r, c, rect) {
    const cw = rect.width / this.cols;
    const ch = rect.height / this.rows;
    return {
      x: rect.x + c * cw + cw * 0.5,
      y: rect.y + r * ch + ch * 0.5,
      width: cw,
      height: ch,
    };
  }

  designToCell(x, y, rect) {
    if (x < rect.x || x >= rect.x + rect.width || y < rect.y || y >= rect.y + rect.height) {
      return null;
    }
    const c = Math.floor(((x - rect.x) / rect.width) * this.cols);
    const r = Math.floor(((y - rect.y) / rect.height) * this.rows);
    return this.inBounds(r, c) ? { r, c } : null;
  }
}
