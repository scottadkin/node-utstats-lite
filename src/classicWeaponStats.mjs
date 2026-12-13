import { bulkInsert, simpleQuery } from "./database.mjs";
import { getAllSeasonIds } from "./seasons.mjs";

export async function bulkInsertMatchStats(matchId, mapId, gametypeId, players, weaponsManager){

    const insertVars = [];

    for(let i = 0; i < players.length; i++){

        const p = players[i];
        if(p.playtime === 0) continue;

        for(const [weaponId, s] of Object.entries(p.classicWeaponStats)){

            const altStats = weaponsManager.getPlayerWeaponStats(p.masterId, weaponId);

            let kills = 0;
            let deaths = 0;

            if(altStats.kills !== undefined){
                kills = altStats.kills;
            }

            if(altStats.deaths !== undefined){
                deaths = altStats.deaths;
            }

            insertVars.push([
                matchId, gametypeId, mapId, p.masterId, weaponId, kills, deaths, s.shots, s.hits, s.accuracy, s.damage
            ]);
        }
    }

    const query = `INSERT INTO nstats_classic_weapon_match_stats (match_id,gametype_id,map_id,player_id,weapon_id,kills,deaths,shots,hits,accuracy,damage) VALUES ?`;

    await bulkInsert(query, insertVars);
}


export async function getMatchData(matchId){

    const query = `SELECT player_id,weapon_id,kills,deaths,shots,hits,accuracy,damage FROM nstats_classic_weapon_match_stats WHERE match_id=?`;

    return await simpleQuery(query, [matchId]);
}


function createTotalsUnionQuery(bGroupSeasons, bGroupGametypes, bGroupMaps){

    const totalMatches = `SUM(total_matches)`;
    const minutes = `SUM(playtime) / 60`;

    const kills = `SUM(kills) * 1.0`;
    const deaths = `SUM(deaths) * 1.0`;
    const shots = `SUM(shots) * 1.0`;
    const hits = `SUM(hits) * 1.0`;
    const damage = `SUM(damage) * 1.0`;
    const accuracy = `COALESCE(${hits} / NULLIF(${shots},0) * 100,0)`;

    let groupBy = ``;

    if(bGroupSeasons){
        groupBy += `,season_id`;
    }

    if(bGroupGametypes){
        groupBy += `,gametype_id`;
    }

    if(bGroupMaps){
        groupBy += `,map_id`;
    }

    return `
        SELECT 
        NULL as id,
        ${(bGroupSeasons) ? "season_id" : "0 as season_id"},
        ${(bGroupGametypes) ? "gametype_id" : "0 as gametype_id"},
        ${(bGroupMaps) ? "map_id" : "0 as map_id"},
        player_id,
        weapon_id,
        ${totalMatches} as total_matches,
        SUM(playtime) as playtime,
        SUM(kills) as kills,
        MAX(max_kills) as max_kills,
        ${kills} / ${totalMatches} as avg_kills,
        COALESCE(${kills} / NULLIF(${minutes}, 0),0) as epm_kills,
        SUM(deaths) as deaths,
        MAX(max_deaths) as max_deaths,
        ${deaths} / ${totalMatches} as avg_deaths,
        COALESCE(${deaths} / NULLIF(${minutes}, 0),0) as epm_deaths,
        SUM(shots) as shots,
        MAX(max_shots) as max_shots,
        ${shots} / ${totalMatches} as avg_shots,
        COALESCE(${shots} / NULLIF(${minutes}, 0),0) as epm_shots,
        SUM(hits) as hits,
        MAX(max_hits) as max_hits,
        ${hits} / ${totalMatches} as avg_hits,
        COALESCE(${hits} / NULLIF(${minutes}, 0),0) as epm_hits,
        ${accuracy} as accuracy,
        SUM(damage) as damage,
        MAX(max_damage) as max_damage,
        ${damage} / ${totalMatches} as avg_damage,
        COALESCE(${damage} / NULLIF(${minutes}, 0),0) as epm_damage
        FROM pt GROUP BY player_id,weapon_id${groupBy}
    `;
}

export async function classicWeaponStatsDeleteAllTotals(){

    await simpleQuery(`DELETE FROM nstats_classic_player_totals_weapon_stats`);
}

function createTotalsQuery(playerIds){

    let where = ``;

    if(playerIds !== null){
        where += `WHERE mws.player_id IN (?)`;
    }


    return `SELECT
    COUNT(*) as total_matches,
    SUM(p.time_on_server) as playtime,
    m.season_id,
    mws.gametype_id,
    mws.map_id,
    mws.player_id,
    mws.weapon_id,
    SUM(mws.kills) as kills,
    MAX(mws.kills) as max_kills,
    SUM(mws.deaths) as deaths,
    MAX(mws.deaths) as max_deaths,
    SUM(mws.shots) as shots,
    MAX(mws.shots) as max_shots,
    SUM(mws.hits) as hits,
    MAX(mws.hits) as max_hits,
    SUM(mws.damage) as damage,
    MAX(mws.damage) as max_damage 
    FROM nstats_classic_weapon_match_stats as mws
    INNER JOIN nstats_matches AS m ON m.id = mws.match_id
    INNER JOIN nstats_match_players as p ON p.player_id=mws.player_id AND p.match_id=mws.match_id
    ${where}
    GROUP BY mws.player_id,m.season_id,mws.gametype_id,mws.map_id,mws.weapon_id`

}

export async function classicWeaponStatsRecalculateAll(){

    await classicWeaponStatsDeleteAllTotals();

    const seasons = await getAllSeasonIds();

    let seasonsUnions = ``;

    if(seasons.length > 1){

        seasonsUnions = `
        UNION ALL ${createTotalsUnionQuery(true, true, true)}
        UNION ALL ${createTotalsUnionQuery(true, true, false)}
        UNION ALL ${createTotalsUnionQuery(true, false, true)}
        UNION ALL ${createTotalsUnionQuery(true, false, false)}`;
    }

    const query = `WITH pt AS MATERIALIZED (${
        createTotalsQuery(null)
    })


    INSERT INTO nstats_classic_player_totals_weapon_stats 
    ${createTotalsUnionQuery(false, true, true)}
    UNION ALL ${createTotalsUnionQuery(false, true, false)}
    UNION ALL ${createTotalsUnionQuery(false, false, true)}
    UNION ALL ${createTotalsUnionQuery(false, false, false)}
    ${seasonsUnions}
    `;

    await simpleQuery(query);
}

export async function classicWeaponsUpdatePlayerTotals(playerIds){

    if(playerIds.length === 0) return;

    await simpleQuery(`DELETE FROM nstats_classic_player_totals_weapon_stats WHERE player_id IN(?)`, [playerIds]);

    const seasons = await getAllSeasonIds();

    let seasonsUnions = ``;

    if(seasons.length > 1){

        seasonsUnions = `
        UNION ALL ${createTotalsUnionQuery(true, true, true)}
        UNION ALL ${createTotalsUnionQuery(true, true, false)}
        UNION ALL ${createTotalsUnionQuery(true, false, true)}
        UNION ALL ${createTotalsUnionQuery(true, false, false)}`;
    }



    const vars = [];

    if(playerIds !== null){
        vars.push(playerIds);
    }

    const query = `WITH pt AS MATERIALIZED (${
        createTotalsQuery(playerIds)
    })


    INSERT INTO nstats_classic_player_totals_weapon_stats 
    ${createTotalsUnionQuery(false, true, true)}
    UNION ALL ${createTotalsUnionQuery(false, true, false)}
    UNION ALL ${createTotalsUnionQuery(false, false, true)}
    UNION ALL ${createTotalsUnionQuery(false, false, false)}
    ${seasonsUnions}
    `;

    await simpleQuery(query, vars);
}

export async function classicWeaponsGetPlayerProfile(playerId, seasonId){


    const vars = [playerId, seasonId];

    const query = `SELECT 
    t.gametype_id,
    COALESCE(IF(t.gametype_id != 0, g.name, 'All Time'), 'Not Found') as gametype_name,
    t.map_id,
    COALESCE(IF(t.map_id != 0, m.name, 'All Time'), 'Not Found') as map_name,
    t.weapon_id,
    COALESCE(w.name, 'Not Found') as weapon_name,
    t.total_matches,
    t.playtime,
    t.kills,
    t.max_kills,
    t.avg_kills,
    t.epm_kills,
    t.deaths,
    t.max_deaths,
    t.avg_deaths,
    t.epm_deaths,
    t.shots,
    t.max_shots,
    t.avg_shots,
    t.epm_shots,
    t.hits,
    t.max_hits,
    t.avg_hits,
    t.epm_hits,
    t.accuracy,
    t.damage,
    t.max_damage,
    t.avg_damage,
    t.epm_damage

    FROM nstats_classic_player_totals_weapon_stats AS t 
    LEFT JOIN nstats_weapons AS w ON w.id = t.weapon_id
    LEFT JOIN nstats_gametypes AS g ON g.id = t.gametype_id
    LEFT JOIN nstats_maps AS m ON m.id = t.map_id
    WHERE player_id=? AND season_id=?`;

    

    return await simpleQuery(query, vars);


}