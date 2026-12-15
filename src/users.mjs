import { simpleQuery } from "./database.mjs";

export function getAllUsers(){

    const query = `SELECT id,name,activated FROM nstats_users`;

    return simpleQuery(query);
}


function destoryUserSessions(userId){

    const query = `DELETE FROM nstats_sessions WHERE user=?`;

    simpleQuery(query, [userId]);
}

export function adminUpdateUser(id, bActive){

    const query = `UPDATE nstats_users SET activated=? WHERE id=?`;

    simpleQuery(query, [bActive, id]);
    //logout all user sessions
    destoryUserSessions(id);
}

