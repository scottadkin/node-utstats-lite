import { DatabaseSync } from 'node:sqlite';
import { rename } from "node:fs/promises";
import { access } from 'node:fs/promises';
import path from 'node:path';
import Message from './message.mjs';


let database = new DatabaseSync("./data/main.db");
database.exec("PRAGMA jounral_mode = WAL;");
database.exec("PRAGMA busy_timeout = 15000;");


export async function testChangeDatabase(newFileURL){

    try{

        database.close();

        await rename("./data/main.db", "./data/main.old");
        await rename(newFileURL, `./data/main.db`);

        database = new DatabaseSync("./data/main.db");
        database.exec("PRAGMA jounral_mode = WAL;");
        database.exec("PRAGMA busy_timeout = 15000;");

    }catch(err){
        console.trace(err);
    }
}

export async function closeDatabase(){

    database.close();
}

export async function createNewDatabase(){

    database = new DatabaseSync("./data/main.db");
    database.exec("PRAGMA jounral_mode = WAL;");
    database.exec("PRAGMA busy_timeout = 15000;");
}

function sqlitePlaceholderArray(values){

    let string = ``;

    for(let i = 0; i < values.length; i++){

        string += `?`;
        if(i < values.length - 1) string += `,`;
    }

    return string;
}


function sqliteConvertDates(vars){

    return vars.map((v) =>{

        if(typeof v !== "object") return v;

        if(v instanceof Date){
            return v.toISOString();
        }else{
            return v;
        }
    });
}


function createSqlLiteQuery(originalQuery, originalVars){

    const finalVars = [];

    const qms = /\?/ig;

    let query = ``;
    const vars = [];

    let prev = 0;

    for(let i = 0; i < originalVars.length; i++){

        const result = qms.exec(originalQuery);

        if(result === null){

            const part = originalQuery.slice(prev + 1);
            query += part;

            vars.push(originalVars[i]);

        }else{

            const part = originalQuery.slice(prev, result.index);

            if(Array.isArray(originalVars[i])){

                query += `${part}${sqlitePlaceholderArray(originalVars[i])}`;
                vars.push(...originalVars[i]);

            }else{
                
                query += `${part}?`;
                vars.push(originalVars[i]);

            }

            prev = result.index + 1;
        }
    }

    if(prev != originalQuery.length){
        query += originalQuery.slice(prev);
    }


    const cleanVars = sqliteConvertDates(vars);

    return {query, "vars": cleanVars};


}

export function simpleQuery(query, vars){

    try{
        if(query === undefined) throw new Error("No query specified.");


        if(vars === undefined){

            const prepare = database.prepare(query);

            return prepare.all();         
        }

        if(!Array.isArray(vars)){

            const prepare = database.prepare(query);

            return prepare.all(vars);
        }

        const sqliteQuery = createSqlLiteQuery(query, vars);
            
        const prepare = database.prepare(sqliteQuery.query);
        return prepare.all(...sqliteQuery.vars);
    }catch(err){

        //new Message(`SQLITE error: ${err.toString()}`,"error");
        throw new Error(err);
    }

}



export function sqlInsertReturnRowId(query, vars){

    const sqliteQuery = createSqlLiteQuery(query, vars);

    const prepare = database.prepare(sqliteQuery.query);
    const result = prepare.run(...sqliteQuery.vars);

    return result.lastInsertRowid;

}


function sqliteBulkInsert(query, vars){

    //dont need to do transaction with this approch unless millions of values?

    //SQLITE MAX VARS LIMIT of 32766 per query
    const MAX_SQLITE_VARS = 32000;

    let partIndex = 0;
    const queryParts = [
        {"placeholders": "", "vars": []}
    ];

    let currentVarCount = 0;

    const varsPerRow = vars[0].length;


    for(let i = 0; i < vars.length; i++){

        const v = vars[i];
        let subPlaceholders = ``;

        currentVarCount += varsPerRow;

        for(let x = 0; x < v.length; x++){

            subPlaceholders += `?`;

            if(x < v.length - 1){
                subPlaceholders += `,`
            }
        }

        queryParts[partIndex].placeholders += `(${subPlaceholders})`;
        queryParts[partIndex].vars.push(...vars[i]);


        if(currentVarCount + varsPerRow >= MAX_SQLITE_VARS){

            queryParts[partIndex].placeholders += ``;
            partIndex++;
            currentVarCount = 0;
            queryParts.push({"placeholders": "", "vars": []});
            //dont need comma as new part started
            continue;
        }else{

            if(i < vars.length - 1){
                queryParts[partIndex].placeholders += `,`;
            }
        }
    }

    const qM = query.indexOf("?");

    if(qM === -1) throw new Error(`No values ? found bulkInsert`);

    for(let i = 0; i < queryParts.length; i++){

        const currentQuery = query.replace("?", queryParts[i].placeholders);

        const prepare = database.prepare(currentQuery);

        prepare.run(...sqliteConvertDates(queryParts[i].vars));
    }
}

export function bulkInsert(query, vars, maxPerInsert){

    if(vars.length === 0) return;
    if(maxPerInsert === undefined) maxPerInsert = 100000;

    return sqliteBulkInsert(query, vars);

}

export function testBulkInsert(query, vars){

    if(!Array.isArray(vars)) throw new Error(`vars must be an array`);

    if(vars.length === 0) return;

    const prepare = database.prepare(query);

    for(let i = 0; i < vars.length; i++){

        const v = vars[i];
        if(!Array.isArray(v)) throw new Error(`Every element in vars must be an array`);

        prepare.run(...v);
    }

}


function sqliteArrayInsertOnDuplicateUpdate(tableName, columns, vars, conflict){

    //SQLITE MAX VARS LIMIT of 32766 per query
    const MAX_SQLITE_VARS = 32000;

    const varsPerRow = columns.length;
    const totalVars = vars.length * columns.length;

    let conflictString = ``;

    for(let i = 0; i < columns.length; i++){

        conflictString += `${columns[i]}=excluded.${columns[i]}`;

        if(i < columns.length - 1){
            conflictString += `, `;
        }
    }

    let partIndex = 0;

    const queryParts = [
        {
            "placeholderString": ``,
            "vars": []
        }
    ];

    const placeholderString = `(${sqlitePlaceholderArray(columns)})`;

    let currentVarCount = 0;

    for(let i = 0; i < vars.length; i++){

        currentVarCount+=columns.length;

        queryParts[partIndex].placeholderString += placeholderString;
        queryParts[partIndex].vars.push(...vars[i]);

        //if next row goes over var limit create new query part to prevent that
        if(currentVarCount + varsPerRow >= MAX_SQLITE_VARS){

            //don't want to create an empty query part
            if(i === vars.length - 1){
                break;
            }
            partIndex++;
            queryParts.push({"placeholderString": ``, "vars": []});
            currentVarCount = 0;
            //skip adding comma, not needed if splitting into multiple queries
            continue;
        }

        if(i < vars.length - 1) queryParts[partIndex].placeholderString += `, `;
    }
    
    
    for(let i = 0; i < queryParts.length; i++){

        const q = queryParts[i];

        const query = `INSERT INTO ${tableName}(${columns.toString()}) VALUES ${q.placeholderString}
        ON CONFLICT(${conflict.toString()}) DO UPDATE SET ${conflictString}`;

        const prepare = database.prepare(query);
    
        prepare.run(...sqliteConvertDates(q.vars));
    

    }
}

export function sqlInsertOnDuplicateUpdate(tableName, columns, vars, conflict){

    if(conflict.length === 0) throw new Error(`OnDuplicateUpdate needs a conflict key`);

    if(vars.length === 0) return;

    if(Array.isArray(vars[0])){

        return sqliteArrayInsertOnDuplicateUpdate(tableName, columns, vars, conflict);
    }
  
    let placeholderString = `(${sqlitePlaceholderArray(columns)})`;
    
    let query = `INSERT INTO ${tableName}(${columns.toString()}) VALUES ${placeholderString}
    ON CONFLICT(${conflict.toString()}) DO UPDATE SET `;

    for(let i = 0; i < columns.length; i++){

        query += `${columns[i]}=excluded.${columns[i]}`;

        if(i < columns.length - 1){
            query += `, `;
        }
    }

    const prepare = database.prepare(query);

    prepare.run(...sqliteConvertDates(vars));

}


export function getColumnNames(tableName){

    const query = `PRAGMA table_info(${tableName})`;

    const result = simpleQuery(query);

    return result.map((r) => { return r.name });

}


export function getConnectedDatabases(){

    const query = `PRAGMA database_list`;

    const result = simpleQuery(query);

    return result;
}

export async function bDatabaseConnected(databaseName){

    const connected = getConnectedDatabases();

    for(let i = 0; i < connected.length; i++){

        const {name} = connected[i];

        if(name === databaseName) return true;
    }

    return false;
}

export async function bDatabaseFileExist(fileName){

    try{

        const fileUrl = path.join("data", `${fileName}.db`);
     
        const result = await access(`.\\${fileUrl}`);
     
        if(result === undefined) return true;

    }catch(err){

        console.trace(err);

        if(err.code !== "ENOENT") console.trace(err);
        return false;
    }
}

export async function createDatabase(databaseName){


    const fileUrl = path.join("data", `${databaseName}.db`);

    const realFileName = `.\\${fileUrl}`;

    if(await bDatabaseFileExist(databaseName)){
         if(result === undefined) throw new Error(`Database already exists`);
    }


    const db = new DatabaseSync(realFileName);
    db.exec("PRAGMA jounral_mode = WAL;");
    db.exec("PRAGMA busy_timeout = 15000;");

    db.close();

}


export async function attachDatabase(fileName){

    if(!await bDatabaseConnected(fileName)){
        database.exec(`ATTACH DATABASE '.\\data\\${fileName}.db' as '${fileName}'`);
        console.log("ok");
    }else{
        console.log(`already connected`);
    }
}


export async function changeActiveDatabase(toRemove, toReplace){

    database.exec(`DETACH ACTIVE DATABASE ${toRemove}`);
    return await attachDatabase(toReplace);
}


export async function detachDatabase(fileName){

    
    new Message(`Attempting to detach database ${fileName}`,"note");
    return database.exec(`DETACH DATABASE ${fileName}`);
}


/**
 * UPDATE table_name SET (col1,col2) VALUES (?,?)
 * @param {*} query 
 * @param {*} vars 
 */
export async function bulkUpdate(query, vars, bUseTransaction){


    try{

        if(bUseTransaction){

            database.exec("BEGIN TRANSACTION");
        }

        if(!Array.isArray(vars)) throw new Error(`vars must be an array`);
        const update = database.prepare(query);


        for(let i = 0; i < vars.length; i++){

            update.run(...vars[i]);
        }

        if(bUseTransaction){
            database.exec("COMMIT");
        }

    }catch(err){

        if(bUseTransaction){
            database.exec("ROLLBACK");
        }
    }

    

}

/**
 * Deletes all data in table and resets autoincrement id
 * @param {*} tableName 
 */
export function sqliteDeleteTable(tableName){

    simpleQuery(`DELETE FROM nstats_${tableName}`);
    simpleQuery(`DELETE FROM SQLITE_SEQUENCE WHERE name='nstats_${tableName}'`);
}

export function sqliteGetTableColumns(table){

    return simpleQuery(`PRAGMA table_info(${table})`); 
}

export function sqliteGetTableColumnsNames(table){

    const result = simpleQuery(`PRAGMA table_info(${table})`);

    return result.map((r) =>{
        return r.name;
    });
}


export function sqliteBTableExists(table){

    const query = `SELECT name FROM sqlite_master WHERE type='table' and name=?`;

    const result = simpleQuery(query, [table]);

    return result.length > 0;

}


export function sqliteGetTableForeignKeys(table){

    const query = `PRAGMA foreign_key_list(${table})`;

    return simpleQuery(query);
}


export function sqliteBTableHaveColumn(tableName, columnName){

    const result = simpleQuery(`SELECT COUNT(*) as matches FROM pragma_table_info(?) WHERE name=?`, [tableName, columnName]);

    return result[0].matches > 0;
}

export function sqliteGetAllTableNamesWithColumnName(targetName){


    const result = simpleQuery(`SELECT name FROM pragma_table_list WHERE type='table' AND name LIKE 'nstats_%'`);

    const names = result.map((r) => r.name);

    const found = [];

    for(let i = 0; i < names.length; i++){

        if(sqliteBTableHaveColumn(names[i], targetName)){
            found.push(names[i]);
        }
    }

    return found;

}


export function sqliteGetAllTablesAndColumnsNames(){

    const tablesResult = simpleQuery(`SELECT * FROM pragma_table_list WHERE type='table' AND name LIKE 'nstats_%' ORDER BY name ASC`);

    const tables = [];

    for(let i = 0; i < tablesResult.length; i++){

        const t = tablesResult[i];

        if(t.schema !== "main") continue;

        tables.push({
            "name": t.name,
            "totalColumns": t.ncol,
            "bStrict": t.strict === 1,
            "columns": sqliteGetTableColumns(t.name)
        });
    }

    return tables;
}