import { PlayerManager } from "./importer/playerManager.mjs";
import { createMatch, setMatchHash } from "./matches.mjs";
import Message from "./message.mjs";
import {Match} from "./importer/match.mjs";
import { Server } from "./importer/server.mjs";
import { Gametype } from "./importer/gametype.mjs";
import { Map } from "./importer/map.mjs";
import { WeaponsManager } from "./importer/weaponsManager.mjs";
import { KillsManager } from "./importer/killsmanager.mjs";
import { scalePlaytime } from "./generic.mjs";
import { CTF } from "./importer/ctf.mjs";
import { Domination } from "./importer/domination.mjs";
import Items from "./importer/items.mjs";
import {calculateRankings} from "./rankings.mjs";
import DamageManager from "./importer/damageManager.mjs";
import ClassicWeaponStats from "./importer/classicWeaponStats.mjs";
import PlayerWeaponDamage from "./importer/playerWeaponDamage.mjs";
import { calculateSeasonStats, createAutomaticSeason, getSeasonByMatchDate } from "./seasons.mjs";
import { addPendingUpdates } from "./importer.mjs";
import { bBatchUpdateLogs } from "../config.mjs";
import { simpleQuery } from "./database.mjs";


export class MatchParser{

    constructor(
        rawData, bIgnoreBots, bIgnoreDuplicates, 
        minPlayers, minPlaytime, bAppendTeamSizes, 
        bAutoAssignHWIDToName, seasonsSettings){

        this.rawData = rawData;
        this.bIgnoreBots = bIgnoreBots;
        this.bIgnoreDuplicates = bIgnoreDuplicates;
        this.minPlayers = minPlayers;
        this.minPlaytime = minPlaytime;
        this.bAppendTeamSizes = bAppendTeamSizes;
        this.bAutoAssignHWIDToName = bAutoAssignHWIDToName;
        this.seasonsSettings = seasonsSettings;
        this.lines = [];

        const lineReg = /^(.+?)$/img;
        this.lines = rawData.match(lineReg);

        this.players = new PlayerManager(bAutoAssignHWIDToName);
        //console.log(`${this.rawData}`);
        this.match = new Match();
        this.server = new Server();
        this.gametype = new Gametype();
        this.map = new Map();
        this.weapons = new WeaponsManager();
        this.kills = new KillsManager();

        this.kills.playerManager = this.players;
        this.ctf = new CTF();
        this.dom = new Domination();
        this.items = new Items();
        this.damageManager = new DamageManager();
        this.classicWeaponStats = new ClassicWeaponStats();

        this.bMapChangeEnd = false;
        this.matchStart = -1;
        this.matchEnd = -1;
        //unscaled timestamps needed to calc domination scores
        this.originalMatchStart = -1;
        this.originalMatchEnd = -1
        this.matchLength = 0;
        this.originalMatchLength = 0;
        this.totalTeams = 0;
        this.teamScores = [0,0,0,0];
        this.soloWinner = 0;
        this.soloWinnerScore = 0;
        this.bLogHaveLiteDamageStats = false;


        //check if utstats-lite log because stat_player behaves differently(merges player stats into one for multiple reconnects) 
        this.bUTStatsLiteLog = false;
        
        
        this.playerWeaponDamage = new PlayerWeaponDamage(this.players, this.weapons);
    }


    async main(){

        //set matchStart, matchEnd, hardcore, skip parsing log in some conditions
        this.preliminaryChecks();
        this.players.createPlayers(this.lines, this.matchStart, this.matchEnd, this.gametype.gameSpeed);
        this.parseLines();
        
        if(this.bMapChangeEnd){
            new Message(`Match end type was map change, skipping log parsing.`,"error");
            throw new Error("MAP CHANGE END");
        }

        if(this.matchStart === -1){
            new Message(`There was no match start event in this log.`, "error");
            throw new Error("NO START");
        }

        if(this.matchEnd === -1){
            new Message(`There was no match end event in this log.`, "error");
            throw new Error("NO END");
        }

        this.matchLength = this.matchEnd - this.matchStart;
        this.originalMatchLength = this.originalMatchEnd - this.originalMatchStart;


        if(this.matchLength < this.minPlaytime){
            new Message(`Match length is shorter than minPlaytime (${this.minPlaytime} seconds).`,"error");
            throw new Error("MIN PLAYTIME");
        }   
      

        this.players.bIgnoreBots = this.bIgnoreBots;


        //await simpleQuery("BEGIN TRANSACTION");

        await this.players.setPlayerMasterIds();

        this.kills.setAllDeaths();
        //append (insta) if game is instagib
        this.gametype.updateName();

        this.ctf.setPlayerStats(this.players, this.kills);
        this.ctf.bAnyCTFEvents(this.players.players);

        if(this.dom.bAnyData){

            await this.dom.setPointIds(this.gametype.gameSpeed, this.gametype);

            this.dom.setPlayerCapStats(
                this.players, 
                this.originalMatchStart, 
                this.originalMatchEnd, 
                this.originalMatchLength, 
                this.gametype.gameSpeed, 
                this.gametype, 
                this.matchRemainingTimeStartTimestamp,
                this.matchEnd,
                this.matchLength
            );
        }
        
        this.kills.setPlayerSpecialEvents(this.players);
        this.items.setPlayerStats(this.players);

        if(this.bLogHaveLiteDamageStats){
            this.damageManager.setPlayerDamage(this.players);
        }

        await this.weapons.setWeaponIds();
       
        if(this.classicWeaponStats.lines.length > 0){          
            this.classicWeaponStats.setPlayerStats(this.weapons, this.players);        
        } 
        
        this.players.setPlayerPingStats();
        this.players.setCountries();
        this.players.matchEnded(this.matchStart, this.matchEnd);

        const totalPlayers = this.players.getTotalUniquePlayers(this.totalTeams);

        if(totalPlayers < this.minPlayers){
            new Message(`Match has less then the minimum players limit (found ${totalPlayers} out of a target of ${this.minPlayers}).`,"error");
            throw new Error("MIN PLAYERS");
        }        
       
        const soloStats = this.players.getSoloWinner(this.totalTeams);

        if(soloStats !== null){
            this.soloWinner = soloStats.id;
            this.soloWinnerScore = soloStats.score;
        }

        await Promise.all([
            this.server.setId(),
            this.gametype.setId(this.totalTeams, totalPlayers, this.bAppendTeamSizes),
            this.map.setId(),
        ]);



        let seasonInfo = await getSeasonByMatchDate(this.match.date);
   


        if(this.seasonsSettings["Automatic Seasons"].value === "true" && seasonInfo === null){
  
            seasonInfo = await createAutomaticSeason(this.match.date, this.seasonsSettings);
        }

        

        if(seasonInfo === null){

            new Message(`No season was found, setting id to 0.`,"note");
            
        }

        const seasonId = seasonInfo?.id ?? 0;
        this.seasonId = seasonId;
        this.seasonInfo = seasonInfo;


        this.matchId = await createMatch(
            this.server.id, 
            this.gametype.id, 
            this.map.id, 
            this.bHardcore,
            this.gametype.bTournamentMode,
            this.gametype.initialGameSpeed,
            this.gametype.gameSpeed,
            this.gametype.bInsta,
            this.match.date, 
            this.matchLength,
            this.matchStart, 
            this.matchEnd,
            this.players.getTotalUniquePlayers(this.totalTeams),
            this.totalTeams,
            this.teamScores[0],
            this.teamScores[1],
            this.teamScores[2],
            this.teamScores[3],
            this.soloWinner,
            this.soloWinnerScore,
            this.gametype.targetScore,
            this.gametype.timeLimit,
            this.gametype.mutators,
            this.match.absoluteTime,
            seasonId
        ); 

        if(this.matchId === null){
            new Message(`Failed to create match id.`,"error")
            return;
        }

        //await simpleQuery("BEGIN TRANSACTION");
        
        //set player to w, d, or l
        this.players.setMatchResult(
            [
                this.teamScores[0],
                this.teamScores[1],
                this.teamScores[2],
                this.teamScores[3]
            ],
            this.soloWinner
        );

        await Promise.all([
            this.players.insertPlayerMatchData(this.matchId, this.match.date, this.gametype.id, this.map.id),
            this.ctf.insertPlayerMatchData(this.players.players, this.matchId, this.gametype.id, this.map.id)
        ]);   

        if(this.dom.bAnyData && !this.dom.bNoFinalScore){

            await Promise.all([
                this.dom.insertPlayerMatchData(this.players.players, this.matchId, this.gametype.id, this.map.id),
                this.dom.insertMatchResult(this.matchId),
                this.dom.saveScoreIntervals(this.matchId),
            ]);   

        }else if(this.dom.bAnyData){

            new Message(`Skipping inserting domination match data, no final score found.`,"warning");
        }
          
        this.kills.setWeaponIds(this.weapons);
        this.kills.setPlayerIds(this.players);
        await this.kills.insertKills(this.matchId);
    
        this.weapons.setPlayerStats(this.kills.kills, this.kills.suicides); 
        await this.weapons.insertPlayerMatchStats(this.matchId, this.gametype.id, this.map.id);  

        
        
        if(!bBatchUpdateLogs){
            await this.weapons.updatePlayerTotals(this.players.players, seasonId);
        }

        
        

        
        //methods themselves checks what bBatchUpdateLogs is set to
        await Promise.all([
            this.players.updatePlayerTotals(seasonId, this.gametype.id, this.map.id),
            this.ctf.updatePlayerTotals(this.players.players, seasonId)
        ]);

        


        await this.ctf.processFlagEvents(this.players, this.kills, this.matchId, this.map.id, this.gametype.id);
    
        
        if(!bBatchUpdateLogs){
            const uniquePlayerIds = this.players.getUniquePlayerIds();
            await calculateRankings(seasonId, this.gametype.id, this.map.id, uniquePlayerIds);
        }



        const hashVars = [this.map.name, 
            this.gametype.name, 
            this.server.name, 
            this.match.date, 
            this.gametype.mutators,
            this.totalTeams,
            this.teamScores[0],
            this.teamScores[1],
            this.teamScores[2],
            this.teamScores[3],
            this.soloWinner,
            this.soloWinnerScore,
            this.gametype.targetScore,
            this.gametype.timeLimit
        ];


        


        await setMatchHash(this.matchId, hashVars.toString());

        if(this.bLogHaveLiteDamageStats){
            await this.damageManager.insertMatchData(this.players.players, this.matchId, this.map.id, this.gametype.id);
            await this.damageManager.updatePlayerTotals(this.players.players, this.gametype.id);
        }

        if(!bBatchUpdateLogs){
            await this.weapons.updateMapTotals(seasonId, this.map.id);
        }
      

        
        if(this.classicWeaponStats.lines.length > 0){
            await this.classicWeaponStats.insertMatchStats(this.matchId, this.map.id, this.gametype.id, this.players.players, this.weapons);

            if(!bBatchUpdateLogs){
                await this.classicWeaponStats.updatePlayerTotals(this.players.players);
            }
        }


        if(this.playerWeaponDamage.bFoundData){

            await this.playerWeaponDamage.insertPlayerMatchData(this.matchId, this.gametype.id, this.map.id);

            const playerWeaponDamagePromises = [this.playerWeaponDamage.updatePlayerTotals(seasonId, this.gametype.id, this.map.id)];

            if(seasonId !== 0){

                playerWeaponDamagePromises.push(

                    this.playerWeaponDamage.updatePlayerTotals(0, this.gametype.id, this.map.id)
                );
            }

            await Promise.all(playerWeaponDamagePromises);
        }
      

        //add option bulk update danmage and other totals like the other stuff

        if(this.ctf.bMatchCTF){
            await this.map.setBCTF();
            await this.gametype.setBCTF();
        }

        if(this.dom.bAnyData){

            await this.map.setBDom();
            await this.gametype.setBDom();
        }


        if(!bBatchUpdateLogs){
            
            await calculateSeasonStats(0);
            if(seasonId !== 0){
                await calculateSeasonStats(seasonId);
            }
    
        }else{
            await addPendingUpdates(this.matchId, seasonId, this.server.id, this.gametype.id, this.map.id, this.ctf.bMatchCTF, this.dom.bAnyData, false, false);
        }


        
       // await simpleQuery("COMMIT");
        
        //this.players.debugListAllPlayers();
    }


    preliminaryChecks(){


        const gameSpeedReg = /\d+\.\d+\tgame\tgamespeed\t(\d+)\s/i;

        const gameSpeedResult = gameSpeedReg.exec(this.rawData);

        if(gameSpeedResult === null) throw new Error(`Failed to find gamespeed`);
        if(gameSpeedResult[1] === "0") throw new Error(`Not a valid gamespeed`);

        this.gametype.gameSpeed = parseInt(gameSpeedResult[1]) / 100;
        this.gametype.initialGameSpeed = this.gametype.gameSpeed;

       

        this.bHardcore = false;
        this.bTurbo = false;

        const reg = /\d+\.\d+\tgame\thardcore\t(.+)\s/i;
        const result = reg.exec(this.rawData);

        const value = result[1].toLowerCase();

        if(value === "true"){
            this.bHardcore = true;
            this.gametype.gameSpeed *= 1.1;
        }

        /*doesnt affect time dilation
        const megaSpeedReg = /\d+\.\d+\tgame\tmegaspeed\t(.+)\s/i;

        const megaResult = megaSpeedReg.exec(this.rawData);
        if(megaResult !== null){
            console.log(megaResult);
        }*/

        const startReg = /(\d+\.\d+)\tgame\trealstart\s/i;
        const startResult = startReg.exec(this.rawData);

        if(startResult === null) return;
        this.matchStart = scalePlaytime(parseFloat(startResult[1]), this.gametype.gameSpeed);
        this.originalMatchStart = parseFloat(startResult[1]);

        const endReg = /(\d+\.\d+)\tgame_end\t(.+?)\s/i
        const endResult = endReg.exec(this.rawData);

        if(endResult === null) return;

        if(endResult[2].toLowerCase() === "mapchange"){

            this.matchStart = -1;
            this.matchEnd = -1;
            this.bMapChangeEnd = true;
            return
        }

        this.matchEnd = scalePlaytime(parseFloat(endResult[1]), this.gametype.gameSpeed);
        this.originalMatchEnd = parseFloat(endResult[1]);



        const countdownStartReg = /(\d+\.\d+)\tgame_start\s/i;


        //the point UT's remaining time starts to countdown
        //we need this for domination score calculation
        this.matchRemainingTimeStartTimestamp = null;

        const countdownResult = countdownStartReg.exec(this.rawData);

        if(countdownResult !== null) this.matchRemainingTimeStartTimestamp = parseFloat(countdownResult[1]);


        //0.00	game	TournamentMode	False
        const tournamentReg = /\d+.\d+\tgame\ttournamentmode\t(.+)\s/i;

        const tournamentResult = tournamentReg.exec(this.rawData);

        this.gametype.bTournamentMode = false;

        if(tournamentResult !== null){
            this.gametype.bTournamentMode = tournamentResult[1].toLowerCase() === "true";
        }
    }


    parseLines(){

        if(this.matchStart === -1) return;
        if(this.matchEnd === -1) return;

        const logStandardReg = /^.+info\tLog_Standard\t(.+)$/i;

        //check if utstats-lite log because stat_player behaves differently(merges player stats into one for multiple reconnects) 

        const timestampReg = /^(\d+?\.\d+?)\t(.+)$/i;
        const playerReg =  /^player\t(.+)$/i;
        const statPlayerReg = /^stat_player\t(.+)$/i;

        const infoReg = /^info\t(.+)$/i;
        const gameReg = /^game\t(.+)$/i;        
        const mapReg = /^map\t(.+)$/i;
        const killReg = /^(kill|teamkill)\t(.+)$/i
        const suicideReg = /^suicide\t(.+)$/i;

        const teamScoreReg = /^teamscore\t(\d+)\t(.+)$/i;
        const headshotReg = /^headshot\t.+$/i;

        const firstBloodReg = /^first_blood\t(\d+)$/i;

        const ctfFlagReg = /^flag_(.+?)\t(.+)$/i;
        const domCapReg = /^controlpoint_capture\t.+$/i;
        const domScoreReg = /^dom_playerscore_update\t(\d+)\t(.+)$/i;
        const domTeamScoreReg = /^dom_score_update\t(\d+)\t(.+)$/i;


        const leagacyNStats2HWIDReg = /^nstats\thwid\t\d+\t.+$/i;
        const macForUTStatsReg = /^nstats\tmac\d\t\d+\t(.+)$/i;

        //const domDebugScore = /^team score id=\t(\d+)\tScore was\t(.+)$/i;

        const itemGetReg = /^item_get\t(.+)$/i;

        const liteReg = /lite/i;

        const classWeaponStatReg = /^weap_.+?\t(.+?)\t(\d+?)\t(.+?)$/i;

        for(let i = 0; i < this.lines.length; i++){
            
            const line = this.lines[i];

            //lazy way to get around fileEncoding info at start of file
            if(logStandardReg.test(line)){
  
                const result = logStandardReg.exec(line);
           
                if(liteReg.test(result[1])){
                    this.bUTStatsLiteLog = true;
                }
                if(result === null) throw new Error(`Failed to get log standard`);
    
            }

            const timestampResult = timestampReg.exec(line);

            if(timestampResult === null) continue;


            const originalTimestamp = parseFloat(timestampResult[1]);

            const rawTimestamp = scalePlaytime(parseFloat(timestampResult[1]), this.gametype.gameSpeed);

            const timestamp = rawTimestamp - this.matchStart;

            const subString = timestampResult[2];

            if(classWeaponStatReg.test(subString)){
                this.classicWeaponStats.addLine(timestamp, subString);
                this.weapons.parseLine(subString);
                continue;
            }
            
            if(playerReg.test(subString) || leagacyNStats2HWIDReg.test(subString) || macForUTStatsReg.test(subString)){

                this.players.parseLine(timestamp, subString);
                continue;
            }

            if(infoReg.test(subString)){

                const result = infoReg.exec(subString);
                
                this.parseMatchInfo(result[1]);
                continue;       
            }


            if(gameReg.test(subString)){

                const result = gameReg.exec(subString);

                this.gametype.parseLine(result[1]);
                continue;
            }

            if(mapReg.test(subString)){

                const result = mapReg.exec(subString);
                this.map.parseLine(result[1]);
                continue;
            }   


            if(statPlayerReg.test(subString)){
                //this.players.statLines.push({"timestamp": timestamp, "line": subString});
                this.players.parseStatLine(timestamp, subString);
                continue;
            }


            //ignore these events before realstart
            if(rawTimestamp < this.matchStart) continue;

            if(headshotReg.test(subString)){

                this.kills.parseHeadshot(timestamp, subString);
                continue;
            }


            if(killReg.test(subString)){

                this.kills.parseLine(timestamp, subString);
                this.weapons.parseLine(subString);
                continue;
            }

            if(suicideReg.test(subString)){
                this.kills.parseSuicide(timestamp, subString);
                this.weapons.parseLine(subString);
                continue;
            }

            if(teamScoreReg.test(subString)){

                this.setTeamScores(teamScoreReg.exec(subString));
                continue;
            } 

    
            if(firstBloodReg.test(subString)){

                const result = firstBloodReg.exec(subString);

                this.kills.setFirstBloodId(result[1]);
                continue;
            }

            if(ctfFlagReg.test(subString)){
                //ignore events in warm up
                this.ctf.parseLine(timestamp, subString);
                continue;
            }

            //always use original timestamps as control point timers don't scale with gamespeed
            if(domCapReg.test(subString)){

                this.dom.parseLine(timestamp, subString, originalTimestamp);
                continue;
            }

            if(domScoreReg.test(subString)){

                this.dom.scoreUpdateTimestamps.add(originalTimestamp);
                
                //console.log(timestamp);
            }

            if(domTeamScoreReg.test(subString)){

                const scoreResult = domTeamScoreReg.exec(subString);

                if(scoreResult === null) continue;



                const tScore = originalTimestamp.toFixed(2);


                if(this.dom.teamScoreTimestamps[tScore] === undefined){
                    this.dom.teamScoreTimestamps[tScore] = [];
                }

                this.dom.teamScoreTimestamps[tScore].push({
                        
                    timestamp,
                    originalTimestamp,
                    "teamId": scoreResult[1],
                    "score": scoreResult[2]
                });
                
                continue;
                
            }


            /*if(domDebugScore.test(subString)){
                const dResult = domDebugScore.exec(subString);
                this.dom.debugScores.push({"timestamp": originalTimestamp, "teamId": parseInt(dResult[1]), "score": parseFloat(dResult[2]), "stringScore": dResult[2]});
                continue;
            }*/

            if(itemGetReg.test(subString)){
                this.items.parseLine(timestamp, subString);
                continue;
            }


            if(this.damageManager.parseString(subString)){
                this.bLogHaveLiteDamageStats = true;
                continue;
            }   


            if(this.playerWeaponDamage.parseLine(subString)){

                continue;

            }
        }

    }


    parseMatchInfo(line){

        if(line === null) return;

        const typeReg = /^(.+?)\t(.*)$/i;

        const result = typeReg.exec(line);

        if(result === null) return;

        const type = result[1].toLowerCase();
        const value = result[2];

        if(type === "absolute_time"){
            this.match.setDate(value);    
        }

        if(type === "server_servername"){
            this.server.name = value;
        }

        

    }


    setTeamScores(regResult){

        if(regResult === null) return;

        const teamId = parseInt(regResult[1]);
        const teamScore = parseInt(regResult[2]);

        if(teamId + 1 > this.totalTeams){
            this.totalTeams = teamId + 1;
        }

        this.teamScores[teamId] = teamScore;
    }

    
}

