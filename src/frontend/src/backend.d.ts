import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface Cell {
    value: Value;
    name: string;
}
export type Error_ = {
    __kind__: "FrontendOriginsNotConfigured";
    FrontendOriginsNotConfigured: null;
} | {
    __kind__: "MixedSsoSources";
    MixedSsoSources: {
        otherKeys: Array<string>;
        ssoKeys: Array<string>;
    };
} | {
    __kind__: "Stale";
    Stale: {
        ageNs: bigint;
    };
} | {
    __kind__: "MalformedCandid";
    MalformedCandid: null;
} | {
    __kind__: "AmbiguousAttribute";
    AmbiguousAttribute: {
        field: string;
        sources: Array<string>;
    };
} | {
    __kind__: "NoAttributes";
    NoAttributes: null;
} | {
    __kind__: "UnknownNonce";
    UnknownNonce: null;
} | {
    __kind__: "UntrustedSsoSource";
    UntrustedSsoSource: {
        domain: string;
    };
} | {
    __kind__: "MissingField";
    MissingField: string;
} | {
    __kind__: "FrontendOriginMismatch";
    FrontendOriginMismatch: {
        got: string;
        expected: Array<string>;
    };
};
export interface Match {
    id: bigint;
    p1: PlayerId;
    p2: PlayerId;
    seq: bigint;
    status: MatchStatus;
    p1Skills: PlayerSkills;
    turnDeadline: Timestamp;
    p2Skills: PlayerSkills;
    createdAt: Timestamp;
    p1Hp: bigint;
    p2Hp: bigint;
    wind: bigint;
    winner?: PlayerId;
    currentTurn: PlayerId;
    lastShot?: ShotRecord;
}
export type PlayerId = Principal;
export interface PlayerSkills {
    triple: SkillState;
    giant: SkillState;
}
export interface QueueStatus {
    position?: bigint;
    waiting: boolean;
    matchedMatchId?: bigint;
}
export type Result = {
    __kind__: "ok";
    ok: Match;
} | {
    __kind__: "err";
    err: string;
};
export type Result_1 = {
    __kind__: "ok";
    ok: RoomView;
} | {
    __kind__: "err";
    err: string;
};
export type Result_2 = {
    __kind__: "ok";
    ok: QueueStatus;
} | {
    __kind__: "err";
    err: string;
};
export type Result_3 = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: string;
};
export type Result_4 = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: Error_;
};
export interface Result__1 {
    hasMore: boolean;
    rows: Array<Array<Cell>>;
}
export interface RoomView {
    creator: PlayerId;
    code: string;
    joinable: boolean;
    createdAt: Timestamp;
    matchId?: bigint;
}
export interface ShotInput {
    angle: bigint;
    skill?: SkillId;
    power: bigint;
}
export interface ShotRecord {
    seq: bigint;
    damage: bigint;
    angle: bigint;
    triple: boolean;
    wind: bigint;
    impactX: bigint;
    impactY: bigint;
    hitPlayer?: PlayerId;
    shooter: PlayerId;
    skill?: SkillId;
    power: bigint;
}
export interface SkillState {
    armed: boolean;
    used: boolean;
}
export type Timestamp = bigint;
export type Value = {
    __kind__: "int";
    int: bigint;
} | {
    __kind__: "nat";
    nat: bigint;
} | {
    __kind__: "float";
    float: number;
} | {
    __kind__: "bool";
    bool: boolean;
} | {
    __kind__: "null";
    null: null;
} | {
    __kind__: "text";
    text: string;
};
export enum MatchStatus {
    active = "active",
    finished = "finished"
}
export enum SkillId {
    triple = "triple",
    giant = "giant"
}
export enum UserRole {
    admin = "admin",
    user = "user",
    guest = "guest"
}
export interface backendInterface {
    assignCallerUserRole(user: Principal, role: UserRole): Promise<void>;
    /**
     * / Leave the Quick Match queue.
     */
    cancelQueue(): Promise<Result_2>;
    /**
     * / Cancel a room the caller created.
     */
    cancelRoom(code: string): Promise<Result_3>;
    /**
     * / Claim the win after the active player's 30-second deadline passed.
     */
    claimTimeoutWin(id: bigint): Promise<Result>;
    /**
     * / Create a custom room with a 6-character code.
     */
    createRoom(): Promise<Result_1>;
    /**
     * / Join the Quick Match queue.
     */
    enqueueQuickMatch(): Promise<Result_2>;
    execute(qJson: string): Promise<Result__1>;
    getApiDoc(): Promise<string>;
    getCallerUserRole(): Promise<UserRole>;
    /**
     * / Read a match by id.
     */
    getMatch(id: bigint): Promise<Match | null>;
    /**
     * / The caller's active match, if any.
     */
    getMyActiveMatch(): Promise<Match | null>;
    /**
     * / The caller's queue status.
     */
    getQueueStatus(): Promise<QueueStatus>;
    /**
     * / Read a room by code. Declared as an update (not a query) so the lobby's
     * / poll observes a just-committed `cancelRoom`/`joinRoom` instead of a stale
     * / query replica that can still report the room as joinable.
     */
    getRoom(code: string): Promise<RoomView | null>;
    isCallerAdmin(): Promise<boolean>;
    /**
     * / Join a room by code; the match starts immediately.
     */
    joinRoom(code: string): Promise<Result_1>;
    schema(): Promise<string>;
    /**
     * / Submit the active player's throw for a match.
     */
    submitThrow(id: bigint, input: ShotInput): Promise<Result>;
}
