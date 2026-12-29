import { getSessionInfo } from "../authentication.mjs";
import { getAllFTPSettings, addFTPServer, editFTPServer, deleteFTPServer } from "../ftp.mjs";
import { updateLogsFolderSettings } from "../logsfoldersettings.mjs";
import { getAllMaps, getAllMapImages, getAllNames as getAllMapNames, getMapThumbnailSettings, saveThumbnailSettings, mapsCreateImagesTable, mapsSetAllMapImages} from "../maps.mjs";
import { getMapImageName, stripFileExtension } from "../generic.mjs";
import { Jimp } from "jimp";
import { writeFile, rm } from 'node:fs/promises';
import { mapScreenshotQuality } from "../../config.mjs";
import { getAllSettings as getAllSiteSettings, restoreAllPageSettings, restorePageSettings, updateSiteSettings } from "../siteSettings.mjs";
import { getAllPagesLayout, restoreAllPageLayouts, restoreDefaultPageLayout, savePageLayoutChanges } from "../pageLayout.mjs";
import { getAllSettings as getAllRankingSettings, updateRankingSettings, rankingsRecalculateAll} from "../rankings.mjs";
import { 
    adminGetInstallHistory,
    clearAllDataTables/*, createArchivedBackup, createDatabaseBackup*/, 
    createSQLiteBackup, getAllBackupsInfo, /*getAllDatabaseTableInfo, */
    getSQLiteBackups, getSQLiteStats, /*restoreDatabase*/ 
    restoreFromSQLiteBackup 
} from "../admin.mjs";
import { adminGetAllCTFLeagueSettings, adminUpdateCTFLeagueSettings, getLeagueSiteSettings, ctfLeagueRefreshAllLeagueTables } from "../ctfLeague.mjs";
import { VALID_PLAYER_LIFETIME_TYPES, VALID_PLAYER_MATCH_TYPES } from "../validRecordTypes.mjs";
import { getAllNames as getAllGametypeNames} from "../gametypes.mjs";
import { 
    getAllNames as getAllServerNames, 
    mergeServers, 
    getBasicList as getBasicServerList, 
    renameServer  
} from "../servers.mjs";
import { getRecentMatches, deleteMatch, getAllDuplicateMatches, deleteAllDuplicateMatches } from "../matches.mjs";
import { loadAllJSONSettings, saveJSONAPIChanges } from "../json.mjs";
import { adminDeleteForceNameByBoth, adminDeleteForceNameOnMacAddresses, adminDeleteForceNameToHWID, adminForceNameOnBoth, adminForceNameOnHWID, adminForceNameOnMacAddresses, adminGetAllForceHWIDToNames, adminGetAllForceMacToNames, adminGetAllForceNamesByHWIDAndMac, adminGetAllIps, adminGetAllPlayerSettings, adminGetForceNamesData, adminGetFullPlayerHistoryByHWIDMACS, adminGetNameOverrideHistory, adminGetPlayerHistoryById, adminGetPlayerProfile, adminRenameForceHWIDToName, getAllNames, playersRecalculateAllTotals, renamePlayerByMatchHistory, updatePlayerSettings } from "../players.mjs";
import { weaponsRecalculateAllPlayerTotals} from "../weapons.mjs";
import { createSeason, deleteSeason, editSeason, getAllSeasonIds, getAllSeasons, getSeasonsSettings, recalculateSeason, saveSeasonsSettings, SEASON_TIMEFRAME_OPTIONS, seasonsDeleteAllCreateAuto, updateUniqueMatchCominationsPlayerCount } from "../seasons.mjs";
import { ctfRecalculateAllPlayerTotals } from "../ctf.mjs";
import { getRejectedLogsInfo } from "../logs.mjs";
import { simpleQuery } from "../database.mjs";




export default class AdminJSONManager{

    constructor(req, res, sessionStore){

        this.mode = req?.body?.mode ?? "";
        //if(this.mode === null) throw new Error(`No mode specified`);
        this.mode = this.mode.toLowerCase();

        this.req = req;
        this.body = req?.body ?? null;
        this.res = res;
        this.sessionStore = sessionStore;

    }

    async checkSession(){

        this.userSession = await getSessionInfo(this.res, this.req, this.sessionStore);

        //this.userSession = null;

        if(this.userSession === null) throw new Error("Access Denied");
    }


    async createArchivedBackup(){

        throw new Error("No longer exists");

        /*await createArchivedBackup((fileName) =>{

            return this.res.json({"fileName": fileName});
        });*/
       
    }

    async init(){

        console.log(this.mode);
        console.log(this.body);
        try{

            this.userSession = await getSessionInfo(this.res, this.req, this.sessionStore);

            //this.userSession = null;

            if(this.userSession === null) throw new Error("Access Denied");


            if(this.mode === "load-importer-list"){

                return this.res.json(getAllFTPSettings());

            }else if(this.mode === "add-ftp-server"){

                if(this.body.settings === undefined) throw new Error(`No settings supplied`);
                const insertId = addFTPServer(this.body.settings);
              
                return this.res.json({insertId});

            }else if(this.mode === "edit-ftp-server"){

                if(this.body.settings === undefined) throw new Error(`No settings supplied`);
                editFTPServer(this.body.settings);

                return this.res.json({"message": "passed"});

            }else if(this.mode === "delete-ftp-server"){

                if(this.body.serverId === undefined) throw new Error(`No server was selected to delete`);
                deleteFTPServer(this.body.serverId);
                return this.res.json({"message": "passed"});

            }else if(this.mode === "edit-logs-folder-settings"){

                if(this.body.settings === undefined) throw new Error(`No settings supplied`);
                updateLogsFolderSettings(this.body.settings);
                return this.res.json({"message": "passed"});

            }else if(this.mode === "load-maps"){

                const mapList = getAllMaps();

                const thumbnailSettings = getMapThumbnailSettings();

                const mapImages = getAllMapImages();


                return this.res.json({mapList, mapImages, thumbnailSettings});

            }else if(this.mode === "upload-map-sshot"){
                
                let fileInfo = null;

                for(let i = 0; i < this.req.files.length; i++){

                    const f = this.req.files[i];

                    if(f.fieldname === "map-sshot"){
                        fileInfo = f;
                        break;
                    }
                }

                if(fileInfo === null) throw new Error(`Map screenshot not found.`);

                let mapName = this.req.body?.["map-name"] ?? null;
                if(mapName === null) throw new Error(`No map name found`);

                const uploadedName = await this.uploadMapScreenshot(fileInfo, mapName);
                await mapsCreateImagesTable(false);
                mapsSetAllMapImages(false);
                return this.res.json({"message": "uploaded", "fileName": uploadedName});

            }else if(this.mode === "create-map-thumbnail"){
                
            
                await this.createMapThumbnail(this.req.body.targetFile);
                await mapsCreateImagesTable(false);
                mapsSetAllMapImages(false);
                return this.res.json({"message": "done"});
                
            }else if(this.mode === "save-thumb-settings"){
                
                const settings = this.req.body?.settings ?? null;

                if(settings === null) throw new Error("No settings supplied");

                saveThumbnailSettings(settings);

                return this.res.json({"message": "passed"});

            }else if(this.mode === "refresh-map-images-table"){
                
                await mapsCreateImagesTable(false);
                mapsSetAllMapImages(false);

                return this.res.json({"message": "passed"});

            }else if(this.mode === "get-all-page-settings"){

                const settings = getAllSiteSettings();
                const layouts = getAllPagesLayout();
                const validRecordTypes = {"matches": VALID_PLAYER_MATCH_TYPES, "lifetime": VALID_PLAYER_LIFETIME_TYPES};

                return this.res.json({"pageSettings": settings, "pageLayouts": layouts, validRecordTypes});

            }else if(this.mode === "save-site-setting-changes"){

                const changes = this.req.body?.changes ?? null;

                if(changes === null) throw new Error(`You have not provided an array of changes`);

                const {passed, failed} = updateSiteSettings(changes);
                const [lPassed, lFailed] = savePageLayoutChanges(changes);

                return this.res.json({
                    "passed": passed + lPassed, 
                    "failed": failed + lFailed
                });

            }else if(this.mode === "load-ranking-settings"){

                const settings = getAllRankingSettings();

                return this.res.json({settings});

            }else if(this.mode === "save-ranking-changes"){

                const changes = this.req.body?.changes ?? null;

                if(changes === null) throw new Error(`You have not provided an array of changes`);

                const result = updateRankingSettings(changes);

                return this.res.json(result);

            }else if(this.mode === "recalculate-all-rankings"){

                rankingsRecalculateAll();

                return this.res.json({"message": "passed"});

            }else if(this.mode === "clear-database-tables"){

                clearAllDataTables();

                return this.res.json({"message": "passed"});

            }else if(this.mode === "load-ctf-league-settings"){

                return this.res.json({"settings": adminGetAllCTFLeagueSettings()});

            }else if(this.mode === "save-ctf-league-settings"){

                const changes = this.req.body?.changes ?? null;

                if(changes === null) throw new Error(`No changes supplied`);
                
                adminUpdateCTFLeagueSettings(changes);

                return this.res.json({"message": "passed"});

            }else if(this.mode === "get-all-matches-names"){

                const servers = getAllServerNames(true);
                const gametypes = getAllGametypeNames(true);
                const maps = getAllMapNames(true);

                return this.res.json({servers, gametypes, maps});

            }else if(this.mode === "search-matches"){

                const server = this.req.body?.server ?? 0;
                const gametype = this.req.body?.gametype ?? 0;
                const map = this.req.body?.map ?? 0;
                const page = this.req.body?.page ?? 1;
                const perPage = this.req.body?.perPage ?? 25;

                return this.res.json(await getRecentMatches(page, perPage, server, gametype, map));
                //getRecentMatches(page, perPage, server, gametype, map)

            }else if(this.mode === "delete-match"){

                let id = this.req.body?.id ?? null;

                if(id === null) throw new Error(`You must provide a match id to delete a match.`);
                id = parseInt(id);
                if(id !== id) throw new Error(`Match id must be an integer`);

                deleteMatch(id, true);

                return this.res.json({"message": "passed", "id": id});

            }else if(this.mode === "get-duplicate-matches"){

                return this.res.json(getAllDuplicateMatches());

            }else if(this.mode === "delete-all-match-duplicates"){

                const result = deleteAllDuplicateMatches();

                return this.res.json({"message": "passed"});

            }else if(this.mode === "load-servers"){

                
                return this.res.json({"servers": getBasicServerList()});

            }else if(this.mode === "merge-servers"){

                if(this.req.body.oldServer === undefined || this.req.body.newServer === undefined){
                    throw new Error("OldServer or NewServer was undefined");
                }

                const oldServer = this.req.body.oldServer;
                const newServer = this.req.body.newServer;

                return this.res.json(mergeServers(oldServer, newServer));

            }else if(this.mode === "rename-server"){

                if(this.req.body.id === undefined || this.req.body.newName === undefined){

                    throw new Error("You must specify a target server and a new name.");
                }

                return this.res.json(renameServer(this.req.body.id, this.req.body.newName));

            }else if(this.mode === "load-json-settings"){

                return this.res.json(loadAllJSONSettings());

            }else if(this.mode === "save-json-api-settings"){

                return this.res.json(saveJSONAPIChanges(this.req.body.changes));

            }else if(this.mode === "load-database-backup-data"){


                const [backupStats, tableStats] = await Promise.all([
                    getAllBackupsInfo(), getAllDatabaseTableInfo()
                ]);

                return this.res.json({backupStats, tableStats});

            }else if(this.mode === "create-database-backup"){

                return this.res.json(await createDatabaseBackup());

            }else if(this.mode === "create-archived-database-backup"){

                return this.createArchivedBackup();

            }else if(this.mode === "restore-database"){

                throw new Error("No longer exists");
                /*if(this.req.body.targetBackup === undefined){
                    throw new Error(`No target backup found`);
                }

                const result = await restoreDatabase(this.req.body.targetBackup);

                return this.res.json(result);*/

            }else if(this.mode === "load-sqlite-stats"){

                const result = await getSQLiteStats();
                const backups = await getSQLiteBackups();

                return this.res.json({"sqliteStats": result, backups});

            }else if(this.mode === "create-sqlite-backup"){

                const result = await createSQLiteBackup();

                return this.res.json(result);

            }else if(this.mode === "restore-from-sqlite-backup"){

                if(this.req.body.backup === undefined) throw new Error("No backup selected");

                await restoreFromSQLiteBackup(this.req.body.backup);

                return this.res.json({"message": "passed"});

            }else if(this.mode === "load-admin-force-names-data"){

                const usage = adminGetForceNamesData();
                const hwidToNames = adminGetAllForceHWIDToNames();
                const macToNames = adminGetAllForceMacToNames();
                const bothToNames = adminGetAllForceNamesByHWIDAndMac();
                const renameHistory = adminGetNameOverrideHistory();
                

  
                return this.res.json({usage, hwidToNames, macToNames, bothToNames, renameHistory});

            }else if(this.mode === "load-admin-player-names"){

                const usage = adminGetForceNamesData();
                const hwidToNames = adminGetAllForceHWIDToNames();
                const macToNames = adminGetAllForceMacToNames();
                const bothToNames = adminGetAllForceNamesByHWIDAndMac();
                const playerNames = getAllNames();
                const ips = adminGetAllIps();

                const uniqueMACs = new Set();

                for(let i = 0; i < usage.length; i++){

                    const {mac1, mac2} = usage[i];

                    if(mac1 !== "") uniqueMACs.add(mac1);
                    if(mac2 !== "") uniqueMACs.add(mac2);
                }

                return this.res.json({
                    usage, hwidToNames, macToNames, 
                    bothToNames, playerNames, ips,
                    "uniqueMACs": [...uniqueMACs]
                });
                
            }else if(this.mode === "preview-force-name"){
                
                const hwid = this.req.body.hwid ?? null;
                const mac = this.req.body.mac ?? null;
                const ip = this.req.body.ip ?? null;

                if(hwid === null || mac === null || ip === null){
                    throw new Error(`hwid, mac, and ip can't be undefined`);
                }


                const data = adminGetFullPlayerHistoryByHWIDMACS(hwid, mac, ip);

                return this.res.json(data);

            }else if(this.mode === "force-hwid-to-use-name"){


                const result = adminForceNameOnHWID(this.req.body.hwid, this.req.body.name);
           
                return this.res.json({"message": "passed", "rowId": result});
                
            }else if(this.mode === "delete-force-hwid-to-name"){

                adminDeleteForceNameToHWID(this.req.body.hwid);
                return this.res.json({"message": "passed"});

            }else if(this.mode === "rename-force-hwid-to-name"){
                
                adminRenameForceHWIDToName(this.req.body.hwid, this.req.body.name);
                return this.res.json({"message": "passed"});
                
            }else if(this.mode === "save-force-name-by-mac-addresses"){

                adminForceNameOnMacAddresses(this.req.body.mac1, this.req.body.mac2, this.req.body.name);

                return this.res.json({"message": "passed"});


            }else if(this.mode === "delete-force-mac-to-name"){

                adminDeleteForceNameOnMacAddresses(this.req.body.mac1, this.req.body.mac2);

                return this.res.json({"message": "passed"});
            
            }else if(this.mode === "force-name-by-both"){

                adminForceNameOnBoth(this.req.body.name, this.req.body.hwid, this.req.body.mac1, this.req.body.mac2);
                return this.res.json({"message": "passed"});

            }else if(this.mode === "delete-force-name-by-both"){

                adminDeleteForceNameByBoth(this.req.body.hwid, this.req.body.mac1, this.req.body.mac2);
                return this.res.json({"message": "passed"});

            }else if(this.mode === "load-player-settings"){

                const settings = adminGetAllPlayerSettings();
                return this.res.json({settings});

            }else if(this.mode === "save-player-settings"){

                const changes = this.req.body.changes ?? null;

                if(!Array.isArray(changes)){
                    throw new Error("Changes must be an array of setting changes.");
                }

                updatePlayerSettings(changes);

                return this.res.json({"message": "passed"});

            }else if(this.mode === "recalculate-player-weapon-totals"){

                weaponsRecalculateAllPlayerTotals();

                return this.res.json({"message": "passed"});

            }else if(this.mode === "restore-page-settings"){

                const page = this.req.body.page;
                const type = this.req.body.type;

                if(page === undefined || type === undefined){
                    throw new Error(`Both page and type must be defined`);
                }

                if(type === "layout"){

                    restoreDefaultPageLayout(page, true);

                }else if(type === "components"){

                    restorePageSettings(page);

                }else if(type === "both"){

                    restoreDefaultPageLayout(page, true);
                    restorePageSettings(page);
                }


                return this.res.json({"message": "passed"});

            }else if(this.mode === "restore-all-page-components"){

                restoreAllPageSettings();

                return this.res.json({"message": "passed"});

            }else if(this.mode === "restore-all-page-layouts"){

                restoreAllPageLayouts();

                return this.res.json({"message": "passed"});

            }else if(this.mode === "restore-all-page-settings"){

                restoreAllPageSettings();
                return this.res.json({"message": "passed"});

            }else if(this.mode === "load-seasons-settings"){
                
                const data = getSeasonsSettings();

                return this.res.json({data, "timeFrames": SEASON_TIMEFRAME_OPTIONS});
                
            }else if(this.mode === "save-seasons-settings"){
                
                if(this.req.body.changes === undefined) throw new Error("Missing changes array");
                saveSeasonsSettings(this.req.body.changes);

                return this.res.json({"message": "passed"});
                
            }else if(this.mode === "load-seasons"){

                const data = getAllSeasons();

                return this.res.json({data});

            }else if(this.mode === "create-season"){

                const name = this.req.body.name ?? null;
                const startDate = this.req.body.startDate ?? null;
                const endDate = this.req.body.endDate ?? null;

                if(name === null) throw new Error(`Name is undefined`);
                if(startDate === null || endDate === null) throw new Error(`Start or End Date is undefined`);
   

                const result = createSeason(name, startDate, endDate);

                return this.res.json(result);

            }else if(this.mode === "edit-season"){

                const id = this.req.body.season ?? null;
                if(id === null) throw new Error(`no season selected to edit`);

                const name = this.req.body.name ?? null;
                if(name === null) throw new Error(`Name is undefined`);

                const startDate = this.req.body.startDate ?? null;
                const endDate = this.req.body.endDate ?? null;
                 
                if(startDate === null || endDate === null) throw new Error(`Start or End Date is undefined`);
          
                const result = editSeason(id, name, startDate, endDate);

                return this.res.json(result);

            }else if(this.mode === "delete-season"){

                const id = this.req.body.season ?? null;
                if(id === null) throw new Error(`no season selected to edit`);

                const result = deleteSeason(id);

                return this.res.json(result);

            }else if(this.mode === "recalculate-season"){

                const id = this.req.body.season ?? null;
                if(id === null) throw new Error(`no season selected to recalculate`);

                const season = (this.req.body.season !== undefined) ? parseInt(this.req.body.season) : NaN;

                if(season !== season) throw new Error(`Season must be a valid integer`);
                if(season === -1) throw new Error(`You have not selected a season`);
                
                try{
                    simpleQuery("BEGIN TRANSACTION");
                    recalculateSeason(season);
                    //2.10.0 preview 5
                    updateUniqueMatchCominationsPlayerCount(true);
                    simpleQuery("COMMIT");
   
                }catch(err){
                    simpleQuery("ROLLBACK");
                    console.trace(err);
                    throw new Error(err);
                }

                

                return this.res.json({"message": "passed"});

            }else if(this.mode === "delete-all-seasons-create-auto-seasons"){
                
                
                seasonsDeleteAllCreateAuto();

                return this.res.json({"message": "passed"});
            }else if(this.mode === "recalculate-ctf-league-tables"){

                ctfLeagueRefreshAllLeagueTables();
                
                return this.res.json({"message": "passed"});
                
            }else if(this.mode === "recalculate-players-totals"){

                playersRecalculateAllTotals(false);
                ctfRecalculateAllPlayerTotals();

                return this.res.json({"message": "passed"});

            }else if(this.mode === "rename-player-by-history"){

                const rowIds = this.req.body.rowIds;

                if(rowIds === undefined) throw new Error(`rowIds missing`);
                if(rowIds.length === 0) throw new Error(`No rowIds selected`);


                const name = this.req.body.name;

                if(name === undefined || name === "") throw new Error(`Name is undefined or blank`);

                const bCreatePlayer = this.req.body.bCreatePlayer;

                if(bCreatePlayer === undefined) throw new Error(`bCreatePlayer argument is missing`);

                const renameType = this.req.body.renameType;

                if(renameType === undefined) throw new Error(`renameType is argument is missing`);

                renamePlayerByMatchHistory(name, rowIds, bCreatePlayer, renameType, false);


                return this.res.json({"message": "passed"});


            }else if(this.mode === "load-rejected-logs"){

                const data = getRejectedLogsInfo();

                return this.res.json({data});

            }else if(this.mode === "load-player-profile"){

                const data = adminGetPlayerProfile(this.req.body.id);

                return this.res.json({data});

            }else if(this.mode === "load-player-profile-history"){

                const data = adminGetPlayerHistoryById(this.req.body.id);

                return this.res.json(data);

            }else if(this.mode === "install-history"){

                const data = adminGetInstallHistory();

                return this.res.json(data);
            }



            

            this.res.json({"error": "Unknown Request"});

        }catch(err){
            console.trace(err);
            this.res.json({"error": err.message ?? "Error Message Not Found"});
        }
    }

    /**
     * 
     * @param {*} fileInfo multer fileInfo
     */
    async uploadMapScreenshot(fileInfo, name){

        const validMimes = [
            "image/png", 
            "image/x-ms-bmp", 
            "image/bmp", 
            "image/gif",
            "image/jpeg",
            "image/tiff"
        ];

        if(validMimes.indexOf(fileInfo.mimetype) === -1){
            throw new Error(`Filetype must be one of the following: ${validMimes}`);
        }


        const tmpFile = await Jimp.read(fileInfo.path);

        const imageBuffer = await tmpFile.getBuffer("image/jpeg", { "quality": mapScreenshotQuality });

        await writeFile(`./public/images/maps/${name}.jpg`, imageBuffer);
        await rm(fileInfo.path);

        await this.createMapThumbnail(`${name}`);

        return `${name}.jpg`;
        //await fart.write("./uploads/test.jpg", "image/jpeg");
    }


    async createMapThumbnail(file){

        if(file === undefined){
            throw new Error("Missing File");
        }

        if(file.length === 0){
            throw new Error("Filename is an empty string.");
        }

        const settings = getMapThumbnailSettings();



        const inputDir = `./public/images/maps/`;
        const outputDir = `./public/images/maps/thumbs/`;

        const image = await Jimp.read(`${inputDir}${file}.jpg`);


        await image.resize({"w": parseInt(settings.width.value), "h": parseInt(settings.height.value)});

        const buffer = await image.getBuffer("image/jpeg", {"quality": parseInt(settings.quality.value)});

        await writeFile(`${outputDir}${file}.jpg`, buffer);
 
    }
}