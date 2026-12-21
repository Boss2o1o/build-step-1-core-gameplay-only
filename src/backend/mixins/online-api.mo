import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Result "mo:core/Result";
import Text "mo:core/Text";
import Types "../Types";
import Matchmaking "../Matchmaking";

/// Public online PvP API: match turns, Quick Match queue, and custom rooms.
///
/// Every mutating endpoint requires a signed-in (non-anonymous) caller and
/// returns a `Result` whose `#err` carries a human-readable message the lobby
/// can display. The domain module traps on invalid input; the mixin converts
/// those traps into `#err` values so the frontend never sees an opaque reject.
mixin (
  matches : Matchmaking.MatchStore,
  nextMatchId : { var value : Nat },
  queue : Matchmaking.QueueState,
  rooms : Matchmaking.RoomStore,
) {
  /// Reject anonymous callers with a displayable error.
  func requireSignedIn(caller : Principal) : Result.Result<(), Text> {
    if (caller.isAnonymous()) {
      #err("Please sign in to play online");
    } else {
      #ok(());
    };
  };

  /// Submit the active player's throw for a match.
  public shared ({ caller }) func submitThrow(id : Nat, input : Types.ShotInput) : async Result.Result<Types.Match, Text> {
    switch (requireSignedIn(caller)) {
      case (#err e) { return #err(e) };
      case (#ok ()) {};
    };
    try {
      #ok(await Matchmaking.submitThrow(matches, caller, id, input));
    } catch (e) {
      #err(e.message());
    };
  };

  /// Claim the win after the active player's 30-second deadline passed.
  public shared ({ caller }) func claimTimeoutWin(id : Nat) : async Result.Result<Types.Match, Text> {
    switch (requireSignedIn(caller)) {
      case (#err e) { return #err(e) };
      case (#ok ()) {};
    };
    try {
      #ok(await Matchmaking.claimTimeoutWin(matches, caller, id));
    } catch (e) {
      #err(e.message());
    };
  };

  /// Read a match by id.
  public query func getMatch(id : Nat) : async ?Types.Match {
    Matchmaking.getMatch(matches, id);
  };

  /// The caller's active match, if any.
  public query ({ caller }) func getMyActiveMatch() : async ?Types.Match {
    Matchmaking.getMyActiveMatch(matches, caller);
  };

  /// Join the Quick Match queue.
  public shared ({ caller }) func enqueueQuickMatch() : async Result.Result<Types.QueueStatus, Text> {
    switch (requireSignedIn(caller)) {
      case (#err e) { return #err(e) };
      case (#ok ()) {};
    };
    try {
      #ok(await Matchmaking.enqueueQuickMatch(queue, matches, nextMatchId, caller));
    } catch (e) {
      #err(e.message());
    };
  };

  /// Leave the Quick Match queue.
  public shared ({ caller }) func cancelQueue() : async Result.Result<Types.QueueStatus, Text> {
    switch (requireSignedIn(caller)) {
      case (#err e) { return #err(e) };
      case (#ok ()) {};
    };
    try {
      #ok(await Matchmaking.cancelQueue(queue, caller));
    } catch (e) {
      #err(e.message());
    };
  };

  /// The caller's queue status.
  public query ({ caller }) func getQueueStatus() : async Types.QueueStatus {
    Matchmaking.getQueueStatus(queue, caller);
  };

  /// Create a custom room with a 6-character code.
  public shared ({ caller }) func createRoom() : async Result.Result<Types.RoomView, Text> {
    switch (requireSignedIn(caller)) {
      case (#err e) { return #err(e) };
      case (#ok ()) {};
    };
    try {
      #ok(await Matchmaking.createRoom(rooms, matches, caller));
    } catch (e) {
      #err(e.message());
    };
  };

  /// Cancel a room the caller created.
  public shared ({ caller }) func cancelRoom(code : Text) : async Result.Result<(), Text> {
    switch (requireSignedIn(caller)) {
      case (#err e) { return #err(e) };
      case (#ok ()) {};
    };
    try {
      await Matchmaking.cancelRoom(rooms, caller, code);
      #ok(());
    } catch (e) {
      #err(e.message());
    };
  };

  /// Join a room by code; the match starts immediately.
  public shared ({ caller }) func joinRoom(code : Text) : async Result.Result<Types.RoomView, Text> {
    switch (requireSignedIn(caller)) {
      case (#err e) { return #err(e) };
      case (#ok ()) {};
    };
    try {
      #ok(await Matchmaking.joinRoom(rooms, matches, nextMatchId, caller, code));
    } catch (e) {
      #err(e.message());
    };
  };

  /// Read a room by code. Declared as an update (not a query) so the lobby's
  /// poll observes a just-committed `cancelRoom`/`joinRoom` instead of a stale
  /// query replica that can still report the room as joinable.
  public shared func getRoom(code : Text) : async ?Types.RoomView {
    Matchmaking.getRoom(rooms, code);
  };
};
