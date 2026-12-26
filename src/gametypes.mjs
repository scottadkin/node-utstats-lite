import { simpleQuery, sqlInsertReturnRowId } from "./database.mjs";
import { getKey } from "./generic.mjs";
import { changeMatchGametype, getAllMatchesGametypesPlayersTotalTeams } from "./matches.mjs";
import Message from "./message.mjs";
import { playersRecalculateAllTotals } from "./players.mjs";
import { rankingsRecalculateAll } from "./rankings.mjs";



function bGametypeExist(name){

    const query = `SELECT COUNT(*) as total_gametypes FROM nstats_gametypes WHERE name=?`;

    const result = simpleQuery(query, [name]);

    if(result[0].total_gametypes > 0) return true;

    return false;
}

function createGametype(name){

    const query = `INSERT INTO nstats_gametypes VALUES(NULL,?, 0, 0, 0, 0)`;

    const result = sqlInsertReturnRowId(query, [name]);

    return result;
}


export function gametypeSetBGametype(type, gametypeId, value){

    type = type.toLowerCase();

    if(type !== "ctf" && type !== "dom" && type !== "as" && type !== "mh") throw new Error(`Not a valid type for gametypeSetBGametype`);

    if(value !== true && value !== false) throw new Error(`Not a valid value for gametypeSetBGametype`);

    const query = `UPDATE nstats_gametypes SET b_${type}=? WHERE id=?`;

    return simpleQuery(query, [(value) ? 1 : 0, gametypeId]);
}

function getGametypeId(name){

    const query = `SELECT id FROM nstats_gametypes WHERE name=?`;

    const result = simpleQuery(query, [name]);

    if(result.length > 0) return result[0].id;

    return null;
}

export function updateGametype(name){

    let gametypeId = getGametypeId(name);

    if(gametypeId === null){
        gametypeId = createGametype(name);
    }
    if(gametypeId === null) throw new Error(`There was a problem getting the gametype id`);

    return gametypeId;
    
}

/**
 * 
 * @param {*} ids 
 * @param {*} bSkipAllGametype returned object will skip "0": "All"
 * @returns 
 */
export function getGametypeNames(ids, bSkipAllGametype){

    if(ids.length === 0) return [];
    if(bSkipAllGametype === undefined) bSkipAllGametype = false;

    const query = `SELECT id,name FROM nstats_gametypes WHERE id IN(?)`;

    const result = simpleQuery(query, [ids]);

    const data = {};

    if(!bSkipAllGametype) data["0"] = "All";

    for(let i = 0; i < result.length; i++){

        const r = result[i];
        data[r.id] = r.name;

    }

    return data;
}


export function getAll(){

    const query = `SELECT * FROM nstats_gametypes ORDER BY name ASC`;

    return simpleQuery(query);
}


export function getAllNames(bReturnArray){

    if(bReturnArray === undefined) bReturnArray = false;

    const result = simpleQuery(`SELECT id,name FROM nstats_gametypes ORDER BY name ASC`);

    if(bReturnArray){
        result.unshift({"id": 0, "name": "All"});
        return result;
    }

    const data = {
        "0": "Any"
    };

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        data[r.id] = r.name;
    }

    return data;
}


export function getAllIds(){

    const query = `SELECT id FROM nstats_gametypes`;

    const result = simpleQuery(query);

    return result.map((r) =>{
        return r.id;
    });
}


export function deleteAllPlayerTotals(){

    const query = `DELETE FROM nstats_player_totals`;

    simpleQuery(query);
}


export function getLastPlayedGametype(){

    const query = `SELECT gametype_id FROM nstats_matches ORDER BY date DESC LIMIT 1`;

    const result = simpleQuery(query);

    if(result.length > 0) return result[0].gametype_id;

    return null;
}

function deleteAllGametypes(){

    const query = `DELETE FROM nstats_gametypes`;

    simpleQuery(query);
}

function calcAllTotalsFromMatchesData(){

    const query = `SELECT gametype_id,COUNT(*) as total_matches,SUM(playtime) as playtime,
    MIN(date) as first_match, MAX(date) as last_match FROM nstats_matches GROUP BY gametype_id`;

    const result = simpleQuery(query);

    const updatedIds = [];

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        simpleQuery(`UPDATE nstats_gametypes SET matches=?, playtime=?,first_match=?,last_match=? WHERE id=?`, [
            r.total_matches,
            r.playtime,
            r.first_match,
            r.last_match,
            r.gametype_id
        ]);

        updatedIds.push(r.gametype_id);
    }




    //delete gametypes with 0 matches

    const dQuery = `DELETE FROM nstats_gametypes WHERE id NOT IN(?)`;

    simpleQuery(dQuery, [updatedIds]);
   
}

//only append team sizes if teams have equal amount of players
export function appendTeamsToAllGametypes(){

    const matchData = getAllMatchesGametypesPlayersTotalTeams();

    const uniqueGametypeIds = [...new Set(matchData.map((m) =>{
        return m.gametype_id;
    }))];

    const gametypeNames = getGametypeNames(uniqueGametypeIds);


    //check if gametype already has team size appended
    //const teamSizeReg = /^.+\((\d+?) v (\d+?)\)$/i;

    const teamSizeReg = /^.+\(\d+( v \d+){1,3}\)$/i

   

    const affectedMatchIds = [];

    for(let i = 0; i < matchData.length; i++){

        const m = matchData[i];

        

        if(gametypeNames[m.gametype_id] !== undefined){

            let gName = gametypeNames[m.gametype_id];

            const totalPlayers = m.players;
            const totalTeams = m.total_teams;

            //if doesn't exist create the gametypeId and add it to gametypeNames object
            if(totalTeams > 1 && totalPlayers > 0 && totalPlayers % totalTeams === 0 && !teamSizeReg.test(gName)){

                const perTeam = totalPlayers / totalTeams;

                let name = `${gName} (`;

                for(let x = 0; x < totalTeams; x++){

                    name += `${perTeam}`;
                    if(x < totalTeams - 1) name += ` v `;

                }

                name += ")";

                if(Object.values(gametypeNames).indexOf(name) === -1){

                    const id = createGametype(name);
                    gametypeNames[id] = name;

                    m.newGametypeName = name;
                    m.newGametypeId = id;

                }else{

                    const key = getKey(gametypeNames, name);

                    if(key === null){

                        new Message(`Failed to find gametypeId (appendTeamsToAllGametypes)`,"error");
                        continue;
                    }

                    m.newGametypeName = gametypeNames[key];
                    m.newGametypeId = key;
                }

                changeMatchGametype(m.id, m.newGametypeId);
                affectedMatchIds.push(m.id);
            }   
        }
    }

   // console.log(matchData);
   // console.log(affectedMatchIds);
   // console.log(affectedMatchIds.length);


    //recalcualte all gametype,player totals

    playersRecalculateAllTotals(false);
    //await recalcAllPlayerTotals();
    calcAllTotalsFromMatchesData();
    //recalc gametype totals delete ones with 0 matches played

    ///recalc all rankings
    rankingsRecalculateAll();
    return true;
}


//used for admin tool to display how many games will be effected
export function getSplitByTeamSizeInfo(){

    const matchData = getAllMatchesGametypesPlayersTotalTeams();

    const uniqueGametypeIds = [...new Set(matchData.map((m) =>{
        return m.gametype_id;
    }))];

    const gametypeNames = getGametypeNames(uniqueGametypeIds);

    const justNames = Object.values(gametypeNames);

    let alreadySet = 0;
    let willBeChanged = 0;
    let keepOriginalName = 0;

    const newGametypes = [];
    
   // const reg = /^.+\(\d+( v \d+){1,3}\)$/i
    const reg = /^.+\(\d+?( v \d+){1,3}\)$/i;

    for(let i = 0; i < matchData.length; i++){

        const m = matchData[i];

        const teams = m.total_teams;
        const players = m.players;
        const perTeam = (teams  > 0 && players > 0) ? players / teams : 1;

        if(teams < 2 || players % teams !== 0){
            keepOriginalName++;
            continue;
        }

        
        if(reg.test(gametypeNames[m.gametype_id])){
            //console.log(gametypeNames[m.gametype_id]);
            alreadySet++;
            continue;

        }else{

            let name = `${gametypeNames[m.gametype_id]} (${perTeam}`;
    
            for(let x = 0; x < teams; x++){
    
                if(x < teams - 1) name+= ` v ${perTeam}`;
    
                if(x === teams - 1) name += `)`;
            }

            if(newGametypes.indexOf(name) === -1 && justNames.indexOf(name) === -1){
                newGametypes.push(name);
            }
    

            willBeChanged++;

        }   
    }
    //console.log(`Found: ${matchData.length}, will change ${willBeChanged}, ${alreadySet} already set, and ${keepOriginalName} keep original name.`);


    return {
        "totalMatches": matchData.length,
        "change": willBeChanged,
        "alreadySet": alreadySet,
        "keepName": keepOriginalName,
        "gametypesCreated": newGametypes.length
    };
}



export function getMostPlayedGametypes(limit){

    limit = parseInt(limit);

    const query = `SELECT * FROM nstats_gametypes ORDER BY playtime DESC LIMIT ?`;

    return simpleQuery(query, [limit]);
}

/**
 * 
 * @returns {Promise<Object|Array>} { gametypeId: {id,name,bCTF,bDOM}...
 */

/**
 * 
 * @param {Boolean} bReturnArray 
 * @returns {Promise<Object|Array>}
 */
export function getAllGametypesWithBGametype(bReturnArray){

    const query = `SELECT id,name,b_ctf,b_dom,b_as,b_mh FROM nstats_gametypes ORDER BY name ASC`;

    const result = simpleQuery(query);

    result.unshift({"id": 0, "name": "All"});

    if(bReturnArray) return result;

    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        data[r.id] = {"name": r.name, "bCTF": r.b_ctf, "bDom": r.b_dom}
    }

    return data;
}


/**
 * Flags a gametype as ctf or dom via match data
 * @param {Boolean} bSkipTransaction 
 */
export function gametypesFlagAs(bSkipTransaction){

    if(!bSkipTransaction){
        simpleQuery("BEGIN TRANSACTION");
    }

    try{


        simpleQuery("UPDATE nstats_gametypes SET b_ctf=0,b_dom=0,b_mh=0,b_as=0");

        simpleQuery("UPDATE nstats_gametypes SET b_ctf=1 WHERE id IN(SELECT DISTINCT gametype_id FROM nstats_match_ctf)");
        simpleQuery("UPDATE nstats_gametypes SET b_dom=1 WHERE id IN(SELECT DISTINCT gametype_id FROM nstats_match_dom)");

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