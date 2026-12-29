import { simpleQuery, sqlInsertReturnRowId, sqliteDeleteTable } from "./database.mjs";
import { readdir, stat } from 'node:fs/promises';
import { getMapImageName as genericGetMapImageName, 
    mysqlSetTotalsByDate, sanitizePagePerPage
} from "./generic.mjs";
import { getRecords } from "./records.mjs";
import path from "node:path";

const validBoth = [
    {"value": "score", "display": "Score", "group": "General"}, 
    {"value": "frags", "display": "Frags", "group": "General"}, 
    {"value": "kills", "display": "Kills", "group": "General"}, 
    {"value": "deaths", "display": "Deaths", "group": "General"}, 
    {"value": "suicides", "display": "Suicides", "group": "General"}, 
    {"value": "team_kills", "display": "Team Kills", "group": "General"},
    {"value": "headshots", "display": "Headshots", "group": "General"}, 
    {"value": "flag_taken", "display": "Flag Taken", "group": "CTF"}, 
    {"value": "flag_pickup", "display": "Flag Pickups", "group": "CTF"}, 
    {"value": "flag_drop", "display": "Flag Drops", "group": "CTF"}, 
    {"value": "flag_assist", "display": "Flag Assists", "group": "CTF"}, 
    {"value": "flag_cover", "display": "Flag Covers", "group": "CTF"}, 
    {"value": "flag_seal", "display": "Flag Seals", "group": "CTF"}, 
    {"value": "flag_cap", "display": "Flag Caps", "group": "CTF"}, 
    {"value": "flag_kill", "display": "Flag Kills", "group": "CTF"}, 
    {"value": "flag_return", "display": "Flag Returns", "group": "CTF"}, 
    {"value": "flag_return_base", "display": "Flag Returns Base", "group": "CTF"}, 
    {"value": "flag_return_mid", "display": "Flag Returns Mid", "group": "CTF"}, 
    {"value": "flag_return_enemy_base", "display": "Flag Returns Enemy Base", "group": "CTF"}, 
    {"value": "flag_return_save", "display": "Flag Returns Close Save", "group": "CTF"}, 
    {"value": "dom_caps", "display": "Domination Caps", "group": "Domination"},
    {"value": "item_amp", "display": "UDamage Taken", "group": "Items"}, 
    {"value": "item_belt", "display": "Shield Belts Taken", "group": "Items"}, 
    {"value": "item_boots", "display": "Jump Boots Taken", "group": "Items"}, 
    {"value": "item_body", "display": "Body Armour Taken", "group": "Items"}, 
    {"value": "item_pads", "display": "Thigh Pads Taken", "group": "Items"}, 
    {"value": "item_invis", "display": "Invisibilities Taken", "group": "Items"}, 
    {"value": "item_shp", "display": "Super Health Pack Taken", "group": "Items"},

    {"value": "spree_1", "display": "Killing Sprees", "group": "Special Events"},
    {"value": "spree_2", "display": "Rampage", "group": "Special Events"},
    {"value": "spree_3", "display": "Dominating", "group": "Special Events"},
    {"value": "spree_4", "display": "Unstoppable", "group": "Special Events"},
    {"value": "spree_5", "display": "Godlike", "group": "Special Events"},
    

    {"value": "multi_1", "display": "Double Kill", "group": "Special Events"},
    {"value": "multi_2", "display": "Multi Kill", "group": "Special Events"},
    {"value": "multi_3", "display": "Ultra Kill", "group": "Special Events"},
    {"value": "multi_4", "display": "Monster Kill", "group": "Special Events"},
];

export const VALID_PLAYER_MAP_MINUTE_AVERAGES = [
    ...validBoth.map((v) =>{
        return {"value": `avg_${v.value}`, "display": v.display, "group": v.group}
    }),
    {"value": "avg_spree_best", "display": "Best Spree", "group": "Special Events"},
    {"value": "avg_multi_best", "display": "Best Multi Kill", "group": "Special Events"}, 
];


export const VALID_PLAYER_EPM_AVERAGES = [
    ...validBoth.map((v) =>{
        return {"value": `epm_${v.value}`, "display": v.display, "group": v.group}
    }),
];


export const VALID_MAP_SEARCH_BY = ["name", "first_match", "matches", "playtime", "last_match", "total_players"];



export const VALID_PLAYER_TOTALS = [
    {"value": "winrate", "display": "Win Rate", "group": "Match Results"}, 
    {"value": "wins", "display": "Wins", "group": "Match Results"}, 
    {"value": "draws", "display": "Draws", "group": "Match Results"}, 
    {"value": "losses", "display": "Losses", "group": "Match Results"}, 
    {"value": "playtime", "display": "Playtime", "group": "General"}, 
    {"value": "total_matches", "display": "Matches Played", "group": "General"}, 
    {"value": "score", "display": "Score", "group": "General"}, 
    {"value": "frags", "display": "Frags", "group": "General"}, 
    {"value": "kills", "display": "Kills", "group": "General"}, 
    {"value": "deaths", "display": "Deaths", "group": "General"}, 
    {"value": "suicides", "display": "Suicides", "group": "General"}, 
    {"value": "team_kills", "display": "Team Kills", "group": "General"},
    {"value": "efficiency", "display": "Efficiency", "group": "General"},
    {"value": "headshots", "display": "Headshots", "group": "General"}, 
    {"value": "flag_taken", "display": "Flag Taken", "group": "CTF"}, 
    {"value": "flag_pickup", "display": "Flag Pickups", "group": "CTF"}, 
    {"value": "flag_drop", "display": "Flag Drops", "group": "CTF"}, 
    {"value": "flag_assist", "display": "Flag Assists", "group": "CTF"}, 
    {"value": "flag_cover", "display": "Flag Covers", "group": "CTF"}, 
    {"value": "flag_seal", "display": "Flag Seals", "group": "CTF"}, 
    {"value": "flag_cap", "display": "Flag Caps", "group": "CTF"}, 
    {"value": "flag_kill", "display": "Flag Kills", "group": "CTF"}, 
    {"value": "flag_return", "display": "Flag Returns", "group": "CTF"}, 
    {"value": "flag_return_base", "display": "Flag Returns Base", "group": "CTF"}, 
    {"value": "flag_return_mid", "display": "Flag Returns Mid", "group": "CTF"}, 
    {"value": "flag_return_enemy_base", "display": "Flag Returns Enemy Base", "group": "CTF"}, 
    {"value": "flag_return_save", "display": "Flag Returns Close Save", "group": "CTF"}, 
    {"value": "dom_caps", "display": "Domination Caps", "group": "Domination"},
    {"value": "item_amp", "display": "UDamage Taken", "group": "Items"}, 
    {"value": "item_belt", "display": "Shield Belts Taken", "group": "Items"}, 
    {"value": "item_boots", "display": "Jump Boots Taken", "group": "Items"}, 
    {"value": "item_body", "display": "Body Armour Taken", "group": "Items"}, 
    {"value": "item_pads", "display": "Thigh Pads Taken", "group": "Items"}, 
    {"value": "item_invis", "display": "Invisibilities Taken", "group": "Items"}, 
    {"value": "item_shp", "display": "Super Health Pack Taken", "group": "Items"},

    {"value": "spree_1", "display": "Killing Sprees", "group": "Special Events"},
    {"value": "spree_2", "display": "Rampage", "group": "Special Events"},
    {"value": "spree_3", "display": "Dominating", "group": "Special Events"},
    {"value": "spree_4", "display": "Unstoppable", "group": "Special Events"},
    {"value": "spree_5", "display": "Godlike", "group": "Special Events"},
    {"value": "spree_best", "display": "Best Spree", "group": "Special Events"},
    

    {"value": "multi_1", "display": "Double Kill", "group": "Special Events"},
    {"value": "multi_2", "display": "Multi Kill", "group": "Special Events"},
    {"value": "multi_3", "display": "Ultra Kill", "group": "Special Events"},
    {"value": "multi_4", "display": "Monster Kill", "group": "Special Events"},
    {"value": "multi_best", "display": "Best Multi Kill", "group": "Special Events"},
];

function getMapId(name){

    const query = `SELECT id FROM nstats_maps WHERE name=?`;

    const result = simpleQuery(query, [name]);

    if(result.length > 0) return result[0].id;

    return null;
}


function createMap(name){

    const query = `INSERT INTO nstats_maps VALUES(NULL,?, 0, 0, 0 ,0)`;

    return sqlInsertReturnRowId(query, [name]);

}

export function mapSetBGametype(type, mapId, value){

    type = type.toLowerCase();

    if(type !== "ctf" && type !== "dom" && type !== "as" && type !== "mh") throw new Error(`not a valid type for mapSetBGametype`);

    if(value !== true && value !== false) throw new Error(`value must be a bool`);

    const query = `UPDATE nstats_maps SET b_${type}=? WHERE id=?`;

    return simpleQuery(query, [(value) ? 1 : 0, mapId]);

}

export function updateMap(name){

    let mapId = getMapId(name);

    if(mapId === null){
        mapId = createMap(name);
    }

    if(mapId === null) throw new Error(`Failed to get map id.`);

    return mapId;
}


export function getMapNames(names){

    if(names.length === 0) return [];

    const query = `SELECT id,name FROM nstats_maps WHERE id IN(?)`;

    const result = simpleQuery(query, [names]);

    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];
        data[r.id] = r.name;

    }

    return data;
}


export function getMapImageName(name){

    return genericGetMapImageName(name);
}

function getPartialNameMatchImage(images, targetName, bSkipStripExt){

    const strExt = /^(.+)\..+$/i;

    for(let i = 0; i < images.length; i++){

        const img = images[i];

        if(!bSkipStripExt){

            const result = strExt.exec(img);

            if(result === null) continue;

            if(targetName.indexOf(result[1]) !== -1){
                return img;
            }

        }else{

            if(targetName.indexOf(img) !== -1){
                return img;
            }
        }
    }

    return null;
}



export async function getMapImages(maps){

    if(maps.length === 0) return {};


    const query = `SELECT * FROM nstats_maps_images WHERE name IN (?)`;
    const names = maps.map((m) =>{ return m.image_name});

    const result = simpleQuery(query, [names]);

    const foundImages = {};

    for(let i = 0; i < result.length; i++){

        const {name, type} = result[i];

        if(foundImages[name] === undefined){

            foundImages[name] = {
                "bFoundFullSize": false,
                "bFoundThumb": false
            };
        }

        const img = foundImages[name];

        if(!img.bFoundFullSize && type === 0){

            img.bFoundFullSize = true;

        }else if(!img.bFoundThumb && type === 1){

            img.bFoundThumb = true;
        }
    }



    for(let i = 0; i < maps.length; i++){

        const m = maps[i];

        let targetImageFile = "default.jpg";
        let targetThumbFile = "default.jpg";
        let bFoundFullSize = false;
        let bFoundThumb = false;
        let bPartialFullSize = false;
        let bPartialThumb = false;


        if(foundImages[m.image_name] !== undefined){

            const img = foundImages[m.image_name];
            
            if(img.bFoundFullSize){
                img.fullSize = `${m.image_name}.jpg`;
            }else{
                img.fullSize = targetImageFile;
            }

            if(img.bFoundThumb){
                img.thumb = `${m.image_name}.jpg`;
            }else{
                img.thumb = targetThumbFile;
            }
            
            
            continue
        }

        if(foundImages[m.image_name] === undefined){

            foundImages[m.image_name] = {
                "fullSize": targetImageFile, 
                "thumb": targetThumbFile, 
                bFoundFullSize, bFoundThumb, bPartialFullSize, bPartialThumb
            };
        }

        
    }

    /*
    const images = {};


   // const [fullSize, thumbs] = await Promise.all([readdir("./public/images/maps/"), readdir("./public/images/maps/thumbs/")]);

    const {fullSize, thumbs} = getAllMapImages();

    console.log("fullSize");
    console.log(fullSize);

    for(let i = 0; i < maps.length; i++){

        const m = maps[i];

       // images[m.name.toLowerCase()] = m.image_name;
        const imageName = m.image_name;
        const name = m.name.toLowerCase();

         let bFoundFullSize = false;
        let bFoundThumb = false;
        let bPartialFullSize = false;
        let bPartialThumb = false;

        const currentTarget = `${imageName}.jpg`;
        console.log(currentTarget);
        const fullSizeIndex = fullSize.indexOf(currentTarget);
        const thumbsIndex = thumbs.indexOf(currentTarget);

        let targetImageFile = "default.jpg";
        let targetThumbFile = "default.jpg";

        if(fullSizeIndex !== -1){
            targetImageFile = currentTarget;
            bFoundFullSize = true;
        }

        if(thumbsIndex !== -1){
            targetThumbFile = currentTarget;
            bFoundThumb = true;
        }

        
        if(fullSizeIndex === -1){

            const partial = getPartialNameMatchImage(fullSize, currentTarget);

            if(partial !== null){
                targetImageFile = partial;
                bPartialFullSize = true;
            }
        }

        if(thumbsIndex === -1){
            const partial = getPartialNameMatchImage(thumbs, currentTarget);

            if(partial !== null){
                targetThumbFile = partial;
                bPartialThumb = true;
            }
        }

        //bFoundFullsize and bFoundThumb just incase mapname is really "default"
        images[name] = {
            "fullSize": targetImageFile, 
            "thumb": targetThumbFile, 
            bFoundFullSize, bFoundThumb, bPartialFullSize, bPartialThumb
        };
    }


    /*for(const [name, imageName] of Object.entries(namesToImageNames)){

        let bFoundFullSize = false;
        let bFoundThumb = false;
        let bPartialFullSize = false;
        let bPartialThumb = false;

        const currentTarget = `${imageName}.jpg`;
        const fullSizeIndex = fullSize.indexOf(currentTarget);
        const thumbsIndex = thumbs.indexOf(currentTarget);

        let targetImageFile = "default.jpg";
        let targetThumbFile = "default.jpg";

        if(fullSizeIndex !== -1){
            targetImageFile = currentTarget;
            bFoundFullSize = true;
        }

        if(thumbsIndex !== -1){
            targetThumbFile = currentTarget;
            bFoundThumb = true;
        }

        
        if(fullSizeIndex === -1){

            const partial = getPartialNameMatchImage(fullSize, currentTarget);

            if(partial !== null){
                targetImageFile = partial;
                bPartialFullSize = true;
            }
        }

        if(thumbsIndex === -1){
            const partial = getPartialNameMatchImage(thumbs, currentTarget);

            if(partial !== null){
                targetThumbFile = partial;
                bPartialThumb = true;
            }
        }

        //bFoundFullsize and bFoundThumb just incase mapname is really "default"
        images[name] = {
            "fullSize": targetImageFile, 
            "thumb": targetThumbFile, 
            bFoundFullSize, bFoundThumb, bPartialFullSize, bPartialThumb
        };
    }
    
    return images;*/
}



export function deleteMap(mapId){

    const query = `DELETE FROM nstats_maps WHERE id=?`;

    return simpleQuery(query, [mapId]);
}


export async function getMostPlayedMaps(limit){

    limit = parseInt(limit);

    if(limit !== limit) throw new Error(`getMostPlayedMaps(limit) limit must be a valid integer`);

    const query = `SELECT * FROM nstats_maps ORDER by playtime DESC LIMIT ?`;

    const result = simpleQuery(query, [limit]);

    const images = await getMapImages(result.map(r => r.name.toLowerCase()));

    for(let i = 0; i < result.length; i++){

        const r = result[i];
        r.image = images[r.name.toLowerCase()];
    }

    return result;
}


export function getAllNames(bReturnArray, bIgnoreAny){

    if(bReturnArray === undefined) bReturnArray = false;
    if(bIgnoreAny === undefined) bIgnoreAny = false;

    const result = simpleQuery(`SELECT id,name FROM nstats_maps ORDER BY name ASC`);

    if(bReturnArray){
        if(!bIgnoreAny){
            result.unshift({"id": 0, "name": "All"});
        }
        return result;
    }

    const data = {};

    if(!bIgnoreAny){
        data[0] = "Any";
    }

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        data[r.id] = r.name;
    }

    return data;
}


export function getAllMapImages(){

    const images = simpleQuery(`SELECT name,type FROM nstats_maps_images ORDER BY name ASC`);

    const fullSize = [];
    const thumbs = [];

    for(let i = 0; i < images.length; i++){

        const img = images[i];

        if(img.type === 0){
            fullSize.push(img.name);
        }else if(img.type === 1){
            thumbs.push(img.name);
        }

    }

    return {fullSize, thumbs}
}

export function getAllMapImagesDetailed(){

    const images = simpleQuery(`SELECT * FROM nstats_maps_images ORDER BY name ASC`);

    const fullSize = [];
    const thumbs = [];

    for(let i = 0; i < images.length; i++){

        const img = images[i];


        if(img.type === 0){
            fullSize.push(img);
        }else if(img.type === 1){
            thumbs.push(img);
        }

    }

    return {fullSize, thumbs}
}

function getLatestMatchId(mapId){

    const query = `SELECT id from nstats_matches WHERE map_id=? ORDER BY date DESC LIMIT 1`;

    const result = simpleQuery(query, [mapId]);

    if(result.length > 0) return result[0].id;

    return null;
}

function getLatestMatches(mapIds){

    if(mapIds.length === 0) return {};

    const data = {};

    for(let i = 0; i < mapIds.length; i++){

        const m = mapIds[i];

        data[m] = getLatestMatchId(m);
    }

    return data;
}

function getFirstMatch(mapId){

    const query = `SELECT id from nstats_matches WHERE map_id=? ORDER BY date ASC LIMIT 1`;

    const result = simpleQuery(query, [mapId]);

    if(result.length > 0) return result[0].id;

    return null;
}

function getFirstMatches(mapIds){

    if(mapIds.length === 0) return {};

    const data = {};

    for(let i = 0; i < mapIds.length; i++){

        const m = mapIds[i];

        data[m] = getFirstMatch(m);
    }

    return data;
}

export async function getFullImageList(){

    const query = `SELECT name FROM nstats_maps ORDER BY name ASC`;

    const result = simpleQuery(query);

    const names = result.map((r) =>{
        return r.name;
    });

    return await getMapImages(names);

}

export async function getAllStats(){

    const [result, images] = await getAllBasicAndImages();

    const mapIds = result.map((r) =>{     
        return r.id;
    });

    const first = getFirstMatches(mapIds);
    const latest = getLatestMatches(mapIds);

    return {"maps": result, "earliest": first, "latest": latest, images};
}


export async function getAllBasicAndImages(){

    const query = `SELECT * FROM nstats_maps ORDER BY name ASC`;

    const result = simpleQuery(query);

    const images = await getFullImageList();

    return {"maps": result, images};
}


export async function getMapInfo(mapId, seasonId){

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`SeasonId must be a valid integer`);
 

    const query = `SELECT uc.matches,
    uc.playtime, uc.first_match,
    uc.last_match, nstats_maps.name, nstats_maps.id 
    FROM nstats_seasons_unique_match_combinations as uc
    LEFT JOIN nstats_maps ON nstats_maps.id = uc.map_id
    WHERE uc.season_id=? AND uc.map_id=?`

    const vars = [seasonId, mapId];

    const result = simpleQuery(query, vars);

    if(result.length === 0) return null;

    const imageName = result[0].name;

    const images = await getMapImages([imageName]);

    result[0].image = images[Object.keys(images)[0]];
    result[0].requiredImageName = getMapImageName(imageName);

    return result[0];
}


export function getRecentMatches(mapId, page, perPage, seasonId){

    page = parseInt(page);
    perPage = parseInt(perPage);
    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`seasonId must be a valid integer`);
    if(page !== page) page = 1;
    page--;
    if(page < 0) page = 0;

    if(perPage !== perPage) perPage = 25;
    if(perPage < 0 || perPage > 100) perPage = 25;

    let start = page * perPage;
    if(start < 0) start = 0;

    const vars = [mapId];

    let where = ``;

    if(seasonId !== 0){
        where += ` AND nstats_matches.season_id=?`;
        vars.push(seasonId);
    }

    vars.push(start, perPage);


    const query = `SELECT 
    nstats_matches.id,
    nstats_matches.server_id,
    nstats_matches.gametype_id,
    nstats_matches.date,
    nstats_matches.playtime,
    nstats_matches.players,
    nstats_matches.total_teams,
    nstats_matches.team_0_score,
    nstats_matches.team_1_score,
    nstats_matches.team_2_score,
    nstats_matches.team_3_score,
    nstats_matches.solo_winner,
    nstats_matches.solo_winner_score,
    IF(nstats_matches.solo_winner = 0, '', nstats_players.name) as solo_winner_name,
    IF(nstats_matches.solo_winner = 0, '', nstats_players.country) as solo_winner_country,
    nstats_servers.name as server_name,
    nstats_gametypes.name as gametype_name,
    nstats_matches.hash 
    FROM nstats_matches 
    LEFT JOIN nstats_players ON nstats_players.id = nstats_matches.solo_winner
    LEFT JOIN nstats_servers ON nstats_servers.id = nstats_matches.server_id
    LEFT JOIN nstats_gametypes ON nstats_gametypes.id = nstats_matches.gametype_id
    WHERE nstats_matches.map_id=?${where} ORDER BY nstats_matches.date DESC, nstats_matches.id DESC LIMIT ?, ?`;

    const result = simpleQuery(query, vars);

    return result;
}


export function getTotalMatches(id){

    const query = `SELECT COUNT(*) as total_matches FROM nstats_matches WHERE map_id=?`;

    const result = simpleQuery(query, [id]);
    return result[0].total_matches;
}

export function getTotalPlaytimeAndMatches(seasonId, id, gametypeId){

    if(arguments.length === 2) throw new Error(`need to add seasonId`);

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`seasonId must be a valid integer`);
    let where = "map_id=?";
    const vars = [id];

    if(gametypeId !== 0){
        where += ` AND gametype_id=?`;
        vars.push(gametypeId);
    }

    if(seasonId !== 0){
        where += ` AND season_id=?`;
        vars.push(seasonId);
    }

    const query = `SELECT COUNT(*) as total_matches, SUM(playtime) as total_playtime FROM nstats_matches WHERE ${where}`;

    const result = simpleQuery(query, vars);

    return {"playtime": result[0].total_playtime, "matches": result[0].total_matches};
}


export function getAllMatchIds(id){

    const query = `SELECT id FROM nstats_matches WHERE map_id=?`;

    const result = simpleQuery(query, [id]);

    return result.map((r) =>{
        return r.id;
    });
}


export function getPlayerMapTotals(playerIds, mapId, bCTF, bDom){

    if(playerIds.length === 0) return [];

    const playerT = "nstats_match_players";
    const ctfT = "nstats_match_ctf";
    const domT = "nstats_match_dom";

    const query = `SELECT 
    ${playerT}.player_id, 
    COUNT(*) as total_matches, 
    SUM(time_on_server) as playtime, 
    SUM(score) as score,
    SUM(frags) as frags,
    SUM(kills) as kills, 
    SUM(deaths) as deaths, 
    SUM(suicides) as suicides, 
    SUM(team_kills) as team_kills,
    SUM( headshots) as headshots,
    SUM(item_amp) as item_amp,
    SUM( item_belt) as item_belt,
    SUM(item_boots) as item_boots,
    SUM( item_body) as item_body,
    SUM(item_pads) as item_pads,
    SUM(item_invis) as item_invis,
    SUM(item_shp) as item_shp,
    SUM(flag_taken) as flag_taken,
    SUM(flag_pickup) as flag_pickup, 
    SUM(flag_drop) as flag_drop, 
    SUM(flag_assist) as flag_assist, 
    SUM(flag_cover) as flag_cover,
    SUM(flag_seal) as flag_seal, 
    SUM(flag_cap) as flag_cap, 
    SUM(flag_kill) as flag_kill, 
    SUM(flag_return) as flag_return, 
    SUM(flag_return_base) as flag_return_base, 
    SUM(flag_return_mid) as flag_return_mid, 
    SUM(flag_return_enemy_base) as flag_return_enemy_base, 
    SUM(flag_return_save) as flag_return_save,
    SUM(${domT}.total_caps) as dom_caps 
    FROM ${playerT} 
    LEFT JOIN ${ctfT} ON ${playerT}.player_id=${ctfT}.player_id AND ${playerT}.match_id=${ctfT}.match_id
    LEFT JOIN ${domT} ON ${playerT}.player_id=${domT}.player_id AND ${playerT}.match_id=${domT}.match_id
    WHERE ${playerT}.player_id IN (?) AND ${playerT}.map_id=? GROUP BY ${playerT}.player_id`;


    return simpleQuery(query, [playerIds, mapId]);

}



export function bValidMinuteCategory(type){

    for(let i = 0; i < VALID_PLAYER_MAP_MINUTE_AVERAGES.length; i++){

        const {value} = VALID_PLAYER_MAP_MINUTE_AVERAGES[i];
 
        if(value === type) return true;
    }
    return false;
} 

export function getMapPlayerAveragesTotalCount(mapId, gametypeId, seasonId){

    const query = `SELECT COUNT(*) as total_values FROM nstats_player_totals WHERE map_id=? AND gametype_id=? AND season_id=?`;

    const result = simpleQuery(query, [mapId, gametypeId, seasonId]);

    return result[0].total_values;
}

function getMapAverageType(averageType, target){

    const options = (averageType === "match-averages") ? VALID_PLAYER_MAP_MINUTE_AVERAGES : VALID_PLAYER_EPM_AVERAGES;

    for(let i = 0; i < options.length; i++){

        const {value, display} = options[i];

        if(value === target) return options[i];
    }
    return null;
}

export function getMapPlayerAverages(averageType, mapId, gametypeId, category, initialPage, initialPerPage, seasonId){

    averageType = averageType.toLowerCase();

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`seasonId must be a valid integer`);

    const averageTypes = ["match-averages", "epm"];

    if(averageTypes.indexOf(averageType) === -1) averageType = "match-averages";

    const [page, perPage, start] = sanitizePagePerPage(initialPage, initialPerPage);

    let title = "Score";

    category = category.toLowerCase();

    const typeInfo = getMapAverageType(averageType, category);

    if(typeInfo === null){
        category = "avg_score";
        
    }else{
        category = typeInfo.value;
        title = typeInfo.display;
    }


    const pTotals = "nstats_player_totals";
    const pT = "nstats_players";

    //need to add another join for ctf stuff

    let targetCol = "";
    let ctfJoin = "";

    if(typeInfo !== null && typeInfo.group === "CTF"){
        targetCol = `nstats_player_totals_ctf.${category}`;
        ctfJoin = `INNER JOIN nstats_player_totals_ctf ON nstats_player_totals_ctf.player_id = ${pTotals}.player_id 
        AND nstats_player_totals_ctf.gametype_id = ${pTotals}.gametype_id AND nstats_player_totals_ctf.map_id = ${pTotals}.map_id`;
    }else{
        targetCol = `${pTotals}.${category}`;
    }


    let where = ``;
    const vars = [mapId, gametypeId];

    //if(seasonId !== 0){

        where += ` AND nstats_player_totals.season_id=?`;
        vars.push(seasonId);
    //}

    vars.push(start, perPage);

    const query = `SELECT 
    ${pTotals}.player_id,
    ${pTotals}.last_active,
    ${pTotals}.total_matches,
    ${pTotals}.playtime,
    ${targetCol} as target_value,
    ${pT}.name,
    ${pT}.country
    FROM ${pTotals}
    INNER JOIN ${pT} ON ${pT}.id = ${pTotals}.player_id
    ${ctfJoin}
    WHERE ${pTotals}.map_id=?${where} AND ${pTotals}.gametype_id=? ORDER BY target_value DESC LIMIT ?, ?`;
    

    const data = simpleQuery(query, vars);

    const totalEntries = getMapPlayerAveragesTotalCount(mapId, gametypeId, seasonId);

    return {data, title, totalEntries}
}


export function getUniquePlayerIdsOnMap(mapId){

    const query = `SELECT DISTINCT player_id FROM nstats_match_players WHERE map_id=?`;

    const result = simpleQuery(query, [mapId]);

    return result.map((r) => r.player_id);
}

export function getAllMapIds(){

    const query = `SELECT DISTINCT id FROM nstats_maps`;

    const result = simpleQuery(query);

    return result.map((r) => r.id);
}



export function getAllPlayedMatchIds(mapId){

    const query = `SELECT DISTINCT id FROM nstats_matches WHERE map_id=?`;

    const result = simpleQuery(query,[mapId]);


    return result.map((r) =>{   
        return r.id;
    });
}

export function getAllUniquePlayedGametypes(mapId, bReturnName, seasonId){

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`SeasonId must be a valid integer`);

    let query = "";

    const vars = [mapId]
    
    let where = ``;

    if(seasonId !== 0){
        where += ` AND nstats_matches.season_id=?`;
        vars.push(seasonId);
    }

    if(!bReturnName){
        query = `SELECT DISTINCT gametype_id FROM nstats_matches WHERE map_id=?${where}`
    }else{
        query = `SELECT DISTINCT nstats_matches.gametype_id,nstats_gametypes.name as gametype_name 
            FROM nstats_matches 
            LEFT JOIN nstats_gametypes ON nstats_gametypes.id = nstats_matches.gametype_id
            WHERE nstats_matches.map_id=?${where}`;
    }

    const result = simpleQuery(query, vars);

    if(!bReturnName){
        return result.map((r) =>{
            return r.gametype_id;
        });
    }else{
        return result;
    }
}



export function getNameById(mapId){

    const query = `SELECT name FROM nstats_maps WHERE id=?`;
    const result = simpleQuery(query, [mapId]);

    if(result.length === 0){
        return null;
    }

    return result[0].name;
}

export function getNamesByIds(mapIds){

    if(mapIds.length === 0) return {};

    const query = `SELECT id,name FROM nstats_maps WHERE id IN(?)`;

    const result = simpleQuery(query, [mapIds]);

    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        data[r.id] = r.name;
    }

    return data;
}


export function getMatchesPlayedCountBetween(mapId, start, end){

    const query = `SELECT id,date,playtime FROM nstats_matches WHERE map_id=? AND date>=? AND date<=? ORDER BY date DESC`;

    const result = simpleQuery(query, [mapId, start, end]);

    return mysqlSetTotalsByDate(result, "date", ["playtime"]);

}


export function getLastPlayedMapId(){

    const query = `SELECT map_id FROM nstats_matches ORDER BY date DESC LIMIT 1`;

    const result = simpleQuery(query);

    if(result.length > 0) return result[0].map_id;

    return null;
}

export function getLastPlayedGametypeId(mapId){

    const query = `SELECT gametype_id FROM nstats_matches WHERE map_id=? ORDER BY date DESC LIMIT 1`;

    const result = simpleQuery(query, [mapId]);

    if(result.length === 0) return null;

    return result[0].gametype_id;
}

export function getPlayedGametypes(mapId){

    const query = `SELECT DISTINCT gametype_id FROM nstats_matches WHERE map_id=?`;

    const result = simpleQuery(query, [mapId]);

    return result.map((r) =>{
        return r.gametype_id;
    });
}


function getTotalPossibleMatches(nameSearch, seasonId){

    seasonId = parseInt(seasonId);

    if(seasonId !== seasonId) throw new Error(`seasonId must be a valid integer`);

    if(seasonId === 0){

        const query = `SELECT COUNT(*) as total_rows FROM nstats_maps WHERE name LIKE ?`;

        const result = simpleQuery(query, [`%${nameSearch}%`]);

        return result[0].total_rows;

    }else{

        const query = `SELECT COUNT(*) as total_rows 
        FROM nstats_seasons_unique_match_combinations WHERE EXISTS (SELECT 1 FROM nstats_maps WHERE name LIKE ?) AND season_id=?`;

        const result = simpleQuery(query, [`%${nameSearch}%`, seasonId]);

        return result[0].total_rows;
    }
  
}

function seasonMapsSearch(seasonId, name, cleanStart, cleanPerPage, cleanSortBy, cleanOrder){


    const query = `SELECT nstats_maps.id,uc.map_id,
    nstats_maps.name,
    nstats_maps.image_name,
    uc.first_match,
    uc.last_match,
    uc.matches,
    uc.playtime,
    uc.total_players 
    FROM nstats_seasons_unique_match_combinations as uc
    LEFT JOIN nstats_maps ON nstats_maps.id = uc.map_id
    WHERE nstats_maps.name LIKE ? AND uc.season_id=? AND uc.gametype_id=0
    ORDER BY ${(cleanSortBy !== "name") ? "uc" : "nstats_maps"}.${cleanSortBy} ${cleanOrder}
    LIMIT ?, ?`;

    return simpleQuery(query, [`%${name}%`, seasonId, cleanStart, cleanPerPage]);
}



export async function searchMaps(name, dirtyPage, dirtyPerPage, sortBy, order, seasonId){
    
    if(VALID_MAP_SEARCH_BY.indexOf(sortBy) === -1) throw new Error(`Not a valid map search by type`);

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`SeasonId must be a valid integer`);

    const [page, perPage, start] = sanitizePagePerPage(dirtyPage, dirtyPerPage);

    order = order.toUpperCase();

    if(order !== "ASC" && order !== "DESC") order = "ASC";


    let result = [];
    

    result = seasonMapsSearch(seasonId, name, start, perPage, sortBy, order);
  

    const images = new Set(result.map((r) => { return {"name": r.name, "image_name": r.image_name}}));

    const a = performance.now();
    const mapImages = await getMapImages([...images]);

    const b = performance.now();

    console.log((b - a) * 0.001);

    for(let i = 0; i < result.length; i++){

        const r = result[i];
        r.image = mapImages?.[r.name.toLowerCase()] ?? "default.jpg";
    }

    const totalMatches = getTotalPossibleMatches(name, seasonId);

    return {totalMatches, "maps": result};
}


export function getAllMaps(){

    const query = `SELECT m.id,
    m.name,
    m.b_ctf,
    m.b_dom,
    m.b_as,
    m.b_mh,
    uc.last_match,
    uc.playtime,
    m.image_name,
    m.fullsize_image,
    m.thumb_image,
    m.b_found_full,
    m.b_partial_full,
    m.b_found_thumb,
    m.b_partial_thumb
    FROM nstats_maps as m 
    INNER JOIN nstats_seasons_unique_match_combinations as uc 
    ON uc.map_id = m.id AND uc.season_id=0 AND uc.gametype_id=0 AND uc.map_id!=0 AND uc.server_id=0
    ORDER BY m.name ASC`;

    return simpleQuery(query);
}

export function bValidMapPlayerTotalType(type){

    type = type.toLowerCase();

    for(let i = 0; i < VALID_PLAYER_TOTALS.length; i++){

        const v = VALID_PLAYER_TOTALS[i];

        if(v.value === type) return true;
    }

    return false;
}

/**
 * 
 * @param {string} type 
 * @returns matching setting or null if not found
 */
function getMapPlayerTotalInfo(type){

    type = type.toLowerCase();

    for(let i = 0; i < VALID_PLAYER_TOTALS.length; i++){

        const v = VALID_PLAYER_TOTALS[i];

        if(v.value === type) return v;

    }

    return null;
}


export function getMapPlayerTotals(mapId, gametypeId, category, dirtyPage, dirtyPerPage, seasonId){

    const dirtyMinimumMatchesPlayed = 0;

    const {page, perPage, data, totalResults } = getRecords(
        "player-lifetime", 
        category, 
        gametypeId, 
        mapId, 
        dirtyPage, 
        dirtyPerPage, 
        dirtyMinimumMatchesPlayed, 
        seasonId
    )
    
    return {data, totalResults, page, perPage};
}


export function getMapThumbnailSettings(){

    const query = `SELECT name,value FROM nstats_map_thumbnail_settings`;

    const result = simpleQuery(query);

    const obj = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        obj[r.name.toLowerCase()] = {
            "value": r.value,
            "name": r.name
        };
    }

    return obj;
}


export function saveThumbnailSettings(settings){

    const query = `UPDATE nstats_map_thumbnail_settings SET value=? WHERE name=?`;

    for(let i = 0; i < settings.length; i++){

        const {name, value} = settings[i];

        simpleQuery(query, [value, name]);
    }
}


export function getAllMapNamesWithBGametype(bReturnArray){

    const query = `SELECT id,name,b_ctf,b_dom,b_as,b_mh FROM nstats_maps ORDER BY name ASC`;
    
    const result = simpleQuery(query);

    if(bReturnArray) return result;

    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        data[r.id] = {"name": r.name, "bCTF": r.b_ctf, "bDOM": r.b_dom, "bAS": r.b_as, "bMH": r.b_mh}
    }

    return data;
}


/**
 * 
 * @param {Array} match search result 
 */
export async function setMatchResultsMapImages(result, overrideColumnName){

    const mapNames = new Set();

    const columnName = (overrideColumnName !== undefined) ? overrideColumnName : "map_name"

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        if(typeof r[columnName] === "string"){
            mapNames.add(r[columnName]);
            r.image_name = r[columnName].toLowerCase();
        }else{
            r.image_name = "default";
        }

    }

    const mapImages = await getMapImages([...mapNames]);

    for(let i = 0; i < result.length; i++){

        const r = result[i];
        r.image = mapImages[r.image_name];

    }
}

export function sanitizeMapsReq(req, pageSettings){

    let sortBy = req.query.sortBy ?? "name";
    
    sortBy = sortBy.toLowerCase();

    if(VALID_MAP_SEARCH_BY.indexOf(sortBy) === -1){
        sortBy = "name";
    }

    let order = req.query.order ?? "ASC";

    order = order.toUpperCase();

    if(order !== "ASC" && order !== "DESC"){
        order = "ASC";
    }


    let displayMode = req.query.display ?? pageSettings["Default Display Mode"] ?? "default";
    displayMode = displayMode.toLowerCase();

    if(displayMode !== "table" && displayMode !== "default") displayMode = "default";

    let nameSearch = req.query?.name ?? "";

    const DEFAULT_PER_PAGE = 25;

    let perPage = req.query.perPage ?? pageSettings["Results Per Page"] ?? DEFAULT_PER_PAGE;
    perPage = parseInt(perPage);

    let page = req.query.page ?? 1;
    page = parseInt(page);
    if(page !== page) page = 1;

    if(perPage !== perPage || perPage < 5 || perPage > 100) perPage = DEFAULT_PER_PAGE;

    return {nameSearch, page, perPage, displayMode, order, sortBy}
}

export function mapsResetAllGametypeFlags(){
    simpleQuery("UPDATE nstats_maps SET b_ctf=0,b_dom=0,b_as=0,b_mh=0");
}


function flagMapsAsCTF(){

    simpleQuery(`UPDATE nstats_maps SET b_ctf=1 WHERE id IN(SELECT DISTINCT map_id FROM nstats_match_ctf)`);

}

function flagMapsAsDOM(){

    simpleQuery(`UPDATE nstats_maps SET b_dom=1 WHERE id IN(SELECT DISTINCT map_id FROM nstats_match_dom)`);
}

/**
 * Check every map played and flag them as CTF, or DOM
 */
export function mapsFlagAllAsGametypes(bSkipTransaction){


    if(!bSkipTransaction){
        simpleQuery("BEGIN TRANSACTION");
    }

    try{

        mapsResetAllGametypeFlags();

        flagMapsAsCTF();
        flagMapsAsDOM();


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

async function getImageStatsFromFileList(dir, files){

    const data = [];
    const reg = /^(.+)\..+$/i;

    for(let i = 0; i < files.length; i++){

        const f = files[i];

        const result = reg.exec(f);

        if(result === null) continue;//throw new Error(`reg error getImageStatsFromFileList`);

        const stats = await stat(path.join(dir,f));

        

        data.push({
            "name": result[1],
            "size": stats.size,
            "modified": Math.floor(stats.mtimeMs * 0.001)
        });
    }

    return data;
}

export async function mapsCreateImagesTable(bSkipTransaction){

    if(!bSkipTransaction){
        simpleQuery("BEGIN TRANSACTION");
    }

    sqliteDeleteTable("maps_images");

    const fullSizeDir = path.join("public","images", "maps");
    const thumbsDir = path.join("public","images", "maps", "thumbs");

    const [fullSizeFiles, thumbsFiles] = await Promise.all([
        readdir(fullSizeDir),
        readdir(thumbsDir)
    ]);

    const fullSize = await getImageStatsFromFileList(fullSizeDir, fullSizeFiles);
    const thumbs = await getImageStatsFromFileList(thumbsDir, thumbsFiles);

    try{

        simpleQuery(`DELETE FROM nstats_maps_images`);

        const query = `INSERT INTO nstats_maps_images VALUES(NULL,?,?,?,datetime(?, 'unixepoch'))`;

        const fileReg = /^(.+)\..+$/i;

        for(let i = 0; i < fullSize.length; i++){

            const f = fullSize[i];
            const vars = [f.name, 0, f.size, f.modified];

            simpleQuery(query,vars);
        }

        for(let i = 0; i < thumbs.length; i++){

            const f = thumbs[i];

            //const regResult = fileReg.exec(f.name);
            //if(regResult === null) continue;
            const vars = [f.name, 1, f.size, f.modified];

            simpleQuery(query,vars);
        }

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

export function bFullSizeExist(mapImageName){

    const result = simpleQuery(`SELECT COUNT(*) as total_files FROM nstats_maps_images WHERE name=? AND type=0`, [mapImageName]);

    return result[0].total_files > 0;
}

export function bThumbnailExist(mapImageName){

    const result = simpleQuery(`SELECT COUNT(*) as total_files FROM nstats_maps_images WHERE name=? AND type=1`, [mapImageName]);

    return result[0].total_files > 0;
}

/**
 * Update all the image_name columns in nstats_maps
 */
export function mapsSetAllMapImages(bSkipTransaction){

    if(!bSkipTransaction){
        simpleQuery("BEGIN TRANSACTION");
    }

    try{

        const maps = getAllNames(true, true);

        const {fullSize, thumbs} = getAllMapImages();

        for(let i = 0; i < maps.length; i++){

            const m = maps[i];

            const imageName = getMapImageName(m.name);
            const bThumbExist = bThumbnailExist(imageName);
            const bFullExist = bFullSizeExist(imageName);
            let bPartialFullSize = false;
            let bPartialThumb = false;

            
            let fImage = (bFullExist) ? imageName : getPartialNameMatchImage(fullSize, imageName, true);
            let tImage = (bThumbExist) ? imageName : getPartialNameMatchImage(thumbs, imageName, true);

            if(fImage === null){
                fImage = "default";
            }else if(fImage !== imageName){
                bPartialFullSize = true;
            }

            if(tImage === null){
                tImage = "default";
            }else if(tImage !== imageName){
                bPartialThumb = true;
            }

            simpleQuery(`UPDATE nstats_maps SET 
                image_name=?,
                fullsize_image=?,
                thumb_image=?,
                b_found_full=?,
                b_found_thumb=?,
                b_partial_full=?,
                b_partial_thumb=? 
                WHERE id=?`, [imageName, fImage, tImage, bFullExist, bThumbExist, bPartialFullSize, bPartialThumb, m.id]);
        }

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

