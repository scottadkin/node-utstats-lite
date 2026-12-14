# Node UTStats Lite
Unreal Tournament stats website using Express and SQLite for the https://github.com/rxut/UTStatsLite mutator. 

The utstats lite mutator strips the weapon damage, accuracy stats tracking that could cause lag on servers, and adds player HWID, MAC1, MAC2 logging in stat files which allows for more player merging options. 

There are optional mutators that can be used to add damage tracking for players, you can find out more [below](#optional-damage-mutator)



## Classic UTStats Support(V2.10.0+)
If you want the classic weapon stats tracking that the original utstats mutators logged, you can now use a mutator that will log player hwid, mac1, mac2 addresses to stats logs.

**You can not run the main utstats lite mutator with the original utstats mutators at the same time.**
The mutator can be found here [ClassicUTStatsSupportMutators](ClassicUTStatsSupportMutators)
You will have to install the original utstats mutators, and remove any of the ustats lite mutators that aren't for the package **UTStatsLiteLogHWIDMACs**

# Main Features

## Seasons
- When seasons are enabled each season gets it's own sub-section on the website, and additional data for that season is collected and can be viewed separately from the main data.
- You can specify a start date and an end date, or use automatic seasons by year, month, or week. If no matches are played during a season and automatic seasons is enabled the season will not be created.
- You can create seasons data for existing data via the admin tool so there is no need to reimport logs.
- When a season is active the original urls of website will point to that season rather than the all time data, if you wish to view all time data you can use urls such as https:/example.com/season/1/match/200.
- When there are no active seasons the urls of the website will display the original all time data.

## Home Page 
- **Welcome Message**: A component you can embed custom html or just write a general message.
- **Social Media** Allows admins to add youtube, twitch, or discord links.
- **Latest Match Screenshot**: A recreated in-game screenshot of the most recent match imported.
- **Recent Matches**: A small list/cards of most recent matches.
- **Activity HeatMap**: Calendar heatmap based on playti,e total matches, or total players.
- **Activity Graph**: Displays most active time of day, day of week, day of month, and total matches played per month.
- **Most Played Maps**: A small list/cards of the most popular maps played.
- **Most Played Gametypes**: A small list of the most popular gametypes.
- **Our Servers**: Basic list of servers collected from importing stat logs.
- **Seasons Basic Info**: If seasons are enabled this will display the start and end date of the season you are viewing.

## Match Reports 
- **Basic Summary**: Displays final score, total players, time limit, mutators used and server settings. Includes add match to watchlist and copy match perma link buttons.
- **Match Screenshot**: A recreated image of UT's scoreboard based on the match data, smartCTF and smartDOM are included.
- **Frags Summary**: Each players' frag stats for the match, Final Score and Events Per Minute have icons comparing each stat to the player's average for the matching gametype and map, there are 3 different tabs:
    * **Final Score**: includes playtime, score, frags, deaths, efficiency, Net, suicides, team kills, headshots, efficiency and TTL.
    * **Events Per Minute** displays match final score, frags, kills, deaths, suicides, team kills, and headshots.
    * **Player Match Records**: displays any personal records a player may have beaten with the same gametype and map combination for that season.
- **Capture The Flag Summary**: Each players' ctf stats split into four tabs:
    * **General**: Total grabs, pickups, drops, assists, covers, seals, captures, flag kills and carry time.
    * **Returns**: Flag returns by type such as, home base, mid, enemy base and close saves.
    * **Carry Time**: Total times flag was held by player, total carry time, max carry time, avg carry time, and min carry time.
    * **Player Match Records**: Any personal records a player may have gotten that match for the same season, gametype and map combination. 
  
- **Capture The Flag Caps**: Each cap that occurred during the match, split into two different tabs:
    * **Basic**: A simple table displaying who took the flag, total drops, covers, kills, suicides, capped by, travel time.
    * **Detailed**: Each flag capture has it's own section displaying who took the flag, capped the flag, cap time, carry time, time dropped, total drops, unique flag carriers, kills, suicides for each team during the capture period, and a list of events order by timestamp.
- **Domination Summary**: View total caps, control time, control percent, score time, stolen caps, stolen score, improter score, and the final UT score.
- **Domination Players Summary**: 9 different tabs, control percent(total percent of time the player had control of the point), control time, total caps, shortest time held, longest time held, total points(estimated), max points(estimated), stolen points(estimated), and stolen caps(estimated). Every tab displays all the players and each of the control points stats. Includes a graph to view real score over time, importer score over time, and a comparison between the importer and UT score.
- **Weapons Summary**: Four tabs:
    * **Kills**: Each players total kills with each weapon.
    * **Deaths**: How many times each player died to each weapon.
    * **Suicides**: How many times each player killed themselves while holding each weapon.
    * **Totals**: Total team kills, suicides, deaths, kills and kills per minute for each weapon used in that match.
- **Items Summary**: View the total amount each player picked up body armour, udamage, jump boots.
- **Special Events**: View the first blood player, killing sprees, and multi kills for each player, including each players' single best spree and mulit kill.
- **Match Frags Graph**: View kills, deaths, team kills, and team deaths over time in an interactive graph.
- **Kills Match Up**: Displays how many times each player killed each other.
- **Players Ping Summary**: View each players' minimum, average, and max pings.
- **Damage Summary**(Requires optional damage mutator): View each players' fall damage, drown damage, self damage, damage taken, and damage delt.
- **Player Weapon Damage**: (Requires optional damage mutator): Display a tab for each weapon and displays the total damage each player has done with that weapon.
- **Match JSON API Links**: Links for each of the available JSON fetch types.
- **Classic UTStats Weapon Stats**: (Requires original utstats mutators)Displays the original utstats weapon damage, and accuracy stats. Displays a tab for each weapon used during the match with total kills, deaths, shots, hits, accuracy and damage for each player.

## Match Screenshots System 
Website pages can display screenshots based on match data to recreate the scoreboards in Unreal Tournament.

## Player Profiles 
- **General Summary**: view basic totals, averages per match, and events per minute for All Time, Gametypes, and Maps. These are all generally frags related stats.
- **Activity Heatmaps** for: playtime, total matches, winrate, wins, draws, losses.
- **Capture The Flag Summary**: Lifetime, gametypes, map totals, match records(person best for each stat type), averages per match, and event per minute.
- **CTF League**: View a player's position in various ctf league tables for all time, gametypes, and maps.
- **Special Events**: Multi kills, killing sprees, stats tracked for all time, per gametype, and per map. As well as the standard totals for each event type you can now also see the average per match, and events per minute for each multi kill and spree. Average best spree, and average best multi kill are available in the match averages tab.
- **Weapons Summary**: Totals, averages per match, and events per minute for each weapon a player has used or been killed with. Stats also include most kills/deaths/suicides/team kills with each weapon. Data is tracked for all time, per gametype, per map, and per gametype + map combination.
- **Items Summary**: View total times picked up, match averages, and events per minute. Stats are tracked for all time, per gametype, and per map.
- **Recent Matches**: Seach a player's recent matches with filters for gametypes and maps.
- **Classic UTStats Weapon Stats**: Displays the original utstats totals for that player.

## Players Page
- **Player Search**: Search for players by name and order results by name, last active, score, frags, kills, deaths, suicides, efficiency, matches, and playtime(ascending and descending order).
## Records Page
- **Match Records**: View the top scores for each data type such as score, kills, headshots, best spree, best multi, total items picked up. Includes all time records and per gametype records.
- **Lifetime Records**: View the totals for every player for all time and per gametype, includes total score, kills, deaths, wins, draws, losses, winrate, first bloods, best spree, best multi kill, and item stats.
## Maps Page
- **Map Search**: Search for a map by name, and order results by name, last match, first match,  matches, or playtime(ascending amd descending order). Result are a basic list or a small card for each map including a screenshot.
## Map Page
- **Match Screenshot**: will display the required file name in the event no full or partial matches are found for an image.
- **Basic Summary**: First match date, last match data, total matches played, and total playtime.
- **Activity HeatMap**: Calendar heatmap for playtime, total matches, and total players.
- **Player Rankings**: View the classic utstats player rankings for the map.
- **Weapons Summary**: View all the weapon stats such as total deaths, kills, suicides, max kills, max deaths, max suicides, kills percentage, and kills per minute. Stats are tracked for all time and per gametype. The max stats are based on the total of all the players kills/deaths in a single match.
- **Player CTF League**: CTF league tables for each gametype and all time for the map.
- **Top Player Averages**: Match averages, and events per minute averages for each gametype and all time, includes general stats such as score, kills, frags, deaths, CTF stats such as flags taken, kills, drops, caps, Domination stats, Item Pickups, and special events such as double kills, to monster kills, killing sprees, to godlikes.
- **Player Totals**: All time, and per gametype includes, winrate, wins, draws, losses, playtime, matches played, frag stats, ctf stats, domination caps, item stats, and special events. 

## Watchlist Page
Displays your saved matches and players, you can add matches or players by clicking add to my watchlist buttons on match reports or player profiles. Data is saved to your browsers localstorage.
## Player Rankings System 
Players are rewarded points for certain events in matches and then divided by playtime, you can be compared with other players for unique gametypes, and maps. 
The values for these events are customizable in the admin area, you can also set time penalities to reduce player scores if they are under different playtimes, add minimum matches played before players are visible in a table, gametypes and maps have separate minimum matches played settings. 
## CTF League System 
Players can compete with each other to try and top a football inspired league table system awarding 3 points for a win, 1 point for a draw, and 0 points for a loss. There are multiple customizable settings like last active, max matches(only the most recent games in the range are counted) to prevent players who have just played the most matches from being on top of the table. There are tables for gametypes, maps, and lifetime(any ctf gametype and any map). This works best in a pug environment.
## Admin Control Panel
Admins can add ftp/sftp servers, adjust page settings, upload map screenshots, adjust ranking settings, recaclulate player totals, recalculate rankings, adjust ctf league settings, delete matches, merge players.
## SFTP & FTP Support
You can use both FTP and SFTP to download utstats logs in regular intervals, there is no limit to how many servers you can add. Each server also has customizable settings like: ignore duplicate logs, ignore bots, append team sizes to gametype names, minimum players, and minimum playtime.
## Customizable Pages 
Admins can decide what is displayed, how many of said item displays, and what display method such as table view or rich view.
## Basic Metadata
Each page, match report, player profile, map page, have unique info about them for better link sharing, matches is also display a simplified map screenshot of the match result in apps such as discord.

## Critical Vulnerability v1.2.0-v1.8.0(Next.js Website) React2Shell
Multiple version of node-ustats-lite were affected by React and Next.js vulnerability https://github.com/advisories/GHSA-9qr9-h5gf-34mp
**It's critical that you upgrade to prevent hijacks/attacks on your server.**
Affected node-utstats-lite Versions:
v1.8.0, v1.7.0_fix, v1.7.0, v1.6.0, v1.5.1, v1.5.0, v1.4.0, v1.3.0, v1.2.0

## Requirements 
- Node.js 24.15 or later.
- MYSQL Server (Version 2.5.1 or lower, or to use the mysqltosqlite tool)

## Mutator Notes
- If you are upgrading from a version prior to v1.5.1 you also need to update the utstats-lite-mutator.
- **Optional Mutator** If you are upgrading from a version older than v2.10.0 preview 6, and you where using the ustats lite damage mutator you also need to update the package [UTStats Lite Damage Mutator](https://github.com/scottadkin/UTStats-Lite-Damage/)

## Upgrade Restrictions
- Versions 1.0.0 -> 1.8.x are compatible with each other.(Next.js Website MYSQL).
- Versions 2.0.0 -> 2.x.x are compatible with each other.(Express.js Website MYSQL/SQLite)

## Installing Website
- Extract the contents of the archive into a folder.
- Open a terminal in the folder you extracted to.
- Run the command **npm install** to install all dependencies.
- Rename **config.example.mjs** to **config.mjs** 
- If you are using an **ARM OS** you will have to follow this(https://github.com/Automattic/node-canvas?tab=readme-ov-file#compiling) additional step to get the canvas package to install otherwise you will get an error message.
- Run the command **node install.mjs** to create the database and other settings.

## How to change website port
- Open confi.mjs and edit **websitePort** accordingly, you have to restart the website for the changes to take effect.

## Starting The Website
- Open a terminal in the folder you installed to.
- Run the command **node app.mjs** to start the website.
- Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.
- To Create an admin account go to [http://localhost:3000/register](http://localhost:3000/register), the first account is auto activated, every following account needs to be activated.
- To Login go to [http://localhost:3000/login](http://localhost:3000/login)
- To go to the admin area go to [http://localhost:3000/admin](http://localhost:3000/admin)
- In the admin you can then add S/FTP servers to the importer list. <img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/72ec2c41-c008-4b6d-8c65-170381aa7a05" />

- If you want to separate gametypes by team sizes, for example CTF 1v1, CTF 2v2 there is now a setting for each ftp server and logs folder called **append team sizes**, if the all teams have the same amount of players the importer will now append the team sizes to the end of the gametype to keep rankings/records separate. 

## Running The Log Importer
- Open a terminal in the folder you installed to.
- Run the command **node importer.mjs**.

## Optional Damage Mutator
- Current test build(December 2026)
The mutator now tracks weapon damage, it's most reliable for hitscan weapons with some additional simple checks for projectiles in the hope of not being too resource heavy for pug servers like the original utstats. Flak Cannon primary fire and Ripper primary fire both have the same damage type, if you shot one of these weapons and switched to the other it will be counted for that weapon instead. If you use a mutator that changes the damage type you can edit the utstatslitedamage config file and change their damage type to match the new ones.

Mutator now includes options to only log weapon damage and skip the additional stats show below in v1.0 screenshot.

- V1.0
You can enable basic damage tracking for players by adding [this mutator](https://github.com/scottadkin/UTStats-Lite-Damage)
So far there is only match player data displayed for damage, here is an example of what data is tracked.
<img width="987" height="589" alt="image" src="https://github.com/user-attachments/assets/3c440825-24f5-451e-b427-b1fabd9c2178" />

