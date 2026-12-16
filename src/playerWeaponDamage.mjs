import { bulkInsert, simpleQuery, sqlInsertOnDuplicateUpdate } from "./database.mjs";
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

    const dT = `nstats_totals_player_weapon_damage`;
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



////////////////////////////////////////////////////////rewrite updateplayer totals to just usql sql
////////////////////////////////////////////////////////rewrite updateplayer totals to just usql sql
////////////////////////////////////////////////////////rewrite updateplayer totals to just usql sql
////////////////////////////////////////////////////////rewrite updateplayer totals to just usql sql
////////////////////////////////////////////////////////rewrite updateplayer totals to just usql sql
////////////////////////////////////////////////////////rewrite updateplayer totals to just usql sql
class PlayerWeaponDamageTotals{

    constructor(playerIds, seasonId, gametypeId, mapId){

        this.playerIds = playerIds;
        this.seasonId = parseInt(seasonId);
        if(this.seasonId !== this.seasonId) throw new Error(`seasonId must be valid integer`);
        this.gametypeId = gametypeId;
        this.mapId = mapId;

        this.rawData = [];
        this.totals = {};
    }

    updateTotals(playerId, gametypeId, mapId, weaponId, data){

        //playerId => gametypeId => mapId => weaponId

        if(this.totals[playerId] === undefined){

            this.totals[playerId] = {};
        }

        //
        if(this.totals[playerId][gametypeId] === undefined){
            this.totals[playerId][gametypeId] = {};
        }

        if(this.totals[playerId][gametypeId][mapId] === undefined){

            this.totals[playerId][gametypeId][mapId] = {};
        }

        if(this.totals[playerId][gametypeId][mapId][weaponId] === undefined){

            this.totals[playerId][gametypeId][mapId][weaponId] = {
                "playtime": 0,
                "totalMatches": 0,
                "damage": 0,
                "maxDamage": 0,
                "avgDamage": 0,
                "dpm": 0
            };
        }


        const t = this.totals[playerId][gametypeId][mapId][weaponId];

        t.playtime += data.playtime;
        t.totalMatches += data.total_matches;
        t.damage += data.total_damage;
        if(t.maxDamage < data.max_damage) t.maxDamage = data.max_damage;

        if(t.damage > 0 && t.totalMatches > 0){
            t.avgDamage = t.damage / t.totalMatches;
        }

        if(t.playtime > 0 && t.damage > 0){

            
            t.dpm = t.damage /( t.playtime / 60);
        }


    }

    calcAllTotals(){


        for(let i = 0; i < this.rawData.length; i++){

            const d = this.rawData[i];

            //weaponID 0 is already in the match table

            this.updateTotals(d.player_id, d.gametype_id, d.map_id, d.weapon_id, d);

            this.updateTotals(d.player_id, 0, d.map_id, d.weapon_id, d);
            this.updateTotals(d.player_id, d.gametype_id, 0, d.weapon_id, d);

            this.updateTotals(d.player_id, 0, 0, d.weapon_id, d);

        }

       // console.log(this.totals);

        const insertVars = [];

        for(const [playerId, gametypeData] of Object.entries(this.totals)){

            for(const [gametypeId, mapData] of Object.entries(gametypeData)){

                for(const [mapId, weaponData] of Object.entries(mapData)){

                    
                    for(const [weaponId, data] of Object.entries(weaponData)){
                       // console.log(playerId, gametypeId, mapId, weaponId);
                        insertVars.push([
                            playerId, data.totalMatches, data.playtime, gametypeId, 
                            mapId, weaponId, data.damage, data.maxDamage, data.avgDamage, data.dpm,
                            this.seasonId
                        ]);
                    }
                }
            }
        }
        //console.log(insertVars);

        sqlInsertOnDuplicateUpdate(
        "nstats_totals_player_weapon_damage", 
        [   "player_id", "total_matches", "total_playtime", 
            "gametype_id", "map_id", "weapon_id", "damage", "max_damage", "avg_damage", "damage_per_minute",
            "season_id"
        ]
        , insertVars, "player_id,season_id, gametype_id,map_id,weapon_id")
        
    }

    init(){

        this.getTotalsAlt();

        this.calcAllTotals();


    }

    getTotalsAlt(){

        const query = `SELECT 
        COUNT(*) as total_matches,
        SUM(playtime) as playtime, 
        player_id,
        gametype_id,
        map_id,
        weapon_id, 
        SUM(damage) as total_damage, 
        MAX(damage) as max_damage, 
        AVG(damage) as avg_damage,
        IF(SUM(playtime) > 0 AND SUM(damage) > 0, SUM(damage) / SUM(playtime) * 60, 0) as damage_per_minute
        FROM nstats_match_player_weapon_damage 
        WHERE player_id IN(?) AND EXISTS (
            SELECT 1 FROM nstats_matches WHERE nstats_matches.id = nstats_match_player_weapon_damage.match_id AND nstats_matches.season_id=?
        )
        GROUP BY player_id, gametype_id, map_id, weapon_id`;


        this.rawData = simpleQuery(query, [this.playerIds, this.seasonId]);


    }
}


export function updatePlayerWeaponDamageTotals(playerIds, seasonId, gametypeId, mapId){

    //await altApproach(playerIds);
    const test = new PlayerWeaponDamageTotals(playerIds, seasonId, gametypeId, mapId);

    test.init();
   
}


function deletePlayerTotals(seasonId){

    const query = `DELETE FROM nstats_totals_player_weapon_damage WHERE season_id=?`;

    return simpleQuery(query, [seasonId]);
}



function createTotalUnionQuery(bGroupSeasons, bGroupGametypes, bGroupMaps){

    const totalDamage = `SUM(total_damage)`;
    const totalMatches = `SUM(total_matches)`;
    const minutes = `(SUM(total_playtime) / 60)`

    return `
    SELECT NULL as id,
    player_id,
    ${totalMatches} as total_matches,
    SUM(total_playtime) as total_playtime,
    ${(bGroupGametypes) ? "gametype_id" : "0 as gametype_id"},
    ${(bGroupMaps) ? "map_id" : "0 as map_id"},
    weapon_id,
    ${totalDamage} as damage,
    MAX(max_damage) as max_damage,
    ${totalDamage} * 1.0 / ${totalMatches} as avg_damage,
    COALESCE(${totalDamage} * 1.0 / NULLIF(${minutes},0), 0) as damage_per_minute,
    ${(bGroupSeasons) ? "season_id" : "0 as season_id"}
    FROM pt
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
    INSERT INTO nstats_totals_player_weapon_damage ${createTotalUnionQuery(true, false, false)}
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

    simpleQuery(`DELETE FROM nstats_totals_player_weapon_damage`);
    //reset auto increment 
    simpleQuery(`DELETE FROM SQLITE_SEQUENCE WHERE name='nstats_totals_player_weapon_damage'`);
}

export function playerWeaponDamageRecalculateAll(){


    playerWeaponDamageDeleteAll();

    const query = `${createTotalsCTE(null)}
    --season all time
    INSERT INTO nstats_totals_player_weapon_damage  ${createTotalUnionQuery(true, false, false)}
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
    
}

