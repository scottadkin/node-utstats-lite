import {simpleQuery, sqlInsertReturnRowId, sqliteGetAllTableNamesWithColumnName} from "./database.mjs";
import {getMapNames, getNameById, setMatchResultsMapImages} from "./maps.mjs";
import { getGametypeNames } from "./gametypes.mjs";
import { getAllNames, getServerNames } from "./servers.mjs";
import { getMapImages } from "./maps.mjs";
import { 
    getPlayersById, getBasicPlayerInfo, getPlayerNamesByIds, 
    getPlayerIdsInMatch, updatePlayerTotals,
    getNamesAndHashesById,
    getPlayersAverages
 } from "./players.mjs";
import { 
    getMatchWeaponStats, getWeaponNames, 
    calcMapWeaponsTotals as weaponCalcMapWeaponsTotals, 
    updatePlayerTotals as weaponUpdatePlayerTotals 
} from "./weapons.mjs";
import { getMatchKills, getMatchKillsBasic, deleteMatchKills } from "./kills.mjs";
import { getMatchData as ctfGetMatchData, deleteMatch as ctfDeleteMatch, getCTFPlayersAverages, ctfSetGametypesMapsAsBCTF } from "./ctf.mjs";
import { getMatchData as domGetMatchData, domSetGametypesMapsAsBDOM, getDOMMatchPlayersAPIJSON } from "./domination.mjs";
import md5 from "md5";
import { getWinner, getTeamName, sanitizePagePerPage, 
    mysqlSetTotalsByDate, DAY, setInt, convertTimestamp, 
    getHeatmapDates, toMatchResultString, getPlayer,
    toYYMMDD,
    createYYMMDDBetween
 } from "./generic.mjs";
import { getMatchDamage, deleteMatch as deleteMatchDamage } from "./damage.mjs";
import { recalculateGametype as rankingRecalculateGametype, recalculateMap as rankingRecalculateMap} from "./rankings.mjs";
import { ctfLeagueDeleteMatch, ctfLeagueRecalculateSeasonAllTables, getLeagueSiteSettings } from "./ctfLeague.mjs";
import { toJSONAPIKeyNames } from "./json.mjs";
import { calculateSeasonStats, seasonsRecalculateAll, updateUniqueMatchCominationsPlayerCount } from "./seasons.mjs";


const MATCH_TABLE_COLUMNS_VERBOSE = `nstats_matches.id,
    nstats_matches.server_id,
    nstats_matches.gametype_id,
    nstats_matches.map_id,
    nstats_matches.hardcore,
    nstats_matches.gamespeed,
    nstats_matches.gamespeed_real,
    nstats_matches.tournament_mode,
    nstats_matches.insta,
    nstats_matches.date,
    nstats_matches.playtime,
    nstats_matches.match_start,
    nstats_matches.match_end,
    nstats_matches.players,
    nstats_matches.total_teams,
    nstats_matches.team_0_score,
    nstats_matches.team_1_score,
    nstats_matches.team_2_score,
    nstats_matches.team_3_score,
    nstats_matches.solo_winner,
    nstats_matches.solo_winner_score,
    nstats_matches.target_score,
    nstats_matches.time_limit,
    nstats_matches.mutators,
    nstats_matches.hash,
    nstats_matches.absolute_time,
    nstats_matches.season_id
    `;


export function createMatch(serverId, gametypeId, mapId, bHardcore, tournamentMode, gameSpeed, gameSpeedReal, bInsta, date, playtime, matchStart, matchEnd,
     players, totalTeams, team0Scores, team1Scores, 
    team2Scores, team3Score, soloWinner, soloWinnerScore, targetScore, timeLimit, mutators, absoluteTime, seasonId){

    const query = `INSERT INTO nstats_matches VALUES(NULL,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'',?, ?)`;

    gameSpeed = parseInt(gameSpeed * 100);
    gameSpeedReal = parseInt(gameSpeedReal * 100);

    const vars = [
        serverId, gametypeId, mapId, (bHardcore) ? 1 : 0, (tournamentMode) ? 1 : 0, gameSpeed, gameSpeedReal, bInsta, 
        date, playtime, matchStart, matchEnd, players, totalTeams, team0Scores, 
        team1Scores, team2Scores, team3Score, soloWinner, soloWinnerScore,
        targetScore, timeLimit, mutators, absoluteTime, seasonId
    ];

    const matchId = sqlInsertReturnRowId(query, vars);

    return matchId;
}

function _getUniqueTypeIds(matches){

    const serverIds = new Set();
    const gametypeIds = new Set();
    const mapIds = new Set();


    for(let i = 0; i < matches.length; i++){

        const m = matches[i];

        serverIds.add(m.server_id);
        gametypeIds.add(m.gametype_id);
        mapIds.add(m.map_id);
    }

    return {
        "serverIds": [...serverIds],
        "gametypeIds": [...gametypeIds],
        "mapIds": [...mapIds],
    };
}

/**
 * Get the names for all serverIds, gametypeIds, mapIds that are in the supplied matches
 */
function setMatchTypeNames(matches){

    throw new Error(`Don't use setMatchTypeNames use sql joins`);
    
    const {mapIds, gametypeIds, serverIds} = _getUniqueTypeIds(matches);

    const mapNames = getMapNames(mapIds);
    const gametypeNames = getGametypeNames(gametypeIds);
    const serverNames = getServerNames(serverIds);
    const mapImages = getMapImages(mapNames);

    for(let i = 0; i < matches.length; i++){

        const m = matches[i];
        m.server_name = serverNames[m.server_id];
        m.gametype_name = gametypeNames[m.gametype_id];
        m.map_name = mapNames[m.map_id];
        m.image = mapImages[m.map_name.toLowerCase()];
    }

}



function createSearchWhere(server, gametype, map, seasonId){

    let where = ``;

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`seasonId must be a valid integer`); 

    const whereVars = [];
    const vars = [];

    if(server !== 0){
        whereVars.push(`server_id=?`);
        vars.push(server);
    }

    if(gametype !== 0){
        whereVars.push(`gametype_id=?`);
        vars.push(gametype);
    }

    if(map !== 0){
        whereVars.push(`map_id=?`);
        vars.push(map);
    }

    if(seasonId !== 0){
        whereVars.push(`season_id=?`);
        vars.push(seasonId);
    }

    for(let i = 0; i < whereVars.length; i++){

        const w = whereVars[i];

        if(i === 0){
            where = `WHERE ${w} `;
        }else{
            where += ` AND ${w} `;
        }
    }


    return {where, vars}
}


export function getTotalMatches(server, gametype, map, seasonId){

    const {where, vars} = createSearchWhere(server, gametype, map, seasonId);
    const query = `SELECT COUNT(*) as total_matches FROM nstats_matches ${where}`;

    const result = simpleQuery(query, vars);

    if(result.length > 0) return result[0].total_matches;
    return 0;
}

export async function getRecentMatches(dirtyPage, dirtyPerPage, server, gametype, map, bHomePage, seasonId){

    const DEFAULT_PER_PAGE = 50;

    let page = 0;
    let perPage = 0;
    let start = 0;

    if(!seasonId) seasonId = 0;

    if(!bHomePage){

        [page, perPage, start] = sanitizePagePerPage(dirtyPage, dirtyPerPage);

    }else{

        page = 0;
        perPage = parseInt(dirtyPerPage);

        if(perPage !== perPage){

            perPage = 5;

        }else{

            if(perPage < 1){
                perPage = 1;
            }else if(perPage > 100){
                perPage = 100;
            }
        }

    }

    server = parseInt(server);
    gametype = parseInt(gametype);
    map = parseInt(map);


    if(server !== server || gametype !== gametype || map !== map){
        throw new Error(`server, gametype, seaonId, and map must be a valid integer`);
    }
    const {where, vars} = createSearchWhere(server, gametype, map, seasonId);

    let query = `SELECT ${MATCH_TABLE_COLUMNS_VERBOSE},
    nstats_servers.name as server_name,
    nstats_gametypes.name as gametype_name,
    nstats_maps.name as map_name,
    nstats_players.name as solo_winner_name,
    nstats_players.country as solo_winner_country 
    FROM nstats_matches 
    LEFT JOIN nstats_servers ON nstats_servers.id = nstats_matches.server_id
    LEFT JOIN nstats_gametypes ON nstats_gametypes.id = nstats_matches.gametype_id
    LEFT JOIN nstats_maps ON nstats_maps.id = nstats_matches.map_id
    LEFT JOIN nstats_players ON nstats_players.id = nstats_matches.solo_winner
    ${where} ORDER BY nstats_matches.date DESC, nstats_matches.id DESC LIMIT ?, ?`;

    const result = simpleQuery(query, [...vars, start, perPage]);

    await setMatchResultsMapImages(result);
    
    const totalMatches = getTotalMatches(server, gametype, map, seasonId);

    return {"data": result, "total": totalMatches};
}

//
export async function getMatch(id){

    if(id === null) return null;

    const query = `SELECT ${MATCH_TABLE_COLUMNS_VERBOSE},
    nstats_servers.name as server_name,
    nstats_gametypes.name as gametype_name,
    nstats_maps.name as map_name,
    nstats_players.name as player_name 
    FROM nstats_matches
    LEFT JOIN nstats_servers ON nstats_servers.id = nstats_matches.server_id
    LEFT JOIN nstats_gametypes ON nstats_gametypes.id = nstats_matches.gametype_id
    LEFT JOIN nstats_maps ON nstats_maps.id = nstats_matches.map_id
    LEFT JOIN nstats_players ON nstats_players.id = nstats_matches.solo_winner
     WHERE nstats_matches.id=?`;

    const result = simpleQuery(query, [id]);

    if(result.length === 0) return null;

    result[0].dateString = convertTimestamp(result[0].date, true, false, true);

    const data = result[0];

    const mapImages = await getMapImages([data.map_name]);

    data.mapImage = Object.values(mapImages)[0].fullSize;

    return data;
}

function getPlayerMatchData(id){

    const m = "nstats_match_players";
    const p = "nstats_players";

    const query = `SELECT 
    ${m}.player_id,
    ${m}.spectator,
    ${m}.country,
    ${m}.bot,
    ${m}.ping_min,
    ${m}.ping_avg,
    ${m}.ping_max,
    ${m}.team,
    ${m}.score,
    ${m}.frags,
    ${m}.kills,
    ${m}.deaths,
    ${m}.suicides,
    ${m}.team_kills,
    ${m}.efficiency,
    ${m}.time_on_server,
    ${m}.ttl,
    ${m}.spree_1,
    ${m}.spree_2,
    ${m}.spree_3,
    ${m}.spree_4,
    ${m}.spree_5,
    ${m}.spree_best,
    ${m}.first_blood,
    ${m}.multi_1,
    ${m}.multi_2,
    ${m}.multi_3,
    ${m}.multi_4,
    ${m}.multi_best,
    ${m}.headshots,
    ${m}.item_amp,
    ${m}.item_belt,
    ${m}.item_boots,
    ${m}.item_body,
    ${m}.item_pads,
    ${m}.item_invis,
    ${m}.item_shp,
    ${m}.match_result,
    ${p}.name as name
    FROM ${m} 
    LEFT JOIN ${p} ON ${p}.id = ${m}.player_id
    WHERE ${m}.match_id=? ORDER BY score DESC`;

    const damageData = getMatchDamage(id);

    const result = simpleQuery(query, [id]);

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        if(damageData[r.player_id] != undefined){
            r.damage = damageData[r.player_id];
        }
    }

    return result;
}

function getPlayerMatchScores(id){

    const query = `SELECT player_id,team,score,frags,kills,deaths,spectator FROM nstats_match_players WHERE match_id=? ORDER BY score DESC`;

    return simpleQuery(query, [id]);

}


export function getMatchIdFromHash(hash){

    const query = `SELECT id FROM nstats_matches WHERE hash=? ORDER BY id DESC LIMIT 1`;

    const result = simpleQuery(query, [hash]);

    if(result.length > 0) return result[0].id;

    return null;
}


export function bMatchExists(id){

    if(id.length === 32){

        id = getMatchIdFromHash(id);
        if(id !== null) return true;
    }

    const query = `SELECT COUNT(*) as total_matches FROM nstats_matches WHERE id=?`;
    const result = simpleQuery(query, [id]);

    if(result[0].total_matches > 0) return true;
    return false;
}

export async function getMatchData(id, seasonId){

    try{



        if(id.length !== 32){

            id = parseInt(id);
            if(id !== id) throw new Error(`MatchId must be a valid integer`);

        }else{

            id = getMatchIdFromHash(id);
            if(id === null) throw new Error(`No match with that hash exists`);

        }

        const basic = await getMatch(id);
        if(basic === null) throw new Error(`Match doesnt exist`);

        let playerNames = {};
        let basicPlayers = {};


        const playerData = getPlayerMatchData(id);

        for(let i = 0; i < playerData.length; i++){

            const p = playerData[i];

            if(p.name === null){
                p.name = "Not Found";
            }
        }

        const playerIds = new Set();

        for(let i = 0; i < playerData.length; i++){

            const p = playerData[i];

            playerNames[p.player_id] = p.name;

            playerIds.add(p.player_id);

            basicPlayers[p.player_id] = {
                "name": p.name,
                "country": p.country,
                "team": p.team,
                "bSpectator": p.spectator
            };
        }


        const weaponStats = await getMatchWeaponStats(id);
        const [kills, ctf, dom, playerAverages, playerCTFAverages] = [

            getMatchKills(id), 
            ctfGetMatchData(id), 
            domGetMatchData(id),
            getPlayersAverages([...playerIds], basic.gametype_id, basic.map_id, seasonId),
            getCTFPlayersAverages([...playerIds], basic.gametype_id, basic.map_id, seasonId)
        ];
        

        return {basic, playerData, playerNames, weaponStats, basicPlayers, kills, ctf, dom, playerAverages, playerCTFAverages};
        
    }catch(err){
        console.trace(err);
        return {"error": err.toString()};
    }
}



/**
 * get one or more match details(map_id, gametype_id)
 * @param {*} matchIds 
 * @returns 
 */
export function getMultipleMatchDetails(matchIds){

    if(matchIds.length === 0) return {};

    const query = `SELECT id,gametype_id,map_id,date,total_teams,team_0_score,team_1_score,team_2_score,team_3_score,solo_winner 
    FROM nstats_matches WHERE id IN(?)`;
    const result = simpleQuery(query, [matchIds]);

    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        data[r.id] = {
            "gametype": r.gametype_id, 
            "map": r.map_id, 
            "date": r.date,
            "teams": r.total_teams,
            "teamScores": [
                r.team_0_score,
                r.team_1_score,
                r.team_2_score,
                r.team_3_score,
            ],
            "soloWinner": r.solo_winner
        };
    }

    return data;
}



export function getMatchesGametype(matchIds){

    if(matchIds.length === 0) return {};

    const query = `SELECT id,gametype_id FROM nstats_matches WHERE id IN(?)`;

    const result = simpleQuery(query, [matchIds]);

    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];
        data[r.id] = r.gametype_id;
    }

    return data;
}

export function getMatchesResultByIds(ids){

    if(ids.length === 0) return {};

    const query = `SELECT 
    id,server_id,gametype_id,map_id,total_teams,team_0_score,team_1_score,
    team_2_score,team_3_score,solo_winner,solo_winner_score FROM nstats_matches WHERE id IN (?)`;

    const result = simpleQuery(query, [ids]);

    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];
        data[r.id] = r;
    }

    return data;
}


export function setMatchHash(id, hash){

    const query = `UPDATE nstats_matches SET hash=? WHERE id=?`;

    hash = md5(hash);

    return simpleQuery(query, [hash, id]);
}


/**
 * 
 * @param {*} id 
 * @returns {Promise<Object>} id,hash,server,gametype,map names,date,playtime,total_teams
 */
export function getMatchBasicTeamGame(id){

    const query = `SELECT nstats_matches.id,
    nstats_matches.hash,
    nstats_matches.date,
    nstats_matches.playtime,
    nstats_matches.total_teams,
    nstats_matches.team_0_score,
    nstats_matches.team_1_score,
    nstats_matches.team_2_score,
    nstats_matches.team_3_score,
    nstats_servers.name as serverName,
    nstats_gametypes.name as gametypeName,
    nstats_maps.name as mapName
    FROM nstats_matches
    LEFT JOIN nstats_servers ON nstats_servers.id = nstats_matches.server_id
    LEFT JOIN nstats_gametypes ON nstats_gametypes.id = nstats_matches.gametype_id
    LEFT JOIN nstats_maps ON nstats_maps.id = nstats_matches.map_id    
    WHERE nstats_matches.id=?`;

    const result = simpleQuery(query, [id]);

    if(result.length === 0) return null;

    if(result[0].total_teams <= 2){
        delete result[0].team_2_score;
        delete result[0].team_3_score;
    }

    return toJSONAPIKeyNames(result[0]);
}

export function getBasicMatchesInfo(matchIds){

    if(matchIds.length === 0) return {};

    const query = `SELECT id,server_id,gametype_id,map_id,season_id FROM nstats_matches WHERE id IN(?)`;

    const result = simpleQuery(query, [matchIds]);

    const {mapIds, gametypeIds, serverIds} = _getUniqueTypeIds(result);

    const serverNames = getServerNames(serverIds);
    const gametypeNames = getGametypeNames(gametypeIds);
    const mapNames = getMapNames(mapIds);

    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];
        data[r.id] = r;

        r.server_name = serverNames[r.server_id];
        r.gametype_name = gametypeNames[r.gametype_id];
        r.map_name = mapNames[r.map_id];
    }


    return data;

}



function _JSONAddPlayerDetails(players, data, weaponNames, weaponStats, bIgnoreSpecial, bIgnorePickups){

  
    if(players === null) return;

    for(let i = 0; i < data.ctf.length; i++){

        const d = data.ctf[i];

        const player = players[d.player_id] ?? null;

        if(player === null) continue;

        player.ctf = {
            "taken": d.flag_taken,
            "pickup": d.flag_pickup,
            "drop": d.flag_drop,
            "assist": d.flag_assist,
            "cover": d.flag_cover,
            "seal": d.flag_seal,
            "cap": d.flag_cap,
            "kill": d.flag_kill,
            "return": d.flag_return,
            "returnBase": d.flag_return_base,
            "returnMid": d.flag_return_mid,
            "returnEnemyBase": d.flag_return_enemy_base,
            "returnSave": d.flag_return_save,
        };

    }

    if(data.playerData === null) return;

    for(let i = 0; i < data.playerData.length; i++){

        const d = data.playerData[i];

        //console.log(d);

        const player = players[d.player_id] ?? null;

        if(player === null) continue;

        player.team = d.team;
        player.ping = d.ping_avg;

        player.general = {
            "score": d.score,
            "frags": d.frags,
            "kills": d.kills,
            "deaths": d.deaths,
            "suicides": d.suicides,
            "teamKills": d.team_kills,
            "efficiency": d.efficiency,
            "playtime": d.time_on_server,
            "ttl": d.ttl,
        };

        if(d.damage !== undefined){

            player.damage = d.damage;
        }

        if(!bIgnorePickups){

            player.pickups = {
                "amp": d.item_amp,
                "belt": d.item_belt,
                "boots": d.item_boots,
                "body": d.item_body,
                "pads": d.item_pads,
                "invis": d.item_invis,
                "shp": d.item_shp,
            };
        }

        if(!bIgnoreSpecial){

            player.events = {
                "firstBlood": d.first_blood === 1,
                "sprees": {
                    "spree": d.spree_1,
                    "rampage": d.spree_2,
                    "dominating": d.spree_3,
                    "unstoppable": d.spree_4,
                    "godlike": d.spree_5,
                    "best": d.spree_best
                },
                "multis": {
                    "double": d.multi_1,
                    "multi": d.multi_2,
                    "ultra": d.multi_3,
                    "monster": d.multi_4,
                    "best": d.multi_best
                }
            };
        }

        if(data.dom.data.length === 0) continue;


        for(const [key, value] of Object.entries(players)){
            value.dom = {
                "total": 0,
                "controlPoints": {}
            };
        }


        for(let i = 0; i < data.dom.data.length; i++){

            const d = data.dom.data[i];

            const pointName = data.dom.controlPoints[d.point_id] ?? `Not Found (${d.point_id})`;

            const player = players[d.player_id] ?? null;

            if(player === null) continue;

            if(player.dom.controlPoints[pointName] === undefined){
                player.dom.controlPoints[pointName] = d.total_caps;
            }

            player.dom.total += d.total_caps;
        }
    }


    if(weaponStats === null) return;

    for(let i = 0; i < weaponStats.length; i++){

        const w = weaponStats[i];

        let weapon = weaponNames[w.weapon_id];

        if(weapon === undefined) weapon = "Not Found";

        const player = players[w.player_id] ?? null;

        if(player === null) continue;

        if(player.weaponStats === undefined) player.weaponStats = {};

        player.weaponStats[weapon] = {
            "kills": w.kills ?? 0,
            "deaths": w.deaths ?? 0,
            "teamKills": w.teamKills ?? 0
        };
    }
}


function _JSONCreateMatchInfo(basic, ctf){

    const b = basic;

    const winner = getWinner({"basic": basic});

    const data = {
        "server": b.serverName,
        "gametype": b.gametypeName,
        "map": b.mapName,
        "playtime": b.playtime,
        "players": b.players,
        "matchId": b.id,
        "matchPermaLinkId": b.hash,
        "bInstagib": b.insta === 1,
        "winners": winner.winners,
        "timestamp": Math.floor(new Date(basic.date) * 0.001)
            
    };

    if(winner.type === "teams"){

        data.redTeamScore = b.team_0_score;
        data.blueTeamScore = b.team_1_score;
        data.greenTeamScore = b.team_2_score;
        data.yellowTeamScore = b.team_3_score;

        data.winnerScore = b[`team_${winner.winners[0]}_score`] ?? -9999;

        for(let i = 0; i < data.winners.length; i++){

            const d = data.winners[i];

            data.winners[i] = getTeamName(d);
        }

    }else{

        data.winnerScore = b.solo_winner_score ?? -9999;
        const winningPlayer = getPlayersById(b.solo_winner);

        if(winningPlayer[b.solo_winner] === undefined){
            data.winningPlayer = "Not Found";
        }else{
            data.winningPlayer = winningPlayer[b.solo_winner];
        }
    }

    return data;
}


function _JSONSetDomData(dom){

    const totals = {
        "all": 0
    };

    for(let i = 0; i < dom.data.length; i++){

        const d = dom.data[i];

        const pointName = dom.controlPoints[d.point_id] ?? `Not Found ${d.point_id}`;

        if(totals[pointName] === undefined) totals[pointName] = 0;

        totals[pointName] += d.total_caps;
        totals.all += d.total_caps;
    }

    if(totals.all === 0) return null;

    return totals;
}


function _setKillsData(kills, playerNames, weaponNames, bIgnoreTimestamp, bIgnoreWeapons){

    if(bIgnoreTimestamp === undefined) bIgnoreTimestamp = false;
    if(bIgnoreWeapons === undefined) bIgnoreWeapons = false;

    const killers = {};


    const data = kills.map((k) =>{
        
        const killerName = playerNames[k.killer_id] ?? k.killer_id;
        const victimName = playerNames[k.victim_id] ?? k.victim_id;

        if(killers[killerName] === undefined) killers[killerName] = {};

        if(killers[killerName][victimName] === undefined){

            killers[killerName][victimName] = {
                "kills": 0
            };

            if(!bIgnoreTimestamp){
                killers[killerName][victimName].timestamps = [];
            }
        }

        killers[killerName][victimName].kills++;

        if(!bIgnoreTimestamp){
            killers[killerName][victimName].timestamps.push(k.timestamp);
        }

        const current = {
            "k": killerName,
            "v": victimName
        };

        if(!bIgnoreTimestamp) current.t = k.timestamp;

        if(!bIgnoreWeapons){
            current.vw = weaponNames[k.victim_weapon];
            current.kw = weaponNames[k.killer_weapon];
        }


        return current;
    });


    return {"killers": killers};
}

/**
 * used for /api/json/match
 */
export async function getMatchJSON(id, bIgnoreKills, bIgnoreWeaponStats, bIgnorePlayers, bIgnoreBasic, bIgnoreSpecial, bIgnorePickups){

    try{

        if(bIgnoreKills === undefined) bIgnoreKills = false;
        if(bIgnoreWeaponStats === undefined) bIgnoreWeaponStats = false;
        if(bIgnorePlayers === undefined) bIgnorePlayers = false;
        if(bIgnoreBasic === undefined) bIgnoreBasic = false;
        if(bIgnoreSpecial === undefined) bIgnoreSpecial = false;
        if(bIgnorePickups === undefined) bIgnorePickups = false;

        const data = await getMatchData(
            id, 
            bIgnoreKills, 
            bIgnoreWeaponStats, 
            bIgnorePlayers, 
            bIgnoreBasic);

        if(data.error !== undefined) throw new Error(data.error);

        const players = data.basicPlayers;


        const weaponNames = (data.weaponStats === null) ? {} : data.weaponStats.names;
        const weaponStats = (data.weaponStats === null) ? {} : data.weaponStats.data;
        
        //console.log(data);

        _JSONAddPlayerDetails(players, data, weaponNames, weaponStats, bIgnoreSpecial, bIgnorePickups);

        //console.log(data.ctf);

    // console.log(players);

        

        const finalPlayers = [];

        for(const p of Object.values(players)){
            finalPlayers.push(p);
        }

        //console.log(data.basic);

        const basic = await _JSONCreateMatchInfo(data.basic);

        const dom = _JSONSetDomData(data.dom);

        //console.log(basic);

        const jsonObject = {};

        if(!bIgnoreBasic && dom !== null) jsonObject.dom = dom;
        if(!bIgnoreBasic) jsonObject.basic = basic;
        if(!bIgnorePlayers) jsonObject.players = finalPlayers;
        if(!bIgnoreKills){

            let weapons = {};
            let playerIds = new Set();

            
            let weaponIds = new Set();

            

            for(let i = 0; i < data.kills.length; i++){

                const k = data.kills[i];
                weaponIds.add(k.killer_weapon);
                weaponIds.add(k.victim_weapon);

                playerIds.add(k.killer_id);
                playerIds.add(k.victim_id);
            }

            weaponIds = [...weaponIds]
 
            weapons = await getWeaponNames(weaponIds);

            const playerNames = await getPlayerNamesByIds([...playerIds]);

            jsonObject.kills = _setKillsData(data.kills, playerNames, weapons, true, bIgnoreWeaponStats);

        }

        return jsonObject;

    }catch(err){
        return {"error": err.toString()}
    }
    //return {"players":  finalPlayers, "basic": basic};
}


export async function getDetailedMatchJSON(id){

    const query = `SELECT
    nstats_matches.id,
    nstats_matches.server_id,
    nstats_matches.gametype_id,
    nstats_matches.map_id,
    nstats_matches.hardcore,
    nstats_matches.tournament_mode,
    nstats_matches.gamespeed,
    nstats_matches.gamespeed_real,
    nstats_matches.insta,
    nstats_matches.date,
    nstats_matches.playtime,
    nstats_matches.match_start,
    nstats_matches.match_end,
    nstats_matches.players,
    nstats_matches.total_teams,
    nstats_matches.team_0_score,
    nstats_matches.team_1_score,
    nstats_matches.team_2_score, 
    nstats_matches.team_3_score,
    nstats_matches.solo_winner,
    nstats_matches.solo_winner_score,
    nstats_matches.target_score,
    nstats_matches.time_limit, 
    nstats_matches.mutators,
    nstats_matches.hash,
    nstats_servers.name as server_name,
    nstats_gametypes.name as gametype_name,
    nstats_maps.name as map_name,
    IF(nstats_matches.solo_winner > 0, nstats_matches.solo_winner,'') as solo_winner
    FROM nstats_matches
    LEFT JOIN nstats_servers ON nstats_servers.id = nstats_matches.server_id
    LEFT JOIN nstats_gametypes ON nstats_gametypes.id = nstats_matches.gametype_id
    LEFT JOIN nstats_maps ON nstats_maps.id = nstats_matches.map_id
    WHERE nstats_matches.id=?    
    `;

    const result = simpleQuery(query, [id]);

    if(result.length === 0) return {"error": "Match doesn't exist"};

    const r = result[0];

    const data = {
        "id": r.id,
        "hash": r.hash,
        "server": r.server_name ?? "Not Found",
        "gametype": r.gametype_name ?? "Not Found",
        "map": r.map_name ?? "Not Found",
        "gamespeed": r.gamespeed,
        "bHardcore": r.hardcore === 1,
        "realGamespeed": r.gamespeed_real,
        "bTournamentMode": r.tournament_mode === 1,
        "bInsta": r.insta === 1,
        "date": r.date,
        "playtime": r.playtime,
        "timeLimit": r.time_limit,
        "targetScore": r.target_score,
        "matchStart": r.match_start,
        "matchEnd": r.match_end,
        "players": r.players,
        "teams": r.total_teams,
        "mutators": r.mutators,
        "winners": [],
        "winnerScore": 0
    };

    if(r.total_teams > 1){

        data.teamScores = {};

        data.teamScores.red = r.team_0_score;
        data.teamScores.blue = r.team_1_score;
        if(r.total_teams > 2) data.teamScores.green = r.team_2_score;
        if(r.total_teams > 3) data.teamScores.yellow = r.team_3_score;

        const winner = getWinner({"basic": r});

        data.winners.push(...winner.winners.map((w) =>{
            data.winnerScore = r[`team_${w}_score`];
            return getTeamName(w);
        }));
    }

    if(parseInt(r.solo_winner) !== 0){

        const winningPlayer  = await getBasicPlayerInfo([r.solo_winner]);

        if(winningPlayer[r.solo_winner] !== undefined){

            data.winners.push(winningPlayer[r.solo_winner].name);

            data.winnerScore = r.solo_winner_score;
        }
    }

    return data;
}


export async function getBasicMatchJSON(id){

    if(id.length === 32){

        id = await getMatchIdFromHash(id);

        if(id === null) throw new Error(`Not a valid match hash`);
    }

    const data = await getMatch(id);

    if(data === null) throw new Error("Match doesn't exist!");

    const winner = getWinner({"basic": data});

    const obj = {
        "id": data.id,
        "date": data.date,
        "hash": data.hash,
        "server": data.server_name,
        "gametype": data.gametype_name,
        "map": data.map_name,
        "playtime": data.playtime,
        "players": data.players,
        "winners": [],
        "bInstagib": data.insta === 1
    };

    if(data.total_teams > 0){

        obj.teams = data.total_teams;
        obj.teamScores = {};
        obj.teamScores.red = data.team_0_score;
        obj.teamScores.blue = data.team_1_score;

        if(data.total_teams > 2){
            obj.teamScores.green = data.team_2_score;
        }
        if(data.total_teams > 3){
            obj.teamScores.yellow = data.team_3_score;
        }

        for(let i = 0; i < winner.winners.length; i++){

            const w = winner.winners[i];

            obj.winners.push(getTeamName(w));

        }

    }else{

        const winningPlayerInfo = await getBasicPlayerInfo([winner.winnerId]);

        const winningPlayer = winningPlayerInfo[winner.winnerId]?.name ?? "Not Found";

        obj.winners.push(winningPlayer);
    }


    return obj;
}

function addJSONKillKeys(players){

    for(const playerInfo of Object.values(players)){

        playerInfo.kills = 0;
        playerInfo.deathsByKill = 0;     
        playerInfo.teamKills = 0;
        playerInfo.deathsByTeamKill = 0;
    }
}

function updateJSONKillStats(killType, killer, victim){

    if(killType === 1){


        killer.teamKills++;
        victim.deathsByTeamKill++;

    }else if(killType === 0){
        killer.kills++;
        victim.deathsByKill++;

    }
}

export function getMatchKillsBasicJSON(id){

    const data = getMatchKillsBasic(id);

    const playerIds = new Set();

    const kills = [];
    const teamKills = [];

    for(let i = 0; i < data.length; i++){

        const d = data[i];

        playerIds.add(d.killer_id);
        playerIds.add(d.victim_id);
    }

    const players = getNamesAndHashesById([...playerIds]);

    addJSONKillKeys(players);

    for(let i = 0; i < data.length; i++){

        const d = data[i];

        const currentData = {
            "timestamp": parseFloat(d.timestamp.toFixed(2)), 
            "killer": players[d.killer_id].name, 
            "victim": players[d.victim_id].name
        };

        if(d.kill_type === 0){

            kills.push(currentData);

        }else if(d.kill_type === 1){
            teamKills.push(currentData);
        }

        const killer = getPlayer(players, d.killer_id);
        const victim = getPlayer(players, d.victim_id);


        updateJSONKillStats(
            d.kill_type, killer, victim
        );
    }

    return {"players": Object.values(players), kills, teamKills};
}


function updateKillsMatchUp(totals, killer, victim){

    if(totals[killer] === undefined){
        totals[killer] = {};
    }

    if(totals[killer][victim] === undefined){
        totals[killer][victim] = 0;
    }

    totals[killer][victim]++;
}

export function getMatchKillsDetailedJSON(id){

    const matchKills = getMatchKills(id);
   
    const playerIds = new Set();
    const weaponIds = new Set();

    for(let i = 0; i < matchKills.length; i++){

        const k = matchKills[i];

        playerIds.add(k.killer_id);
        playerIds.add(k.victim_id);
        weaponIds.add(k.killer_weapon);
        weaponIds.add(k.victim_weapon);
    }

    const players = getNamesAndHashesById([...playerIds]);
    addJSONKillKeys(players);
    const weapons = getWeaponNames([...weaponIds]);

    const kills = [];
    const teamKills = [];
    const killsMatchUp = {};

    for(let i = 0; i < matchKills.length; i++){

        const k = matchKills[i];

        const killer = players[k.killer_id];
        const victim =  players[k.victim_id];

        const currentKill = {
            "timestamp": parseFloat(k.timestamp.toFixed(2)), 
            "killer": killer.name,
            "victim": victim.name,
            "kWeapon": weapons[k.killer_weapon] ?? "Not Found",
            "vWeapon": weapons[k.victim_weapon] ?? "Not Found",
        };

        if(k.kill_type === 0){

            kills.push(currentKill);
            
        }else if(k.kill_type === 1){

            teamKills.push(currentKill);
        }

        updateJSONKillStats(
            k.kill_type, killer, victim
        );

        updateKillsMatchUp(killsMatchUp, killer.name, victim.name);
    }


    return {"players": Object.values(players), killsMatchUp, kills, teamKills};
}

/*export async function getMatchKillsDetailedJSON(id){

    const data = await getMatchKills(id);
    const startTimestamp = await getMatchStartTimestamp(id);

    const playerIds = new Set();
    const weaponIds = new Set();
    
    const kills = [];
    const teamKills = [];

    for(let i = 0; i < data.length; i++){

        const d = data[i];

        playerIds.add(d.killer_id);
        playerIds.add(d.victim_id);
        weaponIds.add(d.killer_weapon);
        weaponIds.add(d.victim_weapon);
    }

    const playersInfo = await getNamesAndHashesById([...playerIds]);
    const weapons = await getWeaponNames([...weaponIds]);

    addJSONKillKeys(playersInfo);

    //killer => victim => totalKills
    const killsMatchUp = {};

    for(let i = 0; i < data.length; i++){

        const d = data[i];

        d.timestamp = parseFloat((d.timestamp - startTimestamp).toFixed(2));

        const killer = getPlayer(playersInfo, d.killer_id);
        const victim = getPlayer(playersInfo, d.victim_id);

        const currentData = [
            d.timestamp, d.killer_id, d.killer_weapon, d.victim_id, d.victim_weapon
        ];

        updateJSONKillStats(
            d.kill_type, killer, victim, 
            kills, teamKills, currentData
        );

        updateKillsMatchUp(killsMatchUp, d.killer_id, d.victim_id);
    }

    const players = playersInfo;

    return {players, weapons, killsMatchUp, kills, teamKills};
}*/

function _createPlayerWeaponKillsJSON(matchId){

    const kills = getMatchKills(matchId);

    const weaponIds = new Set();

    for(let i = 0; i < kills.length; i++){

        const k = kills[i];

        weaponIds.add(k.killer_weapon);
        weaponIds.add(k.victim_weapon);
    }

    const weaponNames = getWeaponNames([...weaponIds]);
    const data = {};

    for(let i = 0; i < kills.length; i++){

        const k = kills[i];

        const kId = k.killer_id;
        const kW = weaponNames[k.killer_weapon] ?? "Not Found";
        const vId = k.victim_id;
        const vW = weaponNames[k.victim_weapon] ?? "Not Found";


        if(data[kId] === undefined){
            data[kId] = {};//{"kills": 0, "deaths": 0};
        }

        if(data[vId] === undefined){
            data[vId] = {};//{"kills": 0, "deaths": 0};
        }

        if(data[kId][kW] === undefined){
            data[kId][kW]  = {"kills": 0, "deaths": 0};
        }

        if(data[vId][vW] === undefined){
            data[vId][vW]  = {"kills": 0, "deaths": 0};
        }

        const killerStats = data[kId][kW];
        const victimStats = data[vId][vW];

        killerStats.kills++;
        victimStats.deaths++;
    }

    return data;
}

export async function getMatchBasicPlayersJSON(matchId){

    const query = `SELECT nstats_match_players.player_id as id,
    nstats_match_players.spectator,
    nstats_match_players.country,
    nstats_match_players.bot,
    nstats_match_players.match_result as matchResult,
    nstats_match_players.team,
    nstats_match_players.score,
    nstats_match_players.frags,
    nstats_match_players.kills,
    nstats_match_players.deaths,
    nstats_match_players.time_on_server as playtime,
    IFNULL(nstats_players.name, 'Not Found') as name,
    IFNULL(nstats_players.hash, 'Not Found') as hash
    FROM nstats_match_players
    LEFT JOIN nstats_players on nstats_players.id = nstats_match_players.player_id
    WHERE nstats_match_players.match_id = ? ORDER BY nstats_match_players.score DESC
    `;

    const result = simpleQuery(query, [matchId]);

    for(let i = 0; i < result.length; i++){

        const r = result[i];
        r.team = getTeamName(r.team);
        r.spectator = r.spectator === 1;
        r.bot = r.bot === 1;

        r.matchResult = toMatchResultString(r.matchResult); 
    }

    return result;
}

export async function getMatchFullPlayerStatsJSON(matchId){

    if(matchId.length === 32){

        matchId = await getMatchIdFromHash(matchId);

        if(matchId === null){
            throw new Error(`not a valid match hash`);
        }
    }

    const result = getPlayerMatchData(matchId);

    const weaponStats = await _createPlayerWeaponKillsJSON(matchId);

    const ctfStats = ctfGetMatchData(matchId, true);

    const domStats = getDOMMatchPlayersAPIJSON(matchId);

    const playerIds = [...new Set(result.map((r) =>{
        return r.player_id;
    }))]

    const playerNames = await getNamesAndHashesById(playerIds);

    const data = [];

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        if(r.spectator) continue;

        const p = {};

        p.name = playerNames?.[r.player_id]?.name ?? "Not Found";
        p.hash = playerNames?.[r.player_id]?.hash ?? "";
        p.id = r.player_id;
        p.spectator = r.spectator === 1;
        p.bot = r.bot === 1;
        p.ping = r.ping;
        p.country = r.country;
        p.playtime = r.time_on_server;
        p.team = getTeamName(r.team);

        p.matchResult = toMatchResultString(r.match_result);

        p.weaponStats = (weaponStats[r.player_id] !== undefined) ? weaponStats[r.player_id] : {};

        p.frags = {
            "score": r.score,
            "frags": r.frags,
            "kills": r.kills,
            "headshots": r.headshots,
            "deaths": r.deaths,
            "suicides": r.suicides,
            "teamKills": r.team_kills,
            "efficiency": r.efficiency,
            "playtime": r.playtime,
            "net": r.kills - r.deaths
        };

        p.special = {
            "multis": {
                "double": r.multi_1,
                "multi": r.multi_2,
                "ultra": r.multi_3,
                "monster": r.multi_4,
                "best": r.multi_best
            },
            "sprees": {
                "spree": r.spree_1,
                "rampage": r.spree_2,
                "dominating": r.spree_3,
                "unstoppable": r.spree_4,
                "godlike": r.spree_5,
                "best": r.spree_best
            },
            "firstBlood": r.first_blood === 1
        };

        if(r.damage !== undefined) p.damage = r.damage;

        p.items = {
            "amp": r.item_amp,
            "belt": r.item_belt,
            "boots": r.item_boots,
            "body": r.item_body,
            "pads": r.item_pads,
            "invis": r.item_invis,
            "shp": r.item_shp,
        };

        if(ctfStats[r.player_id] !== undefined){
            toJSONAPIKeyNames(ctfStats[r.player_id]);
            p.ctf = ctfStats[r.player_id]; 
        }

        if(domStats[r.player_id] !== undefined){
            p.dom = domStats[r.player_id];
        }

        data.push(p);
    }

    return data;
}

export async function getPlayersWeaponStatsJSON(id){

}


export function getMatchesByHashes(hashes){

    if(hashes.length === 0) return {"matches":[], "missing": []};
    if(hashes.length > 1000) throw new Error(`getMatchesByHashes has a limit of 1000 hashes at a time`);

    const query = `SELECT 
    nstats_matches.*,
    nstats_gametypes.name as gametype_name,
    nstats_maps.name as map_name,
    nstats_servers.name as server_name,
    IF(nstats_matches.solo_winner > 0, nstats_players.name, '') as solo_winner_name,
    IF(nstats_matches.solo_winner > 0, nstats_players.country, '') as solo_winner_country
    FROM nstats_matches 
    LEFT JOIN nstats_gametypes ON nstats_gametypes.id = nstats_matches.gametype_id
    LEFT JOIN nstats_maps ON nstats_maps.id = nstats_matches.map_id
    LEFT JOIN nstats_servers ON nstats_servers.id = nstats_matches.server_id
    LEFT JOIN nstats_players ON nstats_players.id = nstats_matches.solo_winner
    WHERE nstats_matches.hash IN(?)
    ORDER BY nstats_matches.date DESC`;

    const result = simpleQuery(query, [hashes]);

    const missing = [...hashes];

    for(let i = 0; i < result.length; i++){

        const index = missing.indexOf(result[i].hash);
        if(index === -1) continue;
        missing.splice(index, 1);
    }

    return {"matches": result, missing};
}


export function getMapAndGametypeIds(matchIds){

    if(matchIds.length === 0) return [];

    const query = `SELECT id,gametype_id,map_id FROM nstats_matches WHERE id IN (?)`;

    const result = simpleQuery(query, [matchIds]);

    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        data[r.id] = {"gametype": r.gametype_id, "map": r.map_id};
    }

    return data;
}


export async function getMatchesPlaytime(matchIds){

    if(matchIds.length === 0) return {};

    const query = `SELECT id,playtime FROM nstats_matches WHERE id IN(?)`;

    const result = simpleQuery(query, [matchIds]);

    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        data[r.id] = r.playtime;
    }

    return data;
}
//lazy copy past of above
export async function getMatchesGametypes(matchIds){

    if(matchIds.length === 0) return {};

    const query = `SELECT id,gametype_id FROM nstats_matches WHERE id IN(?)`;

    const result = simpleQuery(query, [matchIds]);

    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        data[r.id] = r.gametype_id;
    }

    return data;
}



export function deleteMatch(id, bUpdateUniqueCombos){

    const start = performance.now();
    
    const basicInfo = getBasicMatchesInfo([id]);
    const playerIds = getPlayerIdsInMatch(id);

    if(basicInfo[id] === undefined){

        throw new Error(`Match does not exists`);
    }

    const basic = basicInfo[id];
    

    simpleQuery(`DELETE FROM nstats_logs WHERE match_id=?`, [id]);
    simpleQuery(`DELETE FROM nstats_matches WHERE id=?`, [id]);
    simpleQuery(`DELETE FROM nstats_match_dom WHERE match_id=?`, [id]);
    simpleQuery(`DELETE FROM nstats_match_players WHERE match_id=?`, [id]);
    simpleQuery(`DELETE FROM nstats_match_weapon_stats WHERE match_id=?`, [id]);

    deleteMatchKills(id);
    deleteMatchDamage(basic.season_id, id);
    ctfDeleteMatch(basic.season_id, id);


    weaponCalcMapWeaponsTotals(basic.season_id, basic.map_id, basic.gametype_id); 
    if(basic.season_id !== 0){
        weaponCalcMapWeaponsTotals(0, basic.map_id, basic.gametype_id); 
    }

    rankingRecalculateGametype(basic.season_id, basic.gametype_id);
    rankingRecalculateMap(basic.season_id, basic.map_id);

    if(basic.season_id !== 0){
        rankingRecalculateGametype(0, basic.gametype_id);
        rankingRecalculateMap(0, basic.map_id);
    }

    if(playerIds.length > 0){
        weaponUpdatePlayerTotals(playerIds, basic.season_id);
        if(basic.season_id !== 0){
            weaponUpdatePlayerTotals(playerIds, 0);
        }
    }

   

    if(playerIds.length > 0){
        updatePlayerTotals(playerIds, basic.season_id, basic.gametype_id, basic.map_id);
     
    }


    if(basic.season_id !== 0){
        calculateSeasonStats(basic.season_id);
    }
    

    //2.10.0 preview 5
    if(bUpdateUniqueCombos){
        updateUniqueMatchCominationsPlayerCount(false);
    }


    const end = performance.now();

    console.log(`Delete took ${(end - start) * 0.001}`);

}

function _generateAdminGetMatchesWhere(map, gametype, server){

    let string = ``;
    const vars = [];

    if(map !== 0){
        string += `map_id=?`;
        vars.push(map);
    }

    if(gametype !== 0){

        if(string === ""){
            string = `gametype_id=?`;
        }else{
            string += ` AND gametype_id=?`;
        }
        vars.push(gametype);
    }

    if(server !== 0){
        
        if(string === ""){
            string = `server_id=?`;
        }else{
            string += ` AND server_id=?`;
        }
        vars.push(server);
    }

    if(string !== "") string = ` WHERE ${string}`;


    return [string, vars];
}

function adminGetMatchesTotalMatches(whereString, whereVars){
    
    const query = `SELECT COUNT(*) as total_matches FROM nstats_matches ${whereString}`;

    const result = simpleQuery(query, whereVars);

    return result[0].total_matches;
}

export function adminGetMatches(page, perPage, map, gametype, server){

    
    const [whereString, whereVars] =  _generateAdminGetMatchesWhere(map, gametype, server);

    const query = `SELECT id,gametype_id,map_id,server_id,date,playtime,players,total_teams,team_0_score,team_1_score,
    team_2_score,team_3_score,solo_winner,solo_winner_score FROM nstats_matches ${whereString} ORDER BY date DESC, id DESC LIMIT ?, ?`;

    const [cleanPage, cleanPerPage, start] = sanitizePagePerPage(page, perPage);


    const result = simpleQuery(query, [...whereVars,start, cleanPerPage]);

    const totalMatches = adminGetMatchesTotalMatches(whereString, whereVars)

    const gametypeIds = new Set();
    const mapIds = new Set();
    const playerIds = new Set();

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        gametypeIds.add(r.gametype_id);
        mapIds.add(r.map_id);

        if(r.solo_winner !== 0){
            playerIds.add(r.solo_winner);
        }
    }

    const gametypeNames = getGametypeNames([...gametypeIds]);
    const mapNames = getMapNames([...mapIds]);
    const playerNames = getPlayerNamesByIds([...playerIds]);
    const serverNames = getAllNames();


    for(let i = 0; i < result.length; i++){

        const r = result[i];

        r.gametypeName = gametypeNames[r.gametype_id] ?? "Not Found";
        r.mapName = mapNames[r.map_id] ?? "Not Found";
        r.serverName = serverNames[r.server_id] ?? "Not Found";

        if(r.solo_winner !== 0){
            r.soloWinnerName = playerNames[r.solo_winner] ?? "Not Found";
        }
    }

    return {"matches": result, "totalMatches": totalMatches};
}

export function adminGetMatchLogDetails(id){

    const logQuery = `SELECT file_name,date FROM nstats_logs WHERE match_id=?`;
    const logInfo = simpleQuery(logQuery, [id]);

    if(logInfo.length > 0) return {"fileName": logInfo[0].file_name, "date": logInfo[0].date};

    return null;
}



export function getMatchesPlayedCountBetween(startDate, endDate){

    const query = `SELECT id,date,playtime FROM nstats_matches WHERE date>=? AND date<=? ORDER BY date DESC`;

    const result = simpleQuery(query, [startDate, endDate]);

    return mysqlSetTotalsByDate(result, "date", ["playtime"]);

}


export function getMatchMapName(matchId){

    const query = `SELECT map_id FROM nstats_matches WHERE id=?`;

    const result = simpleQuery(query, [matchId]);

    if(result.length === 0) return null;

    return getNameById(result[0].map_id);
}



export function getOGImagePlayerMatchData(matchId){

    const playerScores = getPlayerMatchScores(matchId);

    const playerIds = [...new Set(playerScores.map((p) =>{
        return p.player_id;
    }))];

    const players = getPlayersById(playerIds);

    for(let i = 0; i < playerScores.length; i++){

        const p = playerScores[i];
        
        if(players[p.player_id] === undefined){
            p.name = "Not Found";
            continue;
        }
        
        p.name = players[p.player_id];
    }

    playerScores.sort((a, b) =>{
        
        a = a.frags;
        b = b.frags;

        if(a < b) return 1;
        if(a < b) return -1;
        return 0;
    });

    return playerScores;
}


export function getAllMatchesGametypesPlayersTotalTeams(){

    const query = `SELECT id,gametype_id,players,total_teams FROM nstats_matches`;
    
    return simpleQuery(query);
}


export function changeMatchGametype(matchId, gametypeId){

    const query = `UPDATE nstats_matches SET gametype_id=? WHERE id=?`;

    simpleQuery(query, [gametypeId, matchId]);

    const tables = [
        "ctf_caps",
        "ctf_carry_times",
        "damage_match",
        "match_ctf",
        "match_dom",
        "match_players",
        "match_weapon_stats"
    ];

    for(let x = 0; x < tables.length; x++){

        const t = tables[x];

        simpleQuery(`UPDATE nstats_${t} SET gametype_id=? WHERE match_id=?`, [gametypeId, matchId]);

    }
}


/**
 * Get match id, map_id, gametype_ids of matches played in the past x days
 * @param {*} daysLimit 
 */
export function getBasicMatchesInfoInPastDays(daysLimit){

    daysLimit = setInt(daysLimit, 28);
    if(daysLimit < 1) daysLimit = 1;

    const query = `SELECT id,map_id,gametype_id FROM nstats_matches WHERE date>=? ORDER BY date DESC`;

    const now = Date.now();
    const minDate = new Date(now - daysLimit * DAY);

    return simpleQuery(query, [minDate]);
}


export function getLatestMatchGametypeMapIds(){

    const query = `SELECT gametype_id,map_id FROM nstats_matches ORDER BY date DESC LIMIT 1`;
    const result = simpleQuery(query);

    if(result.length === 0) return null;

    return {"gametypeId": result[0].gametype_id, "mapId": result[0].map_id};
}



export function getActivtyHeatMapData(gametypeId, mapId, year, month, seasonId){

    const {start, end, lastDayOfMonth} = getHeatmapDates(month, year);


    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`seasonId must be a valid integer`);

    let where = ``;
    const vars = [];

    if(gametypeId != 0){
        where += ` AND gametype_id=?`;
        vars.push(gametypeId);
    }

    if(mapId != 0){
        where += ` AND map_id=?`;
        vars.push(mapId);
    }

    if(seasonId != 0){
        where += ` AND season_id=?`;
        vars.push(seasonId);
    }

    const query = `SELECT COUNT(*) as total_matches, SUM(playtime) as playtime,
    SUM(players) as players,
    CAST(strftime('%d', date) AS INTEGER) as day_of_month FROM nstats_matches 
    WHERE date>=? AND date<?${where} GROUP BY day_of_month ORDER BY date DESC`;

    const result = simpleQuery(query, [start, end, ...vars]);

    const data = {};

    for(let i = 0; i <= lastDayOfMonth; i++ ){
        data[i] = {"matches": 0, "playtime": 0, "players": 0};
    }

    
    for(let i = 0; i < result.length; i++){

        const r = result[i];
        const currentDate = r.day_of_month - 1;

        data[currentDate].matches = r.total_matches;
        data[currentDate].playtime = r.playtime;
        data[currentDate].players = r.players;
    }



    return data;
}


export function getAllDuplicateMatches(bSkipNames){

    if(bSkipNames === undefined) bSkipNames = false;

    const query = `SELECT 
    hash,
    COUNT(*) as total_matches,
    MAX(id) as latest_id,
    MAX(date) as latest_date
    FROM nstats_matches
    WHERE hash!=''
    GROUP BY hash HAVING total_matches>1 ORDER BY total_matches DESC`;

    const result = simpleQuery(query);

    if(bSkipNames) return result;

    const matchIds = new Set();

    for(let i = 0; i < result.length; i++){

        const r = result[i];
        matchIds.add(r.latest_id);
    }

    const matchInfo = getBasicMatchesInfo([...matchIds]);

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        const info = matchInfo?.[r.latest_id];

        r.server_name = info?.server_name ?? "Not Found";
        r.gametype_name = info?.gametype_name ?? "Not Found";
        r.map_name = info?.map_name ?? "Not Found";
    }

    const total = result.reduce((accumulator, match) =>{
        return accumulator + match.total_matches;
    }, 0);

    return {total, "matches": result};

}


function getDuplicateNonLatestIds(hash, id){

    const query = `SELECT id FROM nstats_matches WHERE hash=? AND id !=?`;

    const result = simpleQuery(query, [hash, id]);

    return result.map((r) =>{
        return r.id;
    });
}

/**
 * We only want to keep the latest_id and delete all older imports
 */
/*export function deleteAllDuplicateMatches(){

    const data = getAllDuplicateMatches(true);

    const start = performance.now();

    try{

        simpleQuery("BEGIN TRANSACTION");

        for(let i = 0; i < data.length; i++){

            const d = data[i];

            const toDelete = getDuplicateNonLatestIds(d.hash, d.latest_id);

            for(let x = 0; x < toDelete.length; x++){

                deleteMatch(toDelete[x], false);
                console.log(`deleted matchId ${toDelete[x]}`);
            }
        }
        simpleQuery("COMMIT");
        const end = performance.now();
        console.log((end - start) * 0.001);
    }catch(err){
        simpleQuery("ROLLBACK");
    }

    updateUniqueMatchCominationsPlayerCount();
}*/


export function deleteAllDuplicateMatches(){

    simpleQuery("BEGIN TRANSACTION");

    const a = performance.now();

    try{
        const data = getAllDuplicateMatches(true);

        const hashes = [...new Set(data.map((d) =>{ return d.hash}))];
        const ignoreIds = [...new Set(data.map((d) =>{ return d.latest_id}))];

        const result = simpleQuery(`SELECT id FROM nstats_matches WHERE hash IN(?) AND id NOT IN(?)`, [hashes, ignoreIds]);

        const deleteIds = result.map((r) => r.id);

        const targetTables = sqliteGetAllTableNamesWithColumnName("match_id");

        //delete all match data
        for(let i = 0; i < targetTables.length; i++){

            const t = targetTables[i];

            simpleQuery(`DELETE FROM ${t} WHERE match_id IN (?)`, [deleteIds]);
        }

        //delete the actual match
        simpleQuery(`DELETE FROM nstats_matches WHERE id IN (?)`, [deleteIds]);


        simpleQuery("COMMIT");

        

    }catch(err){
        simpleQuery("ROLLBACK");
        throw new Error(err);
    }

    seasonsRecalculateAll();
    const b = performance.now();
    console.log((b - a) * 0.001);
    return;

    const start = performance.now();

    try{

        simpleQuery("BEGIN TRANSACTION");

        for(let i = 0; i < data.length; i++){

            const d = data[i];

            const toDelete = getDuplicateNonLatestIds(d.hash, d.latest_id);

            for(let x = 0; x < toDelete.length; x++){

                deleteMatch(toDelete[x], false);
                console.log(`deleted matchId ${toDelete[x]}`);
            }
        }
        simpleQuery("COMMIT");
        const end = performance.now();
        console.log((end - start) * 0.001);
    }catch(err){
        simpleQuery("ROLLBACK");
    }

    updateUniqueMatchCominationsPlayerCount(true);
}


export function getMatchStartTimestamp(id){

    const result = simpleQuery(`SELECT match_start FROM nstats_matches WHERE id=?`, [id]);

    if(result.length === 0){
        return 0;
    }

    return result[0].match_start;
}

export function getRecentActivityByDay(){

    const mT = `nstats_matches`;
    const sT = `nstats_servers`;
    const gT = `nstats_gametypes`;
    const mapT = `nstats_maps`;

    const query = `SELECT 
    ${sT}.name as server_name,
    ${gT}.name as gametype_name,
    ${mapT}.name as map_name,
    ${mT}.date,
    ${mT}.playtime,
    ${mT}.players 
    FROM ${mT} 
    LEFT JOIN ${sT} ON ${sT}.id = ${mT}.server_id
    LEFT JOIN ${gT} ON ${gT}.id = ${mT}.gametype_id
    LEFT JOIN ${mapT} ON ${mapT}.id = ${mT}.map_id
    
    ORDER BY ${mT}.date DESC`;

    //WHERE date > '2025-%'
    const result = simpleQuery(query);

    const byDate = {};

    const dateReg = /^((\d{4})-(\d{2})-(\d{2})).+$/i;

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        const dateResult = dateReg.exec(r.date);

        if(dateResult === null){
            console.log(`getRecentActivtyByDay dateReg failed!`);
            continue;
        }

        
        const ymd = dateResult[1];
        const year = dateResult[2];
        const month = dateResult[3];
        const day = dateResult[4];

        if(byDate[ymd] === undefined){
            byDate[ymd] = [];      
        }

        byDate[ymd].push(r);
       
    }

    const nowDateString = toYYMMDD();


    const testKeys = Object.keys(byDate)

    const testDates = createYYMMDDBetween(testKeys[testKeys.length - 1], nowDateString);

    for(let i = 0; i < testDates.length; i++){

        const t = testDates[i];

        if(byDate[t] === undefined){
            byDate[t] = [];
        }
    }


    const arrayTest = [];

    for(const [date, entries] of Object.entries(byDate)){

        arrayTest.push({date, entries});
    }

    arrayTest.sort((a, b) =>{
        a = a.date;
        b = b.date;

        if(a < b){
            return 1;
        }else if(a > b){
            return -1;
        }
        return 0;
    });

    return arrayTest;
}



export function setAllBGametypeFlags(){

    ctfSetGametypesMapsAsBCTF();
    domSetGametypesMapsAsBDOM();
}

/**
 * 
 * @returns {Promise<Object>} GametypeID keys, mapIds as array values
 */
export function getAllUniqueGametypeMapCombinations(){

    const query = `SELECT DISTINCT gametype_id,map_id FROM nstats_matches ORDER BY gametype_id ASC, map_id ASC`;

    const result = simpleQuery(query);


    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        if(data[r.gametype_id] === undefined){
            data[r.gametype_id] = [];
        }

        data[r.gametype_id].push(r.map_id);
    }

    return data;
}



export function sanitizeMatchesReq(req, pageSettings){

    let perPage = pageSettings?.["Results Per Page"] ?? 25;
    perPage = parseInt(perPage);
    if(perPage !== perPage) perPage = 25;

    let selectedServer = (req.query.sid !== undefined) ? parseInt(req.query.sid) : 0;
    if(selectedServer !== selectedServer) selectedServer = 0;

    let selectedGametype = (req.query.gid !== undefined) ? parseInt(req.query.gid) : 0;
    if(selectedGametype !== selectedGametype) selectedGametype = 0;

    let selectedMap = (req.query.mid !== undefined) ? parseInt(req.query.mid) : 0;
    if(selectedMap !== selectedMap) selectedMap = 0;

    let page = (req.query.page !== undefined) ? parseInt(req.query.page) : 1;
    if(page !== page) page = 1;
    if(page < 1) page = 1;


    let displayMode = req.query?.display ?? pageSettings?.["Default Display Mode"] ?? "default"; 
    displayMode = displayMode.toLowerCase();


    return {page, perPage, selectedServer, selectedGametype, selectedMap, displayMode};
}