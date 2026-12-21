import Char "mo:core/Char";
import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Runtime "mo:core/Runtime";
import Text "mo:core/Text";
import Time "mo:core/Time";
import Types "Types";
import Physics "Physics";

/// Matchmaking and match lifecycle: the Quick Match queue, custom 6-character
/// rooms, match creation/pairing, and turn/timeout management.
///
/// All functions are pure over the injected stores; the actor owns the stable
/// state and passes it in. Game resolution delegates to `Physics`.
module {
  // ---- Stores --------------------------------------------------------------

  public type MatchStore = Map.Map<Nat, Types.Match>;
  public type RoomStore = Map.Map<Text, Types.Room>;

  /// Queue state. `order` is the FIFO of waiting players (earliest first).
  /// `matched` remembers the match id a player was paired into so their status
  /// can report it after they leave the waiting list.
  public type QueueState = {
    var order : [Types.PlayerId];
    matched : Map.Map<Types.PlayerId, Nat>;
  };

  // ---- Tuning --------------------------------------------------------------

  let START_HP : Nat = 100;
  let TURN_NANOS : Int = 30_000_000_000; // 30 seconds in nanoseconds
  let MIN_ANGLE : Nat = 20;
  let MAX_ANGLE : Nat = 80;
  let MAX_POWER : Nat = 100;

  /// Room codes use an unambiguous uppercase alphabet (no 0/O/1/I).
  let CODE_ALPHABET : [Char] = [
    'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M',
    'N', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
    '2', '3', '4', '5', '6', '7', '8', '9',
  ];

  // ---- Match helpers -------------------------------------------------------

  func freshSkills() : Types.PlayerSkills = {
    giant = { armed = false; used = false };
    triple = { armed = false; used = false };
  };

  func isActive(m : Types.Match) : Bool = switch (m.status) {
    case (#active) true;
    case (#finished) false;
  };

  func opponentOf(m : Types.Match, who : Types.PlayerId) : ?Types.PlayerId {
    if (Principal.equal(who, m.p1)) { ?m.p2 } else if (Principal.equal(who, m.p2)) { ?m.p1 } else { null };
  };

  /// Create a new active match between two distinct players. The first player
  /// throws first; both start at full HP with both skills unused.
  public func createMatch(
    store : MatchStore,
    nextId : { var value : Nat },
    p1 : Types.PlayerId,
    p2 : Types.PlayerId,
  ) : Types.Match {
    let id = nextId.value;
    nextId.value := id + 1;
    let now = Time.now();
    let m : Types.Match = {
      id;
      p1;
      p2;
      p1Hp = START_HP;
      p2Hp = START_HP;
      currentTurn = p1;
      wind = Physics.rollWind(id, 0);
      turnDeadline = now + TURN_NANOS;
      status = #active;
      winner = null;
      lastShot = null;
      seq = 0;
      p1Skills = freshSkills();
      p2Skills = freshSkills();
      createdAt = now;
    };
    store.add(id, m);
    m;
  };

  /// Read a match by id.
  public func getMatch(store : MatchStore, id : Nat) : ?Types.Match {
    store.get(id);
  };

  /// The caller's active match, if any.
  public func getMyActiveMatch(
    store : MatchStore,
    caller : Types.PlayerId,
  ) : ?Types.Match {
    store.values().find(func m = isActive(m) and (Principal.equal(m.p1, caller) or Principal.equal(m.p2, caller)));
  };

  // ---- Turn / timeout management ------------------------------------------

  /// Submit the active player's throw. Validates the caller is `currentTurn`,
  /// the match is active, and the 30-second deadline has not passed; resolves
  /// deterministically via `Physics.simulateFrom`, updates HP and skills, rolls
  /// the next wind, stores `lastShot`, and advances turn and deadline.
  public func submitThrow(
    store : MatchStore,
    caller : Types.PlayerId,
    id : Nat,
    input : Types.ShotInput,
  ) : async Types.Match {
    let m = store.get(id) ?? Runtime.trap("Match not found");
    if (not isActive(m)) { Runtime.trap("Match is not active") };
    if (not Principal.equal(caller, m.currentTurn)) { Runtime.trap("Not your turn") };
    let now = Time.now();
    if (now > m.turnDeadline) { Runtime.trap("Turn deadline passed") };
    if (input.angle < MIN_ANGLE or input.angle > MAX_ANGLE) { Runtime.trap("Angle out of range") };
    if (input.power > MAX_POWER) { Runtime.trap("Power out of range") };

    let shooterIsP1 = Principal.equal(caller, m.p1);
    let opponent = opponentOf(m, caller) ?? Runtime.trap("Caller not in match");

    // Validate the submitted skill is available (unused) for this player.
    let skills = if (shooterIsP1) { m.p1Skills } else { m.p2Skills };
    let skill = switch (input.skill) {
      case null { null };
      case (?#giant) {
        if (skills.giant.used) { Runtime.trap("Giant skill already used") };
        ?#giant;
      };
      case (?#triple) {
        if (skills.triple.used) { Runtime.trap("Triple skill already used") };
        ?#triple;
      };
    };

    let impact = Physics.simulateFrom(input.angle, input.power, skill, m.wind, caller, opponent, shooterIsP1);

    // Apply damage to the opponent's HP, clamped at 0.
    var p1Hp = m.p1Hp;
    var p2Hp = m.p2Hp;
    if (impact.hitPlayer != null) {
      if (shooterIsP1) {
        p2Hp := if (impact.damage >= p2Hp) { 0 } else { p2Hp - impact.damage };
      } else {
        p1Hp := if (impact.damage >= p1Hp) { 0 } else { p1Hp - impact.damage };
      };
    };

    // Consume the armed skill if one was submitted.
    var p1Skills = m.p1Skills;
    var p2Skills = m.p2Skills;
    switch (skill) {
      case (?#giant) {
        if (shooterIsP1) {
          p1Skills := { p1Skills with giant = { armed = false; used = true } };
        } else {
          p2Skills := { p2Skills with giant = { armed = false; used = true } };
        };
      };
      case (?#triple) {
        if (shooterIsP1) {
          p1Skills := { p1Skills with triple = { armed = false; used = true } };
        } else {
          p2Skills := { p2Skills with triple = { armed = false; used = true } };
        };
      };
      case null {};
    };

    let seq = m.seq;
    let shot : Types.ShotRecord = {
      seq;
      shooter = caller;
      angle = input.angle;
      power = input.power;
      skill;
      wind = m.wind;
      impactX = impact.impactX;
      impactY = impact.impactY;
      hitPlayer = impact.hitPlayer;
      damage = impact.damage;
      triple = impact.triple;
    };

    let nextSeq = seq + 1;

    // Determine winner / status.
    var status : Types.MatchStatus = #active;
    var winner : ?Types.PlayerId = null;
    if (p1Hp == 0) {
      status := #finished;
      winner := ?m.p2;
    } else if (p2Hp == 0) {
      status := #finished;
      winner := ?m.p1;
    };

    let nextTurn = if (Principal.equal(m.currentTurn, m.p1)) { m.p2 } else { m.p1 };
    let nextDeadline = now + TURN_NANOS;

    let updated : Types.Match = {
      m with
      p1Hp;
      p2Hp;
      currentTurn = nextTurn;
      wind = Physics.rollWind(id, nextSeq);
      turnDeadline = nextDeadline;
      status;
      winner;
      lastShot = ?shot;
      seq = nextSeq;
      p1Skills;
      p2Skills;
    };
    store.add(id, updated);
    updated;
  };

  /// The non-active player claims the win after the active player's 30-second
  /// deadline has passed.
  public func claimTimeoutWin(
    store : MatchStore,
    caller : Types.PlayerId,
    id : Nat,
  ) : async Types.Match {
    let m = store.get(id) ?? Runtime.trap("Match not found");
    if (not isActive(m)) { Runtime.trap("Match is not active") };
    if (Principal.equal(caller, m.currentTurn)) { Runtime.trap("Active player cannot claim timeout") };
    if (opponentOf(m, caller) == null) { Runtime.trap("Caller not in match") };
    let now = Time.now();
    if (now <= m.turnDeadline) { Runtime.trap("Turn deadline has not passed") };

    let updated : Types.Match = {
      m with
      status = #finished;
      winner = ?caller;
    };
    store.add(id, updated);
    updated;
  };

  // ---- Quick Match queue ---------------------------------------------------

  func containsPlayer(order : [Types.PlayerId], p : Types.PlayerId) : Bool {
    order.any(func q = Principal.equal(q, p));
  };

  func removePlayer(order : [Types.PlayerId], p : Types.PlayerId) : [Types.PlayerId] {
    order.filter(func q = not Principal.equal(q, p));
  };

  func positionOf(order : [Types.PlayerId], p : Types.PlayerId) : ?Nat {
    order.findIndex(func q = Principal.equal(q, p));
  };

  /// Add the caller to the Quick Match queue. A player already queued or in a
  /// match cannot queue twice. When two players are waiting, the two earliest
  /// are paired into a new match and both receive its id.
  public func enqueueQuickMatch(
    queue : QueueState,
    matches : MatchStore,
    nextMatchId : { var value : Nat },
    caller : Types.PlayerId,
  ) : async Types.QueueStatus {
    // Already in an active match: report it, do not queue.
    switch (getMyActiveMatch(matches, caller)) {
      case (?m) {
        return { waiting = false; position = null; matchedMatchId = ?m.id };
      };
      case null {};
    };
    // Already waiting: report current position.
    if (containsPlayer(queue.order, caller)) {
      return {
        waiting = true;
        position = positionOf(queue.order, caller);
        matchedMatchId = null;
      };
    };
    // A stale matched entry for a finished match is cleared on re-queue.
    queue.matched.remove(caller);
    queue.order := queue.order.concat([caller]);

    // Pair the two earliest waiting players when at least two are waiting.
    if (queue.order.size() >= 2) {
      let p1 = queue.order[0];
      let p2 = queue.order[1];
      queue.order := queue.order.sliceToArray(2, queue.order.size().toInt());
      let m = createMatch(matches, nextMatchId, p1, p2);
      queue.matched.add(p1, m.id);
      queue.matched.add(p2, m.id);
      if (Principal.equal(caller, p1) or Principal.equal(caller, p2)) {
        return { waiting = false; position = null; matchedMatchId = ?m.id };
      };
    };

    {
      waiting = true;
      position = positionOf(queue.order, caller);
      matchedMatchId = null;
    };
  };

  /// Remove the caller from the Quick Match queue.
  public func cancelQueue(
    queue : QueueState,
    caller : Types.PlayerId,
  ) : async Types.QueueStatus {
    queue.order := removePlayer(queue.order, caller);
    queue.matched.remove(caller);
    { waiting = false; position = null; matchedMatchId = null };
  };

  /// The caller's current queue status.
  public func getQueueStatus(
    queue : QueueState,
    caller : Types.PlayerId,
  ) : Types.QueueStatus {
    switch (queue.matched.get(caller)) {
      case (?matchId) {
        return { waiting = false; position = null; matchedMatchId = ?matchId };
      };
      case null {};
    };
    if (containsPlayer(queue.order, caller)) {
      return {
        waiting = true;
        position = positionOf(queue.order, caller);
        matchedMatchId = null;
      };
    };
    { waiting = false; position = null; matchedMatchId = null };
  };

  // ---- Custom rooms --------------------------------------------------------

  /// Deterministic-ish code from the current time and a salt, mapped onto the
  /// unambiguous alphabet. Callers retry on collision.
  func makeCode(salt : Nat) : Text {
    let base = CODE_ALPHABET.size(); // 32
    var n = (Time.now().toNat() + salt * 7919) % (base ** 6);
    var out = "";
    var i = 0;
    while (i < 6) {
      let idx = n % base;
      out := CODE_ALPHABET[idx].toText() # out;
      n := n / base;
      i += 1;
    };
    out;
  };

  func freshCode(rooms : RoomStore) : Text {
    var salt = 0;
    var code = makeCode(salt);
    while (rooms.containsKey(code)) {
      salt += 1;
      code := makeCode(salt);
    };
    code;
  };

  func toRoomView(room : Types.Room, matchId : ?Nat) : Types.RoomView {
    {
      code = room.code;
      creator = room.creator;
      createdAt = room.createdAt;
      joinable = matchId == null;
      matchId;
    };
  };

  /// Create a custom room with a fresh 6-character code.
  public func createRoom(
    rooms : RoomStore,
    matches : MatchStore,
    caller : Types.PlayerId,
  ) : async Types.RoomView {
    switch (getMyActiveMatch(matches, caller)) {
      case (?_) { Runtime.trap("You are already in an active match") };
      case null {};
    };
    let code = freshCode(rooms);
    let room : Types.Room = {
      code;
      creator = caller;
      createdAt = Time.now();
    };
    rooms.add(code, room);
    toRoomView(room, null);
  };

  /// Cancel a room the caller created, before anyone joins.
  public func cancelRoom(
    rooms : RoomStore,
    caller : Types.PlayerId,
    code : Text,
  ) : async () {
    let key = code.toUpper();
    let room = rooms.get(key) ?? Runtime.trap("Unknown room code");
    if (not Principal.equal(room.creator, caller)) {
      Runtime.trap("Only the room creator can cancel it");
    };
    rooms.remove(key);
  };

  /// Join a room by code; the match starts immediately for both players.
  public func joinRoom(
    rooms : RoomStore,
    matches : MatchStore,
    nextMatchId : { var value : Nat },
    caller : Types.PlayerId,
    code : Text,
  ) : async Types.RoomView {
    switch (getMyActiveMatch(matches, caller)) {
      case (?_) { Runtime.trap("You are already in an active match") };
      case null {};
    };
    let key = code.toUpper();
    let room = rooms.get(key) ?? Runtime.trap("Unknown room code");
    if (Principal.equal(room.creator, caller)) {
      Runtime.trap("You cannot join your own room");
    };
    let m = createMatch(matches, nextMatchId, room.creator, caller);
    rooms.remove(key);
    toRoomView(room, ?m.id);
  };

  /// Read a room by code.
  public func getRoom(rooms : RoomStore, code : Text) : ?Types.RoomView {
    switch (rooms.get(code.toUpper())) {
      case (?room) { ?toRoomView(room, null) };
      case null { null };
    };
  };
};
