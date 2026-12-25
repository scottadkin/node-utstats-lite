import { convertTimestamp, toPlaytime } from "../generic.mjs";
import { getMatchData, getRecentMatches } from "../matches.mjs";
import { getPageLayout } from "../pageLayout.mjs";
import { getMostActivePlayers } from "../players.mjs";
import { getSeasonBasicObjectStats, getSeasonDateStats, getSeasonTotalObjects } from "../seasons.mjs";
import { getCategorySettings, getSiteWideTimeZone } from "../siteSettings.mjs";
import { weaponsGetSeasonTotals } from "../weapons.mjs";


export async function renderSeasonPage(req, res){

    const [brandingSettings, timeZone, socialSettings, welcomeMessageSettings, pageSettings, pageLayout] =[
        getCategorySettings("Branding"), 
        getSiteWideTimeZone(),
        getCategorySettings("Social Media"),
        getCategorySettings("Welcome Message"),
        getCategorySettings("Home"),
        getPageLayout("Home")

    ];

    const basicSeasonInfo = res.locals.seasonInfo;
    const seasonObjectTotals = getSeasonTotalObjects(basicSeasonInfo.id);

    const datesData = (pageSettings["Display Activity Graph"] === 1) ? getSeasonDateStats(basicSeasonInfo.id) : [];

    const siteName = brandingSettings?.["Site Name"] ?? "Node UTStats Lite";

    let title = siteName;

    if(basicSeasonInfo.id !== 0){
        title = `${basicSeasonInfo.name} - ${siteName}`;
    }
    
    let description = "";

    if(basicSeasonInfo.id !== 0){
        description = `${basicSeasonInfo.name} season started ${convertTimestamp(basicSeasonInfo.start_date, true, true)}`;
        description += ` and ended ${convertTimestamp(basicSeasonInfo.end_date, true, true)}.`;
        
    }else{

        description = `Welcome to ${siteName}, view stats for matches played on our Unreal Tournament servers.`;
    }
    description += ` ${basicSeasonInfo.total_matches} matches have been played with a total of ${basicSeasonInfo.total_players} players,`;
    description += ` and a total playtime of ${toPlaytime(basicSeasonInfo.total_playtime)}.`;

    const seasonId = res.locals.season;


    const maxMaps = pageSettings["Total Most Played Maps"];
    const maxGametypes = pageSettings["Total Most Played Gametypes"];
    const maxPlayers = pageSettings["Total Most Active Players"];
    const maxServers = pageSettings["Total Most Played Servers"]
    const perPage = pageSettings["Total Recent Matches"];
    
    const objectStats = await getSeasonBasicObjectStats(seasonId, maxServers, maxGametypes, maxMaps);

    let mostActivePlayers = [];
    
    if(pageSettings["Display Most Active Players"] === 1){
        mostActivePlayers = getMostActivePlayers(maxPlayers, seasonId);
    }


    const recentMatches = await getRecentMatches(1, perPage, 0, 0, 0, true, seasonId);

    let screenshotData = null;
    
    if(pageSettings["Display Latest Screenshot"] === 1 && recentMatches.total > 0){
        screenshotData = await getMatchData(recentMatches.data[0].id, recentMatches.data[0].season_id);
    }

    let weaponTotals = [];

    if(pageSettings["Display Weapon Totals"] === 1){
        weaponTotals = weaponsGetSeasonTotals(seasonId);
    }

    const message = req.query?.message ?? "";


    res.render("season.ejs",{
        req,
            "host": req.headers.host,
            timeZone,
            title,
            "meta": {description, "image": "images/maps/default.jpg"},
            "userSession": req.userSession,
            basicSeasonInfo,
            objectStats,
            seasonId,
            welcomeMessageSettings,
            socialSettings,
            pageSettings,
            pageLayout,
            recentMatches,
            mostActivePlayers,
            screenshotData,
            message,
            datesData,
            weaponTotals,
            seasonObjectTotals
        });
}