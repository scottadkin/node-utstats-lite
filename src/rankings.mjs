import { simpleQuery } from "./database.mjs";
import { sanitizePagePerPage } from "./generic.mjs";
import {seasonGetAllGametypeNames, seasonGetAllMapNames } from "./seasons.mjs";


export const DEFAULT_RANKING_SETTINGS = [
    // penalty is score * points
    {"category": "penalty", "name": "under_30", "displayName": "Under 30 Minutes Playtime Penalty", "points": 0.10},
    {"category": "penalty", "name": "under_60", "displayName": "Under 60 Minutes Playtime Penalty", "points": 0.15},
    {"category": "penalty", "name": "under_90", "displayName": "Under 90 Minutes Playtime Penalty", "points": 0.20},
    {"category": "penalty", "name": "under_120", "displayName": "Under 2 Hours Playtime Penalty", "points": 0.25},
    {"category": "penalty", "name": "under_180", "displayName": "Under 3 Hours Playtime Penalty", "points": 0.40},
    {"category": "penalty", "name": "under_240", "displayName": "Under 4 Hours Playtime Penalty", "points": 0.50},
    {"category": "penalty", "name": "under_300", "displayName": "Under 5 Hours Playtime Penalty", "points": 0.66},
    {"category": "penalty", "name": "under_600", "displayName": "Under 10 Hours Playtime Penalty", "points": 0.75},
    {"category": "penalty", "name": "min_matches", "displayName": "Minimum Matches Played", "points": 20},
    {"category": "penalty", "name": "map_min_matches", "displayName": "Minimum Matches Played(Map Rankings)", "points": 5},

    {"category": "general", "name": "kills", "displayName": "Kill", "points": 300},
    {"category": "general", "name": "deaths", "displayName": "Death", "points": -150},
    {"category": "general", "name": "suicides", "displayName": "Suicide", "points": -150},
    {"category": "general", "name": "team_kills", "displayName": "Team Kill", "points": -1200},
    {"category": "general", "name": "spree_1", "displayName": "Killing Spree", "points": 600},
    {"category": "general", "name": "spree_2", "displayName": "Rampage", "points": 600},
    {"category": "general", "name": "spree_3", "displayName": "Dominating", "points": 900},
    {"category": "general", "name": "spree_4", "displayName": "Unstoppable", "points": 1200},
    {"category": "general", "name": "spree_5", "displayName": "Godlike", "points": 1800},
    {"category": "general", "name": "multi_1", "displayName": "Double Kill", "points": 600},
    {"category": "general", "name": "multi_2", "displayName": "Multi Kill", "points": 600},
    {"category": "general", "name": "multi_3", "displayName": "Ultra Kill", "points": 600},
    {"category": "general", "name": "multi_4", "displayName": "Monster Kill", "points": 1200},

    {"category": "ctf", "name": "flag_taken", "displayName": "Flag Taken", "points": 600},
    {"category": "ctf", "name": "flag_pickup", "displayName": "Flag Pickup", "points": 600},
    {"category": "ctf", "name": "flag_drop", "displayName": "Flag Dropped", "points": 0},
    {"category": "ctf", "name": "flag_assist", "displayName": "Flag Assist", "points": 3000},
    {"category": "ctf", "name": "flag_cover", "displayName": "Flag Cover", "points": 1800},
    {"category": "ctf", "name": "flag_seal", "displayName": "Flag Seal", "points": 1200},
    {"category": "ctf", "name": "flag_cap", "displayName": "Flag Capture", "points": 6000},
    {"category": "ctf", "name": "flag_kill", "displayName": "Flag Kill", "points": 1200},
    {"category": "ctf", "name": "flag_return", "displayName": "Flag Return", "points": 600},
    {"category": "ctf", "name": "flag_return_base", "displayName": "Flag Return Base", "points": 50},
    {"category": "ctf", "name": "flag_return_mid", "displayName": "Flag Return Mid", "points": 100},
    {"category": "ctf", "name": "flag_return_enemy_base", "displayName": "Flag Return Enemy Base", "points": 200},
    {"category": "ctf", "name": "flag_return_save", "displayName": "Flag Return Save", "points": 250},
];

function bRankingSettingExist(category, name){

    const query = `SELECT COUNT(*) as total_rows FROM nstats_ranking_settings WHERE category=? AND name=?`;
    const result = simpleQuery(query, [category, name]);

    return result[0].total_rows > 0;
}


function insertRankingSetting(data){

    const query = `INSERT INTO nstats_ranking_settings VALUES(NULL,?,?,?,?)`;

    simpleQuery(query,[
        data.category,
        data.name,
        data.displayName,
        data.points
    ]);
}


export function insertDefaultRankingSettings(){


    for(let i = 0; i < DEFAULT_RANKING_SETTINGS.length; i++){

        const s = DEFAULT_RANKING_SETTINGS[i];

        if(!bRankingSettingExist(s.category, s.name)){
            insertRankingSetting(s);
        }
    }
}

export function getRankingSettings(bIncDisplayName){

    if(bIncDisplayName === undefined) bIncDisplayName = false;

    const query = `SELECT category,name,points${(bIncDisplayName) ? ",display_name" : ""} FROM nstats_ranking_settings`;

    const result = simpleQuery(query);

    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        if(data[r.category] === undefined){
            data[r.category] = {};
        }

        
        if(bIncDisplayName){
            data[r.category][r.name] = {"points": r.points, "displayName": r.display_name}
        }else{
            data[r.category][r.name] = r.points;
        }
    }


    return data;
}


function getRankingPlayerCount(seasonId, gametypeId, mapId, minDate){

    const query = `SELECT COUNT(*) as total_rows FROM nstats_rankings WHERE season_id=? AND gametype_id=? AND map_id=? AND last_active>=?`;

    const result = simpleQuery(query, [seasonId, gametypeId, mapId, minDate]);

    return result[0].total_rows;
}


/**
 * 
 * @param {*} targetId 
 * @param {*} page 
 * @param {*} perPage 
 * @param {*} timeRange 
 * @param {*} type if undefined will fetch gametype rankings
 * @returns 
 */
export function getRankings(seasonId, gametypeId, mapId, page, perPage, timeRange){

    const day = 60 * 60 * 24;

    const now = new Date();
    const minDate = (timeRange > 0) ? new Date(now - day * timeRange * 1000) : new Date(0);

    const [cleanPage, cleanPerPage, start] = sanitizePagePerPage(page, perPage);

    const vars = [seasonId, gametypeId, mapId, minDate, start, cleanPerPage];

    const query = `SELECT rt.player_id,
    rt.matches,
    rt.playtime,
    rt.score,
    rt.last_active,
    p.name,
    p.country
    FROM nstats_rankings as rt 
    LEFT JOIN nstats_players as p ON p.id = rt.player_id
    WHERE rt.season_id=? AND  rt.gametype_id=? AND rt.map_id=? AND rt.last_active>=? ORDER by rt.score DESC LIMIT ?, ?`;

    const data = simpleQuery(query, vars);
    const totalResults = getRankingPlayerCount(seasonId, gametypeId, mapId, minDate);

    return {data, totalResults};
}

export function getAllSettings(){

    return simpleQuery(`SELECT * FROM nstats_ranking_settings`);
}


function updateRankingSetting(id, value){

    const query = `UPDATE nstats_ranking_settings SET points=? WHERE id=?`;

    return simpleQuery(query, [value, id]);
}

export function updateRankingSettings(settings){

    const passed = [];
    const fails = [];

    for(let i = 0; i < settings.length; i++){

        const s = settings[i];

        const result = updateRankingSetting(s.id, s.value);

        if(result.affectedRows > 0){
            passed.push(s.id);
        }else{
            fails.push(s.id);
        }
    }

    return {passed, fails};
}

export function getPlayerRankings(playerId, minDate, seasonId){

    const query = `WITH rankings AS(SELECT nstats_rankings.score,
    nstats_rankings.player_id,
    nstats_rankings.gametype_id,
    nstats_rankings.map_id,
    nstats_rankings.matches,
    nstats_rankings.playtime,
    nstats_rankings.last_active,
    nstats_rankings.season_id,
    RANK() OVER(
        PARTITION BY gametype_id,map_id ORDER BY score DESC
    ) as position
     FROM nstats_rankings 
     WHERE  last_active>=? AND season_id=?)
    SELECT rankings.*,
    IF(gametype_id = 0, 'All Time', COALESCE(nstats_gametypes.name, 'Not Found')) as gametype_name,
    IF(map_id = 0, 'All Time', COALESCE(nstats_maps.name, 'Not Found')) as map_name 
    FROM rankings 
    
    LEFT JOIN nstats_gametypes ON gametype_id=nstats_gametypes.id
    LEFT JOIN nstats_maps ON map_id=nstats_maps.id
    WHERE player_id=?
    `;

    return simpleQuery(query, [minDate, seasonId, playerId])

}


export function getUniqueMaps(){

    const query = `SELECT DISTINCT map_id FROM nstats_rankings`;

    const result = simpleQuery(query);

    return result.map((r) =>{
        return r.map_id;
    });
}


export function getUniqueGametypes(){

    const query = `SELECT DISTINCT gametype_id FROM nstats_rankings`;

    const result = simpleQuery(query);

    return result.map((r) =>{
        return r.gametype_id;
    });
}

//use for rankings main page instead of just using the latest
export function getMostActiveInTimeRange(seasonId, type, timeRange){

    let column = "";
    let where = ``;

    if(type === "gametype"){
        column = "gametype_id";
        where = ` AND gametype_id !=0 `;
    }else if(type === "map"){
        column = "map_id";
        where = `AND map_id != 0`;
    }else if(type === "custom"){
        column = "gametype_id";
        where = ` AND gametype_id !=0 `;
    }

    const query = `SELECT ${column} as id,COUNT(*) as total_players FROM nstats_rankings 
    WHERE last_active>=? AND season_id=?${where} GROUP BY ${column} ORDER BY total_players DESC LIMIT 1`;

    const minDate = new Date(Date.now() - 60 * 60 * 24 * 1000 * timeRange);

    const result = simpleQuery(query, [minDate, seasonId]);

    if(result.length === 0) return 0;
    return result[0].id;

}


export function getMinMatchesSetting(type){

    type = type.toLowerCase();

    const targetName = (type === "gametype") ? "min_matches" : "map_min_matches";

    const query = `SELECT points FROM nstats_ranking_settings WHERE category='penalty' AND name=?`;

    const result = simpleQuery(query, [targetName]);

    if(result.length === 0) return null;

    return result[0].points;
}


function getMapsPlayedWithRankingGametype(gametypeId, seasonId, bIgnoreAllTime){


    let query = `SELECT DISTINCT r.map_id,m.name as name FROM nstats_rankings as r
    
    INNER JOIN nstats_maps as m ON r.map_id = m.id
    WHERE gametype_id=? AND season_id=?`;

    if(bIgnoreAllTime){
        query += ` AND map_id!=0`
    }

    const result = simpleQuery(query, [gametypeId, seasonId]);

    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        data[r.map_id] = r.name;
    }
    return data;
}

export function sanitizeRankingsPageReq(req, pageSettings, seasonInfo){

    let mode = req?.query?.mode ?? "gametype";
    mode = mode.toLowerCase();

    if(mode !== "gametype" && mode !== "map" && mode !== "custom") mode = "gametype";

    let page = (req.query.p !== undefined) ? parseInt(req.query.p) : 1;
    let perPage = req.query.pp ?? pageSettings["Results Per Page"] ?? 25;
    let gametypeId = (req.query.g !== undefined) ? parseInt(req.query.g) : 0;
    let mapId = (req.query.m !== undefined) ? parseInt(req.query.m) : 0;
    let seasonId = req.params?.season ?? 0;

    if(gametypeId !== gametypeId || mapId !== mapId){

        throw new Error(`gametypeId and mapId must be valid integers`);
    }

    seasonId = parseInt(seasonId);

    let defaultLastActive = 28;

    if(req.query.tf !== undefined){
        defaultLastActive = req.query.tf;
    }else{

        const key = (mode === "gametype") ? "Default Last Active Limit(Gametypes)" : "Default Last Active Limit(Maps)"
        defaultLastActive = pageSettings?.[key];
    }

    let timeRange = defaultLastActive;

    if(seasonInfo.bSeasonEnded){
        timeRange = 0;
    }

    const gametypeNames =(mode === "gametype" || mode === "custom") ? seasonGetAllGametypeNames(seasonId) : {};
    
    const mapNames = getMapsPlayedWithRankingGametype(gametypeId, seasonId, mode !== "custom");
    
    let typeName = "Not Found";
    let targetId = 0;

    if(mode === "gametype" && gametypeId === 0){

        targetId = getMostActiveInTimeRange(seasonId, "gametype", timeRange);
        gametypeId = targetId;
        typeName = gametypeNames[targetId];

    }else if(mode === "map" && mapId === 0){

        targetId = getMostActiveInTimeRange(seasonId, "map", timeRange);
        mapId = targetId;
        typeName = mapNames[targetId];

    }else if(mode === "custom" && gametypeId === 0 && mapId === 0){

        targetId = getMostActiveInTimeRange(seasonId, "custom", timeRange);
        gametypeId = targetId;

        typeName = "";

        if(gametypeId !== 0){
            typeName += `${gametypeNames[gametypeId]}`;
        }

        if(mapId !== 0){
            if(typeName !== "") typeName += ` - `;
            typeName += `${mapNames[mapId]}`;
        }

        if(typeName === ""){
            typeName = "Custom";
        }

    }else if(mode === "gametype"){
        typeName = gametypeNames[gametypeId];
    }else if(mode === "map"){
        typeName = mapNames[mapId];
    }else if(mode === "custom"){

        typeName = "";

        if(gametypeId !== 0){
            typeName += `${gametypeNames[gametypeId]}`;
        }

        if(mapId !== 0){
            if(typeName !== "") typeName += ` - `;
            typeName += `${mapNames[mapId]}`;
        }


        

    }

    
    return {mode, gametypeNames, mapNames, gametypeId, mapId, timeRange, typeName, page, perPage, seasonId}
}

/**
 * return minute,value pairs for all time penalties by settings
 * @param {Object} settings 
 * @returns 
 */
function getPenaltiesByMinutes(settings){

    if(settings.penalty === undefined) throw new Error(`Missing penalties`);

    const found = [];

    const reg = /^under_(\d+)$/i;

    const keys = Object.keys(settings.penalty);

    for(let i = 0; i < keys.length; i++){

        const result = reg.exec(keys[i]);

        if(result === null) continue;
        const minutes = parseInt(result[1]);
        const value = settings.penalty[keys[i]];

        found.push({minutes, value});
    }

    //make sure it's ordred for createSQLpenaltyCase
    found.sort((a, b) =>{

        a = a.minutes; 
        b = b.minutes;

        if(a < b){
            return -1;
        }else if(a > b){
            return 1;
        }
        return 0;

    });


    return found;
}


function createSQLPenaltyCase(penalties){

    if(penalties.length === 0) throw new Error(`createSQLPenaltyCase requires at least 1 penalty in the penalties array`);

    let string = `CASE total_points `;

    for(let i = 0; i < penalties.length; i++){

        const {minutes, value} = penalties[i];

        string += ` WHEN minutes_played <= ${minutes} THEN COALESCE(total_points / NULLIF(minutes_played, 0), 0) * ${value}`;
    }

    string += ` ELSE COALESCE(total_points / NULLIF(minutes_played, 0), 0)`


    return `${string} END`;
}


function getAndSplitSettings(){

    const settings = getRankingSettings(false);
    
    const penalties = getPenaltiesByMinutes(settings);

    const minMatches = settings.penalty.min_matches;

    const ctf = settings.ctf;
    const general = settings.general;

    return {penalties, minMatches, ctf, general}
}

function createCalculateCTE(seasonId, general, ctf){

    let where = ``;

    if(seasonId == null){
        where = `(pt.season_id != 0 OR pt.gametype_id != 0 OR pt.map_id != 0)`;
    }else{
        where = `pt.season_id = ?`;
    }

    return `WITH points_totals AS (SELECT pt.player_id,pt.season_id,pt.gametype_id,pt.map_id,
    pt.total_matches as matches,
    pt.playtime,
    pt.playtime / 60 as minutes_played,
    pt.last_active,
    pt.kills * ${general.kills} +
    pt.suicides * ${general.suicides} +
    pt.team_kills * ${general.team_kills} +
    pt.spree_1 * ${general.spree_1} +
    pt.spree_2 * ${general.spree_2} +
    pt.spree_3 * ${general.spree_3} +
    pt.spree_4 * ${general.spree_4} +
    pt.spree_5 * ${general.spree_5} +
    pt.multi_1 * ${general.multi_1} +
    pt.multi_2 * ${general.multi_2} +
    pt.multi_3 * ${general.multi_3} +
    pt.multi_4 * ${general.multi_4} +
    COALESCE(ctf.flag_taken, 0) * ${ctf.flag_taken} +
    COALESCE(ctf.flag_pickup, 0) * ${ctf.flag_pickup} +
    COALESCE(ctf.flag_drop, 0) * ${ctf.flag_drop} +
    COALESCE(ctf.flag_assist, 0) * ${ctf.flag_assist} +
    COALESCE(ctf.flag_cover, 0) * ${ctf.flag_cover} +
    COALESCE(ctf.flag_seal, 0) * ${ctf.flag_seal} +
    COALESCE(ctf.flag_cap, 0) * ${ctf.flag_cap} +
    COALESCE(ctf.flag_kill, 0) * ${ctf.flag_kill} +
    COALESCE(ctf.flag_return, 0) * ${ctf.flag_return} +
    COALESCE(ctf.flag_return_base, 0) * ${ctf.flag_return_base} +
    COALESCE(ctf.flag_return_mid, 0) * ${ctf.flag_return_mid} +
    COALESCE(ctf.flag_return_enemy_base, 0) * ${ctf.flag_return_enemy_base} +
    COALESCE(ctf.flag_return_save, 0) * ${ctf.flag_return_save} as total_points
    
    FROM nstats_player_totals AS pt 
    LEFT JOIN nstats_player_totals_ctf as ctf ON 
        ctf.player_id = pt.player_id AND 
        ctf.season_id = pt.season_id AND 
        ctf.gametype_id = pt.gametype_id AND 
        ctf.map_id = pt.map_id
    WHERE pt.total_matches >= ? AND ${where})`
}

export function rankingsRecalculateAll(bSkipTransaction){
    
    if(!bSkipTransaction){
        simpleQuery("BEGIN TRANSACTION");
    }

    try{

        simpleQuery("DELETE FROM nstats_rankings");

        const {penalties, minMatches, ctf, general} = getAndSplitSettings();

        const query = `${createCalculateCTE(null, general, ctf)}
        
        INSERT INTO nstats_rankings SELECT NULL as id,player_id,season_id,gametype_id,map_id,matches,playtime,
        ${createSQLPenaltyCase(penalties)} as score,
        last_active FROM points_totals`;

        simpleQuery(query, [minMatches]);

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

export function rankingsRecalculateSeason(seasonId, bSkipTransaction){

    if(!bSkipTransaction){
        simpleQuery("BEGIN TRANSACTION");
    }

    try{

        simpleQuery("DELETE FROM nstats_rankings WHERE season_id=?", [seasonId]);

        const {penalties, minMatches, ctf, general} = getAndSplitSettings();

        const query = `${createCalculateCTE(seasonId, general, ctf)}
        
        INSERT INTO nstats_rankings SELECT NULL as id,player_id,season_id,gametype_id,map_id,matches,playtime,
        ${createSQLPenaltyCase(penalties)} as score,
        last_active FROM points_totals`;

        simpleQuery(query, [minMatches, seasonId]);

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