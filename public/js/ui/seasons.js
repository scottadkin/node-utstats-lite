
function createObjectStatRow(s, urlBase){

    const url = `${urlBase}${s.target_id}`;
    return [
        {url, "display": s.name, "value": s.name.toLowerCase(), "className": "text-left"},
        {url, "value": s.total_players},
        {url,"display": toDateString(s.first_match, TIME_ZONE, true),"value": s.first_match, "className": "date"},
        {url,"display": toDateString(s.last_match, TIME_ZONE, true),"value": s.last_match, "className": "date"},
        {url,"value": s.matches},
        {url,"display": toPlaytime(s.playtime), "value": s.playtime, "className": "playtime"},
        
    ];
}

class SeasonPage{

    constructor(basicInfo, objectStats, bSkipSeasonLinks, pageSettings, 
        pageLayout, socialSettings, welcomeMessageSettings, recentMatches,
        mostActivePlayers, activityHeatmapDefaultSetting, screenshotData,
        datesData, weaponTotals, seasonObjectTotals
    ){


        this.parent = document.querySelector("#root");
        this.wrapper = UIDiv();
        this.basicInfo = basicInfo;
        this.objectStats = objectStats;
        this.bSkipSeasonLinks = bSkipSeasonLinks;
        this.datesData = datesData;
        this.weaponTotals = weaponTotals;

        this.pageLayout = pageLayout;
        this.pageSettings = pageSettings;
        this.socialSettings = socialSettings;
        this.welcomeMessageSettings = welcomeMessageSettings;
        this.recentMatches = recentMatches;
        this.mostActivePlayers = mostActivePlayers;
        this.activityHeatmapDefaultSetting = activityHeatmapDefaultSetting;
        this.screenshotData = screenshotData;
        this.seasonObjectTotals = seasonObjectTotals;

        this.renderElems();
    }

    addComponent(elems, settingName, layoutName, createCallback){

        if(this.pageSettings[settingName]){

            const content = createCallback();
            const compIndex = getPageComponentIndex(this.pageLayout, layoutName);

            if(compIndex === null) throw new Error(`failed to get ${layoutName} component index`);

            if(content !== null){
                elems[compIndex] = content;
            }
        }
    }

    getMonthsData(monthIndex, year){

        const monthsData = this.datesData.filter((d) =>{
            return d.type === 'month' && parseInt(d.key) === monthIndex;
        })


        for(let i = 0; i < monthsData.length; i++){

            const m = monthsData[i];
            if(parseInt(m.key) === monthIndex && m.year == year) return m.total_matches;

        }
  
        return 0;
    }

    getDatesBarDataMonths(){

        const uniqueYears = [...new Set(this.datesData.map((d) => { return parseInt(d.year)}))];

        uniqueYears.splice(uniqueYears.indexOf(0), 1);
        uniqueYears.sort().reverse();
    
        const data = [];
        const labels = [];

        for(let i = 0; i < 12; i++){
            labels.push(getMonthName(i));
        }

            
        for(let x = 0; x < uniqueYears.length; x++){

            const year = uniqueYears[x];

            const currentYear = [];

            for(let i = 0; i < 12; i++){
                currentYear.push(this.getMonthsData(i, year));
            }
            
            data.push({"name": year.toString(), "data": currentYear});
        }
       
        return {
            "title": "Matches Played By Month",
            "yAxisLabel": "Activity",
            data,
            "dataTitles": labels
        };
    }

    getDaysTotal(data, index){

        for(let i = 0; i < data.length; i++){

            if(data[i].key == index) return data[i].total_matches;
        }

        return 0;
    }

    getDatesBarDataDayOfWeek(){

        const data = [];

        const labels = [];

        for(let i = 0; i < 7; i++){

            labels.push(getDayName(i));
        }


        const targetData = this.datesData.filter((d) =>{
            return d.type === "dow";
        });

        targetData.sort((a, b) =>{
            a = a.key;
            b = b.key;

            if(a < b){
                return -1;
            }else if(a > b){
                return 1;
            }
            return 0;
        });


        const daysData = [];

        for(let i = 0; i < 7; i++){

            daysData[i] = this.getDaysTotal(targetData, i);
        }

        data.push({"name": "Matches Played", "data": daysData});


        return {
            "title": "Matches Played By Day Of Week",
            "yAxisLabel": "Activity",
            data,
            "dataTitles": labels
        };
    }



    getDayOfMonthTotals(data, id){

        for(let i = 0; i < data.length; i++){

            const dom = parseInt(data[i].key);

            if(dom == id) return data[i].total_matches;
        }

        return 0;
    }

    getDatesBarDataDayOfMonth(){

        const data = [];
        const dataTitles = [];

        const targetData = this.datesData.filter((d) =>{
            return d.type === "dom";
        });


        targetData.sort((a, b) =>{
            a = a.key;
            b = b.key;

            if(a < b){
                return -1;
            }else if(a > b){
                return 1;
            }
            return 0;
        })


        for(let i = 1; i < 32; i++){

            dataTitles.push(`${i}${getOrdinal(i)}`);
            data.push(this.getDayOfMonthTotals(targetData, i));
        }

        return {
            "title": "Matches Played By Day Of Month",
            "yAxisLabel": "Activity",
            "data": [{"name": "Matches Played", data}],
            dataTitles
        };
    }


    getDatesHourTotal(hour){

        for(let i = 0; i < this.datesData.length; i++){

            const d = this.datesData[i];
            if(d.type !== "hour") continue;

            if(parseInt(d.key) === hour) return d.total_matches;
        }

        return 0;
    }

    getDatesDataByHour(){

        const data = [];
        const dataTitles = [];

        for(let i = 0; i < 24; i++){

            dataTitles.push(`${(i < 10) ?  `0${i}`: i}:00`);
            data.push(this.getDatesHourTotal(i));
        }

        return {
            "title": "Matches Played By Hour Of Day(UTC)",
            "yAxisLabel": "Activity",
            "data": [{"name": "Matches Played", data}],
            dataTitles
        }
    }

    renderElems(){

        const elems = [];

        this.addComponent(elems, "Display Welcome Message", "Welcome Message", () =>{
            return this.createWelcomeMessage();
        });
      
        this.addComponent(elems, "Display Season Info", "Season Info", () =>{
            return this.createSeasonInfo();
        });
      

        this.addComponent(elems, "Display Recent Matches", "Recent Matches", () =>{
            return this.createRecentMatches();
        });

        this.addComponent(elems, "Display Social Media", "Social Media", () =>{
            return this.createSocials();
        });

        this.addComponent(elems, "Display Servers", "Servers", () =>{

            return this.createServerList();
        });

        this.addComponent(elems, "Display Most Played Gametypes", "Most Played Gametypes", () =>{

            return this.createGametypeList();
        })


        this.addComponent(elems, "Display Most Played Maps", "Most Played Maps", () =>{
            return this.createMapsList();
        })


        this.addComponent(elems, "Display Most Active Players", "Most Active Players", () =>{

            return this.createMostActivePlayers();
        });

        this.addComponent(elems, "Display Activity Heatmap", "Activity Heatmap", () =>{

            return this.createActivityHeatMap();
        });

        this.addComponent(elems, "Display Activity Graph", "Activity Graph", () =>{

            return this.createActivityGraph();
        });

        this.addComponent(elems, "Display Latest Screenshot", "Latest Screenshot", () =>{

            return this.createMatchScreenshot();
        });


        this.addComponent(elems, "Display Weapon Totals", "Weapon Totals", () =>{

            return this.createWeaponTotals();
        });

        for(let i = 0; i < elems.length; i++){

            if(elems[i] === undefined) continue;

            this.wrapper.append(elems[i]);
        }

       

        this.parent.append(this.wrapper);
    }

    createWelcomeMessage(){

        const title = this.welcomeMessageSettings["Welcome Title"];
        const message = this.welcomeMessageSettings["Welcome Message"];

        if(title === "" || message === "&#34;&#34;") return null;

        const wrapper = UIDiv();

        UIHeader(wrapper, title, "welcome");
        const messageElem = UIDiv("welcome-message");

        if(message.length > 0){
            messageElem.innerHTML = message;
        }else{
            messageElem.innerHTML = "";
        }

        wrapper.append(messageElem);
        return wrapper;
    }


    createSeasonInfo(){

        const infoContent = [];


        const list = [];
        
        if(this.basicInfo.start_date !== null){
            list.push([`Start Date `, UIB(toDateString(this.basicInfo.start_date, TIME_ZONE, true))]);
        }

        if(this.basicInfo.end_date !== null){
            list.push([`End Date `, UIB(toDateString(this.basicInfo.end_date ?? new Date(Date.now()), TIME_ZONE, true))]);
        }

        if(this.seasonObjectTotals !== null){

            list.push(
                [`Matches Played `, UIB(this.seasonObjectTotals.matches)],
                [`Players `, UIB(this.seasonObjectTotals.total_players)],
                [`First Match `, UIB(toDateString(this.seasonObjectTotals.first_match, TIME_ZONE, true))],
                [`Latest Match `, UIB(toDateString(this.seasonObjectTotals.last_match, TIME_ZONE, true))],
            );
        }else{
            list.push([
                "No matches have been imported yet."
            ]);
        }

        infoContent.push(
            UIUnorderedList([
                ...list,
            ])
        );


        const info = new UIInfo(null, infoContent);

        const elems = info.createElems();

        const wrapper = UIDiv();

        UIHeader(wrapper, this.basicInfo.name, "basic-info");
        wrapper.append(elems);

        return wrapper;
    }

    createRecentMatches(){

        const displayMode = this.pageSettings["Recent Matches Display Mode"];

        if(this.recentMatches.total === 0) return;

        const wrapper = UIDiv();
        wrapper.id = "home-recent-matches";
        UIHeader(wrapper, "Recent Matches","recent-matches");

        if(displayMode === "default"){
            new MatchesRichView(wrapper, this.recentMatches, this.basicInfo.id, this.bSkipSeasonLinks);
        }else{
            renderMatchesTable(wrapper, this.recentMatches, false, false, this.basicInfo.id, this.bSkipSeasonLinks);
        }

        return wrapper;
    }

    createSocials(){

        const settings = this.socialSettings;

        const keys = [
            "Discord Link",
            "Twitch Link",
            "Youtube Link",
        ];

        let bFoundLink = "";

        for(let i = 0; i < keys.length; i++){

            if(settings[keys[i]] !== ""){
                bFoundLink = true;
                break;
            }
        }

        if(!bFoundLink) return;

        const wrapper = UIDiv("text-center");
        UIHeader(wrapper, "Find Us On Social Media", "social-media");


        if(settings["Discord Link"] !== ""){
            UISocial(wrapper, settings["Discord Link"], "discordicon.svg");
        }


        if(settings["Twitch Link"] !== ""){
            UISocial(wrapper, settings["Twitch Link"], "twitchicon.svg");
        }

        if(settings["Youtube Link"] !== ""){
            UISocial(wrapper, settings["Youtube Link"], "youtubeicon.svg");
        }

        if(settings["External Site"] !== ""){

            UIHeader(wrapper, "Find Us On Our Website","external-link");

            const link = document.createElement("a");
            link.href = settings["External Site"];
            link.className = "bold"
            link.append(settings["External Site"]);

            new UIInfo(wrapper, [`We also have another website you may like to visit `, link]);

        }

        return wrapper;
    }

    createServerList(){
        return this.createObjectList("Most Active Servers", "servers", "sid","most-active-servers")
    }


    createGametypeList(){
        return this.createObjectList("Most Active Gametypes", "gametypes", "gid","most-active-gametypes");
    }

    createObjectList(title, objectStatsKey, urlKey, headerId){

        const tableOptions = {
            "className": "t-width-1",
            "sortBy": 1,
            "bAscOrder": false,
            "headers": ["Name", "Unique Players", "First Match", "Last Match", "Total Matches", "Total Playtime"].map((h) =>{
                return {"display": h}
            })
        };

        const wrapper = UIDiv();
        const rows = [];

        let urlBase = `/matches/?${urlKey}=`;

        if(!this.bSkipSeasonLinks){
            urlBase = `/season/${this.basicInfo.id}${urlBase}`;
        }

        for(let i = 0; i < this.objectStats[objectStatsKey].length; i++){

            const g = this.objectStats[objectStatsKey][i];

            rows.push(createObjectStatRow(g, urlBase));
        }

        if(rows.length === 0) return;

        new UIHeader(wrapper, title, headerId);
        new TESTUITable(wrapper, tableOptions, rows);

        return wrapper;
    }

    createMapsList(){

        if(this.objectStats.maps.length === 0) return;

        const wrapper = UIDiv();

        new UIHeader(wrapper, "Most Active Maps", "most-active-maps");
        
        if(this.pageSettings["Most Played Maps Display Mode"] === "default"){

            const testMaps = UIDiv(`new-rich-wrapper`);

            const maps = this.objectStats.maps;

            for(let i = 0; i < maps.length; i++){

                const m = maps[i];

                const url = (this.bSkipSeasonLinks) ? 
                `/map/${m.target_id}` : 
                `/season/${this.basicInfo.id}/map/${m.target_id}`;

                testMaps.append(UIRichMapBox(m, url));
            }

            wrapper.append(testMaps);
            return wrapper;

        }else{


            return this.createObjectList("Most Active Maps", "maps", "mid", "most-active-maps");

        }
    }

    createMostActivePlayers(){

        if(this.mostActivePlayers.length === 0) return;

        const wrapper = UIDiv();

        UIHeader(wrapper, "Most Active Players", "most-active-players");

        const rows = [];

        for(let i = 0; i < this.mostActivePlayers.length; i++){

            const d = this.mostActivePlayers[i];

            const playerLink = UIPlayerLink({
                "playerId": d.id,
                "name": d.name,
                "country": d.country,
                "bTableElem": true,
                "seasonId": this.basicInfo.id,
                "bSkipSeasonLinks": this.bSkipSeasonLinks
            });

            rows.push([
                {"value": d.name.toLowerCase(), "display": playerLink, "bSkipTD": true},
                {"display": toDateString(d.last_active, TIME_ZONE, true), "value": d.last_active, "className": "date"},
                {"value": d.total_matches},
                {"value": ignore0(d.wins)},
                {"value": d.playtime, "display": toPlaytime(d.playtime), "className": "playtime"},
            ]);
        }

        const table = new TESTUITable(wrapper, {
            "headers": [
                {"display": "Name"}, 
                {"display": "Last Active"}, 
                {"display": "Matches Played"}, 
                {"display": "Wins"}, 
                {"display": "Total Playtime"}
            ],
            "className": "t-width-1",
            "bNoSort": true
        }, rows);

        return wrapper;
    }

    createActivityHeatMap(){

        const wrapper = UIDiv();

        let startDate = new Date(Date.now());

        if(this.basicInfo.id !== 0){

            const endDate = new Date(this.basicInfo.end_date);
  
            if(startDate > endDate){
                startDate = endDate;
            }

        }

        
        new UIMatchesActivtyHeatmap(wrapper, {
            "header": "Activity HeatMap", 
            "headerId": "heatmap",
            "gametype": 0,
            "map": 0, 
            "defaultMode": this.activityHeatmapDefaultSetting,
            "jsonURL": `/json/activity-heatmap-data/`,
            "seasonId": this.basicInfo.id,
            "overrideDate": startDate
        });

        

        return wrapper;
    }


    createActivityGraph(){

        const wrapper = UIDiv();
        UIHeader(wrapper,"Activity Graph","activity-graph");

        const graphWrapper = UIDiv("new-canvas");

        const test = new BarChartGraph(graphWrapper, "test-1", 1280, 720, [
            this.getDatesBarDataDayOfMonth(),
            this.getDatesBarDataDayOfWeek(),
            this.getDatesBarDataMonths(),
            this.getDatesDataByHour()

        ],{"bNoXAxisLabels": false});

        wrapper.append(graphWrapper);
        return wrapper;
    }

    createMatchScreenshot(){

        const wrapper = UIDiv();

        UIMatchScreenshot(wrapper, this.screenshotData, true, "latest-sshot");

        return wrapper;
    }
    

    createWeaponTotals(){

        if(this.weaponTotals.length === 0) return;
        const wrapper = UIDiv();
        UIHeader(wrapper, "Weapon Totals", "weapon-totals");
        
        new UISeasonWeaponTotals(wrapper, this.weaponTotals);


        return wrapper;
    }

 
}


function UISeasonStat(label, value){

    const elem = UIDiv("season-stat");
    const labelElem = UIDiv("season-stat-label");
    labelElem.append(label);

    const valueElem = UIDiv("season-stat-value");
    valueElem.append(value);

    elem.append(labelElem, valueElem);
    return elem;
}

function UISeasonInfo(parent, data){

    const wrapper = UIDiv("season-info");
    parent.append(wrapper);


    const ssw = UIDiv("season-stat-wrapper");
    wrapper.append(ssw);

    const test = UIDiv("season-name");
    test.append(data.name);

    ssw.append(test);
    ssw.append(UISeasonStat("Start Date", toDateString(data.start_date, TIME_ZONE, true)));
    ssw.append(UISeasonStat("End Date", toDateString(data.end_date, TIME_ZONE, true)));
    ssw.append(UISeasonStat("Total Matches", data.total_matches));

    ssw.append(UISeasonStat(`Total Players`, data.total_players));
    ssw.append(UISeasonStat(`Total Playtime`, toPlaytime(data.total_playtime)));
}


class UISeasonWeaponTotals{

    constructor(parent, data){

        this.parent = parent;
        this.data = data;
        this.selectedGametype = 0;

        this.createElems();
    }

    createTabs(){

        const options = [];

        const uniqueGametypes = {};

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(d.gametype_id === 0) continue;

            uniqueGametypes[d.gametype_id] = d.gametype_name;
        }

        for(const [key, value] of Object.entries(uniqueGametypes)){
            options.push({"display": value, "value": key});
        }

        options.sort((a, b) =>{
            a = a.display.toLowerCase();
            b = b.display.toLowerCase();

            if(a < b){
                return -1;
            }else if(a > b){
                return 1;
            }
            return 0;
        });

        options.unshift({"display": "All Time", "value": 0});

        this.tabs = new UITabs(this.parent, options, this.selectedGametype);
        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{
            this.selectedGametype = parseInt(e.detail.newTab);
            this.render();
        });
    }

    createElems(){

        this.createTabs();

        const headers = [
            "Weapon", "Matches", "Playtime",
            "Team Kills", "Suicides", "Kills", 
            "Deaths", "Efficiency", "% Of Kills", "KPM", "Max Kills(P)", "Max Kills"
        ].map((h) =>{ return {"display": h}});

        headers[9].display = document.createElement("span");
        new UIBasicMouseOver(headers[9].display, null, "Kills Per Minute");
        headers[9].display.append("KPM");

        headers[10].display = document.createElement("span");
        new UIBasicMouseOver(headers[10].display, "Max Kills(Single Player)", "The most amount of kills a single player got in a match.");
        headers[10].display.append("Max Kills(P)");

        headers[11].display = document.createElement("span");
        new UIBasicMouseOver(headers[11].display, "Max Total Kills", "The most amount of total kills in a single match.");
        headers[11].display.append("Max Kills");

        this.table = new TESTUITable(this.parent, {headers}, []);


        
        this.render();
    }

    getSelectedData(){

        const found = [];

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(d.gametype_id !== this.selectedGametype) continue;
            found.push(d);
        }
        return found;
    }

    render(){

        const data = this.getSelectedData();

        let totalKills = 0;

        for(let i = 0; i < data.length; i++){

            totalKills += data[i].kills;
        }

        
        const rows = data.map((d) =>{

            let kp = 0;

            if(d.kills > 0 && totalKills > 0){
                kp = d.kills / totalKills * 100;
            }

            return [
                {"display": d.name, "value": d.name.toLowerCase(), "className": "text-left"},
                {"value": d.total_matches},
                {"display": toPlaytime(d.total_playtime, true), "value": d.total_playtime, "className": "playtime tiny-font"},
                {"display": ignore0(d.team_kills), "value": d.team_kills},
                {"display": ignore0(d.suicides), "value": d.suicides},
                {"display": ignore0(d.kills), "value": d.kills},
                {"display": ignore0(d.deaths), "value": d.deaths},
                {"display": `${d.efficiency.toFixed(2)}%`, "value": d.efficiency},
                {"display": `${kp.toFixed(3)}%`, "value": kp},
                {"display": d.kills_per_min.toFixed(2), "value": d.kills_per_min},
                {"display": d.max_kills, "value": d.max_kills},
                {"display": d.max_total_kills, "value": d.max_total_kills},
            ];
        });

        this.table.updateRows(rows);
    }
}

class SeasonsPage{

    constructor(data, mostPlayedMaps){

        this.parent = document.querySelector("#root");

        this.wrapper = UIDiv();

        UIHeader(this.wrapper, "Seasons");

        this.data = data;
        
        this.mostPlayedMaps = mostPlayedMaps;
  

        this.parent.append(this.wrapper);

        this.renderTestRichView();
        //this.renderBasicList();
    }

    renderTestRichView(){

        //this.wrapper.innerHTML = ``;

        const now = new Date();

        const nowISO = now.toISOString();


        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            const bActive = nowISO >= d.start_date && nowISO < d.end_date;

            const link = document.createElement("a");
            link.href = `/season/${d.id}/`;

            

            this.wrapper.append(UIInfoBox(d.name, [
                UIInfoBoxLV("Start Date", toDateString(d.start_date, TIME_ZONE)),
                UIInfoBoxLV("End Date", toDateString(d.end_date, TIME_ZONE)),
                UIInfoBoxLV("Playtime", toPlaytime(d.total_playtime)),
                UIInfoBoxLV("Matches Played", d.total_matches),
                UIInfoBoxLV("Unique Players", d.total_players)
            ]));
            //this.wrapper.append(link);
        }
    }

    renderBasicList(){


        const tableOptions = {
            "className": "t-width-1",
            "headers": [
                {"display": "Name"},
                {"display": "Start Date"},
                {"display": "End Date"},
                {"display": "Total Matches"},
                {"display": "Total Players"},
                {"display": "Total Playtime"},
            ]
        };


        const rows = this.data.map((d) =>{

            const a = document.createElement("a");
            a.href = `/season/${d.id}`;
            a.append(d.name);
            return [
                {"display": a, "value": d.name, "className": "text-left"},
                {"value": d.start_date, "display": toDateString(d.start_date, TIME_ZONE, true), "className": "date"},
                {"value": d.end_date, "display": toDateString(d.end_date, TIME_ZONE, true), "className": "date"},
                {"value": d.total_matches},
                {"value": d.total_players},
                {"value": toPlaytime(d.total_playtime), "className": "playtime"},
            ]
        });

        new TESTUITable(this.wrapper, tableOptions, rows);


    }
}

function UISocial(parent, url, icon){

    const elem = document.createElement("a");
    elem.href = url;
    elem.target = "_blank";
    
    const img = document.createElement("img");
    img.src = `/images/${icon}`;
    img.className = "social-media-icon";
    img.alt = "social-icon";

    elem.append(img);
    parent.append(elem);
 
}