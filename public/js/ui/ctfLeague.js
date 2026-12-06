function renderTypeTabs(parent, currentMode, seasonId, bSkipSeasonLinks){

    seasonId = parseInt(seasonId);
    if(seasonId !== seasonId) throw new Error(`seasonId must be a valid integer`);
    parent = document.querySelector(parent);

    const tabOptions = [
        {"display": "Combined", "value": "combined"},
        {"display": "Gametypes", "value": "gametypes"},
        {"display": "Maps", "value": "maps"},
    ];

    const tabs = new UITabs(parent, tabOptions, currentMode);

    tabs.wrapper.addEventListener("tabChanged", (e) =>{
        const urlBase = (bSkipSeasonLinks) ? `/ctfleague/` : `/season/${seasonId}/ctfleague/`;

        window.location.replace(`${urlBase}?mode=${e.detail.newTab}`);
    });
}


class CTFLeagueFilterForm{

    constructor(parent, mode, gametypeNames, mapNames, id, gId, seasonId, bSkipSeasonLinks){
        
        if(mode === "combined") return;
        this.parent = document.querySelector(parent);
        this.mode = mode;
        this.gametypeNames = gametypeNames;
        this.seasonId = parseInt(seasonId);
        if(this.seasonId !== this.seasonId) throw new Error(`seasonId must be valid integer`)
        this.mapNames = mapNames;
        this.bSkipSeasonLinks = bSkipSeasonLinks;
        this.id = parseInt(id);
        this.gId = parseInt(gId);

        this.wrapper = UIDiv("form");
        this.parent.append(this.wrapper);

        this.createForm();
    }

    sortByName(a, b){
  
        a = a.name.toLowerCase();
        b = b.name.toLowerCase();
        if(a < b) return -1;
        if(a > b) return 1;
        return 0;
        
    }


    createDropDown(type){

        const row = UIDiv("form-row");


        const labelFor = (type === "gametypes") ? "gametype" : "map";
        const labelDisplay = (type === "gametypes") ? "Gametype" : "Map";

        const label = UILabel(labelDisplay, labelFor)

        row.append(label);
        this.wrapper.append(row);

        const names = (type === "gametypes") ? this.gametypeNames : this.mapNames;
        const orderedNames = [];

        for(const [id, name] of Object.entries(names)){
            orderedNames.push({id, name});
        }

        orderedNames.sort(this.sortByName);

        if(this.mode === "maps" && type == "gametypes"){
            orderedNames.unshift({"id": "0", "name": "Any"});
        }


        let currentValue = this.id;


        if(type === "gametypes" && this.mode === "maps"){

            currentValue = this.gId;
        }

        const select = new UISelect(row, orderedNames.map((o) =>{ return {"display": o.name, "value": parseInt(o.id)}}),
            currentValue,
        (e) =>{

            if(this.mode === "gametypes"){

                this.id = parseInt(e);

            }else if(this.mode === "maps"){

                const targetKey = (type === "gametypes") ? "gId" : "id";

                this[targetKey] = parseInt(e);
            }

            const urlBase = (this.bSkipSeasonLinks) ? `/ctfleague/` : `/season/${this.seasonId}/ctfleague/`;
            
            let newUrl = `${urlBase}?mode=${this.mode}`;

            if(this.mode === "maps"){
                newUrl+=`&id=${this.id}&gid=${this.gId}`;
                   
            }else{
                newUrl+=`&id=${this.id}`;
            }
    

            window.location = newUrl;
        }, labelFor, labelFor);

        
    }

    createForm(){

        this.createDropDown("gametypes");
        
        if(this.mode === "maps"){
            this.createDropDown("maps");
        }


    }
}


class CTFLeagueTable{

    constructor(parent, mode, data, id, gId, page, perPage, subHeader, seasonId, bSkipSeasonLinks){
        
        console.log(data);
        this.parent = document.querySelector(parent);
        this.mode = mode;
        this.data = data;
        this.seasonId = parseInt(seasonId);
        if(this.seasonId !== this.seasonId) throw new Error(`seasonId must be valid integer`);
        this.bSkipSeasonLinks = bSkipSeasonLinks;
        if(this.data.data.length === 0){

            new UIInfo(this.parent, [`There are no players in this CTF League Table.`]);
            return;
        }

        this.id = id;
        this.gId = gId;
        this.currentPage = page;
        this.perPage = perPage;

        
        UIHeader(this.parent, `${subHeader} - Player League`);
        this.content = UIDiv();
        this.parent.append(this.content);


        this.render();
    }


    render(){
        
         const headers  = [

            {"display": "#", "hoverTitle": "Position", "hoverContent": "Player's position in the current table."},
            {"display": "Player", "hoverTitle": "Player", "hoverContent": "The name of the player."},
            {"display": "MP", "hoverTitle": "Matches Played", "hoverContent": "Matches played towards the current table."},
            {"display": "W", "hoverTitle": "Wins", "hoverContent": "Total wins the player has."},
            {"display": "D", "hoverTitle": "Draws", "hoverContent": "Total draws the player has."},
            {"display": "L", "hoverTitle": "Losses", "hoverContent": "Total losses the player has."},
            {"display": "Caps", "hoverTitle": "Flag Captures", "hoverContent": "Total flag caps by the player."},
            {"display": "Assists", "hoverTitle": "Flag Assists", "hoverContent": "Total flag assists by the player."},
            {"display": "FKill", "hoverTitle": "Flag Kills", "hoverContent": "Total flag kills by the player."},
            {"display": "Cover", "hoverTitle": "Flag Covers", "hoverContent": "Total flag covers by the player."},
            {"display": "CF", "hoverTitle": "Caps For", "hoverContent": "Total caps the player's team has gotten."},
            {"display": "CA", "hoverTitle": "Caps Against", "hoverContent": "Total caps the player's team has let the other team get."},
            {"display": "COffset", "hoverTitle": "Caps Offset", "hoverContent": "CapsFor - CapsAgainst."},
            {"display": "Points", "hoverTitle": "Points", "hoverContent": "Total points a player has."},
         ];
         
        const tableOptions = {
            "headers": headers.map((h) =>{

                const th = document.createElement("th");

                new UIBasicMouseOver(th, h.hoverTitle, h.hoverContent)
                th.append(h.display);

                return {"display": th, "bSkipTH": true};
            }),
            "className": "t-width-1",
            "bNoSort": true
        }

        
  
       // tableOptions.headers[0] =;

        const rows = [];

        for(let i = 0; i < this.data.data.length; i++){

            const d = this.data.data[i];
            
            let pos = 1;

            pos = i + 1 + (this.perPage * (this.currentPage - 1));

            rows.push([
                {"display": `${pos}${getOrdinal(pos)}`, "className": "ordinal"},
                {
                    "display": UIPlayerLink({
                        "playerId": d.player.id, 
                        "name": d.player.name, 
                        "country": d.player.country, 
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

        this.table = new TESTUITable(this.content, tableOptions, rows);

        const urlBase = (this.seasonId === 0) ? `/ctfleague/` : `/season/${this.seasonId}/ctfleague/`;

        const url = `${urlBase}?mode=${this.mode}${(this.mode === "gametypes") ? `&id=${this.id}` : `&gid=${this.gId}&id=${this.id}`}&page=`;

        new UIPagination(this.parent, url, this.data.totalRows, this.perPage, this.currentPage);
    }
}


class CTFLeagueInfo{

    constructor(parent, mode, maxMatchAge, maxPlayerMatches, seasonInfo, lastLeagueRefresh){

        this.parent = document.querySelector(parent);

        this.mode = mode;
        this.maxMatchAge = maxMatchAge;
        this.maxPlayerMatches = maxPlayerMatches;
        this.seasonInfo = seasonInfo;
        this.lastLeagueRefresh = lastLeagueRefresh;

        this.createElems();

    }

    getLeagueType(mode){

        let leagueType = "Unknown";

        if(mode === "gametypes") leagueType = "Gametype";
        if(mode === "maps") leagueType = "Map";
        if(mode === "combined") leagueType = "Combined(Any CTF Gametype and Map combination)";

        return leagueType;
    }
    createElems(){

        this.wrapper = UIDiv();

        const listItems = [
            [UIB("3 Points"), ` per match for players on the winning team.`],
            [UIB("1 Point"), ` per match for players for tie games.`],
            [UIB("0 Points"), ` per match for players on the losing team.`],
        ];


        if(this.maxMatchAge === 0 && this.seasonInfo.id === 0){
            listItems.push([
                `Only matches played in the previous `,UIB(this.maxMatchAge), ` ${plural(this.maxMatchAge, "day")} are counted towards a league.`
            ]);
        }

        if(this.maxMatchAge !== 0 && this.seasonInfo.id !== 0){

            const startDateByDayLimit = new Date(new Date(this.seasonInfo.end_date ?? new Date(Date.now())) - (60 * 60 * 24 * 1000) * this.maxMatchAge);
            const seasonStartDate = new Date(this.seasonInfo.start_date ?? new Date(0));

            const realStartDate = (startDateByDayLimit < seasonStartDate) ? seasonStartDate : startDateByDayLimit; 
            const endDate = new Date(this.seasonInfo.end_date ?? new Date(Date.now()))

            listItems.push([

                "Only matches played between ", UIB(toDateString(realStartDate.toISOString())),
                " and ", UIB(toDateString(endDate.toISOString())), " are counted towards a league."
            ]);

        }

        if(this.maxPlayerMatches !== 0){

            listItems.push(
                [
                    "Players have a maximum of ", 
                    UIB(this.maxPlayerMatches), 
                    " ", 
                    plural(this.maxPlayerMatches, "match"), 
                    " counted towards a league, only their most recent will be counted if they play more"
                ]
            );
        }

        listItems.push([UIB("MP"),` = Matches Played, `,UIB("W"),` = Wins, `,UIB("D"),` = Draws, `,UIB("L"),` = Losses`]);
        listItems.push([UIB("Caps"), ` = Caps made by the player.`]);
        listItems.push([UIB("Assists"),` = Assists made by the player.`]);
        listItems.push([UIB("Covers"),` = Covers made by the player.`]);
        listItems.push([UIB("FKill"),` = Flag Kills made by the player.`]);
        listItems.push([UIB("CF"), ` Caps For(Total caps made by team)`]);
        listItems.push([UIB("CA"), ` Caps Against(Total caps made by enemy team)`]);
        listItems.push([UIB("COffset"), ` Cap Offset(CF - CA)`]);

        const openContent = [
            UIUnorderedList(listItems),
            UIBr(),
            `Last whole ${this.getLeagueType(this.mode)} league refresh took place on `, UIB(this.lastLeagueRefresh),
            UIBr(),
            `All leagues are refreshed once every 24 hours to remove players and matches outside the specified time frame, 
            and every time a match with the same gametype or map is imported.`
        ];

        
       
        new UICollapsibleDiv(this.parent, ["About CTF League"], openContent, "max-text-width center", "text-center");
        this.parent.append(UIBr());
    }
}