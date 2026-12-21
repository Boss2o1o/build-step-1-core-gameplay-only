import AccessControl "mo:caffeineai-authorization/access-control";
import MixinAuthorization "mo:caffeineai-authorization/MixinAuthorization";
import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Text "mo:core/Text";
import Expose "mo:caffeineai-oql/Expose";
import MapEntity "mo:caffeineai-oql/MapEntity";
import Entity "mo:caffeineai-oql/Entity";
import NatValue "mo:caffeineai-oql/NatValue";
import IntValue "mo:caffeineai-oql/IntValue";
import TextValue "mo:caffeineai-oql/TextValue";
import PrincipalValue "mo:caffeineai-oql/PrincipalValue";
import Types "Types";
import Matchmaking "Matchmaking";
import OnlineApiMixin "mixins/online-api";
import ApiDocMixin "mixins/api-doc";

/// Composition root: owns stable state and delegates all game logic to the
/// domain modules (`Types`, `Physics`, `Matchmaking`). No game logic here.
///
/// Future `Escrow.mo` (wagers/payouts) and `Admin.mo` (owner settings) plug in
/// as additional modules plus their own mixin includes, without touching the
/// game logic in `Matchmaking`/`Physics`.
actor {
  let accessControlState : AccessControl.AccessControlState;

  // ---- Online PvP state ----------------------------------------------------
  let matches : Map.Map<Nat, Types.Match>;
  let nextMatchId : { var value : Nat };
  let queue : Matchmaking.QueueState;
  let rooms : Map.Map<Text, Types.Room>;

  include MixinAuthorization(accessControlState, null);
  include OnlineApiMixin(matches, nextMatchId, queue, rooms);

  // OQL: matches are queryable by the platform controller only (they carry
  // both players' principals and live turn state).
  include Expose({
    entities = [
      matches.toEntityManual("match", "Match", "id")
        .sample({
          id = 0;
          p1 = Principal.fromText("aaaaa-aa");
          p2 = Principal.fromText("aaaaa-aa");
          p1Hp = 100;
          p2Hp = 100;
          currentTurn = Principal.fromText("aaaaa-aa");
          wind = 0;
          turnDeadline = 0;
          status = #active;
          winner = null;
          lastShot = null;
          seq = 0;
          p1Skills = {
            giant = { armed = false; used = false };
            triple = { armed = false; used = false };
          };
          p2Skills = {
            giant = { armed = false; used = false };
            triple = { armed = false; used = false };
          };
          createdAt = 0;
        })
        .payload("id", func m = m.id)
        .payload("p1", func m = m.p1)
        .payload("p2", func m = m.p2)
        .payload("p1Hp", func m = m.p1Hp)
        .payload("p2Hp", func m = m.p2Hp)
        .payload("currentTurn", func m = m.currentTurn)
        .payload("wind", func m = m.wind)
        .payload("turnDeadline", func m = m.turnDeadline)
        .payload("status", func m = switch (m.status) { case (#active) "active"; case (#finished) "finished" })
        .payload("winner", func m = m.winner)
        .payload("seq", func m = m.seq)
        .payload("createdAt", func m = m.createdAt)
        .controllerOnly()
        .build(),
    ];
  });

  include ApiDocMixin();
};
