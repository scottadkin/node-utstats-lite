import { simpleQuery, bulkInsert, sqlInsertReturnRowId, sqlInsertOnDuplicateUpdate, bulkUpdate, sqliteDeleteTable } from "./database.mjs";
import { getTeamName, toMatchResultString } from "./generic.mjs";
import { getMatchBasicTeamGame} from "./matches.mjs";
import { bIncludeMostUsedNameByHWID, toJSONAPIKeyNames } from "./json.mjs";
import Message from "./message.mjs";
import { getMostCommonNameUsedByHWIDS } from "./players.mjs";
import { ctfLeagueRecalculateSeasonAllTables, getLeagueSiteSettings } from "./ctfLeague.mjs";

const CTF_TOTAL_KEYS = [
    "flag_taken", "flag_pickup", "flag_drop", "flag_assist",
    "flag_cover", "flag_seal", "flag_cap", "flag_kill",
    "flag_return", "flag_return_base", "flag_return_mid",
    "flag_return_enemy_base", "flag_return_save"
];

const PLAYER_PROFILE_CTF_COLUMNS = [
    "gametype_id","map_id","total_matches",
    "flag_taken","max_flag_taken","flag_pickup",
    "max_flag_pickup","flag_drop","max_flag_drop",
    "flag_assist","max_flag_assist","flag_cover",
    "max_flag_cover","flag_seal","max_flag_seal",
    "flag_cap","max_flag_cap","flag_kill",
    "max_flag_kill","flag_return","max_flag_return",
    "flag_return_base","max_flag_return_base",
    "flag_return_mid","max_flag_return_mid",
    "flag_return_enemy_base","max_flag_return_enemy_base",
    "flag_return_save","max_flag_return_save",
    "avg_flag_taken",
    "avg_flag_pickup",
    "avg_flag_drop",
    "avg_flag_assist",
    "avg_flag_cover",
    "avg_flag_seal",
    "avg_flag_cap",
    "avg_flag_kill",
    "avg_flag_return",
    "avg_flag_return_base",
    "avg_flag_return_mid",
    "avg_flag_return_enemy_base",
    "avg_flag_return_save",
    "playtime",
    "epm_flag_taken",
    "epm_flag_pickup",
    "epm_flag_drop",
    "epm_flag_assist",
    "epm_flag_cover",
    "epm_flag_seal",
    "epm_flag_cap",
    "epm_flag_kill",
    "epm_flag_return",
    "epm_flag_return_base",
    "epm_flag_return_mid",
    "epm_flag_return_enemy_base",
    "epm_flag_return_save",
    "carry_time",
    "min_carry_time",
    "avg_carry_time",
    "max_carry_time",
    "flag_held",
    "max_flag_held",
    "avg_flag_held",
    "epm_flag_held"
    
    
];

function getPlayerCTFProfileColumns(){

    let string = ``;

    const t = "nstats_player_totals_ctf";

    for(let i = 0; i < PLAYER_PROFILE_CTF_COLUMNS.length; i++){

        string += `${t}.${PLAYER_PROFILE_CTF_COLUMNS[i]}`;
        if(i < PLAYER_PROFILE_CTF_COLUMNS.length - 1) string += `, `;
    }

    return string;
}

export function insertPlayerMatchData(players, matchId, gametypeId, mapId){

    const query = `INSERT INTO nstats_match_ctf (
    match_id,map_id,gametype_id,player_id,flag_taken,flag_pickup,flag_drop,
    flag_assist,flag_cover,flag_seal,flag_cap,flag_kill,
    flag_return,flag_return_base,flag_return_mid,
    flag_return_enemy_base,flag_return_save,flag_carry_time,flag_carry_time_min,
    flag_carry_time_max, flag_held,flag_carry_time_avg) VALUES ?`;

    const insertVars = [];

    for(let i = 0; i < players.length; i++){
        
        const p = players[i];
        if(p.playtime === 0) continue;
        const s = p.stats.ctf;

        const flagHeld = s.taken + s.pickedup;

        insertVars.push([
            matchId, mapId, gametypeId, p.masterId, s.taken, s.pickedup, s.dropped,
            s.assist, s.cover, s.seal, s.capture, s.kill,
            s.return, s.returnBase, s.returnMid, s.returnEnemyBase,
            s.returnSave, s.flagCarryTime.total, s.flagCarryTime.min, s.flagCarryTime.max ,
            flagHeld, flagHeld > 0 && (s.flagCarryTime.total > 0) ? s.flagCarryTime.total / flagHeld : 0
        ]);
    }


    bulkInsert(query, insertVars);
}

export function getMatchData(matchId, bReturnJSON){

    const EMPTY = {"playerData": [], "caps": []};
    
    const query = `SELECT player_id,flag_taken,flag_pickup,flag_drop,flag_assist,flag_cover,
    flag_seal,flag_cap,flag_kill,flag_return,flag_return_base,flag_return_mid,flag_return_enemy_base,
    flag_return_save,flag_carry_time,flag_carry_time_min,flag_carry_time_max,flag_held,flag_carry_time_avg
    FROM nstats_match_ctf WHERE match_id=?`;

    const result = simpleQuery(query, [matchId]);

    if(result.length === 0){

        return EMPTY;
    }


    const caps = getMatchCaps(matchId);

    if(!bReturnJSON){
        return {"playerData": result, "caps": caps};
    }

    const obj = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        obj[r.player_id] = {...r};
        delete obj[r.player_id].player_id;
    }

    return obj;
}

function insertPlayerTotals(data){

    const t = "nstats_player_totals_ctf";

    const columns = [
        "player_id", "gametype_id", "map_id", "total_matches", "flag_taken",
        "max_flag_taken", "flag_pickup", "max_flag_pickup", "flag_drop",
        "max_flag_drop", "flag_assist", "max_flag_assist", "flag_cover",
        "max_flag_cover", "flag_seal", "max_flag_seal", "flag_cap", "max_flag_cap",
        "flag_kill", "max_flag_kill", "flag_return", "max_flag_return",
        "flag_return_base", "max_flag_return_base", "flag_return_mid",
        "max_flag_return_mid", "flag_return_enemy_base", "max_flag_return_enemy_base",
        "flag_return_save", "max_flag_return_save", "avg_flag_taken",
        "avg_flag_pickup",
        "avg_flag_drop",
        "avg_flag_assist",
        "avg_flag_cover",
        "avg_flag_seal",
        "avg_flag_cap",
        "avg_flag_kill",
        "avg_flag_return",
        "avg_flag_return_base",
        "avg_flag_return_mid",
        "avg_flag_return_enemy_base",
        "avg_flag_return_save",

        "playtime",
        "epm_flag_taken",
        "epm_flag_pickup",
        "epm_flag_drop",
        "epm_flag_assist",
        "epm_flag_cover",
        "epm_flag_seal",
        "epm_flag_cap",
        "epm_flag_kill",
        "epm_flag_return",
        "epm_flag_return_base",
        "epm_flag_return_mid",
        "epm_flag_return_enemy_base",
        "epm_flag_return_save",
        "season_id",
        "carry_time",
        "min_carry_time",
        "avg_carry_time",
        "avg_carry_time_single",
        "max_carry_time",
        "flag_held",
        "max_flag_held",
        "avg_flag_held",
        "epm_flag_held"
    ];


    const insertVars = [];

    for(let i = 0; i < data.length; i++){

        const d = data[i];
        const vars = [];

        for(let x = 0; x < columns.length; x++){
            vars.push(d[columns[x]]);
        }

        insertVars.push(vars);
    }

    return sqlInsertOnDuplicateUpdate(t, columns, insertVars, ["player_id", "season_id", "gametype_id", "map_id"]);
    //return await bulkInsert(query, insertVars);
}



function createSumQueryString(type){

    const targets = [
        "taken",
        "pickup",
        "drop",
        "assist",
        "cover",
        "seal",
        "cap",
        "kill",
        "return",
        "return_base",
        "return_mid",
        "return_enemy_base",
        "return_save",
        "carry_time"
    ];


    let sumString = ``;

    for(let i = 0; i < targets.length; i++){

        const s = targets[i];

        if(type === "totals" || type === "groupedTotals"){
            sumString += `SUM(flag_${s}) * 1.0 as flag_${s},`
        }

        if(type === "totals" || type === "max"){
            sumString += `MAX(flag_${s}) as max_flag_${s},`
        }

        if(type === "groupedTotals"){
            sumString += `MAX(max_flag_${s}) as max_flag_${s},`
        }

    }

    sumString += `SUM(flag_held) as flag_held,`;
    sumString += `MAX(flag_held) as max_flag_held,`;

    return sumString;
}

function createTotalsForPTQuery(bGroupSeasons, bGroupGametypes, bGroupMaps){

    const sumString = createSumQueryString("groupedTotals");

    
    const minutes = `(SUM(playtime) / 60)`;
    const totalMatches = `SUM(total_matches)`;


    const totalsTargets = [
        "flag_taken",
        "flag_pickup",
        "flag_drop",
        "flag_assist",
        "flag_cover",
        "flag_seal",
        "flag_cap",
        "flag_kill",
        "flag_return",
        "flag_return_base",
        "flag_return_mid",
        "flag_return_enemy_base",
        "flag_return_save",
    ];

    const totals = {};

    for(let i = 0; i < totalsTargets.length; i++){

        const t = totalsTargets[i];
        totals[t] = `SUM(${t})`;
    }

    return `SELECT player_id,
    ${(bGroupSeasons) ? "season_id" : "0 as season_id"},
    ${(bGroupGametypes) ? "gametype_id" : "0 as gametype_id"},
    ${(bGroupMaps) ? "map_id" : "0 as map_id"},
    ${sumString}
    ${totals.flag_taken} / ${minutes} as epm_flag_taken,
    ${totals.flag_pickup} / ${minutes} as epm_flag_pickup,
    ${totals.flag_drop} / ${minutes} as epm_flag_drop,
    ${totals.flag_assist} / ${minutes} as epm_flag_assist,
    ${totals.flag_cover} / ${minutes} as epm_flag_cover,
    ${totals.flag_seal} / ${minutes} as epm_flag_seal,
    ${totals.flag_cap} / ${minutes} as epm_flag_cap,
    ${totals.flag_kill} / ${minutes} as epm_flag_kill,
    ${totals.flag_return} / ${minutes} as epm_flag_return,
    ${totals.flag_return_base} / ${minutes} as epm_flag_return_base,
    ${totals.flag_return_mid} / ${minutes} as epm_flag_return_mid,
    ${totals.flag_return_enemy_base} / ${minutes} as epm_flag_return_enemy_base,
    ${totals.flag_return_save} / ${minutes} as epm_flag_return_save,

    ${totals.flag_taken} / ${totalMatches} as avg_flag_taken,
    ${totals.flag_pickup} / ${totalMatches} as avg_flag_pickup,
    ${totals.flag_drop} / ${totalMatches} as avg_flag_drop,
    ${totals.flag_assist} / ${totalMatches} as avg_flag_assist,
    ${totals.flag_cover} / ${totalMatches} as avg_flag_cover,
    ${totals.flag_seal} / ${totalMatches} as avg_flag_seal,
    ${totals.flag_cap} / ${totalMatches} as avg_flag_cap,
    ${totals.flag_kill} / ${totalMatches} as avg_flag_kill,
    ${totals.flag_return} / ${totalMatches} as avg_flag_return,
    ${totals.flag_return_base} / ${totalMatches} as avg_flag_return_base,
    ${totals.flag_return_mid} / ${totalMatches} as avg_flag_return_mid,
    ${totals.flag_return_enemy_base} / ${totalMatches} as avg_flag_return_enemy_base,
    ${totals.flag_return_save} / ${totalMatches} as avg_flag_return_save,
    SUM(playtime) as playtime,

    MIN(flag_carry_time_min) as min_carry_time,
    MAX(flag_carry_time_max) as max_carry_time,
    SUM(flag_carry_time) as carry_time,
    SUM(flag_carry_time) / ${totalMatches} as avg_carry_time,
    COALESCE(SUM(flag_carry_time) / NULLIF(SUM(flag_taken) + SUM(flag_pickup), 0), 0) as avg_carry_time_single,
    SUM(flag_held) as flag_held,
    MAX(max_flag_held) as max_flag_held,
    SUM(flag_held) * 1.0 / ${totalMatches} as avg_flag_held,
    COALESCE(SUM(flag_held) / ${minutes}, 0) as epm_flag_held,
    SUM(total_matches) as total_matches
    FROM pt GROUP BY player_id${(bGroupSeasons)? ",season_id": ""}${(bGroupGametypes) ? ",gametype_id" : ""}${(bGroupMaps) ? ",map_id" : ""}`;
}

/**
 * update all time and season totals if seasonId is not 0
 * @param {*} playerIds 
 * @param {*} seasonId 
 * @returns 
 */
export function updatePlayerTotals(playerIds, seasonId){

    if(playerIds.length === 0) return;

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`SeasonID must be a valid integer`);

    const sumString = createSumQueryString("totals");


    let where = "";
    let vars = [playerIds];

    let seasonsUnions = ``;
    if(seasonId !== 0){
        //where = " AND season_id=? ";
       // vars.push(seasonId);

       seasonsUnions = `--all time
        UNION ALL ${createTotalsForPTQuery(true, false, false)}
        --gametype totals
        UNION ALL ${createTotalsForPTQuery(true, true, false)}
        --map totals
        UNION ALL ${createTotalsForPTQuery(true, false, true)}
        --map + gametypeTotals
        UNION ALL ${createTotalsForPTQuery(true, true, true)}`
    }


    const query = `WITH pt AS MATERIALIZED (SELECT c.player_id,
        c.gametype_id,
        c.map_id,
        nstats_matches.season_id,
        COUNT(*) as total_matches,
        SUM(nstats_match_players.time_on_server) as playtime,
        ${sumString}
        MIN(flag_carry_time_min) as flag_carry_time_min,
        MAX(flag_carry_time_max) as flag_carry_time_max
        FROM nstats_match_ctf AS c 
        INNER JOIN nstats_matches ON nstats_matches.id = nstats_match_players.match_id
        INNER JOIN nstats_match_players ON nstats_match_players.match_id = c.match_id AND nstats_match_players.player_id = c.player_id  
        WHERE c.player_id IN(?)${where} GROUP BY nstats_matches.season_id,c.player_id,c.gametype_id,c.map_id
    )
    
    --all time
    ${createTotalsForPTQuery(false, false, false)}
    --gametype totals
    UNION ALL ${createTotalsForPTQuery(false, true, false)}
    --map totals
    UNION ALL ${createTotalsForPTQuery(false, false, true)}
    --map + gametypeTotals
    UNION ALL ${createTotalsForPTQuery(false, true, true)}
    ${seasonsUnions}
    `;


    const result = simpleQuery(query, vars);

    insertPlayerTotals(result);
}

export function getPlayerCTFTotals(playerId, seasonId){

    const query = `SELECT ${getPlayerCTFProfileColumns()},
    nstats_gametypes.name as gametype_name,
    nstats_maps.name as map_name
    FROM nstats_player_totals_ctf 
    LEFT JOIN nstats_gametypes ON nstats_gametypes.id = nstats_player_totals_ctf.gametype_id
    LEFT JOIN nstats_maps ON nstats_maps.id = nstats_player_totals_ctf.map_id
    WHERE nstats_player_totals_ctf.player_id=? AND nstats_player_totals_ctf.season_id=?`;

    return simpleQuery(query, [playerId, seasonId]);
}

function changeCapPlayerIds(oldIds, newId){

    const queries = [
        `UPDATE nstats_ctf_caps SET 
        taken_player = IF(taken_player IN (?), ?, taken_player),
        cap_player = IF(cap_player IN (?), ?, cap_player)`,

        `UPDATE nstats_ctf_cap_kills SET
        killer_id = IF(killer_id IN (?), ?, killer_id)`,

        `UPDATE nstats_ctf_cap_suicides SET
        player_id = IF(player_id IN (?), ?, player_id)`,

        `UPDATE nstats_ctf_carry_times SET
        player_id = IF(player_id IN (?), ?, player_id)`,

        `UPDATE nstats_ctf_covers SET
        player_id = IF(player_id IN (?), ?, player_id)`
    ];

    const vars = [
        [oldIds, newId, oldIds, newId],
        [oldIds, newId],
        [oldIds, newId],
        [oldIds, newId],
        [oldIds, newId]
    ];

 
    for(let i = 0; i < queries.length; i++){

        const q = queries[i];

        const v = vars[i];

        simpleQuery(q, v);
    }
}

function insertCovers(playerManager, matchId, capId, covers){


    const insertVars = [];

    for(let i = 0; i < covers.length; i++){

        const c = covers[i];

        const playerId = playerManager.getPlayerById(c.playerId)?.masterId ?? -1;

        insertVars.push([matchId, capId, c.timestamp, playerId]);
    }

    const query = `INSERT INTO nstats_ctf_covers (match_id, cap_id, timestamp, player_id) VALUES ?`;

    bulkInsert(query, insertVars);
}

function insertCarryTimes(playerManager, matchId, mapId, gametypeId, capId, carriers){

    const insertVars = [];

    for(let i = 0; i < carriers.length; i++){

        const c = carriers[i];

        const player = playerManager.getPlayerById(c.playerId);
      
        insertVars.push([
            matchId, mapId, gametypeId, capId, player?.masterId ?? -1, c.timestamp, c.endTimestamp, c.carryTime
        ]);
    }

    const query = `INSERT INTO nstats_ctf_carry_times (match_id, map_id, gametype_id, cap_id, player_id, start_timestamp, end_timestamp, carry_time) VALUES ?`;

    bulkInsert(query, insertVars);

}


function setCapTeamTotalKills(playerManager, cap){

    const kills = {"red": 0, "blue": 0, "green": 0, "yellow": 0};

    for(let i = 0; i < cap.kills.length; i++){

        const k = cap.kills[i];

        switch(k.killerTeam){
            case 0: {   kills.red++; } break;
            case 1: {   kills.blue++; } break;
            case 2: {   kills.green++; } break;
            case 3: {   kills.yellow++; } break;
            default: { new Message(`setCapTeamKills Unknown team ${k.killerTeam}`,"warning")} break;
        }
    }

    return kills;
}


function setCapTeamTotalSuicides(cap){

    const suicides = {"red": 0, "blue": 0, "green": 0, "yellow": 0};

    for(let i = 0; i < cap.suicides.length; i++){

        const k = cap.suicides[i];

        switch(k.playerTeam){
            case 0: {   suicides.red++; } break;
            case 1: {   suicides.blue++; } break;
            case 2: {   suicides.green++; } break;
            case 3: {   suicides.yellow++; } break;
            default: { new Message(`setCapTeamSuicides Unknown team`,"warning")} break;
        }
    }

    return suicides;
}

function insertCapKills(matchId, capId, cap){

    const insertVars = [];

    const query = `INSERT INTO nstats_ctf_cap_kills (match_id, cap_id, timestamp, killer_id, killer_team) VALUES ?`;

    for(let i = 0; i < cap.kills.length; i++){

        const c = cap.kills[i];

        insertVars.push([matchId, capId, c.timestamp, c.killer, c.killerTeam]);
    }

    bulkInsert(query, insertVars);

}

function insertCapSuicides(matchId, capId, cap){

    const insertVars = [];

    const query = `INSERT INTO nstats_ctf_cap_suicides (match_id, cap_id, timestamp, player_id, player_team) VALUES ?`;

    for(let i = 0; i < cap.suicides.length; i++){

        const c = cap.suicides[i];

        insertVars.push([matchId, capId, c.timestamp, c.player, c.playerTeam]);
    }

    bulkInsert(query, insertVars);

}

function insertCap(playerManager, matchId, mapId, gametypeId, cap){

    const c = cap;

    const takenPlayer = playerManager.getPlayerById(c.takenBy)?.masterId ?? -1;
    const capPlayer = playerManager.getPlayerById(c.playerId)?.masterId ?? -1;

    const query = `INSERT INTO nstats_ctf_caps VALUES(NULL,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`;

    const kills = setCapTeamTotalKills(playerManager, cap);

    const suicides = setCapTeamTotalSuicides(cap);

   // const suicides = {"red": 0, "blue": 0, "green": 0, "yellow": 0};

    const vars = [
        matchId, mapId, gametypeId, 
        Number(c.uniqueCarriers === 1), 
        c.flagTeam, c.cappingTeam,
        c.takenTimestamp, 
        takenPlayer,
        c.timestamp,
        capPlayer,
        c.totalTime,
        c.carryTime,
        c.dropTime,
        c.drops.length,
        c.covers.length,
        c.uniqueCarriers,
        kills.red,
        kills.blue,
        kills.green,
        kills.yellow,
        suicides.red,
        suicides.blue,
        suicides.green,
        suicides.yellow
    ];

    try{

        const capId = sqlInsertReturnRowId(query, vars);

        if(capId === undefined) throw new Error("cap id is null");

        insertCovers(playerManager, matchId, capId, c.covers);
        insertCarryTimes(playerManager, matchId, mapId, gametypeId, capId, cap.carriers);
        insertCapKills(matchId, capId, cap);
        insertCapSuicides(matchId, capId, cap);

    }catch(err){

        new Message(`Failed to insert cap! ${err.toString()}`,`error`);

    
    }
}

export function insertCaps(playerManager, matchId, mapId, gametypeId, caps){

    caps.sort((a, b) =>{
        a = a.timestamp;
        b = b.timestamp;

        if(a < b) return -1;
        if(a > b) return 1;
        return 0;
    });


    for(let i = 0; i < caps.length; i++){

        const c = caps[i];

        insertCap(playerManager, matchId, mapId, gametypeId, c);
    }


}

/**
 * 
 * @param {Number} matchId 
 * @returns {Promise<Object>} keys are capIds, subKeys are playerIds, values are timestamps
 */
function getMatchCovers(matchId){

    const query = `SELECT * FROM nstats_ctf_covers WHERE match_id=? ORDER by timestamp ASC`;
    
    const result = simpleQuery(query, [matchId]);

    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        if(data[r.cap_id] === undefined){
            data[r.cap_id] = {};
        }

        if(data[r.cap_id][r.player_id] === undefined){
            data[r.cap_id][r.player_id] = [];
        }

        data[r.cap_id][r.player_id].push(r.timestamp);
    }

    return data;
}

function getMatchCarryTimes(matchId){

    const query = `SELECT cap_id,player_id,start_timestamp,end_timestamp,carry_time FROM nstats_ctf_carry_times WHERE match_id=? ORDER BY start_timestamp ASC`;

    const result = simpleQuery(query, [matchId]);

    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        if(data[r.cap_id] === undefined) data[r.cap_id] = [];

        data[r.cap_id].push({
            "player_id": r.player_id,
            "start_timestamp": r.start_timestamp,
            "end_timestamp": r.end_timestamp,
            "carry_time": r.carry_time
        });
    }

    return data;
}

function getMatchCapKills(matchId){

    const query = `SELECT cap_id,timestamp,killer_id,killer_team FROM nstats_ctf_cap_kills WHERE match_id=?`;

    const result = simpleQuery(query, [matchId]);

    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        if(data[r.cap_id] === undefined) data[r.cap_id] = [];

        data[r.cap_id].push({
            "timestamp": r.timestamp,
            "killerId": r.killer_id,
            "killerTeam": r.killer_team
        });
    }

    return data;
}

function getMatchCapSuicides(matchId){

    const query = `SELECT timestamp,cap_id,player_id,player_team FROM nstats_ctf_cap_suicides WHERE match_id=? ORDER BY timestamp ASC`;

    const result = simpleQuery(query, [matchId]);

    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        if(data[r.cap_id] === undefined) data[r.cap_id] = [];

        data[r.cap_id].push({
            "timestamp": r.timestamp,
            "playerId": r.player_id,
            "playerTeam": r.player_team
        });
    }

    return data;

}

function getMatchCaps(matchId){

    const query = `SELECT * FROM nstats_ctf_caps WHERE match_id=? ORDER BY cap_timestamp ASC`;

    const result = simpleQuery(query, [matchId]);

    if(result.length === 0) return [];


    const [covers, carryTimes, kills, suicides] = [
        getMatchCovers(matchId),
        getMatchCarryTimes(matchId),
        getMatchCapKills(matchId),
        getMatchCapSuicides(matchId)
    ];


    for(let i = 0; i < result.length; i++){

        const r = result[i];

        r.covers = covers?.[r.id] ?? [];
        r.carryTimes = carryTimes?.[r.id] ?? [];
        r.kills = kills?.[r.id] ?? [];
        r.suicides = suicides?.[r.id] ?? [];

    }

    return result;
}


export function setMatchMapGametypeIds(data){

    const query = `UPDATE nstats_match_ctf SET gametype_id=?, map_id=? WHERE match_id=?`;

    for(const [matchId, m] of Object.entries(data)){

       simpleQuery(query, [m.gametype, m.map, matchId]);
    }

}


export function getPlayerMapTotals(playerIds, mapId){

    if(playerIds.length === 0) return {};

    const query = `SELECT player_id, SUM(flag_taken) as flag_taken, SUM(flag_pickup) as flag_pickup, 
    SUM(flag_drop) as flag_drop, SUM(flag_assist) as flag_assist, SUM(flag_cover) as flag_cover,
    SUM(flag_seal) as flag_seal, SUM(flag_cap) as flag_cap, SUM(flag_kill) as flag_kill, 
    SUM(flag_return) as flag_return, SUM(flag_return_base) as flag_return_base, 
    SUM(flag_return_mid) as flag_return_mid, SUM(flag_return_enemy_base) as flag_return_enemy_base, 
    SUM(flag_return_save) as flag_return_save 
    FROM nstats_match_ctf WHERE player_id IN (?) AND map_id=? GROUP BY player_id`;

    const result = simpleQuery(query, [playerIds, mapId]);


    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        data[r.player_id] = r;
    }

    return data;
}


function recalculateTotals(seasonId, playerIds){

    updatePlayerTotals(playerIds, seasonId);
    //const gametypeTotals = await getTotalsFromMatchData();
}

function getPlayerIdsInMatch(matchId){

    const query = `SELECT DISTINCT player_id FROM nstats_match_ctf WHERE match_id=?`;
    const result = simpleQuery(query, [matchId]);

    return result.map((r) =>{
        return r.player_id;
    });
}

export function deleteMatch(seasonId, matchId){

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`seasonId must be valid integer`);

    const deleteFromTables = [
        "nstats_ctf_caps","nstats_ctf_cap_kills","nstats_ctf_cap_suicides",
        "nstats_ctf_carry_times","nstats_ctf_covers", "nstats_match_ctf"
    ];

    const bAnyData = simpleQuery(`SELECT id FROM nstats_match_ctf WHERE match_id=? LIMIT 1`, [matchId]);

    if(bAnyData.length === 0){
        return;
    }

    const playerIds = getPlayerIdsInMatch(matchId);

    for(let i = 0; i < deleteFromTables.length; i++){

        const t = deleteFromTables[i];

        simpleQuery(`DELETE FROM ${t} WHERE match_id=?`, [matchId]);
    }

    recalculateTotals(seasonId, playerIds);

    const leagueSettings = getLeagueSiteSettings();

    if(seasonId !== 0){
        ctfLeagueRecalculateSeasonAllTables(seasonId, leagueSettings);
    }

    ctfLeagueRecalculateSeasonAllTables(0, leagueSettings);

}



export function getMatchesTeamResults(matchIds){

    if(matchIds.length === 0) return {};

    const query = `SELECT id,date,playtime,team_0_score,team_1_score FROM nstats_matches WHERE id IN(?)`;

    const result = simpleQuery(query, [matchIds]);

    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        const redScore = r.team_0_score;
        const blueScore = r.team_1_score

        //draw
        let winner = -1;

        if(redScore > blueScore) winner = 0;
        if(redScore < blueScore) winner = 1;

        data[r.id] = {
            "red": redScore,
            "blue": blueScore,
            "winner": winner,
            "date": r.date,
            "playtime": r.playtime
        };

    }
    return data;
}

export function getCTFGametypes(){

    const query = `SELECT DISTINCT gametype_id FROM nstats_match_ctf`;

    const result = simpleQuery(query);

    return result.map((r) => r.gametype_id);
}

export function getCTFGametypesInSeason(seasonId){

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`seasonId must be valid integer`);

    const vars = [];
    let query = `SELECT DISTINCT gametype_id FROM nstats_match_ctf`;
    if(seasonId !== 0){
        vars.push(seasonId);
        query += ` WHERE EXISTS (
        SELECT 1 FROM nstats_matches WHERE nstats_matches.id=nstats_match_ctf.match_id AND nstats_matches.season_id=?
    )`
    }

    const result = simpleQuery(query, vars);

    return result.map((r) => r.gametype_id);
}

function createTeamTotalsMatchCTFJSON(players, teamCapIds){

    const teams = {};

    const ignore = ["totalPlayers", "capIds", "assistIds"];

    for(let i = 0; i < players.length; i++){

        const p = players[i];

        const teamName = p.team.toLowerCase();

        if(teams[teamName] === undefined){

            teams[teamName] = {...p};
            teams[teamName].totalPlayers = 1;
            teams[teamName].capIds = teamCapIds[teamName];

            delete teams[teamName].name;
            delete teams[teamName].id;
            delete teams[teamName].country;
            delete teams[teamName].team;
            delete teams[teamName].assistIds;
            continue;
        }

        const team = teams[teamName];

        team.totalPlayers++;

        for(const key of Object.keys(team)){

            if(ignore.indexOf(key) !== -1) continue;

            if(key === "returnTypes"){

                for(const rKey of Object.keys(team[key])){
                    team[key][rKey] += p[key][rKey];
                }

                continue;

            }else if(key === "flagCarryTime"){

                for(const fKey of Object.keys(team[key])){

                    const playerValue = p[key][fKey];
                    const teamValue = team[key][fKey];
                    const teamPlayerCount = team.totalPlayers;

                    if(fKey === "total"){

                        team[key][fKey] += playerValue;

                        if(team[key][fKey] > 0){

                            team[key].average = team[key][fKey] / teamPlayerCount;
                        }

                    }else if(fKey === "min"){

                        if(teamValue > playerValue && playerValue >= 0){
                            team[key][fKey] = playerValue;
                        }

                    }else if(fKey === "max"){

                        if(teamValue < playerValue){
                            team[key][fKey] = playerValue;
                        }
                    }
                }

                continue;
            }
            //anything else
            team[key] += p[key];
        }
    }

    return teams;
}

function getCapAssistPlayers(matchId){

    const query = `SELECT cap_id,player_id,carry_time FROM nstats_ctf_carry_times WHERE match_id=? ORDER BY cap_id ASC, start_timestamp ASC`;

    const  result = simpleQuery(query, [matchId]);

    console.log(result);
}

/**
 * 
 * @param {Array<Object>} carryTimes 
 * @param {*} ignorePlayer player to ignore from list normally the player that capped the flag
 * @returns 
 */
function getAssistPlayersFromCarryTimes(carryTimes, ignorePlayer){

    const assists = new Set();

    for(let i = 0; i < carryTimes.length; i++){

        if(carryTimes[i].player_id === ignorePlayer) continue;

        assists.add(carryTimes[i].player_id);
    }

    return [...assists];
}



/**
 * 
 * @param {number} id 
 * @param {object} players id: name 
 * @returns 
 */
function getMatchCTFCapsJSON(id, players){

    const query = `SELECT id,cap_type,flag_team,
    taken_timestamp,cap_timestamp,taken_player,cap_player,cap_time,carry_time,capping_team,
    drop_time,total_drops,total_covers,unique_carriers,red_kills,
    blue_kills,green_kills,yellow_kills,red_suicides,blue_suicides,green_suicides,yellow_suicides
    FROM nstats_ctf_caps
    WHERE match_id=? ORDER BY cap_timestamp ASC`;

    const result = simpleQuery(query, [id]);

    const covers = getMatchCovers(id);
    const carryTimes = getMatchCarryTimes(id);

    if(result.length === 0) return [];

    const playerCapIds = {};
    const teamCapIds = {"red": [], "blue": [], "green": [], "yellow": []};
    const playerAssistIds = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        if(playerCapIds[r.cap_player] === undefined){
            playerCapIds[r.cap_player] = [];
        }

        playerCapIds[r.cap_player].push(r.id);

        r.coverPlayers = [];

        if(covers[r.id] !== undefined){
            r.coverPlayers = Object.keys(covers[r.id]).map((p) =>{
                return {"name": players?.[p] ?? "Not Found", "totalCovers": covers[r.id][p].length, "timestamps": [...covers[r.id][p]]};
            });
        }

        r.carryInfo = carryTimes[r.id];

        r.cap_type = (r.cap_type === 1) ? "Solo" : "Assisted";
        r.cap_player_id = r.cap_player;
        r.taken_player_id = r.taken_player;

        r.cap_player = players?.[r.cap_player] ?? "Not Found";
        r.taken_player = players?.[r.taken_player] ?? "Not Found";

        r.taken_timestamp = r.taken_timestamp;
        r.cap_timestamp = r.cap_timestamp;

        r.flag_team = getTeamName(r.flag_team).toLowerCase();
        const capTeamName = getTeamName(r.capping_team).toLowerCase();
        r.capping_team = capTeamName;
        teamCapIds[capTeamName].push(r.id);

        r.assistsBy = [];

        if(r.unique_carriers > 1){

            const assists = getAssistPlayersFromCarryTimes(carryTimes[r.id], r.cap_player_id);  

            playerAssistIds[r.id] = assists;

            r.assistsBy = assists.map((pId) =>{
                return players[pId] ?? "Not Found";
            });
        }

        toJSONAPIKeyNames(r);

        for(let x = 0; x < r.carryInfo.length; x++){

            r.carryInfo[x].name = players[r.carryInfo[x].player_id] ?? "Not Found";
            delete r.carryInfo[x].player_id;
            toJSONAPIKeyNames(r.carryInfo[x]);   
        }    
    }

    return {"caps": result, playerCapIds, teamCapIds, playerAssistIds};
}


export function getMatchCTFJSON(id){

    const columns = [
        "player_id", "flag_taken",
        "flag_pickup", "flag_drop",
        "flag_assist", "flag_cover",
        "flag_seal", "flag_cap",
        "flag_kill", "flag_return",
        "flag_return_base", "flag_return_mid",
        "flag_return_enemy_base", "flag_return_save",
        "flag_carry_time", "flag_carry_time_min",
        "flag_carry_time_max","flag_held","flag_carry_time_avg"
    ];

    const table = "nstats_match_ctf";

    let query = `SELECT `;

    for(let i = 0; i < columns.length; i++){

        const c = columns[i];
        query += `${table}.${c},`;      
    }

    query += `nstats_players.name as name,
    nstats_players.country as country,
    nstats_match_players.team as team
    FROM ${table}
    LEFT JOIN nstats_players ON nstats_players.id = nstats_match_ctf.player_id 
    LEFT JOIN nstats_match_players ON nstats_match_players.player_id = nstats_match_ctf.player_id AND nstats_match_players.match_id=?
    WHERE ${table}.match_id=?`;

    const result = simpleQuery(query, [id, id]);

    if(result.length === 0){
        return {"error": "Not a CTF Match."};
    }

    const players = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];
        r.capIds = [];
        r.assistIds = [];

        if(players[r.player_id] === undefined){
            players[r.player_id] = r.name;
        }

        r.team = getTeamName(r.team);

        toJSONAPIKeyNames(r);

    }

    const {caps, playerCapIds, teamCapIds, playerAssistIds} = getMatchCTFCapsJSON(id, players);

    const teams = createTeamTotalsMatchCTFJSON(result, teamCapIds);

    for(const [playerId, capIds] of Object.entries(playerCapIds)){

        for(let i = 0; i < result.length; i++){

            const r = result[i];

            if(r.id == playerId){
                r.capIds = [...capIds];
                break;
            }
        }
    }

    for(const [capId, assistPlayers] of Object.entries(playerAssistIds)){

        for(let i = 0; i < result.length; i++){

            const r = result[i];
            
            if(assistPlayers.indexOf(r.id) !== -1){
                r.assistIds.push(parseInt(capId));
            }
        }
    }

    return {teams, caps, "players": result};
}


export function getMatchLadderJSON(id){

    const match = getMatchBasicTeamGame(id);

    if(match === null){
        throw new Error("Match doesn't exist");
    }

    const mt = "nstats_match_ctf";
    const pmt = "nstats_match_players";
    const pt = "nstats_players";

    const bIncludeMostUsedName = bIncludeMostUsedNameByHWID("match");

    const query = `SELECT 
    ${mt}.player_id,
    ${mt}.flag_taken,
    ${mt}.flag_pickup,
    ${mt}.flag_drop,
    ${mt}.flag_assist,
    ${mt}.flag_cover,
    ${mt}.flag_seal,
    ${mt}.flag_cap,
    ${mt}.flag_kill,
    ${mt}.flag_return,
    ${mt}.flag_return_save,
    ${pmt}.country,
    ${pmt}.team,
    ${pmt}.match_result,
    ${(bIncludeMostUsedName) ? `${pmt}.hwid,` : ""}
    ${pt}.name,
    ${pt}.hash
    FROM nstats_match_ctf
    LEFT JOIN ${pmt} ON ${pmt}.player_id = ${mt}.player_id AND ${pmt}.match_id = ?
    LEFT JOIN nstats_players ON nstats_players.id = ${mt}.player_id
    WHERE ${mt}.match_id=? AND ${pmt}.bot=0 AND ${pmt}.spectator=0`;

    const result = simpleQuery(query, [id, id]);

    const players = [];

    

    const uniqueHWIDS = new Set();

    for(let i = 0; i < result.length; i++){

        players.push(toJSONAPIKeyNames(result[i], {"flag_return_save": "flagSave"}));

        if(bIncludeMostUsedName){
            if(result[i].hwid !== "" && result[i].hwid.toLowerCase() !== "n/a"){
                uniqueHWIDS.add(result[i].hwid);
            }
        }

       // delete result[i].hwid;
        result[i].team = getTeamName(result[i].team);
        result[i].matchResult = toMatchResultString(result[i].matchResult);
    }

    if(bIncludeMostUsedName){
        const commonNames = getMostCommonNameUsedByHWIDS([...uniqueHWIDS]);


        for(let i = 0; i < players.length; i++){

            players[i].mostUsedNameByHWID = commonNames[players[i].hwid] ?? null;
            delete players[i].hwid;
        }
    }

    return {...match, players};
}



export function getCTFPlayersAverages(playerIds, gametypeId, mapId, seasonId){

    if(playerIds.length === 0) return {};

    const columns = [
        "flag_taken",
        "flag_pickup",
        "flag_drop",
        "flag_assist",
        "flag_cover",
        "flag_seal",
        "flag_cap",
        "flag_kill",
        "flag_return",
        "flag_return_base",
        "flag_return_mid",
        "flag_return_enemy_base",
        "flag_return_save",
        "flag_held"
    ];

    let query = `SELECT player_id,playtime,total_matches,`;

    for(let i = 0; i < columns.length; i++){

        const c = columns[i];

        query += `max_${c},avg_${c},epm_${c}`;
        if(i < columns.length - 1) query += `,`;
    }

    query += `,carry_time,min_carry_time,avg_carry_time,avg_carry_time_single,max_carry_time`



    query += ` FROM nstats_player_totals_ctf WHERE player_id IN (?) AND gametype_id=? AND map_id=? AND season_id=?`;

    const result = simpleQuery(query, [playerIds, gametypeId, mapId, seasonId]);

    

    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        data[r.player_id] = (({player_id,...newData}) => newData)(r)
    }

    return data;
}


export function ctfGetAllUniqueGametypesAndMaps(){

    const gametypeQuery = `SELECT DISTINCT gametype_id FROM nstats_match_ctf`;
    const mapQuery = `SELECT DISTINCT map_id FROM nstats_match_ctf`;

    const [gametypeResult, mapResult] = [
        simpleQuery(gametypeQuery), simpleQuery(mapQuery)
    ];

    const gametypeIds = gametypeResult.map((r) => { return r.gametype_id});
    const mapIds = mapResult.map((r) => { return r.map_id});

    return {gametypeIds, mapIds}
}


/**
 * Will mark any gametype or map as ctf if there is any ctf data for the match target
 */
export function ctfSetGametypesMapsAsBCTF(){

    const {gametypeIds: gametypes, mapIds: maps} = ctfGetAllUniqueGametypesAndMaps();

    if(gametypes.length > 0){
        const gametypeQuery = "UPDATE nstats_gametypes SET b_ctf=1 WHERE id IN(?)";

        simpleQuery(gametypeQuery, [gametypes]);
    }

    if(maps.length > 0){
        const mapQuery = "UPDATE nstats_maps SET b_ctf=1 WHERE id IN(?)";

        simpleQuery(mapQuery, [maps]);
    }
}


export function ctfGetAllPlayerIdsInSeason(seasonId){

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`seasonId must be a valid integer`);

    const query = `SELECT DISTINCT player_id FROM nstats_match_ctf WHERE EXISTS(
    SELECT 1 FROM nstats_matches WHERE nstats_matches.id = nstats_match_ctf.match_id AND nstats_matches.season_id=?)`;

    const result = simpleQuery(query, [seasonId]);

    return result.map((r) => r.player_id);
}


export function ctfRecalculatePlayerTotals(seasonId){

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`seasonId must be valid itneger`);

    const playerIds = ctfGetAllPlayerIdsInSeason(seasonId);
   
    updatePlayerTotals(playerIds, seasonId);
}



/**
 * Change player ids via match_id and player_id check
 * @param {Array<Object>} must have matchId, oldPlayerId, newPlayerId
 */
export function ctfChangePlayerMatchIds(targets){


    /**
     X nstats_match_ctf
     X nstats_ctf_caps
     X nstats_ctf_covers
     X nstats_ctf_carry_times
     X nstats_ctf_cap_kills
     X nstats_ctf_cap_suicides
     */

    const matchQuery = `UPDATE nstats_match_ctf SET player_id=? WHERE match_id=? AND player_id=?`;
    const capsQuery = `UPDATE nstats_ctf_caps SET 
    taken_player = IF(taken_player=?, ?, taken_player), 
    cap_player = IF(cap_player=?, ?, cap_player) WHERE match_id=?`;

    const coversQuery = `UPDATE nstats_ctf_covers SET player_id=? WHERE match_id=? AND player_id=?`;
    const carryQuery = `UPDATE nstats_ctf_carry_times SET player_id=? WHERE match_id=? AND player_id=?`;
    const capKillsQuery = `UPDATE nstats_ctf_cap_kills SET killer_id=? WHERE match_id=? AND killer_id=?`;
    const suicideQuery = `UPDATE nstats_ctf_cap_suicides SET player_id=? WHERE match_id=? AND player_id=?`;

    const matchVars = [];
    const capsVars = [];
  

    for(let i = 0; i < targets.length; i++){

        const t = targets[i];

        matchVars.push([t.newPlayerId, t.matchId, t.oldPlayerId]);
        capsVars.push([t.oldPlayerId, t.newPlayerId, t.oldPlayerId, t.newPlayerId, t.matchId]);
       
    }

    bulkUpdate(matchQuery, matchVars);
    bulkUpdate(capsQuery, capsVars);

    //reuse matchVars as same query layout
    bulkUpdate(coversQuery, matchVars);
    bulkUpdate(carryQuery, matchVars);
    bulkUpdate(capKillsQuery, matchVars);
    bulkUpdate(suicideQuery, matchVars);

}


function lazyCreateSumMax(){

    const targets = [
    "flag_taken",
    "max_flag_taken",
    "flag_pickup", 
    "max_flag_pickup", 
    "flag_drop", 
    "max_flag_drop", 
    "flag_assist", 
    "max_flag_assist", 
    "flag_cover",
    "max_flag_cover", 
    "flag_seal", 
    "max_flag_seal", 
    "flag_cap", 
    "max_flag_cap", 
    "flag_kill", 
    "max_flag_kill", 
    "flag_return", 
    "max_flag_return", 
    "flag_return_base", 
    "max_flag_return_base", 
    "flag_return_mid", 
    "max_flag_return_mid", 
    "flag_return_enemy_base", 
    "max_flag_return_enemy_base", 
    "flag_return_save", 
    "max_flag_return_save", 
    ];


    return targets.map((t) =>{

        if(t.startsWith("max_")) return `MAX(${t}) as ${t}`;
        return `SUM(${t}) as ${t}`
    });
}

function createPlayerTotalsUnion(bGroupSeasons, bGroupGametypes, bGroupMaps){

    //round mins to at least 1 minute

    const minutes = `COALESCE(CEIL(SUM(total_playtime) / 60), 1)`;
    const totalMatches = `SUM(total_matches)`;

    let where = ``;

    //not doing this will cause duplicate data and season_id=0 is calculated when bGroupSeasons=false
    if(bGroupSeasons){
        where += ` season_id!=0`;
    }


    if(where !== "") where = `WHERE ${where}`;

    return `SELECT NULL as id, player_id, 
    ${(bGroupGametypes) ? "gametype_id" : "0 as gametype_id" }, 
    ${(bGroupMaps) ? "map_id" : "0 as map_id" }, 
    SUM(total_matches) as total_matches, 
    SUM(flag_taken) as flag_taken, 
    MAX(max_flag_taken) as max_flag_taken, 
    SUM(flag_pickup) as flag_pickup,
    MAX(max_flag_pickup) as max_flag_pickup,
    SUM(flag_drop) as flag_drop,
    MAX(max_flag_drop) as max_flag_drop,
    SUM(flag_assist) as flag_assist,
    MAX(max_flag_assist) as max_flag_assist,
    SUM(flag_cover) as flag_cover,
    MAX(max_flag_cover) as max_flag_cover,
    SUM(flag_seal) as flag_seal,
    MAX(max_flag_seal) as max_flag_seal,
    SUM(flag_cap) as flag_cap,
    MAX(max_flag_cap) as max_flag_cap,
    SUM(flag_kill) as flag_kill,
    MAX(max_flag_kill) as max_flag_kill,
    SUM(flag_return) as flag_return,
    MAX(max_flag_return) as max_flag_return,
    SUM(flag_return_base) as flag_return_base,
    MAX(max_flag_return_base) as max_flag_return_base,
    SUM(flag_return_mid) as flag_return_mid,
    MAX(max_flag_return_mid) as max_flag_return_mid,
    SUM(flag_return_enemy_base) as flag_return_enemy_base,
    MAX(max_flag_return_enemy_base) as max_flag_return_enemy_base,
    SUM(flag_return_save) as flag_return_save,
    MAX(max_flag_return_save) as max_flag_return_save,
    SUM(flag_taken) * 1.0 / ${totalMatches} as avg_flag_taken, 
    SUM(flag_pickup) * 1.0 / ${totalMatches} as avg_flag_pickup, 
    SUM(flag_drop) * 1.0 / ${totalMatches} as avg_flag_drop, 
    SUM(flag_assist) * 1.0 / ${totalMatches} as avg_flag_assist, 
    SUM(flag_cover) * 1.0 / ${totalMatches} as avg_flag_cover, 
    SUM(flag_seal) * 1.0 / ${totalMatches} as avg_flag_seal, 
    SUM(flag_cap) * 1.0 / ${totalMatches} as avg_flag_cap, 
    SUM(flag_kill) * 1.0 / ${totalMatches} as avg_flag_kill, 
    SUM(flag_return) * 1.0 / ${totalMatches} as avg_flag_return, 
    SUM(flag_return_base) * 1.0 / ${totalMatches} as avg_flag_return_base, 
    SUM(flag_return_mid) * 1.0 / ${totalMatches} as avg_flag_return_mid, 
    SUM(flag_return_enemy_base) * 1.0 / ${totalMatches} as avg_flag_return_enemy_base, 
    SUM(flag_return_save) * 1.0 / ${totalMatches} as avg_flag_return_save, 
    SUM(total_playtime) as total_playtime, 
    SUM(flag_taken) * 1.0 / ${minutes} as epm_flag_taken, 
    SUM(flag_pickup) * 1.0 / ${minutes} as epm_flag_pickup, 
    SUM(flag_drop) * 1.0 / ${minutes} as epm_flag_drop, 
    SUM(flag_assist) * 1.0 / ${minutes} as epm_flag_assist, 
    SUM(flag_cover) * 1.0 / ${minutes} as epm_flag_cover, 
    SUM(flag_seal) * 1.0 / ${minutes} as epm_flag_seal, 
    SUM(flag_cap) * 1.0 / ${minutes} as epm_flag_cap, 
    SUM(flag_kill) * 1.0 / ${minutes} as epm_flag_kill, 
    SUM(flag_return) * 1.0 / ${minutes} as epm_flag_return, 
    SUM(flag_return_base) * 1.0 / ${minutes} as epm_flag_return_base, 
    SUM(flag_return_mid) * 1.0 / ${minutes} as epm_flag_return_mid, 
    SUM(flag_return_enemy_base) * 1.0 / ${minutes} as epm_flag_return_enemy_base, 
    SUM(flag_return_save) * 1.0 / ${minutes} as epm_flag_return_save, 
    ${(bGroupSeasons) ? "season_id" : "0 as season_id"}, 
    SUM(flag_carry_time) as carry_time, 
    MIN(flag_carry_time_min) as min_carry_time, 
    SUM(flag_carry_time) / ${totalMatches} as avg_carry_time, 
    COALESCE(SUM(flag_carry_time) / NULLIF(SUM(flag_held), 0), 0) as avg_carry_time_single, 
    MAX(flag_carry_time_max) as max_carry_time, 
    SUM(flag_held) as flag_held, 
    MAX(max_flag_held) as max_flag_held, 
    SUM(flag_held) / ${totalMatches} as avg_flag_held, 
    SUM(flag_held) / ${minutes} as epm_flag_held
    
    FROM player_totals
    ${where}
    GROUP BY player_id${(bGroupSeasons) ? ",season_id" : ""}
    ${(bGroupGametypes) ? ",gametype_id" : ""}
    ${(bGroupMaps) ? ",map_id" : ""}
    `;
    
}


export function ctfDeleteAllPlayerTotals(){

    sqliteDeleteTable("player_totals_ctf");
}

export function ctfRecalculateAllPlayerTotals(bSkipTransaction){


    if(!bSkipTransaction){
        simpleQuery("BEGIN TRANSACTION");
    }

    try{

        ctfDeleteAllPlayerTotals();

        const query = `WITH player_totals AS (
            SELECT pmc.map_id, pmc.gametype_id, pmc.player_id, m.season_id,
            COUNT(*) as total_matches,
            SUM(pm.time_on_server) as total_playtime,
            SUM(pmc.flag_taken) as flag_taken, 
            MAX(pmc.flag_taken) as max_flag_taken, 
            SUM(pmc.flag_pickup) as flag_pickup, 
            MAX(pmc.flag_pickup) as max_flag_pickup, 
            SUM(pmc.flag_drop) as flag_drop, 
            MAX(pmc.flag_drop) as max_flag_drop, 
            SUM(pmc.flag_assist) as flag_assist, 
            MAX(pmc.flag_assist) as max_flag_assist, 
            SUM(pmc.flag_cover) as flag_cover, 
            MAX(pmc.flag_cover) as max_flag_cover, 
            SUM(pmc.flag_seal) as flag_seal, 
            MAX(pmc.flag_seal) as max_flag_seal, 
            SUM(pmc.flag_cap) as flag_cap, 
            MAX(pmc.flag_cap) as max_flag_cap, 
            SUM(pmc.flag_kill) as flag_kill, 
            MAX(pmc.flag_kill) as max_flag_kill, 
            SUM(pmc.flag_return) as flag_return, 
            MAX(pmc.flag_return) as max_flag_return, 
            SUM(pmc.flag_return_base) as flag_return_base, 
            MAX(pmc.flag_return_base) as max_flag_return_base, 
            SUM(pmc.flag_return_mid) as flag_return_mid, 
            MAX(pmc.flag_return_mid) as max_flag_return_mid, 
            SUM(pmc.flag_return_enemy_base) as flag_return_enemy_base, 
            MAX(pmc.flag_return_enemy_base) as max_flag_return_enemy_base, 
            SUM(pmc.flag_return_save) as flag_return_save, 
            MAX(pmc.flag_return_save) as max_flag_return_save, 
            SUM(pmc.flag_carry_time) as flag_carry_time, 
            MAX(pmc.flag_carry_time) as max_flag_carry_time, 
            MIN(pmc.flag_carry_time_min) as flag_carry_time_min, 
            MAX(pmc.flag_carry_time_max) as flag_carry_time_max, 
            SUM(pmc.flag_held) as flag_held, 
            MAX(pmc.flag_held) as max_flag_held
            FROM nstats_match_ctf as pmc
            INNER JOIN nstats_matches as m ON m.id = pmc.match_id
            INNER JOIN nstats_match_players as pm ON pm.player_id = pmc.player_id AND pm.match_id = pmc.match_id
            GROUP BY m.season_id,pmc.gametype_id,pmc.map_id,pmc.player_id
        ) INSERT INTO nstats_player_totals_ctf 
        ${createPlayerTotalsUnion(false, false, false)}
        UNION ALL ${createPlayerTotalsUnion(false, false, true)}
        UNION ALL ${createPlayerTotalsUnion(false, true, false)}
        UNION ALL ${createPlayerTotalsUnion(false, true, true)}
        UNION ALL ${createPlayerTotalsUnion(true, false, false)}
        UNION ALL ${createPlayerTotalsUnion(true, false, true)}
        UNION ALL ${createPlayerTotalsUnion(true, true, false)}
        UNION ALL ${createPlayerTotalsUnion(true, true, true)}`;


       simpleQuery(query);

        if(!bSkipTransaction){
            simpleQuery("COMMIT");
        }

    }catch(err){
        console.trace(err);
        simpleQuery("ROLLBACK");
    }
}