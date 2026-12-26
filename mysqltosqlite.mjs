import Message from "./src/message.mjs";
import { readdir, readFile, mkdir, writeFile, copyFile, access, constants, rename, rm } from "node:fs/promises";
import mysql from "mysql2/promise";
import { createBackupDirName } from "./src/generic.mjs";
import { toMYSQLDateTime } from "./src/generic.mjs";
import { PLAYER_TOTAL_COLUMNS_270_UPDATE, PLAYER_TOTAL_CTF_COLUMNS_270_UPDATE, PLAYER_TOTAL_WEAPONS_COLUMNS_260, PLAYER_TOTAL_WEAPONS_COLUMNS_270, sqliteInstall } from "./src/sqliteInstall.mjs";
import { closeDatabase, createNewDatabase, bulkInsert, simpleQuery } from "./src/database.mjs";
import { mysqlInstall } from "./src/mysqlInstall.mjs";
import { weaponsRecalculateAllPlayerTotals, weaponsRecalculateAllMapTotals } from "./src/weapons.mjs";
import { cleanDefaultPageLayouts } from "./src/pageLayout.mjs";
import { cleanPageSettings } from "./src/siteSettings.mjs";
import { calculateAllPlayerTotals } from "./src/players.mjs";
import { recalculateAllPlayerTotals270 } from "./src/ctf.mjs";

new Message(`MYSQL To SQLite Database Tool`,"note");

const mysqlSettings = {
    "host": "localhost",
    "port": 3306,
    "user": "root",
    "password": "",
    "database": "node_utstats_lite",
    "connectionLimit": 10
};

const pool = mysql.createPool({
    "host": mysqlSettings.host,
    "user": mysqlSettings.user,
    "password": mysqlSettings.password,
    "database": mysqlSettings.database,
    "connectionLimit": mysqlSettings.connectionLimit ?? 10
});


const PLAYER_TOTAL_CTF_COLUMNS_270_UPDATE = [
    "avg_flag_taken",
    "avg_flag_pickup",
    "avg_flag_drop",
    "avg_flag_assist",
    "avg_flag_cover",
    "avg_flag_seal",
    "avg_flag_cap",
    "avg_flag_kill",
    "avg_flag_return",
    "avg_flag_return_base",
    "avg_flag_return_mid",
    "avg_flag_return_enemy_base",
    "avg_flag_return_save",
    "playtime",
    "epm_flag_taken",
    "epm_flag_pickup",
    "epm_flag_drop",
    "epm_flag_assist",
    "epm_flag_cover",
    "epm_flag_seal",
    "epm_flag_cap",
    "epm_flag_kill",
    "epm_flag_return",
    "epm_flag_return_base",
    "epm_flag_return_mid",
    "epm_flag_return_enemy_base",
    "epm_flag_return_save",
];

const PLAYER_TOTAL_COLUMNS_270_UPDATE = [
        "dom_caps",
        "avg_score",
        "avg_frags",
        "avg_kills",
        "avg_deaths",
        "avg_suicides",
        "avg_team_kills",
        "avg_spree_1",
        "avg_spree_2",
        "avg_spree_3",
        "avg_spree_4",
        "avg_spree_5",
        "avg_spree_best",
        "avg_multi_1",
        "avg_multi_2",
        "avg_multi_3",
        "avg_multi_4",
        "avg_multi_best",
        "avg_headshots",
        "avg_item_amp",
        "avg_item_belt",
        "avg_item_boots",
        "avg_item_body",
        "avg_item_pads",
        "avg_item_invis",
        "avg_item_shp",
        "avg_dom_caps",
        "epm_score",
        "epm_frags",
        "epm_kills",
        "epm_deaths",
        "epm_suicides",
        "epm_team_kills",
        "epm_spree_1",
        "epm_spree_2",
        "epm_spree_3",
        "epm_spree_4",
        "epm_spree_5",
        "epm_multi_1",
        "epm_multi_2",
        "epm_multi_3",
        "epm_multi_4",
        "epm_headshots",
        "epm_item_amp",
        "epm_item_belt",
        "epm_item_boots",
        "epm_item_body",
        "epm_item_pads",
        "epm_item_invis",
        "epm_item_shp",
        "epm_dom_caps"
    ]

async function mysqlGetColumnsAsArray(tableName, bPrefixTableName){

    if(bPrefixTableName === undefined) bPrefixTableName = false;

    const query = `SHOW COLUMNS FROM ${tableName}`;

    const [results] = await pool.query(query);

    return results.map((r) =>{

        if(bPrefixTableName){
            return `${tableName}.${r.Field}`;
        }else{
            return r.Field;
        }
    });

}

async function getFullTable(tableName){


    const columns = await mysqlGetColumnsAsArray(tableName);

    const query = `SELECT * FROM ${tableName}`;

    const [results] = await pool.query(query);

    const dateColumns = ["first", "last", "first_match", "last_match", "date", "match_date", "last_active"];

    const rows = results.map((r) =>{

        const current = [];
        for(const [key, value] of Object.entries(r)){
            //console.log(key, value);

            if(dateColumns.indexOf(key) !== -1){

                if(typeof value === "object" && value instanceof Date){
   
                    current.push(toMYSQLDateTime(value));
                }else{
                    current.push(value);
                }
            }else{
                current.push(value);
            }

            //console.log(key === "last_active" typeof value);
        }
        return Object.values(current);
    });


    return {rows, columns}
}


async function getAllTableNames(){

    const query = `SELECT table_name FROM information_schema.tables WHERE table_schema='${mysqlSettings.database}'`;

    const [results, fields] = await pool.query(query);

    return results.map((r) =>{
        return r.TABLE_NAME;
    });
}

async function createDatabaseBackup(overrideName){

    let backupDirName = "";

    if(overrideName !== undefined){
        backupDirName = overrideName;
    }else{
        backupDirName = createBackupDirName();
    }

    const tables = await getAllTableNames();

    const dir = `./backups/${backupDirName}`;

    await mkdir(dir);

    for(let i = 0; i < tables.length; i++){

        const t = tables[i];

        const data = await getFullTable(t);

        new Message(`Creating backup of table ${t} as ${dir}/${t}.json`,"note");
        await writeFile(`${dir}/${t}.json`, JSON.stringify(data));
    }

    new Message(`Creating backup of salt.mjs`, "note");
    await copyFile("./salt.mjs", `${dir}/salt.mjs`);


    return {"folder": dir};
}


//Don't want to accidently mix backups or leave deleted tables data in the folder
async function deleteOldRestoreJSONFiles(){

    const dir = `./restore-from/`;

    const files = await readdir(dir);

    const reg = /^.+?\.json$/i;

    for(let i = 0; i < files.length; i++){

        const f = files[i];

        if(!reg.test(f)) continue;

        await rm(`${dir}${f}`);
    }

}

async function truncateTable(tableName){

    const query = `TRUNCATE ${tableName}`;

    return await pool.query(query);
}

//older version didn't have unique constraint so there can be duplicates
//we only care about the most recent download info
function fixLogsDownloadDuplicates(data){

    const usedNames = new Set();

    const newData = [];

    for(let i = data.length - 1; i >= 0; i--){

        if(usedNames.has(data[i].file_name)){
            continue;
        }

        usedNames.add(data[i].file_name);
        newData.unshift(data[i]);
    }

    return newData;
}


const MYSQL_DATE_COLUMN_NAMES = [
    "created", "expires", "first", "last",
    "date", "first_match", "last_match", "match_date",
    "last_active", "date_added"
];

function convertMYSQLDateTimeToDate(columns, rows){

    //2026-01-13 10:27:27

    const targetIndexes = [];

    for(let i = 0; i < columns.length; i++){

        const c = columns[i];

        const index = MYSQL_DATE_COLUMN_NAMES.indexOf(c);

        if(index === -1) continue;
        targetIndexes.push(i);

    }

    if(targetIndexes.length === 0) return;


    for(let i = 0; i < rows.length; i++){

        const row = rows[i];

        for(let x = 0; x < targetIndexes.length; x++){
            row[targetIndexes[x]] = new Date(row[targetIndexes[x]]);
        }

    }
}


async function restoreTable(tableName, fileName){

    new Message(`Attempting to restore ${tableName} from ${fileName}`,"note");

    const buffer = await readFile(fileName);
    const {columns, rows} = JSON.parse(buffer);

    


    if(tableName === "nstats_player_totals"){

        //missing 2.7.0 columns
        if(columns[columns.length - 1] === "item_shp"){

            const newColumns = PLAYER_TOTAL_COLUMNS_270_UPDATE;

            columns.push(...newColumns);
            

            for(let i = 0; i < rows.length; i++){

                rows[i].push(...newColumns.map(() =>{ return 0;}));
            }

        }

    }else if(tableName === "nstats_player_totals_ctf"){

        //missing 2.7.0
        if(columns[columns.length - 1] === "max_flag_return_save"){

            columns.push(...PLAYER_TOTAL_CTF_COLUMNS_270_UPDATE);

            for(let i = 0; i < rows.length; i++){

                rows[i].push(...PLAYER_TOTAL_CTF_COLUMNS_270_UPDATE.map(() =>{ return 0}));
            }
        }

    }else if(tableName === "nstats_player_totals_weapons"){

        //missing 2.6.0
        if(columns[columns.length - 1] === "eff"){

            columns.push(...PLAYER_TOTAL_WEAPONS_COLUMNS_260);

            for(let i = 0; i < rows.length; i++){

                rows[i].push(...PLAYER_TOTAL_WEAPONS_COLUMNS_260.map(() => { return 0}));
            }
        }

        //missing 2.7.0
        if(columns[columns.length - 1] === "max_team_kills"){

            columns.push(...PLAYER_TOTAL_WEAPONS_COLUMNS_270);

            for(let i = 0; i < rows.length; i++){

                rows[i].push(...PLAYER_TOTAL_WEAPONS_COLUMNS_270.map(() => { return 0}));
            }
        }

    }else if(tableName === "nstats_matches"){

        //missing for 2.7.0
        if(columns[columns.length - 1] === "hash"){

            columns.push("absolute_time");

            for(let i = 0; i < rows.length; i++){

                rows[i].push("1999.11.22.01.01.01.000.0");
            }
        }
        
    }

    const query = `INSERT INTO ${tableName} (${columns.toString()}) VALUES ?`;

    convertMYSQLDateTimeToDate(columns, rows);


    if(tableName === "nstats_logs_downloads"){
        await bulkInsert(query, fixLogsDownloadDuplicates(rows));
    }else{

        await bulkInsert(query, rows);
    }

    new Message(`Inserted ${rows.length} rows of data into table ${tableName}`,"pass");

    return rows.length;

}


async function restoreCTFLeagueTable(fileName){

    const buffer = await readFile(fileName);
    const {columns, rows} = JSON.parse(buffer);

    console.log(rows);
    process.exit();
}

async function restoreDatabase(backupTarget){

    try{

        const backupDir = `./backups/`;
        const restoreDir = `./restore-from/`;

        const targetFile = `${backupDir}${backupTarget}`;


        const jsonReg = /^(.+?)\.json$/i;

        let jsonFiles = [];

        await deleteOldRestoreJSONFiles();

      
        const buFolder = await readdir(targetFile);

        for(let i = 0; i < buFolder.length; i++){

            const f = buFolder[i];

            if(jsonReg.test(f)){
    
                await copyFile(`${targetFile}/${f}`, `${restoreDir}${f}`);
                new Message(`Copied ${targetFile}/${f} to ${restoreDir}${f}`,"pass");

            }else{

                new Message(`Skipping file ${f}`,"note");
            }
        }
        

        const files = await readdir(restoreDir);

        let rowsInserted = [];

        for(let i = 0; i < files.length; i++){

            const f = files[i];

            const jResult = jsonReg.exec(f);

            if(jResult === null) continue;
            
            //new Message(`Truncate table ${jResult[1]}.`,"note");
           // await truncateTable(jResult[1]);


  
            //deleted in 2.7.0
            if(jResult[1] === "nstats_player_map_minute_averages") continue;

            const totalRows = await restoreTable(jResult[1], `${restoreDir}${f}`);

            rowsInserted.push({"table": jResult[1], "rows": totalRows});
            
        }

        return rowsInserted;

    }catch(err){
        console.trace(err);
        new Message(`Failed to restore.`,"error");
        process.exit();
        return err.toString();
    }
   
}


async function bSQLiteFileAlreadyExists(){
    

    let test = await access("./data/main.db", constants.F_OK);

    return test === undefined;
}


async function backupSQLiteExistingFile(backupName){

    try{


        closeDatabase();


        if(await bSQLiteFileAlreadyExists()){
            
            new Message(`SQLite Database file already in data directory, moving existing file to backups folder.`,"note");

            await rename("./data/main.db", `./backups/sqlite/${backupName}.db`);
        }

        createNewDatabase();


    }catch(err){

        

        if(err.code !== "ENOENT"){
            throw new Error(err);
            
        }
  
    }
}


//lazy...
function deleteSQLiteInstallSettings(){

    const tables = [
        "nstats_ctf_league_settings", 
        "nstats_json_api", 
        "nstats_logs_folder",
        "nstats_page_layout",
        "nstats_ranking_settings",
        "nstats_site_settings",
    ];

    for(let i = 0; i < tables.length; i++){

        const t = tables[i];

        simpleQuery(`DELETE FROM ${t} WHERE id>=0`);
        new Message(`Deleted sqliteInstall settings for table: ${t}`,"pass");
    }
}

async function init(){


    try{

        await pool.query(`SELECT id FROM nstats_users LIMIT 1`);

    }catch(err){

        const reg = /unknown database/i;

        if(reg.test(err.sqlMessage)){
            new Message(`MYSQL database "${mysqlSettings.database}" doesn't exist.`,"error");
            process.exit();
        }
        
        console.trace(err);
        process.exit();
    }


    await mysqlInstall(mysqlSettings);

    const backupName = createBackupDirName();

    try{

        const test = await createDatabaseBackup(backupName);

    }catch(err){
        
        console.trace(err);
        process.exit();
    }


    await backupSQLiteExistingFile(backupName);
    

    await sqliteInstall(true);

    //2.7.0 delete settings before inserting old ones
    deleteSQLiteInstallSettings();

    await restoreDatabase(backupName);
    new Message("Attempting to set all map weapon totals", "note");
    weaponsRecalculateAllMapTotals();
    new Message("Attempting to set all player map weapon totals", "note");
    weaponsRecalculateAllPlayerTotals();

    //2.7.0
    await calculateAllPlayerTotals();
    await recalculateAllPlayerTotals270();


    await cleanDefaultPageLayouts();
    await cleanPageSettings();

    new Message(`MYSQL To SQlite transfer complete.`,"progress");
    process.exit();
}

await init();

