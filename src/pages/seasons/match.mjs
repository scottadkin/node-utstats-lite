import { getMatchData } from "../../matches.mjs";
import { getMatchData as getClassicStatsData } from "../../classicWeaponStats.mjs";
import { convertTimestamp, plural, toPlaytime } from "../../generic.mjs";
import { getCategorySettings, getSiteWideTimeZone } from "../../siteSettings.mjs";
import { getPageLayout } from "../../pageLayout.mjs";

export async function renderSeasonMatchPage(req, res){

    try{
        
        const matchId = (req.params.id !== undefined) ? req.params.id : null;

        if(matchId === null) throw new Error(`MatchId was not supplied`);

        const timeZone = await getSiteWideTimeZone();
        let desc = `Match Doesn't Exist - Node UTStats Lite`;

        const seasonId = res.locals.season;

        const basicSeasonInfo = res.locals.seasonInfo;
        
        if(basicSeasonInfo === null) throw new Error(`Season doesn't exist.`);

        
        
        const data = await getMatchData(matchId, seasonId);

        if(data.error !== undefined){

            return res.render("error.ejs", {
                "host": req.headers.host, 
                "userSession": req.userSession, 
                timeZone,
                "errorMessage": data.error
            });

        }else{

            if(data.basic.season_id !== seasonId && seasonId !== 0){

                return res.render("error.ejs", {
                    "host": req.headers.host, 
                    "userSession": req.userSession, 
                    timeZone,
                    "errorMessage": `Match was not played in the provided season.<br>
                    You can view the match on this <a href="/season/${data.basic.season_id}/match/${matchId}"><b>link</b></a>.`
                });   
            }
        }

        const b = data.basic;

        let date = b.date;

        const dateString = convertTimestamp(date, true, false, true);
        
        desc = `Match report for ${b.map_name} (${b.gametype_name}), ${dateString}, ${b.players} ${plural(b.players, "player")}, match length ${toPlaytime(b.playtime)}, server ${b.server_name}.`;

        const [classicWeaponStats, brandingSettings, pageSettings, pageLayout] = await Promise.all([
            getClassicStatsData(matchId), 
            getCategorySettings("Branding"), 
            getCategorySettings("Match"), 
            getPageLayout("Match")
        ]);


        res.render('match.ejs', {
            "title": `${b.map_name} - ${dateString} Match Report - ${brandingSettings?.["Site Name"] ?? "Node UTStats Lite"}`,
            "host": req.headers.host,
            "meta": {
                "description": desc,
                "image": `matchshot/${b.id}`
            },
            "userSession": req.userSession,
            data,	
            classicWeaponStats,
            pageSettings,
            pageLayout,
            timeZone,
            "seasonInfo": basicSeasonInfo,
            "bSeasonPage": true,
            "seasonId": (res.locals.season != 0) ? data.basic.season_id : 0

        });

    }catch(err){
        res.send(err.toString());
    }

}