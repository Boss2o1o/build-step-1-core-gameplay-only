import Principal "mo:core/Principal";

/// Canonical shared data types for the Fence Duel backend.
///
/// This module is the single source of truth for every type that crosses the
/// public API boundary or is stored in actor state. `types/common.mo` re-exports
/// these names so existing imports keep working.
///
/// WIRE-SHAPE RULE: the Candid record shape of every type used in a public
/// method signature must stay byte-for-byte identical. `PlayerState`,
/// `ShotInput` and `ShotResult` are aliases over the existing record shapes, so
/// introducing them does not change `backend.did`.
module {
  /// A player is identified by their Internet Identity principal.
  public type PlayerId = Principal;

  /// Nanosecond timestamp from `Time.now()` (signed Int).
  public type Timestamp = Int;

  // ---- Skills --------------------------------------------------------------

  /// The two special skills available to each player.
  public type SkillId = {
    #giant;
    #triple;
  };

  /// Per-skill state. `armed` is the player's selection for the current throw;
  /// `used` is set once the skill has been consumed in this match.
  public type SkillState = {
    armed : Bool;
    used : Bool;
  };

  /// Both skills for one player, each starting `{ armed = false; used = false }`.
  public type PlayerSkills = {
    giant : SkillState;
    triple : SkillState;
  };

  // ---- Shots ---------------------------------------------------------------

  /// A throw submitted by the active player.
  /// `angle` is whole degrees in 20..80; `power` is 0..100.
  public type ShotInput = {
    angle : Nat;
    power : Nat;
    skill : ?SkillId;
  };

  /// The resolved outcome of a throw (impact point, hit target, damage).
  /// Produced by `Physics.simulateFrom` and folded into a `ShotRecord`.
  public type ShotResult = {
    impactX : Nat;
    impactY : Nat;
    hitPlayer : ?PlayerId;
    damage : Nat;
    triple : Bool;
  };

  /// The resolved result of the most recent throw, stored so both clients can
  /// replay the identical animation.
  public type ShotRecord = {
    seq : Nat;
    shooter : PlayerId;
    angle : Nat;
    power : Nat;
    skill : ?SkillId;
    wind : Int;
    impactX : Nat;
    impactY : Nat;
    hitPlayer : ?PlayerId;
    damage : Nat;
    triple : Bool;
  };

  // ---- Match ---------------------------------------------------------------

  public type MatchStatus = {
    #active;
    #finished;
  };

  /// Per-player state carried inside a match: identity, HP, and skills.
  ///
  /// This is a *view* over the flat `Match` fields (`p1`/`p1Hp`/`p1Skills` and
  /// `p2`/`p2Hp`/`p2Skills`). It is not stored as a nested record, so the
  /// Candid shape of `Match` is unchanged. Use `playerState`/`withPlayerState`
  /// to read and write it.
  public type PlayerState = {
    id : PlayerId;
    hp : Nat;
    skills : PlayerSkills;
  };

  /// A single online match.
  ///
  /// EXTENSION POINT (wagers/payouts): a future `Escrow.mo` will add wager
  /// amount and payout status. Adding fields to this record would change the
  /// Candid shape of `Match`, which appears in public method signatures, so the
  /// wager/payout data must live in a separate escrow store keyed by match id
  /// rather than as new fields here. Keep this record's shape frozen.
  public type Match = {
    id : Nat;
    p1 : PlayerId;
    p2 : PlayerId;
    p1Hp : Nat;
    p2Hp : Nat;
    currentTurn : PlayerId;
    wind : Int;
    turnDeadline : Timestamp;
    status : MatchStatus;
    winner : ?PlayerId;
    lastShot : ?ShotRecord;
    seq : Nat;
    p1Skills : PlayerSkills;
    p2Skills : PlayerSkills;
    createdAt : Timestamp;
  };

  // ---- Rooms and lobby -----------------------------------------------------

  /// A custom room awaiting a second player.
  public type Room = {
    code : Text;
    creator : PlayerId;
    createdAt : Timestamp;
  };

  /// Lobby snapshot for the signed-in player.
  public type LobbyView = {
    inQueue : Bool;
    activeMatchId : ?Nat;
    room : ?RoomView;
  };

  /// Quick Match queue status for the signed-in player.
  public type QueueStatus = {
    waiting : Bool;
    position : ?Nat;
    matchedMatchId : ?Nat;
  };

  /// A custom room as shown to its creator or a joiner.
  public type RoomView = {
    code : Text;
    creator : PlayerId;
    createdAt : Timestamp;
    joinable : Bool;
    matchId : ?Nat;
  };

  // ---- PlayerState helpers ------------------------------------------------

  /// Read one side's `PlayerState` out of a match.
  public func playerState(m : Match, isP1 : Bool) : PlayerState {
    if (isP1) {
      { id = m.p1; hp = m.p1Hp; skills = m.p1Skills };
    } else {
      { id = m.p2; hp = m.p2Hp; skills = m.p2Skills };
    };
  };

  /// Write one side's `PlayerState` back into a match, returning a new match.
  public func withPlayerState(m : Match, isP1 : Bool, ps : PlayerState) : Match {
    if (isP1) {
      { m with p1 = ps.id; p1Hp = ps.hp; p1Skills = ps.skills };
    } else {
      { m with p2 = ps.id; p2Hp = ps.hp; p2Skills = ps.skills };
    };
  };
};
