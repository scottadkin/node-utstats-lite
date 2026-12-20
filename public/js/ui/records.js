class RecordsPage{

    constructor(siteName, parent, mode, validTypes, modeTitles, gametypes, maps, 
        gametypeMapCombos, selectedGametype, selectedMap, recordType, minimumMatchesPlayed, data, totalResults,
        page, perPage, ctfGametypes, ctfMaps, domGametypes, domMaps, seasonId, seasonInfo,
        bSkipSeasonLinks
    ){

        this.siteName = siteName;
        this.parent = document.querySelector(parent);
        this.mode = mode;
        this.validTypes = validTypes;
        this.modeTitles = modeTitles;

        this.seasonId = parseInt(seasonId);
        if(this.seasonId !== this.seasonId) throw new Error(`seasonId must be a valid integer`);

        this.seasonInfo = seasonInfo;
        this.bSkipSeasonLinks = bSkipSeasonLinks;

        this.gametypes = gametypes;
        this.maps = maps;
        this.gametypeMapCombos = gametypeMapCombos;

        this.selectedRecordType = recordType;
        this.selectedGametype = parseInt(selectedGametype);
        this.selectedMap = parseInt(selectedMap);
        this.selectedMinimumMatches = parseInt(minimumMatchesPlayed);
        this.data = data;
        this.totalResults = totalResults;

        page = parseInt(page);
        if(page !== page) page = 1;

        perPage = parseInt(perPage);
        if(perPage !== perPage) perPage = 25;

        page++;

        this.page = page;
        this.perPage = perPage;
        this.ctfGametypes = ctfGametypes;
        this.ctfMaps = ctfMaps;
        this.domGametypes = domGametypes;
        this.domMaps = domMaps;


        this.createTabs();
        this.createInfo();
        this.createDropDowns();

        this.header = UIHeader(null, "Records");
        this.parent.append(this.header);

        this.render();
    }

    createTabs(){

        const options = [
            {"display": "Player Match Records", "value": "player-match"},
            {"display": "Player Lifetime Records", "value": "player-lifetime"},
            {"display": "Player Events Per Minute Records", "value": "player-epm"},
            {"display": "Player Match Average Records", "value": "player-avg"},
        ];

        this.tabs = new UITabs(this.parent, options, this.mode); 

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{

            this.mode = e.detail.newTab;
            this.updateInfoContent();

            this.page = 1;

            
            this.updateRecordsOptions();


            this.loadData();
            this.pagination.changeUrl(`${this.createUrl()}&page=`);  
            
            this.render();
        });
    }

    async loadData(){

        try{
            

            this.updateHistory();

            let url = `/json/load-records/?cat=${this.mode}`;
            url += `&rt=${this.selectedRecordType}`;
            url += `&gid=${this.selectedGametype}`;
            url += `&mid=${this.selectedMap}`;
            url += `&p=${this.page}&pp=${this.perPage}`;
            url += `&mm=${this.selectedMinimumMatches}`;
            url += `&season=${this.seasonId}`

            const req = await fetch(`${url}`);

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            this.data = res.data;
            this.totalResults = res.totalResults;
            this.page = res.page + 1;
            this.perPage = res.perPage;


            this.render();

        }catch(err){
            console.trace(err);
            new UINotification( "error", "Failed To Load Data", err.toString());
        }
    }

    createUrl(){

        const urlBase = (this.bSkipSeasonLinks) ? 
        `/records` : 
        `/season/${this.seasonId}/records`;
        
     

        let url = urlBase;

        url += `?mode=${this.mode}&rec=${this.selectedRecordType}`;
        url += `&gid=${this.selectedGametype}&mid=${this.selectedMap}`;

        return `${url}&mm=${this.selectedMinimumMatches}`;
    }

    updateHistory(){
        history.pushState({}, "", this.createUrl());
    }

    updateInfoContent(){

        const content = [];

        if(this.mode === "player-match"){

            content.push(`Player match records are the highest values for a specific stat in a single match.`);

        }else if(this.mode === "player-lifetime"){

            content.push(`Player lifetime records are the total values for a specific stat.`);

        }else if(this.mode === "player-epm"){

            content.push(`Player event per minute records are the player's totals divided by playtime.`);

        }else if(this.mode === "player-avg"){
            content.push(`Player averages are based on total values divided by total matches.`);
        }

        this.info.updateContent(content);
    }

    createInfo(){

        this.info = new UIInfo(this.parent, []);

        this.updateInfoContent();
    }


    getIdName(type, id){

        const options = (type === "gametypes") ? this.gametypes : this.maps;

        for(let i = 0; i < options.length; i++){

            const m = options[i];

            if(m.id === id) return m.name;
        }

        return "Not Found";
    }


    getMapOptions(){

        const options = [];

        for(const [gametypeId, mapList] of Object.entries(this.gametypeMapCombos)){

            if(this.selectedGametype === 0 || this.selectedGametype == gametypeId){

                for(let i = 0; i < mapList.length; i++){

                    const m = mapList[i];
                    options.push({"display": this.getIdName("maps", m), "value": m});

                }
            }  
        }

        options.sort(sortUISelectOptionsByDisplay);
        options.unshift({"display": "Any", "value": 0});


        return options;
    }


    getRecordOptions(){

        if(this.validTypes[this.mode] === undefined){

            throw new Error(`${this.mode} is not a valid record mode`);
        }

        

        return this.validTypes[this.mode];
    }

    bGametypeCTF(gametypeId){

        return this.ctfGametypes.indexOf(gametypeId) !== -1;
    }

    bMapCTF(mapId){

        return this.ctfMaps.indexOf(mapId) !== -1;
    }

    updateRecordsOptions(){

        const allOptions = this.getRecordOptions();


        const options = [];

        const bCTFGametype = this.bGametypeCTF(this.selectedGametype);
        const bMapCTF = this.bMapCTF(this.selectedMap);

        for(let i = 0; i < allOptions.length; i++){

            const a = allOptions[i];

            if(a.group === "CTF" && ((!bCTFGametype && this.selectedGametype !== 0) || (!bMapCTF && this.selectedMap !== 0)) ) continue;

            options.push(a);
        }

        if(!this.recordSelect.updateOptions(options, this.selectedRecordType)){


            this.recordSelect.changeSelected(options[0].value);
            this.selectedRecordType = options[0].value;
            //this.updateHistory();
            this.render();
        }
        
    }

    createDropDowns(){


        this.form = UIDiv("form");

        
        this.recordRow = UIDiv("form-row");
        this.recordRow.append(UILabel("Record Type"));
        this.recordSelect = new UISelect(this.recordRow, [], this.selectedRecordType, (e) =>{

            this.selectedRecordType = e;
            this.page = 1;
            this.loadData();
            this.updateRecordsOptions();
            this.pagination.changeUrl(`${this.createUrl()}&page=`);  
            
        });
        
        this.updateRecordsOptions();

        this.gametypeRow = UIDiv("form-row");
        this.mapRow = UIDiv("form-row");

        this.gametypeRow.append(UILabel("Gametype"));
        this.mapRow.append(UILabel("Map"));


        const gametypeOptions = this.gametypes.map((g) =>{
            return {"display": g.name, "value": g.id};
        });

        
        gametypeOptions.sort(sortUISelectOptionsByDisplay)


        gametypeOptions.unshift({"display": "Any", "value": 0});

        this.gametypeSelect = new UISelect(this.gametypeRow, gametypeOptions, this.selectedGametype, (e) =>{

            this.selectedGametype = parseInt(e);
            
            if(!this.mapSelect.updateOptions(this.getMapOptions(), this.selectedMap)){
    
                const newSel = this.mapSelect.options[0]?.value ?? 0;
                this.mapSelect.changeSelected(newSel);
                this.selectedMap = newSel;
                this.page = 1;
            }
            this.updateRecordsOptions();

            this.pagination.changeUrl(`${this.createUrl()}&page=`);

            
            
            this.loadData();

        });

        this.mapSelect = new UISelect(this.mapRow, this.getMapOptions(), this.selectedMap, (e) =>{

            this.selectedMap = parseInt(e);
            this.page = 1;
            this.updateRecordsOptions();
            this.pagination.changeUrl(`${this.createUrl()}&page=`);
            this.loadData();
        });


        this.minMatchesRow = UIDiv("form-row");
        this.minMatchesRow.append(UILabel("Minimum Matches Played"));

        const minMatchesOptions = [0, 5, 10, 15, 20, 25, 50, 75, 100, 200, 250, 500, 1000].map((v) =>{
            return {"display": v, "value": v};
        });

        this.minMatchesSelect = new UISelect(this.minMatchesRow, minMatchesOptions, this.selectedMinimumMatches, (e) =>{

            this.selectedMinimumMatches = parseInt(e);
            this.page = 1;
            this.pagination.changeUrl(`${this.createUrl()}&page=`);
            this.loadData();
        });

        this.form.append(this.recordRow, this.gametypeRow, this.mapRow, this.minMatchesRow);
        this.parent.append(this.form);

    }


    getDisplayName(name){

        const options = this.validTypes[this.mode] ?? null;

        if(options === null) throw new Error(`validTypes is null`);

        for(let i = 0; i < options.length; i++){

            const {display, value} = options[i];

            if(value === name) return display;
        }



        return "Not Found";
    }

    updateHeader(){

        const displayName = this.getDisplayName(this.selectedRecordType);

        let title = "";

        if(this.mode === "player-match"){

            title = "Player Single Match Records";

        }else if(this.mode === "player-lifetime"){

            title = "Player Lifetime Records";

        }else if(this.mode === "player-epm"){
            title = "Player Events Per Minute Records";
        }else if(this.mode === "player-avg"){
            title = "Player Match Average Records";
        }


        if(this.seasonInfo.id === 0){

            document.title = `${displayName} - ${title} - ${this.siteName}`;
        }else{

            document.title = `${displayName} - ${this.seasonInfo.name} - ${title}`;
        }

        this.header.innerHTML = '';
        this.header.append(`${displayName} - ${title}`);
    }

    render(){

        this.updateHeader();
        const tableOptions = {
            "className": "t-width-1",
            "bNoSort": true,
            "headers": [
                {"display": "Pos"},
                {"display": "Player"},
                {"display": "Last Seen"},
                {"display": "Matches Played"},
                {"display": "Total Playtime"},
                {"display": this.getDisplayName(this.selectedRecordType)},
            ]
        };

        const timeParseKeys = ["playtime", "max_playtime", "carry_time", "avg_carry_time", "max_carry_time"];

        const bNeedTimeParse = timeParseKeys.indexOf(this.selectedRecordType) !== -1;

        const rows = this.data.map((d, i) =>{

            const pos = i + 1 + (this.page - 1) * this.perPage;

            let value = d.record_value;

            let valueClassName = "";

            
            if(!bNeedTimeParse){

                if(this.mode === "player-epm"){
                
                    if(value % 1 != 0){
                        value = value.toFixed(3);
                    }

                }else if(this.mode === "player-avg"){

                    if(value % 1 != 0){
                        value = value.toFixed(2);
                    }
                }

            }else{

                value = toPlaytime(value);
                valueClassName = "playtime";
            }

            return [
                {
                    "display": `${pos}${getOrdinal(pos)}`, "className": "ordinal"
                },
                {"display": UIPlayerLink({
                    "playerId": d.player_id,
                    "country": d.country,
                    "name": d.player_name,
                    "bTableElem": true,
                    "seasonId": this.seasonId,
                    "bSkipSeasonLinks": this.bSkipSeasonLinks
                }),
                 "bSkipTD": true
            },
                {"display": toDateString(d.last_active, TIME_ZONE, true), "className": "date"},
                {"display": d.total_matches},
                {"display": toPlaytime(d.playtime), "className": "playtime"},
                {"display": value, "className": valueClassName},
            ];
        });

        if(this.table === undefined){

            this.table = new TESTUITable(this.parent, tableOptions, rows);
        }else{

            this.table.updateRows(rows, tableOptions.headers);
        }


        if(this.pagination === undefined){
            this.pagination = new UIPagination(this.parent, `${this.createUrl()}&page=`, this.totalResults, this.perPage, this.page);
        }else{
            this.pagination.updateResults(this.page, this.totalResults, this.perPage);
        }

    }
}