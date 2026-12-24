//! 시험 전용: 모든 쌍을 도는 옛 솔버. 커밋 2882024의 physics.rs에서 `step`부터 `support`까지와 거기서 쓰는 식을
//! 그대로 옮겨 두었다. 새 솔버의 결과가 이것과 비트까지 같은지 비교하는 데만 쓰므로 고치거나 다듬지 말 것.
#![allow(clippy::all)]
use crate::physics::*;

fn abs(v: f64) -> f64 {
    if v < 0.0 {
        -v
    } else {
        v
    }
}

/// Rotation matrix rows from a quaternion (unit).
fn quat_rows(qw: f64, qx: f64, qy: f64, qz: f64) -> (f64, f64, f64, f64, f64, f64, f64, f64, f64) {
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

/// Rotate a vector by a unit quaternion: v' = R v.
fn rotate(qw: f64, qx: f64, qy: f64, qz: f64, vx: f64, vy: f64, vz: f64) -> (f64, f64, f64) {
    let (r00, r01, r02, r10, r11, r12, r20, r21, r22) = quat_rows(qw, qx, qy, qz);
    (
        r00 * vx + r01 * vy + r02 * vz,
        r10 * vx + r11 * vy + r12 * vz,
        r20 * vx + r21 * vy + r22 * vz,
    )
}

/// Rotate a vector by the transpose: v' = R^T v.
fn rotate_t(qw: f64, qx: f64, qy: f64, qz: f64, vx: f64, vy: f64, vz: f64) -> (f64, f64, f64) {
    let (r00, r01, r02, r10, r11, r12, r20, r21, r22) = quat_rows(qw, qx, qy, qz);
    (
        r00 * vx + r10 * vy + r20 * vz,
        r01 * vx + r11 * vy + r21 * vz,
        r02 * vx + r12 * vy + r22 * vz,
    )
}

/// Apply the inverse inertia tensor (world frame) to a vector.
fn inv_inertia_apply(b: &Block, vx: f64, vy: f64, vz: f64) -> (f64, f64, f64) {
    let (ix, iy, iz) = b.inv_inertia();
    let (bx, by, bz) = rotate_t(b.qw, b.qx, b.qy, b.qz, vx, vy, vz);
    rotate(b.qw, b.qx, b.qy, b.qz, bx * ix, by * iy, bz * iz)
}

/// Axis-aligned half extents of the rotated box.
fn aabb_half(b: &Block) -> (f64, f64, f64) {
    let (r00, r01, r02, r10, r11, r12, r20, r21, r22) = quat_rows(b.qw, b.qx, b.qy, b.qz);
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
fn lowest_corners(b: &Block) -> (f64, f64, f64, f64) {
    let mut corners = [(0.0, 0.0, 0.0); 8];
    let mut min_y = f64::INFINITY;
    let mut k = 0;
    let mut sx = -1.0;
    while sx <= 1.0 {
        let mut sy = -1.0;
        while sy <= 1.0 {
            let mut sz = -1.0;
            while sz <= 1.0 {
                let c = rotate(b.qw, b.qx, b.qy, b.qz, sx * b.hx, sy * b.hy, sz * b.hz);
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
fn closest_point_on_box(b: &Block, px: f64, py: f64, pz: f64) -> (f64, f64, f64) {
    let (lx, ly, lz) = rotate_t(b.qw, b.qx, b.qy, b.qz, px - b.x, py - b.y, pz - b.z);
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
    let (wx, wy, wz) = rotate(b.qw, b.qx, b.qy, b.qz, cx, cy, cz);
    (b.x + wx, b.y + wy, b.z + wz)
}

fn cross(ax: f64, ay: f64, az: f64, bx: f64, by: f64, bz: f64) -> (f64, f64, f64) {
    (ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx)
}

pub struct AllPairs {
    pub blocks: Vec<Block>,
}

impl AllPairs {
    fn wake(&mut self, i: usize) {
        let b = &mut self.blocks[i];
        if b.state != ST_ACTIVE {
            b.state = ST_ACTIVE;
            b.sleep_timer = 0.0;
            b.fall_timer = 0.0;
        }
    }

    pub fn step(&mut self, dt: f64) {
        if !(dt > 0.0) {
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
        for b in self.blocks.iter_mut() {
            if b.state != ST_ACTIVE {
                continue;
            }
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
        // Solver iterations: ground contacts (all blocks — a block pushed
        // below the floor by a pair correction must be lifted even when it
        // is static or asleep), then pair contacts.
        for _ in 0..ITERATIONS {
            let n = self.blocks.len();
            for i in 0..n {
                self.ground(i, h);
            }
            for i in 0..n {
                for j in (i + 1)..n {
                    self.collide(i, j);
                }
            }
        }
        // Final ground pass: pairs run after ground inside the loop, so a
        // block can end an iteration pushed below the floor; lift it back.
        let n = self.blocks.len();
        for i in 0..n {
            self.ground(i, h);
        }
        self.support(h);
    }

    /// Ground plane y = 0, resolved at the averaged lowest corners so a flat
    /// block gets no spurious torque and a tilted block rocks onto a face.
    fn ground(&mut self, i: usize, h: f64) {
        let b = self.blocks[i];
        let (min_y, cx, cy, cz) = lowest_corners(&b);
        let pen = -(b.y + min_y);
        if pen <= 0.0 {
            return;
        }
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
            let (tx, ty, tz) = inv_inertia_apply(&b, -cz, 0.0, cx);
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
    fn collide(&mut self, i: usize, j: usize) {
        let a = self.blocks[i];
        let b = self.blocks[j];
        let a_active = a.state == ST_ACTIVE;
        let b_active = b.state == ST_ACTIVE;
        if !a_active && !b_active {
            return;
        }
        let (ahx, ahy, ahz) = aabb_half(&a);
        let (bhx, bhy, bhz) = aabb_half(&b);
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dz = b.z - a.z;
        let ox = ahx + bhx - abs(dx);
        let oy = ahy + bhy - abs(dy);
        let oz = ahz + bhz - abs(dz);
        if ox <= 0.0 || oy < 0.0 || oz <= 0.0 {
            return;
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
            return;
        }
        // Contact point: midpoint of the closest points on the two boxes.
        let (pax, pay, paz) = closest_point_on_box(&a, b.x, b.y, b.z);
        let (pbx, pby, pbz) = closest_point_on_box(&b, a.x, a.y, a.z);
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
            return;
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
                let (_, lo_ahy, _) = aabb_half(&self.blocks[lo]);
                let (_, up_ahy, _) = aabb_half(&self.blocks[up]);
                let target = if dy >= 0.0 {
                    self.blocks[lo].y + lo_ahy + up_ahy
                } else {
                    self.blocks[lo].y - lo_ahy - up_ahy
                };
                self.blocks[up].y = target;
            } else if self.blocks[lo].state == ST_ACTIVE {
                // Upper block is immovable: move the lower one to touch.
                let (_, lo_ahy, _) = aabb_half(&self.blocks[lo]);
                let (_, up_ahy, _) = aabb_half(&self.blocks[up]);
                let target = if dy >= 0.0 {
                    self.blocks[up].y - lo_ahy - up_ahy
                } else {
                    self.blocks[up].y + lo_ahy + up_ahy
                };
                self.blocks[lo].y = target;
            }
            return;
        }
        // Fast impact or side contact: positional split + momentum impulse.
        let ima = if a_active { 1.0 } else { 0.0 };
        let imb = if b_active { 1.0 } else { 0.0 };
        let tot = ima + imb;
        if tot == 0.0 {
            return;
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
        let (tiax, tiay, tiaz) = inv_inertia_apply(&a, tax, tay, taz);
        let (sax, say, saz) = cross(tiax, tiay, tiaz, rax, ray, raz);
        let (tbx, tby, tbz) = cross(rbx, rby, rbz, nx, ny, nz);
        let (tibx, tiby, tibz) = inv_inertia_apply(&b, tbx, tby, tbz);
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
    }

    /// Support graph + sleep: a block with nothing under it falls after a
    /// short delay; a settled, supported block goes to sleep.
    fn support(&mut self, h: f64) {
        let n = self.blocks.len();
        for i in 0..n {
            let b = self.blocks[i];
            let (_, ahy, _) = aabb_half(&b);
            let bottom = b.y - ahy;
            let grounded = bottom <= 0.002;
            let mut supported = grounded;
            if !supported {
                let (ahx, _, ahz) = aabb_half(&b);
                for j in 0..n {
                    if j == i {
                        continue;
                    }
                    let o = self.blocks[j];
                    if o.y >= b.y {
                        continue;
                    }
                    let (_, ohy, _) = aabb_half(&o);
                    let top = o.y + ohy;
                    let gap = bottom - top;
                    if gap > SUPPORT_GAP || gap < -0.6 {
                        continue;
                    }
                    let (ohx, _, ohz) = aabb_half(&o);
                    if abs(b.x - o.x) < (ahx + ohx) * 0.9 && abs(b.z - o.z) < (ahz + ohz) * 0.9 {
                        supported = true;
                        break;
                    }
                }
            }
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
    }
}
