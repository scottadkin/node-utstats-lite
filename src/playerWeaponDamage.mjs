import { bulkInsert, simpleQuery } from "./database.mjs";
import Message from "./message.mjs";


export function insertPlayerDamageWeaponStats(matchId, gametypeId, mapId, playerStats, playerManager){

    const insertVars = [];

    for(const [playerId, stats] of Object.entries(playerStats)){


        for(const [weaponId, damage] of Object.entries(stats)){

            const player = playerManager.getPlayerByMasterId(playerId);
            if(player === null){
                new Message(`Failed to getPlayer: playerWeaponDamage.insertPlayerDamageWeaponStats`, "warning");
                continue;
            }
            insertVars.push([matchId, player.playtime, gametypeId, mapId, playerId, weaponId, damage.damage ]);
        }
    }

    const query = `INSERT INTO nstats_match_player_weapon_damage (match_id, playtime, gametype_id, map_id, player_id,weapon_id,damage) VALUES ?`;

    bulkInsert(query, insertVars);
    
}


export function getMatchWeaponDamage(matchId){

    const query = `SELECT * FROM nstats_match_player_weapon_damage WHERE match_id=?`;

    return simpleQuery(query, [matchId]);
}


export function getPlayerWeaponDamageTotals(playerId, seasonId){

    const dT = `nstats_player_totals_weapon_damage`;
    const wT = `nstats_weapons`;
    const gT = `nstats_gametypes`;
    const mT = `nstats_maps`;

    const query = `SELECT 
    ${dT}.total_matches,
    ${dT}.total_playtime,
    ${dT}.gametype_id,
    ${dT}.map_id,
    ${dT}.weapon_id,
    ${dT}.damage,
    ${dT}.max_damage,
    ${dT}.avg_damage,
    ${dT}.damage_per_minute,
    IF(${dT}.weapon_id = 0, 'All', ${wT}.name) as weapon_name, 
    IF(${dT}.gametype_id = 0, 'All', ${gT}.name) as gametype_name, 
    IF(${dT}.map_id = 0, 'All', ${mT}.name) as map_name 
    FROM ${dT} 
    LEFT JOIN ${wT} on ${wT}.id = ${dT}.weapon_id
    LEFT JOIN ${gT} on ${gT}.id = ${dT}.gametype_id
    LEFT JOIN ${mT} on ${mT}.id = ${dT}.map_id
    WHERE ${dT}.player_id=? AND ${dT}.season_id=?`;

    return simpleQuery(query, [playerId, seasonId]);
}

export function updatePlayerWeaponDamageTotals(playerIds, seasonId){
  
    if(playerIds.length === 0) return;


    let seasonUnions = ``;

    //if seasonId is 0 there are no affected season data and this part can be skipped
    //otherwise we will be updating the same data 2 times
    if(seasonId !== 0){

        seasonUnions = `--seasons gametypes maps
        UNION ALL ${createTotalUnionQuery(true, true, true)}
        --seasons maps
        UNION ALL ${createTotalUnionQuery(true, false, true)}
        --seasons gametypes
        UNION ALL ${createTotalUnionQuery(true, true, false)}
        --seasons all time
        UNION ALL ${createTotalUnionQuery(true, false, false)}`;
    }

    const query = `WITH pt AS MATERIALIZED (SELECT
    mwd.player_id,
    COUNT(*) as total_matches,
    SUM(mwd.playtime) as total_playtime, 
    mwd.gametype_id,
    mwd.map_id,
    mwd.weapon_id, 
    SUM(mwd.damage) as total_damage, 
    MAX(mwd.damage) as max_damage,
    m.season_id
    FROM nstats_match_player_weapon_damage AS mwd
    INNER JOIN nstats_matches as m ON mwd.match_id = m.id
    WHERE mwd.player_id IN (?)
    GROUP BY mwd.player_id,mwd.gametype_id,mwd.map_id,mwd.weapon_id)
    
    INSERT INTO nstats_player_totals_weapon_damage

    ${createTotalUnionQuery(false, true, true)}
    UNION ALL ${createTotalUnionQuery(false, false, true)}
    UNION ALL ${createTotalUnionQuery(false, true, false)}
    UNION ALL ${createTotalUnionQuery(false, false, false)}

    ${seasonUnions}
    
    ON CONFLICT(player_id,season_id,gametype_id,map_id,weapon_id) DO
    UPDATE SET 
    total_matches = excluded.total_matches,
    total_playtime = excluded.total_playtime,
    damage = excluded.damage,
    max_damage = excluded.max_damage,
    avg_damage = excluded.avg_damage,
    damage_per_minute = excluded.damage_per_minute
    WHERE player_id=excluded.player_id AND season_id=excluded.season_id AND gametype_id=excluded.gametype_id AND map_id=excluded.map_id AND weapon_id=excluded.weapon_id
    `;

    simpleQuery(query, [playerIds]);


}


function deletePlayerTotals(seasonId){

    const query = `DELETE FROM nstats_player_totals_weapon_damage WHERE season_id=?`;

    simpleQuery(query, [seasonId]);
}



function createTotalUnionQuery(bGroupSeasons, bGroupGametypes, bGroupMaps){

    const totalDamage = `SUM(total_damage)`;
    const totalMatches = `SUM(total_matches)`;
    const minutes = `(SUM(total_playtime) / 60)`


    let where = ``;

    //bGroupSeasons = false creates this data for us
    if(bGroupSeasons){
        where = `WHERE season_id!=0`;
    }

    return `
    SELECT NULL as id,
    player_id,
    ${(bGroupSeasons) ? "season_id" : "0 as season_id"},
    ${(bGroupGametypes) ? "gametype_id" : "0 as gametype_id"},
    ${(bGroupMaps) ? "map_id" : "0 as map_id"},
    weapon_id,
    ${totalMatches} as total_matches,
    SUM(total_playtime) as total_playtime,
    ${totalDamage} as damage,
    MAX(max_damage) as max_damage,
    ${totalDamage} * 1.0 / ${totalMatches} as avg_damage,
    COALESCE(${totalDamage} * 1.0 / NULLIF(${minutes},0), 0) as damage_per_minute
    FROM pt
    ${where}
    GROUP BY player_id,weapon_id
    ${(bGroupSeasons) ? ",season_id" : ""}
    ${(bGroupGametypes) ? ",gametype_id" : ""}
    ${(bGroupMaps) ? ",map_id" : ""}
    `;
}

function createTotalsCTE(seasonId){

    let where = ``;

    if(seasonId !== null){
        where = `WHERE m.season_id=?`;
    }

    return `WITH pt AS (SELECT
    mwd.player_id,
    COUNT(*) as total_matches,
    SUM(mwd.playtime) as total_playtime, 
    mwd.gametype_id,
    mwd.map_id,
    mwd.weapon_id, 
    SUM(mwd.damage) as total_damage, 
    MAX(mwd.damage) as max_damage,
    m.season_id
    FROM nstats_match_player_weapon_damage AS mwd
    INNER JOIN nstats_matches as m ON mwd.match_id = m.id
    ${where}
    GROUP BY mwd.player_id,mwd.gametype_id,mwd.map_id,mwd.weapon_id)`
}

function calculateSeasonTotals(seasonId){


    const query = `
    ${createTotalsCTE(seasonId)}
    --season all time
    INSERT INTO nstats_player_totals_weapon_damage ${createTotalUnionQuery(true, false, false)}
    --season gametypes
    UNION ALL ${createTotalUnionQuery(true, true, false)}
    --season maps
    UNION ALL ${createTotalUnionQuery(true, false, true)}
    --season gametype + maps
    UNION ALL ${createTotalUnionQuery(true, true, true)}`;

   simpleQuery(query, [seasonId]);


}


export function playerWeaponDamageRecalculateSeasonTotals(seasonId){

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`seasonId must be valid integer`);

    deletePlayerTotals(seasonId);

    calculateSeasonTotals(seasonId);

}

export function playerWeaponDamageDeleteAll(){

    simpleQuery(`DELETE FROM nstats_player_totals_weapon_damage`);
    //reset auto increment 
    simpleQuery(`DELETE FROM SQLITE_SEQUENCE WHERE name='nstats_player_totals_weapon_damage'`);
}

export function playerWeaponDamageRecalculateAll(bSkipTransaction){


    if(!bSkipTransaction){
        simpleQuery("BEGIN TRANSACTION");
    }

    try{

        playerWeaponDamageDeleteAll();

        const query = `${createTotalsCTE(null)}
        --season all time
        INSERT INTO nstats_player_totals_weapon_damage  ${createTotalUnionQuery(true, false, false)}
        --season gametypes
        UNION ALL ${createTotalUnionQuery(true, true, false)}
        --season maps
        UNION ALL ${createTotalUnionQuery(true, false, true)}
        --season gametype + maps
        UNION ALL ${createTotalUnionQuery(true, true, true)}

        -- alltime
        UNION ALL ${createTotalUnionQuery(false, false, false)}
        -- alltime maps
        UNION ALL ${createTotalUnionQuery(false, false, true)}
        --alltime gametypes
        UNION ALL ${createTotalUnionQuery(false, true, false)}
        --alltime gametypes + maps
        UNION ALL ${createTotalUnionQuery(false, true, true)}`;

        simpleQuery(query);

        if(!bSkipTransaction){
            simpleQuery("COMMIT");
        }

    }catch(err){

        console.trace(err);

        if(!bSkipTransaction){
            simpleQuery("ROLLBACK");
        }
    }
    
}

