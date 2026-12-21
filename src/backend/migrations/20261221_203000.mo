import AccessControl "mo:caffeineai-authorization/access-control";
import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Text "mo:core/Text";

module {
  // ---- Old state (deployed v4: access control only) ------------------------
  type OldActor = { accessControlState : AccessControl.AccessControlState };

  // ---- New state (online PvP added) ---------------------------------------
  type SkillState = { armed : Bool; used : Bool };
  type PlayerSkills = { giant : SkillState; triple : SkillState };
  type SkillId = { #giant; #triple };
  type ShotRecord = {
    seq : Nat;
    shooter : Principal;
    angle : Nat;
    power : Nat;
    skill : ?SkillId;
    wind : Int;
    impactX : Nat;
    impactY : Nat;
    hitPlayer : ?Principal;
    damage : Nat;
    triple : Bool;
  };
  type MatchStatus = { #active; #finished };
  type Match = {
    id : Nat;
    p1 : Principal;
    p2 : Principal;
    p1Hp : Nat;
    p2Hp : Nat;
    currentTurn : Principal;
    wind : Int;
    turnDeadline : Int;
    status : MatchStatus;
    winner : ?Principal;
    lastShot : ?ShotRecord;
    seq : Nat;
    p1Skills : PlayerSkills;
    p2Skills : PlayerSkills;
    createdAt : Int;
  };
  type Room = { code : Text; creator : Principal; createdAt : Int };
  type QueueState = {
    var order : [Principal];
    matched : Map.Map<Principal, Nat>;
  };

  type NewActor = {
    accessControlState : AccessControl.AccessControlState;
    matches : Map.Map<Nat, Match>;
    nextMatchId : { var value : Nat };
    queue : QueueState;
    rooms : Map.Map<Text, Room>;
  };

  public func migration(old : OldActor) : NewActor {
    {
      accessControlState = old.accessControlState;
      matches = Map.empty();
      nextMatchId = { var value = 0 };
      queue = { var order = []; matched = Map.empty() };
      rooms = Map.empty();
    };
  };
};
