
import { ctfLeagueRecalculateSeasonAllTables, getLeagueSiteSettings} from "./ctfLeague.mjs";
import { bulkUpdate, simpleQuery, sqlInsertOnDuplicateUpdate, sqliteGetAllTableNamesWithColumnName } from "./database.mjs";
import {  getMonthName, sanitizePagePerPage } from "./generic.mjs";
import { getMapImages, setMatchResultsMapImages } from "./maps.mjs";
import { playersRecalculateAllTotals } from "./players.mjs";
import { playerWeaponDamageRecalculateAll, playerWeaponDamageRecalculateSeasonTotals } from "./playerWeaponDamage.mjs";
import { rankingsRecalculateAll, rankingsRecalculateSeason } from "./rankings.mjs";
import { deleteAllMapWeaponsTotals, updatePlayerTotals as weaponsUpdatePlayerTotals, weaponsRecalculateAllPlayerTotals, weaponsRecalculateAllMapTotals } from "./weapons.mjs";
import Message from "./message.mjs";


const DEFAULT_SEASONS_SETTINGS = [
    {"name": "Automatic Seasons", "type": "bool", "value": "false"},
    {"name": "Automatic Seasons Timeframe", "type": "text", "value": "YEAR"},
];

export const SEASON_TIMEFRAME_OPTIONS = [
    {"name": "Yearly", "value": "year"},
    {"name": "Monthly", "value": "month"},
    {"name": "Weekly", "value": "week"},
];

export const VALID_OBJECT_TYPES = {
    "gametypes": "gametype_id",
    "maps": "map_id",
    "servers": "server_id"
};


function bSettingExist(name){

    const query = `SELECT COUNT(*) as total_rows from nstats_seasons_settings WHERE name=?`;

    const result = simpleQuery(query, [name]);

    return result[0].total_rows > 0;
}

export function insertSeasonsSettings(){

    for(let i = 0; i < DEFAULT_SEASONS_SETTINGS.length; i++){

        const s = DEFAULT_SEASONS_SETTINGS[i];

        if(!bSettingExist(s.name)){

            simpleQuery(`INSERT INTO nstats_seasons_settings VALUES(NULL,?,?,?)`, [s.name, s.type, s.value]);
        }
    }
}

export function getSeasonsSettings(){

    const query = `SELECT * FROM nstats_seasons_settings ORDER BY name ASC`;

    const result = simpleQuery(query);

    const obj = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        obj[r.name] = r;
    }

    return obj;
}


export function saveSeasonsSettings(changes){

    const query = `UPDATE nstats_seasons_settings SET value=? WHERE id=?`;

    for(let i = 0; i < changes.length; i++){

        const {value, id} = changes[i];

        simpleQuery(query, [value, id]);
    }
}

export function getSeasonByMatchDate(matchDate){

    const query = `SELECT * FROM nstats_seasons WHERE end_date >=? AND start_date <=? ORDER BY id ASC`;

    const result = simpleQuery(query, [matchDate, matchDate]);

    if(result.length === 0) return null;

    return result[0];
}


function getSeason0Stats(){

    const query = `SELECT COUNT(*) as total_matches,SUM(playtime) as total_playtime,MIN(date) as first_match, MAX(date) as last_match FROM nstats_matches`;
    const playerQuery = `SELECT COUNT(*) as total_players FROM nstats_players`;


    const [matchesResult, playerResult] = [
        simpleQuery(query),
        simpleQuery(playerQuery),

    ];


    return {
        "name": "All Time Totals",
        "id": 0,
        "bSeasonEnded": false,
        "start_date": null,
        "end_date": null,
        "total_matches": matchesResult[0].total_matches,
        "total_playtime": matchesResult[0].total_playtime,
        "total_players": playerResult[0].total_players,
    }
}

/**
 * 
 * @param {Number} id 
 * @returns sql row, or null if no match found
 */
export function getSeasonById(id){

    id = parseInt(id);

    if(id !== id) throw new Error(`id must be a valid integer`);

    if(id === 0){
        return getSeason0Stats();

    }

    const query = `SELECT * FROM nstats_seasons WHERE id=?`;

    const result = simpleQuery(query, [id]);

    if(result.length === 0) return null;

    const now = new Date();
    const endDate = new Date(result[0].end_date);

    result[0].bSeasonEnded = endDate < now;
    return result[0];
}


/**
 * Gets total matches, players, first match, last match for season all time
 * @param {Number} id 
 */
export function getSeasonTotalObjects(id){

    const query = `SELECT * FROM nstats_seasons_unique_match_combinations WHERE season_id=? AND gametype_id=0 AND map_id=0 AND server_id=0`;

    const result = simpleQuery(query, [id]);

    if(result.length === 0) return null;

    return result[0];
}


export function getSeasonByName(name){

    const query = `SELECT * FROM nstats_seasons WHERE name=?`;

    const result =  simpleQuery(query, [name]);

    if(result.length === 0) return null;

    return result[0];
}

export function getAllSeasons(){

    const query = `SELECT s.id,
    s.start_date,
    s.end_date,
    s.name,
    COALESCE(uc.matches, 0) as total_matches,
    COALESCE(uc.playtime, 0) as total_playtime, 
    COALESCE(uc.total_players, 0) as total_players 
    FROM nstats_seasons as s 
    LEFT JOIN nstats_seasons_unique_match_combinations as uc ON uc.season_id=s.id AND uc.server_id=0 AND uc.gametype_id=0 AND uc.map_id=0 
    ORDER BY end_date DESC, start_date DESC`;

    const result = simpleQuery(query);
    
    return result;
}



export async function seasonsGetMostPlayedMaps(seasonId, maxMaps){

    const DEFAULT_MAX_MAPS = 3;

    maxMaps = parseInt(maxMaps);
    if(maxMaps !== maxMaps) maxMaps = DEFAULT_MAX_MAPS;

    //if(maxMaps < 1 || maxMaps > 10){
     //   maxMaps = DEFAULT_MAX_MAPS;
    //}

    const mT = "nstats_seasons_unique_match_combinations";

    const query = `SELECT ${mT}.map_id,
    SUM(${mT}.matches) as total_matches, 
    SUM(${mT}.playtime) as total_playtime,
    MIN(${mT}.first_match) as first_match,
    MAX(${mT}.last_match) as last_match,
    nstats_maps.name
    FROM ${mT} 
    LEFT JOIN nstats_maps ON nstats_maps.id = ${mT}.map_id
     WHERE ${mT}.season_id=? GROUP BY ${mT}.map_id ORDER BY total_matches DESC LIMIT ?`;

    const result =  simpleQuery(query, [seasonId, maxMaps]);

    const mapNames = [];

    for(let i = 0; i < result.length; i++){

        const r = result[i];
        if(r.name !== null){
            mapNames.push(r.name);
        }
    }
    
    const mapImages = await getMapImages(mapNames);

    for(let i = 0; i < result.length; i++){

        const r = result[i];
        r.image = mapImages[r.name.toLowerCase()];
    }
    

    return result;
}

export function getAllSeasonsMostPlayedMaps(seasonIds, maxMaps){

    if(seasonIds.length === 0) return {};

    const data = {};

    for(let i = 0; i < seasonIds.length; i++){

        const seasonId = seasonIds[i];

        data[seasonId] = seasonsGetMostPlayedMaps(seasonId, maxMaps);
    }

    return data;
}

/**
 * 
 * @param {Boolean} bSkip0 ignore season 0(no season)
 */
export function getAllSeasonIds(bSkip0){

    const query = `SELECT id FROM nstats_seasons`;

    const result = simpleQuery(query);

    const ids = result.map((r) => r.id);

    if(!bSkip0) ids.push(0);

    return ids;
}

export function getSeasonConflicts(startDate, endDate, ignoreSeasonId){


    let query = `SELECT * FROM nstats_seasons WHERE `;

    const vars = [];
    if(ignoreSeasonId !== undefined){
        query += ` id != ? AND `;
        vars.push(ignoreSeasonId);
    }


    query += `(
    (? BETWEEN start_date AND end_date OR ? BETWEEN start_date AND end_date)`

    query += ` OR (start_date >=? AND end_date <=?)  
    )`


    vars.push(startDate, endDate, startDate, endDate);

    return simpleQuery(query, vars);
}



function bSeasonNameExists(name, ignoreSeasonId){

    let query = `SELECT COUNT(*) as total_rows FROM nstats_seasons WHERE name=?`;
    const vars = [name];

    if(ignoreSeasonId !== undefined){
        query += ` AND id !=?`;
        vars.push(ignoreSeasonId);
    }

    const result = simpleQuery(query, vars);

    return result[0].total_rows !== 0;
}

export function createSeason(name, startDate, endDate){

    if(name === "") throw new Error("Season name can't be an empty string.");
    if(startDate >= endDate) throw new Error(`StartDate is later than or equal to endDate.`);
    
    const conficts = getSeasonConflicts(startDate, endDate);

    if(conficts.length > 0){

        return {
            "error": `Dates conflict with the following seasons:${conficts.map((c) =>{ return ` ${c.name}`})}.`,
            conficts
        };
    }


    const bNameAlreadyInUse = bSeasonNameExists(name);

    if(bNameAlreadyInUse) return {"error": `There is already a season called ${name}`};

    const query = `INSERT INTO nstats_seasons VALUES(NULL,?,?,?,0)`;

    simpleQuery(query, [startDate, endDate, name]);

    const seasonInfo = getSeasonByName(name);
    if(seasonInfo === null) throw new Error(`Failed to get season data`);
    recalculateSeason(seasonInfo.id);
    //2.10.0 preview 5
    //must be called as recalculate season itself doesnt calculate this
    updateUniqueMatchCominationsPlayerCount(false);

    return {"message": "passed"}
}

export function createAutomaticSeason(matchDate, seasonsSettings){
    
    const year = matchDate.getFullYear();
  
    const month = matchDate.getMonth();

    const startOfyear = new Date(Date.UTC(year));

    const day = 60 * 60 * 24 * 1000;

    const dayOfYear = Math.floor((matchDate - startOfyear) / day);

    const weekOfYear = Math.floor(dayOfYear / 7);

    const autoType = seasonsSettings["Automatic Seasons Timeframe"].value;

    let startDate = 0;
    let endDate = 0;

    let name = ``;

    if(autoType === "year"){
   
        name = year.toString();
        const info = seasonGetYearStartAndEndDate(year);
  
        startDate = info.startDate;
        endDate = info.endDate;
        
    }else if(autoType === "month"){
        
        name = `${getMonthName(month, true)} ${year}`;

        const info = seasonGetMonthStartAndEndDate(year, month);

        startDate = info.startDate;
        endDate = info.endDate;
        
    }else if(autoType === "week"){
        
        name = `Week ${weekOfYear + 1} of ${year}`;


        const test = seasonGetWeekStartAndEndDate(year, weekOfYear);

        startDate =test.startDate;
        endDate = test.endDate;
        
    }else{
        throw new Error(`unknown automatic seasons timeframe value`);
    }

    const query = `INSERT INTO nstats_seasons VALUES(NULL,?,?,?,1)`;

    const vars = [startDate, endDate, name];

    simpleQuery(query, vars);

    const seasonInfo = getSeasonByName(name);

    if(seasonInfo === null) throw new Error(`Failed to get newly created season`);

    return seasonInfo;
}

export function editSeason(seasonId, name, startDate, endDate){

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`seasonId must be valid integer`);
    if(name === "") throw new Error("Season name can't be an empty string.");
    if(startDate >= endDate) throw new Error(`StartDate is later than or equal to endDate.`);
    
    const conficts = getSeasonConflicts(startDate, endDate, seasonId);

    if(conficts.length > 0){


        return {
            "error": `Dates conflict with the following seasons:${conficts.map((c) =>{ return ` ${c.name}`})}.`,
            conficts
        };
    }


    const bNameAlreadyInUse = bSeasonNameExists(name, seasonId);

    if(bNameAlreadyInUse) return {"error": `There is already a season called ${name}`};

    //const query = `INSERT INTO nstats_seasons VALUES(NULL,?,?,?,0,0,0)`;
    const query = `UPDATE nstats_seasons SET name=?,start_date=?,end_date=? WHERE id=?`;

    simpleQuery(query, [name, startDate, endDate, seasonId]);

    recalculateSeason(seasonId);

    //2.10.0 preview 5
    //must be called as recalculate season itself doesnt calculate this
    updateUniqueMatchCominationsPlayerCount(false);

    return {"message": "passed"}
}


export function getSeasonMatchesData(seasonId){

    const query = `SELECT * FROM nstats_matches WHERE season_id=? ORDER BY date DESC, id DESC`;

    return simpleQuery(query,[seasonId]);
}



function createTotalsQuery(seasonId, bGroupServers, bGroupGametypes, bGroupMaps){


    let groupBy = ``;

    if(bGroupServers || bGroupGametypes || bGroupMaps){

        groupBy = `GROUP BY `;
        let bAddComma = false;

        if(bGroupServers){
            groupBy += `server_id`;
            bAddComma = true;
        }

        if(bGroupGametypes){
            if(bAddComma) groupBy += `, `;
            groupBy += `gametype_id`
            bAddComma = true;
        }

        if(bGroupMaps){
            if(bAddComma) groupBy += `, `;
            groupBy += `map_id`;
            bAddComma = true;
        }
    }


    return `SELECT 
    ${seasonId} as season_id,
    ${(bGroupServers) ? "server_id" : "0 as server_id"},
    ${(bGroupGametypes) ? "gametype_id" : "0 as gametype_id"},
    ${(bGroupMaps) ? "map_id" : "0 as map_id"},
    COALESCE(SUM(total_matches), 0) as total_matches, 
    COALESCE(SUM(total_playtime), 0) as total_playtime, 
    COALESCE(MIN(first_match), '1999-11-30T00:00:00.000Z') as first_match, 
    COALESCE(MAX(last_match), '1999-11-30T00:00:00.000Z') as last_match 
    FROM combo_totals
    ${groupBy}`;
}



function getTotalPlayersQuery(bGroupSeasons, bGroupServers, bGroupGametypes, bGroupMaps){

    let groupBy = ``;

    if(bGroupSeasons){
        groupBy = `season_id`;
    }

    if(bGroupServers){

        if(groupBy !== "") groupBy += `,`
        groupBy += `server_id`;
    }

    if(bGroupGametypes){
        if(groupBy !== "") groupBy += `,`;
        groupBy += `gametype_id`;
    }

    if(bGroupMaps){
        if(groupBy !== "") groupBy += `,`;
        groupBy += `map_id`
    }

    if(groupBy !== "") groupBy = `GROUP BY ${groupBy}`;

    return `SELECT 
    ${(bGroupSeasons) ? "season_id" : "0 as season_id"},
    ${(bGroupServers) ? "server_id" : "0 as server_id"},
    ${(bGroupGametypes) ? "gametype_id" : "0 as gametype_id"},
    ${(bGroupMaps) ? "map_id" : "0 as map_id"},
    COUNT(DISTINCT player_id) as total_players 
    FROM match_rows 
    ${groupBy}`;

}


export function updateUniqueMatchCominationsPlayerCount(bSkipTransaction){

    try{

        if(!bSkipTransaction){
            simpleQuery("BEGIN TRANSACTION");
        }

        const query = `
        WITH match_rows AS MATERIALIZED (
            SELECT DISTINCT
            m.season_id,
            m.server_id,
            m.gametype_id,
            m.map_id,
            p.player_id FROM nstats_match_players as p
            INNER JOIN nstats_matches as m ON m.id = p.match_id
            WHERE p.spectator=0
        )

        --all time
        ${getTotalPlayersQuery(false,false,false,false)}
        --map all time
        UNION ALL ${getTotalPlayersQuery(false,false,false,true)}
        --gametyp all time
        UNION ALL ${getTotalPlayersQuery(false,false,true,false)}
        -- serv all time
        UNION ALL ${getTotalPlayersQuery(false,true,false,false)}
        --season all time
        UNION ALL ${getTotalPlayersQuery(true,false,false,false)}

        --gametype map all time
        UNION ALL ${getTotalPlayersQuery(false,false,true,true)}

        --server map all time
        UNION ALL ${getTotalPlayersQuery(false,true,false,true)}

        --season map all time
        UNION ALL ${getTotalPlayersQuery(true,false,false,true)}

        --server gametype map all time 
        UNION ALL ${getTotalPlayersQuery(false,true,true,true)}

        --season gametype all time
        UNION ALL ${getTotalPlayersQuery(true,false,true,false)}

        --season server all time
        UNION ALL ${getTotalPlayersQuery(true,true,false,false)}

        --season server gametype map 
        UNION ALL ${getTotalPlayersQuery(true,true,true,true)}
        `;

        const result = simpleQuery(query);
    

        const updateQuery = `UPDATE nstats_seasons_unique_match_combinations SET total_players=? WHERE season_id=? AND server_id=? AND gametype_id=? AND map_id=?`;
        const insertVars = [];

        for(let i = 0; i < result.length; i++){

            const r = result[i];

            insertVars.push([
                r.total_players, r.season_id, r.server_id, r.gametype_id, r.map_id
            ]);
        }

        bulkUpdate(updateQuery, insertVars, false);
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

function calculateSeasonUniqueCombinations(seasonId){

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`SeasonId must be a valid integer`);

    let where = ``;
    const vars = [];

    if(seasonId !== 0){
        where = `WHERE season_id=?`;
        vars.push(seasonId);
    }

    const query = `WITH combo_totals AS (
        SELECT ${seasonId} as season_id,m.server_id,m.gametype_id,m.map_id, 
        COUNT(*) as total_matches,
        SUM(playtime) as total_playtime,
        MAX(date) as last_match,
        MIN(date) as first_match
        FROM nstats_matches as m
        ${where} GROUP BY m.server_id,m.gametype_id,m.map_id
    )
        --server gametypes and map totals
    SELECT * FROM combo_totals 
        --server totals 
    UNION ALL ${createTotalsQuery(seasonId, true, false, false)}   
        --gametype totals 
    UNION ALL ${createTotalsQuery(seasonId, false, true, false)}
        --map totals    
    UNION ALL ${createTotalsQuery(seasonId, false, false, true)}    
    --all time totals
    UNION ALL ${createTotalsQuery(seasonId, false, false, false)}    
    `;

    return simpleQuery(query, vars);
}

export function updateSeasonUniqueCombinations(seasonId){

    const totals = calculateSeasonUniqueCombinations(seasonId);

    const insertVars = totals.map((t) =>{

        return [
            t.season_id,
            t.server_id,
            t.gametype_id,
            t.map_id,
            t.total_matches,
            t.total_playtime,
            t.first_match,
            t.last_match,
            0
        ];
    });


    const columns = ["season_id", "server_id", "gametype_id", "map_id", "matches", "playtime", "first_match", "last_match", "total_players"];
    const conflicts = ["season_id","server_id","gametype_id", "map_id"];

    sqlInsertOnDuplicateUpdate("nstats_seasons_unique_match_combinations", columns, insertVars, conflicts);
}


/**
 * Update basic stats such as unique match combinations, gametype + map totals
 * @param {*} seasonId 
 * @returns 
 */
export function calculateSeasonStats(seasonId){

    updateSeasonUniqueCombinations(seasonId);

}


function getSeasonObjectStats(seasonId, maxServers, maxGametypes, maxMaps){


    const serversQuery = `SELECT * FROM(
     SELECT 
        ${seasonId} as season_id,
        'server' as type,
        umc.server_id as target_id,
        COALESCE(nstats_servers.name, 'Not Found') as name,
        umc.matches,
        umc.playtime,
        umc.first_match, 
        umc.last_match,
        umc.total_players 
        FROM nstats_seasons_unique_match_combinations as umc 
        LEFT JOIN nstats_servers ON umc.server_id=nstats_servers.id
        WHERE umc.season_id=? AND umc.server_id!=0 AND umc.gametype_id=0 AND umc.map_id=0 
        ORDER BY umc.playtime DESC LIMIT ?
    )
    
    UNION ALL SELECT * FROM(
        SELECT
        ${seasonId} as season_id,
    'gametype' as type,
    umc.gametype_id as target_id,
    COALESCE(nstats_gametypes.name, 'Not Found') as name,
    umc.matches,
    umc.playtime,
    umc.first_match, 
    umc.last_match,
    umc.total_players  
    FROM nstats_seasons_unique_match_combinations as umc
    LEFT JOIN nstats_gametypes ON umc.gametype_id=nstats_gametypes.id
    
    WHERE umc.season_id=? AND umc.server_id=0 AND umc.gametype_id!=0 AND umc.map_id=0 
    ORDER BY umc.playtime DESC LIMIT ?)

    UNION ALL SELECT * FROM(
        SELECT
        ${seasonId} as season_id,
    'map' as type,
    umc.map_id as target_id,
    COALESCE(nstats_maps.name, 'Not Found') as name,
    umc.matches,
    umc.playtime,
    umc.first_match, 
    umc.last_match,
    umc.total_players  
    FROM nstats_seasons_unique_match_combinations as umc
    LEFT JOIN nstats_maps ON umc.map_id=nstats_maps.id
    
    WHERE umc.season_id=? AND umc.server_id=0 AND umc.gametype_id=0 AND umc.map_id!=0 
    ORDER BY umc.playtime DESC LIMIT ?)
    `;


    const result = simpleQuery(serversQuery, [seasonId, maxServers, seasonId, maxGametypes, seasonId, maxMaps]);


    const servers = [];
    const gametypes = [];
    const maps = [];

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        const type = r.type;

        if(type === "server"){
            servers.push(r);
        }else if(type === "gametype"){
            gametypes.push(r);
        }else if(type === "map"){
            maps.push(r);
        }
    }


    return {servers, gametypes, maps}
}


export async function getSeasonBasicObjectStats(seasonId, maxServers, maxGametypes, maxMaps){

    seasonId = parseInt(seasonId);

    if(seasonId !== seasonId) throw new Error(`SeasonId must be a valid integer`);

    const {servers, gametypes, maps} = getSeasonObjectStats(seasonId, maxServers, maxGametypes, maxMaps);
    

    const mapNames = [];

    for(let i = 0; i < maps.length; i++){
        mapNames.push(maps[i].name);
    }

    await setMatchResultsMapImages(maps, "name");

    return {servers, gametypes, maps}
}


export function getSeasonUniqueMatchCombinations(seasonId, bIncludeAllTime){

    seasonId = parseInt(seasonId);

    if(seasonId !== seasonId) throw new Error(`SeasonId must be a valid integer`);

    const mT = `nstats_seasons_unique_match_combinations`;

    let where = ``;
    const vars = [];

    if(seasonId !== 0){
        where =`WHERE ${mT}.season_id=?`;
        vars.push(seasonId);
    }

    if(!bIncludeAllTime){

        if(where === ``){
            where += `WHERE`;
        }else{
            where += `AND`
        }

        where += ` server_id!=0 AND gametype_id!=0 AND map_id!=0`
    }

    const query = `SELECT ${mT}.*,
    nstats_servers.name as server_name,
    nstats_gametypes.name as gametype_name,
    nstats_maps.name as map_name
    FROM ${mT}
    LEFT JOIN nstats_servers ON nstats_servers.id = ${mT}.server_id
    LEFT JOIN nstats_gametypes ON nstats_gametypes.id = ${mT}.gametype_id
    LEFT JOIN nstats_maps ON nstats_maps.id = ${mT}.map_id
    ${where} ORDER BY map_name ASC`;

   
    return simpleQuery(query, vars);
   
}


function setSearchWhereAndVars(serverId, gametypeId, mapId){

    let where = ``;
    const vars = [];

    if(serverId !== 0){
        where += ` AND server_id=?`;
        vars.push(serverId);
    }

    if(gametypeId !== 0){
        where += ` AND gametype_id=?`;
        vars.push(gametypeId);
    }

    if(mapId !== 0){
        where += ` AND map_id=?`;
        vars.push(mapId);
    }


    return {where, vars}
    
}

function getTotalPossibleMatches(seasonId, serverId, gametypeId, mapId){

    const {where, vars} = setSearchWhereAndVars(serverId, gametypeId, mapId);

    vars.unshift(seasonId);
    const query = `SELECT COUNT(*) as total_matches FROM nstats_matches WHERE season_id=?${where}`;


    const result = simpleQuery(query, vars);


    return result[0].total_matches;

}

export function searchSeasonMatches(seasonId, serverId, gametypeId, mapId, dirtyPage, dirtyPerPage){

    serverId = parseInt(serverId);
    if(serverId !== serverId) throw new Error(`ServerId must be a valid integer`);

    gametypeId = parseInt(gametypeId);
    if(gametypeId !== gametypeId) throw new Error(`gametypeId must be a valid integer`);

    mapId = parseInt(mapId);
    if(mapId !== mapId) throw new Error(`mapId must be a valid integer`);

    const [page, perPage, start] = sanitizePagePerPage(dirtyPage, dirtyPerPage);

    const {where, vars} = setSearchWhereAndVars(serverId, gametypeId, mapId);

    vars.unshift(seasonId);

    const query = `SELECT nstats_matches.id,
    gametype_id,
    nstats_gametypes.name as gametype_name,
    map_id,
    nstats_maps.name as map_name,
    date,
    nstats_matches.playtime,
    players,
    total_teams,
    team_0_score,
    team_1_score,
    team_2_score,
    team_3_score,
    solo_winner,
    solo_winner_score,
    IF(solo_winner != 0, nstats_players.name, '') as solo_winner_name,
    IF(solo_winner != 0, nstats_players.country, '') as solo_winner_country
    
    FROM nstats_matches 
    LEFT JOIN nstats_players ON nstats_players.id = solo_winner
    LEFT JOIN nstats_gametypes ON nstats_gametypes.id = gametype_id
    LEFT JOIN nstats_maps ON nstats_maps.id = map_id
    WHERE season_id=? ${where} ORDER BY date DESC, nstats_matches.id DESC LIMIT ?, ?`;


    vars.push(start, perPage);
    

    const [result, totalResults] = [
        simpleQuery(query, vars), 
        getTotalPossibleMatches(seasonId, serverId, gametypeId, mapId)
    ];
    

    setMatchResultsMapImages(result);



    return {"data": result, totalResults};
}


export function seasonGetAllGametypeIds(seasonId){

    const query = `SELECT DISTINCT gametype_id FROM nstats_seasons_unique_match_combinations WHERE season_id=?`;

    const result = simpleQuery(query, [seasonId]);
    
    return result.map((r) =>{
        return r.gametype_id
    });
}

export function seasonGetAllMapIds(seasonId){

    const query = `SELECT DISTINCT map_id FROM nstats_seasons_unique_match_combinations WHERE season_id=?`;

    const result = simpleQuery(query, [seasonId]);
    
    return result.map((r) =>{
        return r.map_id
    });
}


export function seasonGetAllMapNames(seasonId){

    seasonId = parseInt(seasonId);

    if(seasonId !== seasonId) throw new Error(`seasonId must be valid integer`);

    let query = `SELECT DISTINCT uc.map_id, nstats_maps.name FROM nstats_seasons_unique_match_combinations as uc 
    LEFT JOIN nstats_maps ON nstats_maps.id = uc.map_id
    WHERE uc.map_id !=0`;

    const vars = [];

    if(seasonId !== 0){
        query += ` AND uc.season_id=?`;
        vars.push(seasonId);
    }

    const result = simpleQuery(query, vars);

    const data = {};
    for(let i = 0; i < result.length; i++){

        const r = result[i];

        data[r.map_id] = r.name;
    }
    return data;
}

export function seasonGetAllGametypeNames(seasonId){

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`seasonId must be valid integer`);

    let query = `SELECT DISTINCT uc.gametype_id, nstats_gametypes.name 
    FROM nstats_seasons_unique_match_combinations as uc
    LEFT JOIN nstats_gametypes ON nstats_gametypes.id = uc.gametype_id
    WHERE uc.gametype_id!=0`;

    const vars = [];
    if(seasonId !== 0){
        query += ` AND uc.season_id=?`;
        vars.push(seasonId);
    }

    const result = simpleQuery(query, vars);

    const data = {};
    
    for(let i = 0; i < result.length; i++){

        const r = result[i];

        data[r.gametype_id] = r.name;
    }

    return data;
}


function deleteAllPlayerSeasonData(seasonId){

    const tables = [
        
        "nstats_player_totals_max", 
        "nstats_player_totals_weapons", 
        "nstats_player_totals_ctf",
        "nstats_totals_player_weapon_damage",
        "nstats_player_ctf_league",
        "nstats_rankings",
        "nstats_player_totals",
        
    ];

    for(let i = 0; i < tables.length; i++){

        const t = tables[i];
    
        const query = `DELETE FROM ${t} WHERE season_id=?`;

        simpleQuery(query, [seasonId]);
    }
}


function deleteSeasonUniqueMatchCombinations(seasonId){

    const query = `DELETE FROM nstats_seasons_unique_match_combinations WHERE season_id=?`;

    return simpleQuery(query, [seasonId]);
}


function replaceMatchesSeasonId(find, replace){

    const query = `UPDATE nstats_matches SET season_id=? WHERE season_id=?`;

    return simpleQuery(query, [replace, find]);
}

export function deleteSeason(seasonId){

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`seasonId must be a valid integer.`);
    if(seasonId === 0) throw new Error(`You can not delete season 0.`);

    deleteAllPlayerSeasonData(seasonId);
    deleteSeasonUniqueMatchCombinations(seasonId);
    deleteAllMapWeaponsTotals(seasonId);
    replaceMatchesSeasonId(seasonId, 0);

    simpleQuery(`DELETE FROM nstats_seasons WHERE id=?`, [seasonId]);

    return {"message": "passed"};
}


function recalculateSeasonPlayerTotals(seasonId){

    //lazy need to add variant for just seasons
    playersRecalculateAllTotals(false);

    //await ctfRecalculatePlayerTotals(seasonId);
    weaponsUpdatePlayerTotals(null, seasonId)

    playerWeaponDamageRecalculateSeasonTotals(seasonId);
    /*
    TODO:
    X nstats_player_totals
    X nstats_player_totals_max
    X nstats_player_totals_weapons
    X nstats_player_totals_ctf
    X nstats_rankings
    X nstats_map_weapon_totals
    X nstats_map_rankings
    X nstats_player_ctf_league
    X nstats_totals_player_weapon_damage
    X nstats_seasons_servers
    X nstats_seasons_gametypes
    X nstats_seasons_maps
    X nstats_seasons_unique_match_combinations
    */
}


function assignSeasonIdToMatchesInRange(seasonId, startDate, endDate){

    const query = `UPDATE nstats_matches SET season_id=? WHERE date>=? AND date<=?`;

    return simpleQuery(query, [seasonId, startDate, endDate]);  
}

function removeSeasonIdFromMatches(seasonId){

    const query = `UPDATE nstats_matches SET season_id=0 WHERE season_id=?`;

    return simpleQuery(query, [seasonId]);
}

export function recalculateSeason(seasonId){

    new Message(`Recalculate season with id of ${seasonId}`,"note");

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`seasonId must be a valid integer.`);
    if(seasonId === 0){

        calculateSeasonStats(seasonId);
        //lazy as this does it for all seasons not just the one we want
        weaponsRecalculateAllMapTotals();
        return;
        //throw new Error(`You can not delete season 0.`);

    }

    const seasonInfo = getSeasonById(seasonId);
    if(seasonInfo === null) throw new Error(`season doesn't exist`);

    new Message(`recalculateSeasons ${seasonInfo.name}`,"note");


    //just incase season start and or end date have been modified to avoid stragglers
    removeSeasonIdFromMatches(seasonId);
    assignSeasonIdToMatchesInRange(seasonId, seasonInfo.start_date, seasonInfo.end_date);

    deleteSeasonUniqueMatchCombinations(seasonId);
    calculateSeasonStats(seasonId);

    deleteAllPlayerSeasonData(seasonId);
    
    deleteAllMapWeaponsTotals(seasonId);


    recalculateSeasonPlayerTotals(seasonId);

    const ctfLeagueSettings = getLeagueSiteSettings();
    ctfLeagueRecalculateSeasonAllTables(seasonId, ctfLeagueSettings);
 
    rankingsRecalculateSeason(seasonId);
    //lazy as this does it for all seasons not just the one we want
    weaponsRecalculateAllMapTotals();

    new Message(`Finished recalculating season data for ${seasonInfo.name}`,"pass");

    
}

export function seasonsDeleteGametypeStats(gametypeId){

    const vars = [gametypeId];

    const comboQuery = `DELETE FROM nstats_seasons_unique_match_combinations WHERE gametype_id=?`;

    simpleQuery(comboQuery, vars);
    
}

export function seasonsDeleteMapStats(mapId){

    const vars = [mapId];

    const comboQuery = `DELETE FROM nstats_seasons_unique_match_combinations WHERE map_id=?`;

    simpleQuery(comboQuery, vars);

}


export function debugCheckForOrphanedData(){


    const tables = [
        "nstats_matches",
        "nstats_player_totals",
        "nstats_player_totals_weapons",
        "nstats_player_totals_ctf",
        "nstats_rankings",
        "nstats_map_weapon_totals",
        "nstats_player_ctf_league",
        "nstats_totals_player_weapon_damage",
        "nstats_player_totals_max",
        "nstats_seasons_unique_match_combinations"
    ];


    

    for(let i = 0; i < tables.length; i++){

        const table = tables[i];
        const query = `SELECT COUNT(*) as total_rows FROM ${table} WHERE season_id !=0 AND season_id NOT IN(SELECT id FROM nstats_seasons)`;

        console.log(simpleQuery(query));
    }
}

export function getPlayerActiveSeasons(playerId){

    const query = `SELECT DISTINCT season_id FROM nstats_player_totals WHERE player_id=? AND season_id!=0`;

    const result = simpleQuery(query, [playerId]);

    return result.map((r) =>{ return r.season_id});
}

function mergeServersGetAffectedSeasons(oldId){

    const query = `SELECT DISTINCT season_id FROM nstats_seasons_unique_match_combinations WHERE server_id=?`;

    const result = simpleQuery(query, [oldId]);

    return result.map((r) =>{
        return r.season_id;
    });
}

/**
 * Delete oldId data from seasons table
 * @param {*} oldId 
 * @param {*} newId 
 */
export function seasonsMergeServers(oldId, newId){

    const tables = [
        `nstats_seasons_unique_match_combinations`,
    ];

    const seasonIds = mergeServersGetAffectedSeasons(oldId);

    for(let i = 0; i < tables.length; i++){

        const t = tables[i];

        simpleQuery(`DELETE FROM ${t} WHERE server_id=?`, [oldId]);
    }


    for(let i = 0; i < seasonIds.length; i++){

        calculateSeasonStats(seasonIds[i]);
    }
}

export function seasonsGetMatchesSeasonIds(matchIds){

    if(matchIds.length === 0) return {};

    const query = `SELECT id,season_id FROM nstats_match WHERE id IN(?)`;

    const result = simpleQuery(query, [matchIds]);

    const data = {};

    for(let i = 0; i < result.length; i++){
        data[result[i].id] = result[i].season_id;
    }

    return data;
}


/**
 * If week is 52nd merge it with 51st instead
 * @param {Number} year
 * @param {Number} weekIndex 0-52
 */
export function seasonGetWeekStartAndEndDate(year, weekIndex){

    //force 53rd week to be 52nd
    if(weekIndex === 52){
        weekIndex = 51;
    }

    
    const startDate =  new Date(year, 0, 1 + weekIndex * 7, 0, 0, 0, 0)

    let endDate = null;
    

    //make sure final week ends on the 31st even if its more than 7 days
    //we don't want a 1 day week at the end of the year
    if(weekIndex === 51){
        endDate = new Date(year, 11, 31, 23, 59, 59, 999);
    }else{
        endDate = new Date(year, 0, 1 + weekIndex * 7 + 6, 23, 59, 59, 999);
    }


    return {startDate, endDate}
}


export function seasonGetMonthStartAndEndDate(year, monthIndex){

    const startDate = new Date(year, monthIndex, 1);
    const endDate = new Date(year, monthIndex + 1, 0, 23, 59, 59, 999);

    return {startDate, endDate};

}

export function seasonGetYearStartAndEndDate(year){

    const startDate = new Date(year, 0);
    const endDate = new Date(parseInt(year) + 1, 0, 0, 23, 59, 59, 999);

    return {startDate, endDate}
}

function createAutoSeasonFromExistingData(seasonsSettings){


    const mode = seasonsSettings["Automatic Seasons Timeframe"].value;
    //console.log(mode);
    let found = [];

    const query = `INSERT INTO nstats_seasons VALUES(NULL,?,?,?,1)`;


    if(mode === "month"){

        found = simpleQuery(`SELECT DISTINCT strftime('%m', date) as month, strftime('%Y', date) as year FROM nstats_matches`);
        
        for(let i = 0; i < found.length; i++){

            const monthIndex = parseInt(found[i].month) - 1;
            const {startDate, endDate} = seasonGetMonthStartAndEndDate(found[i].year, monthIndex);

            simpleQuery(query, [startDate, endDate, `${getMonthName(monthIndex, true)} ${found[i].year}`]);
        }

    }else if(mode === "week"){
        
        found = simpleQuery(`SELECT DISTINCT CEIL(strftime('%j', date) / 7) as week, strftime('%Y', date) as year FROM nstats_matches`);

        for(let i = 0; i < found.length; i++){

            const f = found[i];

            let weekIndex = f.week;
  
            const {startDate, endDate} = seasonGetWeekStartAndEndDate(f.year, weekIndex);

            if(f.week > 51) f.week = 51;

            simpleQuery(query, [startDate, endDate, `Week ${f.week + 1} of ${f.year}`]);
        }

    }else if(mode === "year"){

        found = simpleQuery(`SELECT DISTINCT strftime('%Y', date) as year FROM nstats_matches`);

        for(let i = 0; i < found.length; i++){

            const f = found[i];

            const {startDate, endDate} = seasonGetYearStartAndEndDate(f.year);
            simpleQuery(query, [startDate, endDate, f.year]);
        }

    }else{

        throw new Error("Unknown mode passed to createAutoSeasonFromExistingData");
    }
    //console.log(found);
    //console.log(simpleQuery(`SELECT date(date) as fart_flaps,strftime('%j') as day_of_year,strftime('%j') / 7 as week_of_year FROM nstats_matches`));
}

export function seasonGetAutoSeasonTimeFrame(){

    const result = simpleQuery(`SELECT value FROM nstats_seasons_settings WHERE name = 'Automatic Seasons Timeframe'`);

    if(result.length === 0) throw new Error(`Missing Automatic Seasons Timeframe setting`);

    return result[0].value;
}


/**
 * Set all match season_ids to 0 and delete all totals
 */
function deleteAllSeasonsData(){

    const updateTables = [
        "nstats_matches",
    ];

    const deleteTables = [
        "nstats_seasons",
        "nstats_rankings",
        "nstats_player_totals_damage",
        "nstats_player_totals_max",
        "nstats_seasons_unique_match_combinations",
        "nstats_player_ctf_league",
        "nstats_map_weapon_totals",
        "nstats_player_totals",
        "nstats_player_totals_weapons",
        "nstats_totals_player_weapon_damage",
        "nstats_player_totals_ctf",
        "nstats_classic_player_totals_weapon_stats"

    ];

    for(let i = 0; i < updateTables.length; i++){

        simpleQuery(`UPDATE ${updateTables[i]} SET season_id=0`);
    }

    for(let i = 0; i < deleteTables.length; i++){

        simpleQuery(`DELETE FROM ${deleteTables[i]}`);
    }
}

/**
 * Assigns season_id to matches table by id, function 
 * @param {*} seasonId 
 */
function assignSeasonIdToMatches(seasonId){

    const seasonInfo = getSeasonById(seasonId);
    if(seasonInfo === null) throw new Error(`season doesn't exist`);

    assignSeasonIdToMatchesInRange(seasonId, seasonInfo.start_date, seasonInfo.end_date);

   
}

function createAllUMCTotalsQuery(bGroupSeasons, bGroupServers, bGroupGametypes, bGroupMaps){


    let groupBy = ``;

    if(bGroupSeasons || bGroupServers || bGroupGametypes || bGroupMaps){

        groupBy = `GROUP BY `;
        let bAddComma = false;

        if(bGroupSeasons){
            groupBy += `season_id`;
            bAddComma = true;
        }

        if(bGroupServers){
            if(bAddComma) groupBy += `, `;
            groupBy += `server_id`;
            bAddComma = true;
        }

        if(bGroupGametypes){
            if(bAddComma) groupBy += `, `;
            groupBy += `gametype_id`
            bAddComma = true;
        }

        if(bGroupMaps){
            if(bAddComma) groupBy += `, `;
            groupBy += `map_id`;
            bAddComma = true;
        }
    }


    return `SELECT 
    NULL as id,
    ${(bGroupSeasons) ? "season_id" : "0 as season_id" },
    ${(bGroupServers) ? "server_id" : "0 as server_id"},
    ${(bGroupGametypes) ? "gametype_id" : "0 as gametype_id"},
    ${(bGroupMaps) ? "map_id" : "0 as map_id"},
    COALESCE(SUM(matches), 0) as matches, 
    COALESCE(SUM(playtime), 0) as playtime, 
    COALESCE(MIN(first_match), '1999-11-30T00:00:00.000Z') as first_match, 
    COALESCE(MAX(last_match), '1999-11-30T00:00:00.000Z') as last_match,
    0 as total_players
    FROM combo_totals
    ${(bGroupSeasons) ? "WHERE season_id!=0" : ""}
    ${groupBy}`;
}

export function createAllSeasonsUniqueMatchCombinations(){


    simpleQuery(`DELETE FROM nstats_seasons_unique_match_combinations`);

    const query = `WITH combo_totals AS (
        SELECT NULL as id,m.season_id,m.server_id,m.gametype_id,m.map_id, 
        COUNT(*) as matches,
        SUM(playtime) as playtime,
        MAX(date) as last_match,
        MIN(date) as first_match,
        0 as total_players
        FROM nstats_matches as m
        GROUP BY m.season_id,m.server_id,m.gametype_id,m.map_id)

        --seasons, server, gametypes and map totals
    INSERT INTO nstats_seasons_unique_match_combinations 
    
    SELECT * FROM combo_totals 
        --seasons server totals 
    UNION ALL ${createAllUMCTotalsQuery(true, true, false, false)}   
        --seasons gametype totals 
    UNION ALL ${createAllUMCTotalsQuery(true, false, true, false)}
        --seasons map totals    
    UNION ALL ${createAllUMCTotalsQuery(true, false, false, true)}    
    -- seasons all time totals
    UNION ALL ${createAllUMCTotalsQuery(true, false, false, false)}    

        --all time server totals 
    UNION ALL ${createAllUMCTotalsQuery(false, true, false, false)}   
        --all time gametype totals 
    UNION ALL ${createAllUMCTotalsQuery(false, false, true, false)}
        --all time map totals    
    UNION ALL ${createAllUMCTotalsQuery(false, false, false, true)}    
    -- all time all time totals
    UNION ALL ${createAllUMCTotalsQuery(false, false, false, false)}    
    `;

    return simpleQuery(query);
}

export function seasonsDeleteAllCreateAuto(){

    simpleQuery(`BEGIN TRANSACTION`);

    try{

        //delete all at once instead of season by season
        deleteAllSeasonsData();

        const seasonsSettings = getSeasonsSettings();
        createAutoSeasonFromExistingData(seasonsSettings);

        const newSeasons = getAllSeasonIds(true);

        for(let i = 0; i < newSeasons.length; i++){
            
            assignSeasonIdToMatches(newSeasons[i]);
            const ctfLeagueSettings = getLeagueSiteSettings();
            ctfLeagueRecalculateSeasonAllTables(newSeasons[i], ctfLeagueSettings);
        }


        simpleQuery("COMMIT");
        //if there is an error we can just skip this
        seasonsRecalculateAll();
    
        

    }catch(err){

        simpleQuery("ROLLBACK");
        console.trace(err);
    }
}


export function getSeasonDateStats(seasonId){

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`seasonId must be an interger`);
    let where = ``;
    const vars =[];

    if(seasonId !== 0){
        where = ` WHERE season_id=?`;
        vars.push(seasonId);
    }

    const query = `
    WITH date_info AS MATERIALIZED(
    SELECT 
    playtime,
    strftime('%Y', date) as year, 
    strftime('%m', date) as month, 
    strftime('%d', date) as day_of_month, 
    strftime('%w', date) as day_of_week, 
    strftime('%H', date) as hour
    FROM nstats_matches${where})

    SELECT year,month as key,'month' as type,COUNT(*) as total_matches,SUM(playtime) as total_playtime FROM date_info GROUP BY year,month
    UNION ALL SELECT 0 as year,day_of_month,'dom',COUNT(*),SUM(playtime) FROM date_info GROUP BY day_of_month
    UNION ALL SELECT 0 as year,day_of_week,'dow',COUNT(*),SUM(playtime) FROM date_info GROUP BY day_of_week
    UNION ALL SELECT 0 as year,hour,'hour',COUNT(*),SUM(playtime) FROM date_info GROUP BY hour
    `;

    return simpleQuery(query, vars);
}


/**
 * delete all data and create fresh data for all seasons
 */
export function seasonsCalculateUniqueMatchCombinations(bSkipTransaction){

    if(!bSkipTransaction){
        simpleQuery("BEGIN TRANSACTION");
    }

    try{
        simpleQuery(`DELETE FROM nstats_seasons_unique_match_combinations`);
        //reset auto inc
        simpleQuery(`DELETE FROM SQLITE_SEQUENCE WHERE name='nstats_seasons_unique_match_combinations'`);
        createAllSeasonsUniqueMatchCombinations();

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


export function seasonsRecalculateAll(){

    simpleQuery("BEGIN TRANSACTION");
    try{
        const seasonIds = getAllSeasonIds(false);

        for(let i = 0; i < seasonIds.length; i++){

            const sId = seasonIds[i];
            
            assignSeasonIdToMatches(sId);
        }

        //TODO: relcalculate all totals,ctfleagues ect


        //create all at once instead of season by season
        createAllSeasonsUniqueMatchCombinations();

        // nned to recalculate player weapon totals
        // need to recalculate player damage totals
        
        
        playerWeaponDamageRecalculateAll();


        playersRecalculateAllTotals(true);
        weaponsRecalculateAllPlayerTotals(true);
        rankingsRecalculateAll(true);

        weaponsRecalculateAllMapTotals(true);

        //must be called as recalculate season itself doesnt calculate this
        updateUniqueMatchCominationsPlayerCount(true);

        simpleQuery("COMMIT");
    }catch(err){
        console.trace(err);
        simpleQuery("ROLLBACK");
    }
}