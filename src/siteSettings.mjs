import { bulkInsert, simpleQuery } from "./database.mjs";
import  Message from "./message.mjs";


const DEFAULT_PAGE_SETTINGS = [
    {"category": "Date & Time" ,"type": `timeZone`, "name": "Sitewide Time Zone", "value": "+00:00"},

    {"category": "Matches" ,"type": `perPage`, "name": "Results Per Page", "value": "50"},
    {"category": "Matches" ,"type": `displayMode`, "name": "Default Display Mode", "value": "default"},
    {"category": "Players" ,"type": `perPage`, "name": "Results Per Page", "value": "50"},
    {"category": "Players" ,"type": `playersSortBy`, "name": "Default Sort By", "value": "name"},
    {"category": "Players" ,"type": `order`, "name": "Default Order", "value": "ASC"},
    {"category": "Home" ,"type": `bool`, "name": "Display Welcome Message", "value": "1"},
    {"category": "Home" ,"type": `bool`, "name": "Display Season Info", "value": "1"},
    {"category": "Home" ,"type": `bool`, "name": "Display Social Media", "value": "1"},
    {"category": "Home" ,"type": `bool`, "name": "Display Recent Matches", "value": "1"},
    {"category": "Home" ,"type": `bool`, "name": "Display Most Played Maps", "value": "1"},
    {"category": "Home" ,"type": `bool`, "name": "Display Most Played Gametypes", "value": "1"},
    {"category": "Home" ,"type": `bool`, "name": "Display Servers", "value": "1"},
    {"category": "Home" ,"type": `integer`, "name": "Total Recent Matches", "value": "3"},
    {"category": "Home" ,"type": `integer`, "name": "Total Most Played Maps", "value": "3"},
    {"category": "Home" ,"type": `integer`, "name": "Total Most Played Gametypes", "value": "5"},
    {"category": "Home" ,"type": `integer`, "name": "Total Most Played Servers", "value": "5"},
    {"category": "Home" ,"type": `displayMode`, "name": "Most Played Maps Display Mode", "value": "default"},
    {"category": "Home" ,"type": `displayMode`, "name": "Recent Matches Display Mode", "value": "default"},
    {"category": "Home" ,"type": `bool`, "name": "Display Activity Heatmap", "value": "1"},
    {"category": "Home" ,"type": `bool`, "name": "Display Activity Graph", "value": "1"},
    {"category": "Home" ,"type": `heatmapMode`, "name": "Activity Heatmap Default Mode", "value": "matches"},
    {"category": "Home" ,"type": `bool`, "name": "Display Latest Screenshot", "value": "1"},
    {"category": "Home" ,"type": `bool`, "name": "Display Most Active Players", "value": "1"},
    {"category": "Home" ,"type": `integer`, "name": "Total Most Active Players", "value": "10"},
    {"category": "Branding" ,"type": `string`, "name": "Site Name", "value": "Node UTStats Lite"},
    {"category": "Branding" ,"type": `string`, "name": "Description", "value": "Stats based website made for the UTStats-lite mutator."},
    {"category": "Social Media" ,"type": `string`, "name": "External Site", "value": ""},
    {"category": "Social Media" ,"type": `string`, "name": "Discord Link", "value": ""},
    {"category": "Social Media" ,"type": `string`, "name": "Youtube Link", "value": ""},
    {"category": "Social Media" ,"type": `string`, "name": "Twitch Link", "value": ""},
    {"category": "Welcome Message" ,"type": `string`, "name": "Welcome Title", "value": "Welcome to Node UTStats-lite"},
    {"category": "Welcome Message" ,"type": `longtext`, "name": "Welcome Message", "value": "<p>Welcome to <b>Node UTStats-lite</b>, stats tracking website for our Unreal Tournament servers.</p>"},
    
    {"category": "Map" ,"type": `bool`, "name": "Display Basic Summary", "value": "1"},
    {"category": "Map" ,"type": `bool`, "name": "Display Map Screenshot", "value": "1"},
    {"category": "Map" ,"type": `bool`, "name": "Display Recent Matches", "value": "1"},
    {"category": "Map" ,"type": `bool`, "name": "Display Rankings", "value": "1"},
    {"category": "Map" ,"type": `bool`, "name": "Display Player Top Averages", "value": "1"},
    {"category": "Map" ,"type": `bool`, "name": "Display Player Match Records", "value": "1"},
    {"category": "Map" ,"type": `bool`, "name": "Display Player Totals", "value": "1"},
    {"category": "Map" ,"type": `bool`, "name": "Display Weapon Statistics", "value": "1"},
    {"category": "Map" ,"type": `bool`, "name": "Display Activity Heatmap", "value": "1"},
    {"category": "Map" ,"type": `integer`, "name": "Rankings Activity Range", "value": "180"},
    {"category": "Map" ,"type": `heatmapMode`, "name": "Activity Heatmap Default Mode", "value": "matches"},
    {"category": "Map" ,"type": `bool`, "name": "Display CTF League", "value": "1"},

    {"category": "Maps" ,"type": `displayMode`, "name": "Default Display Mode", "value": "default"},
    {"category": "Maps" ,"type": `perPage`, "name": "Results Per Page", "value": "50"},

    {"category": "Match" ,"type": `bool`, "name": "Display Basic Info", "value": "1"},
    {"category": "Match" ,"type": `bool`, "name": "Display Screenshot", "value": "1"},
    {"category": "Match" ,"type": `bool`, "name": "Display Frags", "value": "1"},
    {"category": "Match" ,"type": `bool`, "name": "Display CTF", "value": "1"},
    {"category": "Match" ,"type": `bool`, "name": "Display CTF Caps", "value": "1"},
    {"category": "Match" ,"type": `bool`, "name": "Display DOM", "value": "1"},
    {"category": "Match" ,"type": `bool`, "name": "Display Weapons", "value": "1"},
    {"category": "Match" ,"type": `bool`, "name": "Display Classic Weapon Stats", "value": "1"},
    {"category": "Match" ,"type": `bool`, "name": "Display Items", "value": "1"},
    {"category": "Match" ,"type": `bool`, "name": "Display Special Events", "value": "1"},
    {"category": "Match" ,"type": `bool`, "name": "Display Kills", "value": "1"},
    {"category": "Match" ,"type": `bool`, "name": "Display Pings", "value": "1"},
    {"category": "Match" ,"type": `bool`, "name": "Display JSON Links", "value": "1"},
    {"category": "Match" ,"type": `bool`, "name": "Display Weapon Damage Stats", "value": "1"},
    {"category": "Match" ,"type": `bool`, "name": "Display Damage Stats", "value": "1"},

    {"category": "Player" ,"type": `bool`, "name": "Display General Summary", "value": "1"},
    {"category": "Player" ,"type": `bool`, "name": "Display CTF", "value": "1"},
    {"category": "Player" ,"type": `bool`, "name": "Display CTF League", "value": "1"},
    {"category": "Player" ,"type": `bool`, "name": "Display Special Events", "value": "1"},
    {"category": "Player" ,"type": `bool`, "name": "Display Weapons", "value": "1"},
    {"category": "Player" ,"type": `bool`, "name": "Display Classic Weapons", "value": "1"},
    {"category": "Player" ,"type": `bool`, "name": "Display Weapon Damage", "value": "1"},
    {"category": "Player" ,"type": `bool`, "name": "Display Damage Summary", "value": "1"},
    {"category": "Player" ,"type": `bool`, "name": "Display Rankings", "value": "1"},
    {"category": "Player" ,"type": `integer`, "name": "Rankings Activity Range", "value": "28"},
    {"category": "Player" ,"type": `bool`, "name": "Display Items", "value": "1"},
    {"category": "Player" ,"type": `bool`, "name": "Display Recent Matches", "value": "1"},
    {"category": "Player" ,"type": `bool`, "name": "Display Activity Heatmap", "value": "1"},
    {"category": "Player" ,"type": `playerHeatmapMode`, "name": "Activity Heatmap Default Mode", "value": "playtime"},

    {"category": "Nav" ,"type": `bool`, "name": "Display Home", "value": "1"},
    {"category": "Nav" ,"type": `bool`, "name": "Display Matches", "value": "1"},
    {"category": "Nav" ,"type": `bool`, "name": "Display Players", "value": "1"},
    {"category": "Nav" ,"type": `bool`, "name": "Display Rankings", "value": "1"},
    {"category": "Nav" ,"type": `bool`, "name": "Display CTF League", "value": "1"},
    {"category": "Nav" ,"type": `bool`, "name": "Display Records", "value": "1"},
    {"category": "Nav" ,"type": `bool`, "name": "Display Maps", "value": "1"},
    {"category": "Nav" ,"type": `bool`, "name": "Display Admin", "value": "1"},
    {"category": "Nav" ,"type": `bool`, "name": "Display Login/Register", "value": "1"},
    {"category": "Nav" ,"type": `bool`, "name": "Display Watchlist", "value": "1"},
    {"category": "Nav" ,"type": `string`, "name": "Discord URL", "value": ""},

    {"category": "Rankings" ,"type": `perPage`, "name": "Results Per Page", "value": "50"},
    {"category": "Rankings" ,"type": `activeIn`, "name": "Default Last Active Limit(Gametypes)", "value": "28"},
    {"category": "Rankings" ,"type": `activeIn`, "name": "Default Last Active Limit(Maps)", "value": "90"},

    {"category": "CTF League" ,"type": `perPage`, "name": "Results Per Page", "value": "50"},
    {"category": "CTF League" ,"type": `ctfLeagueMode`, "name": "Default Mode", "value": "gametypes"},

    {"category": "Records" ,"type": `perPage`, "name": "Results Per Page", "value": "50"},
    {"category": "Records" ,"type": `recordsMode`, "name": "Default Mode", "value": "match"},
    {"category": "Records" ,"type": `recordsType`, "name": "Default Record Type(Matches)", "value": "kills"},
    {"category": "Records" ,"type": `recordsType`, "name": "Default Record Type(Lifetime)", "value": "kills"},
];


export async function getAllSettings(){

    const query = `SELECT * FROM nstats_site_settings`;

    return await simpleQuery(query);
}


async function updateSetting(id, value){

    const query = `UPDATE nstats_site_settings SET setting_value=? WHERE id=?`;

    return await simpleQuery(query, [value, id]);
}

export async function updateSiteSettings(changes){

    if(changes.length === 0) return;

    let passed = 0;
    let failed = 0;

    for(let i = 0; i < changes.length; i++){

        const c = changes[i];
        if(c.value === undefined) continue;

        try{
            const result = await updateSetting(c.id, c.value);
            passed++;
        }catch(err){
            failed++;
            console.trace(err);
        }

    }
    
    return {passed, failed};
}


export async function bSettingExist(category, name){

    const query = `SELECT COUNT(*) as total_rows FROM nstats_site_settings WHERE category=? AND setting_name=?`;

    const result = await simpleQuery(query, [category, name]);

    return result[0].total_rows > 0;
}


export async function insertSetting(category, type, name, value){

    const query = `INSERT INTO nstats_site_settings VALUES(NULL,?,?,?,?)`;

    await simpleQuery(query, [category, type, name, value]);
}


export async function getCategorySettings(category){

    const query = `SELECT setting_name,setting_value,setting_type FROM nstats_site_settings WHERE category=?`;

    const result = await simpleQuery(query, [category]);

    const data = {};

    const displayReg = /^Display .+$/;

    for(let i = 0; i < result.length; i++){

        const r = result[i];

        let currentValue = r.setting_value;

        if(r.setting_type === "bool"){
            currentValue = parseInt(currentValue);
        }else if(r.setting_type === "perPage"){
            currentValue = parseInt(currentValue);
        }

        data[r.setting_name] = currentValue;
    }


    return data;
}


function bValidSetting(cat, name){

    for(let i = 0; i < DEFAULT_PAGE_SETTINGS.length; i++){

        const s = DEFAULT_PAGE_SETTINGS[i];

        if(s.category === cat && s.name === name) return true;
    }

    return false;
}

async function deleteSettingById(id){

    return await simpleQuery(`DELETE FROM nstats_site_settings WHERE id=?`, [id]);
}
/**
 * 
 */
async function deleteDeprecatedSettings(){


    const rawSettings = await getAllSettings();


    for(let i = 0; i < rawSettings.length; i++){

        const s = rawSettings[i];

        if(!bValidSetting(s.category, s.setting_name)){
            new Message(`Found site setting that no longer exists(${s.category}.${s.setting_name}) Deleting`, "note");
            await deleteSettingById(s.id);
        }
    }
}

/**
 * Adds missing page settings and deletes ones that no longer exist.
 */
export async function cleanPageSettings(){
    


    for(let i = 0; i < DEFAULT_PAGE_SETTINGS.length; i++){

        const s = DEFAULT_PAGE_SETTINGS[i];

        if(!await bSettingExist(s.category, s.name)){
            await insertSetting(s.category, s.type, s.name, s.value);
        }
    }

    await deleteDeprecatedSettings();
}

async function deletePageSettings(page){

    const query = `DELETE FROM nstats_site_settings WHERE category=?`;

    await simpleQuery(query, [page]);
}

async function deleteAllPageSettings(){
    const query = `DELETE FROM nstats_site_settings WHERE id>=0`;

    await simpleQuery(query);
}

export async function restorePageSettings(page){

    page = page.toLowerCase();

    const pending = [];

    await deletePageSettings(page);

    for(let i = 0; i < DEFAULT_PAGE_SETTINGS.length; i++){

        const d = DEFAULT_PAGE_SETTINGS[i];

        const currentPage = d.category.toLowerCase();

        if(currentPage !== page) continue;

        pending.push(d);
    }


    for(let i = 0; i < pending.length; i++){

        const p = pending[i];

        await insertSetting(p.category, p.type, p.name, p.value);
    }
}


export async function restoreAllPageSettings(){

    await deleteAllPageSettings();

    const insertVars = [];

    for(let i = 0; i < DEFAULT_PAGE_SETTINGS.length; i++){

        const {category, type, value, name} = DEFAULT_PAGE_SETTINGS[i];

        insertVars.push([
            category, type, name, value
        ]);
    }

    await bulkInsert(`INSERT INTO nstats_site_settings (category, setting_type, setting_name, setting_value) VALUES ?`, insertVars);
}


export async function getSiteWideTimeZone(){

    const query = `SELECT setting_value FROM nstats_site_settings WHERE category='Date & Time' AND setting_name='Sitewide Time Zone'`;

    const result = await simpleQuery(query);

    if(result.length === 0) return null

    return result[0].setting_value;
}