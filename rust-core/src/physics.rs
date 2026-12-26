//! Rotating rigid-body destruction physics for the wizard sandbox (phase 1).
//!
//! This mirrors the main game's JS model as reported by the artifact inspection:
//! GRAV 16.5, fixed 1/60 step (max 3 substeps), quaternion rotation integration,
//! a support graph with a fall delay, and static/active/sleep states. Two
//! things are added on top of the pilot (which had no rotation): true quaternion
//! rotation with torque from off-centre contacts, and the game's
//! support-collapse semantics. One deliberate deviation from the game: pair
//! collisions use world-AABB least-penetration (pilot-style) instead of the
//! game's sphere approx (radius * 0.72), because stacked blocks' spheres
//! overlap at rest and a sphere model blows the stack apart. The 0.72 sphere
//! radius is kept as a helper for the integration, not used in the solver.
//!
//! Results are pinned to stored f64 baselines (docs/regression.test.js), so do
//! not reorder arithmetic here: a different last bit changes how a house falls.

use crate::near::{Near, Shape};
use crate::terrain::Land;

pub const GRAV: f64 = 16.5;
pub const DT: f64 = 1.0 / 60.0;
pub const MAX_SUBSTEPS: usize = 3;
pub const MAX_DT: f64 = 0.05;
pub const RESTITUTION: f64 = 0.2;
pub const BLOCK_RESTITUTION: f64 = 0.1;
pub const BOUNCE_MIN_SPEED: f64 = 1.0;
pub const GROUND_FRICTION: f64 = 6.0;
pub const ANG_DAMP: f64 = 0.2;
pub const SPHERE_K: f64 = 0.72;
pub const POS_SLOP: f64 = 0.001;
pub const POS_CORRECTION: f64 = 0.8;
pub const ITERATIONS: usize = 4;
pub const SLEEP_LIN: f64 = 0.08;
pub const SLEEP_ANG: f64 = 0.35;
pub const SLEEP_TIME: f64 = 0.5;
pub const FALL_DELAY: f64 = 0.12;
pub const SUPPORT_GAP: f64 = 0.06;
pub const WAKE_SPEED: f64 = 0.5;

pub const ST_STATIC: u32 = 0;
pub const ST_ACTIVE: u32 = 1;
pub const ST_SLEEP: u32 = 2;

pub(crate) fn abs(v: f64) -> f64 {
    if v < 0.0 {
        -v
    } else {
        v
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Block {
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub qw: f64,
    pub qx: f64,
    pub qy: f64,
    pub qz: f64,
    pub vx: f64,
    pub vy: f64,
    pub vz: f64,
    pub wx: f64,
    pub wy: f64,
    pub wz: f64,
    pub hx: f64,
    pub hy: f64,
    pub hz: f64,
    pub state: u32,
    pub fall_timer: f64,
    pub sleep_timer: f64,
    pub home_x: f64,
    pub home_y: f64,
    pub home_z: f64,
    pub home_qw: f64,
    pub home_qx: f64,
    pub home_qy: f64,
    pub home_qz: f64,
}

impl Block {
    fn at(x: f64, y: f64, z: f64, hx: f64, hy: f64, hz: f64) -> Self {
        Block {
            x,
            y,
            z,
            qw: 1.0,
            qx: 0.0,
            qy: 0.0,
            qz: 0.0,
            vx: 0.0,
            vy: 0.0,
            vz: 0.0,
            wx: 0.0,
            wy: 0.0,
            wz: 0.0,
            hx,
            hy,
            hz,
            state: ST_STATIC,
            fall_timer: 0.0,
            sleep_timer: 0.0,
            home_x: x,
            home_y: y,
            home_z: z,
            home_qw: 1.0,
            home_qx: 0.0,
            home_qy: 0.0,
            home_qz: 0.0,
        }
    }
    /// Sphere-approx collision radius, same 0.72 factor as the game.
    fn radius(&self) -> f64 {
        SPHERE_K * (self.hx * self.hx + self.hy * self.hy + self.hz * self.hz).sqrt()
    }
    /// Body-frame inertia diagonal for unit mass, and its inverse.
    pub(crate) fn inv_inertia(&self) -> (f64, f64, f64) {
        (
            12.0 / (self.hy * self.hy + self.hz * self.hz),
            12.0 / (self.hx * self.hx + self.hz * self.hz),
            12.0 / (self.hx * self.hx + self.hy * self.hy),
        )
    }
}

/// Rotation matrix rows of a unit quaternion.
pub(crate) type Rows = (f64, f64, f64, f64, f64, f64, f64, f64, f64);
pub(crate) fn quat_rows(qw: f64, qx: f64, qy: f64, qz: f64) -> Rows {
    let r00 = 1.0 - 2.0 * (qy * qy + qz * qz);
    let r01 = 2.0 * (qx * qy - qz * qw);
    let r02 = 2.0 * (qx * qz + qy * qw);
    let r10 = 2.0 * (qx * qy + qz * qw);
    let r11 = 1.0 - 2.0 * (qx * qx + qz * qz);
    let r12 = 2.0 * (qy * qz - qx * qw);
    let r20 = 2.0 * (qx * qz - qy * qw);
    let r21 = 2.0 * (qy * qz + qx * qw);
    let r22 = 1.0 - 2.0 * (qx * qx + qy * qy);
    (r00, r01, r02, r10, r11, r12, r20, r21, r22)
}

/// v' = R v
fn rotate(r: &Rows, vx: f64, vy: f64, vz: f64) -> (f64, f64, f64) {
    let (r00, r01, r02, r10, r11, r12, r20, r21, r22) = *r;
    (
        r00 * vx + r01 * vy + r02 * vz,
        r10 * vx + r11 * vy + r12 * vz,
        r20 * vx + r21 * vy + r22 * vz,
    )
}

/// v' = R^T v
fn rotate_t(r: &Rows, vx: f64, vy: f64, vz: f64) -> (f64, f64, f64) {
    let (r00, r01, r02, r10, r11, r12, r20, r21, r22) = *r;
    (
        r00 * vx + r10 * vy + r20 * vz,
        r01 * vx + r11 * vy + r21 * vz,
        r02 * vx + r12 * vy + r22 * vz,
    )
}

/// Apply the inverse inertia tensor (world frame) to a vector.
fn inv_inertia_apply(s: &Shape, vx: f64, vy: f64, vz: f64) -> (f64, f64, f64) {
    let (ix, iy, iz) = s.inv_inertia;
    let (bx, by, bz) = rotate_t(&s.rows, vx, vy, vz);
    rotate(&s.rows, bx * ix, by * iy, bz * iz)
}

/// Axis-aligned half extents of the rotated box.
pub(crate) fn aabb_half(r: &Rows, b: &Block) -> (f64, f64, f64) {
    let (r00, r01, r02, r10, r11, r12, r20, r21, r22) = *r;
    (
        abs(r00) * b.hx + abs(r01) * b.hy + abs(r02) * b.hz,
        abs(r10) * b.hx + abs(r11) * b.hy + abs(r12) * b.hz,
        abs(r20) * b.hx + abs(r21) * b.hy + abs(r22) * b.hz,
    )
}

/// Lowest corners of the rotated box: the minimum corner height, and the
/// average offset of all corners within 0.01 of it. A flat block rests on
/// four corners, whose average is centred under the block, so a resting
/// block gets no spurious torque; a tilted block rests on one corner and
/// gets the correct rocking torque. Iteration order is fixed.
pub(crate) fn lowest_corners(r: &Rows, b: &Block) -> (f64, f64, f64, f64) {
    let mut corners = [(0.0, 0.0, 0.0); 8];
    let mut min_y = f64::INFINITY;
    let mut k = 0;
    let mut sx = -1.0;
    while sx <= 1.0 {
        let mut sy = -1.0;
        while sy <= 1.0 {
            let mut sz = -1.0;
            while sz <= 1.0 {
                let c = rotate(r, sx * b.hx, sy * b.hy, sz * b.hz);
                corners[k] = c;
                if c.1 < min_y {
                    min_y = c.1;
                }
                k += 1;
                sz += 2.0;
            }
            sy += 2.0;
        }
        sx += 2.0;
    }
    let mut sx_sum = 0.0;
    let mut sy_sum = 0.0;
    let mut sz_sum = 0.0;
    let mut count = 0.0;
    for c in corners {
        if c.1 <= min_y + 0.01 {
            sx_sum += c.0;
            sy_sum += c.1;
            sz_sum += c.2;
            count += 1.0;
        }
    }
    (min_y, sx_sum / count, sy_sum / count, sz_sum / count)
}

/// Closest point on the (rotated) box to a world point. Used for the contact
/// point of a pair collision, so off-centre contacts produce torque.
fn closest_point_on_box(b: &Block, r: &Rows, px: f64, py: f64, pz: f64) -> (f64, f64, f64) {
    let (lx, ly, lz) = rotate_t(r, px - b.x, py - b.y, pz - b.z);
    let mut cx = lx;
    if cx > b.hx {
        cx = b.hx;
    }
    if cx < -b.hx {
        cx = -b.hx;
    }
    let mut cy = ly;
    if cy > b.hy {
        cy = b.hy;
    }
    if cy < -b.hy {
        cy = -b.hy;
    }
    let mut cz = lz;
    if cz > b.hz {
        cz = b.hz;
    }
    if cz < -b.hz {
        cz = -b.hz;
    }
    let (wx, wy, wz) = rotate(r, cx, cy, cz);
    (b.x + wx, b.y + wy, b.z + wz)
}

fn cross(ax: f64, ay: f64, az: f64, bx: f64, by: f64, bz: f64) -> (f64, f64, f64) {
    (ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx)
}

#[derive(Clone, Debug)]
pub struct World {
    pub blocks: Vec<Block>,
    /// Dug ground. While it is empty the ground is the plane y = 0 and every result is what it was before.
    pub land: Land,
    /// Which pairs can touch. Rebuilt from `blocks` whenever it is out of date, so blocks may be edited freely between steps.
    pub(crate) near: Near,
    /// Scratch for `support`
    held: Vec<bool>,
    /// Tests only: solve with the old loop over all pairs instead.
    #[cfg(test)]
    pub all_pairs: bool,
}

impl World {
    pub fn new() -> Self {
        let mut w = World { blocks: Vec::new(), land: Land::default(), near: Near::default(), held: Vec::new(), #[cfg(test)] all_pairs: false };
        w.layout(1);
        w
    }

    pub fn reset(&mut self) {
        for b in self.blocks.iter_mut() {
            b.x = b.home_x;
            b.y = b.home_y;
            b.z = b.home_z;
            b.qw = b.home_qw;
            b.qx = b.home_qx;
            b.qy = b.home_qy;
            b.qz = b.home_qz;
            b.vx = 0.0;
            b.vy = 0.0;
            b.vz = 0.0;
            b.wx = 0.0;
            b.wy = 0.0;
            b.wz = 0.0;
            b.state = ST_STATIC;
            b.fall_timer = 0.0;
            b.sleep_timer = 0.0;
        }
    }

    fn add(&mut self, x: f64, y: f64, z: f64, hx: f64, hy: f64, hz: f64) {
        self.blocks.push(Block::at(x, y, z, hx, hy, hz));
    }

    pub fn layout(&mut self, kind: u32) {
        self.blocks.clear();
        match kind {
            0 => {
                // Pilot baseline: 12 blocks stacked on the ground.
                for i in 0..12 {
                    self.add(0.0, 0.25 + 0.5 * (i as f64), 0.0, 0.5, 0.25, 0.5);
                }
            }
            2 => {
                // Game-scale flat field: 21 x 21 = 441 blocks.
                for row in 0..21 {
                    for col in 0..21 {
                        self.add(
                            ((col as f64) - 10.0) * 1.05,
                            0.25,
                            ((row as f64) - 10.0) * 1.05,
                            0.5,
                            0.25,
                            0.5,
                        );
                    }
                }
            }
            _ => {
                // House + tower: 110 blocks.
                // Walls: 6 wide (x -3..2) x 4 deep (z -2..1), 4 layers, door gap at (0, +1) layers 0-1.
                for layer in 0..4 {
                    let y = 0.25 + 0.5 * (layer as f64);
                    for x in -3..=2 {
                        self.add(x as f64, y, -2.0, 0.5, 0.25, 0.5);
                        if !(layer < 2 && x == 0) {
                            self.add(x as f64, y, 1.0, 0.5, 0.25, 0.5);
                        }
                    }
                    for z in -1..=0 {
                        self.add(-3.0, y, z as f64, 0.5, 0.25, 0.5);
                        self.add(2.0, y, z as f64, 0.5, 0.25, 0.5);
                    }
                }
                // Roof slab, layer 4.
                for x in -3..=2 {
                    for z in -2..=1 {
                        self.add(x as f64, 2.25, z as f64, 0.5, 0.25, 0.5);
                    }
                }
                // Stone tower: 2x2 footprint, 6 high, beside the house.
                for layer in 0..6 {
                    let y = 0.25 + 0.5 * (layer as f64);
                    self.add(4.0, y, -1.0, 0.5, 0.25, 0.5);
                    self.add(5.0, y, -1.0, 0.5, 0.25, 0.5);
                    self.add(4.0, y, 0.0, 0.5, 0.25, 0.5);
                    self.add(5.0, y, 0.0, 0.5, 0.25, 0.5);
                }
            }
        }
    }

    pub fn set_block(
        &mut self,
        i: usize,
        x: f64,
        y: f64,
        z: f64,
        qw: f64,
        qx: f64,
        qy: f64,
        qz: f64,
        hx: f64,
        hy: f64,
        hz: f64,
    ) {
        if !x.is_finite()
            || !y.is_finite()
            || !z.is_finite()
            || !qw.is_finite()
            || !qx.is_finite()
            || !qy.is_finite()
            || !qz.is_finite()
            || !hx.is_finite()
            || !hy.is_finite()
            || !hz.is_finite()
            || hx <= 0.0
            || hy <= 0.0
            || hz <= 0.0
        {
            return;
        }
        let mut b = Block::at(x, y, z, hx, hy, hz);
        b.qw = qw;
        b.qx = qx;
        b.qy = qy;
        b.qz = qz;
        b.home_qw = qw;
        b.home_qx = qx;
        b.home_qy = qy;
        b.home_qz = qz;
        if i == self.blocks.len() {
            self.blocks.push(b);
        } else if i < self.blocks.len() {
            self.blocks[i] = b;
        }
    }

    fn wake(&mut self, i: usize) {
        let b = &mut self.blocks[i];
        if b.state != ST_ACTIVE {
            b.state = ST_ACTIVE;
            b.sleep_timer = 0.0;
            b.fall_timer = 0.0;
        }
    }

    /// Add velocity to one block. Out-of-range index or non-finite input is ignored.
    pub fn impulse(&mut self, i: usize, vx: f64, vy: f64, vz: f64) {
        if i >= self.blocks.len() || !vx.is_finite() || !vy.is_finite() || !vz.is_finite() {
            return;
        }
        self.wake(i);
        let b = &mut self.blocks[i];
        b.vx += vx;
        b.vy += vy;
        b.vz += vz;
    }

    /// Radial explosion: push away from (cx,cy,cz) + upward bias, with falloff.
    pub fn explode(&mut self, cx: f64, cy: f64, cz: f64, radius: f64, power: f64) {
        if radius <= 0.0 || power == 0.0 {
            return;
        }
        let n = self.blocks.len();
        for i in 0..n {
            let b = self.blocks[i];
            let dx = b.x - cx;
            let dy = b.y - cy;
            let dz = b.z - cz;
            let dist = (dx * dx + dy * dy + dz * dz).sqrt();
            if dist < radius {
                let falloff = 1.0 - dist / radius;
                let (nx, ny, nz) = if dist > 0.0 {
                    (dx / dist, dy / dist, dz / dist)
                } else {
                    (0.0, 1.0, 0.0)
                };
                self.wake(i);
                let b = &mut self.blocks[i];
                b.vx += nx * power * falloff;
                b.vy += ny * power * falloff + power * 0.35 * falloff;
                b.vz += nz * power * falloff;
            }
        }
    }

    /// Uniform directional knockback (wind blade).
    pub fn knockback(&mut self, dx: f64, dy: f64, dz: f64, power: f64) {
        if power == 0.0 {
            return;
        }
        let len = (dx * dx + dy * dy + dz * dz).sqrt();
        if len == 0.0 || !len.is_finite() {
            return;
        }
        let (nx, ny, nz) = (dx / len, dy / len, dz / len);
        for i in 0..self.blocks.len() {
            self.wake(i);
            let b = &mut self.blocks[i];
            b.vx += nx * power;
            b.vy += ny * power;
            b.vz += nz * power;
        }
    }

    /// Upward eruption (lava): throw blocks within radius of (cx,cz) up + out.
    pub fn erupt(&mut self, cx: f64, cz: f64, radius: f64, power: f64) {
        if radius <= 0.0 || power == 0.0 {
            return;
        }
        let n = self.blocks.len();
        for i in 0..n {
            let b = self.blocks[i];
            let dx = b.x - cx;
            let dz = b.z - cz;
            let dist = (dx * dx + dz * dz).sqrt();
            if dist < radius {
                let falloff = 1.0 - dist / radius;
                let (nx, nz) = if dist > 0.0 {
                    (dx / dist, dz / dist)
                } else {
                    (0.0, 0.0)
                };
                self.wake(i);
                let b = &mut self.blocks[i];
                b.vx += nx * power * 0.5 * falloff;
                b.vy += power * falloff;
                b.vz += nz * power * 0.5 * falloff;
            }
        }
    }

    pub fn step(&mut self, dt: f64) {
        if !(dt > 0.0) {
            return;
        }
        #[cfg(test)]
        if self.all_pairs {
            let mut old = crate::all_pairs::AllPairs { blocks: std::mem::take(&mut self.blocks) };
            old.step(dt);
            self.blocks = old.blocks;
            return;
        }
        let dt = if dt > MAX_DT { MAX_DT } else { dt };
        let mut n = (dt * 60.0).round() as usize;
        if n < 1 {
            n = 1;
        }
        if n > MAX_SUBSTEPS {
            n = MAX_SUBSTEPS;
        }
        let h = dt / (n as f64);
        for _ in 0..n {
            self.step_fixed(h);
        }
    }

    fn step_fixed(&mut self, h: f64) {
        // Integrate active blocks: gravity, translation, quaternion rotation.
        let mut any_active = false;
        for b in self.blocks.iter_mut() {
            if b.state != ST_ACTIVE {
                continue;
            }
            any_active = true;
            b.vy -= GRAV * h;
            b.x += b.vx * h;
            b.y += b.vy * h;
            b.z += b.vz * h;
            // q_dot = 0.5 * (0, w) * q  (world-frame angular velocity).
            let (qw, qx, qy, qz) = (b.qw, b.qx, b.qy, b.qz);
            let (wx, wy, wz) = (b.wx, b.wy, b.wz);
            let dw = -wx * qx - wy * qy - wz * qz;
            let dx = wx * qw + wy * qz - wz * qy;
            let dy = wy * qw + wz * qx - wx * qz;
            let dz = wz * qw + wx * qy - wy * qx;
            b.qw += 0.5 * h * dw;
            b.qx += 0.5 * h * dx;
            b.qy += 0.5 * h * dy;
            b.qz += 0.5 * h * dz;
            let n = (b.qw * b.qw + b.qx * b.qx + b.qy * b.qy + b.qz * b.qz).sqrt();
            if n > 0.0 {
                b.qw /= n;
                b.qx /= n;
                b.qy /= n;
                b.qz /= n;
            }
            let damp = 1.0 - ANG_DAMP * h;
            b.wx *= damp;
            b.wy *= damp;
            b.wz *= damp;
        }
        // From here to the end of the step poses only shift, never turn, so
        // everything that follows from the rotation is computed once.
        self.near.refresh(&self.blocks);
        // Solver iterations: ground contacts (all blocks — a block pushed
        // below the floor by a pair correction must be lifted even when it
        // is static or asleep), then pair contacts. `near` lists the pairs
        // that can touch, in the (i, j) order a loop over all pairs would
        // visit them, so the result is the same to the last bit.
        for _ in 0..ITERATIONS {
            self.ground_all(h);
            if any_active {
                self.collide_near();
            }
        }
        // Final ground pass: pairs run after ground inside the loop, so a
        // block can end an iteration pushed below the floor; lift it back.
        self.ground_all(h);
        self.support(h);
    }

    fn ground_all(&mut self, h: f64) {
        for i in 0..self.blocks.len() {
            if self.ground(i, h) {
                self.near.moved(i, &self.blocks[i]);
            }
        }
    }

    /// Without an active block a pair contact does nothing, and nothing but a
    /// pair contact wakes a block inside the solver loop.
    fn collide_near(&mut self) {
        let mut at = self.near.start();
        while let Some((i, j)) = self.near.next(&mut at) {
            if self.collide(i, j) && (self.near.moved(i, &self.blocks[i]) | self.near.moved(j, &self.blocks[j])) {
                self.near.resume(&mut at);
            }
        }
    }

    /// How high the ground is under the lowest point of block `i`.
    fn floor(&self, i: usize) -> f64 {
        let (b, (_, cx, _, cz)) = (&self.blocks[i], self.near.shapes[i].low);
        self.land.height(b.x + cx, b.z + cz)
    }

    /// Ground plane y = 0 (or the dug ground there), resolved at the averaged lowest corners so a flat
    /// block gets no spurious torque and a tilted block rocks onto a face.
    /// Returns whether the block was moved.
    fn ground(&mut self, i: usize, h: f64) -> bool {
        let s = &self.near.shapes[i];
        let (min_y, cx, cy, cz) = s.low;
        let mut pen = -(self.blocks[i].y + min_y);
        if !self.land.is_empty() {
            pen += self.floor(i);
        }
        if pen <= 0.0 {
            return false;
        }
        let b = self.blocks[i];
        self.blocks[i].y += pen * POS_CORRECTION;
        // Contact-point velocity: vp = v + w x r.
        let (cvx, cvy, cvz) = cross(b.wx, b.wy, b.wz, cx, cy, cz);
        let vpy = b.vy + cvy;
        if vpy < 0.0 {
            let e = if vpy < -BOUNCE_MIN_SPEED {
                RESTITUTION
            } else {
                0.0
            };
            // n = (0,1,0); r x n = (-cz, 0, cx); denom = 1 + n . (I^-1(r x n) x r).
            let (tx, ty, tz) = inv_inertia_apply(s, -cz, 0.0, cx);
            let (sx, sy, _sz) = cross(tx, ty, tz, cx, cy, cz);
            let _ = sx;
            let _ = _sz;
            let denom = 1.0 + sy;
            let jn = -(1.0 + e) * vpy / denom;
            self.blocks[i].vy += jn;
            self.blocks[i].wx += jn * tx;
            self.blocks[i].wy += jn * ty;
            self.blocks[i].wz += jn * tz;
        }
        // Sliding friction + contact angular damping (pilot-style linear damping).
        let mut k = GROUND_FRICTION * h;
        if k > 1.0 {
            k = 1.0;
        }
        self.blocks[i].vx -= self.blocks[i].vx * k;
        self.blocks[i].vz -= self.blocks[i].vz * k;
        let ak = 1.0 - 8.0 * h;
        self.blocks[i].wx *= ak;
        self.blocks[i].wy *= ak;
        self.blocks[i].wz *= ak;
        let _ = (cvx, cvz);
        true
    }

    /// Pair collision: world-AABB overlap resolved along the axis of least
    /// penetration (exact stacking stays put, like the pilot), with the
    /// contact point taken from the closest points on the two boxes so
    /// off-centre hits produce torque and blocks topple.
    ///
    /// Slow vertical contacts are resting contacts, not impacts: the upper
    /// block inherits the lower block's velocity and is snapped to exact
    /// touch. Splitting the push between the two blocks would drive the
    /// whole stack down level by level; snapping only the upper block keeps
    /// a tower at its built height. Fast impacts use a momentum impulse
    /// with restitution instead.
    /// Returns whether either block may have been moved.
    fn collide(&mut self, i: usize, j: usize) -> bool {
        let (a, b) = (&self.blocks[i], &self.blocks[j]);
        let a_active = a.state == ST_ACTIVE;
        let b_active = b.state == ST_ACTIVE;
        if !a_active && !b_active {
            return false;
        }
        let (sa, sb) = (&self.near.shapes[i], &self.near.shapes[j]);
        let (ahx, ahy, ahz) = sa.half;
        let (bhx, bhy, bhz) = sb.half;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dz = b.z - a.z;
        let ox = ahx + bhx - abs(dx);
        let oy = ahy + bhy - abs(dy);
        let oz = ahz + bhz - abs(dz);
        if ox <= 0.0 || oy < 0.0 || oz <= 0.0 {
            return false;
        }
        // Axis of least penetration; normal points from a to b along it.
        let (nx, ny, nz, pen) = if oy <= ox && oy <= oz {
            (0.0, if dy >= 0.0 { 1.0 } else { -1.0 }, 0.0, oy)
        } else if ox <= oz {
            (if dx >= 0.0 { 1.0 } else { -1.0 }, 0.0, 0.0, ox)
        } else {
            (0.0, 0.0, if dz >= 0.0 { 1.0 } else { -1.0 }, oz)
        };
        if pen <= POS_SLOP {
            return false;
        }
        let (a, b) = (*a, *b);
        // Contact point: midpoint of the closest points on the two boxes.
        let (pax, pay, paz) = closest_point_on_box(&a, &sa.rows, b.x, b.y, b.z);
        let (pbx, pby, pbz) = closest_point_on_box(&b, &sb.rows, a.x, a.y, a.z);
        let px = (pax + pbx) * 0.5;
        let py = (pay + pby) * 0.5;
        let pz = (paz + pbz) * 0.5;
        let rax = px - a.x;
        let ray = py - a.y;
        let raz = pz - a.z;
        let rbx = px - b.x;
        let rby = py - b.y;
        let rbz = pz - b.z;
        // Relative velocity at the contact point.
        let (cax, cay, caz) = cross(a.wx, a.wy, a.wz, rax, ray, raz);
        let (cbx, cby, cbz) = cross(b.wx, b.wy, b.wz, rbx, rby, rbz);
        let vrx = (b.vx + cbx) - (a.vx + cax);
        let vry = (b.vy + cby) - (a.vy + cay);
        let vrz = (b.vz + cbz) - (a.vz + caz);
        let vn = vrx * nx + vry * ny + vrz * nz;
        let (sa, sb) = (*sa, *sb);
        // Wake a sleeping/static block hit hard by a moving one.
        if vn < -WAKE_SPEED {
            if !a_active && b_active {
                self.wake(i);
            }
            if !b_active && a_active {
                self.wake(j);
            }
        }
        if vn >= 0.0 {
            return false;
        }
        if vn > -1.0 && ny != 0.0 {
            // Slow vertical contact: resting, not an impact.
            let (lo, up) = if dy >= 0.0 { (i, j) } else { (j, i) };
            let lvy = self.blocks[lo].vy;
            let lvx = self.blocks[lo].vx;
            let lvz = self.blocks[lo].vz;
            if self.blocks[up].state == ST_ACTIVE {
                let u = &mut self.blocks[up];
                if u.vy < lvy {
                    u.vy = lvy;
                }
                u.vx += (lvx - u.vx) * 0.2;
                u.vz += (lvz - u.vz) * 0.2;
                // Snap the upper block to exact touch so the stack keeps
                // its built height instead of compressing level by level.
                let lo_ahy = self.near.shapes[lo].half.1;
                let up_ahy = self.near.shapes[up].half.1;
                let target = if dy >= 0.0 {
                    self.blocks[lo].y + lo_ahy + up_ahy
                } else {
                    self.blocks[lo].y - lo_ahy - up_ahy
                };
                self.blocks[up].y = target;
            } else if self.blocks[lo].state == ST_ACTIVE {
                // Upper block is immovable: move the lower one to touch.
                let lo_ahy = self.near.shapes[lo].half.1;
                let up_ahy = self.near.shapes[up].half.1;
                let target = if dy >= 0.0 {
                    self.blocks[up].y - lo_ahy - up_ahy
                } else {
                    self.blocks[up].y + lo_ahy + up_ahy
                };
                self.blocks[lo].y = target;
            }
            return true;
        }
        // Fast impact or side contact: positional split + momentum impulse.
        let ima = if a_active { 1.0 } else { 0.0 };
        let imb = if b_active { 1.0 } else { 0.0 };
        let tot = ima + imb;
        if tot == 0.0 {
            return false;
        }
        let push_a = pen * POS_CORRECTION * (ima / tot);
        let push_b = pen * POS_CORRECTION * (imb / tot);
        self.blocks[i].x -= nx * push_a;
        self.blocks[i].y -= ny * push_a;
        self.blocks[i].z -= nz * push_a;
        self.blocks[j].x += nx * push_b;
        self.blocks[j].y += ny * push_b;
        self.blocks[j].z += nz * push_b;
        // denom = ima + imb + rotational terms for both bodies.
        let (tax, tay, taz) = cross(rax, ray, raz, nx, ny, nz);
        let (tiax, tiay, tiaz) = inv_inertia_apply(&sa, tax, tay, taz);
        let (sax, say, saz) = cross(tiax, tiay, tiaz, rax, ray, raz);
        let (tbx, tby, tbz) = cross(rbx, rby, rbz, nx, ny, nz);
        let (tibx, tiby, tibz) = inv_inertia_apply(&sb, tbx, tby, tbz);
        let (sbx, sby, sbz) = cross(tibx, tiby, tibz, rbx, rby, rbz);
        let denom = ima
            + imb
            + ima * (sax * nx + say * ny + saz * nz)
            + imb * (sbx * nx + sby * ny + sbz * nz);
        let jn = -(1.0 + BLOCK_RESTITUTION) * vn / denom;
        if a_active {
            self.blocks[i].vx -= nx * jn * ima;
            self.blocks[i].vy -= ny * jn * ima;
            self.blocks[i].vz -= nz * jn * ima;
            self.blocks[i].wx -= jn * tiax * ima;
            self.blocks[i].wy -= jn * tiay * ima;
            self.blocks[i].wz -= jn * tiaz * ima;
        }
        if b_active {
            self.blocks[j].vx += nx * jn * imb;
            self.blocks[j].vy += ny * jn * imb;
            self.blocks[j].vz += nz * jn * imb;
            self.blocks[j].wx += jn * tibx * imb;
            self.blocks[j].wy += jn * tiby * imb;
            self.blocks[j].wz += jn * tibz * imb;
        }
        true
    }

    /// Is block `i` standing on block `j`?
    fn stands_on(&self, i: usize, j: usize) -> bool {
        let (b, o) = (&self.blocks[i], &self.blocks[j]);
        if o.y >= b.y {
            return false;
        }
        let ((ahx, ahy, ahz), (ohx, ohy, ohz)) = (self.near.shapes[i].half, self.near.shapes[j].half);
        let bottom = b.y - ahy;
        let top = o.y + ohy;
        let gap = bottom - top;
        if gap > SUPPORT_GAP || gap < -0.6 {
            return false;
        }
        abs(b.x - o.x) < (ahx + ohx) * 0.9 && abs(b.z - o.z) < (ahz + ohz) * 0.9
    }

    /// Support graph + sleep: a block with nothing under it falls after a
    /// short delay; a settled, supported block goes to sleep.
    fn support(&mut self, h: f64) {
        // Positions stay put in here, so who stands on whom can be settled
        // first, in one pass over the near pairs.
        let mut held = std::mem::take(&mut self.held);
        held.clear();
        held.extend(self.blocks.iter().zip(&self.near.shapes).map(|(b, s)| b.y - s.half.1 <= 0.002));
        if !self.land.is_empty() {
            for i in 0..held.len() {
                held[i] = self.blocks[i].y - self.near.shapes[i].half.1 <= self.floor(i) + 0.002;
            }
        }
        let mut at = self.near.start();
        while let Some((i, j)) = self.near.next(&mut at) {
            if !held[i] && self.stands_on(i, j) {
                held[i] = true;
            }
            if !held[j] && self.stands_on(j, i) {
                held[j] = true;
            }
        }
        for (i, &supported) in held.iter().enumerate() {
            let b = self.blocks[i];
            if supported {
                self.blocks[i].fall_timer = 0.0;
                if b.state == ST_ACTIVE {
                    let lin = (b.vx * b.vx + b.vy * b.vy + b.vz * b.vz).sqrt();
                    let ang = (b.wx * b.wx + b.wy * b.wy + b.wz * b.wz).sqrt();
                    if lin < SLEEP_LIN && ang < SLEEP_ANG {
                        self.blocks[i].sleep_timer += h;
                        if self.blocks[i].sleep_timer > SLEEP_TIME {
                            self.blocks[i].state = ST_SLEEP;
                            self.blocks[i].vx = 0.0;
                            self.blocks[i].vy = 0.0;
                            self.blocks[i].vz = 0.0;
                            self.blocks[i].wx = 0.0;
                            self.blocks[i].wy = 0.0;
                            self.blocks[i].wz = 0.0;
                            self.blocks[i].sleep_timer = 0.0;
                        }
                    } else {
                        self.blocks[i].sleep_timer = 0.0;
                    }
                }
            } else {
                self.blocks[i].sleep_timer = 0.0;
                if b.state != ST_ACTIVE {
                    self.blocks[i].fall_timer += h;
                    if self.blocks[i].fall_timer > FALL_DELAY {
                        self.blocks[i].state = ST_ACTIVE;
                        self.blocks[i].fall_timer = 0.0;
                    }
                }
            }
        }
        self.held = held;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const DT: f64 = 1.0 / 60.0;

    #[test]
    fn tilted_block_falls_and_settles() {
        let mut w = World::new();
        w.layout(0);
        w.blocks.truncate(1);
        // Start one block tilted 30 degrees in the air.
        let mut b = w.blocks[0];
        b.y = 3.0;
        b.qw = 0.9659258262890683;
        b.qz = 0.25881904510252074; // ~30 deg about z
        b.state = ST_ACTIVE;
        w.blocks[0] = b;
        for _ in 0..1200 {
            w.step(DT);
        }
        let b = w.blocks[0];
        // Must rest near the ground, nearly flat, nearly still.
        assert!(b.y > 0.15 && b.y < 0.45, "settled y={}", b.y);
        assert!(b.qw > 0.9 || b.qw < -0.9, "settled flat qw={}", b.qw);
        let ang = (b.wx * b.wx + b.wy * b.wy + b.wz * b.wz).sqrt();
        assert!(ang < 0.2, "still spinning ang={}", ang);
        assert!(b.y >= 0.15, "sank below ground y={}", b.y);
    }

    #[test]
    fn free_spin_rotates_by_angle() {
        let mut w = World::new();
        w.layout(0);
        w.blocks.truncate(1);
        let mut b = w.blocks[0];
        b.y = 10.0;
        b.wz = 2.0;
        b.state = ST_ACTIVE;
        w.blocks[0] = b;
        for _ in 0..60 {
            w.step(DT);
        }
        // After 1s at ~2 rad/s (minus small angular damping) the block has
        // turned ~1.9 rad: qw = cos(angle/2) should be near cos(0.95) ~= 0.58.
        let b = w.blocks[0];
        assert!(b.qw < 0.75 && b.qw > 0.3, "spin qw={}", b.qw);
        assert!(b.y < 10.0 && b.y > 1.0, "fell while spinning y={}", b.y);
    }

    #[test]
    fn tower_is_stable_for_two_seconds() {
        let mut w = World::new();
        w.layout(0);
        let start = w.blocks.clone();
        // Wake the tower so the support/sleep path is exercised, then let it settle.
        for b in w.blocks.iter_mut() {
            b.state = ST_ACTIVE;
        }
        for _ in 0..120 {
            w.step(DT);
        }
        for (i, (b, s)) in w.blocks.iter().zip(start.iter()).enumerate() {
            assert!((b.x - s.x).abs() < 1e-6, "block {i} drifted x {} -> {}", s.x, b.x);
            // The wake-all transient settles with a small bounded compression
            // (<= ~3 cm at the bottom of the stack); the real game starts
            // static, so it never pays this transient. What matters is that
            // the tower does not collapse, drift, or rotate, and ends asleep.
            assert!((b.y - s.y).abs() < 0.03, "block {i} sank y {} -> {}", s.y, b.y);
            assert!((b.qw - s.qw).abs() < 1e-6, "block {i} rotated");
            assert!(b.state == ST_SLEEP, "block {i} never slept, state={}", b.state);
        }
    }

    #[test]
    fn support_collapse_drops_upper_blocks() {
        let mut w = World::new();
        w.layout(1);
        assert_eq!(w.blocks.len(), 110, "house layout must be 110 blocks");
        // Knock the bottom wall blocks on the front (z=+1) side away.
        let mut hit = 0;
        for i in 0..w.blocks.len() {
            let b = w.blocks[i];
            if b.y < 0.6 && (b.z - 1.0).abs() < 0.01 && b.x >= -3.0 && b.x <= 2.0 {
                w.impulse(i, 0.0, 1.0, 6.0);
                hit += 1;
            }
        }
        assert!(hit >= 4, "front wall base blocks hit: {hit}");
        let roof_before: Vec<f64> = w
            .blocks
            .iter()
            .filter(|b| b.y > 2.0 && b.y < 2.5)
            .map(|b| b.y)
            .collect();
        for _ in 0..180 {
            w.step(DT);
        }
        // Roof blocks above the knocked-out wall must have fallen or moved.
        let roof_now: Vec<f64> = w
            .blocks
            .iter()
            .filter(|b| (b.y - 2.25).abs() < 1e-6)
            .map(|b| b.y)
            .collect();
        assert!(
            roof_now.len() < roof_before.len(),
            "roof did not collapse: before {} after {}",
            roof_before.len(),
            roof_now.len()
        );
        // Nothing sank below the ground or exploded.
        for b in &w.blocks {
            assert!(b.y >= 0.1 && b.y < 50.0, "y={}", b.y);
            assert!(b.x.abs() < 100.0 && b.z.abs() < 100.0);
        }
    }

    #[test]
    fn explosion_moves_blocks_and_they_settle() {
        let mut w = World::new();
        w.layout(1);
        w.explode(0.0, 1.0, 0.0, 4.0, 8.0);
        for _ in 0..600 {
            w.step(DT);
        }
        let mut moved = 0;
        for b in &w.blocks {
            if (b.x - b.home_x).abs() > 0.05
                || (b.y - b.home_y).abs() > 0.05
                || (b.z - b.home_z).abs() > 0.05
            {
                moved += 1;
            }
            assert!(b.y >= 0.1, "sank y={}", b.y);
            assert!(b.x.is_finite() && b.y.is_finite() && b.z.is_finite());
            assert!(b.qw.is_finite() && b.qx.is_finite());
        }
        assert!(moved > 10, "explosion moved only {moved} blocks");
    }

    #[test]
    fn reset_restores_home_pose() {
        let mut w = World::new();
        w.layout(1);
        w.explode(0.0, 1.0, 0.0, 5.0, 10.0);
        for _ in 0..120 {
            w.step(DT);
        }
        w.reset();
        for b in &w.blocks {
            assert!((b.x - b.home_x).abs() < 1e-12, "reset x");
            assert!((b.y - b.home_y).abs() < 1e-12, "reset y");
            assert!((b.qw - b.home_qw).abs() < 1e-12, "reset qw");
            assert_eq!(b.state, ST_STATIC);
            assert_eq!(b.vx, 0.0);
        }
    }

    #[test]
    fn set_block_loads_a_custom_layout() {
        let mut w = World::new();
        w.layout(0);
        w.blocks.clear();
        w.set_block(0, 1.0, 0.25, 2.0, 1.0, 0.0, 0.0, 0.0, 0.5, 0.25, 0.5);
        w.set_block(1, 1.0, 0.75, 2.0, 1.0, 0.0, 0.0, 0.0, 0.5, 0.25, 0.5);
        assert_eq!(w.blocks.len(), 2);
        assert_eq!(w.blocks[1].y, 0.75);
        w.set_block(5, 0.0, 0.25, 0.0, 1.0, 0.0, 0.0, 0.0, 0.5, 0.25, 0.5); // gap: ignored
        assert_eq!(w.blocks.len(), 2);
        w.set_block(0, f64::NAN, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.5, 0.25, 0.5); // NaN: ignored
        assert_eq!(w.blocks[0].x, 1.0);
    }

    #[test]
    fn field_441_settles_and_stays_bounded() {
        let mut w = World::new();
        w.layout(2);
        assert_eq!(w.blocks.len(), 441);
        for _ in 0..120 {
            w.step(DT);
        }
        for b in &w.blocks {
            assert!((b.y - 0.25).abs() < 1e-6, "field block moved y={}", b.y);
            assert!(b.x.is_finite() && b.z.is_finite());
        }
    }
}

