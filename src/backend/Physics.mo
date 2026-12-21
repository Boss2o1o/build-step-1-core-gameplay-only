import Types "Types";

/// Deterministic fixed-step projectile simulation in the fixed logical world
/// 1000 x 500 (ground at y = 500, players at x = 96 and x = 904, fence centered
/// at x = 500). Integer / fixed-point only — no floats — so the same inputs
/// always produce the same result and the frontend can replay the identical path.
///
/// Pure functions only: no actor state, no time, no randomness.
///
/// Constants (all in logical world units):
///   WORLD_W = 1000, WORLD_H = 500, GROUND_Y = 500
///   P1_X = 96, P2_X = 904, FENCE_X = 500
///   GRAVITY = 1 (per step^2), STEP = 1 (fixed timestep)
///   BASE_DAMAGE = 25, GIANT_MULT = 1.5, TRIPLE_MULT = 0.6
///
/// Trajectory formula (fixed-point, scale = 1000):
///   speed   = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * power / 100
///   vx0     = speed * cos(angle) / 1000
///   vy0     = speed * sin(angle) / 1000
///   per step i (i = 0, 1, 2, ...):
///     x_i = startX + dir * (vx0 * i + wind * i * i / 2) / 1000
///     y_i = startY - (vy0 * i - GRAVITY * i * i / 2) / 1000
///   where dir = +1 for player 1 (shoots right) and -1 for player 2 (shoots left),
///   startX = P1_X or P2_X, startY = GROUND_Y (launch from the ground line).
///   The projectile stops at the first step where it hits the opponent's body
///   box, the fence, or the ground; that point is the impact.
module {
  // ---- World constants -----------------------------------------------------
  let WORLD_W : Nat = 1000;
  let WORLD_H : Nat = 500;
  let GROUND_Y : Nat = 500;
  let P1_X : Nat = 96;
  let P2_X : Nat = 904;
  let FENCE_X : Nat = 500;

  // ---- Simulation constants ------------------------------------------------
  let GRAVITY : Int = 1; // per step^2
  let SCALE : Int = 1000; // fixed-point scale for sub-unit precision
  let MIN_SPEED : Int = 9; // logical units per step at power 0
  let MAX_SPEED : Int = 26; // logical units per step at power 100
  let MAX_STEPS : Nat = 4000; // hard cap so a throw always terminates

  // ---- Damage constants ----------------------------------------------------
  let BASE_DAMAGE : Nat = 25;

  // ---- Collision boxes -----------------------------------------------------
  let PLAYER_HALF_W : Nat = 24; // half width of a player body box
  let PLAYER_TOP : Nat = 380; // top of the player body box (y)
  let FENCE_HALF_W : Nat = 6; // half width of the fence
  let FENCE_TOP : Nat = 300; // top of the fence (y)

  /// Deterministic wind roll in -5..5 derived from the match id and sequence
  /// number, so no randomness source is needed and replays stay identical.
  public func rollWind(id : Nat, seq : Nat) : Int {
    let mixed = (id * 1103515245 + seq * 12345 + 7919) % 11;
    mixed.toInt() - 5;
  };

  // Integer cosine lookup in fixed-point (scale 1000) for whole degrees 0..90.
  // Precomputed so no float math is ever performed.
  func cosDeg(deg : Nat) : Int {
    let table : [Int] = [
      1000, 999, 998, 995, 990, 983, 974, 962, 946, 927,
      921, 891, 866, 839, 809, 777, 743, 707, 669, 629,
      588, 545, 500, 454, 407, 358, 309, 259, 208, 156,
      105, 52, 0,
    ];
    let d = if (deg > 90) { 90 } else { deg };
    table[d];
  };

  func sinDeg(deg : Nat) : Int {
    let d = if (deg > 90) { 90 } else { deg };
    cosDeg(90 - d);
  };

  func natOfInt(v : Int) : Nat = if (v < 0) { 0 } else { v.toNat() };

  /// Simulate one throw and return its impact point, whether it hit the
  /// opponent, and the damage dealt. `shooter` is the throwing player; the
  /// opponent is the other side of the fixed world. This entry point assumes
  /// the shooter is player 1 (shoots right); use `simulateFrom` when the side
  /// is known so player 2's throws are exact.
  public func simulate(
    angle : Nat,
    power : Nat,
    skill : ?Types.SkillId,
    wind : Int,
    shooter : Types.PlayerId,
  ) : Types.ShotResult {
    simulateFrom(angle, power, skill, wind, shooter, shooter, true);
  };

  /// Side-aware simulation. `shooterIsP1` selects the launch side and direction;
  /// `opponent` is the player on the far side, reported on a hit.
  public func simulateFrom(
    angle : Nat,
    power : Nat,
    skill : ?Types.SkillId,
    wind : Int,
    shooter : Types.PlayerId,
    opponent : Types.PlayerId,
    shooterIsP1 : Bool,
  ) : Types.ShotResult {
    let a = if (angle < 20) { 20 } else if (angle > 80) { 80 } else { angle };
    let p = if (power > 100) { 100 } else { power };

    let startX : Nat = if (shooterIsP1) { P1_X } else { P2_X };
    let targetX : Nat = if (shooterIsP1) { P2_X } else { P1_X };
    let dir : Int = if (shooterIsP1) { 1 } else { -1 };

    let speed = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * p.toInt() / 100;
    let cosA = cosDeg(a);
    let sinA = sinDeg(a);
    let vx0 = speed * cosA / SCALE;
    let vy0 = speed * sinA / SCALE;

    let startY = GROUND_Y;

    var i : Nat = 0;
    var impactX : Nat = startX;
    var impactY : Nat = startY;
    var hit = false;
    var done = false;

    while (i <= MAX_STEPS and not done) {
      let ii = i.toInt();
      let xOff = (vx0 * ii + wind * ii * ii / 2) / SCALE;
      let x = startX.toInt() + dir * xOff;
      let yOff = (vy0 * ii - GRAVITY * ii * ii / 2) / SCALE;
      let y = startY.toInt() - yOff;

      let xi = x;
      let yi = y;

      if (yi >= GROUND_Y.toInt()) {
        impactX := natOfInt(xi);
        impactY := GROUND_Y;
        done := true;
      } else if (xi >= (FENCE_X - FENCE_HALF_W).toInt() and xi <= (FENCE_X + FENCE_HALF_W).toInt() and yi >= FENCE_TOP.toInt()) {
        impactX := FENCE_X;
        impactY := natOfInt(yi);
        done := true;
      } else if (xi >= (targetX - PLAYER_HALF_W).toInt() and xi <= (targetX + PLAYER_HALF_W).toInt() and yi >= PLAYER_TOP.toInt() and yi <= GROUND_Y.toInt()) {
        impactX := natOfInt(xi);
        impactY := natOfInt(yi);
        hit := true;
        done := true;
      } else {
        impactX := natOfInt(xi);
        impactY := natOfInt(yi);
        i += 1;
      };
    };

    // Damage: base 25, giant x1.5, triple x0.6 per shot.
    let triple = switch (skill) { case (?#triple) true; case _ false };
    let giant = switch (skill) { case (?#giant) true; case _ false };
    var dmg : Nat = 0;
    if (hit) {
      var scaled : Nat = BASE_DAMAGE * 1000;
      if (giant) { scaled := scaled * 1500 / 1000 };
      if (triple) { scaled := scaled * 600 / 1000 };
      dmg := scaled / 1000;
    };

    {
      impactX;
      impactY;
      hitPlayer = if (hit) { ?opponent } else { null };
      damage = dmg;
      triple;
    };
  };
};
