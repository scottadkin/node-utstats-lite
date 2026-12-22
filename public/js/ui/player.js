class PlayerRecentMatches{

    constructor(parent, playerId, seasonId, bSkipSeasonLinks){

        this.parent = document.querySelector(parent);
        this.playerId = playerId;
        this.seasonId = parseInt(seasonId);

        if(this.seasonId !== this.seasonId) throw new Error(`seasonId must be a valid integer`);

        this.bSkipSeasonLinks = bSkipSeasonLinks;
        this.gametypes = [];
        this.maps = [];
        this.gametypeMaps = {};
        this.mapGametypes = {};
        this.selectedGametype = 0;
        this.selectedMap = 0;
        this.perPage = 25;
        this.page = 1;

        this.data = {"totalMatches": 0, "matches": []};

        this.wrapper = document.createElement("div");

        UIHeader(this.wrapper, "Recent Matches", "recent-matches");

        this.parent.append(this.wrapper);



        this.loadAllPlayedNames();
        
    }


    getJSONURLBase(){

        return `../../../`;
    }

    async loadAllPlayedNames(){

        try{

            const urlBase = this.getJSONURLBase();
            
            const url = `${urlBase}json/player-get-all-gametypes-maps?playerId=${this.playerId}&season=${this.seasonId}`;

            const req = await fetch(url);

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);


            this.gametypes = res.gametypes;
            this.maps = res.maps;
            this.gametypeMaps = res.gametypeMaps;
            this.mapGametypes = res.mapGametypes;


        }catch(err){
            console.trace(err);
        }finally{
            this.createForm();


            //need to add support for event classback is url is set to null, make sure dont create link elemens
            this.pagination = new UIPagination(this.wrapper, (newPage) =>{
                this.page = newPage;
                this.loadData();
            }, 0, this.perPage, this.page);
            this.loadData();
        }
    }

    getValidMaps(targets){

        const found = [];

        for(let i = 0; i < this.maps.length; i++){

            const m = this.maps[i];

            if(targets.indexOf(m.id) !== -1){
                found.push({"display": m.name, "value": m.id})
            }
        }

        return found;
    }

    getValidOptions(type){

        const valid = [{"value": 0, "display": "Any"}];

        const targetData = (type === "map") ? this.gametypeMaps : this.mapGametypes;

        if(targetData[this.selectedGametype] !== undefined){

            valid.push(...this.getValidMaps(targetData[this.selectedGametype]));
        }

        return valid;
    }

    createSelect(parent, type){


        const names = (type === "gametype") ? this.gametypes : this.maps;

        const options = [{"display": "Any", "value": 0}];

        for(let i = 0; i < names.length; i++){

            const {name, id} = names[i];

            options.push({"value": id, "display": name});
        }


        this[`${type}Select`] = new UISelect(parent, options, (type === "gametype") ? this.selectedGametype : this.selectedMap);


        this[`${type}Select`].select.addEventListener("change", (e) =>{

            const v = parseInt(e.target.value);

            this.page = 1;
            if(type === "gametype"){
                this.selectedGametype = v;
            }else{
                this.selectedMap = v;
            }


            const otherType = (type === "gametype") ? "map" : "gametype";

            if(type === "gametype"){
                if(!this[`${otherType}Select`].updateOptions(this.getValidOptions(otherType), this.selectedMap)){
                    this.selectedMap = 0;
                }
            }

            //NEED TO UPDATE GAMETYPE AND MAP SELECT ON FILTER CHANGE TO REMOVE MAPS THAT HAVENT BEEN PLAYERD WITH COMBO OR GAMETYPE

            this.loadData();

        });

    }


    createForm(){

        this.form = UIDiv("form");


        this.gametypeRow = UIDiv("form-row");

        this.gametypeRow.append(UILabel("Gametype"));
        this.createSelect(this.gametypeRow, "gametype");

        this.mapRow = UIDiv("form-row");

        this.mapRow.append(UILabel("Map"));
        this.createSelect(this.mapRow, "map");
        this.form.append(this.gametypeRow, this.mapRow);

        this.wrapper.append(this.form);
    }


    async loadData(){

        try{

            const urlBase = this.getJSONURLBase();

            let url = `${urlBase}json/player-recent-matches?playerId=${this.playerId}`;
            url += `&season=${this.seasonId}`;
            url+= `&gametypeId=${this.selectedGametype}&mapId=${this.selectedMap}`;
            url+= `&perPage=${this.perPage}&page=${this.page}`;

            const req = await fetch(url);

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            this.data = res;

            this.renderTable();
            this.pagination.updateResults(this.page, res.totalMatches, this.perPage);

        }catch(err){
            console.trace(err);
        }
    }

    createRow(data){


        let url = `/match/${data.match_id}`;

        if(!this.bSkipSeasonLinks){
            url = `/season/${this.seasonId}${url}`
        }

        let className = "";

        if(data.match_result === "w"){
            className = "green-font";
        }else if(data.match_result === "d"){
  
            className = "yellow-font";
        }else if(data.match_result === "l"){

            className = "red-font";
        }


        return [
            
            {"display": toDateString(data.match_date, TIME_ZONE), "className": "date", url},
            {"display": data.gametype_name, url},
            {"display": data.map_name, url},
            {"display": MMSS(data.time_on_server), "className": "mmss", url},
            {"display": UIMatchScoreBox(null, data, true, false)},
            {"display": toMatchResultString(data.match_result), className, url},
        ];


      
    }

    renderTable(){

        const rows = [];

        for(let i = 0; i < this.data.matches.length; i++){

            const d = this.data.matches[i];

            rows.push(this.createRow(d));
        }

        if(this.table === undefined){
            const headers = ["Date", "Gametype", "Map", "Playtime", "Match Result", "Outcome"];
            const tableOptions = {"className": "t-width-1","bNoSort": true, "headers": headers.map((h) =>{ return {"display": h}})};
            this.table = new TESTUITable(this.wrapper, tableOptions, rows);
        }else{
            this.table.updateRows(rows);
        }
    }
}


class PlayerGeneralSummary{

    constructor(parent, data){

        this.parent = document.querySelector(parent);
        this.data = data;

        this.mode = "all";
        this.selectedType = "totals";
        this.selectedGametype = 0;
        this.selectedMap = 0;

        this.wrapper = UIDiv();
        UIHeader(this.wrapper, "General Summary", "gernal-summary");

        this.parent.append(this.wrapper);

        this.createTabs();
        this.createDropDowns();
        this.render();
    }


    getUniqueGametypes(){

        const found = new Set();

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(d.gametype_id === 0) continue;
            found.add(d.gametype_id);
        }
        return [...found];
    }

    getDropDownOptions(){

        const gametypes = {};
        const maps = {};

        
        
        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(d.gametype_id !== 0) gametypes[d.gametype_id] = d.gametype_name;

            if(this.selectedGametype === 0 && d.gametype_id !== 0) this.selectedGametype = d.gametype_id;

            if(this.selectedGametype === 0 || this.selectedGametype == d.gametype_id){
                if(this.selectedMap === 0 && d.map_id !== 0) this.selectedMap = d.map_id;
                if(d.map_id !== 0) maps[d.map_id] = d.map_name;
            }
        }


        const gametypeOptions = [];

 
        for(const [gametypeId, gametypeName] of Object.entries(gametypes)){
            gametypeOptions.push({"display": gametypeName, "value": gametypeId});
        }

        const mapOptions = [];

        for(const [mapId, mapName] of Object.entries(maps)){
            mapOptions.push({"display": mapName, "value": mapId});
        }

        if(this.selectedGametype === 0 && gametypeOptions.length > 0){

            this.selectedGametype = gametypeOptions[0].value;
        }

        return {gametypeOptions, mapOptions};

    }

    createDropDowns(){


        this.form = UIDiv("form");

        const uniqueGametypes = this.getUniqueGametypes();

        if(uniqueGametypes.length > 0){
         
            this.selectedGametype = uniqueGametypes[0];
        }


        const {gametypeOptions, mapOptions} = this.getDropDownOptions();
        

        this.gametypeRow = UIDiv((this.mode === "custom") ? "form-row" : "hidden");
        this.gametypeRow.append(UILabel("Gametype"));
        this.wrapper.append(this.gametypeRow);

        if(this.gametypeSelect === undefined){

            this.gametypeSelect = new UISelect(this.gametypeRow, gametypeOptions, this.selectedGametype, (e) =>{
                this.selectedGametype = parseInt(e);

                const {mapOptions} = this.getDropDownOptions();
                this.mapSelect.updateOptions(mapOptions, this.selectedMap);
                this.selectedMap = mapOptions[0].value;
                this.mapSelect.changeSelected(this.selectedMap);
                this.render();
            });
        }

    
        this.mapRow = UIDiv((this.mode === "custom") ? "form-row": "hidden");
        this.mapRow.append(UILabel("Map"));
        this.form.append(this.gametypeRow, this.mapRow);
 
        
        if(this.mapSelect === undefined){

            this.mapSelect = new UISelect(this.mapRow, mapOptions, this.selectedMap, (e) =>{
                this.selectedMap = parseInt(e);

                this.render();
            });
        }

        this.wrapper.append(this.form);
    }

    createTabs(){

        const options = [
            {"display": "All Time", "value": "all"},
            {"display": "Gametypes", "value": "gametypes"},
            {"display": "Maps", "value": "maps"},
            {"display": "Custom", "value": "custom"},
        ];

        this.tabs = new UITabs(this.wrapper, options, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{
            this.mode = e.detail.newTab;
            if(this.mode !== "custom"){
                this.gametypeRow.className = "hidden";
                this.mapRow.className = "hidden";
            }else{
                this.gametypeRow.className = "form-row";
                this.mapRow.className = "form-row";
            }
            this.render();   
        })


        const typeOptions = [
            {"display": "Totals", "value": "totals"},
            {"display": "Averages Per Match", "value": "avg-per-match"},
            {"display": "Events Per Minute", "value": "epm-per-min"},
            {"display": "Match Records", "value": "records"},
        ];

        this.typeTabs = new UITabs(this.wrapper, typeOptions, this.selectedType);

        this.typeTabs.wrapper.addEventListener("tabChanged", (e) =>{
            this.selectedType = e.detail.newTab;
            this.render();
        });
    }


    bMatchCurrentFilter(gametypeId, mapId){

        if(this.mode === "gametypes" && mapId !== 0) return false;
        if(this.mode === "maps" && gametypeId !== 0) return false;
        if(this.mode === "all" && (gametypeId !== 0 || mapId !== 0)) return false;
        if(this.mode === "custom" && (gametypeId != this.selectedGametype || mapId != this.selectedMap)) return false;
        

        return true;
    }



    renderTotals(){

        const headers = [
            "Last Active", "Score", "Frags","Kills", "Deaths",
            "Suicides", "Team Kills", "Eff", "Matches", "Wins", "Winrate",
            "Playtime"
        ];

        if(this.mode !== "all"){

            if(this.mode === "maps"){
                headers.unshift("Map");
            }else if(this.mode === "gametypes"){
                headers.unshift("Gametype");
            }
        }

        const tableOptions = {
            "className": "t-width-1",
            "headers": headers.map((h) =>{ return {"display": h}} )
        };

        const rows = [];

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(!this.bMatchCurrentFilter(d.gametype_id, d.map_id)) continue;


            const name = (this.mode === "gametypes") ? d.gametype_name : d.map_name;
            
            const row = [
                {"display": toDateString(d.last_active, TIME_ZONE, true), "value": d.last_active, "className": "date"},
                {"display": ignore0(d.score), "value": d.score},
                {"display": ignore0(d.frags), "value": d.frags},
                {"display": ignore0(d.kills), "value": d.kills},
                {"display": ignore0(d.deaths), "value": d.deaths},
                {"display": ignore0(d.suicides), "value": d.suicides},
                {"display": ignore0(d.team_kills), "value": d.team_kills},
                {"display": `${d.efficiency.toFixed(2)}%`, "value": d.efficiency},
                {"value": d.total_matches},
                {"display": ignore0(d.wins), "value": d.wins},
                {"display": `${d.winrate.toFixed(2)}%`, "value": d.winrate},
                {"display": toPlaytime(d.playtime), "value": d.playtime, "className": "playtime"},
            ];

            if(this.mode !== "all" && this.mode !== "custom"){
                row.unshift({"display": name, "value": name.toLowerCase(), "className": "text-left"},);
            }

         

            if(this.mode !== "all" && (d.gametype_id === 0 && d.map_id === 0)){

                tableOptions.footer = row;
            }else{
                rows.push(row);
                tableOptions.footer = null;
            }
        }

        if(this.table === undefined){
            this.table = new TESTUITable(this.wrapper, tableOptions, rows);
        }else{
            this.table.updateRows(rows, tableOptions.headers, tableOptions.footer);
        }
    }


    createTargetKeyColumns(targetKeys, d){

        const cols = [];

        const name = (this.mode === "gametypes") ? d.gametype_name : d.map_name;

        for(let i = 0; i < targetKeys.length; i++){

            const k = targetKeys[i];
            const value = d[k]

            cols.push({"display": (value === 0) ? "" : d[k].toFixed(2), value});
        }

        cols.unshift({"display": `${d.winrate.toFixed(2)}%`, "value": d.winrate});
        cols.unshift({"display": toPlaytime(d.playtime), "value": d.playtime, "className": "playtime"});
        

        if(this.mode !== "all"){
            cols.unshift({"display": name, "value": name.toLowerCase(), "className": "text-left"});
        }

        return cols;
    }


    renderAverage(headers, targetKeys){

        if(this.mode !== "all"){
            headers.unshift((this.mode === "maps") ? "Map" : "Gametype");
        }

        const tableOptions = {
            "className": "t-width-1",
            "headers": headers.map((h) =>{ return {"display": h}} )
        };

        const rows = [];

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(!this.bMatchCurrentFilter(d.gametype_id, d.map_id)) continue;

            const row = [...this.createTargetKeyColumns(targetKeys, d)];

            if(this.mode !== "all" && (d.gametype_id === 0 && d.map_id === 0)){
                tableOptions.footer = row;
            }else{
                rows.push(row);
                tableOptions.footer = null;
            }
        }

        if(this.table === undefined){
            this.table = new TESTUITable(this.wrapper, tableOptions, rows);
        }else{
            this.table.updateRows(rows, tableOptions.headers, tableOptions.footer);
        }
    }


    renderRecords(){

        const headers = [
            "Playtime", "Total Matches", "Score", "Frags", "Kills", "Deaths", "Team Kills", "Headshots", "Best Spree"
        ];

        if(this.mode === "gametypes"){
            headers.unshift("Gametype");
        }

        if(this.mode === "maps"){
            headers.unshift("Map");
        }

        const tableOptions = {
            "headers": headers.map((h) => { return {"display": h}})
        };


        const rows = [];

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(!this.bMatchCurrentFilter(d.gametype_id, d.map_id)) continue;
            if(this.mode === "gametypes" && d.gametype_id === 0) continue;
            if(this.mode === "maps" && d.map_id === 0) continue;

            const row = [
                {"value": d.max_playtime, "display": MMSS(d.max_playtime)},
                {"value": d.total_matches},
                {"value": d.max_score, "display": ignore0(d.max_score)},
                {"value": d.max_frags, "display": ignore0(d.max_frags)},
                {"value": d.max_kills, "display": ignore0(d.max_kills)},
                {"value": d.max_deaths, "display": ignore0(d.max_deaths)},
                {"value": d.max_team_kills, "display": ignore0(d.max_team_kills)},
                {"value": d.max_headshots, "display": ignore0(d.max_headshots)},
                {"value": d.max_spree_best, "display": ignore0(d.max_spree_best)},
            ];

            if(this.mode === "gametypes"){
                row.unshift({"value": d.gametype_name.toLowerCase(), "display": d.gametype_name, "className": "text-left"});
            }

            if(this.mode === "maps"){
                row.unshift({"value": d.map_name.toLowerCase(), "display": d.map_name, "className": "text-left"});
            }

            rows.push(row);
        }

        if(this.table === undefined){

            this.table = new TESTUITable(this.wrapper, tableOptions, rows);
        }else{
            this.table.updateRows(rows, tableOptions.headers, []);
        }

    }
    render(){


        const avgHeaders = [
            "Playtime", "Winrate", "Score", "Frags","Kills", "Deaths",
            "Suicides", "Team Kills", "Headshots", "Best Spree"
        ];


        const avgKeys = [
            "avg_score", "avg_frags", "avg_kills", "avg_deaths", 
            "avg_suicides", "avg_team_kills", "avg_headshots", "avg_spree_best"
        ];

    
        const epmHeaders = [
            "Playtime", "Winrate", "Score", "Frags","Kills", "Deaths",
            "Suicides", "Team Kills", "Headshots"
        ];


        const epmKeys = ["epm_score", "epm_frags", "epm_kills", "epm_deaths", "epm_suicides", "epm_team_kills", "epm_headshots"];

        if(this.mode === "custom"){
            this.form.className = "form";
        }else{
            this.form.className = "hidden";
        }


        if(this.selectedType === "totals"){
            this.renderTotals();
        }else if(this.selectedType === "avg-per-match"){
            this.renderAverage(avgHeaders, avgKeys);
        }else if(this.selectedType === "epm-per-min"){
            this.renderAverage(epmHeaders, epmKeys);
        }else if(this.selectedType === "records"){

            this.renderRecords();
        }
    }
}


class PlayerSpecialEvents{
    
    constructor(parent, data){

        if(!this.bAnyData(data)) return;

        this.parent = document.querySelector(parent);
        this.data = data;
        UIHeader(parent, "Special Events", "special-events");
        this.mode = "all";
        this.dataCat = "totals";


        this.createTabs();
        
        this.render();
    }

    bAnyData(data){

        const keys = [
            "multi_1",
            "multi_2",
            "multi_3",
            "multi_4",
            "spree_1",
            "spree_2",
            "spree_3",
            "spree_4",
        ];

        for(let x = 0; x < data.length; x++){

            const d = data[x];

            if(d.multi_best > 1 || d.spree_best > 1) return true;

            for(let i = 0; i < keys.length; i++){

                const k = keys[i];

                if(d[k] !== 0) return true;
            }
        }

        return false;
    }


    createTabs(){

        const options = [
            {"display": "All Time", "value": "all"},
            {"display": "Gametypes", "value": "gametypes"},
            {"display": "Maps", "value": "maps"},
        ];

        this.tabs = new UITabs(this.parent, options, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{
            this.mode = e.detail.newTab;
            this.render();
        });


        const modeOptions = [
            {"display": "Totals", "value": "totals"},
            {"display": "Match Averages", "value": "averages"},
            {"display": "Events Per Minute", "value": "epm"},
            {"display": "Match Records", "value": "records"},
        ];

        this.modeTabs = new UITabs(this.parent, modeOptions, this.dataCat);

        this.modeTabs.wrapper.addEventListener("tabChanged", (e) =>{
            this.dataCat = e.detail.newTab;
            this.render();
        }); 
    }


    bDataMatchFilter(gametypeId, mapId){

         if(this.mode === "all" && (gametypeId !== 0 || mapId !== 0)){    
            return false;
        }

        if(this.mode === "gametypes" && (mapId !== 0 || gametypeId === 0)){
            return false;
        }

        if(this.mode === "maps" && (gametypeId !== 0 || mapId === 0)){
            return false;
        }

        return true;
    }

    renderTable(table, headers, keys){

        if(this.mode !== "all"){
            headers.unshift((this.mode === "maps") ? "Map" : "Gametype");
        }

        let footer = null;

        const rows = [];

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(!this.bDataMatchFilter(d.gametype_id, d.map_id)) continue;

            let total = 0;

            for(let x = 0; x < keys.length; x++){
                total += d[keys[x]];
            }
            
            if(total === 0) continue;
       
            const row = []

            let currentName = (this.mode === "gametypes") ? d.gametype_name : d.map_name;

            if(this.mode !== "all"){
                row.push({"display": currentName, "value": currentName.toLowerCase(), "className": "text-left"});
            }

            for(let x = 0; x < keys.length; x++){

                const value = d[`${(this.dataCat !== "records") ? keys[x] : `max_${keys[x]}`}`];
                

                let display = (this.dataCat === "totals" || this.dataCat === "records") ? ignore0(value) : value.toFixed(3);

                if(this.dataCat === "averages" && x === keys.length - 1){
                    display = value.toFixed(2);
                }

                if(display === "0.000") display = "";
                row.push({value, display});
            }

            rows.push(row);
  
        }

        table.updateRows(rows, headers.map((h) =>{ return {"display": h}}), footer);

    }


    getHeadersKeys(){


        if(this.dataCat === "totals" || this.dataCat === "records"){

            return { 
                "multiHeaders": [
                    "Double Kill",
                    "Multi Kill",
                    "Ultra Kill",
                    "Monster Kill",
                    "Best Multi Kill"
                ], 
                "spreeHeaders": [
                    "Killing Spree",
                    "Rampage",
                    "Dominating",
                    "Unstoppable",
                    "Godlike",
                    "Best Spree"
                ],
                "multiKeys": ["multi_1", "multi_2", "multi_3", "multi_4", "multi_best"],
                "spreeKeys": ["spree_1", "spree_2", "spree_3", "spree_4", "spree_5", "spree_best"]
            }

        }else if(this.dataCat === "averages"){

            return { 
                "multiHeaders": [
                    "Double Kill",
                    "Multi Kill",
                    "Ultra Kill",
                    "Monster Kill",
                    "AVG Best Multi Kill"
                ], 
                "spreeHeaders": [
                    "Killing Spree",
                    "Rampage",
                    "Dominating",
                    "Unstoppable",
                    "Godlike",
                    "AVG Best Spree"
                ],
                "multiKeys": ["avg_multi_1", "avg_multi_2", "avg_multi_3", "avg_multi_4", "avg_multi_best"],
                "spreeKeys": ["avg_spree_1", "avg_spree_2", "avg_spree_3", "avg_spree_4", "avg_spree_5", "avg_spree_best"]
            }

        }else if(this.dataCat === "epm"){

            return { 
                "multiHeaders": [
                    "Double Kill",
                    "Multi Kill",
                    "Ultra Kill",
                    "Monster Kill",
                ], 
                "spreeHeaders": [
                    "Killing Spree",
                    "Rampage",
                    "Dominating",
                    "Unstoppable",
                    "Godlike",
                ],
                "multiKeys": ["epm_multi_1", "epm_multi_2", "epm_multi_3", "epm_multi_4"],
                "spreeKeys": ["epm_spree_1", "epm_spree_2", "epm_spree_3", "epm_spree_4", "epm_spree_5"]
            }
        }


    }

    render(){

        const {multiHeaders, spreeHeaders, multiKeys, spreeKeys} = this.getHeadersKeys();

        if(this.multisTable === undefined){
            this.multisTable = new TESTUITable(this.parent, {"className": "t-width-1", "headers": multiHeaders.map((h) =>{ return {"display": h}})}, []);
        }

        if(this.spreesTable === undefined){
            this.spreesTable = new TESTUITable(this.parent, {"className": "t-width-1", "headers": spreeHeaders.map((h) =>{ return {"display": h}})}, []);
        }

        this.renderTable(this.multisTable, multiHeaders, multiKeys);
        this.renderTable(this.spreesTable, spreeHeaders, spreeKeys);  
    }
}

class PlayerCTFSummary{

    constructor(parent, data){

        if(data.length === 0) return;
        
        this.parent = document.querySelector(parent);
        this.data = data;
        this.type = "lifetime";
        this.mode = "general";

        UIHeader(this.parent, "Capture The Flag Summary", "ctf-sum");
        
        this.createTabs();
        this.render();

    }

    createTabs(){

        const typeOptions = [
            {"display": "Lifetime", "value": "lifetime"},
            {"display": "Gametypes", "value": "gametypes"},
            {"display": "Maps", "value": "maps"},
        ];

        this.typeTabs = new UITabs(this.parent, typeOptions, this.type);

        this.typeTabs.wrapper.addEventListener("tabChanged", (e) =>{

            this.type = e.detail.newTab;
            this.render();
        });

        const options = [
            {"display": "General Totals", "value": "general"},
            {"display": "Returns Totals", "value": "returns"},
            {"display": "Match General Records", "value": "general-records"},
            {"display": "Match Return Records", "value": "return-records"},
            {"display": "General Averages", "value": "general-averages"},
            {"display": "Return Averages", "value": "returns-averages"},
            {"display": "General EPM", "value": "general-epm"},
            {"display": "Returns EPM", "value": "returns-epm"},
        ];

        this.tabs = new UITabs(this.parent, options, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{

            this.mode = e.detail.newTab;
            this.render();
        });
    }

    getTypeName(data){

        if(this.type === "gametypes") return data.gametype_name;
        if(this.type === "maps") return data.map_name;
        if(this.type === "lifetime") return "All";

        return "Error";
    }


    updateKey(type, key){

        if(type === "max"){
            key = `max_${key}`
        }else if(type === "avg"){
            key = `avg_${key}`;
        }else if(type === "epm"){
            key = `epm_${key}`;
        }

        return key;
    }

    createGeneralRow(data, type){


        const row = [];

        const ignore0Keys = [
            "taken", "pickup", "held", "drop", "assist", "cover", "seal",
            "cap", "kill", "return"
        ];


        row.push({
                "display": this.getTypeName(data), 
                "value": this.getTypeName(data).toLowerCase(), 
                "className": "text-left"
            },
            {
                "value": 
                data.total_matches
            });

        for(let i = 0; i < ignore0Keys.length; i++){
            

            const key = this.updateKey(type, `flag_${ignore0Keys[i]}`);

            let value = data[key];

            if(type !== "avg" && type !== "epm"){
                value = ignore0(data[key]);
            }else{
                value = data[key].toFixed(2);
                if(value == 0) value = "";
            }


            row.push({"display": value, "value": data[key]});
        }

        if(type === "totals"){
            row.push({"display": MMSS(data.carry_time), "value": data.carry_time});
        }else if(type === "avg"){
            row.push({"display": toPlaytime(data.avg_carry_time, true), "value": data.avg_carry_time, "className": "playtime"});
        }else if(type === "max"){
            row.push({"display": toPlaytime(data.max_carry_time, true), "value": data.max_carry_time, "className": "playtime"});
        }else{
            //lazy
            row.push({"display": "N/A", "value": 0});
        }

        return row;
    }

    createReturnsRow(data, type){

        const ignore0Keys = [
            "", "_base", "_mid", "_enemy_base", "_save"
        ];

        const row = [];

        row.push(
            {
                "display": this.getTypeName(data), 
                "value": this.getTypeName(data).toLowerCase(), 
                "className": "text-left"
            }, {
                "value": data.total_matches
            }
        );

        for(let i = 0; i < ignore0Keys.length; i++){

            const key = this.updateKey(type, `flag_return${ignore0Keys[i]}`);

            let value = data[key];

            if(type !== "avg" && type !== "epm"){
                value = ignore0(data[key]);
            }else{
                value = parseFloat(data[key].toFixed(2));

                if(value == 0) value = "";
            }

            row.push({"display": value, "value": data[key]});
        }

        return row;
    }

    render(){

        const generalHeaders = [
            "Gametype", "Matches", "Taken", "Pickup", "Held",
            "Drop", "Assist", "Cover", "Seal", "Capture",
            "Kill", "Return", "Carry Time"
        ];
        

        const returnHeaders = [
            "Gametype", "Matches", "Return", "Return Home Base", "Return Mid",
            "Return Enemy Base", "Return Close Save"
        ];


        const returnModes = ["returns", "return-records", "returns-averages", "returns-epm"];

        let headers = (returnModes.indexOf(this.mode) === -1) ? generalHeaders : returnHeaders;

        
        if(this.type === "maps") headers[0] = "Map";

        headers = headers.map((h) =>{ return {"display": h}});

        const footer = [];

        const ignoreFooterTypes = [
            "returns-averages", "general-averages", "returns-epm", "general-epm"
        ];

        if(ignoreFooterTypes.indexOf(this.mode) === -1){
            for(let i = 0; i < headers.length; i++){

                if(i === 0){
                    footer.push({"display": "Total", "className": "text-left"});
                }else{


                    footer.push({"display": "SUM", "dataType": "INT", "callback": ignore0});
                    
                }
            }
        }
  

        const rows = [];
        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(this.type === "gametypes" && (d.map_id !== 0 || d.gametype_id === 0)) continue;
            if(this.type === "maps" && (d.gametype_id !== 0 || d.map_id === 0)) continue;
            if(this.type === "lifetime" && (d.gametype_id !== 0 || d.map_id !== 0)) continue;

            if(this.mode === "general"){
                rows.push(this.createGeneralRow(d, "totals"));
            }else if(this.mode === "returns"){
                rows.push(this.createReturnsRow(d, "totals"));
            }else if(this.mode === "general-records"){
                rows.push(this.createGeneralRow(d, "max"));
            }else if(this.mode === "return-records"){
                rows.push(this.createReturnsRow(d, "max"));
            }else if(this.mode === "general-averages"){
                rows.push(this.createGeneralRow(d, "avg"));
            }else if(this.mode === "returns-averages"){
                rows.push(this.createReturnsRow(d, "avg"));
            }else if(this.mode === "general-epm"){
                rows.push(this.createGeneralRow(d, "epm"));
            }else if(this.mode === "returns-epm"){
                rows.push(this.createReturnsRow(d, "epm"));
            }
        }

        if(this.table === undefined){

            const tableOptions = {
                headers,
                "className": "t-width-1",
                "footer": (rows.length > 1) ? footer : null
            };
            this.table = new TESTUITable(this.parent, tableOptions, rows)
        }else{

            this.table.updateRows(rows,headers, (rows.length > 1) ? footer : null);
        }
    }
}


class PlayerItemsSummary{

    constructor(parent, data){

        this.parent = document.querySelector(parent);
        this.data = data;
        this.mode = "all";
        this.dataCat = "totals";
        this.selectedGametype = 0;
        this.selectedMap = 0;

        this.wrapper = UIDiv();

        this.parent.append(this.wrapper);

        UIHeader(this.wrapper, "Items Summary", "items-sum");

        this.createTabs();
        this.createDropDowns();
        this.render();
    }


    getUniqueGametypes(){

        const gametypes = new Set();

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(d.gametype_id !== 0) gametypes.add(d.gametype_id);
        }

        return [...gametypes]
    }


    getDropDownOptions(){

        const gametypes = {};
        const maps = {};

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(d.gametype_id !== 0){
                gametypes[d.gametype_id] = d.gametype_name;
            }
            
            if(d.map_id !== 0 && this.selectedGametype === d.gametype_id){

                maps[d.map_id] = d.map_name;

                if(this.selectedMap === 0 && this.selectedGametype !== 0){
                    this.selectedMap = d.map_id;
                }
            }
        }


        const gametypeOptions = [];
        const mapOptions = [];

        for(const [gametypeId, gametypeName] of Object.entries(gametypes)){

            gametypeOptions.push({
                "display": gametypeName,
                "value": gametypeId
            });
        }

        for(const [mapId, mapName] of Object.entries(maps)){

            mapOptions.push({
                "display": mapName,
                "value": mapId
            });
        }


        return {gametypeOptions, mapOptions}
    }

    createDropDowns(){

        this.form = UIDiv("form");

        const uniqueGametypes = this.getUniqueGametypes()

        this.selectedGametype = uniqueGametypes[0] ?? 0;

        const {gametypeOptions, mapOptions} = this.getDropDownOptions();

        this.gametypeRow = UIDiv((this.mode !== "custom") ? "hidden" :"form-row");
        this.gametypeRow.append(UILabel("Gametype"));

        this.gametypeSelect = new UISelect(this.gametypeRow, gametypeOptions, this.selectedGametype, (e) =>{

            this.selectedGametype = parseInt(e);

            const {mapOptions} = this.getDropDownOptions();

            this.mapSelect.updateOptions(mapOptions);

            if(mapOptions.length > 0){

                this.selectedMap = parseInt(mapOptions[0].value);
                this.mapSelect.changeSelected(this.selectedMap);

            }

            this.render();
        });


        this.mapRow = UIDiv((this.mode !== "custom") ? "hidden" : "form-row");
        this.mapRow.append(UILabel("Map"));

        this.mapSelect = new UISelect(this.mapRow, mapOptions, this.selectedMap, (e) =>{
   
            this.selectedMap = parseInt(e);
            this.render();
        });


        this.form.append(this.gametypeRow, this.mapRow);
        this.wrapper.append(this.form);
    }


    createTabs(){

        const tabOptions = [
            {"display": "All Time","value": "all"},
            {"display": "Gametypes","value": "gametypes"},
            {"display": "Maps","value": "maps"},
            {"display": "Custom","value": "custom"},
        ];

        this.tabs = new UITabs(this.wrapper, tabOptions, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{

            this.mode = e.detail.newTab;

            if(this.mode !== "custom"){
                this.gametypeRow.className = "hidden";
                this.mapRow.className = "hidden";
            }else{
                this.gametypeRow.className = "form-row";
                this.mapRow.className = "form-row";
            }

            this.render();
        });


        const typeTabOptions = [
            {"display": "Totals", "value": "totals"},
            {"display": "Match Averages", "value": "averages"},
            {"display": "Events Per Minute", "value": "epm"},
            {"display": "Match Records", "value": "records"},
        ];

        this.typeTabs = new UITabs(this.wrapper, typeTabOptions, this.dataCat);

        this.typeTabs.wrapper.addEventListener("tabChanged", (e) =>{
            this.dataCat = e.detail.newTab;

            
            this.render();
        });
    }

    createRow(data){

        const row = [];

        if(this.mode !== "all" && this.mode !== "custom"){

            const name = (this.mode === "gametypes") ? data.gametype_name : data.map_name;
            row.unshift({"display": name, "value": name.toLowerCase(), "className": "text-left"});
        }

        const keys = ["boots", "body", "pads", "invis", "shp", "belt", "amp"];

        row.push({"display": toPlaytime(data.playtime), "value":data.playtime, "className": "playtime"});

        for(let i = 0; i < keys.length; i++){

            let key = `item_${keys[i]}`;
            if(this.dataCat === "averages"){
                key = `avg_${key}`;
            }else if(this.dataCat === "epm"){
                key = `epm_${key}`;
            }else if(this.dataCat === "records"){
                key = `max_${key}`;
            }

            let display = (this.dataCat === "totals" || this.dataCat === "records") ? ignore0(data[key]) :  data[key].toFixed(3);
            if(display === "0.000") display = "";

            row.push({display, "value": data[key]});
        }

        return row;
    }

    bAnyData(data){

        if(this.mode === "custom") return true;
        
        const keys = ["boots", "body", "pads", "invis", "shp", "belt", "amp"];

        for(let i = 0; i < keys.length; i++){

            let key = `item_${keys[i]}`;
            if(this.dataCat === "averages"){
                key = `avg_${key}`;
            }else if(this.dataCat === "epm"){
                key = `epm_${key}`;
            }else if(this.dataCat === "records"){
                key = `max_${key}`;
            }

            if(data[key] > 0) return true;
        }

        return false;
    }

    bMatchDataFilter(gametypeId, mapId){

        if(this.mode === "all" && (gametypeId !== 0 || mapId !== 0)) return false;
        if(this.mode === "gametypes" && (gametypeId === 0 || mapId !== 0)) return false;
        if(this.mode === "maps" && (mapId === 0 || gametypeId !== 0)) return false;
        if(this.mode === "custom" && (mapId !== this.selectedMap || gametypeId !== this.selectedGametype)) return false;

        return true;
    }
    
    getHeaders(){

        const headers = [
            "Playtime", "Jump Boots", "Body Armour", "Thigh Pads", "Invisibility", 
            "Super Health Pack", "Shield Belt", "Damage Amplifier"
        ];

        if(this.mode === "gametypes"){
            headers.unshift("Gametype");
        }else if(this.mode === "maps"){
            headers.unshift("Map");
        }

        return headers;
    }

    render(){
     
        if(this.mode !== "custom"){
            this.form.className = "hidden";
        }else{
            this.form.className = "form";
        }
        const headers = this.getHeaders();

        const rows = [];
        let footer = null;
        
        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(!this.bMatchDataFilter(d.gametype_id, d.map_id) || !this.bAnyData(d)) continue;

            rows.push(this.createRow(d));
          
        }

        if(this.table === undefined){

            const tableOptions = {
                "className": "t-width-1",
                "headers": headers.map((h) =>{ return {"display": h}}),
                "footer": footer
            };
            this.table = new TESTUITable(this.parent, tableOptions, rows);
        }else{
            this.table.updateRows(rows, headers.map((h) =>{ return {"display": h}}), footer);
        }
    }

}


class PlayerWeaponsSummary{

    constructor(parent, data){

        this.parent = document.querySelector(parent);
        this.data = data;
        this.mode = "all";
        this.dataCat = "totals";
        this.selectedGametype = 0;
        this.selectedMap = 0;

        this.wrapper = UIDiv();

        this.parent.append(this.wrapper);
        UIHeader(this.wrapper, "Weapons Summary", "weapons-sum");

        this.getAllUniqueNames();
        this.createTabs();

        

        this.render();
    }

    sortByDisplayName(a, b){

        a = a.display.toLowerCase();
        b = b.display.toLowerCase();

        if(a < b){
            return -1;
        }else if(a > b){
            return 1;
        }
        return 0;
    }

    getAllUniqueNames(){

        this.gametypeNames = [];
        this.mapNames = [];

        const foundGametypes = new Set();
        const foundMaps = new Set();

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(d.gametype_name !== "All Gametypes" && !foundGametypes.has(d.gametype_id)){
                foundGametypes.add(d.gametype_id);
                this.gametypeNames.push({"value": d.gametype_id, "display": d.gametype_name});
            }

            if(d.map_name !== "All Maps" && !foundMaps.has(d.map_id)){

                foundMaps.add(d.map_id);
                this.mapNames.push({"value": d.map_id, "display": d.map_name});
            }
        }

        this.allMapNames = this.mapNames;
        this.allGametypeNames = this.gametypeNames;
        
        this.gametypeNames.sort(this.sortByDisplayName);
        this.mapNames.sort(this.sortByDisplayName);

        if(this.gametypeNames.length > 0){
            this.selectedGametype = this.gametypeNames[0].value;
        }

        if(this.mapNames.length > 0){
            this.selectedMap = this.mapNames[0].value;
        }
    }

    filterMaps(gametype){

        const found = [];
        const usedIds = new Set();

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(d.gametype_id !== gametype) continue;
            if(usedIds.has(d.map_id) || d.map_id === 0) continue;
            usedIds.add(d.map_id);
            found.push(d);
        }

        return found;
    }

    toggleDropDowns(){

        this.gametypeRow.className = (this.mode === "gametypes" || this.mode === "custom") ? "form-row" : "hidden";
        this.mapRow.className = (this.mode === "maps" || this.mode === "custom") ? "form-row" : "hidden";
        this.form.className = (this.mode === "gametypes" || this.mode === "maps" || this.mode === "custom") ? "form": "hidden";

        if(this.mode === "custom"){

            const currentMaps = this.filterMaps(this.selectedGametype);

            let selectedMap = 0;

            const a = currentMaps.map((d, i) =>{
                if(i === 0) selectedMap = d.map_id;
                return {"value": d.map_id, "display": d.map_name};
            });

            this.selectedMap = selectedMap;

            this.mapSelect.updateOptions(a, 0);
        }else{

            if(this.mode !== "maps"){
                this.selectedMap = 0;
            }


            if(this.mapNames.length > 0){
                this.selectedMap = this.mapNames[0].value;
            }

            this.mapSelect.updateOptions(this.mapNames, this.selectedMap);
        }
    }

    createTabs(){

        const options = [
            {"display": "All Time", "value": "all"},
            {"display": "Gametypes", "value": "gametypes"},
            {"display": "Maps", "value": "maps"},
            {"display": "Custom", "value": "custom"},
        ];


        this.tabs = new UITabs(this.wrapper, options, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{

            this.mode = e.detail.newTab;

            this.toggleDropDowns();
            this.render();
        })

        const dataOptions = [
            {"display": "Totals", "value": "totals"},
            {"display": "Averages", "value": "averages"},
            {"display": "Events Per Minute", "value": "epm"},
        ];

        this.dataTabs = new UITabs(this.wrapper, dataOptions, this.dataCat);

        this.dataTabs.wrapper.addEventListener("tabChanged", (e) =>{
            this.dataCat = e.detail.newTab;
            this.toggleDropDowns();
            this.render();
        });

        this.form = UIDiv(`${(this.mode === "gametypes" || this.mode === "custom") ? "form" : "hidden"}`);

        this.gametypeRow = UIDiv(`form-row ${(this.mode === "gametypes" || this.mode === "custom") ? "" : "hidden"}`);

        this.gametypeRow.append(UILabel("Gametype"));

        this.gametypeSelect = new UISelect(this.gametypeRow, this.gametypeNames, this.selectedGametype, (e) =>{
            this.selectedGametype = parseInt(e);
            this.toggleDropDowns();
            this.render();
        });

        this.form.append(this.gametypeRow);


        this.mapRow = UIDiv(`form-row ${(this.mode === "maps" || this.mode === "custom") ? "" : "hidden"}`);
        this.mapRow.append(UILabel("Map"));

        this.mapSelect = new UISelect(this.mapRow, this.mapNames, this.selectedMap, (e) =>{
            this.selectedMap = parseInt(e);
       
            this.render();
        });

        this.form.append(this.mapRow);

        this.wrapper.append(this.form);

    }

    createRow(d){

        const row = [
            {"display": d.weapon_name, "value":d.weapon_name.toLowerCase(), "className": "text-left"},
            
        ];


        if(this.dataCat !== "epm"){
            row.push({"value": d.total_matches});
        }else{
            row.push({"value": d.playtime, "display": toPlaytime(d.playtime), "className": "playtime"});
        }

        if(this.dataCat === "totals"){

            return [
                ...row,
                {"display": ignore0(d.team_kills), "value": d.team_kills},
                {"display": ignore0(d.max_team_kills), "value": d.max_team_kills},
                {"display": ignore0(d.deaths), "value": d.deaths},
                {"display": ignore0(d.max_deaths), "value": d.max_deaths},
                {"display": ignore0(d.suicides), "value": d.suicides},
                {"display": ignore0(d.max_suicides), "value": d.max_suicides},
                {"display": ignore0(d.kills), "value": d.kills},
                {"display": ignore0(d.max_kills), "value": d.max_kills},
                {"display": `${d.eff.toFixed(2)}%`, "value": d.eff},   
            ];

        }else if(this.dataCat === "averages"){


            let tk = d.avg_team_kills.toFixed(2);
            if(tk === "0.00") tk = "";

            let deaths = d.avg_deaths.toFixed(2);
            if(deaths === "0.00") deaths = "";

            let suicides = d.avg_suicides.toFixed(2);
            if(suicides === "0.00") suicides = "";

            let kills = d.avg_kills.toFixed(2);
            if(kills === "0.00") kills = "";

            return [
                ...row,
                {"display": tk, "value": d.avg_team_kills},
                {"display": deaths, "value": d.avg_deaths},
                {"display": suicides, "value": d.avg_suicides},
                {"display": kills, "value": d.avg_kills},
            ];

        }else if(this.dataCat === "epm"){

            let tk = d.epm_team_kills.toFixed(2);
            let deaths = d.epm_deaths.toFixed(2);
            let suicides = d.epm_suicides.toFixed(2);
            let kills = d.epm_kills.toFixed(2);

            return [
                ...row,
                {"value": d.epm_team_kills, "display": (tk !== "0.00") ? tk : ""},
                {"value": d.epm_deaths, "display": (deaths !== "0.00") ? deaths : ""},
                {"value": d.epm_suicides, "display": (suicides !== "0.00") ? suicides : ""},
                {"value": d.epm_kills, "display": (kills !== "0.00") ? kills : ""},
            ];
        }

        return [];
    }

    bDataMatchFilter(gametypeId, mapId){

        if(this.mode === "all" && (gametypeId !== 0 || mapId !== 0)) return false;
        if(this.mode === "gametypes" && mapId !== 0) return false;
        if(this.mode === "gametypes" && (this.selectedGametype === 0 || gametypeId !== this.selectedGametype)) return false;

        if(this.mode === "maps" && gametypeId !== 0) return false;
        if(this.mode === "maps" && (this.selectedMap === 0 || mapId !== this.selectedMap)) return false;

        if(this.mode === "custom" && (gametypeId !== this.selectedGametype || mapId !== this.selectedMap)) return false;

        return true;
    }


    getTotalsFooter(rows, totals){

        if(this.dataCat === "totals"){

            if(rows.length > 1){

                let eff = 0;

                if(totals.kills > 0){

                    if(totals.deaths === 0 && totals.teamKills === 0){
                        eff = 100;
                    }else{

                        const t = totals.deaths + totals.teamKills;
                        if(t !== 0){
                            eff = (totals.kills / (t + totals.kills)) * 100;
                        }
                    }
                }

                return [
                    {"display": "Totals"},
                    {"display": `${totals.matches}(MAX)`},
                    {"display": "SUM", "dataType": "INT", "callback": ignore0},
                    {"display": "MAX", "dataType": "INT", "callback": ignore0},
                    {"display": "SUM", "dataType": "INT", "callback": ignore0},
                    {"display": "MAX", "dataType": "INT", "callback": ignore0},
                    {"display": "SUM", "dataType": "INT", "callback": ignore0},
                    {"display": "MAX", "dataType": "INT", "callback": ignore0},
                    {"display": "SUM", "dataType": "INT", "callback": ignore0},
                    {"display": "MAX", "dataType": "INT", "callback": ignore0},
                    {"display": `${eff.toFixed(2)}%`},
                ];
            }
        }


        return null;
    }



    render(){

        const totalHeaders = [
            "Name", "Matches", "Team Kills",
            "Worst Team Kills", "Deaths", "Worst Deaths", 
            "Suicides", "Most Suicides", "Kills", 
            "Best Kills", "Efficiency"
        ];

        const avgHeaders = [
           "Name", "Matches", "Team Kills","Deaths", 
           "Suicides", "Kills"
        ];

        const epmHeaders = [
            "Name", "Playtime", "Team Kills", "Deaths", "Suicides", "Kills"
        ];

        const rows = [];

        const totals = {
            "teamKills": 0,
            "deaths": 0,
            "kills": 0,
            "matches": 0
        };

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(!this.bDataMatchFilter(d.gametype_id, d.map_id)) continue;

            totals.teamKills += d.team_kills;
            totals.deaths += d.deaths;
            totals.kills += d.kills;
            if(d.total_matches > totals.matches) totals.matches = d.total_matches;
            rows.push(this.createRow(d));
        }

        let footer = null;

        if(this.dataCat === "totals"){
            footer = this.getTotalsFooter(rows, totals);
        }

        let h = [];

        if(this.dataCat === "totals"){
            h = totalHeaders.map((h) =>{ return {"display": h}});
        }else if(this.dataCat === "averages"){
            h = avgHeaders.map((h) =>{ return {"display": h}});
        }else if(this.dataCat === "epm"){
            h = epmHeaders.map((h) =>{ return {"display": h}});
        }
        
        if(this.table === undefined){

            this.table = new TESTUITable(

                this.parent, 
                {
                    "className": "t-width-1",
                    "headers": h,
                    footer
                },
                rows
            );

        }else{
            this.table.updateRows(rows, h, footer);
        }
    }
}


class PlayerRankingSummary{

    constructor(parent, data){

        if(data.data.length === 0) return;

        this.parent = document.querySelector(parent);
        this.data = data.data;

        this.selectedGametype = 0;
        this.selectedMap = 0;

        UIHeader(this.parent, "Ranking Summary", "rankings-sum");

        const infoContent = `Ranking positions based on gametypes or maps where the player has been active in the last ${data.maxDays} Days.`;

        new UIInfo(this.parent, [infoContent]);

        this.mode = "gametypes";
        this.createTabs();

        this.createForm();
        


        this.render();

    }

    getOptions(type){

        const options = [];
        const used = [];

        const targetKey = (type === "gametype") ? "gametype_id" : "map_id";
        const nameKey = (type === "gametype") ? "gametype_name" : "map_name";

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(used.indexOf(d[targetKey]) !== -1) continue;

            used.push(d[targetKey]);

            options.push({
                "display": d[nameKey], "value": d[targetKey]
            });
        }

        return options;
    }
    createForm(){
        
        this.form = UIDiv("hidden");

        const gametypeRow = UIDiv("form-row");
        gametypeRow.append(UILabel("Gametype"));

        const gametypeSelect = new UISelect(gametypeRow, this.getOptions("gametype"), this.selectedGametype, (e) =>{
   
            this.selectedGametype = parseInt(e);
            this.render();
        })

       

        const mapRow = UIDiv("form-row");
        mapRow.append(UILabel("Map"))
         const mapSelect = new UISelect(mapRow, this.getOptions("map"), this.selectedMap, (e) =>{
   
            this.selectedMap = parseInt(e);
            this.render();
        })

        this.form.append(gametypeRow, mapRow);

        this.parent.append(this.form);
    }

    createTabs(){

        const options = [
            {"display": "Gametypes", "value": "gametypes"},
            {"display": "Maps", "value": "maps"},
            {"display": "Custom", "value": "custom"},
        ];

        this.tabs = new UITabs(this.parent, options, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{
            this.mode = e.detail.newTab;
            this.render();
        }); 
    }


    createRow(data){


        const row = [{"display": `${data.position}${getOrdinal(data.position)}`, "value": data.position, "className": "ordinal"}];

        if(this.mode === "gametypes" || this.mode === "custom"){
            row.push({"display": data.gametype_name, "value": data.gametype_name.toLowerCase()},);
        }

        if(this.mode === "maps" || this.mode === "custom"){
            row.push({"display": data.map_name, "value": data.map_name.toLowerCase()},);
        }

        
        return [...row,
            {"display": toDateString(data.last_active, TIME_ZONE, true), "value": data.last_active, "className": "date"},
            {"value": data.matches},
            {"display": toPlaytime(data.playtime), "value": data.playtime, "className": "playtime"},
            {"display": data.score.toFixed(2), "value": data.score}
        ];
    }

    render(){


        if(this.mode === "custom"){

            this.form.className = "form";

            

        }else{
            this.form.className = "hidden";
        }

        const headers = ["Rank"];


        if(this.mode === "gametypes" || this.mode === "custom"){
            headers.push("Gametype");
        }

        if(this.mode === "maps" || this.mode === "custom"){
            headers.push("Map");
        }

        headers.push("Last Active", "Matches", "Playtime", "Points");


        const rows = [];
        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            
            if(this.mode === "gametypes" && (d.gametype_id === 0 || d.map_id !== 0 )) continue;
            if(this.mode === "maps" && (d.map_id === 0 || d.gametype_id !== 0)) continue;
            if(this.mode === "custom" && (d.gametype_id !== this.selectedGametype || d.map_id !== this.selectedMap)){
                
                continue;
            }

            rows.push(this.createRow(d));
        }

        if(rows.length === 0){

            const row = [];
            for(let i = 0; i < headers.length; i++){

                row.push({"display": "No Data", "value": null});
            }
            rows.push(row);
        }

        if(this.table === undefined){

            this.table = new TESTUITable(
                this.parent,
                {
                    "className": "t-width-1", 
                    "headers": headers.map((h) =>{ return {"display": h}})
                },
                rows
            );
        }else{

            this.table.updateRows(rows, headers.map((h) =>{ return {"display": h}}));
        }
    }
}

class PlayerCTFLeague{

    constructor(parent, data, settings){

        if(data.length === 0) return;
        this.parent = document.querySelector(parent);
        this.data = data;
        this.settings = settings;

        UIHeader(this.parent, "CTF League", "ctf-league");

        this.mode = "gametypes";
        this.createTabs();

        this.createInfo();

        this.render();
    }

    createInfo(){

        this.info = new UIInfo(this.parent, []);


    }

    createTabs(){

        const options = [
            {"display": "Combined", "value": "combined"},
            {"display": "Gametypes", "value": "gametypes"},
            {"display": "Maps", "value": "maps"},
        ];

        this.tabs = new UITabs(this.parent, options, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{
            this.mode = e.detail.newTab;
            this.render();
        });
    }

    createRow(data){


        let name = "Unknown";

        if(this.mode === "gametypes"){
            name = data.gametype_name;
        }else if(this.mode === "maps"){
            name = data.map_name;
        }else if(this.mode === "combined"){
            name = `Lifetime`;
        }


        const row = [
            {
                "display": `${data.position}${getOrdinal(parseInt(data.position))}`, 
                "value": data.position,
                "className": "ordinal"
            },
            {
                "display": name,
                "value": name.toLowerCase(),
                "className": "text-left"
            }
        ];

        const ignore0keys = [
            "total_matches", "wins", "draws", "losses", "cap_for", "cap_against"
        ];

        for(let i = 0; i < ignore0keys.length; i++){
            row.push({"display": ignore0(data[ignore0keys[i]]), "value": data[ignore0keys[i]]});
        }


        let diff = data.cap_offset;

        if(diff > 0){
            diff = `+${diff}`;
        }

        row.push({"display": diff, "value": data.cap_offset},{"display": ignore0(data.points), "value": data.points});


        return row;
    }


    renderInfo(){


        const content = [];

        let infoString = ``;

        if(this.mode === "combined"){

            infoString = `The Combined Table is based on any match that was ctf.`;

        }else if(this.mode === "gametypes"){

            infoString = `Gametype Tables are split by gametype, any map played with the matching gametype is counted.`;

        }else if(this.mode === "maps"){

            infoString = `Map Tables are split by map, any gametype played with the matching map is counted.`;
        }

        const maxSettings = this.settings;

        content.push(
            UIUnorderedList([
                infoString,
                [`Only matches played within `, UIB(maxSettings["Maximum Match Age In Days"].value), " days since the last whole league refresh are counted."],
                [`Only `, UIB(maxSettings["Maximum Matches Per Player"].value), ` of the most recent matches are counted for each player, older matches are ignored.`],
                [`Last Whole League Refresh was on `, UIB(toDateString(maxSettings["Last Whole League Refresh"].value, TIME_ZONE)), `.`] 
            ])

            
        );

        this.info.updateContent(content);
    }

    render(){


        this.renderInfo();

        const headers = [
            "Place", "Name", "Played", "Wins", "Draws", "Losses",
            "Caps For", "Caps Against", "Cap Diff", "Points"
        ];
      
        const rows = [];

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];
            
            if(this.mode === "gametypes" && (d.map_id !== 0 || d.gametype_id === 0)) continue;
            if(this.mode === "maps" && (d.map_id === 0 || d.gametype_id !== 0)) continue;
            if(this.mode === "combined" && (d.map_id !== 0 || d.gametype_id !== 0)) continue;

            rows.push(this.createRow(d));
        }

        if(this.table === undefined){
            this.table = new TESTUITable(this.parent, {"className": "t-width-1", "headers": headers.map((h) =>{return {"display": h}})}, rows);
        }else{
            this.table.updateRows(rows);
        }
    }
}


function playerPermaLinks(parent, hash){

    parent = document.querySelector(parent);

    new UIWatchlistButton(parent, "players", hash);
    UICopyURLToClipboard(parent, "Copy Player Perma Link To Clipboard", `/player/${hash}`);
}

class PlayerWeaponDamage{

    constructor(parent, data){

        if(data.length === 0) return null;

        this.parent = document.querySelector(parent);

        this.wrapper = UIDiv()//new UISection(this.parent, "Weapon Damage Totals");
        UIHeader(this.wrapper, "Weapon Damage Totals", "weapon-damage-totals")
        this.parent.append(this.wrapper);
        this.data = data;

        this.mode = "all";
        this.selectedGametype = 0;
        this.selectedMap = 0;


        this.createTabs();
        this.createDropDowns();

        this.render();

    }

    createTabs(){

        const options = [
            {"display": "Lifetime", "value": "all"},
            {"display": "Gametypes", "value": "gametypes"},
            {"display": "Maps", "value": "maps"},
            {"display": "Custom", "value": "custom"},
        ];

        this.tabs = new UITabs(this.wrapper, options, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{

            this.mode = e.detail.newTab;
            this.render();
        });
    }


    getUniqueOptions(bInitialRender){

        const gametypeOptions = [];
        const mapOptions = [];

        const gametypes = [];
        const maps = [];

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];


            if(d.gametype_id !== 0 && gametypes.indexOf(d.gametype_id) === -1){
                gametypeOptions.push({"display": d.gametype_name, "value": d.gametype_id});
                gametypes.push(d.gametype_id);
            }

            if(this.mode === "custom"){

                if(d.map_id !== 0 && maps.indexOf(d.map_id) === -1 && d.gametype_id === this.selectedGametype){

                    mapOptions.push({"display": d.map_name, "value": d.map_id});
                    maps.push(d.map_id);
                    
                }

                continue;
            }

            
            if(d.map_id !== 0 && maps.indexOf(d.map_id) === -1){

                mapOptions.push({"display": d.map_name, "value": d.map_id});
                maps.push(d.map_id);
            }
        }

        const sortByName = (a, b) =>{
            a = a.display;
            b = b.display;

            if(a < b){
                return -1;
            }else if(a > b){
                return 1;
            }

            return 0;
        }

        gametypeOptions.sort(sortByName);
        mapOptions.sort(sortByName);


        if(bInitialRender){
            if(gametypeOptions.length > 0) this.selectedGametype = gametypeOptions[0].value;
            if(mapOptions.length > 0) this.selectedMap = mapOptions[0].value;
        }
        
       

        return {gametypeOptions,  mapOptions}

    }

    createDropDowns(){

        const {gametypeOptions, mapOptions} = this.getUniqueOptions(true);

        this.form = UIDiv("form");

        this.gametypeSelectRow = UIDiv("hidden");
        this.gametypeSelectRow.append(UILabel("Gametype"));

        this.gametypeSelect = new UISelect(this.gametypeSelectRow, gametypeOptions, this.selectedGametype, (newValue) =>{

            this.selectedGametype = parseInt(newValue);
            this.render();
        });

        this.mapSelectRow = UIDiv("hidden");
        this.mapSelectRow.append(UILabel("Map"));
        
        this.mapSelect = new UISelect(this.mapSelectRow, mapOptions, this.selectedMap, (newValue) =>{

            this.selectedMap = parseInt(newValue);
            this.render();
        });

        this.form.append(this.gametypeSelectRow, this.mapSelectRow);

        this.wrapper.append(this.form);
    }


    updateSelectOptions(){

        const {gametypeOptions, mapOptions} = this.getUniqueOptions(false);

        const bOptionStillExists = this.mapSelect.updateOptions(mapOptions, this.selectedMap);

        if(!bOptionStillExists && mapOptions.length > 0){
            this.selectedMap = parseInt(mapOptions[0].value);
            this.mapSelect.changeSelected(this.selectedMap);
        }

    }

    render(){

        this.updateSelectOptions();

        this.form.className = "hidden";
        

        if(this.mode === "gametypes" || this.mode === "custom"){

            this.gametypeSelectRow.className = "form-row";
            this.form.className = "form";
        }else{
            this.gametypeSelectRow.className = "hidden";
        }

        if(this.mode !== "maps" && this.mode !== "custom"){

            this.mapSelectRow.className = "hidden";
        }else{
            this.mapSelectRow.className = "form-row";
            this.form.className = "form";
        }

        const tableOptions = {
            "className": "t-width-1",
            "headers": [
                {"display": "Weapon"},
                {"display": "Playtime"},
                {"display": "Total Matches"},  
                {"display": "Max Damage"},
                {"display": "Total Damage"},
                {"display": "Average Damage"},
                {"display": "Damage Per Minute"},
            ]
        };


        const rows = [];

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(this.mode === "all" && (d.gametype_id !== 0 || d.map_id !== 0)) continue;
            if(this.mode === "gametypes" &&( d.gametype_id !== this.selectedGametype || d.map_id !== 0)) continue;
            if(this.mode === "maps" &&( d.gametype_id !== 0 || d.map_id !== this.selectedMap)) continue;
            if(this.mode === "custom" && (d.gametype_id !== this.selectedGametype || d.map_id !== this.selectedMap)) continue;

            const row = [];


            row.push(
                
                {"value": d.weapon_id, "display": d.weapon_name,"className": (row.length === 0) ? "text-left" : ""},
                { "display": toPlaytime(d.total_playtime), "value": d.total_playtime, "className": "playtime"},
                {"value": d.total_matches},
               
                {"value": d.max_damage},
                {"value": d.damage},
                {"value": d.avg_damage, "display": d.avg_damage.toFixed(2)},
                {"value": d.damage_per_minute, "display": d.damage_per_minute.toFixed(2)},
            );
    
            rows.push(row);
        }


        if(this.table === undefined){
            this.table = new TESTUITable(this.wrapper, tableOptions, rows);
        }else{
            this.table.updateRows(rows, tableOptions.headers);
        }

    }
}

function UIPlayerProfileSeasonsList(parent, playerId, activeSeasons, seasonsList, playerProfileSeason){

    parent = document.querySelector(parent);

    parent.append(`Player has additional profiles for the following seasons: `);

    if(playerProfileSeason !== 0){

        const a = document.createElement("a");
        a.href = `/season/0/player/${playerId}`;

        
        const elem = UIDiv("player-season-list-link");


        elem.append("All Time");
        a.append(elem);
        parent.append(a);
    }

    for(let i = 0; i < activeSeasons.length; i++){

        const sId = activeSeasons[i];

        let s = null;

        for(let x = 0; x < seasonsList.length; x++){

            s = seasonsList[x];
            if(s.id === sId) break;
        }

        if(s === null){
            console.warn(`Failed to find season info`);
            continue;
        }

        const a = document.createElement("a");
        a.href = `/season/${s.id}/player/${playerId}`;

        
        const elem = UIDiv("player-season-list-link");

        if(s.id === playerProfileSeason) elem.className += ` matching-season`

        elem.append(s.name);
        a.append(elem);
        parent.append(a);
    }
}


class PlayerDamageSummary{

    constructor(parent, data){

        if(data.length === 0) return;
        this.parent = document.querySelector(parent);
        this.data = data;

        this.wrapper = UIDiv();

        this.parent.append(this.wrapper);

        UIHeader(this.wrapper, "Damage Summary", "damage-sum");

        this.selectedGametype = 0;
        this.selectedMap = 0;

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(this.selectedGametype === 0){

                if(d.gametype_id !== 0) this.selectedGametype = d.gametype_id;
                break;
            }

        }
        this.mode = "all-time";
        this.createTabs();


        this.form = UIDiv("form");
        this.wrapper.append(this.form);

        this.render();
    }

    createTabs(){

        const options = [
            {"display": "All Time", "value": "all-time"},
            {"display": "Gametypes", "value": "gametypes"},
            {"display": "Maps", "value": "maps"},
            {"display": "Custom", "value": "custom"},
        ];

        this.tabs = new UITabs(this.wrapper, options, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{

            this.mode = e.detail.newTab;
            this.render();
        });
    }


    renderForm(){

        this.form.innerHTML = ``;

        if(this.mode !== "custom"){

            this.form.className = "hidden";
            return;
        }

        this.form.className = "form";

        

        const gametypeOptions = [];
        const mapOptions = [];

        const gametypes = new Set();
        const maps = new Set();

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

        
            if(d.gametype_id !== 0 && !gametypes.has(d.gametype_id)){

                gametypes.add(d.gametype_id);

                gametypeOptions.push({
                    "display": d.gametype_name,
                    "value": d.gametype_id
                });
            }

            if(d.map_id !== 0 && !maps.has(d.map_id)){
   
                if(this.mode === "custom" && this.selectedGametype !== 0 && d.gametype_id !== this.selectedGametype) continue;
                maps.add(d.map_id);
                
                mapOptions.push({
                    "display": d.map_name,
                    "value": d.map_id
                });
            }
        }

        const sortByName = (a, b) =>{

            a = a.display.toLowerCase();
            b = b.display.toLowerCase();

            if(a < b){
                return -1;
            }else if(a > b){
                return 1;
            }
            return 0;
        }

        
        

        gametypeOptions.sort(sortByName);
        mapOptions.sort(sortByName);

        if(this.selectedGametype === 0 && gametypeOptions.length > 0){
            this.selectedGametype = gametypeOptions[0].value;
        }

        if(this.selectedMap === 0 && mapOptions.length > 0){
            this.selectedMap = mapOptions[0].value;
        }


        const gametypeRow = UIDiv("form-row");
        gametypeRow.append(UILabel("Gametype"));

        new UISelect(gametypeRow, gametypeOptions, this.selectedGametype, (e) =>{
            this.selectedGametype = parseInt(e);
            this.selectedMap = 0;
            this.render();
        });


        const mapRow = UIDiv("form-row");
        mapRow.append(UILabel("Map"));

        new UISelect(mapRow, mapOptions, this.selectedMap, (e) =>{
            this.selectedMap = parseInt(e);
            this.render();

        });

        this.form.append(gametypeRow, mapRow);
    }

    render(){

        this.renderForm();
        const headers = [
            "Matches", 
            "Playtime", 
            "Team Damage Delt", 
            "Team Damage Taken",    
            "Cannon Damage",
            "Drown Damage",
            "Fall Damage",
            "Damage Taken",
            "Damage Delt"
        ]

        if(this.mode !== "all-time" && this.mode !== "custom"){
            headers.unshift("Name");
        }

        const tableOptions = {
            "headers": headers.map((h) => { return {"display": h}})
        };

        const rows = [];

        let name = "";

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(this.mode === "all-time"){

                if(d.gametype_id !== 0 || d.map_id !== 0) continue;

            }else if(this.mode === "gametypes"){

                if(d.gametype_id === 0 || d.map_id !== 0) continue;
                name = d.gametype_name;

            }else if(this.mode === "maps"){

                if(d.map_id === 0 || d.gametype_id !== 0) continue;
                name = d.map_name;

            }else if(this.mode === "custom"){

                if(d.map_id !== this.selectedMap || d.gametype_id !== this.selectedGametype){
                    continue;
                }
            }

            const currentRow = [
                {"value": d.total_matches},
                {"value": d.playtime, "display": toPlaytime(d.playtime, true), "className": "playtime"},
                {"value": d.team_damage_delt, "display": ignore0(d.team_damage_delt)},
                {"value": d.team_damage_taken, "display": ignore0(d.team_damage_taken)},
                {"value": d.cannon_damage, "display": ignore0(d.cannon_damage)},
                {"value": d.drown_damage, "display": ignore0(d.drown_damage)},
                {"value": d.fall_damage, "display": ignore0(d.fall_damage)},
                {"value": d.damage_taken, "display": ignore0(d.damage_taken)},
                {"value": d.damage_delt, "display": ignore0(d.damage_delt)},
            ];

            if(this.mode !== "all-time" && this.mode !== "custom"){

                currentRow.unshift({
                    "display": name, 
                    "value": name.toLowerCase(),
                    "className": "text-left"
                });

            }

            rows.push(currentRow);
        }

        if(this.table === undefined){
            this.table = new TESTUITable(this.wrapper, tableOptions, rows);
        }else{

            this.table.updateRows(rows, tableOptions.headers);
        }
    }
}


class PlayerClassicWeapons{

    constructor(parent, data){

        if(data.length === 0) return;
        this.parent = document.querySelector(parent);
        this.data = data;

        this.mainMode = "all-time";
        this.mode = "totals";
        this.selectedGametype = 0;
        this.selectedMap = 0;

        this.wrapper = UIDiv();

        UIHeader(this.wrapper, "Classic Weapon Stats", "classic-weapons");

        this.parent.append(this.wrapper);

        this.createElems();
        
    }

    getInfoContent(){

        if(this.mode === "totals"){

            return [`Totals for each datatype for each weapon.`];

        }else if(this.mode === "avg"){

            return [`Averages per match for each datatype.`];

        }else if(this.mode === "epm"){

            return [`Events per minute, totals / minutesPlayed.`];

        }else if(this.mode === "match-records"){

            return [`Match records for each datatype.`];
        }

        return ["Not Found"];
    }


    getTableHeaders(){

        const headers = ["Weapon", "Matches","Playtime", "Shots", "Hits", "Accuracy", "Kills", "Deaths", "Damage"];

        if(this.mode === "totals"){

            headers.splice(1,1);
     
        }else if(this.mode === "avg"){

            headers.splice(2,1);
            headers.splice(4,1);

        }else if(this.mode === "epm"){

            headers.splice(1,1);
            headers.splice(4,1);

        }else if(this.mode === "match-records"){

            headers.splice(2,1);
            headers.splice(4,1);
        }

        return headers.map((h) =>{ return {"display": h}});
        

    }


    getSelectOptions(idKey, nameKey){

        const found = new Set();
        const options = [];

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(d[idKey] === 0) continue;

            if(idKey === "map_id" && this.mainMode === "custom"){

                if(d.gametype_id !== this.selectedGametype) continue;
            }

            
            if(!found.has(d[idKey])){
                options.push({"value": d[idKey], "display": d[nameKey]});
                found.add(d[idKey]);
            }
        }

        return options;

    }

    createElems(){

        const mainTabOptions = [
            {"display": "All Time", "value": "all-time"},
            {"display": "Gametypes", "value": "gametypes"},
            {"display": "Maps", "value": "maps"},
            {"display": "Custom", "value": "custom"},
        ];

        this.mainTabs = new UITabs(this.wrapper, mainTabOptions, this.mainMode);

        this.mainTabs.wrapper.addEventListener("tabChanged", (e) =>{

            this.mainMode = e.detail.newTab;
            this.selectedGametype = 0;
            this.selectedMap = 0;

            const gametypeOptions = this.getSelectOptions("gametype_id", "gametype_name");
            

            if(gametypeOptions.length > 0){
                this.selectedGametype = gametypeOptions[0].value;
            }

            this.gametypeSelect.updateOptions(gametypeOptions, this.selectedGametype);

            const mapOptions = this.getSelectOptions("map_id", "map_name");
            if(mapOptions.length > 0){
                this.selectedMap = mapOptions[0].value;
            }

            
            this.mapSelect.updateOptions(mapOptions, this.selectedMap);
            this.render();
        });

        const tabOptions = [
            {"display": "Totals", "value": "totals"},
            {"display": "Match Averages", "value": "avg"},
            {"display": "Events Per Minute", "value": "epm"},
            {"display": "Match Records", "value": "match-records"},
        ];

        this.tabs = new UITabs(this.wrapper, tabOptions, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{
            this.mode = e.detail.newTab;
            this.render();
        });

        this.info = new UIInfo(this.wrapper, this.getInfoContent());


        this.form = UIDiv("form");

        this.gametypeRow = UIDiv("form-row");
        this.gametypeRow.append(UILabel("Gametype"));


        this.gametypeSelect = new UISelect(this.gametypeRow, [], this.selectedGametype, (e) =>{
            this.selectedGametype = parseInt(e);
            this.selectedMap = 0;
            const mapOptions = this.getSelectOptions("map_id", "map_name");

            if(mapOptions.length > 0) this.selectedMap = mapOptions[0].value;
            this.mapSelect.updateOptions(mapOptions, this.selectedMap);
            this.render();
        });

        this.mapRow = UIDiv("form-row");
        this.mapRow.append(UILabel("Map"));

        this.mapSelect = new UISelect(this.mapRow, [], this.selectedMap, (e) =>{
            this.selectedMap = parseInt(e);
            this.render();
        });


        const gametypeOptions = this.getSelectOptions("gametype_id", "gametype_name");
        

        if(gametypeOptions.length > 0){
            this.selectedGametype = gametypeOptions[0].value;
        }

        

        this.gametypeSelect.updateOptions(gametypeOptions, this.selectedGametype);

        const mapOptions = this.getSelectOptions("map_id", "map_name");
        if(mapOptions.length > 0){
            this.selectedMap = mapOptions[0].value;
        }

        this.mapSelect.updateOptions(mapOptions, this.selectedMap);


        this.form.append(this.gametypeRow, this.mapRow);
        this.wrapper.append(this.form);

        this.table = new TESTUITable(this.wrapper, {"headers": this.getTableHeaders()}, this.getTableRows());


        this.render();
    }


    getTableRows(){

        const rows = [];

        const totalsColumns = ["weapon_name", "playtime", "shots", "hits", "accuracy", "kills", "deaths", "damage"];
        const maxColumns = ["weapon_name", "total_matches", "max_shots", "max_hits", "max_kills", "max_deaths", "max_damage"];
        const matchAvgColumns = ["weapon_name", "total_matches", "avg_shots", "avg_hits","avg_kills","avg_deaths","avg_damage"];
        const matchEPMColumns = ["weapon_name", "playtime", "epm_shots", "epm_hits","epm_kills","epm_deaths","epm_damage"];


        let cols = [];

        if(this.mode === "totals"){
            cols = totalsColumns;
        }else if(this.mode === "avg"){
            cols = matchAvgColumns;
        }else if(this.mode === "epm"){
            cols = matchEPMColumns;
        }else if(this.mode === "match-records"){
            cols = maxColumns;
        }

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            if(this.mainMode === "all-time" && (d.gametype_id !== 0 || d.map_id !== 0)) continue;
            if(this.mainMode === "gametypes" && (d.gametype_id !== this.selectedGametype || d.map_id !== 0)) continue;
            if(this.mainMode === "maps" && (d.gametype_id !== 0 || d.map_id !== this.selectedMap)) continue;
            if(this.mainMode === "custom" && (d.gametype_id !== this.selectedGametype || d.map_id !== this.selectedMap)) continue;

            const row = [];

            for(let x = 0; x < cols.length; x++){

                const c = cols[x];

                let value = d[c];
                let display = d[c];
                let className = "";

                const col = {};

                if(c === "weapon_name"){

                    value = d[c].toLowerCase();
                    display = d[c];
                    className = "text-left";

                }else if(c === "playtime"){

                    display = toPlaytime(d[c]);
                    className = "playtime";

                }else if(c === "accuracy"){

                    if(value != 0){
                        display = `${display.toFixed(2)}%`;
                    }else{
                        display = "";
                    }
                }else{

                    if(this.mode === "epm" || this.mode === "avg"){

                        if(value !== 0){
                            display = display.toFixed(2);
                        }else{
                            display = "";
                        }

                    }else{
                        display = ignore0(display);
                    }
                }

                col.display = display;
                col.value = value;
                if(className !== "") col.className = className;
                row.push(col);
            }
           

            rows.push(row);
        }

        return rows;
    }

    render(){


        this.info.updateContent(this.getInfoContent());

        if(this.mainMode === "all-time"){
            this.form.className = "hidden";
        }else{
            this.form.className = "form";
        }

        if(this.mainMode === "gametypes" || this.mainMode === "custom"){
            this.gametypeRow.className = "form-row";
        }else{
            this.gametypeRow.className = "hidden";
        }

        if(this.mainMode === "maps" || this.mainMode === "custom"){
            this.mapRow.className = "form-row";
        }else{
            this.mapRow.className = "hidden";
        }

        const tableHeaders = this.getTableHeaders();

        this.table.updateRows(this.getTableRows(), tableHeaders);
    }
}