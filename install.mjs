import { simpleQuery, sqliteBTableExists, sqliteBTableHaveColumn, sqliteGetTableColumnsNames, sqliteGetTableForeignKeys } from "./src/database.mjs";
import fs from "fs";
import Message from "./src/message.mjs";
import {createRandomString} from "./src/generic.mjs";
import { cleanPageSettings } from "./src/siteSettings.mjs";
import { cleanDefaultPageLayouts} from "./src/pageLayout.mjs";
import { insertDefaultCTFLeagueSettings, ctfLeagueRefreshAllLeagueTables } from "./src/ctfLeague.mjs";
import {insertDefaultRankingSettings, rankingsRecalculateAll } from "./src/rankings.mjs";
import { updateJSONApiSettings } from "./src/json.mjs";
import { createDefaultLogsFolderSettings} from "./src/logsfoldersettings.mjs";
import { fixDuplicatePlayerProfiles, installPlayerSettings, playersRecalculateAllTotals } from "./src/players.mjs";
import { weaponsRecalculateAllMapTotals } from "./src/weapons.mjs";
import { ctfRecalculateAllPlayerTotals } from "./src/ctf.mjs";
import { insertSeasonsSettings, seasonsCalculateUniqueMatchCombinations, updateUniqueMatchCominationsPlayerCount } from "./src/seasons.mjs";
import { bSkipInstallCTFLeagueRefresh } from "./config.mjs";
import pkg from "./package.json" with {"type": "json"};
import { mapsCreateImagesTable, mapsFlagAllAsGametypes, mapsSetAllMapImages } from "./src/maps.mjs";
import { gametypesFlagAs } from "./src/gametypes.mjs";
import { playerWeaponDamageRecalculateAll } from "./src/playerWeaponDamage.mjs";


const rankingsTableQuery = `CREATE TABLE IF NOT EXISTS nstats_rankings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER NOT NULL,
    season_id INTEGER NOT NULL DEFAULT 0,
    gametype_id INTEGER NOT NULL,
    map_id INTEGER NOT NULL,
    matches INTEGER NOT NULL,
    playtime REAL NOT NULL,
    score REAL NOT NULL,
    last_active TEXT NOT NULL
) STRICT`;

const rankingsIndexQuery = `CREATE UNIQUE INDEX IF NOT EXISTS rankings_sgmp ON nstats_rankings(season_id,gametype_id,map_id,player_id)`;

const seasonsUniqueCombosQuery = `CREATE TABLE IF NOT EXISTS nstats_seasons_unique_match_combinations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    season_id INTEGER NOT NULL,
    server_id INTEGER NOT NULL,
    gametype_id INTEGER NOT NULL,
    map_id INTEGER NOT NULL,
    matches INTEGER NOT NULL,
    playtime REAL NOT NULL,
    first_match TEXT NOT NULL,
    last_match TEXT NOT NULL,
    total_players INTEGER NOT NULL DEFAULT 0
) STRICT`;

const playerTotalsDamageTableQuery = `CREATE TABLE IF NOT EXISTS nstats_player_totals_damage (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER NOT NULL,
    season_id INTEGER NOT NULL,
    gametype_id INTEGER NOT NULL,
    map_id INTEGER NOT NULL,
    total_matches INTEGER NOT NULL,
    playtime REAL NOT NULL,
    damage_delt INTEGER NOT NULL,
    damage_taken INTEGER NOT NULL,
    self_damage INTEGER NOT NULL,
    team_damage_delt INTEGER NOT NULL,
    team_damage_taken INTEGER NOT NULL,
    fall_damage INTEGER NOT NULL,
    drown_damage INTEGER NOT NULL,
    cannon_damage INTEGER NOT NULL
) STRICT`;

const playerTotalsMaxQuery = `CREATE TABLE IF NOT EXISTS nstats_player_totals_max (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER NOT NULL,
    season_id INTEGER NOT NULL DEFAULT 0,
    gametype_id INTEGER NOT NULL,
    map_id INTEGER NOT NULL,
    max_playtime REAL NOT NULL,
    max_score INTEGER NOT NULL,
    max_frags INTEGER NOT NULL,
    max_kills INTEGER NOT NULL,
    max_deaths INTEGER NOT NULL,
    max_suicides INTEGER NOT NULL,
    max_team_kills INTEGER NOT NULL,
    max_spree_1 INTEGER NOT NULL,
    max_spree_2 INTEGER NOT NULL,
    max_spree_3 INTEGER NOT NULL,
    max_spree_4 INTEGER NOT NULL,
    max_spree_5 INTEGER NOT NULL,
    max_spree_best INTEGER NOT NULL,
    max_multi_1 INTEGER NOT NULL,
    max_multi_2 INTEGER NOT NULL,
    max_multi_3 INTEGER NOT NULL,
    max_multi_4 INTEGER NOT NULL,
    max_multi_best INTEGER NOT NULL,
    max_headshots INTEGER NOT NULL,
    max_item_amp INTEGER NOT NULL,
    max_item_belt INTEGER NOT NULL,
    max_item_boots INTEGER NOT NULL,
    max_item_body INTEGER NOT NULL,
    max_item_pads INTEGER NOT NULL,
    max_item_invis INTEGER NOT NULL,
    max_item_shp INTEGER NOT NULL,
    max_dom_caps INTEGER NOT NULL,
    CONSTRAINT fk_player_totals_max_psgm
    FOREIGN KEY(player_id,season_id, gametype_id, map_id)
    REFERENCES nstats_player_totals(player_id,season_id, gametype_id, map_id)
) STRICT`;


const playerCTFTotalsCreateQuery = `CREATE TABLE IF NOT EXISTS nstats_player_totals_ctf (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER NOT NULL,
    season_id INTEGER NOT NULL DEFAULT 0,
    gametype_id INTEGER NOT NULL,
    map_id INTEGER NOT NULL,
    total_matches INTEGER NOT NULL,
    playtime REAL NOT NULL,
    flag_taken INTEGER NOT NULL,
    max_flag_taken INTEGER NOT NULL,
    flag_pickup INTEGER NOT NULL,
    max_flag_pickup INTEGER NOT NULL,
    flag_held INTEGER NOT NULL DEFAULT 0,
    max_flag_held INTEGER NOT NULL DEFAULT 0,
    flag_drop INTEGER NOT NULL,
    max_flag_drop INTEGER NOT NULL,
    flag_assist INTEGER NOT NULL,
    max_flag_assist INTEGER NOT NULL,
    flag_cover INTEGER NOT NULL,
    max_flag_cover INTEGER NOT NULL,
    flag_seal INTEGER NOT NULL,
    max_flag_seal INTEGER NOT NULL,
    flag_cap INTEGER NOT NULL,
    max_flag_cap INTEGER NOT NULL,
    flag_kill INTEGER NOT NULL,
    max_flag_kill INTEGER NOT NULL,
    flag_return INTEGER NOT NULL,
    max_flag_return INTEGER NOT NULL,
    flag_return_base INTEGER NOT NULL,
    max_flag_return_base INTEGER NOT NULL,
    flag_return_mid INTEGER NOT NULL,
    max_flag_return_mid INTEGER NOT NULL,
    flag_return_enemy_base INTEGER NOT NULL,
    max_flag_return_enemy_base INTEGER NOT NULL,
    flag_return_save INTEGER NOT NULL,
    max_flag_return_save INTEGER NOT NULL,
    avg_flag_taken REAL NOT NULL,
    avg_flag_pickup REAL NOT NULL,
    avg_flag_held REAL NOT NULL DEFAULT 0,
    avg_flag_drop REAL NOT NULL,
    avg_flag_assist REAL NOT NULL,
    avg_flag_cover REAL NOT NULL,
    avg_flag_seal REAL NOT NULL,
    avg_flag_cap REAL NOT NULL,
    avg_flag_kill REAL NOT NULL,
    avg_flag_return REAL NOT NULL,
    avg_flag_return_base REAL NOT NULL,
    avg_flag_return_mid REAL NOT NULL,
    avg_flag_return_enemy_base REAL NOT NULL,
    avg_flag_return_save REAL NOT NULL,
    epm_flag_taken REAL NOT NULL,
    epm_flag_pickup REAL NOT NULL,
    epm_flag_held REAL NOT NULL DEFAULT 0,
    epm_flag_drop REAL NOT NULL,
    epm_flag_assist REAL NOT NULL,
    epm_flag_cover REAL NOT NULL,
    epm_flag_seal REAL NOT NULL,
    epm_flag_cap REAL NOT NULL,
    epm_flag_kill REAL NOT NULL,
    epm_flag_return REAL NOT NULL,
    epm_flag_return_base REAL NOT NULL,
    epm_flag_return_mid REAL NOT NULL,
    epm_flag_return_enemy_base REAL NOT NULL,
    epm_flag_return_save REAL NOT NULL,
    carry_time REAL NOT NULL DEFAULT 0,
    min_carry_time REAL NOT NULL DEFAULT 0,
    avg_carry_time REAL NOT NULL DEFAULT 0,
    avg_carry_time_single REAL NOT NULL DEFAULT 0,
    max_carry_time REAL NOT NULL DEFAULT 0
    
    
    
    
    
) STRICT`;

const playerTotalsCreateQuery = `CREATE TABLE IF NOT EXISTS nstats_player_totals (     
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER NOT NULL,
    season_id INTEGER NOT NULL DEFAULT 0,
    gametype_id INTEGER NOT NULL,
    map_id INTEGER NOT NULL,
    last_active TEXT NOT NULL,
    playtime REAL NOT NULL,
    total_matches INTEGER NOT NULL,
    wins INTEGER NOT NULL,
    draws INTEGER NOT NULL,
    losses INTEGER NOT NULL,
    winrate REAL NOT NULL,
    score INTEGER NOT NULL,
    frags INTEGER NOT NULL,
    kills INTEGER NOT NULL,
    deaths INTEGER NOT NULL,
    suicides INTEGER NOT NULL,
    team_kills INTEGER NOT NULL,
    efficiency REAL NOT NULL,
    ttl REAL NOT NULL,
    first_blood INTEGER NOT NULL,
    spree_1 INTEGER NOT NULL,
    spree_2 INTEGER NOT NULL,
    spree_3 INTEGER NOT NULL,
    spree_4 INTEGER NOT NULL,
    spree_5 INTEGER NOT NULL,
    spree_best INTEGER NOT NULL,
    multi_1 INTEGER NOT NULL,
    multi_2 INTEGER NOT NULL,
    multi_3 INTEGER NOT NULL,
    multi_4 INTEGER NOT NULL,
    multi_best INTEGER NOT NULL,
    headshots INTEGER NOT NULL,
    item_amp INTEGER NOT NULL,
    item_belt INTEGER NOT NULL,
    item_boots INTEGER NOT NULL,
    item_body INTEGER NOT NULL,
    item_pads INTEGER NOT NULL,
    item_invis INTEGER NOT NULL,
    item_shp INTEGER NOT NULL,
    dom_caps INTEGER NOT NULL,
    avg_score REAL NOT NULL,
    avg_frags REAL NOT NULL,
    avg_kills REAL NOT NULL,
    avg_deaths REAL NOT NULL,
    avg_suicides REAL NOT NULL,
    avg_team_kills REAL NOT NULL,
    avg_spree_1 REAL NOT NULL,
    avg_spree_2 REAL NOT NULL,
    avg_spree_3 REAL NOT NULL,
    avg_spree_4 REAL NOT NULL,
    avg_spree_5 REAL NOT NULL,
    avg_spree_best REAL NOT NULL,
    avg_multi_1 REAL NOT NULL,
    avg_multi_2 REAL NOT NULL,
    avg_multi_3 REAL NOT NULL,
    avg_multi_4 REAL NOT NULL,
    avg_multi_best REAL NOT NULL,
    avg_headshots REAL NOT NULL,
    avg_item_amp REAL NOT NULL,
    avg_item_belt REAL NOT NULL,
    avg_item_boots REAL NOT NULL,
    avg_item_body REAL NOT NULL,
    avg_item_pads REAL NOT NULL,
    avg_item_invis REAL NOT NULL,
    avg_item_shp REAL NOT NULL,
    avg_dom_caps REAL NOT NULL,
    epm_score REAL NOT NULL,
    epm_frags REAL NOT NULL,
    epm_kills REAL NOT NULL,
    epm_deaths REAL NOT NULL,
    epm_suicides REAL NOT NULL,
    epm_team_kills REAL NOT NULL,
    epm_spree_1 REAL NOT NULL,
    epm_spree_2 REAL NOT NULL,
    epm_spree_3 REAL NOT NULL,
    epm_spree_4 REAL NOT NULL,
    epm_spree_5 REAL NOT NULL,
    epm_multi_1 REAL NOT NULL,
    epm_multi_2 REAL NOT NULL,
    epm_multi_3 REAL NOT NULL,
    epm_multi_4 REAL NOT NULL,
    epm_headshots REAL NOT NULL,
    epm_item_amp REAL NOT NULL,
    epm_item_belt REAL NOT NULL,
    epm_item_boots REAL NOT NULL,
    epm_item_body REAL NOT NULL,
    epm_item_pads REAL NOT NULL,
    epm_item_invis REAL NOT NULL,
    epm_item_shp REAL NOT NULL,
    epm_dom_caps REAL NOT NULL
) STRICT`;


const playerWeaponTotalsCreateQuery = `CREATE TABLE IF NOT EXISTS nstats_player_totals_weapons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER NOT NULL,
    season_id INTEGER NOT NULL,
    gametype_id INTEGER NOT NULL,
    map_id INTEGER NOT NULL,
    weapon_id INTEGER NOT NULL,
    total_matches INTEGER NOT NULL,
    kills INTEGER NOT NULL,
    deaths INTEGER NOT NULL,
    suicides INTEGER NOT NULL,
    team_kills INTEGER NOT NULL,
    eff REAL NOT NULL,
    max_kills INTEGER NOT NULL,
    max_deaths INTEGER NOT NULL,
    max_suicides INTEGER NOT NULL,
    max_team_kills INTEGER NOT NULL,
    playtime REAL NOT NULL,
    avg_kills REAL NOT NULL,
    avg_deaths REAL NOT NULL,
    avg_suicides REAL NOT NULL,
    avg_team_kills REAL NOT NULL,
    epm_kills REAL NOT NULL,
    epm_deaths REAL NOT NULL,
    epm_suicides REAL NOT NULL,
    epm_team_kills REAL NOT NULL
) STRICT`;

const createMapWeaponTotalsQuery = `CREATE TABLE IF NOT EXISTS nstats_map_weapon_totals (
    id INTEGER PRIMARY KEY AUTOINCREMENT, 
    season_id INTEGER NOT NULL DEFAULT 0,
    gametype_id INTEGER NOT NULL,
    map_id INTEGER NOT NULL,
    total_matches INTEGER NOT NULL,
    total_playtime REAL NOT NULL,
    weapon_id INTEGER NOT NULL,
    kills INTEGER NOT NULL,
    deaths INTEGER NOT NULL,
    suicides INTEGER NOT NULL,
    team_kills INTEGER NOT NULL,
    kills_per_min REAL NOT NULL,
    deaths_per_min REAL NOT NULL,
    team_kills_per_min REAL NOT NULL,
    suicides_per_min REAL NOT NULL,
    max_kills INTEGER NOT NULL,
    max_deaths INTEGER NOT NULL,
    max_suicides INTEGER NOT NULL,
    max_team_kills INTEGER NOT NULL,
    avg_kills REAL NOT NULL DEFAULT 0,
    avg_deaths REAL NOT NULL DEFAULT 0,
    avg_suicides REAL NOT NULL DEFAULT 0,
    avg_team_kills REAL NOT NULL DEFAULT 0,
    max_total_kills INTEGER NOT NULL,
    max_total_deaths INTEGER NOT NULL,
    max_total_suicides INTEGER NOT NULL,
    max_total_team_kills INTEGER NOT NULL,
    avg_total_kills REAL NOT NULL DEFAULT 0,
    avg_total_deaths REAL NOT NULL DEFAULT 0,
    avg_total_suicides REAL NOT NULL DEFAULT 0,
    avg_total_team_kills REAL NOT NULL DEFAULT 0
) STRICT`;

const createPlayerCTFLeagueQuery = `CREATE TABLE IF NOT EXISTS nstats_player_ctf_league (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER NOT NULL,
    season_id INTEGER NOT NULL DEFAULT 0,
    gametype_id INTEGER NOT NULL,
    map_id INTEGER NOT NULL,
    first_match TEXT NOT NULL,
    last_match TEXT NOT NULL,
    playtime REAL NOT NULL,
    total_matches INTEGER NOT NULL,
    wins INTEGER NOT NULL,
    draws INTEGER NOT NULL,
    losses INTEGER NOT NULL,
    winrate REAL NOT NULL,
    cap_for INTEGER NOT NULL,
    cap_against INTEGER NOT NULL,
    cap_offset INTEGER NOT NULL,
    points INTEGER NOT NULL,
    player_caps INTEGER NOT NULL,
    player_assists INTEGER NOT NULL,
    player_flag_kills INTEGER NOT NULL,
    player_returns INTEGER NOT NULL,
    player_covers INTEGER NOT NULL
    ) STRICT`;

const createPlayerWeaponDamageTotals = `CREATE TABLE IF NOT EXISTS nstats_player_totals_weapon_damage (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER NOT NULL,
    season_id INTEGER NOT NULL DEFAULT 0,
    gametype_id INTEGER NOT NULL,
    map_id INTEGER NOT NULL,
    weapon_id INTEGER NOT NULL,
    total_matches INTEGER NOT NULL,
    total_playtime REAL NOT NULL, 
    damage INTEGER NOT NULL,
    max_damage INTEGER NOT NULL,
    avg_damage REAL NOT NULL,
    damage_per_minute REAL NOT NULL
) STRICT`;

const INSTALL_QUERIES = [
    `DROP TABLE IF EXISTS nstats_pending_updates`,
    //renamed to nstats_player_totals_weapon_damage
    `DROP TABLE IF EXISTS nstats_totals_player_weapon_damage`,

    `CREATE TABLE IF NOT EXISTS nstats_sessions(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL,
        created TEXT NOT NULL,
        expires TEXT NOT NULL,
        user_id INTEGER NOT NULL,
        user_ip TEXT NOT NULL,
        session_data TEXT DEFAULT '{}'
    ) STRICT`,
    `CREATE UNIQUE INDEX IF NOT EXISTS ns_s_idx ON nstats_sessions(session_id)`,
    `CREATE TABLE IF NOT EXISTS nstats_ftp (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        host TEXT NOT NULL,
        port INTEGER NOT NULL,
        user TEXT NOT NULL,
        password TEXT NOT NULL,
        target_folder TEXT NOT NULL,
        delete_after_import INTEGER NOT NULL,
        first TEXT NOT NULL,
        last TEXT NOT NULL,
        total_imports INTEGER NOT NULL,
        total_logs_imported INTEGER NOT NULL,
        ignore_bots INTEGER NOT NULL,
        ignore_duplicates INTEGER NOT NULL,
        min_players INTEGER NOT NULL,
        min_playtime INTEGER NOT NULL,
        sftp INTEGER NOT NULL,
        enabled INTEGER NOT NULL,
        delete_tmp_files INTEGER NOT NULL,
        append_team_sizes INTEGER NOT NULL
    ) STRICT`,

    `CREATE TABLE IF NOT EXISTS nstats_logs_folder (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        first TEXT NOT NULL,
        last TEXT NOT NULL,
        total_imports INTEGER NOT NULL,
        total_logs_imported INTEGER NOT NULL,
        ignore_bots INTEGER NOT NULL,
        ignore_duplicates INTEGER NOT NULL,
        min_players INTEGER NOT NULL,
        min_playtime INTEGER NOT NULL,
        append_team_sizes INTEGER NOT NULL
    ) STRICT`,  
    `CREATE TABLE IF NOT EXISTS nstats_users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT COLLATE NOCASE ,
        password TEXT COLLATE NOCASE ,
        activated INTEGER NOT NULL
    ) STRICT`,

    `CREATE TABLE IF NOT EXISTS nstats_logs_downloads (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        file_name TEXT COLLATE NOCASE ,
        date TEXT NOT NULL,
        importer_id INTEGER NOT NULL,
        ftp_ip TEXT NOT NULL,
        file_size INTEGER NOT NULL
    ) STRICT`,

    `CREATE UNIQUE INDEX IF NOT EXISTS nld_name_idx ON nstats_logs_downloads(file_name)`,

    `CREATE TABLE IF NOT EXISTS nstats_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        file_name TEXT COLLATE NOCASE ,
        date TEXT NOT NULL,
        match_id INTEGER NOT NULL
    ) STRICT`,

    `CREATE TABLE IF NOT EXISTS nstats_logs_rejected (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        file_name TEXT COLLATE NOCASE,
        date TEXT NOT NULL,
        reason TEXT NOT NULL
    ) STRICT`,

    `CREATE TABLE IF NOT EXISTS nstats_site_settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category TEXT COLLATE NOCASE,
        setting_type TEXT COLLATE NOCASE,
        setting_name TEXT COLLATE NOCASE,
        setting_value text NOT NULL
    ) STRICT`,
    `CREATE TABLE IF NOT EXISTS nstats_importer_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        importer_id INTEGER NOT NULL,
        date TEXT NOT NULL,
        logs_found INTEGER NOT NULL,
        imported INTEGER NOT NULL,
        failed INTEGER NOT NULL,
        total_time REAL NOT NULL
        ) STRICT`,

    `CREATE TABLE IF NOT EXISTS nstats_ranking_settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category TEXT NOT NULL,
        name TEXT COLLATE NOCASE ,
        display_name TEXT COLLATE NOCASE ,
        points REAL NOT NULL
    ) STRICT`,

    `CREATE TABLE IF NOT EXISTS nstats_page_layout (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        page TEXT NOT NULL,
        item TEXT NOT NULL,
        page_order INTEGER NOT NULL
    ) STRICT`,

    `CREATE TABLE IF NOT EXISTS nstats_ctf_league_settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT COLLATE NOCASE,
        type TEXT COLLATE NOCASE,
        value TEXT NOT NULL
    ) STRICT`,

    `CREATE TABLE IF NOT EXISTS nstats_user_login_attempts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        target_username TEXT COLLATE NOCASE,
        ip TEXT NOT NULL
    ) STRICT`,

    `CREATE TABLE IF NOT EXISTS nstats_json_api(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category TEXT COLLATE NOCASE ,
        setting_name TEXT COLLATE NOCASE ,
        setting_type TEXT COLLATE NOCASE ,
        setting_value TEXT NOT NULL
    ) STRICT`,

    `CREATE TABLE IF NOT EXISTS nstats_force_name_hwid(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date_added TEXT NOT NULL,
        hwid TEXT COLLATE NOCASE NOT NULL,
        name TEXT NOT NULL
    ) STRICT`,
    `CREATE UNIQUE INDEX IF NOT EXISTS nfnh_hidx ON nstats_force_name_hwid(hwid)`,

    `CREATE TABLE IF NOT EXISTS nstats_force_name_mac(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date_added TEXT NOT NULL,
        mac1 TEXT COLLATE NOCASE NOT NULL,
        mac2 TEXT COLLATE NOCASE NOT NULL,
        name TEXT NOT NULL
    ) STRICT`,
    `CREATE UNIQUE INDEX IF NOT EXISTS nfnm_midx ON nstats_force_name_mac(mac1,mac2)`,

    `CREATE TABLE IF NOT EXISTS nstats_force_name_hwid_and_mac(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date_added TEXT NOT NULL,
        hwid TEXT COLLATE NOCASE NOT NULL,
        mac1 TEXT COLLATE NOCASE NOT NULL,
        mac2 TEXT COLLATE NOCASE NOT NULL,
        name TEXT NOT NULL
    ) STRICT`,
    `CREATE UNIQUE INDEX IF NOT EXISTS nfnhm_midx ON nstats_force_name_hwid_and_mac(hwid,mac1,mac2)`,

    `CREATE TABLE IF NOT EXISTS nstats_force_name_history(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        match_id INTEGER NOT NULL,
        player_id INTEGER NOT NULL,
        force_type TEXT NOT NULL,
        original_name TEXT COLLATE NOCASE NOT NULL,
        new_name TEXT COLLATE NOCASE NOT NULL
    ) STRICT`,

    `CREATE TABLE IF NOT EXISTS nstats_players_settings(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category TEXT COLLATE NOCASE NOT NULL,
        name TEXT COLLATE NOCASE NOT NULL,
        value_type TEXT COLLATE NOCASE NOT NULL,
        value TEXT COLLATE NOCASE NOT NULL
    ) STRICT`,


    `CREATE TABLE IF NOT EXISTS nstats_map_thumbnail_settings(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT COLLATE NOCASE NOT NULL,
        value TEXT COLLATE NOCASE NOT NULL
    ) STRICT`,

    `CREATE TABLE IF NOT EXISTS nstats_seasons (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        start_date TEXT NOT NULL,
        end_date TEXT NOT NULL,
        name TEXT NOT NULL COLLATE NOCASE,
        auto INTEGER NOT NULL DEFAULT 0
    ) STRICT`,

    `CREATE TABLE IF NOT EXISTS nstats_seasons_settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        value TEXT NOT NULL
    ) STRICT`,

    `CREATE TABLE IF NOT EXISTS nstats_players (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT COLLATE NOCASE ,
        country TEXT NOT NULL,
        hash TEXT COLLATE NOCASE NOT NULL
    ) STRICT`,

    `DROP INDEX IF EXISTS np_name_idx`,
    `CREATE UNIQUE INDEX IF NOT EXISTS np_name_idx_ic ON nstats_players(name COLLATE NOCASE)`,
    `CREATE INDEX IF NOT EXISTS np_hash_idx ON nstats_players(hash)`,

    `CREATE TABLE IF NOT EXISTS nstats_matches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        server_id INTEGER NOT NULL,
        gametype_id INTEGER NOT NULL,
        map_id INTEGER NOT NULL,
        hardcore INTEGER NOT NULL,
        tournament_mode INTEGER DEFAULT 0,
        gamespeed INTEGER DEFAULT 100,
        gamespeed_real INTEGER DEFAULT 100,
        insta INTEGER NOT NULL,
        date TEXT NOT NULL,
        playtime REAL NOT NULL,
        match_start REAL NOT NULL,
        match_end REAL NOT NULL,
        players INTEGER NOT NULL,
        total_teams INTEGER NOT NULL,
        team_0_score INTEGER NOT NULL,   
        team_1_score INTEGER NOT NULL,   
        team_2_score INTEGER NOT NULL,   
        team_3_score INTEGER NOT NULL,   
        solo_winner INTEGER NOT NULL,
        solo_winner_score INTEGER NOT NULL,
        target_score INTEGER NOT NULL,
        time_limit INTEGER NOT NULL,
        mutators TEXT NOT NULL,
        hash TEXT NOT NULL,
        absolute_time TEXT NOT NULL,
        season_id INTEGER NOT NULL DEFAULT 0
    ) STRICT`,

    `CREATE TABLE IF NOT EXISTS nstats_matches_dom (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        match_id INTEGER NOT NULL,
        real_total_score REAL NOT NULL,
        importer_total_score REAL NOT NULL,
        total_control_time REAL NOT NULL,
        total_score_time REAL NOT NULL,
        team_0_real_score REAL NOT NULL,
        team_1_real_score REAL NOT NULL,
        team_2_real_score REAL NOT NULL,
        team_3_real_score REAL NOT NULL,
        team_0_importer_score REAL NOT NULL,
        team_1_importer_score REAL NOT NULL,
        team_2_importer_score REAL NOT NULL,
        team_3_importer_score REAL NOT NULL,
        team_0_control_time REAL NOT NULL,
        team_1_control_time REAL NOT NULL,
        team_2_control_time REAL NOT NULL,
        team_3_control_time REAL NOT NULL,
        team_0_control_percent REAL NOT NULL,
        team_1_control_percent REAL NOT NULL,
        team_2_control_percent REAL NOT NULL,
        team_3_control_percent REAL NOT NULL,
        team_0_caps INTEGER NOT NULL,
        team_1_caps INTEGER NOT NULL,
        team_2_caps INTEGER NOT NULL,
        team_3_caps INTEGER NOT NULL,
        team_0_score_time REAL NOT NULL,
        team_1_score_time REAL NOT NULL,
        team_2_score_time REAL NOT NULL,
        team_3_score_time REAL NOT NULL,
        team_0_stolen_points REAL NOT NULL,
        team_1_stolen_points REAL NOT NULL,
        team_2_stolen_points REAL NOT NULL,
        team_3_stolen_points REAL NOT NULL,
        team_0_stolen_caps INTEGER NOT NULL,
        team_1_stolen_caps INTEGER NOT NULL,
        team_2_stolen_caps INTEGER NOT NULL,
        team_3_stolen_caps INTEGER NOT NULL
    ) STRICT`,

    `CREATE INDEX IF NOT EXISTS match_idx ON nstats_matches_dom(match_id)`,

    `CREATE TABLE IF NOT EXISTS nstats_servers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT COLLATE NOCASE ,
        ip TEXT NOT NULL,
        port INTEGER NOT NULL
    ) STRICT`,

    `CREATE TABLE IF NOT EXISTS nstats_gametypes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT COLLATE NOCASE ,
        matches INTEGER NOT NULL,
        playtime REAL NOT NULL,
        first_match TEXT NOT NULL,
        last_match TEXT NOT NULL,
        b_ctf INTEGER NOT NULL DEFAULT 0,
        b_dom INTEGER NOT NULL DEFAULT 0,
        b_as INTEGER NOT NULL DEFAULT 0,
        b_mh INTEGER NOT NULL DEFAULT 0
    ) STRICT`,

    `CREATE TABLE IF NOT EXISTS nstats_maps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT COLLATE NOCASE ,
        matches INTEGER NOT NULL,
        playtime REAL NOT NULL,
        first_match TEXT NOT NULL,
        last_match TEXT NOT NULL,
        b_ctf INTEGER NOT NULL DEFAULT 0,
        b_dom INTEGER NOT NULL DEFAULT 0,
        b_as INTEGER NOT NULL DEFAULT 0,
        b_mh INTEGER NOT NULL DEFAULT 0,
        image_name TEXT COLLATE NOCASE NOT NULL DEFAULT '',
        fullsize_image TEXT COLLATE NOCASE NOT NULL DEFAULT 'default.jpg',
        thumb_image TEXT COLLATE NOCASE NOT NULL DEFAULT 'default.jpg',
        b_found_full INTEGER NOT NULL DEFAULT 0,
        b_partial_full INTEGER NOT NULL DEFAULT 0,
        b_found_thumb INTEGER NOT NULL DEFAULT 0,
        b_partial_thumb INTEGER NOT NULL DEFAULT 0
    ) STRICT`,

    `CREATE TABLE IF NOT EXISTS nstats_match_players (     
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        player_id INTEGER NOT NULL,
        spectator INTEGER NOT NULL,
        ip TEXT NOT NULL,
        country TEXT NOT NULL,
        hwid TEXT NOT NULL,
        mac1 TEXT NOT NULL,
        mac2 TEXT NOT NULL,
        match_id INTEGER NOT NULL,
        map_id INTEGER NOT NULL,
        gametype_id INTEGER NOT NULL,
        match_date TEXT NOT NULL,
        match_result TEXT NOT NULL,
        bot INTEGER NOT NULL,
        ping_min INTEGER NOT NULL,
        ping_avg INTEGER NOT NULL,
        ping_max INTEGER NOT NULL,
        team INTEGER NOT NULL,
        score INTEGER NOT NULL,
        frags INTEGER NOT NULL,
        kills INTEGER NOT NULL,
        deaths INTEGER NOT NULL,
        suicides INTEGER NOT NULL,
        team_kills INTEGER NOT NULL,
        efficiency REAL NOT NULL,
        time_on_server REAL NOT NULL,
        ttl REAL NOT NULL,
        first_blood INTEGER NOT NULL,
        spree_1 INTEGER NOT NULL,
        spree_2 INTEGER NOT NULL,
        spree_3 INTEGER NOT NULL,
        spree_4 INTEGER NOT NULL,
        spree_5 INTEGER NOT NULL,
        spree_best INTEGER NOT NULL,
        multi_1 INTEGER NOT NULL,
        multi_2 INTEGER NOT NULL,
        multi_3 INTEGER NOT NULL,
        multi_4 INTEGER NOT NULL,
        multi_best INTEGER NOT NULL,
        headshots INTEGER NOT NULL,
        item_amp INTEGER NOT NULL,
        item_belt INTEGER NOT NULL,
        item_boots INTEGER NOT NULL,
        item_body INTEGER NOT NULL,
        item_pads INTEGER NOT NULL,
        item_invis INTEGER NOT NULL,
        item_shp INTEGER NOT NULL,
        dom_caps INTEGER NOT NULL
    ) STRICT`,

    `CREATE INDEX IF NOT EXISTS nmp_match_idx ON nstats_match_players(match_id)`,
    `CREATE INDEX IF NOT EXISTS nmp_player_idx ON nstats_match_players(player_id)`,
    `CREATE INDEX IF NOT EXISTS nmp_match_player_idx ON nstats_match_players(match_id,player_id)`,

    `CREATE TABLE IF NOT EXISTS nstats_match_weapon_stats (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        match_id INTEGER NOT NULL,
        map_id INTEGER NOT NULL,
        gametype_id INTEGER NOT NULL,
        player_id INTEGER NOT NULL,
        weapon_id INTEGER NOT NULL,
        kills INTEGER NOT NULL,
        deaths INTEGER NOT NULL,
        team_kills INTEGER NOT NULL,
        suicides INTEGER NOT NULL
    ) STRICT`,

    `DROP INDEX IF EXISTS nmws_match_idx`,
    `CREATE INDEX IF NOT EXISTS nmws_matchplayer_idx ON nstats_match_weapon_stats(match_id, player_id)`,

    `CREATE TABLE IF NOT EXISTS nstats_weapons (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT COLLATE NOCASE NOT NULL
    ) STRICT`,

    `CREATE TABLE IF NOT EXISTS nstats_kills (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        match_id INTEGER NOT NULL,
        timestamp REAL NOT NULL,
        kill_type INTEGER NOT NULL,
        killer_id INTEGER NOT NULL,
        killer_weapon INTEGER NOT NULL,
        victim_id INTEGER NOT NULL,
        victim_weapon INTEGER NOT NULL
    ) STRICT`,
    `CREATE INDEX IF NOT EXISTS nk_match_idx ON nstats_kills(match_id)`,

    `CREATE TABLE IF NOT EXISTS nstats_match_ctf (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        match_id INTEGER NOT NULL,     
        map_id INTEGER NOT NULL,
        gametype_id INTEGER NOT NULL,
        player_id INTEGER NOT NULL,
        flag_taken INTEGER NOT NULL,
        flag_pickup INTEGER NOT NULL,
        flag_drop INTEGER NOT NULL,
        flag_assist INTEGER NOT NULL,
        flag_cover INTEGER NOT NULL,
        flag_seal INTEGER NOT NULL,
        flag_cap INTEGER NOT NULL,
        flag_kill INTEGER NOT NULL,
        flag_return INTEGER NOT NULL,
        flag_return_base INTEGER NOT NULL,
        flag_return_mid INTEGER NOT NULL,
        flag_return_enemy_base INTEGER NOT NULL,
        flag_return_save INTEGER NOT NULL,
        flag_carry_time REAL NOT NULL,
        flag_carry_time_min REAL NOT NULL,
        flag_carry_time_max REAL NOT NULL,
        flag_held INTEGER NOT NULL DEFAULT 0,
        flag_carry_time_avg REAL NOT NULL DEFAULT 0
    ) STRICT`,

    `CREATE INDEX IF NOT EXISTS nmc_match_idx ON nstats_match_ctf(match_id)`,
    `CREATE INDEX IF NOT EXISTS nmc_player_idx ON nstats_match_ctf(player_id)`,

    `CREATE TABLE IF NOT EXISTS nstats_dom_control_points (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT COLLATE NOCASE NOT NULL
    ) STRICT`,

    `CREATE TABLE IF NOT EXISTS nstats_match_dom (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        match_id INTEGER NOT NULL,  
        map_id INTEGER NOT NULL,
        gametype_id INTEGER NOT NULL,
        player_id INTEGER NOT NULL,
        point_id INTEGER NOT NULL,
        total_caps INTEGER NOT NULL,
        total_control_time REAL NOT NULL,
        longest_control_time REAL NOT NULL,
        shortest_control_time REAL NOT NULL,
        control_percent REAL NOT NULL,
        control_point_score REAL NOT NULL,
        max_control_point_score REAL NOT NULL,
        total_score_time REAL NOT NULL,
        max_total_score_time REAL NOT NULL,
        stolen_points REAL NOT NULL,
        stolen_caps INTEGER NOT NULL
    ) STRICT`,
    `CREATE INDEX IF NOT EXISTS nmd_match_idx ON nstats_match_dom(match_id)`,

    playerTotalsCreateQuery,
    
    `DROP INDEX IF EXISTS npt_pgm_idx`,
    `DROP INDEX IF EXISTS npt_psgm_idx`,
    `DROP INDEX IF EXISTS npt_spgm_idx`,

    playerWeaponTotalsCreateQuery,
    `DROP INDEX IF EXISTS pgw_idx`, //replaced with pgmw idx below
    `DROP INDEX IF EXISTS pgmw_idx`, //replaced with psgmw idx below

    playerCTFTotalsCreateQuery,
    `DROP INDEX IF EXISTS nptc_pgm_idx`,
    `DROP INDEX IF EXISTS nptc_psgm_idx`,

    rankingsTableQuery,
    `DROP INDEX IF EXISTS pg_idx`,

    `CREATE TABLE IF NOT EXISTS nstats_damage_match (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        player_id INTEGER NOT NULL,
        match_id INTEGER NOT NULL,
        map_id INTEGER NOT NULL,
        gametype_id INTEGER NOT NULL,
        damage_delt INTEGER NOT NULL,
        damage_taken INTEGER NOT NULL,
        self_damage INTEGER NOT NULL,
        team_damage_delt INTEGER NOT NULL,
        team_damage_taken INTEGER NOT NULL,
        fall_damage INTEGER NOT NULL,
        drown_damage INTEGER NOT NULL,
        cannon_damage INTEGER NOT NULL
    ) STRICT`,

    `CREATE INDEX IF NOT EXISTS ndm_match_idx ON nstats_damage_match(match_id)`,

    playerTotalsDamageTableQuery,


    `CREATE TABLE IF NOT EXISTS nstats_ctf_caps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        match_id INTEGER NOT NULL,
        map_id INTEGER NOT NULL,
        gametype_id INTEGER NOT NULL,
        cap_type INTEGER NOT NULL,
        flag_team INTEGER NOT NULL,
        capping_team INTEGER NOT NULL,
        taken_timestamp REAL NOT NULL,
        taken_player INTEGER NOT NULL,
        cap_timestamp REAL NOT NULL,
        cap_player INTEGER NOT NULL,
        cap_time REAL NOT NULL,
        carry_time REAL NOT NULL,
        drop_time REAL NOT NULL,
        total_drops INTEGER NOT NULL,
        total_covers INTEGER NOT NULL,
        unique_carriers INTEGER NOT NULL,
        red_kills INTEGER NOT NULL,
        blue_kills INTEGER NOT NULL,
        green_kills INTEGER NOT NULL,
        yellow_kills INTEGER NOT NULL,
        red_suicides INTEGER NOT NULL,
        blue_suicides INTEGER NOT NULL,
        green_suicides INTEGER NOT NULL,
        yellow_suicides INTEGER NOT NULL
    ) STRICT`,
    `CREATE INDEX IF NOT EXISTS nccaps_match_idx ON nstats_ctf_caps(match_id)`,


    `CREATE TABLE IF NOT EXISTS nstats_ctf_covers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    match_id INTEGER NOT NULL,
    cap_id INTEGER NOT NULL,
    timestamp REAL NOT NULL,
    player_id INTEGER NOT NULL
    ) STRICT`,
    `CREATE INDEX IF NOT EXISTS nccovers_match_idx ON nstats_ctf_covers(match_id)`,

    
    `CREATE TABLE IF NOT EXISTS nstats_ctf_carry_times (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        match_id INTEGER NOT NULL,
        map_id INTEGER NOT NULL,
        gametype_id INTEGER NOT NULL,
        cap_id INTEGER NOT NULL,
        player_id INTEGER NOT NULL,
        start_timestamp REAL NOT NULL,
        end_timestamp REAL NOT NULL,
        carry_time REAL NOT NULL
    ) STRICT`,
    `CREATE INDEX IF NOT EXISTS ncct_match_idx ON nstats_ctf_carry_times(match_id)`,


    `CREATE TABLE IF NOT EXISTS nstats_ctf_cap_kills (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        match_id INTEGER NOT NULL,
        cap_id INTEGER NOT NULL,
        timestamp REAL NOT NULL,
        killer_id INTEGER NOT NULL,
        killer_team INTEGER NOT NULL
    ) STRICT`,
    `CREATE INDEX IF NOT EXISTS ncck_match_idx ON nstats_ctf_cap_kills(match_id)`,

    `CREATE TABLE IF NOT EXISTS nstats_ctf_cap_suicides (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        match_id INTEGER NOT NULL,
        cap_id INTEGER NOT NULL,
        timestamp REAL NOT NULL,
        player_id INTEGER NOT NULL,
        player_team INTEGER NOT NULL
    ) STRICT`,
    
    `CREATE INDEX IF NOT EXISTS nccs_match_idx ON nstats_ctf_cap_suicides(match_id)`,

    createMapWeaponTotalsQuery,
    `DROP INDEX IF EXISTS mw_idx`,//replaced with mgw_idx
    `DROP INDEX IF EXISTS mgw_idx`,//replaced with msgw_idx
    `DROP INDEX IF EXISTS pm_idx`,

    `CREATE TABLE IF NOT EXISTS nstats_classic_weapon_match_stats (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        match_id INTEGER NOT NULL,
        gametype_id INTEGER NOT NULL,
        map_id INTEGER NOT NULL,
        player_id INTEGER NOT NULL,
        weapon_id INTEGER NOT NULL,
        kills INTEGER NOT NULL,
        deaths INTEGER NOT NULL,
        shots INTEGER NOT NULL,
        hits INTEGER NOT NULL,
        accuracy REAL NOT NULL,
        damage INTEGER NOT NULL
        ) STRICT`,
        `CREATE INDEX IF NOT EXISTS ncwms_match_idx ON nstats_classic_weapon_match_stats(match_id)`,
        `CREATE UNIQUE INDEX IF NOT EXISTS ncwmpgmwm_idx ON nstats_classic_weapon_match_stats(player_id,gametype_id,map_id,weapon_id,match_id)`,

    createPlayerCTFLeagueQuery,
    
    //replaced with npcl_psgm_idx in install script
    `DROP INDEX IF EXISTS npcl_pgm_idx`,

    `CREATE TABLE IF NOT EXISTS nstats_match_dom_team_score_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        match_id INTEGER NOT NULL,
        timestamp REAL NOT NULL,
        real_total_score REAL NOT NULL,
        real_team_0_score REAL NOT NULL,
        real_team_1_score REAL NOT NULL,
        real_team_2_score REAL NOT NULL,
        real_team_3_score REAL NOT NULL,
        importer_total_score REAL NOT NULL,
        importer_team_0_score REAL NOT NULL,
        importer_team_1_score REAL NOT NULL,
        importer_team_2_score REAL NOT NULL,
        importer_team_3_score REAL NOT NULL
    ) STRICT`,
    `CREATE INDEX IF NOT EXISTS nmdtsh_match_idx ON nstats_match_dom_team_score_history(match_id)`,
    `CREATE TABLE IF NOT EXISTS nstats_match_player_weapon_damage (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        match_id INTEGER NOT NULL,
        playtime REAL NOT NULL,
        gametype_id INTEGER NOT NULL,
        map_id INTEGER NOT NULL,
        player_id INTEGER NOT NULL,
        weapon_id INTEGER NOT NULL,
        damage INTEGER NOT NULL
    ) STRICT`,

    `CREATE INDEX IF NOT EXISTS nstats_match_pmwd ON nstats_match_player_weapon_damage(match_id)`,
    `CREATE INDEX IF NOT EXISTS nstats_match_pmwdweapon ON nstats_match_player_weapon_damage(weapon_id)`,

    createPlayerWeaponDamageTotals,

    `DROP INDEX IF EXISTS nstats_totals_pwd`,//replaced with nstats_totals_pswd


    playerTotalsMaxQuery,

    `DROP INDEX IF EXISTS nstats_totals_max_pgm`,
    `DROP INDEX IF EXISTS nstats_totals_max_psgm`,
    `DROP INDEX IF EXISTS nstats_totals_max_spgm`,


    seasonsUniqueCombosQuery,

    `CREATE UNIQUE INDEX IF NOT EXISTS nstats_seasons_unique_match_combinations_idx ON nstats_seasons_unique_match_combinations(season_id,server_id,gametype_id,map_id)`,


    `CREATE TABLE IF NOT EXISTS nstats_classic_player_totals_weapon_stats (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        season_id INTEGER NOT NULL,
        gametype_id INTEGER NOT NULL,
        map_id INTEGER NOT NULL,
        player_id INTEGER NOT NULL,
        weapon_id INTEGER NOT NULL,
        total_matches INTEGER NOT NULL,
        playtime REAL NOT NULL,
        kills INTEGER NOT NULL,
        max_kills INTEGER NOT NULL,
        avg_kills REAL NOT NULL,
        epm_kills REAL NOT NULL,
        deaths INTEGER NOT NULL,
        max_deaths INTEGER NOT NULL,
        avg_deaths REAL NOT NULL,
        epm_deaths REAL NOT NULL,
        shots INTEGER NOT NULL,
        max_shots INTEGER NOT NULL,
        avg_shots REAL NOT NULL,
        epm_shots REAL NOT NULL,
        hits INTEGER NOT NULL,
        max_hits INTEGER NOT NULL,
        avg_hits REAL NOT NULL,
        epm_hits REAL NOT NULL,
        accuracy REAL NOT NULL,
        damage INTEGER NOT NULL,
        max_damage INTEGER NOT NULL,
        avg_damage REAL NOT NULL,
        epm_damage REAL NOT NULL
    ) STRICT`,
    `CREATE UNIQUE INDEX IF NOT EXISTS ncwspt_idx ON nstats_classic_player_totals_weapon_stats(season_id,player_id,gametype_id,map_id,weapon_id)`,

    `CREATE TABLE IF NOT EXISTS nstats_maps_images (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        type INTEGER NOT NULL,
        size INTEGER NOT NULL,
        modified TEXT NOT NULL
    ) STRICT`

];


function bColumnExist(tableName, columnName){

    const result = simpleQuery(`PRAGMA table_info(${tableName})`);

    for(let i = 0; i < result.length; i++){

        const {name} = result[i];
        if(name === columnName) return true;
    }

    return false;
}

function addColumn(tableName, columnName, columnType){

    if(bColumnExist(tableName, columnName)){
        new Message(`${tableName} already has a column named ${columnName} skipping addColumn.`,"note");
        return;
    }
    const query = `ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnType}`;


    simpleQuery(query);
}

function updatePlayerWeaponTotalsTable(){

    
    new Message("Attempting to update nstats_player_totals_weapons table.","note");

    simpleQuery("DROP TABLE nstats_player_totals_weapons");
    simpleQuery(playerWeaponTotalsCreateQuery);

    new Message("Updated nstats_player_totals_weapons table.","pass");

    
}

function updateMapWeaponTotalsTable(){

    new Message("Attempting to update nstats_map_weapon_totals table", "note");

    simpleQuery(`DROP TABLE nstats_map_weapon_totals`);
    simpleQuery(createMapWeaponTotalsQuery);

    new Message("Updated nstats_map_weapon_totals", "pass");
}




function updatePlayerCTFTotalsTable(){

    new Message("Attempting to update nstats_player_totals_ctf table.", "note");

    //we recaculate all player totals at the end of install.mjs anyway
    simpleQuery(`DROP TABLE nstats_player_totals_ctf`);

    simpleQuery(playerCTFTotalsCreateQuery);
}



function updatePlayerTotalsTable(){

    new Message("Attempting to update nstats_player_totals table.", "note");

    //foreign key restraint
    simpleQuery(`DROP TABLE IF EXISTS nstats_player_totals_max`);
    simpleQuery(`DROP TABLE nstats_player_totals`);
    simpleQuery(playerTotalsCreateQuery);
    simpleQuery(playerTotalsMaxQuery);

}


function bThumbnailSettingExist(name){

    const query = `SELECT COUNT(*) as total_rows FROM nstats_map_thumbnail_settings WHERE name=?`;

    const result = simpleQuery(query, [name]);

    return result[0].total_rows > 0;
}

//2.7.0
function createThumbnailSettings(){

    const settings = [
        {"name": "Quality", "value": 60},
        {"name": "Width", "value": 640},
        {"name": "Height", "value": 360}
    ];


    for(let i = 0; i < settings.length; i++){

        const {name, value} = settings[i];

        if(!bThumbnailSettingExist(name)){

            new Message(`Creating missing thumbnail setting ${name}`,"note");

            simpleQuery(`INSERT INTO nstats_map_thumbnail_settings VALUES(NULL,?,?)`, [name, value]);
            new Message(`Created thumbnail setting ${name}`,"pass");
        }
    }
}



//2.9.0
function addBCTFBDOMMapGametypes(){


    const tables = ["maps", "gametypes"];

    for(let x = 0; x < tables.length; x++)
        {
        new Message(`Checking ${tables[x]} table for potential missing updated.`,"note");

        const cols = [
            {"name": "b_ctf", "type": "INTEGER NOT NULL DEFAULT 0"},
            {"name": "b_dom", "type": "INTEGER NOT NULL DEFAULT 0"},
            {"name": "b_as", "type": "INTEGER NOT NULL DEFAULT 0"},
            {"name": "b_mh", "type": "INTEGER NOT NULL DEFAULT 0"},
        ];

        for(let i = 0; i < cols.length; i++){

            addColumn(`nstats_${tables[x]}`, cols[i].name, cols[i].type)
        }

        new Message(`nstats_${tables[x]} is up to date.`,"pass");
    }
}

//2.10.0
function addSeasonColumnToMatches(){

    new Message(`Checking for season_id column in matches table.`,"note");
    addColumn("nstats_matches", "season_id", "INTEGER NOT NULL DEFAULT 0");
}



function updateCTFLeagueTable(){

    simpleQuery("DROP TABLE nstats_player_ctf_league");
    simpleQuery(createPlayerCTFLeagueQuery);

}

//replace table used in earlier 2.10.0 previews
function removeForeignKeysSeasonsUniqueCombos(){

    if(!sqliteBTableExists("nstats_seasons_unique_match_combinations")) return;

    const keys = sqliteGetTableForeignKeys("nstats_seasons_unique_match_combinations");

    if(keys.length !== 3 && keys.length !== 0) throw new Error(`Should be 3 or 0 foreign keys`);


    simpleQuery(`DROP table nstats_seasons_unique_match_combinations`);

    simpleQuery(seasonsUniqueCombosQuery);


} 

//tables that where used in 2.10.0 previews that are not longer needed
function removeSeasonsObjectStatTables() {
    
    const tables = ["nstats_seasons_servers", "nstats_seasons_gametypes", "nstats_seasons_maps"];

    for(let i = 0; i < tables.length; i++){

        const t = tables[i];

        if(sqliteBTableExists(t)){
            simpleQuery(`DROP table ${t}`);
        }
    }
}

//2.10.0 preview 5
function updateRankingTables(){


    removeForeignKeysSeasonsUniqueCombos();
    removeSeasonsObjectStatTables();


    //if this table doesn't exist just drop nstats_rankings and recreate it
    if(!sqliteBTableExists("nstats_map_rankings")){

        if(sqliteBTableExists("nstats_rankings")){
            simpleQuery(`DROP table nstats_rankings`);
        }
        simpleQuery(rankingsTableQuery);
        return;
    }

    const existingColumns = sqliteGetTableColumnsNames("nstats_rankings");

    if(existingColumns.indexOf("map_id") !== -1){
        return;       
    }

    simpleQuery(`DROP table IF EXISTS nstats_rankings`);
    simpleQuery(`DROP table IF EXISTS nstats_map_rankings`);
    simpleQuery(rankingsTableQuery);

}


//2.10.0 preview 5
function dropServerGametypeTotalsColumns(){

    const tables = ["nstats_servers", "nstats_gametypes", "nstats_maps"];

    for(let x = 0; x < tables.length; x++){

        const table = tables[x];

        if(!sqliteBTableExists(table)) continue;

        const currentColumns = sqliteGetTableColumnsNames(table);

        const toDelete = ["matches", "playtime", "first_match", "last_match"];

        for(let i = 0; i < toDelete.length; i++){

            const index = currentColumns.indexOf(toDelete[i]);

            if(index === -1) continue;

            simpleQuery(`ALTER TABLE ${table} DROP COLUMN ${toDelete[i]}`);
        }
    } 
}

//2.10.0 preview 5
//we store this data now in seasons_unqiue_match_combinations
//no need to calculate and store it 2 times
function dropSeasonTotalsColumns(){

    if(!sqliteBTableExists("nstats_seasons")) return;

    const targets = ["total_matches", "total_players", "total_playtime"];

    for(let i = 0; i < targets.length; i++){

        const t = targets[i];

        if(bColumnExist("nstats_seasons", t)){
            
            simpleQuery(`ALTER TABLE nstats_seasons DROP COLUMN ${t}`);
        }
    }
}

function bAnyUniqueComboPlayerTotalsData(){

    const query = `SELECT SUM(total_players) as total_players FROM nstats_seasons_unique_match_combinations`;

    const result = simpleQuery(query);

    return result[0].total_players > 0;
}


//v2.10.0 preview 6
function updateCTFLeagueSettingsTable(){

    if(!bColumnExist("nstats_ctf_league_settings","category")) return;

    simpleQuery(`DELETE FROM nstats_ctf_league_settings`);
    simpleQuery(`ALTER TABLE nstats_ctf_league_settings DROP column category`);
}

function addSeasonAutoColumn(){

    if(!sqliteBTableExists("nstats_seasons")) return;
    if(bColumnExist("nstats_seasons", "auto")) return;

    new Message(`Adding auto column to nstats_seasons table`);

    addColumn("nstats_seasons", "auto", "INTEGER NOT NULL DEFAULT 0");

}

//2.10.0 preview 8
function updatePlayerDamageTotalsTable(){

    //only blank rows where stored upto this update, so may as well just create the new table with columns in logical order
    simpleQuery(`DROP TABLE nstats_player_totals_damage`);
    simpleQuery(playerTotalsDamageTableQuery);

}

function addInstallHistoryGetRowId(){

    simpleQuery(`INSERT INTO nstats_install_history VALUES(NULL,datetime('now', 'subsec'),'',?,'','',0)`, [pkg.version]);
    const result = simpleQuery(`SELECT id FROM nstats_install_history ORDER BY id DESC LIMIT 1`);

    if(result.length > 0) return result[0].id;

    return null;
}

function updateInstallHistoryById(id, outcome, errorMessage){

    simpleQuery(`UPDATE nstats_install_history 
        SET end_date=datetime('now','subsec'), outcome=?,
        error_message=?, 
        time_took = unixepoch(datetime('now', 'subsec'), 'subsec') - unixepoch(start_date, 'subsec') 
        WHERE id=?`, [outcome, errorMessage, id]);
}

function createInstallHistoryTable(){

    if(sqliteBTableExists("nstats_install_history")) return;


    simpleQuery(`CREATE TABLE IF NOT EXISTS nstats_install_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        start_date TEXT NOT NULL,
        end_date TEXT NOT NULL,
        version TEXT NOT NULL,
        outcome TEXT NOT NULL,
        error_message TEXT NOT NULL,  
        time_took REAL NOT NULL
    ) STRICT`);

    
}

function updatePlayerMatchCTFTable(){

    if(sqliteBTableHaveColumn("nstats_match_ctf", "flag_held")) return;

    addColumn("nstats_match_ctf", "flag_held", "INTEGER NOT NULL DEFAULT 0");
    addColumn("nstats_match_ctf", "flag_carry_time_avg", "REAL NOT NULL DEFAULT 0");

    //need to update existing data!
    simpleQuery(`UPDATE nstats_match_ctf SET flag_held = flag_taken+flag_pickup, flag_carry_time_avg=COALESCE(flag_carry_time / NULLIF(flag_taken+flag_pickup, 0), 0)`);
}


function updatePlayerWeaponDamageTotalsTable(){

    simpleQuery("DROP TABLE IF EXISTS nstats_player_totals_weapon_damage");
    simpleQuery(createPlayerWeaponDamageTotals);
}


function addImageNameColumnToMapsTable(){


    addColumn("nstats_maps", "image_name", "TEXT COLLATE NOCASE NOT NULL DEFAULT ''");
    addColumn("nstats_maps", "fullsize_image", "TEXT COLLATE NOCASE NOT NULL DEFAULT 'default.jpg'");
    addColumn("nstats_maps", "thumb_image", "TEXT COLLATE NOCASE NOT NULL DEFAULT 'default.jpg'");
    addColumn("nstats_maps", "b_found_full", "INTEGER NOT NULL DEFAULT 0");
    addColumn("nstats_maps", "b_partial_full", "INTEGER NOT NULL DEFAULT 0");
    addColumn("nstats_maps", "b_found_thumb", "INTEGER NOT NULL DEFAULT 0");
    addColumn("nstats_maps", "b_partial_thumb", "INTEGER NOT NULL DEFAULT 0");
    
}

async function sqliteInstall(bOnlyCreateTables){

    new Message(`Node UTStats Lite - SQLite Installer Started`,"note");

    const start = performance.now();

    simpleQuery("BEGIN TRANSACTION");
    //we want this to be created first if it doesn't already exist
    createInstallHistoryTable();

    const installId = addInstallHistoryGetRowId();
    try{
        //2.10.0 preview 5
        updateRankingTables();

        fixDuplicatePlayerProfiles();
        dropServerGametypeTotalsColumns();
        dropSeasonTotalsColumns();
        //2.10.0 preview 6
        addSeasonAutoColumn();

        //2.10.0 preview 8
        updatePlayerDamageTotalsTable();
        

        //2.10.0 preview 9
        updatePlayerMatchCTFTable();

        //2.10.0 release
        updatePlayerWeaponDamageTotalsTable();

        for(let i = 0; i < INSTALL_QUERIES.length; i++){

            new Message(`Attempting Query ${i + 1} out of ${INSTALL_QUERIES.length}`,"note");
    
            simpleQuery(INSTALL_QUERIES[i]);
            new Message(`Query passed`,"pass");
        }

        //add index here incase the database was using an older rankings table layout
        //otherwise will throw sql error for unknown column for map_id
        simpleQuery(rankingsIndexQuery);

        //2.7.0 & 2.10.0 preview 9
        updatePlayerCTFTotalsTable();
        //2.7.0
        updatePlayerTotalsTable();
        addColumn("nstats_match_players", "dom_caps", "INTEGER NOT NULL DEFAULT 0");

        simpleQuery(`DROP TABLE IF EXISTS nstats_player_map_minute_averages`);

        addColumn("nstats_matches", "absolute_time", `TEXT NOT NULL DEFAULT "1999.11.22.01.01.01.000.0"`);

        //2.9.0
        addBCTFBDOMMapGametypes();

        //2.10.0
        addSeasonColumnToMatches();
        
         //2.6.0
        updatePlayerWeaponTotalsTable();
        //2.6.0 & 2.10.0
        updateMapWeaponTotalsTable();
        updateCTFLeagueTable();

        //2.10.0 do this here otherwise an error will be thrown if we put it in the main queries array when upgrading from 2.9.0 to 2.10.0
        simpleQuery(`CREATE INDEX IF NOT EXISTS idx_matches_season_date ON nstats_matches(season_id,date)`);

        
        //2.10.0 prevent error when upgrading from 2.9.0 to 2.10.0
        simpleQuery(`CREATE UNIQUE INDEX IF NOT EXISTS npt_sgmp_idx ON nstats_player_totals(season_id,gametype_id,map_id,player_id)`);
        simpleQuery(`CREATE UNIQUE INDEX IF NOT EXISTS psgmw_idx ON nstats_player_totals_weapons(player_id, season_id, gametype_id, map_id, weapon_id)`);
        simpleQuery(`CREATE UNIQUE INDEX IF NOT EXISTS ptpwd_idx ON nstats_player_totals_weapon_damage(player_id, season_id, gametype_id, map_id, weapon_id)`);
        simpleQuery(`CREATE UNIQUE INDEX IF NOT EXISTS nptc_sgmp_idx ON nstats_player_totals_ctf(season_id, gametype_id, map_id, player_id)`);
        simpleQuery(`CREATE UNIQUE INDEX IF NOT EXISTS nstats_totals_max_sgmp ON nstats_player_totals_max(season_id,gametype_id,map_id,player_id)`);
        simpleQuery(`CREATE UNIQUE INDEX IF NOT EXISTS mgsw_idx ON nstats_map_weapon_totals(map_id,season_id,gametype_id,weapon_id)`);
        simpleQuery(`CREATE UNIQUE INDEX IF NOT EXISTS npcl_psgm_idx ON nstats_player_ctf_league(player_id,season_id,gametype_id,map_id)`);

        //2.10.0 preview 6
        updateCTFLeagueSettingsTable();
        
        insertSeasonsSettings();

        new Message("Inserting Default Rankings Settings", "note");
        insertDefaultRankingSettings();
        new Message("Inserting Default CTF League Settings", "note");
        insertDefaultCTFLeagueSettings();
            
        new Message("Inserting Default Player Settings", "note");
        installPlayerSettings();

        new Message("Inserting Default Site Settings", "note");
        cleanPageSettings();
        new Message("Inserting Default Site Page Layout Settings", "note");
        cleanDefaultPageLayouts();

        new Message("Creating Default Logs Folder Settings", "note");
        createDefaultLogsFolderSettings();

        new Message("Creating JSON API Settings","note");
        updateJSONApiSettings();

        if(!bOnlyCreateTables){
            weaponsRecalculateAllMapTotals(true);   
        }

        //2.7.0
        new Message(`Calculating player totals.`,"note");
        playersRecalculateAllTotals(true);


        new Message(`Calculating player ctf totals`, "note");
        ctfRecalculateAllPlayerTotals(true);
        playerWeaponDamageRecalculateAll(true);
        
        //2.10.0 preview 9
        new Message(`Marking Gametypes And Maps as BCTF or BDOM`, "note");
        mapsFlagAllAsGametypes(true);
        gametypesFlagAs(true);

        //2.10.0 release
        seasonsCalculateUniqueMatchCombinations(true);
        
        rankingsRecalculateAll(true);
        //2.10.0 preview 5
        if(!bAnyUniqueComboPlayerTotalsData()){
            updateUniqueMatchCominationsPlayerCount(true);
        }

        new Message(`Checking for map image thumbnail settings`, "note");

        createThumbnailSettings();

        await mapsCreateImagesTable(true);

        //need to set imageName for all existing maps
        addImageNameColumnToMapsTable();
        mapsSetAllMapImages(true);

        if(!fs.existsSync("./salt.mjs")){

            new Message(`Creating password salt`,"note");

            const seed = createRandomString(10000);
            const fileContents = `export const salt = \`${seed}\`;`;

            fs.writeFileSync("./salt.mjs", fileContents);
        }

        if(!fs.existsSync("./secret.mjs")){

            new Message(`Creating session secret`, "note");
            const seed2 = createRandomString(2048);
            const fileContents2 = `export const SESSION_SECRET = \`${seed2}\`;`;
            fs.writeFileSync("./secret.mjs", fileContents2);
        }


        if(!bSkipInstallCTFLeagueRefresh){

            new Message("Refreshing CTF league tables");
            ctfLeagueRefreshAllLeagueTables();
        }

        updateInstallHistoryById(installId, "pass", "");
        

    }catch(err){
        updateInstallHistoryById(installId, "fail", err.toString());
        console.trace(err);
    }

    simpleQuery("COMMIT");

    simpleQuery("VACUUM");

    const end = performance.now();

    new Message(`Installer finished in ${(end - start) * 0.001} seconds.`, "progress");

}


sqliteInstall();