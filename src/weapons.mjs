import { bulkInsert, simpleQuery, sqlInsertOnDuplicateUpdate, sqlInsertReturnRowId, sqliteDeleteTable } from "./database.mjs";
import { readdir } from 'node:fs/promises';
import { getAllSeasonIds } from "./seasons.mjs";
import Message from "./message.mjs";


export function getWeaponId(name, bCreateIfMissing){

    const query = `SELECT id,name FROM nstats_weapons WHERE name=?`;

    const result = simpleQuery(query, [name]);

    if(result.length > 0) return result[0];

    if(bCreateIfMissing){
        return createWeapon(name);
    }

    return null;
}

export function createWeapon(name){

    const query = `INSERT INTO nstats_weapons VALUES(NULL,?)`;

    const result = sqlInsertReturnRowId(query, [name]);

    return {"id": result, name};
}


export function bulkInsertMatchWeaponStats(data, matchId, gametypeId, mapId){

    const insertVars = [];

    for(const [pId, playerStats] of Object.entries(data)){

        const playerId = parseInt(pId);

        for(const [wId, weaponStats] of Object.entries(playerStats)){

            const weaponId = parseInt(wId);


            insertVars.push([
                matchId, mapId, gametypeId, playerId, weaponId, weaponStats.kills,
                weaponStats.deaths, weaponStats.teamKills, weaponStats.suicides
            ]);
        }
    }

    const query = `INSERT INTO nstats_match_weapon_stats (match_id,map_id,gametype_id,player_id,weapon_id,kills,deaths,team_kills,suicides) VALUES ?`;

    bulkInsert(query, insertVars);

}

export function getWeaponNames(ids, bReturnArray){

    if(ids.length === 0) return {};

    const query = `SELECT id,name FROM nstats_weapons WHERE id IN(?)`;

    const result = simpleQuery(query, [ids]);

    if(bReturnArray){
        return [{"id":0,"name": "All"},...result]
    }

    const data = {
        "0": "All"
    };

    for(let i = 0; i < result.length; i++){

        const r = result[i];
        data[r.id] = r.name;
    }

    return data;
}

export async function getMatchWeaponStats(matchId){

    const query = `SELECT player_id,weapon_id,kills,deaths,team_kills,suicides FROM nstats_match_weapon_stats WHERE match_id=?`;
    const result = simpleQuery(query, [matchId]);

    const uniqueWeapons = [...new Set(result.map((r) =>{
        return r.weapon_id;
    }))];

    const names = getWeaponNames(uniqueWeapons);
    const images = await getAllImages();

    const namesToImages = {};

    for(const name of Object.values(names)){
    
        namesToImages[name] = getWeaponImage(images, name);
    }
   
    return {"data": result, "names": names, "images": namesToImages}
}


function createPlayerTotalsSubQuery(bGroupSeasons, bGroupGametypes, bGroupMaps){

    const minutes = `NULLIF((SUM(playtime) / 60), 0)`;

    const totalMatches = `SUM(total_matches)`;

    const totalKills = `(SUM(kills) * 1.0)`;
    const totalDeaths = `(SUM(deaths) * 1.0)`;
    const totalTeamKills = `(SUM(team_kills) * 1.0)`;
    const totalSuicides = `(SUM(suicides) * 1.0)`;


    return `SELECT player_id,
    ${(bGroupSeasons) ? "season_id" : "0 as season_id"},
    ${(bGroupMaps) ? "map_id" : "0 as map_id"},
    ${(bGroupGametypes) ? "gametype_id" : "0 as gametype_id"},
    weapon_id,
    ${totalMatches} as total_matches,
    SUM(playtime) as playtime,
    SUM(kills) as kills,
    ${totalKills} / ${totalMatches} as avg_kills,
    ${totalKills} /  ${minutes} as epm_kills,
    MAX(kills) as max_kills,
    SUM(deaths) as deaths,
    ${totalDeaths} / ${totalMatches} as avg_deaths,
    ${totalDeaths} / ${minutes} as epm_deaths,
    MAX(deaths) as max_deaths,
    SUM(team_kills) as team_kills,
    ${totalTeamKills} / ${totalMatches} as avg_team_kills,
    ${totalTeamKills} / ${minutes} as epm_team_kills,
    MAX(team_kills) as max_team_kills,
    SUM(suicides) as suicides,
    ${totalSuicides} / ${totalMatches} as avg_suicides,
    ${totalSuicides} / ${minutes} as epm_suicides,
    MAX(suicides) as max_suicides,
    IF(${totalKills} > 0, ${totalKills} / (${totalKills} + ${totalDeaths} + ${totalTeamKills}) * 100, 0) as eff
    FROM player_totals GROUP BY player_id
    ${(bGroupSeasons) ? ",season_id" : ""}
    ${(bGroupGametypes) ? ",gametype_id" : ""}
    ${(bGroupMaps) ? ",map_id" : ""}
    ,weapon_id
    `;
}

export function updatePlayerTotals(playerIds, seasonId){

    if(playerIds !== null && playerIds.length === 0) return;
    
    if(seasonId === undefined) seasonId = 0;
    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`seasonId must be valid integer`);


    const vars = [];

    if(playerIds !== null){
        vars.push(playerIds);
    }


    const query = `WITH player_totals AS MATERIALIZED(
        SELECT ws.player_id,ws.map_id,ws.gametype_id,ws.weapon_id,
        COUNT(*) as total_matches,
        nstats_matches.season_id,
        SUM(mp.time_on_server) as playtime,
        SUM(ws.kills) as kills,
        MAX(ws.kills) as max_kills,
        SUM(ws.deaths) as deaths,
        MAX(ws.deaths) as max_deaths,
        SUM(ws.team_kills) as team_kills,
        MAX(ws.team_kills) as max_team_kills,
        SUM(ws.suicides) as suicides,
        MAX(ws.suicides) as max_suicides
        FROM nstats_match_weapon_stats AS ws
        INNER JOIN nstats_matches ON nstats_matches.id = ws.match_id
        INNER JOIN nstats_match_players AS mp ON mp.player_id=ws.player_id AND mp.match_id=ws.match_id
        WHERE ws.player_id IN (${(playerIds !== null) ? "?" : "SELECT id FROM nstats_players"})
        AND mp.spectator=0
        
        GROUP BY season_id,ws.player_id,ws.gametype_id,ws.map_id,ws.weapon_id

    )
    ${createPlayerTotalsSubQuery(false, true, true)}  
    UNION ALL ${createPlayerTotalsSubQuery(false, true, false)}  
    UNION ALL ${createPlayerTotalsSubQuery(false, false, true)}  
    UNION ALL ${createPlayerTotalsSubQuery(false, false, false)}  

    UNION ALL ${createPlayerTotalsSubQuery(true, true, true)}  
    UNION ALL ${createPlayerTotalsSubQuery(true, true, false)}  
    UNION ALL ${createPlayerTotalsSubQuery(true, false, true)}  
    UNION ALL ${createPlayerTotalsSubQuery(true, false, false)}  
    `;



    const result = simpleQuery(query, vars);
    
    const columns = [`player_id`, `gametype_id`, `weapon_id`,
            `total_matches`, `kills`, `deaths`, `suicides`, `team_kills`, 
            `eff`, `map_id`, `max_kills`, `max_deaths`, `max_suicides`, `max_team_kills`,
            `playtime`,
            `avg_kills`, `avg_deaths`, `avg_suicides`, `avg_team_kills`,
            `epm_kills`, `epm_deaths`, `epm_suicides`, `epm_team_kills`, `season_id`
        ];

    const insertVars = [];

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        const vars = [];

        for(let x = 0; x < columns.length; x++){

            vars.push(r[columns[x]])
        }

        insertVars.push(vars);
    }

    sqlInsertOnDuplicateUpdate(
        "nstats_player_totals_weapons", 
        columns, 
        insertVars, 
        ["player_id", "season_id", "gametype_id", "map_id", "weapon_id"]
    );


}


export function getPlayerTotals(playerId, seasonId){

    const query = `SELECT 
    nstats_player_totals_weapons.gametype_id,
    nstats_player_totals_weapons.map_id,
    nstats_player_totals_weapons.weapon_id,
    nstats_player_totals_weapons.total_matches,
    nstats_player_totals_weapons.kills,
    nstats_player_totals_weapons.deaths,
    nstats_player_totals_weapons.suicides,
    nstats_player_totals_weapons.team_kills,
    nstats_player_totals_weapons.eff,
    nstats_player_totals_weapons.max_kills,
    nstats_player_totals_weapons.max_deaths,
    nstats_player_totals_weapons.max_suicides,
    nstats_player_totals_weapons.max_team_kills,
    nstats_player_totals_weapons.avg_kills,
    nstats_player_totals_weapons.avg_deaths,
    nstats_player_totals_weapons.avg_suicides,
    nstats_player_totals_weapons.avg_team_kills,
    nstats_player_totals_weapons.epm_kills,
    nstats_player_totals_weapons.epm_deaths,
    nstats_player_totals_weapons.epm_suicides,
    nstats_player_totals_weapons.epm_team_kills,
    nstats_player_totals_weapons.playtime,
    nstats_weapons.name as weapon_name,
    IF(nstats_player_totals_weapons.gametype_id = 0, 'All Gametypes', nstats_gametypes.name) as gametype_name,
    IF(nstats_player_totals_weapons.map_id = 0, 'All Maps', nstats_maps.name) as map_name
    FROM nstats_player_totals_weapons 
    LEFT JOIN nstats_weapons ON nstats_weapons.id = nstats_player_totals_weapons.weapon_id
    LEFT JOIN nstats_gametypes ON nstats_gametypes.id = nstats_player_totals_weapons.gametype_id
    LEFT JOIN nstats_maps ON nstats_maps.id = nstats_player_totals_weapons.map_id
    WHERE nstats_player_totals_weapons.player_id=? AND nstats_player_totals_weapons.season_id=?`;

    return simpleQuery(query, [playerId, seasonId]);
}


export function changePlayerMatchIds(oldIds, newId){

    if(oldIds.length === 0) return {"changedRows": 0};

    const query = `UPDATE nstats_match_weapon_stats SET player_id=? WHERE player_id IN (?)`;

    return simpleQuery(query, [newId, oldIds]);
}

function toWeaponImageName(name){

    name = name.toLowerCase();
    name = name.replace(/\W/ig, "");
    return name;
}

export function getWeaponImage(images, name){

    if(Object.keys(images).length === 0) return false;
    name = toWeaponImageName(name);

    for(const [key, value] of Object.entries(images)){

        if(key === name) return name;
    }

    return "blank";

}

export async function getAllImages(){

 
    const reg = /^(.+)\..+$/i;

    const files = await readdir("./public/images/weapons/");

    const data = {};

    for(let i = 0; i < files.length; i++){

        const f = files[i];

        const result = reg.exec(f);

        if(result === null) continue;

        data[result[1]] = f;
    }

    return data;

  
}

export function setMatchMapGametypeIds(data){

    const query = `UPDATE nstats_match_weapon_stats SET gametype_id=?, map_id=? WHERE match_id=?`;

    for(const [matchId, m] of Object.entries(data)){

        simpleQuery(query, [m.gametype, m.map, matchId]);
    }

}

export function deleteAllMapWeaponsTotals(seasonId){

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`seasonId must be valid integer`);
    const query = `DELETE FROM nstats_map_weapon_totals WHERE season_id=?`;

    simpleQuery(query, [seasonId]);
}

function bulkInsertMapWeaponTotals(totals){

    const t = `nstats_map_weapon_totals`;

    const insertVars = [];

    for(let i = 0; i < totals.length; i++){

        const d = totals[i];

        insertVars.push([
            d.map_id,
            d.total_matches,
            d.total_playtime,
            d.weapon_id,
            d.total_kills,
            d.total_deaths,
            d.total_suicides,
            d.total_team_kills,
            d.kpm,
            d.dpm,
            d.tkpm,
            d.spm,
            d.gametype_id,
            d.max_kills,
            d.max_deaths,
            d.max_suicides,
            d.max_team_kills,
            d.season_id
        ]);
    }

    const columns = [
        "map_id", "total_matches", "total_playtime", "weapon_id", "kills", 
        "deaths", "suicides", "team_kills", "kills_per_min", "deaths_per_min", 
        "team_kills_per_min", "suicides_per_min", "gametype_id", "max_kills",
        "max_deaths", "max_suicides", "max_team_kills", "season_id"
    ];

    return sqlInsertOnDuplicateUpdate(t,columns, insertVars, ["map_id", "season_id", "gametype_id", "weapon_id"]);
    //await bulkInsert(query, insertVars);
}


function createMapTotalsQuery(bGroupSeasons, bGroupGametypes){

    const kills = `SUM(kills)`;
    const deaths = `SUM(deaths)`;
    const suicides = `SUM(suicides)`;
    const teamKills = `SUM(team_kills)`;

    const playtime = `SUM(playtime)`

    return `SELECT map_id,
    weapon_id,
    COUNT(DISTINCT match_id) as total_matches,
    SUM(playtime) as total_playtime,
    ${(bGroupSeasons) ? "season_id" : "0 as season_id"}, 
    ${(bGroupGametypes) ? "gametype_id" : "0 as gametype_id"}, 
    ${kills} as total_kills,
    MAX(kills) as max_kills,
    ${deaths} as total_deaths,
    MAX(deaths) as max_deaths,
    ${teamKills} as total_team_kills,
    MAX(team_kills) as max_team_kills,
    ${suicides} as total_suicides,
    MAX(suicides) as max_suicides,
    ${playtime} as total_playtime,
    COALESCE(${kills} / (NULLIF(${playtime}, 0) / 60) , 0)as kpm,
    COALESCE(${deaths} / (NULLIF(${playtime}, 0) / 60) , 0) as dpm,
    COALESCE(${suicides} / (NULLIF(${playtime}, 0) / 60) , 0) as spm,
    COALESCE(${teamKills} / (NULLIF(${playtime}, 0) / 60),  0) as tkpm
    FROM weapon_stats GROUP BY 
    ${(bGroupSeasons) ? "season_id," : "" }weapon_id
    ${(bGroupGametypes) ? ",gametype_id" : "" }`
  
}
 
/**
 * Update all time totals and season totals if seasonId is not 0
 * @param {*} seasonId 
 * @param {*} mapId 
 * @returns 
 */
export function calcMapWeaponsTotals(seasonId, mapId){

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`seasonId must be valid integer`);


    let where = "";
    const vars = [];

    if(seasonId !== 0){

        where = `m.season_id=? AND `;
        vars.unshift(seasonId);
    }

    vars.push(mapId);


    let seasonUnions = ``;

    if(seasonId !== 0){
        seasonUnions = `
        UNION ALL ${createMapTotalsQuery(true, true)}
        UNION ALL ${createMapTotalsQuery(true, false)}`;
    }

    const query = `
        WITH weapon_stats AS MATERIALIZED (
            SELECT 
                ws.match_id,
                m.playtime,
                ws.gametype_id,
                ws.map_id,
                ws.weapon_id,
                m.season_id,
                ws.kills,
                ws.deaths,
                ws.team_kills,
                ws.suicides
            FROM nstats_match_weapon_stats AS ws
            INNER JOIN nstats_matches as m ON m.id = ws.match_id
            WHERE ${where}m.map_id=?
        )

        ${createMapTotalsQuery(false, true)}
        UNION ALL ${createMapTotalsQuery(false, false)}

        ${seasonUnions}
        
    `;

    const result = simpleQuery(query, vars);


    bulkInsertMapWeaponTotals(result);

  
}


export function getMapWeaponStats(seasonId, mapId){

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`seasonId must be valid integer`);

    const query = `SELECT 
    mt.total_matches,
    mt.total_playtime,
    mt.weapon_id,
    mt.kills,
    mt.deaths,
    mt.team_kills,
    mt.kills_per_min,
    mt.deaths_per_min,
    mt.team_kills_per_min,
    mt.suicides,
    mt.suicides_per_min,
    mt.gametype_id,
    mt.max_kills,
    mt.max_deaths,
    mt.max_suicides,
    mt.max_team_kills,
    IF(mt.gametype_id != 0, gt.name, 'All Gametypes') as gametype_name, 
    wt.name as weapon_name 
    FROM nstats_map_weapon_totals as mt
    LEFT JOIN nstats_gametypes as gt ON mt.gametype_id = gt.id
    LEFT JOIN nstats_weapons as wt ON mt.weapon_id = wt.id
    WHERE mt.map_id=? AND mt.season_id=?`;

    return simpleQuery(query, [mapId, seasonId]);

}


//with bGroupMaps we can then also have weapon gametype and season totals
function createMapTotalsUnion(bGroupSeasons, bGroupGametypes, bGroupMaps){

    const minutes = `NULLIF(SUM(playtime) / 60,0)`;

    let where = ``;

    //prevent duplicate data UNIQUE constraint failed, this is calculated on bGroupSeason=false
    if(bGroupSeasons){
        where = `WHERE season_id!=0`;
    }

    return `SELECT 
    NULL as id,
    ${(bGroupSeasons) ? "season_id" : "0 as season_id"},
    ${(bGroupGametypes) ? "gametype_id" : "0 as gametype_id"},
    ${(bGroupMaps) ? "map_id" : "0 as map_id"},
    COUNT(*) as total_matches,
    SUM(playtime) as total_playtime,
    weapon_id,
    SUM(kills) as kills,
    SUM(deaths) as deaths,
    SUM(suicides) as suicides,
    SUM(team_kills) as team_kills,
    COALESCE(SUM(kills) / ${minutes}, 0) as kills_per_min,
    COALESCE(SUM(deaths) / ${minutes}, 0) as deaths_per_min,
    COALESCE(SUM(team_kills) / ${minutes}, 0) as team_kills_per_min,
    COALESCE(SUM(suicides) / ${minutes}, 0) as suicides_per_min,
    MAX(max_kills) as max_kills,
    MAX(max_deaths) as max_deaths,
    MAX(max_suicides) as max_suicides,
    MAX(max_team_kills) as max_team_kills,
    COALESCE(SUM(kills) * 1.0 / NULLIF(SUM(total_players),0),0) as avg_kills,
    COALESCE(SUM(deaths) * 1.0 / NULLIF(SUM(total_players),0),0) as avg_deaths,
    COALESCE(SUM(suicides) * 1.0 / NULLIF(SUM(total_players),0),0) as avg_suicides,
    COALESCE(SUM(team_kills) * 1.0 / NULLIF(SUM(total_players),0),0) as avg_team_kills,
    MAX(kills) as max_total_kills,
    MAX(deaths) as max_total_deaths,
    MAX(suicides) as max_total_suicides,
    MAX(team_kills) as max_total_team_kills,
    AVG(kills) as avg_total_kills,
    AVG(deaths) as avg_total_deaths,
    AVG(suicides) as avg_total_suicides,
    AVG(team_kills) as avg_total_team_kills

    FROM match_totals 
    ${where}
    GROUP BY 
    ${(bGroupSeasons) ? "season_id," : ""}
    ${(bGroupGametypes) ? "gametype_id," : ""}
    ${(bGroupMaps) ? "map_id," : ""}
    weapon_id`;
}

export function weaponsRecalculateAllMapTotals(bSkipTransaction){

    if(!bSkipTransaction){
        simpleQuery("BEGIN TRANSACTION");
    }
    try{
        
        sqliteDeleteTable("map_weapon_totals");

        const query = `WITH match_totals as MATERIALIZED (SELECT m.season_id,m.id as match_id,m.playtime,mw.gametype_id,mw.map_id,mw.weapon_id,
        SUM(mw.kills) as kills,
        MAX(mw.kills) as max_kills,
        SUM(mw.deaths) as deaths,
        MAX(mw.deaths) as max_deaths,
        SUM(mw.team_kills) as team_kills,
        MAX(mw.team_kills) as max_team_kills,
        SUM(mw.suicides) as suicides,
        MAX(mw.suicides) as max_suicides,
        COUNT(*) as total_players
        FROM nstats_match_weapon_stats as mw 
        INNER JOIN nstats_matches as m ON m.id = mw.match_id
        
        GROUP BY m.id,mw.gametype_id,mw.map_id,mw.weapon_id)
        INSERT INTO nstats_map_weapon_totals
        --season gametype map
        ${createMapTotalsUnion(true, true, true)}
        -- season gametype
        UNION ALL ${createMapTotalsUnion(true, true, false)}
        --season map
        UNION ALL ${createMapTotalsUnion(true, false, true)}
        --season all time
        UNION ALL ${createMapTotalsUnion(true, false, false)}

        --all time gametype map
        UNION ALL ${createMapTotalsUnion(false, true, true)}
        -- all time gametype
        UNION ALL ${createMapTotalsUnion(false, true, false)}
        --all time map
        UNION ALL ${createMapTotalsUnion(false, false, true)}
        -- all time
        UNION ALL ${createMapTotalsUnion(false, false, false)}
        
        `;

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


function deleteAllPlayerWeaponTotals(){

    return simpleQuery(`DELETE FROM nstats_player_totals_weapons WHERE id>=0`);
}


function createPlayerWeaponsUnion(bGroupSeasons, bGroupGametypes, bGroupMaps){

    const totalMatches = `SUM(total_matches)`;
    const minutes = `NULLIF(IF(SUM(total_playtime) / 60 >= 1, SUM(total_playtime) / 60, 1), 0)`;

    let where = ``;

    //creates duplicate data otherwise as bGroupSeasons=false creates all time data
    if(bGroupSeasons){
        where = `WHERE season_id !=0`;
    }
    
    return `
        SELECT NULL as id,player_id,
        ${(bGroupSeasons) ? "season_id" : "0 as season_id"},
        ${(bGroupGametypes) ? "gametype_id" : "0 as gametype_id"},
        ${(bGroupMaps) ? "map_id" : "0 as map_id"},
        weapon_id,
        SUM(total_matches) as total_matches,
        SUM(kills) as kills,
        SUM(deaths) as deaths,
        SUM(suicides) as suicides,
        SUM(team_kills) as team_kills,
        COALESCE(
            SUM(kills) * 1.0 / NULLIF(
                SUM(kills) + 
                SUM(deaths) + 
                SUM(team_kills)
                , 0)
        , 0) * 100 as eff,
        MAX(max_kills) as max_kills,
        MAX(max_deaths) as max_deaths,
        MAX(max_suicides) as max_suicides,
        MAX(max_team_kills) as max_team_kills,
        SUM(total_playtime) as playtime,
        SUM(kills) * 1.0 / ${totalMatches} as avg_kills,
        SUM(deaths) * 1.0 / ${totalMatches} as avg_deaths,
        SUM(suicides) * 1.0 / ${totalMatches} as avg_suicides,
        SUM(team_kills) * 1.0 / ${totalMatches} as avg_team_kills,
        COALESCE(SUM(kills) * 1.0 / ${minutes}, 0) as epm_kills,
        COALESCE(SUM(deaths) * 1.0 / ${minutes}, 0) as epm_deaths,
        COALESCE(SUM(suicides) * 1.0 / ${minutes}, 0) as epm_suicides,
        COALESCE(SUM(team_kills) * 1.0 / ${minutes}, 0) as epm_team_kills
        FROM player_totals
        ${where}
        GROUP BY 
        player_id
        ${(bGroupSeasons) ? ",season_id" : ""}
        ${(bGroupGametypes) ? ",gametype_id" : ""}
        ${(bGroupMaps) ? ",map_id" : ""}
        ,weapon_id`;
}


export function weaponsRecalculateAllPlayerTotals(bSkipTransaction){


    if(!bSkipTransaction){
        simpleQuery("BEGIN TRANSACTION");
    }

    try{

        sqliteDeleteTable("player_totals_weapons");

        //skip spectators and matches where a players' playtime is 0
        const query = `WITH player_totals AS MATERIALIZED (SELECT
            m.season_id,
            ws.player_id,
            ws.gametype_id,
            ws.weapon_id, 
            COUNT(*) as total_matches, 
            SUM(ws.kills) as kills, 
            SUM(ws.deaths) as deaths, 
            SUM(ws.suicides) as suicides,
            SUM(ws.team_kills) as team_kills,
            ws.map_id,        
            MAX(ws.kills) as max_kills,
            MAX(ws.deaths) as max_deaths,
            MAX(ws.suicides) as max_suicides,
            MAX(ws.team_kills) as max_team_kills,
            SUM(mp.time_on_server) as total_playtime

            FROM nstats_match_weapon_stats as ws
            INNER JOIN nstats_matches as m ON m.id = ws.match_id
            INNER JOIN nstats_match_players as mp ON mp.player_id = ws.player_id AND mp.match_id = ws.match_id   
            WHERE mp.spectator=0 AND mp.time_on_server>0
            GROUP BY m.season_id,ws.player_id,ws.gametype_id,ws.map_id,ws.weapon_id
        ) INSERT INTO nstats_player_totals_weapons ${createPlayerWeaponsUnion(true, true, true)}
            UNION ALL ${createPlayerWeaponsUnion(true, true, false)}
            UNION ALL ${createPlayerWeaponsUnion(true, false, true)}
            UNION ALL ${createPlayerWeaponsUnion(true, false, false)}
            UNION ALL ${createPlayerWeaponsUnion(false, true, true)}
            UNION ALL ${createPlayerWeaponsUnion(false, true, false)}
            UNION ALL ${createPlayerWeaponsUnion(false, false, true)}
            UNION ALL ${createPlayerWeaponsUnion(false, false, false)}
        `;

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


/**
 * Gets the season's all time and gametype totals
 * @param {Number} seasonId 
 * @returns 
 */
export function weaponsGetSeasonTotals(seasonId){

    const query = `SELECT 
    t.total_matches,
    t.total_playtime,
    t.weapon_id,
    t.gametype_id,
    t.kills,
    t.deaths,
    t.suicides,
    t.team_kills,
    COALESCE(t.kills / NULLIF(t.kills * 1.0 + t.deaths + t.team_kills, 0), 0) * 100 as efficiency,
    t.kills_per_min,
    t.deaths_per_min,
    t.team_kills_per_min,
    t.suicides_per_min,
    t.max_kills,
    t.max_deaths,
    t.max_suicides,
    t.max_team_kills,
    t.max_total_kills,
    COALESCE(w.name, 'Not Found') as name,
    IF(t.gametype_id != 0, COALESCE(g.name, 'Not Found'), '') as gametype_name 
    FROM nstats_map_weapon_totals as t 
    LEFT JOIN nstats_weapons as w ON w.id =  t.weapon_id
    LEFT JOIN nstats_gametypes as g ON g.id =  t.gametype_id
    WHERE t.season_id=? AND  t.map_id=0`;

    return simpleQuery(query, [seasonId]);

}