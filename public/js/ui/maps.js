class MapsSearchForm{

    constructor(parent, nameSearch, sortBy, order, displayMode, page, perPage, maps, 
        totalMatches, seasonId, bSkipSeasonLinks){

        this.parent = document.querySelector(parent);
        this.nameSearch = decodeHTML(nameSearch);
        this.displayMode = displayMode;
        this.perPage = perPage;
        this.page = page;
        this.sortBy = sortBy;
        this.order = order;
        this.seasonId = parseInt(seasonId);
        this.bSkipSeasonLinks = bSkipSeasonLinks;

        this.displayModes = [
            {"display": "Default", "value": "default"},
            {"display": "Table", "value": "table"},
        ];

        this.createForm(); 

        this.resultWrapper = UIDiv();

        this.parent.append(this.resultWrapper);

        this.maps = maps;
        this.totalMatches = totalMatches;
        this.renderResults();
    }

    renderResults(){

        this.resultWrapper.innerHTML = ``;

        const display = new MapListDisplay(
            this.resultWrapper,
            this.maps, 
            this.nameSearch, 
            this.displayMode,
            this.sortBy,
            this.order,
            this.seasonId,
            this.bSkipSeasonLinks
        );   

   
        this.pagination = new UIPagination(
            this.resultWrapper, 
            `${this.getUrl()}&perPage=${this.perPage}&page=`,
            this.totalMatches,
            this.perPage,
            this.page
        );
    }

    async loadData(){

        try{

            const name = encodeURIComponent(this.nameSearch);

            let url = `/json/map-search/?name=${name}`;
            url += `&order=${this.order}&sortBy=${this.sortBy}`;
            url += `&page=${this.page}&perPage=${this.perPage}`;

            const req = await fetch(`${url}&season=${this.seasonId}`);
            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);


            this.maps = res.maps;
            this.totalMatches = res.totalMatches;

            this.renderResults();

        }catch(err){
            console.trace(err);
            new UINotification( "error", "Failed To Load Data", err.toString());
        }
    }

    createSortBySelect(parent){

        const options = [
            {"display": "Name", "value": "name"},
            {"display": "First Match", "value": "first_match"},
            {"display": "Last Match", "value": "last_match"},
            {"display": "Matches", "value": "matches"},
            {"display": "Playtime", "value": "playtime"},
            {"display": "Unique Players", "value": "total_players"},
        ];  

        const elem = new UISelect(parent, options, this.sortBy, (e) =>{
            this.sortBy = e;
            this.updateUrl();
            this.loadData();
        });
    }

    createForm(){

        this.form = UIDiv("form")

        const nameRow = UIDiv("form-row");

        const nameLabel = UILabel("Name", "name");
   
        const nameElem = UIInput("text", "name", this.nameSearch, "Search for a map...", (e) =>{
            this.nameSearch = e;
            this.updateUrl();
            this.loadData();
        })

        nameRow.append(nameLabel, nameElem);

        this.form.append(nameRow);

        const sortByRow = UIDiv("form-row");
        sortByRow.append(UILabel("Sort By"));


        this.createSortBySelect(sortByRow);


        const orderRow = UIDiv("form-row");
        orderRow.append(UILabel("Order"));

        new UIOrderSelect(orderRow, this.order, (e) =>{
            this.order = e;
            this.updateUrl();
            this.loadData();
        });

        this.form.append(sortByRow, orderRow);

        const displayRow = UIDiv("form-row");

        const displayLabel = UILabel("Display Mode", "display");

        displayRow.append(displayLabel);

        const displayElem = new UISelect(displayRow, this.displayModes, this.displayMode, (e) =>{
            this.displayMode = e;
            this.updateUrl();
            this.renderResults();
        }, "display");

        this.form.append(displayRow);

        this.parent.append(this.form);

    }

    getUrl(){

        let url = ``;

        if(!this.bSkipSeasonLinks){
            url += `/season/${this.seasonId}/maps/`;
        }else{
            url += `/maps/`;
        }

        url += `?name=${this.nameSearch}`;

        url += `&display=${this.displayMode}`;
        url += `&sortBy=${this.sortBy}`;
        url += `&order=${this.order}`;

        return url;

    }
    updateUrl(){
        

        

        history.pushState(
            {},"",
            this.getUrl());
    }
}


class MapListDisplay{

    constructor(parent, data, nameSearch, displayMode, sortBy, order, seasonId, bSkipSeasonLinks){

        if(data.length === 0){

            const content = [];
            
            if(nameSearch !== ""){
                content.push(`No maps found when searching for "${nameSearch}"`);
            }else{
                content.push(`No maps in database.`);
            }

            new UIInfo(parent, content);
            return;   
        }

        this.seasonId = parseInt(seasonId);

        this.nameSearch = nameSearch; 
        this.parent = parent;
        this.data = data;
        this.displayMode = displayMode.toLowerCase();     
        this.sortBy = sortBy;
        this.bAscOrder = order === "ASC";
        this.bSkipSeasonLinks = bSkipSeasonLinks;


        if(this.displayMode === "table") this.renderTable();
        if(this.displayMode === "default") this.renderRichView();

        
    }

    headerToKey(header){

        const headerNames = {
            "Name": "name", 
            "First": "first_match", 
            "Last": "last_match", 
            "Matches": "matches", 
            "Playtime": "playtime",
            "Unique Players": "total_players"
        };

        return headerNames[header] ?? "unknown";

    }

    getMapUrl(mapId){

        if(this.bSkipSeasonLinks) return `/map/${mapId}`;

        return `/season/${this.seasonId}/map/${mapId}`
    }

    createRows(){

        const rows = [];

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            const url = this.getMapUrl(d.id);

            rows.push([
                {"display": d.name, "value": d.name.toLowerCase(), "className": "text-left", url},
                {"value": d.first_match, "display": toDateString(d.first_match, TIME_ZONE, true), "className": "date", url},
                {"value": d.last_match, "display": toDateString(d.last_match, TIME_ZONE, true), "className": "date", url},
                {"value": d.total_players, url},
                {"value": d.matches, url},
                {"value": d.playtime, "display": toPlaytime(d.playtime), "className": "playtime", url}
            ]);
        }

        return rows;
    }

    renderTable(){

  
        const headers = ["Name", "First", "Last", "Unique Players", "Matches", "Playtime"];


        const tableOptions = {
            "className": "t-width-1",
            "bNoSort": true,
            "headers": headers.map((h) =>{ 
                return {"display": h, "callback": () =>{ 

                    const targetKey = this.headerToKey(h);

                    if(targetKey === this.sortBy){
                        this.bAscOrder = !this.bAscOrder;
                    }else{
                        this.bAscOrder = true;
                    }
       
                    this.sortBy = targetKey;

                    const order = (this.bAscOrder) ? "ASC" : "DESC";

                    let url = ``;

                    if(this.bSkipSeasonLinks){
                        url += `/maps/`;
                    }else{
                        url += `/season/${this.seasonId}/maps/`;
                    }
                    window.location = `${url}?name=${this.nameSearch}&display=${this.displayMode}&sortBy=${this.sortBy}&order=${order}`;
         
                }
            }
         })};

        this.table = new TESTUITable(this.parent, tableOptions, this.createRows());
    }

    renderRichView(){

        const wrapper = UIDiv("new-rich-wrapper");
        this.parent.append(wrapper);

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            let url = ``;

            if(this.bSkipSeasonLinks){
                url = `/map/${d.id}`;
            }else{
                url = `/season/${this.seasonId}/map/${d.id}`;
            }

            wrapper.append(UIRichMapBox(d, url));
        }
    }
}

function UIMapImage(parent, data){

    parent = document.querySelector(parent);

    const wrapper = UIDiv("text-center");

    if(!data.b_found_full){

        if(!data.b_partial_full){

            wrapper.className = "error";
            wrapper.append(
                `Map doesn't have a screenshot, required screenshot name is: `, 
                UIB(`${data.image_name}.jpg`), 
                UIBr()
            );

        }else{
            wrapper.className = "info";

            const infoText = UIDiv("info-text");
            infoText.append(
                `A partial match of `,UIB(data.image_name),` was found and the website will use this image instead of default.jpg.`, 
                UIBr(),
                `If you wish to add an exact matching screenshot for this map the name required is `, UIB(`${data.image_name}.jpg`), UIBr()
            );
            const img = document.createElement("img");
            img.className = "map-sshot";
            img.src = `/images/maps/${data.fullsize_image}.jpg`;
            img.alt = "Map Screenshot";

            const imgWrapper = UIDiv("text-center");
            imgWrapper.append(img);

            wrapper.append(infoText, imgWrapper);
        }

    }else{

        const img = document.createElement("img");
        img.className = "map-sshot";
        img.src = `/images/maps/${data.fullsize_image}.jpg`;
        img.alt = "Map Screenshot";

        wrapper.append(img);
    }

    parent.append(wrapper);
}

function UIMapBasicSummary(parent, data){

    parent = document.querySelector(parent);

    UIHeader(parent, "Basic Summary", "basic");

    const headers = ["First Match", "Last Match", "Matches Played", "Playtime"];

    const row = [
        {"display": toDateString(data.first_match, TIME_ZONE), "value": data.first_match, "className": "date"},
        {"display": toDateString(data.last_match, TIME_ZONE), "value": data.last_match, "className": "date"},
        {"value": data.matches},
        {"display": toPlaytime(data.playtime), "value": data.playtime, "className": "date"},
    ];

    const tableOptions = {
        "className": "t-width-1",
        "headers": headers.map((h) =>{ return {"display": h}})
    };

    new TESTUITable(parent, tableOptions, [row]);

}


class UIMapRecentMatches{

    constructor(parent, mapId, seasonId, bSkipSeasonLinks){

        this.parent = document.querySelector(parent);
        this.mapId = parseInt(mapId);
        this.seasonId = parseInt(seasonId);
        if(this.seasonId !== this.seasonId) throw new Error(`SeasonId must be a valid integer`);

        this.page = 1;
        this.perPage = 25;

        this.data = [];
        this.totalMatches = 0;
        this.bSkipSeasonLinks = bSkipSeasonLinks;


        UIHeader(this.parent, "Recent Matches", "recent-matches");
        this.wrapper = UIDiv();
        this.wrapper.id = "map-recent-matches";
        this.parent.append(this.wrapper);

        this.pagination = new UIPagination(this.wrapper, async (newPage) =>{
            this.page = newPage;
            await this.loadData();
        }, this.totalMatches, this.perPage, this.page);
    

        this.loadData();
    }

    async loadData(){

        try{
            
            const req = await fetch(`/json/map-recent-matches/?id=${this.mapId}&season=${this.seasonId}&page=${this.page}&perPage=${this.perPage}`);

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            this.data = res.data;
            this.totalMatches = res.totalResults;

            this.render();

        }catch(err){
            console.trace(err);
            new UINotification( "error", "Failed To Load Recent Matches", err.toString());
        }
    }


    render(){

        this.wrapper.innerHTML = ``;
        
        renderMatchesTable("#map-recent-matches", {"data": this.data}, true, true, this.seasonId, this.bSkipSeasonLinks);
   
        this.pagination.updateResults(this.page, this.totalMatches, this.perPage);
        
    }
}


class UIMapWeaponsSummary{

    constructor(parent, data){

        if(data === null) return;
        this.parent = document.querySelector(parent);
        this.data = data;
        this.selectedGametype = 0;

        this.totals = {};

        this.setTotals();

        this.createElems();
        this.renderTable();
        
    }

    updateTotal(gametypeId, currentData){

        this.totals[gametypeId].kills += currentData.kills;
        this.totals[gametypeId].deaths += currentData.deaths;
        this.totals[gametypeId].suicides += currentData.suicides;
        this.totals[gametypeId].teamKills += currentData.team_kills;
    }

    setTotals(){

        const uniqueGametypes = new Set();

        this.gametypes = [];

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];
            const gametypeId = d.gametype_id;

            if(!uniqueGametypes.has(gametypeId)){
                uniqueGametypes.add(gametypeId);
                this.gametypes.push({"display": d.gametype_name, "value": gametypeId});
            }

            if(this.totals[gametypeId] === undefined){
                this.totals[gametypeId] = {
                    "kills": 0,
                    "deaths": 0,
                    "suicides": 0,
                    "teamKills": 0
                };
            }

            this.updateTotal(gametypeId, d);
    
        }


    }

    createElems(){

        UIHeader(this.parent, "Weapons Summary", "weapons-sum");

        

        this.tabs = new UITabs(this.parent, this.gametypes, this.selectedGametype);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{

            this.selectedGametype = parseInt(e.detail.newTab);
            this.renderTable();
        });

        this.info = new UIInfo(this.parent, [UIUnorderedList([
            [UIB("Deaths, Suicides, Team Kills, and Kills"), " are totals from all matches played with matching map and gametype."],

            [UIB("Max Suicides/Kills/Deaths "),
            " are the highest total values recorded in a single match."],

            [UIB("KPM "), "is kills per minute."],
            [UIB("Kills Precentage"), " is the percentage of kills made with each weapon compared to the total of all weapons."]
        
        ])]);
    }

    renderTable(){

        const headers = [
            "Name", "Deaths", "Max Deaths", "Suicides", "Max Suicides", "Team Kills",
            "Kills", "Max Kills", "Kills Percentage", "KPM",
        ];

        const tableOptions = {
            "className": "t-width-1",
            "headers": headers.map((h) =>{ return {"display": h}}),
            "footer": [
                {"display": "Totals | MAX"},
                {"display": "SUM", "dataType": "INT", "callback": ignore0},
                {"display": "MAX", "dataType": "INT", "callback": ignore0},
                {"display": "SUM", "dataType": "INT", "callback": ignore0},
                {"display": "MAX", "dataType": "INT", "callback": ignore0},
                {"display": "SUM", "dataType": "INT", "callback": ignore0},
                {"display": "SUM", "dataType": "INT", "callback": ignore0},
                {"display": "MAX", "dataType": "INT", "callback": ignore0},
                {"display": "SUM", "dataType": "FLOAT", "callback": (v) => `${parseFloat(v).toFixed(2)}%`},
                {"display": "SUM", "dataType": "FLOAT", "callback": (v) => parseFloat(v).toFixed(3)},
            ]
        };


        const rows = [];

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(d.gametype_id !== this.selectedGametype) continue;

            let killsPercent = 0;

            const gametype = (this.selectedGametype === 0) ? 0 : d.gametype_id;

            const totalKills = this.totals[gametype].kills;

            if(totalKills > 0 && d.kills > 0){

                killsPercent = d.kills / totalKills * 100;
            }

            rows.push([
                {"display": d.weapon_name,  "value": d.weapon_name.toLowerCase(), "className": "text-left"},
                {"display": ignore0(d.deaths), "value": d.deaths},
                {"display": ignore0(d.max_deaths), "value": d.max_deaths},
                {"display": ignore0(d.suicides), "value": d.suicides},
                {"display": ignore0(d.max_suicides), "value": d.max_suicides},
                {"display": ignore0(d.team_kills), "value": d.team_kills},
                {"display": ignore0(d.kills), "value": d.kills},
                {"display": ignore0(d.max_kills), "value": d.max_kills},
                {"display": `${killsPercent.toFixed(2)}%`, "value": killsPercent},
                {"display": d.kills_per_min.toFixed(3), "value": d.kills_per_min},
                    
            ]);
        }

        if(this.table === undefined){
            this.table = new TESTUITable(this.parent, tableOptions, rows);
        }else{
            this.table.updateRows(rows);
        }

    }
}

class UIMapPlayerRankings{

    constructor(parent, mapId, seasonId, bSkipSeasonLinks, timeRange, uniqueGametypes){

        this.parent = document.querySelector(parent);
        this.mapId = parseInt(mapId);
        this.seasonId = parseInt(seasonId);
        if(this.seasonId !== this.seasonId) throw new Error(`seasonId must be a valid integer`);
        this.page = 1;
        this.perPage = 10;
        this.data = [];
        this.totalMatches = 0;
        this.timeRange = timeRange;
        this.bSkipSeasonLinks = bSkipSeasonLinks;
        this.gametypes = uniqueGametypes;

        this.selectedGametype = 0;

        this.wrapper = UIDiv();
        UIHeader(this.wrapper, "Player Rankings", "player-rankings");

        this.parent.append(this.wrapper);

        this.info = new UIInfo(this.wrapper, []);
        this.renderInfo();


        this.createForm();

        this.content = UIDiv();
        this.parent.append(this.content);

        this.loadData();
    }

    createForm(){


        const options = this.gametypes.map((g) =>{
            return {"display": g.gametype_name, "value": g.gametype_id}
        });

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

        const form = UIDiv("form");
        const row = UIDiv("form-row");
        row.append(UILabel("Gametype"));

        new UISelect(row, options, this.selectedGametype, (e) =>{
            this.selectedGametype = parseInt(e);
            this.loadData();
        })

        form.append(row);

        this.wrapper.append(form);
    }

    async loadData(){

        try{

            let url = `/json/map-rankings/?m=${this.mapId}&g=${this.selectedGametype}`;
            url += `&season=${this.seasonId}&timeRange=${this.timeRange}`;
            url += `&page=${this.page}&perPage=${this.perPage}`;
  
            const req = await fetch(url);

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);


            this.data = res.data;

            this.totalMatches = res.totalResults;
            

            this.render();

        }catch(err){
            console.trace(err);

            new UINotification( "error", "Failed To Load Player Rankings", err.toString());
        }
    }

    renderInfo(){


        this.info.updateContent([
            UIUnorderedList(
                [`Ranking based on players who have been active in the last ${this.timeRange} days.`]
            )]);
    }

    renderTable(){

        const headers = ["Place", "Name", "Last Active", "Playtime", "Matches", "Score"];

        const tableOptions = {
            "className": "t-width-1",
            "headers": headers.map((h) =>{ return {"display": h}}),
            "bNoSort": true
        };

        const rows = [];

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];
            const place = i + 1 + this.perPage * (this.page - 1);

            rows.push([
                {"display": `${place}${getOrdinal(place)}`, "value": place, "className": "ordinal"},
                {
                    "display": UIPlayerLink(
                        {
                            "playerId": d.player_id, 
                            "name": d.name, 
                            "country": d.country, 
                            "bTableElem": true,
                            "seasonId": this.seasonId,
                            "bSkipSeasonLinks": this.bSkipSeasonLinks
                        }), 
                    "bSkipTD": true
                },
                {"display": toDateString(d.last_active, TIME_ZONE), "className": "date"},
                {"display": toPlaytime(d.playtime), "className": "playtime"},
                {"display": d.matches},
                {"display": `${d.score.toFixed(2)}`},
            ]);
        }
        

        if(this.table === undefined){
            this.table = new TESTUITable(this.content, tableOptions, rows);
        }else{

            this.table.updateRows(rows);
        }

    }

    render(){

        if(this.totalMatches === 0){

            const noInfoContent = [`There are no player rankings data within the timeframe.`];

            if(this.noDataInfo === undefined){
                this.noDataInfo = new UIInfo(this.content, noInfoContent);
            }else{
                this.noDataInfo.updateContent(noInfoContent);
            }
            return;
        }
        

        this.renderTable();

        if(this.pagination === undefined){

            this.pagination = new UIPagination(this.content, async (newPage) =>{

                this.page = newPage;
                await this.loadData();
                
            }, this.totalMatches, this.perPage, this.page);
        }else{
            this.pagination.updateResults(this.page, this.totalMatches, this.perPage);
        }
    }
}

class UIMapPlayerAverages{

    constructor(parent, mapId, validAverageTypes, validEPMTypes, uniqueGametypes, seasonId, bSkipSeasonLinks){

        this.parent = document.querySelector(parent);
        this.mapId = parseInt(mapId);
        this.perPage = 25;
        this.page = 1;
        this.selectedGametype = 0;
        this.mode = "player-avg";
        this.selectedCat = "avg_score";
        //this.validTypes = validTypes;
        this.validAverageTypes = validAverageTypes;
        this.bSkipSeasonLinks = bSkipSeasonLinks;
        this.validEPMTypes = validEPMTypes;
        this.uniqueGametypes = uniqueGametypes;
        this.seasonId = parseInt(seasonId);
        this.selectedMinMatches = 0;
    
        this.data = [];
        this.totalResults = 0;

        this.wrapper = UIDiv();
        UIHeader(this.wrapper, "Top Player Averages", "player-averages");
        this.createTabs();
        this.info = new UIInfo(this.wrapper, this.getInfoContent());

        this.form = UIDiv("form");
        this.wrapper.append(this.form);
        this.createGametypeSelect();
        this.createTypesSelect();
        this.createMinMatchesSelect();
        
        
        this.parent.append(this.wrapper);


        

        this.loadData();

    }

    createMinMatchesSelect(){

        const row = UIDiv("form-row");
        row.append(UILabel("Min Matches Played"));

        this.minMatchesSelect = new UIMinMatchesSelect(row, this.selectedMinMatches, (e) =>{
            this.selectedMinMatches = e;
            this.loadData();
        });

        this.form.append(row);
    }

    createTypesSelect(){


        const row = UIDiv("form-row");
        row.append(UILabel("Type"));


    
        const validTypes = this.getValidTypes();

        this.catSelect = new UISelect(row, validTypes, this.selectedCat, (e) =>{
            this.selectedCat = e;
     
            this.loadData();
        }, "ma-type", "ma-type");
        this.form.append(row);
    }

    createGametypeSelect(){


        const options = this.uniqueGametypes.map((g) =>{
            return { "display": g.gametype_name, "value": g.gametype_id}
        });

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

        options.unshift({
            "display": "All Time", "value": 0
        });


        const row = UIDiv("form-row");
        row.append(UILabel("Gametype"));

        new UISelect(row, options, this.selectedGametype, (e) =>{
           
            this.selectedGametype = parseInt(e);
            this.loadData();
        }, "avg-gametype", "avg-gametype");

        this.form.append(row);
    }

    createPagination(){

        this.pagination = new UIPagination(this.wrapper, async (newPage) =>{ 

            if(newPage === this.page) return;

            this.page = newPage;
            this.loadData();

        }, this.totalResults, this.perPage, this.page);
    }

    getValidTypes(){

        if(this.mode === "player-avg"){
            return this.validAverageTypes;
        }else if(this.mode === "player-epm"){
            return this.validEPMTypes;
        }

        return null;
    }

    createTabs(){

        const options = [
            {"display": "Match Averages", "value": "player-avg"},
            {"display": "Events Per Minute", "value": "player-epm"}
        ];

        this.tabs = new UITabs(this.wrapper, options, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{

            this.mode = e.detail.newTab;

            const validTypes = this.getValidTypes();
     
            if(!this.catSelect.updateOptions(validTypes, this.mode)){

                this.selectedCat = validTypes[0].value;
                this.catSelect.changeSelected(this.selectedCat);
            }

            this.loadData();
        });
    }


    getTableHeaderTitle(mode, selectedCat){


        const valid = this.getValidTypes();

        for(let i = 0; i < valid.length; i++){

            const v = valid[i];

            if(v.value === selectedCat) return v.display;
        }
        return "Not Found";
    }

    async loadData(){

        try{


            let urlParts = `${this.mapId}&page=${this.page}&perPage=${this.perPage}&cat=${this.selectedCat}`;
            urlParts += `&season=${this.seasonId}&mm=${this.selectedMinMatches}`;
            const req = await fetch(`/json/map-player-averages/?id=${urlParts}&gid=${this.selectedGametype}&avgType=${this.mode}`);

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            

            this.data = res.data;
            this.totalResults = res.totalEntries;

       
            this.title = this.getTableHeaderTitle(this.mode, this.selectedCat);
            

            this.render();

        }catch(err){
            console.trace(err);
            new UINotification( "error", "Failed To Load Player Averages Data", err.toString());
        }
    }


    getInfoContent(){

        const content = [];


        if(this.mode === "player-match"){
            content.push(`Player Averages Per Match`);
        }else{
            content.push(`Average of total events / minutes played.`);
        }

        return [UIUnorderedList(content)];
    }

    render(){

        this.info.updateContent(this.getInfoContent());


        const tableOptions = {
            "className": "t-width-1",
            "bNoSort": true,
            "headers": [
                {"display": "Place"},
                {"display": "Player"},
                {"display": "Last Active"},
                {"display": "Matches Played"},
                {"display": "Total Playtime"},
                {"display": this.title}
            ]
        };

        const rows = this.data.map((d, i) =>{

            const page = this.page - 1;

            const place = i + 1 + (page * this.perPage);


            return [
                {
                    "display": `${place}${getOrdinal(place)}`,
                    "className": "ordinal"
                },
                {
                    "bSkipTD": true,
                    "display": UIPlayerLink({
                        "playerId": d.player_id, 
                        "name": d.player_name, 
                        "country": d.country,
                        "bTableElem": true,
                        "seasonId": this.seasonId,
                        "bSkipSeasonLinks": this.bSkipSeasonLinks
                    }),
                },
                {
                    "display": toDateString(d.last_active, TIME_ZONE, true),
                    "className": "date"
                },
                {
                    "display": d.total_matches
                },
                {"display": toPlaytime(d.playtime), "className": "playtime"},
                {
                    "display": (d.record_value % 1 !== 0) ? d.record_value.toFixed(2) :d.record_value
                }
            ]
        });

        if(this.table === undefined){
            this.table = new TESTUITable(this.wrapper, tableOptions, rows);
        }else{
            this.table.updateRows(rows, tableOptions.headers);
        }

        if(this.pagination === undefined){
            this.createPagination();
        }else{
            this.pagination.updateResults(this.page, this.totalResults, this.perPage);
        }
        
    }
}


class UIMapCTFLeague{

    constructor(parent, mapId, pageSettings, leagueSettings, seasonId, bSkipSeasonLinks){

        this.parent = document.querySelector(parent);
        this.mapId = mapId;
        this.gametypeId = 0;
        this.pageSettings = pageSettings;
        this.leagueSettings = leagueSettings;
        this.seasonId = parseInt(seasonId);
        if(this.seasonId !== this.seasonId) throw new Error(`seasonId must be a valid integer`);
        this.bSkipSeasonLinks = bSkipSeasonLinks;
        this.page = 1;
        this.perPage = 10;
        this.timeRange = this.leagueSettings?.["Maximum Match Age In Days"].value ?? 180;
        this.bLoadedGametypes = false;
        this.data = [];
        this.totalResults = 0;
        this.bNoDataFound = false;
        if(this.pageSettings["Display CTF League"] === "0") return;

        this.wrapper = UIDiv("hidden");
        UIHeader(this.wrapper, "Player CTF League", "player-ctf-league");
        
        this.parent.append(this.wrapper);
        this.createInfo();
        
        

        this.loadData();
    }

    createInfo(){

        const content = [];

        const s = this.leagueSettings;

        const maxDays = s["Maximum Match Age In Days"].value;
        const maxMatches = s["Maximum Matches Per Player"].value;

        if(maxMatches != 0){
            content.push([`Only the `,UIB(maxMatches),` most recent matches played by each player are counted.`]);
        }

        if(maxDays != 0){
            content.push([`Maximum match age allowed is `, UIB(maxDays), " ", UIB(plural(maxDays, "day"))]);
        }



        const info = new UIInfo(this.wrapper, [UIUnorderedList(content)]);

    }

    updateSelect(){
        
        const gametypeOptions = this.gametypes.map((g) =>{ return {
            "display": (g.name === null) ? "All Time" : g.name, 
            "value": g.id
        }});

        if(this.gametypeSelect === undefined){


            const form = UIDiv("form");
            const row = UIDiv("form-row");
            form.append(row);
            this.wrapper.append(form);

            

            row.append(UILabel("Gametype", "league-selected-gametype"));

            this.gametypeSelect = new UISelect(row, gametypeOptions, this.gametypeId, (e) =>{
                this.gametypeId = parseInt(e);
                this.page = 1;
                this.loadData();
            }, "league-selected-gametype", "league-selected-gametype");
        }else{

            this.gametypeSelect.updateOptions(gametypeOptions, this.gametypeId);
        }
    }

    async loadGametypes(){

        try{

            let url = `/json/map-ctf-league-gametypes/?mapId=${this.mapId}`;

            url += `&range=${this.timeRange}&season=${this.seasonId}`

            const req = await fetch(url);

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            if(res.data.length > 0){
                this.wrapper.className = "";   
            }else{
                this.bNoDataFound = true;
            }

            this.gametypes = res.data;
            this.bLoadedGametypes = true;
            this.updateSelect();

        }catch(err){
            new UINotification( "error", "Failed To Load CTF League Data Played Gametypes", err.toString());
        }
    }

    async loadData(){

        try{

            if(!this.bLoadedGametypes){
                await this.loadGametypes();
            }

            if(this.bNoDataFound) return;

            let url = `/json/map-ctf-league/?mapId=${this.mapId}`;

            url += `&gametypeId=${this.gametypeId}&page=${this.page}`;
            url += `&perPage=${this.perPage}&range=${this.timeRange}`;
            url += `&season=${this.seasonId}`
     
            const req = await fetch(url);

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);
            this.data = res.data.data;
            this.totalResults = res.data.totalResults;
            
            this.render();

        }catch(err){

            console.trace(err);

            new UINotification( "error", "Failed To Load CTF League Data", err.toString());
        }
    }


    updatePagination(){

        if(this.pagination === undefined){

            this.pagination = new UIPagination(this.wrapper, (newPage) =>{

                this.page = newPage;
                this.loadData();

            }, this.totalResults, this.perPage, this.page);

        }else{

            this.pagination.updateResults(this.page, this.totalResults, this.perPage);
        }
    }

    render(){

        this.updateSelect();
        
        const rows = [];

        const tableOptions = {
            "headers":[
                "#", "Player", "MP", "W", 
                "D", "L", 
                "Caps", "Assists", "FKill", "Cover",
                "CF",
                "CA", 
                "COffset", "Points"
            ].map((h) => { return {"display": h}}),
            "className": "t-width-1",
            "bNoSort": true
        }

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            let pos = 1;

            pos = i + 1 + (this.perPage * (this.page - 1));

            rows.push([
                {"display": `${pos}${getOrdinal(pos)}`, "className": "ordinal"},
                {
                    "display": UIPlayerLink({
                        "playerId": d.player_id, 
                        "name": d.name, 
                        "country": d.country, 
                        "bTableElem": true,
                        "seasonId": this.seasonId,
                        "bSkipSeasonLinks": this.bSkipSeasonLinks
                    }), 
                    "bSkipTD": true
                },
                {"display": d.total_matches},
                {"display": ignore0(d.wins)},
                {"display": ignore0(d.draws)},
                {"display": ignore0(d.losses)},

                {"display": ignore0(d.player_caps), "className": "ctf-league-player-stat"},
                {"display": ignore0(d.player_assists), "className": "ctf-league-player-stat"},
                {"display": ignore0(d.player_flag_kills), "className": "ctf-league-player-stat"},
                {"display": ignore0(d.player_covers), "className": "ctf-league-player-stat"},
                {"display": ignore0(d.cap_for)},
                {"display": ignore0(d.cap_against)},
                {"display": `${(d.cap_offset > 0) ? "+" : ""}${d.cap_offset}`},
                {"display": ignore0(d.points)},
            ]);
        }

        if(this.table === undefined){

            this.table = new TESTUITable(this.wrapper, tableOptions, rows);
        }else{

            this.table.updateRows(rows);
        }

        this.updatePagination();
    }
}


function getTitleFromValidTypes(validTypes, target){

    for(let i = 0; i < validTypes.length; i++){

        const {value, display} = validTypes[i];

        if(value === target) return display;
    }

    return "NOT FOUND";
}

class UIMapPlayerTotals{

    constructor(parent, mapId, uniqueGametypes, validTypes, seasonId, bSkipSeasonLinks){

        this.parent = document.querySelector(parent);
        this.mapId = parseInt(mapId);

        this.uniqueGametypes = uniqueGametypes;
        this.selectedGametype = 0;
        this.validTypes = validTypes;
        this.seasonId = parseInt(seasonId);
        if(this.seasonId !== this.seasonId) throw new Error(`seasonId must be a valid integer`);
        this.bSkipSeasonLinks = bSkipSeasonLinks;
        this.page = 1;
        this.totalResults = 0;
        this.perPage = 25;
        this.mapId = mapId;
        this.selectedCat = "kills";
        this.data = [];
        this.selectedMinMatches = 0;

        this.wrapper = UIDiv();
        UIHeader(this.wrapper, "Player Totals", "player-totals");
        this.form = UIDiv("form");
        this.wrapper.append(this.form);
        this.parent.append(this.wrapper);

        this.createGametypeSelect();
        this.createValidTypesSelect();
        this.createMinMatchesSelect();
        this.loadData();
    }

    createMinMatchesSelect(){

        const row = UIDiv("form-row");
        row.append(UILabel("Min Matches Played"));

        this.minMatchesSelect = new UIMinMatchesSelect(row, this.selectedMinMatches, (e) =>{
            this.selectedMinMatches = e;
            this.loadData();
        });

        this.form.append(row);
    }


    createGametypeSelect(){

        const row = UIDiv("form-row");
        row.append(UILabel("Gametype"));

        const options = this.uniqueGametypes.map((g) =>{
            return {"display": g.gametype_name, "value": g.gametype_id};
        });

        options.unshift({"display": "All Time", "value": 0});

        this.gametypeSelect = new UISelect(row, options, this.selectedGametype, (e) =>{
            this.selectedGametype = parseInt(e);
            this.loadData();
        });
        

        this.form.append(row);
    }

    createValidTypesSelect(){

        const row = UIDiv("form-row");
        row.append(UILabel("Data Type"));

        this.validTypesSelect = new UISelect(row, this.validTypes, this.selectedCat, (e) =>{
            this.selectedCat = e;
            this.loadData();
        });
        

        this.form.append(row);
    }

    async loadData(){

        try{
            
            let url = `/json/map-player-totals/`;
            url += `?id=${this.mapId}&gid=${this.selectedGametype}&season=${this.seasonId}`;
            url += `&cat=${this.selectedCat}&page=${this.page}&perPage=${this.perPage}`
            url += `&mm=${this.selectedMinMatches}`


            const req = await fetch(url);
            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            this.data = res.data;
            this.totalResults = res.totalResults;


        }catch(err){
            console.trace(err);

            new UINotification( "error", "Failed To Load Data", err.toString());
        }finally{

            this.render();
        }
    }

   

    render(){

        const title = getTitleFromValidTypes(this.validTypes, this.selectedCat);

        const tableOptions = {
            "className": "t-width-1",
            "bNoSort": true,
            "headers": [
                {"display": "Place"},
                {"display": "Player"},
                {"display": "Last Seen"},
                {"display": "Matches Played"},
                {"display": "Total Playtime"},
                {"display": title},
            ]
        };

        const rows = this.data.map((d, i) =>{

            const place = i + 1 + (this.page - 1) * this.perPage;


            let value = d.record_value;
            let className = "";

            if(this.selectedCat === "playtime"){
                value = toPlaytime(value);
                className = "playtime";
            }else if(this.selectedCat === "winrate" || this.selectedCat === "efficiency"){
                value = `${value.toFixed(2)}%`;
            }

            return [
                {"display": `${place}${getOrdinal(place)}`, "value": i, "className": "ordinal"},
                {
                    "display": UIPlayerLink({
                        "playerId": d.player_id,
                        "name": d.player_name,
                        "country": d.country,
                        "bTableElem": true,
                        "seasonId": this.seasonId,
                        "bSkipSeasonLinks": this.bSkipSeasonLinks
                    }),
                    "bSkipTD": true,
                },
                {
                    "display": toDateString(d.last_active, TIME_ZONE,true), "className": "playtime"
                },
                {"display": d.total_matches},
                {"display": toPlaytime(d.playtime), "className": "playtime"},
                {"display": value, className},
            ];
        });



        if(this.table === undefined){
            this.table = new TESTUITable(this.wrapper, tableOptions, rows);
        }else{
            this.table.updateRows(rows, tableOptions.headers);
        }



        if(this.pagination === undefined){

            this.pagination = new UIPagination(
                this.wrapper, 
                (e) => { 
                    this.page = e;
                    this.loadData();
                },
                this.totalResults,
                this.perPage,
                this.page
        );

        }else{
            //update
        }
    }
}

class UIMapPlayerRecords{

    constructor(parent, mapId, uniqueGametypes, validTypes, seasonId, bSkipSeasonLinks){

        this.parent = document.querySelector(parent);
        this.mapId = mapId;
        this.seasonId = seasonId;
        this.uniqueGametypes = uniqueGametypes;
        this.validTypes = validTypes;
        this.selectedGametype = 0;
        this.selectedMinMatches = 0;
        this.selectedType = "max_score";
        this.page = 1;
        this.perPage = 25;
        this.bSkipSeasonLinks = bSkipSeasonLinks;

        if(this.mapId !== this.mapId || this.seasonId !== this.seasonId){
            throw new Error(`Both mapId and seasonId must be valid integers`);
        }


        this.wrapper = UIDiv();
        UIHeader(this.wrapper, "Player Match Records", "player-match-records");

        this.form = UIDiv("form");
        this.wrapper.append(this.form);
        this.parent.append(this.wrapper);

        this.createForm();

        this.loadData();
    }


    async loadData(){

        try{

            let url = `/json/map-player-records/`;
            url += `?id=${this.mapId}&gid=${this.selectedGametype}&season=${this.seasonId}`;
            url += `&cat=${this.selectedType}&page=${this.page}&perPage=${this.perPage}`
            url += `&mm=${this.selectedMinMatches}`

            const req = await fetch(url);

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            this.perPage = res.perPage;
            this.page = res.page;
            this.totalResults = res.totalResults;
            this.data = res.data;


            this.render();

        }catch(err){

            console.trace(err);
            new UINotification( "error", "Failed To Load Data", err.toString());
        }
    }

    createForm(){


        const gametypeRow = UIDiv("form-row");
        gametypeRow.append(UILabel("Gametype"));

        const uniqueGametypes = this.uniqueGametypes.map((g) =>{

            return {"display": g.gametype_name, "value": g.gametype_id};
        });

        uniqueGametypes.unshift({"display": "Any", "value": 0});
        const gametypeSelect = new UISelect(gametypeRow, uniqueGametypes, this.selectedGametype, (e) =>{
            this.selectedGametype = e;
            this.loadData();
        });

        const typeRow = UIDiv("form-row");
        typeRow.append(UILabel("Type"));

        const typeSelect = new UISelect(typeRow, this.validTypes, this.selectedType, (e) =>{
            this.selectedType = e;
            this.loadData();
        });

        const minMatchesRow = UIDiv("form-row");
        minMatchesRow.append(UILabel("Minimum Matches Played"));
        
        new UIMinMatchesSelect(minMatchesRow, this.selectedMinMatches, (e) =>{
            this.selectedMinMatches = e;  
            this.loadData();  
        });

        this.form.append(gametypeRow, typeRow, minMatchesRow);
    }

    render(){

        const title = getTitleFromValidTypes(this.validTypes, this.selectedType);

        const tableOptions = {
            "className": "t-width-1",
            "bNoSort": true,
            "headers": [
                {"display": "Place"},
                {"display": "Player"},
                {"display": "Last Seen"},
                {"display": "Matches Played"},
                {"display": "Total Playtime"},
                {"display": title},
            ]
        };

        const rows = this.data.map((d, i) =>{

            const place = i + 1 + (this.page) * this.perPage;


            let value = d.record_value;
            let className = "";

            if(this.selectedType === "max_playtime"){
                value = toPlaytime(value);
                className = "playtime";
            }

            return [
                {"display": `${place}${getOrdinal(place)}`, "value": i, "className": "ordinal"},
                {
                    "display": UIPlayerLink({
                        "playerId": d.player_id,
                        "name": d.player_name,
                        "country": d.country,
                        "bTableElem": true,
                        "seasonId": this.seasonId,
                        "bSkipSeasonLinks": this.bSkipSeasonLinks
                    }),
                    "bSkipTD": true,
                },
                {
                    "display": toDateString(d.last_active, TIME_ZONE,true), "className": "playtime"
                },
                {"display": d.total_matches},
                {"display": toPlaytime(d.playtime), "className": "playtime"},
                {"display": value, className},
            ];
        });



        if(this.table === undefined){
            this.table = new TESTUITable(this.wrapper, tableOptions, rows);
        }else{
            this.table.updateRows(rows, tableOptions.headers);
        }

        if(this.pagination === undefined){

            this.pagination = new UIPagination(
                this.wrapper, 
                (e) => { 
                    this.page = e;
                    this.loadData();
                },
                this.totalResults,
                this.perPage,
                this.page + 1
            );
        }
    }
}