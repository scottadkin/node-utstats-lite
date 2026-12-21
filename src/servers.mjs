import { simpleQuery, sqlInsertReturnRowId } from "./database.mjs";
import Message from "./message.mjs";
import { seasonsMergeServers, updateUniqueMatchCominationsPlayerCount } from "./seasons.mjs";


function bServerExist(name){

    const query = `SELECT COUNT(*) as total_servers FROM nstats_servers WHERE name=?`;

    const result = simpleQuery(query, [name]);

    if(result[0].total_servers > 0) return true;

    return false;
}


function createServer(name, ip, port){

    const query = `INSERT INTO nstats_servers VALUES(NULL,?,?,?)`;

    const result = sqlInsertReturnRowId(query, [name, ip, port]);

    return result;
}

function getServerId(name){

    const query = `SELECT id FROM nstats_servers WHERE name=?`;

    const result = simpleQuery(query, [name]);

    if(result.length === 0) return null;

    return result[0].id;
}

export function updateServer(name, ip, port){

    let serverId = -1;

    if(!bServerExist(name)){

        new Message(`Server does not exist`,"note");
        serverId = createServer(name, ip, port);

    }else{

        serverId = getServerId(name);
    }

    if(serverId === null) throw new Error("Failed to get server id");

    return serverId;
}


export function getServerNames(ids){

    if(ids.length === 0) return {};

    const query = `SELECT id,name FROM nstats_servers WHERE id IN(?)`;

    const result = simpleQuery(query, [ids]);

    const data = {};

    for(let i = 0; i < result.length; i++){

        const r = result[i];
        data[r.id] = r.name;

    }

    return data;
}

export function getBasicList(){

    const query = `SELECT s.id,s.name,s.port,s.ip,
    uc.first_match,uc.last_match,uc.playtime,uc.matches FROM nstats_servers AS s 
    LEFT JOIN nstats_seasons_unique_match_combinations as uc ON 
    uc.server_id=s.id AND uc.season_id=0 AND uc.gametype_id=0 AND uc.map_id=0
    ORDER by s.name ASC`;

    return simpleQuery(query);
}


export function getAllNames(bReturnArray){

    if(bReturnArray === undefined) bReturnArray = false;

    const query = `SELECT id,name FROM nstats_servers`;

    const result = simpleQuery(query);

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

export function deleteServer(id){

    const query = `DELETE FROM nstats_servers WHERE id=?`;

    return simpleQuery(query, [id]);
}


export function mergeServers(oldId, newId){

    oldId = parseInt(oldId);
    newId = parseInt(newId);

    if(oldId === newId) throw new Error(`You can't merge a server into itself.`);
    if(oldId === 0 || newId === 0) throw new Error(`You have to select two different servers.`);

    const query = `UPDATE nstats_matches SET server_id=? WHERE server_id=?`;


    const result = simpleQuery(query, [newId, oldId]);

    const rowsChanged = result.changedRows;

    seasonsMergeServers(oldId, newId);

    deleteServer(oldId);
    //2.10.0 preview 5
    updateUniqueMatchCominationsPlayerCount(false);
    
    return {rowsChanged}
}

function bNameInUse(newName, ignoreId){

    const query = `SELECT COUNT(*) as total_servers FROM nstats_servers WHERE name=? AND id!=?`;

    const result = simpleQuery(query, [newName, ignoreId]);

    return result[0].total_servers > 0;
}

export function renameServer(targetId, newName){

    if(bNameInUse(newName, targetId)){
        return {"error": "Name already in use by another server"};
    }

    if(newName === ""){
        return {"error": "Name can't be a blank string"};
    }

    if(targetId == 0){
        return {"error": "No server selected to rename"};
    }

    const query = `UPDATE nstats_servers SET name=? WHERE id=?`;

    simpleQuery(query,[newName, targetId]);

    return {"message": "passed"};
}