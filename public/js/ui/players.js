class PlayersSearchForm{

    constructor(parent, seasonId, searchName, sortBy, order, perPage, page, siteName, bSkipSeasonLinks, displayMode){

        this.parent = document.querySelector(parent);
        
        this.seasonId = parseInt(seasonId);
        if(this.seasonId !== this.seasonId) throw new Error(`seasonId must be valid integer`);
        this.searchName = searchName;
        this.sortBy = sortBy;
        this.order = order;
        this.perPage = perPage;
        this.page = page;
        this.siteName = siteName;
        this.displayMode = displayMode;
        this.bSkipSeasonLinks = bSkipSeasonLinks;

        this.data = {"players": [], "totalPlayers": 0};

        UIHeader(this.parent, "Player Search");
        this.wrapper = UIDiv("form");


        this.content = UIDiv();
        this.parent.append(this.content);

        this.headers = [
            {"display": "Name", "value": "name"}, 
            {"display": "Last Active", "value": "last_active"}, 
            {"display": "Score",  "value": "score"}, 
            {"display": "Frags",  "value": "frags"}, 
            {"display": "Kills",  "value": "kills"}, 
            {"display": "Deaths",  "value": "deaths"}, 
            {"display": "Suicides",  "value": "suicides"}, 
            {"display": "Eff",  "value": "eff"}, 
            {"display": "Matches",  "value": "matches"}, 
            {"display": "Wins",  "value": "wins"}, 
            {"display": "Playtime", "value": "playtime"},
        ];


        this.createFormElems();

        this.loadData();

        this.parent.append(this.wrapper, this.content);

    }

    async loadData(){

        try{

            const usedSeason = this.seasonId;

            let slug = `?name=${encodeURIComponent(this.searchName)}&season=${usedSeason}&sortBy=${this.sortBy}`;
            slug += `&order=${this.order}&perPage=${this.perPage}&page=${this.page}`;
         
            const req = await fetch(`/json/player-search/${slug}`);

            const res = await req.json();
         
            if(res.error !== undefined) throw new Error(res.error);

            this.data = res;
       
            this.render();

        }catch(err){
            console.trace(err);
            new UINotification( "error", "Failed To Load Players", err.toString());
        }
    }

    changeSelected(){


        const baseURL = (this.bSkipSeasonLinks) ? `/players` : `/season/${this.seasonId}/players`

        const url = `${baseURL}?name=${this.searchName}&sortBy=${this.sortBy}&order=${this.order}&display=${this.displayMode}&perPage=${this.perPage}`;

        history.pushState(null, "", url);

        this.sortByElem.elem.select.value = this.sortBy;
        this.orderElem.elem.select.value = this.order;

        this.loadData();
        
    }

    createFormElems(){

        const searchRow = UIDiv("form-row");
        

        const nameElem = UIInput("text", "name", this.searchName, "Player Name...", (newValue) =>{
            this.searchName = newValue;
            document.title = `${(newValue !== "") ? `${newValue} - ` : ``}Player Search - ${this.siteName}`;
            this.page = 1;
            this.changeSelected();
        });

        nameElem.focus();

        searchRow.append(UILabel("Name"), nameElem);

        const sortRow = UIDiv("form-row");

        this.sortByElem = new UIPlayerSortBySelect(sortRow, this.sortBy, (newValue) =>{
            this.sortBy = newValue;
            this.page = 1;
            this.changeSelected();
        });

        sortRow.append(UILabel("Sort By"), this.sortByElem.elem.select);

        const orderRow = UIDiv("form-row");
        orderRow.append(UILabel("Order"));

        this.orderElem = new UIOrderSelect(orderRow, this.order, (newValue) =>{
            this.order = newValue;
            this.changeSelected();
        })

        const perPageRow = UIDiv("form-row");
        perPageRow.append(UILabel("Per Page"));

        new UIPerPageSelect(perPageRow, this.perPage, "per-page", (newValue) =>{
            this.perPage = newValue;
            this.changeSelected();
        });


        const displayRow = UIDiv("form-row");

        displayRow.append(UILabel("Display Mode"));

        const displayOptions = [
            {"display": "Default", "value": "default"},
            {"display": "Table", "value": "table"},
            
        ];

        const displaySelect = new UISelect(displayRow, displayOptions, this.displayMode, (e) =>{
            this.displayMode = e;
            this.changeSelected();
        })

        this.wrapper.append(searchRow, sortRow, orderRow, perPageRow, displayRow);
    }

    createPlayerRow(player){


        return [
            {
                "display": UIPlayerLink({
                    "playerId": player.id,
                    "name": player.name, 
                    "country": player.country, 
                    "bTableElem": true, 
                    "className": "text-left",
                    "seasonId": this.seasonId,
                    "bSkipSeasonLinks": this.bSkipSeasonLinks
                }),
                "bSkipTD": true
            },

            {
                "display": toDateString(player.last_active, TIME_ZONE, true), "className": "date"
            },
            {   "display": ignore0(player.score) },
            {   "display": ignore0(player.frags) },
            {   "display": ignore0(player.kills) },
            {   "display": ignore0(player.deaths) },
            {   "display": ignore0(player.suicides) },
            {   "display": `${player.efficiency.toFixed(2)}%` },
            {   "display": ignore0(player.total_matches) },
            {   "display": ignore0(player.wins) },
            {   "display": toPlaytime(player.playtime), "className": "playtime" },
        ]

    }

    sortByHeader(targetKey){

        if(this.sortBy === targetKey){

            this.order = (this.order === "ASC") ? "DESC" : "ASC";
        }else{
            this.order = "ASC";
            this.sortBy = targetKey;
        }

        this.changeSelected();
    }

    labelClick(newSort){

        if(this.sortBy === newSort){
            this.order = (this.order === "ASC") ? "DESC" : "ASC";
        }else{
            this.order = "ASC";
        }
        this.sortBy = newSort;
        this.changeSelected();
    }

    renderCards(){

        for(let i = 0; i < this.data.players.length; i++){

            const p = this.data.players[i];

            this.content.append(UIInfoBox(UIPlayerLink({
                "name": p.name,
                "country": p.country,
                "playerId": p.id
            }),
                [
                    UIInfoBoxLV("Playtime", toPlaytime(p.playtime), () =>{
                        this.labelClick("playtime");
                    }),
                    UIInfoBoxLV("Matches", p.total_matches, () =>{
                        this.labelClick("matches");
                    }),
                    UIInfoBoxLV("Wins",  `${p.wins} (${p.winrate.toFixed(2)}%)`, () =>{
                        this.labelClick("wins");
                    }),
    
                    
                    UIInfoBoxLV("Score", p.score, () =>{
                        this.labelClick("score");
                    }),
                    UIInfoBoxLV("Frags", p.frags, () =>{
                        this.labelClick("frags");
                    }),
                    UIInfoBoxLV("Kills", p.kills, () =>{
                        this.labelClick("kills");
                    }),
                    UIInfoBoxLV("Deaths", p.deaths, () =>{
                        this.labelClick("deaths");
                    }),
                    UIInfoBoxLV("Suicides", p.suicides, () =>{
                        this.labelClick("suicides");
                    }),
                    UIInfoBoxLV("Efficiency", `${p.efficiency.toFixed(2)}%`, () =>{
                        this.labelClick("efficiency");
                    }),
                    UIInfoBoxLV("Last Active", toDateString(p.last_active, TIME_ZONE), () =>{
                        this.labelClick("last_active");
                    }),

                ]
            ));

        }
    }

    renderTable(){

        const tableOptions = {
            "headers": this.headers.map((h) =>{ return {
                "display": h.display,
                "callback": () =>{ 
                    
                    this.sortByHeader(h.value);
                }
            }}),
            "className": "t-width-1",
            "bNoSort": true
        };

        const rows = [];
        

        for(let i = 0; i < this.data.players.length; i++){

            const p = this.data.players[i];

            rows.push(this.createPlayerRow(p));
        }


        new TESTUITable(this.content, tableOptions, rows);
    }

    render(){

        this.content.innerHTML = ``;

        if(this.displayMode === "default"){
            this.renderCards();
    
        }else if(this.displayMode === "table"){
            this.renderTable();
        }

        

        this.pagination = new UIPagination(this.content, (newPage) =>{
            this.page = newPage;
            this.changeSelected();
        }, this.data.totalPlayers, this.perPage, this.page);
    }
}