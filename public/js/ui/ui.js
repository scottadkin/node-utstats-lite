function UIDiv(className){

    const elem = document.createElement("div");
    if(className !== undefined) elem.className = className;

    return elem;
}

function UIBr(){
    return document.createElement("br");
}

function UIB(text, className){
    
    const elem = document.createElement("b");
    if(className !== undefined) elem.className = className;
    elem.append(text);
    return elem;
}

function UIButton(text, className){

    const elem = document.createElement("button");
    elem.append(text);
    if(className !== undefined) elem.className = className;

    return elem;
}


function UISpan(text, className){

    const elem = document.createElement("span");

    if(className !== undefined) elem.className = className;
    elem.append(text);

    return elem;
}

function UILabel(label, htmlFor){

    const elem = document.createElement((htmlFor === undefined) ? "span" : "label");

    if(htmlFor === undefined) elem.className = "form-label";

    if(htmlFor !== undefined){
        elem.htmlFor = htmlFor;
    }
    elem.innerHTML = label;

    return elem;
}

/**
 *  Gets the HTMLElement if it's a string or returns original input 
 * @param {string | HTMLElement} input 
 */
function getHTMLDom(input){

    if(typeof input === "string"){
        const elem = document.querySelector(input);

        if(elem === null) throw new Error(`Failed to get element, getParentDom()`);

        return elem;
    }

    return input;
}

/**
 * If parent is null return the element else append
 * @param {HTMLElement | null} parent 
 * @param {*} data 
 * @param {*} small 
 * @param {*} bTableElem 
 * @returns 
 */
function UIMatchScoreBox(parent, data, small, bTableElem){

    const wrapper = document.createElement((bTableElem) ? "td" : "div");

    let wrapperClassName = "solo";

    if(data.total_teams === 2) wrapperClassName = "duo";
    if(data.total_teams === 3) wrapperClassName = "trio";
    if(data.total_teams === 4) wrapperClassName = "quad";

    if(data.total_teams > 1){

        for(let i = 0; i < data.total_teams; i++){

            let image = null;

            if(!small){
                image = document.createElement("img");
                image.src = `/images/${getTeamIcon(i)}`;
                image.alt = "image";
            }

            const currentElem = UIDiv(getTeamColorClass(i));

            if(image !== null){
                currentElem.append(image);
            }


            const currentScoreElem = UIDiv();
            if(!small){
                currentScoreElem.className = `match-scorebox-score`;
            }
            currentScoreElem.innerHTML = data[`team_${i}_score`];

            currentElem.append(currentScoreElem);

            wrapper.append(currentElem);
        }

    }else{

        let image = null;

        if(!small){
            image = document.createElement("img");
            
            image.src = `/images/${getTeamIcon(255)}`;
            image.alt = "image";
        }

        const currentElem = UIDiv(getTeamColorClass(255));

        if(image !== null){
            currentElem.append(image);
        }

        const currentScoreElem = UIDiv();

        if(!small){
            currentScoreElem.className = `match-scorebox-score`;
        }
        currentScoreElem.innerHTML = `${data.solo_winner_name} Wins with ${data.solo_winner_score}`;

        currentElem.append(currentScoreElem);

        wrapper.append(currentElem);

    }

    if(!small) wrapperClassName = `match-scorebox-wrapper ${wrapperClassName} team-none`;

    wrapper.className = wrapperClassName;

    if(bTableElem) wrapper.className += ` no-padding`; 

    if(parent !== null){
        parent.append(wrapper);
    }

    return wrapper;
}

function UIBasicTeamScore(redValue, blueValue){


    const scoreWrapper = UIDiv("duo basic-team-scores");

    const redScoreElem = UIDiv("team-red");
    redScoreElem.append(redValue);

    const blueScoreElem = UIDiv("team-blue");
    blueScoreElem.append(blueValue);

    scoreWrapper.append(redScoreElem, blueScoreElem);

    return scoreWrapper;
}

function UICountryFlag(country){

    if(country === "") country = "xx";

    const elem = document.createElement("img");
    elem.className = "country-flag";
    elem.loading = "lazy";

    elem.src = `/images/flags/${country}.png`;

    return elem;
}


function UIPlayerLink(params){


    let {playerId, className, country, bTableElem, name, bHeaderElem, seasonId, bSkipSeasonLinks} = params;

    if(className === undefined) className = "";
    if(country === undefined) country = "";
    if(country === "") country = "xx";
    if(bTableElem === undefined) bTableElem = false;
    if(bHeaderElem === undefined) bHeaderElem = false;
    if(seasonId === undefined) seasonId = 0;
    if(bSkipSeasonLinks === undefined) bSkipSeasonLinks = false;

    const elem = document.createElement("a");

    if(!bHeaderElem){
        if(className !== "") className += ` `
        className += `player-name-td`;
    }

    if(!bTableElem && className !== "") elem.className = className;

    let url = ``;

    if(!bSkipSeasonLinks){
        url = `/season/${seasonId}/player/`;
    }else{
        url = `/player/`;
    }

    elem.href = `${url}${playerId}`;

    elem.append(UICountryFlag(country), name);

    if(!bTableElem) return elem;

    const wrapper = document.createElement((bHeaderElem) ? "th" : "td");
    if(className !== "") wrapper.className = className;
    wrapper.append(elem);
    return wrapper;

    
}

function UITableHeaderColumn(params){

    let content = params.content ?? "";

    const elem = document.createElement("th");

    if(params.className !== undefined){
        elem.className = params.className;
    }

    if(params.url === undefined){
        elem.append(content);
    }else{
        const a = document.createElement("a");
        a.append(content);
        a.href = params.url;
        elem.append(a);
    }

    if(params.click !== undefined){

        elem.addEventListener("click", () =>{
            params.click();
        });
    }

    return elem;
}

/**
 * 
 * @param {*} params 
 * Primitive value, HTML DOM, an Object with a key named content, or an Array of HTMLDoms.
 * @returns HTMLTableCell
 */
function UITableCell(params){

    const contentType = typeof params.content;

    const elem = document.createElement("td");
    if(params.id !== undefined){
        elem.id = params.id;
    }

    let content = params.content ?? "";

    let className = params.className ?? "";
    let colSpan = params.colSpan ?? "";

    if(colSpan !== ""){
        colSpan = parseInt(colSpan);
        if(colSpan !== colSpan) colSpan = "";
        elem.colSpan = colSpan;
    }

    if(className !== "") elem.className = className;

    if(Array.isArray(content)){

        elem.append(...content);
        return elem;
    }

    

    if(params.id !== undefined) elem.id = params.id;

    if(params.parse !== undefined && Array.isArray(content)){
        throw new Error(`You can not use parse for an array`);
    }

    if(params.parse !== undefined){

        const parse = params.parse;

        if(parse.indexOf("playtime") !== -1){
            content = toPlaytime(content);
        }

        if(parse.indexOf("playtime2") !== -1){
            content = toPlaytime(content, true);
        }

        if(parse.indexOf("ignore0") !== -1){
            content = ignore0(content);
        }

        if(parse.indexOf("mmss") !== -1){
            content = MMSS(content);
        }

        if(parse.indexOf("date") !== -1){
            content = toDateString(content, TIME_ZONE, true);
        }

        if(parse.indexOf("ordinal") !== -1){

            content = `${content}${getOrdinal(content)}`;
        }
        
    }


    if(params.url !== undefined){

        const url = document.createElement("a");
        url.href = params.url;

        if(params.urlTarget !== undefined) url.target = params.urlTarget;
        url.append(content);
        elem.append(url);

    }else{

        if(contentType === "object"){

            if(content.content !== undefined){
                elem.append(content.content);
                return elem;
            }
        }

        elem.append(content);
    } 
    return elem;
}


function UIPaginationButton(page, currentPage, url, changePage){

    if(typeof url === "string"){
        const elem = document.createElement("a");
        elem.className = `pagination-button ${(page === currentPage) ? "pagination-active" : ""}`;
        elem.innerHTML = page;
        elem.href = `${url}${page}`;
        return elem;
    }else{

        const elem = UIDiv(`pagination-button ${(page === currentPage) ? "pagination-active" : ""}`);
        elem.innerHTML = page;
        elem.addEventListener("click", () =>{
            url(page);
            changePage(page);
        });

        return elem;
    } 
}

class UIPagination{

    constructor(parent, url, totalResults, perPage, currentPage){

        this.parent = parent;
        this.url = url;
        this.totalPages = 1;

        if(perPage > 0 && totalResults > 0){
            this.totalPages = Math.ceil(totalResults / perPage);
        }

        this.totalResults = totalResults;

        this.currentPage = parseInt(currentPage);

        this.wrapper = UIDiv();

        this.render();
    }



    changeUrl(newUrl){

        this.url = newUrl;
        this.render();
    }

    updateResults(currentPage, totalResults, perPage){

        this.totalPages = 1;

        if(perPage > 0 && totalResults > 0){
            this.totalPages = Math.ceil(totalResults / perPage);
        }

        this.totalResults = totalResults;

        this.currentPage = parseInt(currentPage);

        this.render();
    }
    
    render(){

        this.wrapper.innerHTML = "";

        if(this.totalPages <= 1){
            this.wrapper.className = "hidden";
            return;
        }
 
        this.wrapper.className = "pagination-wrapper";

        const info = UIDiv("pagination-info");
        info.innerHTML = `Displaying Page ${this.currentPage} of ${this.totalPages}<br>Total Results ${this.totalResults}`;

        this.wrapper.append(info);

        const buttons = UIDiv();

        const changePage = (newPage) =>{
            this.currentPage = newPage;
            this.render();
        }

        buttons.append(UIPaginationButton(1, this.currentPage, this.url, changePage));
        
        if(this.currentPage - 2 > 1){
            buttons.append(UIPaginationButton(this.currentPage - 2, this.currentPage, this.url,changePage));
        }

        if(this.currentPage - 1 > 1){
            buttons.append(UIPaginationButton(this.currentPage - 1, this.currentPage, this.url,changePage));
        }

        if(this.currentPage !== 1 && this.currentPage !== this.totalPages){
            buttons.append(UIPaginationButton(this.currentPage, this.currentPage, this.url,changePage));
        }

        if(this.currentPage + 1 < this.totalPages){
            buttons.append(UIPaginationButton(this.currentPage + 1, this.currentPage, this.url, changePage));
        }

        if(this.currentPage + 2 < this.totalPages){
            buttons.append(UIPaginationButton(this.currentPage + 2, this.currentPage, this.url, changePage));
        }

        if(this.totalPages > 1){
            buttons.append(UIPaginationButton(this.totalPages, this.currentPage, this.url, changePage));
        }

        this.wrapper.append(buttons);

        this.parent.append(this.wrapper);

    }
}


class UITabs{

    constructor(parent, options, initialMode){

        this.parent = parent;
        this.options = options;
        this.mode = initialMode ?? options?.[0]?.value ?? null;

        this.wrapper = UIDiv("tabs-wrapper");

        this.parent.append(this.wrapper);

        this.createTabs();
        this.render();
    }

    setMode(value){
        this.mode = value;
        this.render();
    }

    createTabs(){

        this.tabs = [];

        for(let i = 0; i < this.options.length; i++){

            const {display, value} = this.options[i];

            this.tabs[i] = UIDiv("tab");

            this.tabs[i].append(display);

            this.tabs[i].addEventListener("click", (e) =>{

                this.mode = value;
                this.render();

                this.wrapper.dispatchEvent(new CustomEvent("tabChanged", {
                    "detail": {
                        "newTab": value,
                    },
                }));
            });

            this.wrapper.append(this.tabs[i]);
        }
        
    }

    render(){

        for(let i = 0; i < this.tabs.length; i++){

            const t = this.tabs[i];

            if(this.mode === this.options[i].value){
                t.className = "tab tab-selected";
            }else{
                t.className = "tab";
            }
        }
    }
}

function UIHeader(parent, text, id, bUseHeaderDom){

    if(typeof parent === "string"){
        parent = document.querySelector(parent);
    }

    const elem = (!bUseHeaderDom) ? UIDiv("header-wrapper") : document.createElement("header");

    if(bUseHeaderDom){
        elem.className = "header";
    }

    if(id != undefined){

        elem.id = id;
        const a = document.createElement("a");
        a.href = `#${id}`;
        a.innerHTML = text;
        elem.append(a);

    }else{
        elem.append(text);
    }

    if(parent !== null){
        parent.append(elem);
        return elem;
    }else{
        return elem;
    }

}


function UIMMSS(value){

    return UISpan(
        MMSS(value),
        "mmss"
    );


}

function UIInput(type, name, initialValue, placeholder, callback){

    type = type.toLowerCase();

    if(initialValue === undefined) initialValue = "";
    if(placeholder === undefined) placeholder = "";

    const input = document.createElement("input");
    input.type = type;
    input.name = input.id = name;

    let className = "";

    if(type === "text" || type === "number" || type === "password" || type === "date" || type === "datetime-local"){
        className = "textbox";
    }

    if(className !== "") input.className = className;

    input.value = initialValue;
    input.placeholder = placeholder;

    if(callback !== undefined){
        
        input.addEventListener("input", (e) =>{
            callback(e.target.value);
        });
    }

    return input;
}

function UIFormInputRow(labelString, id, type, value, placeholder, callback){

    if(value === undefined) value = "";
    if(placeholder === undefined) placeholder = "";

    const row = UIDiv("form-row");

    const label = document.createElement("label");
    label.htmlFor = id;
    label.innerHTML = labelString;

    const input = document.createElement("input");
    input.type = type;
    input.name = id;
    input.id = id;
    input.className = "textbox";
    input.value = value;

    if(callback !== undefined){
        input.addEventListener("input", (e) =>{
            callback(e.target.value);
        });
    }

    row.append(label, input);

    return row;

}


function UIStaticTrueFalse(value, bTableElem, trueString, falseString){

    if(bTableElem === undefined) bTableElem = false;

    const elem = document.createElement((bTableElem) ? "td" : "div");

    let string = falseString ?? "False";
    let className = "false";

    if(value){
        string = trueString ?? "True";
        className = "true";
    }

    elem.innerHTML = string;
    elem.className = `${className} text-center`;
    
    return elem;
}

/**
 * Use UIStaticTrueFalse for non editable version
 * @param {*} initialValue 
 * @param {*} name 
 * @param {*} bTableElem 
 * @returns 
 */
class UITrueFalse{
    
    constructor(initialValue, name, bTableElem, callback){

        if(bTableElem === undefined) bTableElem = false;
        this.value = initialValue;

        this.wrapper = document.createElement((bTableElem) ? "td" : "div");
        this.elem = UIDiv();

        this.elem.addEventListener("mousedown", () =>{

            this.value = !this.value;
            this.hidden.value = this.value;
            if(callback !== undefined) callback(this.value);
            this.render();
        });

        this.wrapper.append(this.elem);

        this.hidden = document.createElement("input");
        this.hidden.type = "hidden";
        this.hidden.name = this.hidden.id = name;
        this.hidden.value = initialValue;

        this.wrapper.append(this.hidden);

        this.render();
        
    }

    setValue(newValue){

        if(newValue !== true && newValue !== false){
            throw new Error(`newValue must be a boolean`);
        }

        this.hidden.value = newValue;
        this.render()
    }

    render(){

        let text = "True";
        let className = "true";

        if(!this.value){
            text = "False";
            className = "false";
        }

        this.elem.innerHTML = text;
        this.elem.className = `${className} white no-user-select hover true-false`;
    }
}


class UIWatchlistButton{

    constructor(parent, type, hash){

        type = type.toLowerCase();
        const validTypes = ["matches", "players"];

        if(validTypes.indexOf(type) === -1){
            throw new Error(`${type} is not a valid type for UIWatchlistButton`);
        }

        this.parent = parent;
        this.type = type;

        
        this.hash = hash;

        this.elem = UIDiv();
        this.parent.append(this.elem);

        this.createEvents();
        
        this.render();
    }

    createEvents(){

        this.elem.addEventListener("click", () =>{
            
             if(!bAddedToWatchlist(this.type, this.hash)){
                addToWatchlist(this.type, this.hash);
            }else{
                removeFromWatchlist(this.type, this.hash);
            }

            this.render();
        });
    }


    render(){

        let display = "Unknown";

        if(this.type === "matches") display = "Match";
        if(this.type === "players") display = "Player";


        if(bAddedToWatchlist(this.type, this.hash)){

            this.elem.className = "fav fav-del";
            this.elem.innerHTML = `Remove ${display} From Watchlist`;
            return;
        }

        this.elem.className = "fav fav-add";
        this.elem.innerHTML = `Add ${display} To Watchlist`;   
    }
}


function UICopyURLToClipboard(parent, text, url){

    const button = UIDiv("perma-link");
    button.append(text);
    button.addEventListener("click", async () =>{

        await navigator.clipboard.writeText(`${window.location.host}${url}`);
    });
    parent.append(button);
}

class UISelect{

    constructor(parent, options, initialValue, callback, id, name){

        this.parent = parent;
        this.options = options;
        this.initialValue = initialValue;

        

        this.select = document.createElement("select");

        this.select.addEventListener("change", (e) =>{
            if(callback !== undefined){
                callback(e.target.value);
            }
        });

        if(name !== undefined) this.select.name = name;
        if(id !== undefined) this.select.id = id;

        this.createOptions();

        this.parent.append(this.select);
    }

    changeSelected(newValue){

        for(let i = 0; i < this.select.length; i++){

            this.select[i].selected = this.select[i].value == newValue;      
        }
    }

    unselect(){
        
        for(let i = 0; i < this.select.length; i++){

            this.select[i].selected = false;
        }
        this.select.selectedIndex = -1;
        this.select.value = "";
    }

    createOptions(){

        const groups = {};
        let bFoundGroups = false;

        for(let i = 0; i < this.options.length; i++){

            const {value, display, group} = this.options[i];

            const elem = document.createElement("option");
            elem.value = value;
            elem.append(display);
            if(value == this.initialValue) elem.selected = true;

            if(group === undefined){
                this.select.append(elem);
            }

            if(group !== undefined){

                if(groups[group] === undefined) groups[group] = [];
                bFoundGroups = true;
                groups[group].push(elem);
            }
        }

        if(!bFoundGroups) return;
        
        for(const [group, options] of Object.entries(groups)){

            const og = document.createElement("optgroup");
            og.label = group;

            for(let i = 0; i < options.length; i++){
                og.append(options[i]);
            }

            this.select.append(og);
            this.select.append(document.createElement("hr"));
        }

    }

    /**
     * 
     * @param {*} newOptions 
     * @param {*} selectedValue 
     * @returns true if selectedValue still exists in new options
     */
    updateOptions(newOptions, selectedValue){

        if(selectedValue === undefined) throw new Error(`You have not provided a selectedValue`);
        this.options = newOptions;

        this.select.innerHTML = "";
        this.createOptions();

        let bSelectedStillExist = false;

        for(let i = 0; i < this.options.length; i++){

            const o = this.options[i];

            if(o.value == selectedValue){
                bSelectedStillExist = true;
                this.changeSelected(selectedValue);
                break;
            }
        }

       return bSelectedStillExist;
    }
}

class UIPerPageSelect{

    constructor(parent, initialValue, name, callback){

        const perPageValues = [5,10,15,20,25,50,75,100];

        this.elem = new UISelect(parent, perPageValues.map((p) =>{
            return {"value": p, "display": p};
        }), initialValue, callback);

        if(name !== null){
            this.elem.select.name = this.elem.select.id = name;
        }
    }
}

class UIOrderSelect{

    constructor(parent, initialValue, callback){

        this.elem = new UISelect(parent, [
            {"value": "ASC", "display": "Ascending"},
            {"value": "DESC", "display": "Descending"},
        ], initialValue, callback);
    }
}

class UIPlayerSortBySelect{

    constructor(parent, initialValue, callback){

        const options =  [
            {"value": "name", "display": "Name"}, 
            {"value": "last_active", "display": "Last Active"}, 
            {"value": "score", "display": "Score"}, 
            {"value": "frags", "display": "Frags"}, 
            {"value": "kills", "display": "Kills"}, 
            {"value": "deaths", "display": "Deaths"}, 
            {"value": "suicides", "display": "Suicides"}, 
            {"value": "eff", "display": "Efficiency"}, 
            {"value": "matches", "display": "Matches"}, 
            {"value": "wins", "display": "Wins"}, 
            {"value": "playtime", "display": "Playtime"}
        ];

        this.elem = new UISelect(parent, options, initialValue, callback);
    }

    setName(name){
        this.elem.select.name = this.elem.select.id = name;
    }
}


class UILastActiveSelect{

    constructor(parent, initialValue, name, callback){

        const options = [
            {"display": "24 Hours", "value": 1},
            {"display": "7 Days", "value": 7},
            {"display": "14 Days", "value": 14},
            {"display": "28 Days", "value": 28},
            {"display": "90 Days", "value": 90},
            {"display": "365 Days", "value": 365},
            {"display": "No Limit", "value": 0}
        ];

        this.elem = new UISelect(parent, options, initialValue, callback);

        if(name !== null){
            this.elem.select.name = this.elem.select.id = name;
        }
    }
}

class UICTFLeagueModeSelect{

    constructor(parent, initialValue, name, callback){

        const options = [
            {"display": "Combined", "value": "combined"},
            {"display": "Gametypes", "value": "gametypes"},
            {"display": "Maps", "value": "maps"},
        ];

        this.elem = new UISelect(parent, options, initialValue, callback);

        if(name !== null){
            this.elem.select.name = this.elem.select.id = name;
        }
    }
}

class UIRecordsModeSelect{

    constructor(parent, initialValue, callback){

        this.elem = new UISelect(parent, [
            {"display": "Single Match", "value": "match"},
            {"display": "Lifetime", "value": "lifetime"},
        ], initialValue, callback);
    }
}

class UIRecordsTypeSelect{

    constructor(parent, recordMode, initialValue, validTypes, callback){

        if(recordMode !== "match" && recordMode !== "lifetime"){
            throw new Error(`Not a valid record type (${recordMode})`);
        }

        const types = (recordMode === "match") ? validTypes.matches : validTypes.lifetime;

        this.elem = new UISelect(parent, types, initialValue, callback);
    }
}

class UIHeatmapModeSelect{

    constructor(parent, initialValue, callback){

        this.elem = new UISelect(parent, [
            {"display": "Matches Played", "value": "matches"},
            {"display": "Total Players", "value": "players"},
            {"display": "Total Playtime", "value": "playtime"},
        ], initialValue, callback);
    }
}

class UIPlayerHeatmapModeSelect{

    constructor(parent, initialValue, callback){

        this.elem = new UISelect(parent, [
            {"display": "Matches Played", "value": "matches"},
            {"display": "Total Playtime", "value": "playtime"},
            {"display": "Daily Winrate", "value": "winrate"},
            {"display": "Wins", "value": "wins"},
            {"display": "Draws", "value": "draws"},
            {"display": "Losses", "value": "losses"},
        ], initialValue, callback);
    }
}


class UITimeZoneSelect{

    constructor(parent, initialValue, callback){

        const options = TIME_ZONES.map((t) =>{

            return {"display": `${t.utc_offset} ${t.id} (${t.abbreviation})`, "value": t.utc_offset};
        });

        this.elem = new UISelect(parent, options, initialValue, callback);
    }
}

class UIMinMatchesSelect{

    constructor(parent, initalValue, callback){

        const options = [0, 5, 10, 15, 20, 25, 50, 100, 250, 500, 1000].map((v) =>{
            return {"display": v, "value": v}
        });


        this.elem = new UISelect(parent, options, initalValue, callback);
    }
}
/**
 * Get the thumbnail or fullsize map image from a getMapImages result
 * @param {Object} data 
 */
function getMapThumbOrFullSize(data){

    if(data.image === undefined){
        throw new Error(`data must have a property called image`);
    }

    const requiredKeys = [
        "fullSize", "thumb", "bFoundFullSize", 
        "bFoundThumb", "bPartialThumb", "bPartialFullSize"
    ];

    const keys = Object.keys(data.image);

    for(let i = 0; i < requiredKeys.length; i++){

        if(keys.indexOf(requiredKeys[i]) === -1){
            throw new Error(`data.image requires a key named ${requiredKeys[i]} for getMapThumbOrFullSize`);
        }
    }

    if(data.image.bFoundThumb){

        return `/images/maps/thumbs/${data.image.thumb}`;


    }else{

        if(data.image.bPartialThumb && !data.image.bFoundFullSize){

            return `/images/maps/thumbs/${data.image.thumb}`;

        }else if(!data.image.bPartialThumb && data.image.bFoundFullSize){
            return `/images/maps/${data.image.fullSize}`;

        }else if(!data.image.bPartialThumb && !data.image.bFoundFullSize){

            return `/images/maps/thumbs/${data.image.fullSize}`;
        }
    }

    return `/images/maps/default.jpg`;
}

class UIBasicMouseOver{

    constructor(parent, title, content){

        this.parent = parent;
        this.wrapper = UIDiv();

        if(title !== null){
            const titleElem = UIDiv("basic-mouse-over-title");
            titleElem.append(title);
            this.wrapper.append(titleElem);
        }


        if(content !== null){

            const contentElem = UIDiv("basic-mouse-over-content");
            if(!Array.isArray(content)){
                contentElem.append(content);
            }else{
                contentElem.append(...content);
            }
            this.wrapper.append(contentElem);
        }


        this.parent.addEventListener("mouseover", () =>{
            this.display();
        });

        this.parent.addEventListener("mouseleave", () =>{
            this.hide();
        });
        

        this.parent.append(this.wrapper);
        
        this.hide();
    }

    hide(){
        this.wrapper.className = "hidden";
    }

    removePx(value){
        if(typeof value !== "string") return value;
        return parseInt(value.replace(/\D/ig, ""));
    }

    display(){

        this.wrapper.className = "basic-mouse-over";


        const bounds = this.wrapper.getBoundingClientRect();

        const test = window.getComputedStyle(this.parent);

        let paddingTop = test.getPropertyValue("padding-top");
        let paddingLeft = test.getPropertyValue("padding-left");

        if(paddingTop !== ""){
            paddingTop = this.removePx(paddingTop);
        }else{
            paddingTop = 0;
        }

        if(paddingLeft !== ""){
            paddingLeft = this.removePx(paddingLeft);
        }else{
            paddingTop = 0;
        }


        const marginTop = bounds.height + paddingTop
        const marginLeft = paddingLeft;


        this.wrapper.style.cssText = `margin-top:-${marginTop}px;margin-left:-${marginLeft}px;`;

    }
}

class UICalendarHeatMap{

    constructor(parent, options){

        if(options == undefined){
            throw new Error(`Options must be an object`);
        }

        if(typeof parent === "string"){
            this.parent = document.querySelector(parent);
        }else{
            this.parent = parent;
        }
        

        this.jsonURL = options.jsonURL ?? "/json/unkown/";
        this.div = UIDiv("text-center");
        this.parent.append(this.div);

        this.wrapper = UIDiv("calendar-heatmap");

        if(options.overrideDate !== undefined){
            this.now = new Date(options.overrideDate);
        }else{
            this.now = new Date(Date.now());
        }

        this.currentYear = this.now.getFullYear();
        this.currentMonth = this.now.getMonth();
        this.currentDate = this.now.getDate();

        this.selectedYear = this.now.getFullYear();
        this.selectedMonth = this.now.getMonth();

        this.selectedMode = options.defaultMode ?? "playtime";
        if(options.seasonId === undefined) throw new Error(`You need to provide seasonId`);
        this.seasonId = parseInt(options.seasonId);

        //cache data instead of fetching the same data twice
        this.data = {};

        UIHeader(this.div, options.header ?? "Heatmap", options.headerId ?? null);

    }

    init(){

        if(this.modes === undefined){
            this.modes = [
                {"display": "By Playtime", "value": "playtime"},
                {"display": "By Total Matches", "value": "matches"},
                {"display": "By Total Players", "value": "players"},    
            ];
        }

        if(this.targetPlayer !== null){
            this.heatmapType = "players";
        }else{
            this.heatmapType = "matches";
        }
        

        this.createTabs();
        this.div.append(this.wrapper);

        this.createHeatMap();
        this.render();
        this.loadData();
    }

    createTabs(){
      
        this.tabs = new UITabs(this.div, this.modes, this.selectedMode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{
            this.selectedMode = e.detail.newTab;
            this.render();
        });
    }

    async loadData(){

        try{

            const dateKey = `${this.selectedYear}-${this.selectedMonth}`;

            //we cache data that we have already fetched
            if(this.data[dateKey] !== undefined){
                this.render();
                return;
            }

            let slug = `?y=${this.selectedYear}&m=${this.selectedMonth}&season=${this.seasonId}`;

            const keysToSlugs = {
                "targetGametype": "gid",
                "targetMap": "mid",
                "targetPlayer": "pid"
            };


            for(const [varName, keyName] of Object.entries(keysToSlugs)){

                if(this[varName] !== undefined){
                    slug += `&${keyName}=${this[varName]}`;
                }
            }
    
            const req = await fetch(`${this.jsonURL}${slug}`);
            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);


            this.data[dateKey] = res.data;
       
            this.render();
           

        }catch(err){
            console.trace(err);
            new UINotification( "error", "Failed To Load Data", err.toString());
        }
    }

    createHeatMap(){
 
        this.buttons = UIDiv("calendar-heatmap-buttons");

        this.previous = document.createElement("button");
        this.previous.innerHTML = "Previous Month";

        this.previous.addEventListener("click", () =>{

            if(this.selectedMonth - 1 < 0){
                this.selectedMonth = 11;
                this.selectedYear--;    
            }else{
                this.selectedMonth--;
            }

            this.loadData();
        });

        this.next = document.createElement("button");
        this.next.innerHTML = "Next Month";

        this.next.addEventListener("click", () =>{

            if(this.selectedMonth + 1 > 11){
                this.selectedMonth = 0;
                this.selectedYear++;
            }else{
                this.selectedMonth++;
            }

            this.loadData();
        });

        this.buttons.append(this.previous, this.next);
        this.wrapper.append(this.buttons);

        this.title = UIDiv("calendar-heatmap-title");
        this.updateTitle();

        this.content = UIDiv("calendar-heatmap-content");
        this.wrapper.append(this.title, this.content);

    }

    updateTitle(){

        this.title.innerHTML = `${getMonthName(this.selectedMonth, true)} ${this.selectedYear}`;
        
        const endOfMonth = new Date(this.selectedYear, this.selectedMonth + 1, -1);
        //starts at 0 not 1
        this.lastDayOfMonth = endOfMonth.getDate(); 

        const start = new Date(this.selectedYear, this.selectedMonth, 1);

        //0-6
        this.startDayOfMonth = start.getDay();
        
    }

    createHeaderColumns(){

        const row = UIDiv("calendar-heatmap-week");

        for(let i = 0; i < 7; i++){
            const elem = UIDiv("calendar-heatmap-day calendar-heatmap-day-header");

            const dayName = getDayName(i);
            elem.innerHTML = dayName[0];
            elem.title = dayName;
            row.append(elem);
        }

        return row;
    }

    calcMinMax(){

        this.max = {};

        const data = this.data[`${this.selectedYear}-${this.selectedMonth}`];
        if(data === undefined) return;

        for(const stats of Object.values(data)){

            for(let i = 0; i < this.modes.length; i++){

                const key = this.modes[i].value;
                const value = stats[key];
                if(this.max[key] === undefined) this.max[key] = 0;

                if(this.max[key] < value) this.max[key] = value;
            }
        }

    }

    calculatePercent(stats){

        let max = 0;

        max = this.max[this.selectedMode];

        if(max === undefined) throw new Error(`this.max.${this.selectedMode} not found`);

        const value = stats[this.selectedMode];

        if(value === 0 || max === 0) return 0;

        return (value > 0) ? value / max: 0;
    }


    createDayElem(i, dayOfWeek, stats){

        let bDateMatchToday = false;

        if(this.selectedYear === this.currentYear
            && this.currentMonth === this.selectedMonth 
            && i + 1 === this.currentDate
        ){ 
            bDateMatchToday = true;      
        }

        const elem = UIDiv(`calendar-heatmap-day hover${(bDateMatchToday) ? " calendar-heatmap-today" : ""}`);

        if(stats !== undefined){

            const percent = this.calculatePercent(stats[i]);

            if(percent > 0){
                elem.style.cssText = `background-color:rgba(150,0,0,${percent})`;
            }

            const title = `${getDayName(dayOfWeek)} ${i+1}${getOrdinal(i+1)}`;
            let currentValue = stats[i][this.selectedMode];


            if(this.selectedMode === "playtime"){
                currentValue = toPlaytime(currentValue);
            }else if(this.selectedMode === "players"){
                currentValue = `${currentValue} ${plural(currentValue, "player")}`;
            }else if(this.selectedMode === "matches"){
                currentValue = `${currentValue} ${plural(currentValue, "match")}`;
            }else if(this.selectedMode === "wins"){
                currentValue = `${currentValue} ${plural(currentValue, "win")}`;
            }else if(this.selectedMode === "draws"){
                currentValue = `${currentValue} ${plural(currentValue, "draw")}`;
            }else if(this.selectedMode === "losses"){
                currentValue = `${currentValue} ${plural(currentValue, "loss")}`;
            }else if(this.selectedMode === "winrate"){

                
                if(currentValue === 0){
                    currentValue = "No matches played";
                }else{

                    currentValue = `${currentValue}% of ${stats[i].matches} ${plural(currentValue, "match")}`;
                }

            }

            const mouseTest = new UIBasicMouseOver(elem, title, currentValue);

            elem.append(mouseTest.wrapper);
        }

        const ordinal = UISpan(getOrdinal(i+1), "tiny-font");
        
        elem.append(`${i + 1}`, ordinal);

        return elem;
    }

    render(){

        this.updateTitle();
        this.calcMinMax();

        this.content.innerHTML = ``;
        const stats = this.data[`${this.selectedYear}-${this.selectedMonth}`];
 

        let i = 0;
        let dayOfWeek = this.startDayOfMonth;

        this.content.append(this.createHeaderColumns());

        let currentElems = [];

        //need to add missing days to keep format
        for(let x = 0; x < dayOfWeek; x++){

            const elem = UIDiv("calendar-heatmap-day empty-date");
            currentElems.push(elem);
        }

        while(i <= this.lastDayOfMonth){

            const elem = this.createDayElem(i, dayOfWeek, stats);
            currentElems.push(elem);
            i++;

            dayOfWeek++;

            if(dayOfWeek > 6){
                dayOfWeek = 0;
                const weekElem = UIDiv("calendar-heatmap-week");
                weekElem.append(...currentElems);
                this.content.append(weekElem);

                currentElems = [];
            }    
        }

        if(dayOfWeek > 0){

            for(let i = dayOfWeek; i < 7; i++){
                const elem = UIDiv("calendar-heatmap-day empty-date");
                currentElems.push(elem);
            }

            const weekElem = UIDiv("calendar-heatmap-week");
            weekElem.append(...currentElems);
            this.content.append(weekElem);
        }
    }
}

class UIMatchesActivtyHeatmap extends UICalendarHeatMap{

    constructor(parent, options){

        super(parent, options);

        this.targetGametype = options?.gametype ?? "";
        this.targetMap = options?.map ?? "";
        super.init();
    }
}

class UIPlayerActivityHeatmap extends UICalendarHeatMap{

    constructor(parent, options){

        super(parent, options);
        this.modes = [
            {"display": "Playtime", "value": "playtime"},
            {"display": "Total Matches", "value": "matches"},
            {"display": "Daily Winrate", "value": "winrate"},
            {"display": "Wins", "value": "wins"},
            {"display": "Draws", "value": "draws"},
            {"display": "Losses", "value": "losses"},
        ];

        this.header = `Activity Heatmap`;

        this.targetGametype = options?.gametype ?? "";
        this.targetMap = options?.map ?? "";
        this.targetPlayer = options?.player ?? "";
   
        
        super.init();
    }
}

function UIMatchScreenshot(parent, matchData, bLatest, headerId){

    if(matchData === null) return;
    if(bLatest === undefined) bLatest = false;

    if(typeof parent === "string"){
        parent = document.querySelector(parent);
    }

    const wrapper = UIDiv("margin-bottom-2 text-center");
    UIHeader(wrapper, `${(bLatest) ? "Latest " : ""}Match Screenshot`, headerId);
    const canvas = document.createElement("canvas"); 
    canvas.className = "match-sshot";
    canvas.width = 2560;
    canvas.height = 1440;
    wrapper.append(canvas);
    const sshot = new MatchScreenshot(canvas, matchData);
    sshot.render();
    
    parent.append(wrapper);
}

function UILoading(){

    const img = document.createElement("img");
    img.className = "loading";
    img.src = `/images/loading.png`;
    return img;
}


function UITr(){

    return document.createElement("tr");
}

function UICodeTab(){

    const elem = UIDiv("code-tab");

    return elem;
}

function UICodeLine(input, tabs){

    if(tabs === undefined) tabs = 0;

    const elem = UIDiv("code-line");

    input = [input];

    for(let i = 0; i < tabs; i++){
        input.unshift(UICodeTab());
    }
    elem.append(...input);

    return elem;
}


class UITable{

    constructor(parent, options, data){

        this.optionKeys = Object.keys(options);

        this.parent = parent;
        this.options = options;
        this.headers = options.headers ?? null;
        this.data = data;

        this.perPage = options.perPage ?? 0;
        this.currentPage = 0;
        this.totalPages = (this.perPage > 0 && this.data.length > 0) ? Math.ceil(this.data.length / this.perPage) : 0;

        this.init();
        
    }

    updateClassName(newValue){

        this.elem.className = newValue;
    }

    bOptionExist(key){
        return this.optionKeys.indexOf(key) !== -1;
    }

    createHeaders(){

        if(this.headers === null) return;

        const row = UITr();

        for(let i = 0; i < this.headers.length; i++){

            const h = this.headers[i];

            if(typeof h === "string"){
                row.append(UITableHeaderColumn({"content": h}));
            }else{

                row.append(UITableHeaderColumn(h));
     
            }
            
        }

        this.elem.append(row);
        
    }

    setWidth(){

        if(!this.bOptionExist("width")) return;

        this.elem.className = `t-width-${this.options.width}`;
    }

    changePage(newPage){

        if(newPage < 0) newPage = 0;
        if(newPage > this.totalPages - 1) newPage = this.totalPages - 1;

        this.currentPage = newPage;

        this.elem.innerHTML = "";

        this.perPageInfo.innerHTML = `Displaying Page ${this.currentPage + 1} of ${this.totalPages}`;

        this.createHeaders();
        this.createDataRows();
    }

    init(){

        if(this.perPage !== 0 && this.totalPages > 1){

            this.perPageInfoWrapper = UIDiv(`table-pagination ${(this.bOptionExist("width") ? `t-width-${this.options.width}` : "")}`);

            this.perPageInfo = UIDiv();
            this.perPageInfo.append(`Displaying Page ${this.currentPage + 1} of ${this.totalPages}`);

            this.perPageInfoWrapper.append(this.perPageInfo);
            const buttonWrapper = UIDiv("table-pagination-buttons duo");

            const previous = document.createElement("button");
            previous.className = "small-button";
            previous.append("Previous");
            previous.addEventListener("click", () =>{

                this.changePage(this.currentPage - 1);
            });

            const next = document.createElement("button");
            next.className = "small-button";
            next.append("Next");
            next.addEventListener("click", () =>{

                this.changePage(this.currentPage + 1);
            });

            buttonWrapper.append(previous, next);
            this.perPageInfoWrapper.append(buttonWrapper);
            this.parent.append(this.perPageInfoWrapper);

        }else{

            this.perPageInfo = UIDiv("hidden");

            this.parent.append(this.perPageInfo);
        }

        this.elem = document.createElement("table");

        this.createHeaders();
            
        this.parent.append(this.elem);

        this.setWidth();

        this.createDataRows();
    }

    createDataRows(){

        if(this.data.length === 0){

            this.elem.append(UITableCell({
                "content": "No data found", 
                "colSpan": (this.headers === null) ? 99 : this.headers.length
            }));

            return;
        }

        const start = this.currentPage * this.perPage;

        let end = (this.perPage === 0) ? this.data.length : start + this.perPage;

        if(end > this.data.length) end = this.data.length;

        for(let i = start; i < end; i++){

            let d = this.data[i];

            const row = UITr();

            if(d.id !== undefined){
                row.id = d.id;
            }
            
            if(d.columns !== undefined){
                d = d.columns;
            }

            for(let x = 0; x < d.length; x++){
       
                if(typeof d[x] === "object" && d[x].content !== undefined){
                    if(!d[x].bSkipTd){
                        row.append(UITableCell(d[x]));
                    }else{
                        row.append(d[x].content);
                    }
                    continue;
                }

                row.append(UITableCell({"content": d[x]}));
                
            }

            this.elem.append(row);
        }

    }

    updateRows(newRows){

        //TODO: update pagination if required

        this.currentPage = 0;
        this.totalPages = (this.perPage > 0 && newRows.length > 0) ? Math.ceil(newRows.length / this.perPage) : null;

        this.data = newRows;
        this.elem.innerHTML = ``;

        this.createHeaders();
        this.createDataRows();
    }

}


/**
 * 
 * @param {*} content set to null to just display url
 * @param {*} url 
 * @param {*} target 
 * @returns 
 */
function UIA(content, url, target){

    if(content === null) content = url;

    const a = document.createElement("a");
    a.href = url;

    if(target !== undefined){
        a.target = target;
    }

    if(Array.isArray(content)){
        a.append(...content);
    }else{
        a.append(content);
    }

    return a;
}


class UIPreviousNextButtons{

    constructor(parent, options, previousEvent, nextEvent, totalPages){

        this.parent = parent;
        this.options = options;

        this.previousEvent = previousEvent;
        this.nextEvent = nextEvent;

        this.totalPages = parseInt(totalPages);
        this.currentPage = 1;

        this.wrapper = UIDiv("previous-next-buttons");

        this.createButtons();

        this.parent.append(this.wrapper);

        return this.wrapper;
    }

    updateInfo(){
        this.info.innerHTML = "";
        this.info.append(`${this.options?.itemName ?? "Item" } ${this.currentPage} of ${this.totalPages}`);
    }

    createButtons(){

        this.previous = document.createElement("button");
        this.previous.append(this.options?.previousText ?? "Previous");
        this.previous.addEventListener("click", () =>{
            
            if(this.currentPage - 1 < 1) return;
            this.currentPage--;
            this.previousEvent(this.currentPage);
            this.updateInfo();
        });

        this.info = UIDiv("previous-next-buttons-info");
        this.updateInfo();


        this.next = document.createElement("button");
        this.next.append(this.options?.nextText ?? "Next");

        this.next.addEventListener("click", () =>{
            
            if(this.currentPage + 1 > this.totalPages) return;
            this.currentPage++;
            this.nextEvent(this.currentPage);
            this.updateInfo();
        });

        this.previous.className = this.next.className = "small-button";

        this.wrapper.append(this.previous, this.info, this.next);
    }
}


function UIUnorderedList(data){

    if(!Array.isArray(data)){
        throw new Error(`UIUlList requires an array of items`);
    }
    const parent = document.createElement("ul");

    for(let i = 0; i < data.length; i++){

        const item = document.createElement("li");
        if(!Array.isArray(data[i])){
            item.append(data[i]);
        }else{
            item.append(...data[i]);
        }
        parent.append(item);
    }
    return parent;
}


/**
 * pass null as parent and call method createElems(), 
 * else content is appended to parent
 */
class UIInfo{

    constructor(parent, content){

        this.parent = parent;

        this.originalContent = content;

        if(parent !== null){
            this.createElems();
        }
    }

    updateContent(content){

        const contentType = typeof content;

        this.content.innerHTML = ``;

        if(contentType === "string"){
            this.content.append(content);
        }else if(Array.isArray(contentType)){
            this.content.append(...content);
        }else if(contentType === "object"){
            this.content.append(...content);
        }else{

            throw new Error(`UIInfo not valid content`);
        }   
    }

    append(content){

        this.content.append(content);
    }

    setClassName(newClassName){

        this.wrapper.className = newClassName;

    }

    createElems(){

        this.wrapper = UIDiv("info");
        this.content = UIDiv("info-text");

        this.updateContent(this.originalContent);
        this.wrapper.append(this.content);

        if(this.parent !== null){
            this.parent.append(this.wrapper);
        }else{

            return this.wrapper;
        }
        
    }
}

class UISection{

    constructor(parent, title){

        this.parent = parent;
        this.title = title;

        this.elem = document.createElement("section");
        UIHeader(this.elem, this.title, null, true);

        this.content = UIDiv();
        this.elem.append(this.content);
        this.parent.append(this.elem);

    }

    setContent(content){

        if(!Array.isArray(content)) throw new Error("Content must be an array of HTML doms or strings");
        this.content.innerHTML = ``;
        this.content.append(...content);
    }
}



function UIAveragesCompareIcon(valueA, valueB){

    valueA = parseFloat(valueA);


    const img = document.createElement("img");
    img.alt = "average icon";
    img.className = "avg-icon";


    if(valueA > valueB){
        img.src = "/images/down.png";
    }else if(valueA < valueB){

        img.src = "/images/up.png";
    }else{
        img.src = "/images/nochange.png";
    }

    return img;
}


function sortUISelectOptionsByDisplay(a, b){

    a = a.display.toLowerCase();
    b = b.display.toLowerCase();

    if(a < b){
        return -1;
    }else if(a > b){
        return 1;
    }
    return 0;
}


function UIRichImageBox(image, url, title, content, scoreBox){

    const wrapper = UIDiv(`new-rich-box`);

    const imgElem = document.createElement("img");
    imgElem.src = image;
    imgElem.className = `new-rich-img`;

    const info = UIDiv(`new-rich-info`);

    const titleElem = UIDiv(`new-rich-title`);
    titleElem.append(title);

    const infoContent = UIDiv(`new-rich-info-content`);
    infoContent.append(...content);
    info.append(titleElem, infoContent);

    if(scoreBox !== undefined){
        info.append(scoreBox);
    }
    
    wrapper.append(imgElem, info);

    const a = document.createElement("a");
    a.href = url;

    a.append(wrapper);

    return a;
}

function UIRichMapBox(data, url){

    const image = getMapThumbOrFullSize(data);

    const content = [
        `${data.total_matches ?? data.matches} Matches Played`, UIBr(),
        `${data.total_players} Unique Players`, UIBr(),
        `Playtime ${toPlaytime(data.total_playtime ?? data.playtime, false)}`,UIBr(),
        `Last Match ${toDateString(data.last_match, TIME_ZONE, true)}`
    ];

    return UIRichImageBox(image, url, data.name ?? data.object_name, content);
}


function getPageComponentIndex(pageLayoutSettings, targetName){

    for(let i = 0; i < pageLayoutSettings.length; i++){

        if(pageLayoutSettings[i] === targetName) return i;
    }

    return null;
}

class UICollapsibleDiv{

    constructor(parent, collapsedContent, mainContent, openClassName, closedClassName){

        if(!Array.isArray(collapsedContent) || !Array.isArray(mainContent)){
            throw new Error(`collapsedContent and mainContent must be an Array of elements`);
        }

        this.parent = getHTMLDom(parent);

        this.bSkipWrapperClick = false;
        
        this.closedClassName = closedClassName;
        this.openClassName = openClassName;

        this.collapsedContent = collapsedContent;
        this.mainContent = mainContent;

        this.bCollapsed = true;

        this.createElems();
        this.render();
    }


    getWrapperClass(){

        let className = "collapsible";

        if(this.bCollapsed) className += ` collapsible-closed`;

        return className;
    }


    setContentClass(){

        let className = this.closedClassName;

        if(!this.bCollapsed) className = this.openClassName;

        this.content.className = className;

    }

    updateButton(){
        if(this.bCollapsed){
             this.buttonIcon.src = "/images/expand.svg";
        }else{
             this.buttonIcon.src = "/images/collapse.svg";
        }
    }
    createElems(){

        this.wrapper = UIDiv(this.getWrapperClass());

        this.wrapper.addEventListener("click", () =>{

            if(this.bSkipWrapperClick) return;
            if(!this.bCollapsed) return;

            this.bCollapsed = !this.bCollapsed;
            this.updateButton();
            this.render();
        });

        this.content = UIDiv();
        this.setContentClass();
        this.toggleButton = UIDiv("collapsible-button");

        this.buttonIcon = new Image();
        this.buttonIcon.src = `/images/expand.svg`;
        this.buttonIcon.className = "collapsible-button-img";
        this.toggleButton.append( this.buttonIcon);

        this.toggleButton.addEventListener("mouseover", () =>{

            this.bSkipWrapperClick = true;
      
        })

        this.toggleButton.addEventListener("mouseleave", () =>{
            this.bSkipWrapperClick = false;
        
        })

        this.toggleButton.addEventListener("click", () =>{


            this.bCollapsed = !this.bCollapsed;
  
            this.updateButton();
            this.render();
        });

        this.wrapper.append(this.toggleButton, this.content);


        this.parent.append(this.wrapper);
    }

    render(){

        this.content.innerHTML = ``;
        this.setContentClass();
        this.wrapper.className = this.getWrapperClass();

        if(this.bCollapsed){

            this.content.append(...this.collapsedContent);
        }else{
            this.content.append(...this.mainContent);
        }
    }
}


function UIInterfaceIcon(type){

    type = type.toLowerCase();

    const types = {
        "info": "info.svg"
    };

    if(types[type] === undefined) throw new Error("Unknown interface icon");

    const elem = new Image();
    elem.src = `/images/${types[type]}`;
    elem.className = "interface-icon"
    return elem;
}


function UIInfoBox(title, content){


   const elem = UIDiv("info-card");



    const titleElem = UIDiv("info-card-title");

    titleElem.append(title);
    elem.append(titleElem);

    const contentWrapper = UIDiv("info-card-content-wrapper");


    for(let i = 0; i < content.length; i++){

        const cElem = UIDiv("info-card-content");

        if(Array.isArray(content[i])){
            cElem.append(...content[i]);
        }else{
            cElem.append(content[i]);
        }

        contentWrapper.append(cElem);
    }

    elem.append(contentWrapper);

    return elem;
}

function UIInfoBoxLV(label, value, labelOnClick){

    const wrapper = UIDiv("info-card-lv");

    const lab = UIDiv("info-card-l");
    lab.append(label);

    if(labelOnClick !== undefined){
        lab.className += ` hover no-select`;
        lab.addEventListener("click", labelOnClick);
    }

    const val = UIDiv("info-card-v");
    val.append(value);

    wrapper.append(lab, val);

    return wrapper;
}