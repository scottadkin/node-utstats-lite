import { simpleQuery } from "./database.mjs";

export function getRejectedLogsInfo(){

    const query = `SELECT * FROM nstats_logs_rejected ORDER BY id DESC`;

    return simpleQuery(query);
}