import Types "../Types";

/// Thin re-export of the canonical shared types in `../Types.mo`.
///
/// `Types.mo` is the single definition site; this module only re-exports the
/// names so existing `import Types "types/common"` paths keep working.
module {
  public type PlayerId = Types.PlayerId;
  public type Timestamp = Types.Timestamp;

  public type SkillId = Types.SkillId;
  public type SkillState = Types.SkillState;
  public type PlayerSkills = Types.PlayerSkills;

  public type ShotInput = Types.ShotInput;
  public type ShotResult = Types.ShotResult;
  public type ShotRecord = Types.ShotRecord;

  public type MatchStatus = Types.MatchStatus;
  public type PlayerState = Types.PlayerState;
  public type Match = Types.Match;

  public type Room = Types.Room;
  public type LobbyView = Types.LobbyView;
  public type QueueStatus = Types.QueueStatus;
  public type RoomView = Types.RoomView;
};
