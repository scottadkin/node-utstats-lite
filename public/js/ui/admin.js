class AdminFTPManager{

    constructor(parent){

        this.parent = document.querySelector(parent);

        this.wrapper = UIDiv();
        UIHeader(this.wrapper, "Importer Manager");
        this.parent.append(this.wrapper);
        this.mode = "current";

        this.selectedFTPServer = "";
        this.bActionInProgress = false;

        this.actionMessage = `Another action is being processed please wait for it to finish before continuing.`;


        this.init();
    }

    createTabs(){

        const options = [
            {"display": "Current Settings", "value": "current"},
            {"display": "Add FTP Server", "value": "add-ftp"},
            {"display": "Edit FTP Server Settings", "value": "edit-ftp"},
            {"display": "Edit Logs Folder Settings", "value": "edit-folder"},
            {"display": "Rejected Logs", "value": "rejected"},
        ];

        this.tabs = new UITabs(this.wrapper, options, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{

            if(this.bActionInProgress){
                alert(this.actionMessage);
                this.tabs.setMode(this.mode);
                return;
            }

            this.mode = e.detail.newTab;
            this.render();
        });
    }

    async init(){

        try{

            await this.loadData();

            this.createTabs();
            this.content = UIDiv();
            this.wrapper.append(this.content);

            this.render();

        }catch(err){

            console.trace(err);
        }
    }

    async loadData(){

        const req = await fetch("/admin", {
            "headers": {"Content-type": "application/json"},
            "method": "POST",
            "body": JSON.stringify({"mode": "load-importer-list"})
        });

        const res = await req.json();

        if(res.error !== undefined){
            this.wrapper.innerHTML = `There was a problem loading importer settings: ${res.error}`;
            throw new Error(res.error);
        }

        this.ftpServers = res.ftp;
        this.logsFolderSettings = res.logsFolder;

    }


    renderFTPServers(){

    }

    renderCurrentLogsSettings(){

        UIHeader(this.content, "Current Logs Folder Settings");

        const content = [];


        const infoList = UIUnorderedList([
            [
                `These are the settings that are used if you manually place logs into the website's `, 
                UIB("/Logs"), 
                ` folder.`
            ],
            
            `If the importer is stopped mid-process or has an issue the next "leftover log" 
            check will try to find a logs download history and fetch the correct settings.`
            ,
            `If the importer can not find download history for a log these settings are also used.`
        ]);

        content.push(
            infoList, UIBr()
        );


        const logs = this.logsFolderSettings;

        const rows = [
            {"l": "Total Imports", "v":logs["total_imports"]},
            {"l": "Total Logs Imported", "v":logs["total_logs_imported"]},
            {"l": "Latest Import", "v":toDateString(logs["last"], TIME_ZONE)},
            {"l": "First Import", "v":toDateString(logs["first"], TIME_ZONE)},
            {"l": "Ignore Bots", "v":UIStaticTrueFalse(logs["ignore_bots"])},
            {"l": "Ignore Duplicate Logs", "v":UIStaticTrueFalse(logs["ignore_duplicates"])},
            {"l": "Minimum Match Length", "v":logs["min_playtime"]},
            {"l": "Minimum Players", "v":logs["min_players"]},
            {"l": "Append Team Sizes To Gametype Names", "v":UIStaticTrueFalse(logs["append_team_sizes"])},
        ];

        for(let x = 0; x < rows.length; x++){

            const {l, v} = rows[x];

            const row = UIDiv("form-row");
            row.append(UILabel(l), v);
            content.push(row);
        }

        const form = UIDiv("form");
        form.append(...content);
        new UIInfo(this.content, [form]);
    }


    renderCurrentFTPSettings(){

        if(this.mode !== "current") return;

        UIHeader(this.content, "Current FTP Servers");

        const infoContent = [`These are the current FTP servers that the importer will download log files from.`];
        

        const wrapper = new UIInfo(this.content, infoContent);

        const tableOptions = {
            "className": "t-width-1",
            "bNoSort": true,
            "headers": [
                "Name", "Address", "User", "Target Folder",
                "Ignore Values", "Minimum Requirements",
                "Total Imports", "SFTP", "Enabled"
            ].map((h) =>{ return {"display": h}})
        };

        const rows = [];

        const wrapperClasses = "text-left font-small";

        for(let i = 0; i < this.ftpServers.length; i++){

            const s = this.ftpServers[i];

            const row =  [];

            const ignoreWrapper = UIDiv(wrapperClasses);

            ignoreWrapper.append(
                `Ignore Bots: ${(s.ignore_bots) ? "True": "False"}`, 
                UIBr(),
                `Ignore Duplicates: ${(s.ignore_duplicates) ? "True": "False"}`
            );
           
            const minWrapper = UIDiv(wrapperClasses);

            minWrapper.append(
                `Min Players: ${s.min_players} Players`, 
                UIBr(),
                `Min Playtime: ${s.min_playtime} Seconds`
            );

            const totalWrapper = UIDiv(wrapperClasses);

            totalWrapper.append(`Total Imports: ${s.total_imports}`, 
                UIBr(),
                `Total Logs Imported: ${s.total_logs_imported}`
            );

            row.push(
                {"display": s.name},
                {"display": `${s.host}:${s.port}`},
                {"display": s.user},
                {"display": s.target_folder},
                {"display": ignoreWrapper},
                {"display": minWrapper},
                {"display": totalWrapper},
                {"display": UIStaticTrueFalse(s.sftp, true), "bSkipTD": true},
                {"display": UIStaticTrueFalse(s.enabled, true), "bSkipTD": true},
            );
            

            rows.push(row);
        }

        this.currentFTPSettingsTable = new TESTUITable(this.content, tableOptions, rows);
    }

    renderCurrentSettings(){

        if(this.mode !== "current") return;

        this.renderCurrentLogsSettings();
        this.renderCurrentFTPSettings();

    }


    renderSelectFTPServer(){

        const selectArea = UIDiv("form");

        const selectRow = UIDiv("form-row");

        const selectLabel = UILabel("Selected Server", "selected-ftp-server");
        selectRow.append(selectLabel);

        const options = [
            {"display": "- Please Select An FTP Server -", "value": ""},
            ...this.ftpServers.map((s) =>{
                return {"display": `${s.name} (${s.host}:${s.port})`, "value": s.id}
            })
        ];

        const select = new UISelect(selectRow, options, this.selectedFTPServer, (e) =>{

            this.selectedFTPServer = e;
            this.render();
        }, "selected-ftp-server", "selected-ftp-server");

        selectArea.append(selectRow);
        this.content.append(selectArea);
    }

    async createFTPServer(){

        try{

            if(this.bActionInProgress) throw new Error(this.actionMessage);

            this.bActionInProgress = true;

            const form = document.querySelector("#create-ftp-server-form");
            const formData = new FormData(form);

            const data = {};

            for(const [key, value] of formData){

                data[key] = value;

                if(value == "true"){
                    data[key] = 1;
                }else if(value == "false"){
                    data[key] = 0;
                }
            }

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "add-ftp-server", "settings": {...data}})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);


            new UINotification("pass", "Server Added", "FTP Server Added Successfully", () =>{
                form.reset();
            });

            await this.loadData();
            this.bActionInProgress = false;

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Add Server", err.message);
            if(err.message !== this.actionMessage) this.bActionInProgress = false;
        }

        
    }

    getServer(id){

        for(let i = 0; i < this.ftpServers.length; i++){

            const s = this.ftpServers[i];

            if(s.id == id) return s;

        }
        return null;
    }

    createForm(type){

        const form = document.createElement("form");
        form.className = "form";
        form.id = `${(type === "add") ? "create" : "edit" }-ftp-server-form`;

        let infoString = `Add a (S)FTP server to add to the importer list.`;

        let enableValue = true;
        let sftpValue = false;
        let nameValue = "";
        let hostValue = "";
        let portValue = 21;
        let userValue = "";
        let passwordValue = "";
        let folderValue = "";
        let minPlayersValue = 0;
        let minPlaytimeValue = 0;
        let ignoreBotsValue = false;
        let ignoreDuplicatesValue = false;
        let appendTeamSizesValue = false;
        let deleteTmpFilesValue = false;
        let deleteLogsValue = false;

        if(type !== "add"){

            infoString = `Edit an existing FTP server settings.`;

            const settings = this.getServer(this.selectedFTPServer);

            if(settings !== null){

                enableValue = settings.enabled;
                sftpValue = settings.sftp;
                nameValue = settings.name;
                hostValue = settings.host;
                portValue = settings.port;
                userValue = settings.user;
                passwordValue = settings.password;
                folderValue = settings.target_folder;
                minPlayersValue = parseInt(settings.min_players);
                minPlaytimeValue = parseInt(settings.min_playtime);
                ignoreBotsValue = settings.ignore_bots;
                ignoreDuplicatesValue = settings.ignore_duplicates;
                appendTeamSizesValue = settings.append_team_sizes;
                deleteTmpFilesValue = settings.delete_tmp_files;
                deleteLogsValue = settings.delete_after_import;
            }

        }


        new UIInfo(form, [infoString]);
       // form.append(info);

        const enableRow = UIDiv("form-row");
        enableRow.append(UILabel("Enabled"));
        const enableButton = new UITrueFalse(enableValue, "server-enabled", false);
        enableRow.append(enableButton.wrapper);
        form.append(enableRow);

        const sftpRow = UIDiv("form-row");
        sftpRow.append(UILabel("Use SFTP Protocol"));
        const sftpButton = new UITrueFalse(sftpValue, "server-sftp", false);
        sftpRow.append(sftpButton.wrapper);
        form.append(sftpRow);

        const nameRow = UIDiv("form-row");

        nameRow.append(UILabel("Server Name", "server-name"));

        const nameInput = UIInput("text", "server-name", nameValue, "Server Name....");

        nameRow.append(nameInput);
        form.append(nameRow);

        const hostRow = UIDiv("form-row");
        hostRow.append(UILabel("Host", "server-host"));
        hostRow.append(UIInput("text", "server-host", hostValue, "Server Host..."));
        form.append(hostRow);

        const portRow = UIDiv("form-row");
        portRow.append(UILabel("Port", "server-port"));
        portRow.append(UIInput("number", "server-port", portValue, "Server Port..."));
        form.append(portRow);


        const userRow = UIDiv("form-row");
        userRow.append(UILabel("User", "server-user"));
        userRow.append(UIInput("text", "server-user", userValue, "FTP User..."));
        form.append(userRow);


        const passRow = UIDiv("form-row");
        passRow.append(UILabel("Password", "server-password"));
        passRow.append(UIInput("password", "server-password", passwordValue, "FTP Password..."));
        form.append(passRow);

        const folderRow = UIDiv("form-row");
        folderRow.append(UILabel("Target Folder", "server-folder"));
        folderRow.append(UIInput("text", "server-folder", folderValue, "FTP Target Folder..."));
        form.append(folderRow);

        const playersRow = UIDiv("form-row");
        playersRow.append(UILabel("Minimum Players", "server-players"));
        playersRow.append(UIInput("number", "server-players", minPlayersValue));
        form.append(playersRow);

        const playtimeRow = UIDiv("form-row");
        playtimeRow.append(UILabel("Minimum Playtime(Seconds)", "server-playtime"));
        playtimeRow.append(UIInput("number", "server-playtime", minPlaytimeValue));
        form.append(playtimeRow);


        const botsRow = UIDiv("form-row");
        botsRow.append(UILabel("Ignore Bots"));
        const botsButton = new UITrueFalse(ignoreBotsValue, "server-bots", false);
        botsRow.append(botsButton.wrapper);
        form.append(botsRow);

        const dupRow = UIDiv("form-row");
        dupRow.append(UILabel("Ignore Duplicate Logs"));
        const dupButton = new UITrueFalse(ignoreDuplicatesValue, "server-duplicates", false);
        dupRow.append(dupButton.wrapper);
        form.append(dupRow);


        const teamRow = UIDiv("form-row");
        teamRow.append(UILabel("Append Team Sizes To Gametype Names"));
        const teamButton = new UITrueFalse(appendTeamSizesValue, "server-teams", false);
        teamRow.append(teamButton.wrapper);
        form.append(teamRow);


        const tmpRow = UIDiv("form-row");
        tmpRow.append(UILabel("Delete .tmp Files From UT Server ./Logs Folder"));
        const tmpButton = new UITrueFalse(deleteTmpFilesValue, "server-tmp", false);
        tmpRow.append(tmpButton.wrapper);
        form.append(tmpRow);


        const deleteRow = UIDiv("form-row");
        deleteRow.append(UILabel("Delete Logs From UT-Server ./Logs Folder"));
        const deleteButton = new UITrueFalse(deleteLogsValue, "server-delete", false);
        deleteRow.append(deleteButton.wrapper);
        form.append(deleteRow);

        const submit = document.createElement("input");
        submit.type = "submit";
        submit.value = (type === "add") ? "Add Server" : "Save Changes";
        submit.className = "submit-button";


        form.append(submit);

        return form;
    }

    renderAddFTPServer(){

        if(this.mode !== "add-ftp") return;

        UIHeader(this.content, "Add FTP Server");

        const form = this.createForm("add");

        form.addEventListener("submit", (e) =>{
            e.preventDefault();
            this.createFTPServer();
        });
        
    
        this.content.append(form);
    }

    async editFTPServer(form){

        try{

            if(this.bActionInProgress) throw new Error(this.actionMessage);

            this.bActionInProgress = true;

            const formData = new FormData(form);

            const data = {};

            data["server-id"] = this.selectedFTPServer;

            for(const [key, value] of formData){

                data[key] = value;

                if(value == "true"){
                    data[key] = 1;
                }else if(value == "false"){
                    data[key] = 0;
                }
            }

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "edit-ftp-server", "settings": {...data}})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            //this.selectedFTPServer = "";
            await this.loadData();
            

            new UINotification("pass", "Changes Saved", "Changes were successfully applied.");
            this.bActionInProgress = false;

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Save Changes", err.toString());
            if(err.message !== this.actionMessage) this.bActionInProgress = false;
        }


        
    }


    async deleteFTPServer(){

        try{

            if(this.bActionInProgress) throw new Error(this.actionMessage);

            this.bActionInProgress = true;

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "delete-ftp-server", "serverId": this.selectedFTPServer})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            await this.loadData();

            this.bActionInProgress = false;
            this.selectedFTPServer = "";
            this.render();
            new UINotification("pass", "Server Delete", "FTP Server Deleted Successfully");


        }catch(err){

            console.trace(err);
            new UINotification("error", "Failed To Delete Server", err.toString());

            if(err.message !== this.actionMessage) this.bActionInProgress = false;

        }

        
    }

    renderDeleteServer(){

        const wrapper = UIDiv("form");

        const button = document.createElement("button");
        button.className = "button delete-button";
        button.innerHTML = "Delete Server";

        button.addEventListener("click", () =>{

            this.deleteFTPServer();
        });

        
        new UIInfo(this.content, [`Delete selected server from importer list.`, UIBr(), button]);
        
    }

    renderEditFTPSettings(){

        if(this.mode !== "edit-ftp") return;

        UIHeader(this.content, "Edit FTP Server Settings");

        this.renderSelectFTPServer();

        if(this.selectedFTPServer !== ""){

            const form = this.createForm("edit");

            form.addEventListener("submit", (e) =>{
                e.preventDefault();
                this.editFTPServer(form);
            });

            this.content.append(form);

            this.renderDeleteServer();
        }
    }


    async editLogsFolderSettings(form){

        try{

            if(this.bActionInProgress) throw new Error(this.actionMessage);

            const data = {};

            const formData = new FormData(form);

            for(const [key, value] of formData){

                data[key] = value;

                if(value == "true") data[key] = 1;
                if(value == "false") data[key] = 0;
            }

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "edit-logs-folder-settings", "settings": {...data}})
            });


            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            this.bActionInProgress = false;
            await this.loadData();
            new UINotification("pass", "Changes Saved", "Logs folder settings successfully updated");
            this.render();

        }catch(err){
            console.trace(err);

            if(err.message !== this.actionMessage) this.bActionInProgress = false;
            new UINotification("error", "Failed To Save Changes", "Logs folder settings successfully updated");

        }
    }

    renderEditLogsFolderSettings(){

        if(this.mode !== "edit-folder") return;

        UIHeader(this.content, "Edit Logs Folder Settings");

        const form = document.createElement("form");
        form.className = "form"
        
     

    
        const infoList = UIUnorderedList([
            [`These are the settings that are used if you manually place logs into the website's `, UIB("/Logs"), ` folder.`],
            [`If the importer is stopped mid-process or has an issue the next "leftover log" check will try to find a logs download history and fetch the correct settings.`],
            `If the importer can not find download history for a log these settings are also used.`
        ]);

        new UIInfo(form, [infoList]);

        const settings = this.logsFolderSettings;

        const botsRow = UIDiv("form-row");
        botsRow.append(UILabel("Ignore Bots"));
        botsRow.append(new UITrueFalse(settings.ignore_bots, "ignore_bots", false).wrapper);
        form.append(botsRow);

        const dupRow = UIDiv("form-row");
        dupRow.append(UILabel("Ignore Duplicate Logs"));
        dupRow.append(new UITrueFalse(settings.ignore_duplicates, "ignore_duplicates", false).wrapper);
        form.append(dupRow);

        const teamsRow = UIDiv("form-row");
        teamsRow.append(UILabel("Append Team Sizes To Gametype Names"));
        teamsRow.append(new UITrueFalse(settings.append_team_sizes, "append_team_sizes", false).wrapper);
        form.append(teamsRow);

        form.append(UIFormInputRow("Minimum Players", "min_players", "number", settings.min_players));
        form.append(UIFormInputRow("Minimum Playtime(Seconds)", "min_playtime", "number", settings.min_playtime));

        const submitButton = document.createElement("input");
        submitButton.type = "submit";
        submitButton.className = "submit-button";
        submitButton.value = "Save Changes";
        form.append(submitButton);

        form.addEventListener("submit", (e) =>{
            e.preventDefault();
            this.editLogsFolderSettings(e.target);
        });

        this.content.append(form);
    }


    async loadRejectedLogs(){

        try{

            this.rejectedLogs = [];

            const req = await fetch("/admin",{
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "load-rejected-logs"})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

           
            this.rejectedLogs = res;

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Load Rejected Logs", err.toString())
        }
    }

    async renderRejectedLogs(){

        if(this.mode !== "rejected") return;

    
        await this.loadRejectedLogs();
      

        UIHeader(this.content, "Rejected Logs");

        const form = UIDiv("form");


        const infoContent = [
            `View the reason why each log was rejected during the import process.`
        ];

        new UIInfo(form, infoContent);

        this.content.append(form);

        const tableOptions = {
            "className": "t-width-1",
            "perPage": 500,
            "headers": ["FileName", "Import Attempt", "Reject Reason"].map((h) =>{ return {"display": h}})
        };

        const rows = this.rejectedLogs.data.map((r) =>{

            return [
                {"display": r.file_name, "value": r.file_name.toLowerCase(), "className": "text-left"},
                {"display": toDateString(r.date, TIME_ZONE, true), "value": r.date, "className": "date"},
                {"display": r.reason, "value": r.reason.toLowerCase()}
            ];
        });

        new TESTUITable(this.content, tableOptions, rows)
    }

    render(){

        this.content.innerHTML = "";

        this.renderCurrentSettings();
        this.renderAddFTPServer();
        this.renderEditFTPSettings();
        this.renderEditLogsFolderSettings();
        this.renderRejectedLogs();
    }
}


class AdminMapsManager{

    constructor(parent){

        this.parent = document.querySelector(parent);
        UIHeader(this.parent, "Map Manager");
       
        this.mode = "sshots";

        this.mapList = [];
        this.mapImages = {
            "fullSize": [],
            "thumbs": []
        };

        this.thumbnailSettings = {};

        this.validScreenshotTypes = [
            "image/png", 
            "image/x-ms-bmp", 
            "image/bmp", 
            "image/gif",
            "image/jpeg",
            "image/tiff"
        ];

        this.badImageChars = ["[","]","'","`","(",")"];

        this.createTabs();
        this.wrapper = UIDiv();
        this.parent.append(this.wrapper);

        this.pendingThumbnails = [];


        this.loadData();
    }

    async loadData(){

        try{

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "load-maps"})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            this.mapList = res.mapList;

            this.mapImages = res.mapImages;

            this.thumbnailSettings = res.thumbnailSettings;

            for(const [key, data] of Object.entries(this.thumbnailSettings)){

                if(key === "quality" || key === "width" || key === "height"){
                    this.thumbnailSettings[key].value = parseInt(data.value);
                }
            }

            this.savedThumbnailSettings = JSON.parse(JSON.stringify(this.thumbnailSettings));



            this.render();

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Load Maps Data", err.toString());
        }
    }

    createTabs(){

        const tabsOptions = [
            {"value": "sshots", "display": "Screenshots"},
            {"value": "thumbs", "display": "Thumbnails"},
            {"value": "refresh", "display": "Refresh Images Table"},
        ];

        this.tabs = new UITabs(this.parent, tabsOptions, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{
            this.mode = e.detail.newTab;
            this.render();
        });
    }

    getTitle(){

        switch(this.mode){
            case "sshots": return "Screenshot Manager";
            case "thumbs": return "Thumbnails Creator";
            case "refresh": return "Refresh Images Table";
        }

        return "Not Found";
    }

    getImageStatus(targetImage){

        const numStartReg = /^num_start_(.+)$/i;

        const regResult = numStartReg.exec(targetImage);

        if(regResult !== null){
            targetImage = regResult[1];
        }

        const index = this.mapImages.fullSize.indexOf(`${targetImage}.jpg`);

        if(index !== -1) return "Found";


        const partial = getPartialNameMatchImage(this.mapImages.fullSize, targetImage);

        if(partial === null) return "Missing";

        return `Partial Match(${partial})`;
    }

    updateMapImages(newImage, dirtyName){


        if(this.mapImages.fullSize.indexOf(dirtyName) === -1){
            this.mapImages.fullSize.push(dirtyName);
        }

        newImage = stripFileExtension(newImage);

        const statusElem = document.querySelector(`#${newImage}`);

        if(statusElem === null){
            console.warn("Failed to find statusElem");
            return;
        }

        const test = document.getElementsByClassName("dummy-map-name");

        for(let i = 0; i < test.length; i++){

            const status = this.getImageStatus(test[i].id);

            let className = "team-red";

            if(status === "Found"){
                className = "team-green";
            }else if(status !== "Missing"){
                className = "team-yellow";
            }

            test[i].className = `dummy-map-name ${className}`;

            const url = document.createElement("a");
            url.href = `/images/maps/${test[i].id}.jpg`;
            url.append(status);
            url.target = "_blank";

            test[i].innerHTML = '';
            test[i].append(url);
        }
    }

    sanatizeMapNameForQuerySelector(name){

        const firstChar = parseInt(name[0]);
        if(firstChar === firstChar){
            return  `num_start_${name}`;
            //throw new Error("is a number");
        }else{
            return name;
        }
    }

    async uploadImage(e){

        try{

            const formData = new FormData();

            const fileElem = e.target[0];

            const reg = /^num_start_(.+)$/i;

            formData.append("mode", "upload-map-sshot");
            formData.append("map-sshot", fileElem.files[0]);

            const nameResult = reg.exec(e.target[2].value);

            if(nameResult === null){
                formData.append("map-name", e.target[2].value);
            }else{
                formData.append("map-name", nameResult[1]);
            }


            const req = await fetch("/admin", {
                "method": "POST",
                "body": formData
            });

            const res = await req.json();
  
            if(res.error !== undefined) throw new Error(res.error);
            this.updateMapImages(this.sanatizeMapNameForQuerySelector(res.fileName), res.fileName);
            new UINotification("pass", `Map Image Uploaded`, `Image uploaded successfully, Saved as ${res.fileName}`);

            const thumbIndex = this.mapImages.thumbs.indexOf(res.fileName);

            if(thumbIndex === -1){
                this.mapImages.thumbs.push(res.fileName);
            }
            
        }catch(err){
            console.trace(err);
            new UINotification("error", `Failed To Upload Map Image`, err.toString());
        }
    }

    createUploadForm(targetFileName){

        const form = document.createElement("form");
       
        form.method = "POST";
        form.enctype = "multipart/form-data";
        form.action = "/admin/";


        form.addEventListener("submit", async (e) =>{
            e.preventDefault();
            await this.uploadImage(e);
            //render again
        });

        const fileUpload = document.createElement("input");
        fileUpload.type = "file";
        fileUpload.accept = `image/png, image/x-ms-bmp, image/bmp, image/gif, image/jpeg, image/tiff`;
        fileUpload.name = fileUpload.id = "sshot";
        form.append(fileUpload);

        const mode = document.createElement("input");
        mode.type = "hidden";
        mode.name = mode.id = "mode";
        mode.value = "upload-map-sshot";
        form.append(mode);

        const name = document.createElement("input");
        name.type = "hidden";
        name.name = name.id = "file-name";
        

        targetFileName = this.sanatizeMapNameForQuerySelector(targetFileName);

        name.value = targetFileName;
        form.append(name);

        const submit = document.createElement("input");
        submit.type = "submit";
        submit.value = "Upload";
        submit.className = "small-button";
        form.append(submit);

        return form;
    }


    renderScreenshotsInfo(){


        const content = [];


        const validItems = [];

        for(let i = 0; i < this.validScreenshotTypes.length; i++){

            const v = this.validScreenshotTypes[i];
            const item = UIB(v);

    

            if(i < this.validScreenshotTypes.length - 1){
                item.append(", ");
            }

            validItems.push(item);
        }

        let badCharsContent = [];

        for(let i = 0; i < this.badImageChars.length; i++){
            const b = this.badImageChars[i];
            badCharsContent.push(UIB(b));
            if(i < this.badImageChars.length - 1) badCharsContent.push(" ");
        }

        const list = UIUnorderedList([
       
            `File names are automatically assigned to match the selected map, and images are converted to .jpg format.`,
            [`You can upload the following image types: `, ...validItems],
            [`You can manually place images into the site's `, UIB("/images/maps/"), " folder, but they must be a .jpg image."],
            [
                `The naming convention for images is the map name with the gametype prefix removed, 
                all lowercase, and shouldn't include the following characters: `, ...badCharsContent,
            ],
            [
                "An example: ", 
                UIB("DM-Deck16]["), 
                " will require the image to be called ", 
                UIB("deck16.jpg"),
            ], [
                "The website also does partial matches, ",
                "if you have multiple version of a map like ", 
                UIB("CTF-FaceLE01, "), UIB("CTF-FaceCE, "), UIB("CTF4-FaceV201"),
                " you can place an image into the ",
                UIB("/images/maps/"), " folder called ", 
                UIB("face.jpg")," and every map with a name containg ",
                UIB("face")," will use that image if there isn't an exact match for a map.",
            ],
            `For best results use an aspect ratio of 16:9.`

        ]);

        content.push(list);

        new UIInfo(this.wrapper, content);


    }

    renderScreenshots(){

        this.renderScreenshotsInfo();

        const headers = ["Name", "Latest Match", "Total Playtime", "Required Image Name", "Image Status", "Upload"];

        const tableOptions = {
            "className": "t-width-1",
            "headers": headers.map((h) => { return {"display": h}})
        };


        const rows = [];
        

        for(let i = 0; i < this.mapList.length; i++){

            const m = this.mapList[i];


            const imageStatus = this.getImageStatus(m.image_name);

            let statusClass = "team-red";

            if(imageStatus === "Found"){
                statusClass = "team-green";
            }else if(imageStatus !== "Missing"){
                statusClass = "team-yellow";
            }

            const row = [

                {"display": m.name, "className": "text-left", "value": m.name.toLowerCase()},
                {"display": toDateString(m.last_match, TIME_ZONE, true), "className": "date", "value": m.last_match},
                {"display": toPlaytime(m.playtime), "className": "playtime", "value": m.playtime},
                {"display": `${m.image_name}.jpg`, "value":m.image_name.toLowerCase()},
                {
                    "display": imageStatus, 
                    "className": `dummy-map-name ${statusClass}`, 
                    "id": this.sanatizeMapNameForQuerySelector(m.image_name),
                    "url": `/images/maps/${m.image_name}`,
                    "urlTarget": "_blank",
                    "value": imageStatus
                },
                {
                    "display": this.createUploadForm(m.image_name),
                    "value": 0
                }
            ];

            rows.push(row);
        }


        new TESTUITable(this.wrapper, tableOptions, rows);
    }


    async createThumbnail(fileName){

        
    
        try{

            if(this.pendingThumbnails.indexOf(fileName) !== -1){

                throw new Error(`Thumbnail is already queued for creation.`);
                //remove resolve after test
                
                return;
            }

            this.pendingThumbnails.push(fileName);
            this.thumbnailTable.updateRows(this.createThumbnailRows());
                    

            const req = await fetch("/admin", {
                "headers": {
                    "Content-type": "application/json"
                },
                "method": "POST",
                "body": JSON.stringify({"mode": "create-map-thumbnail", "targetFile": fileName})
            });

            const res = await req.json();


            if(res.error !== undefined){
                throw new Error(res.error);
            }
            //dont reload all map images data just update existing this.mapImages.thumbs
            //need to update saved thumbnail list on success
            //update missing/found columns

            const thumbIndex = this.mapImages.thumbs.indexOf(fileName);

            if(thumbIndex === -1){
                this.mapImages.thumbs.push(fileName);
            }

            
            

            new UINotification("pass", "Created Thumbnail", `Thumbnail created for ${fileName}`);

        }catch(err){

            console.trace(err);
            new UINotification("error", "Failed To Create Thumbnail", err.toString());

        }finally{

            const index = this.pendingThumbnails.indexOf(fileName);

            if(index !== -1){
                this.pendingThumbnails.splice(index, 1);
            }
            this.thumbnailTable.updateRows(this.createThumbnailRows());
            this.thumbSpan.innerHTML = this.mapImages.thumbs.length;
            
        }

    }

    createThumbnailRows(){

        const rows = [];

        for(let i = 0; i < this.mapImages.fullSize.length; i++){

            const img = this.mapImages.fullSize[i];
            

            const thumbIndex = this.mapImages.thumbs.indexOf(img);

            const createForm = UIDiv();

            

            if(this.pendingThumbnails.indexOf(img) !== -1){


                let loadingIcon = UILoading();
                createForm.className = "team-yellow";
                loadingIcon.className = "loading";

                createForm.append(loadingIcon);
                createForm.append();

            }else{

                const button = UIButton("Create Thumbnail", "small-button");

                button.addEventListener("click", async () =>{ 
                    await this.createThumbnail(img);

                });

                createForm.append(button);
                 
            }

            
           

            rows.push([
                {"display": img, "value": img.toLowerCase(), "className": "text-left"},
                {
                    "display": UIStaticTrueFalse(thumbIndex !== -1, true, "Found", "Missing"), 
                    "value": thumbIndex !== -1, 
                    "bSkipTD": true,
                    "className": "text-left"
                },
                {"display": createForm, "value": null}
            ]);
        }

        return rows;
    }

    
    renderCreateAll(){

        const createAllContent = [];

        UIHeader(this.wrapper, "Create All Thumbnails");

        const createAllButton = UIButton("Create All Thumbnails", "submit-button");

        createAllButton.addEventListener("click", async () =>{

            createAllButton.className = "hidden";
            this.createAllLoading.className = "loading";

            for(let i = 0; i < this.mapImages.fullSize.length; i++){

                const img = this.mapImages.fullSize[i];

                await this.createThumbnail(img);
            }

            createAllButton.className = "submit-button";
            this.createAllLoading.className = "hidden";
        });

        createAllContent.push(
            `Create thumbnails for all existing map images, if one already exists it will be overwritten with a new one.`
        );
        

        new UIInfo(this.wrapper, createAllContent);

        const buttonForm = UIDiv("form");
        this.createAllLoading = UILoading();
        this.createAllLoading.className = "hidden";
        buttonForm.append(createAllButton, this.createAllLoading);
        this.wrapper.append(buttonForm);
    }

    updateSaveThumbnailSettingsButton(){

        const current = this.thumbnailSettings;
        const saved = this.savedThumbnailSettings;

        const keys = Object.keys(current);

        let bAnyChanges = false;

        for(let i = 0; i < keys.length; i++){

            const k = keys[i];

            if(current[k].value !== saved[k].value){
                bAnyChanges = true;
                break;
            }
        }


        if(bAnyChanges){
            this.saveThumbnailSettingsButton.className = "submit-button";
            this.thumbForm.className = "form team-yellow";
        }else{
            this.saveThumbnailSettingsButton.className = "hidden";
            this.thumbForm.className = "form";
        }

    }


    async saveThumbnailSettings(){

        try{

            const settings = [];
            
            for(const [key, data] of Object.entries(this.thumbnailSettings)){

                settings.push({"name": data.name, "value": data.value});
            }

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "save-thumb-settings", settings})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            this.savedThumbnailSettings = JSON.parse(JSON.stringify(this.thumbnailSettings));
            this.updateSaveThumbnailSettingsButton();

            new UINotification(
                "pass", 
                "Settings Saved", 
                ["Settings saved successfully. You will need to click create all thumbnails to generate new ones."]
            );

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Save Thumbnail Settings", err.toString());
        }
    }

    renderThumbnailSettings(){


        UIHeader(this.wrapper, "Thumbnail Settings");


        const listContent = [
            `Adjust the settings for map screenshot thumbnails.`,
            [UIB("Quality "),`1 to 100, higher the value the better looking the images will be at the cost of larger file sizes.`],
            [UIB("Width "), `1px to Npx, the width of the thumbnails when a new batch is created.`],
            [UIB("Height "), `1px to Npx, the height of the thumbnails when a new batch is created.`],
            `For best results use a 16:9 aspect ratio.`
        ];
        
        const list = UIUnorderedList(listContent);

        new UIInfo(this.wrapper, [list]);

        this.thumbForm = UIDiv("form");

        const qualityRow = UIDiv("form-row");
        qualityRow.append(UILabel("Quality"));

        const qualityElem =  UIInput("number", "t-quality", parseInt(this.thumbnailSettings.quality?.value ?? 0), "Image Quality", (e) =>{
     
            this.thumbnailSettings.quality.value = parseInt(e);
            this.updateSaveThumbnailSettingsButton();

        });

        qualityElem.min = 1;
        qualityElem.max = 100;

        qualityRow.append(qualityElem);

        const widthRow = UIDiv("form-row");
        widthRow.append(UILabel("Width(PX)"));

        const widthElem =  UIInput("number", "t-width", parseInt(this.thumbnailSettings.width?.value ?? 0), "Image Width", (e) =>{
     
            this.thumbnailSettings.width.value = parseInt(e);
            this.updateSaveThumbnailSettingsButton();
        });

        widthElem.min = 1;
        widthRow.append(widthElem);

        const heightRow = UIDiv("form-row");
        heightRow.append(UILabel("Height(PX)"));

        const heightElem =  UIInput("number", "t-height", parseInt(this.thumbnailSettings.height?.value ?? 0), "Image Height", (e) =>{
     
            this.thumbnailSettings.height.value = parseInt(e);
            this.updateSaveThumbnailSettingsButton();

        });

        heightRow.append(heightElem);

        widthElem.min = 1;
        heightElem.min = 1;

        this.thumbForm.append(qualityRow, widthRow, heightRow);
        this.wrapper.append(this.thumbForm);

        this.saveThumbnailSettingsButton = UIButton("Save Changes", "hidden");
        this.saveThumbnailSettingsButton.addEventListener("click", () =>{

            this.saveThumbnailSettings();
        });

        this.thumbForm.append(this.saveThumbnailSettingsButton);

    }

    renderThumbnails(){

        this.fullSizeSpan = UISpan(this.mapImages.fullSize.length);
        this.thumbSpan = UISpan(this.mapImages.thumbs.length);
        
        
        const content = [
            "Create thumbnails for all existing map screenshots.", 
            `If you use the main screenshot uploader tab a thumbnail will automatically be created on a successful upload.`,
            `If a thumbnail for a map does not exist a fullsize one will be used instead.`,
            [`Found a total of `,this.fullSizeSpan , ` fullsize images.`], 
            [`Found a total of `,this.thumbSpan ,` thumbnail images.`]
        ];

        new UIInfo(this.wrapper, [UIUnorderedList(content)]);


        this.renderThumbnailSettings();
        this.renderCreateAll();

        UIHeader(this.wrapper, "Create Single Thumbnail");
        const tableOptions = {
            "className": "t-width-2",
            "headers": [
                {"display": "Fullsize Image Name"},
                {"display": "Status"},
                {"display": "Actions"},
            ]
        };

        const rows = this.createThumbnailRows();

        

        this.thumbnailTable = new TESTUITable(this.wrapper, tableOptions, rows);
    }


    async refreshTableData(){

        try{

            this.refreshButton.className = "hidden";

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "refresh-map-images-table"})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            new UINotification("pass", "Data Created", "Successfully create map images table data.");

        }catch(err){
            
            new UINotification("error", "Failed To Refresh Data", err.toString());
            console.trace(err);

            
        }finally{

            this.refreshButton.className = "submit-button";

            await this.loadData();
        }
    }

    renderRefresh(){

        const form = UIDiv("form");

        const info = new UIInfo(form, [
            UIUnorderedList([
                `Recreate the map images database table.`,
                `When you use the uploader in the other tab this data is automatically created.`,
                `When the website starts this data is automatically created.`,
                [`You will need to run this tool if you manually delete/add images to the website's`, UIB("/images/maps"), " or ", UIB("/images/maps/thumbs"), " folders."]
            ])
        ]);


        this.refreshButton = UIButton("Refresh Data", "submit-button");
        form.append(this.refreshButton);

        this.refreshButton.addEventListener("click", ()=>{
            this.refreshTableData();
        });
        this.wrapper.append(form);
    }

    render(){

        this.wrapper.innerHTML = ``;

        UIHeader(this.wrapper, this.getTitle());

        if(this.mode === "sshots"){
            this.renderScreenshots();
        }else if(this.mode === "thumbs"){
            this.renderThumbnails();
        }else if(this.mode === "refresh"){
            this.renderRefresh();
        }
    }
}


class UIPageEditorBox{

    constructor(parent, itemSettings){

        this.parent = parent;
        this.settings = itemSettings;

        this.wrapper = UIDiv("page-layout-editor-box");
        this.parent.append(this.wrapper);

        this.createButtons()
    }



    createButtons(){

        const elem = UIDiv("page-layout-editor-options");
        this.wrapper.append(elem);

        const buttons = [];
        const values = ["To Bottom", "Move Down", "Move Up", "To Top"];

        const title = UIDiv("admin-page-layout-title");
        title.append(this.settings.item);

        elem.append(title);

        for(let i = 0; i < values.length; i++){

            const b = document.createElement("button");
            b.innerHTML = values[i];
            buttons.push(b);
        }

        const eventNames = ["bottom", "down", "up", "top"];

        for(let i = 0; i < buttons.length; i++){

            buttons[i].className = "hover";

            buttons[i].addEventListener("click", () =>{
                this.wrapper.dispatchEvent(new CustomEvent("movePageComponent", {
                    "detail": {
                        "id": this.settings.id,
                        "newPosition": eventNames[i]
                    }
                }));
            });

            elem.append(buttons[i]);
        }
        
    }

}

class AdminSiteSettingsManager{

    constructor(parent){

        this.parent = document.querySelector(parent);

        this.wrapper = UIDiv();
        this.mode = "restore-page-settings";
        
        this.pageSettings = [];
        this.pageLayouts = [];

        this.pages = [
            /*"Branding",*/"CTF League", "Home", "Map", "Maps", 
            "Match", "Matches", /*"Nav",*/ 
            "Player", "Players", /*"Social Media", 
            "Welcome Message"*/"Rankings", "Records"
        ];

        this.selectedPage = "Home"//this.pages[0];

        UIHeader(this.parent, "Site Settings Manager");

        this.createTabs();

        this.warningElem = UIDiv("hidden");

        this.parent.append(this.warningElem, this.wrapper);

        this.bRestoreAllPageSettingsInProgress = false;
        this.bRestoreAllLayoutsInProgress = false;
        this.bRestoreAllCompInProgress = false;

        

        this.loadData();
    }

    createTabs(){

        const tabs = [
            {"display": "Branding Settings", "value": "branding-settings"},
            {"display": "Page Settings", "value": "page-settings"},
            {"display": "Restore Default Page Settings", "value": "restore-page-settings"},
            {"display": "Social Settings", "value": "social-settings"},
            {"display": "Welcome Message", "value": "welcome-message-settings"},
            {"display": "Date & Time Settings", "value": "date-time-settings"},
        ];

        this.tabs = new UITabs(this.parent, tabs, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{
            this.mode = e.detail.newTab;
            this.render();
        });
    }

    async loadData(){

        try{

            const req = await fetch("/admin/", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "get-all-page-settings"})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            this.pageSettings = res.pageSettings;
            this.savedPageSettings = JSON.parse(JSON.stringify(res.pageSettings));
            this.validRecordTypes = res.validRecordTypes;

            this.pageLayouts = res.pageLayouts;
            this.savedPageLayouts = JSON.parse(JSON.stringify(this.pageLayouts));

            this.render();

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed to load settings", err.toString());
        }
    }

    async saveChanges(){

        try{

            const changes = this.getUnsavedChanges();

            const data = [];

            for(let i = 0; i < changes.length; i++){

                const c = changes[i];


                if(c.setting_value !== undefined){

                    let newValue = c.setting_value;

                    if(c.setting_type === "bool"){
                        newValue = (c.setting_value === true) ? 1 : 0; 
                    }

                    if(c.setting_type === "longtext" && c.setting_value.indexOf("<script>") !== -1){
                        throw new Error(`You can not have <script> tags in your welcome message`);
                    }

                    data.push({"id": c.id, "value": newValue});

                }else{

                    data.push({"id": c.id, "pageIndex": c.page_order});
                }
            }

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({
                    "mode":  "save-site-setting-changes",
                    "changes": data
                })
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            new UINotification(
                "note", 
                "Site Settings Changed", 
                `${res.passed} ${plural(res.passed, "change")}  successful, and ${res.failed} failed.`
            );

            this.savedPageSettings = JSON.parse(JSON.stringify(this.pageSettings));
            this.savedPageLayouts = JSON.parse(JSON.stringify(this.pageLayouts));
            this.renderUnsavedChanges();
            this.render();


        }catch(err){
            console.trace(err);
            new UINotification( "error", "Failed to save changes", err.toString());
        }
    }


    getUniquePages(){

        const found = new Set();

        for(let i = 0; i < this.pageSettings.length; i++){

            const p = this.pageSettings[i];

            found.add(p.category);

        }

        return [...found].sort((a, b) =>{

            a = a.toLowerCase();
            b = b.toLowerCase();

            if(a < b){
                return -1;
            }else if(a > b){
                return 1;
            }

            return 0;
        });
    }

    renderPageSettingsForm(){

        const form = document.createElement("form");
        form.className = "form";

        const infoContent = [
            "Change what components are displayed on each page, and how many of certain items are displayed."
        ];

        const info = new UIInfo(form, infoContent);

        const row = UIDiv("form-row");
        row.append(UILabel("Selected Page", "selected-page"));

        const select = document.createElement("select");
        select.name = select.id = "selected-page";
        row.append(select);

        for(let i = 0; i < this.pages.length; i++){

            const p = this.pages[i];
            const option = document.createElement("option");
            option.innerHTML = option.value = p;
            if(this.selectedPage === p) option.selected = true;
            select.append(option);
        }

        select.addEventListener("change", (e) =>{

            this.selectedPage = e.target.value;
            this.render();
        });

        form.append(row);
        this.wrapper.append(form);
    }

    getUnsavedChanges(){

        const found = [];

        for(let i = 0; i < this.pageSettings.length; i++){

            const current = this.pageSettings[i];
            const old = this.savedPageSettings[i];

            if(current.setting_value !== old.setting_value){
                found.push(current);
            }
        }

        const pageKeys = Object.keys(this.pageLayouts);

        for(let i = 0; i < pageKeys.length; i++){

            const currentLayout = this.pageLayouts[pageKeys[i]];
            const savedLayout = this.savedPageLayouts[pageKeys[i]];

            for(let x = 0; x < currentLayout.length; x++){

                const current = currentLayout[x];

                for(let z = 0; z < savedLayout.length; z++){

                    const saved = savedLayout[z];

                    if(current.item === saved.item && current.page_order !== saved.page_order){
                        found.push(current);
                    }
                }
            }
        }

        return found;
    }

    changePageSetting(id, value){

  
        for(let i = 0; i < this.pageSettings.length; i++){

            const s = this.pageSettings[i];

            if(s.id !== id) continue;

            if(s.setting_type === "bool"){
                s.setting_value = value; 
                break;
            }

            s.setting_value = value;
            break;
        }

        this.renderUnsavedChanges();
    }

    createSaveButton(bLayoutEditor){

        if(bLayoutEditor === undefined) bLayoutEditor = false;

        if(bLayoutEditor){

            this.layoutSaveButton = document.createElement("button");
            this.layoutSaveButton.innerHTML = "Save Changes";
            this.layoutSaveButton.className = `submit-button${(this.getUnsavedChanges().length === 0) ? " hidden": ""}`;

            this.layoutSaveButton.addEventListener("click", () =>{
                this.saveChanges();
            });

            return this.layoutSaveButton;
        }

        this.saveButton = document.createElement("button");
        this.saveButton.innerHTML = `Save Changes`;
        this.saveButton.className = `submit-button${(this.getUnsavedChanges().length === 0) ? " hidden": ""}`;

        this.saveButton.addEventListener("click", () =>{
            this.saveChanges();
        });

        return this.saveButton;

    }

    renderPageSettings(){

        if(this.mode !== "page-settings") return;

        this.renderPageSettingsForm();

        UIHeader(this.wrapper, "Page Components");

        const elem = UIDiv("form");

        for(let i = 0; i < this.pageSettings.length; i++){

            const s = this.pageSettings[i];

            if(s.category !== this.selectedPage) continue;

            const row = UIDiv("form-row");

            const label = UIDiv("form-label");
            label.append(s.setting_name);
            row.append(label);

            if(s.setting_type === "integer"){

                const numInput = new UIInput(
                    "number", 
                    `setting_${s.id}`, 
                    s.setting_value, 
                    `${s.setting_name}...`
                );

                numInput.min = 0;
                numInput.addEventListener("input", (e) =>{
                    this.changePageSetting(s.id, e.target.value);   
                });

                row.append(numInput);

            }else if(s.setting_type === "bool"){

                const item = new UITrueFalse(s.setting_value == true, `setting_${s.id}`, false, (newValue) =>{
                    this.changePageSetting(s.id, newValue, s);       
                });

                row.append(item.wrapper);

            }else if(s.setting_type === "perPage"){
                
                new UIPerPageSelect(row, s.setting_value, null, (newValue) =>{
                    this.changePageSetting(s.id, newValue);
                });
                
            }else if(s.setting_type === "displayMode"){

                new UISelect(row, [
                        {"display": "Default", "value": "default"},
                        {"display": "Table View", "value": "table"},
                    ], s.setting_value, (newValue) =>{
                    this.changePageSetting(s.id, newValue);
                });

            }else if(s.setting_type === "order"){
                
                new UIOrderSelect(row, s.setting_value, (newValue) => {this.changePageSetting(s.id, newValue)});
                
            }else if(s.setting_type === "playersSortBy"){

                new UIPlayerSortBySelect(row, s.setting_value, (newValue) =>{this.changePageSetting(s.id, newValue)});

            }else if(s.setting_type === "activeIn"){
                
                new UILastActiveSelect(row, s.setting_value, null, (newValue) =>{this.changePageSetting(s.id, newValue)});

            }else if(s.setting_type === "ctfLeagueMode"){

                new UICTFLeagueModeSelect(row, s.setting_value, null, (newValue) =>{ this.changePageSetting(s.id, newValue)});

            }else if(s.setting_type === "recordsMode"){
                
                new UIRecordsModeSelect(row, s.setting_value, (newValue) => { this.changePageSetting(s.id, newValue)});

            }else if(s.setting_type === "recordsType"){
                
                new UIRecordsTypeSelect(
                    row, 
                    (s.setting_name === "Default Record Type(Matches)") ? "match" : "lifetime", 
                    s.setting_value, 
                    this.validRecordTypes, 
                    (newValue) =>{ this.changePageSetting(s.id, newValue)}
                );

            }else if(s.setting_type === "heatmapMode"){
                
                new UIHeatmapModeSelect(row, s.setting_value, (newValue) =>{ this.changePageSetting(s.id, newValue)});

            }else if(s.setting_type === "playerHeatmapMode"){
                
                new UIPlayerHeatmapModeSelect(row, s.setting_value, (newValue) =>{ this.changePageSetting(s.id, newValue)});
            }else{

                console.log(s.setting_type);
            }

            elem.append(row);
        }

       
        elem.append(this.createSaveButton());
        this.wrapper.append(elem);

        this.renderPageLayoutEditor();
    }

    getPageLayoutItem(page, id){

        const pageLayout = this.pageLayouts[page] ?? null;
        if(pageLayout === null) return null;

        for(let i = 0; i < pageLayout.length; i++){

            const p = pageLayout[i];
            if(p.id === id) return p;
        }

        return null;
    }

    movePageComponent(details){

        const {id, newPosition} = details;

        const targetSetting = this.getPageLayoutItem(this.selectedPage.toLowerCase(), id);
        if(targetSetting === null) throw new Error(`Could not find page layout item`);

        for(let i = 0; i < this.editorElems.length; i++){

            const e = this.editorElems[i];

            const previous = this.editorElems?.[i - 1] ?? null;
            const next = this.editorElems?.[i + 1] ?? null;

            if(e.settings.id === id){

                if(i === 0 && newPosition === "up"){
                    //item is already at top nothing needs to change
                    return;
                }   

                if(i === this.editorElems.length - 1 && newPosition === "down"){
                    //already at bottom nothing needs to change
                    return;
                }

                if(newPosition === "top"){

                    e.settings.page_order = -1;

                }else if(newPosition === "bottom"){

                    e.settings.page_order = 999999;

                }else if(newPosition === "up"){

                    e.settings.page_order--;
                    previous.settings.page_order++;     

                }else if(newPosition === "down"){

                    next.settings.page_order = e.settings.page_order;
                    e.settings.page_order++;
                }
            }
        }

        this.editorElems.sort((a, b) =>{

            a = a.settings.page_order;
            b = b.settings.page_order;

            if(a < b){
                return -1;
            }else if(a > b){
                return 1;
            }
            return 0;
        });

        this.pageLayoutEditor.innerHTML = ``;

        const newLayout = [];

        for(let i = 0; i < this.editorElems.length; i++){

            const e = this.editorElems[i];

            e.settings.page_order = i;
            newLayout.push(e.settings);

            this.pageLayoutEditor.append(e.wrapper);
        }

        this.pageLayouts[this.selectedPage.toLowerCase()] = newLayout;

        this.renderUnsavedChanges();
    }   

    renderPageLayoutEditor(){

        const pageLayout = this.pageLayouts[this.selectedPage.toLowerCase()] ?? null;
        if(pageLayout === null) return;

        UIHeader(this.wrapper, "Page Layout Editor");

        this.pageLayoutEditor = UIDiv("page-layout-editor-wrapper");

        this.editorElems = [];

        for(let i = 0; i < pageLayout.length; i++){

            const s = pageLayout[i];

            const elem = new UIPageEditorBox(this.pageLayoutEditor, s);

            elem.wrapper.addEventListener("movePageComponent", (e) =>{
                this.movePageComponent(e.detail);
            });

            this.editorElems.push(elem);
        }

        this.wrapper.append(this.pageLayoutEditor);

        const bWrapper = UIDiv("text-center margin-bottom-1");

        bWrapper.append(this.createSaveButton(true));
        this.wrapper.append(bWrapper);

    }



    renderUnsavedChanges(){

        this.warningElem.innerHTML = ``;
        this.warningElem.className = "hidden";
        const changes = this.getUnsavedChanges();

        if(changes.length === 0){
            this.saveButton.className = "hidden";

            if(this.layoutSaveButton !== undefined){
                this.layoutSaveButton.className = "hidden";
            }

            return;
        }

        this.warningElem.className = `warning`;
        this.warningElem.append(`You have ${changes.length} unsaved changes.`);
        this.saveButton.className = "submit-button";

        if(this.layoutSaveButton !== undefined){
            this.layoutSaveButton.className = "submit-button";
        }
    }

    renderSettings(type){

        let title = ``;
        let cat = "";

        if(type === "social-settings"){

            title = "Social Links";
            cat = "Social Media";

        }else if(type === "branding-settings"){

            title = "Branding Settings";
            cat = "Branding";
        }

        if(cat === "") throw new Error("not a valid setting cat");

        UIHeader(this.wrapper, title);

        const form = UIDiv("form");

        for(let i = 0; i < this.pageSettings.length; i++){

            const s = this.pageSettings[i];
            if(s.category !== cat) continue;

            const row = UIDiv("form-row");
            row.append(UILabel(s.setting_name));
            
            const input = UIInput("text", `link_${i}`, s.setting_value, `${s.setting_name}...`);

            input.addEventListener("input", (e) =>{
                this.changePageSetting(s.id, e.target.value);  
            });
            
            row.append(input);
            form.append(row);
        }

        form.append(this.createSaveButton());

        this.renderUnsavedChanges();
        this.wrapper.append(form);
    }

    renderWelcomeMessageSettings(){

        UIHeader(this.wrapper, "Welcome Message Settings");

        const form = UIDiv("form");

        for(let i = 0; i < this.pageSettings.length; i++){

            const s = this.pageSettings[i];

            if(s.category !== "Welcome Message") continue;

            if(s.setting_type === "string"){

                const row = UIDiv("form-row");
                row.append(UILabel(s.setting_name));

                const input = new UIInput("text", `input_${i}`, s.setting_value, `${s.setting_name}...`);

                input.addEventListener("input", (e) =>{
                    this.changePageSetting(s.id, e.target.value);  
                });

                row.append(input);
                form.append(row);

            }else if(s.setting_type === "longtext"){

                const div = UIDiv("admin-textarea-wrapper");

                const wmc = UIDiv("text-center");
                wmc.append(`Welcome Message Content`);
                div.append(UIBr(), wmc);
                const warning = UIDiv("warning");
                warning.innerHTML = `Input must be valid HTML, if you input invalid HTML the home page may experience 
                problems rendering the rest of the content correctly. <br><br>Script tags are not permitted.
                <br>You also have to enable Welcome Message in the Home Page settings for this area to be visible.`;
                div.append(warning);
                
                const textarea = document.createElement("textarea");

                textarea.addEventListener("input", (e) =>{

                    this.changePageSetting(s.id, e.target.value);  
                });

                textarea.innerHTML = s.setting_value;

                div.append(textarea);
                form.append(div);
            }
        }

        form.append(UIBr(), UIBr(), this.createSaveButton());
        this.renderUnsavedChanges();
        this.wrapper.append(form);
    }


    renderDateTimeSettings(){


        const settings = this.pageSettings.filter((obj) =>{
            return obj.category === "Date & Time";
        });

        UIHeader(this.wrapper, "Date And Time Settings");

        const form = UIDiv("form");


        for(let i = 0; i < settings.length; i++){

            const s = settings[i];

            const row = UIDiv("form-row");
            row.append(UILabel(s.setting_name));

            if(s.setting_type === "timeZone"){

                new UITimeZoneSelect(row, s.setting_value, (e) =>{
                    this.changePageSetting(s.id, e);  
                });
            }

            form.append(row);
        }

        form.append(this.createSaveButton(false));

        this.wrapper.append(form);
    }


    async restorePageSettings(pageName, settingsType){

        try{

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "restore-page-settings", "page": pageName, "type": settingsType})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            new UINotification("pass", "Changes Saved", `Settings restored for page: ${pageName}`);

            await this.loadData();

        }catch(err){
            console.trace(err);

            new UINotification("error", "Failed To Restore Page Layout", err.toString());
        }
    }


    async restoreAllPageComponents(){

        try{

            if(this.bRestoreAllCompInProgress){

                new UINotification("error", "Please Wait...", "Action is already in progress.");
                return;
            }

            this.bRestoreAllCompInProgress = true;

            const req = await fetch("/admin", {
                "headers": {
                    "Content-type": "application/json",
                },
                "method": "POST",
                "body": JSON.stringify({"mode": "restore-all-page-components"})
            });

            const res = await req.json();
            if(res.error !== undefined) throw new Error(res.error);

            new UINotification("pass", "Changes Saved", "Restored All Page Component Settings");
            await this.loadData();

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Restore All Page Component Settings", err.toString());
        }finally{

            this.bRestoreAllCompInProgress = false;
        }
    }

    async restoreAllPageLayouts(){

        try{

            if(this.bRestoreAllLayoutsInProgress){

                new UINotification("error", "Please Wait...", "Action is already in progress.");
                return;
            }

            this.bRestoreAllLayoutsInProgress = true;

            const req = await fetch("/admin", {
                "headers": {
                    "Content-type": "application/json",
                },
                "method": "POST",
                "body": JSON.stringify({"mode": "restore-all-page-layouts"})
            });

            const res = await req.json();
            if(res.error !== undefined) throw new Error(res.error);

            new UINotification("pass", "Changes Saved", "Restored All Page Layout Settings");
            await this.loadData();

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Restore All Page Layout Settings", err.toString());
        }finally{

            this.bRestoreAllLayoutsInProgress = false;
        }
    }

    async restoreAllPageSettings(){

        try{

            if(this.bRestoreAllPageSettingsInProgress){

                new UINotification("error", "Please Wait...", "Action is already in progress.");
                return;
            }

            this.bRestoreAllPageSettingsInProgress = true;

            const req = await fetch("/admin", {
                "headers": {
                    "Content-type": "application/json",
                },
                "method": "POST",
                "body": JSON.stringify({"mode": "restore-all-page-settings"})
            });

            const res = await req.json();
            if(res.error !== undefined) throw new Error(res.error);

            new UINotification("pass", "Changes Saved", "Restored All Page Layout Settings, and Component settings.");
            await this.loadData();

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Restore All Page Settings", err.toString());
        }finally{

            this.bRestoreAllPageSettingsInProgress = false;
        }
    }

    renderRestoreAllPageSettings(){

        

        const allWrapper = UIDiv("form");
        new UIInfo(allWrapper, [`Restore all the page layouts and component settings.`]);
        const buttonAll = UIButton("Restore All Page Settings","submit-button");

        buttonAll.addEventListener("click", () =>{

            this.restoreAllPageSettings();
        })
        allWrapper.append(buttonAll);

        this.wrapper.append(allWrapper)//, layoutWrapper);

        UIHeader(this.wrapper, `Restore All Page Layouts`);
        const layoutWrapper = UIDiv("form");
        const buttonLayout = UIButton("Restore All Page Layouts","submit-button");

        buttonLayout.addEventListener("click", () =>{

            this.restoreAllPageLayouts();
        });

        new UIInfo(layoutWrapper, [
            `Restore all page layouts without changing component settings.`
        ]);
        layoutWrapper.append(buttonLayout);
        this.wrapper.append(layoutWrapper);

        const buttonComp = UIButton("Restore All Page Component Settings","submit-button");

        buttonComp.addEventListener("click", () =>{

            this.restoreAllPageComponents();
        });

        UIHeader(this.wrapper, `Restore All Page Component Settings`);
        const compWrapper = UIDiv("form");

        new UIInfo(compWrapper, [
            `Restore all page component settings without changing the page layout.`
        ]);
        compWrapper.append(buttonComp);

        this.wrapper.append(compWrapper);
    }

    renderRestorePageSettings(){



        UIHeader(this.wrapper, "Restore Default Page Settings");

        new UIInfo(this.wrapper, [UIUnorderedList([
            "Restore page settings back to their defaults.",
            "Restore Page Layout will restore the order of the page components.",
            "Restore Page Components will restore the components back to their defaults, this includes per page, display type, max time frames..."
        ])]);

        UIHeader(this.wrapper, "Restore All Page Settings");

        this.renderRestoreAllPageSettings();

        UIHeader(this.wrapper, "Restore Individual Pages");

        const tableOptions = {
            "className": "t-width-1",
            "bNoSort": true,
            "headers": [
                {"display": "Page"},
                {"display": "Page Layout"},
                {"display": "Page Components Settings"},
                {"display": "Restore Both"},
            ]
        };

        const rows = this.pages.map((p) =>{

            this.layoutButton = UIButton("Restore Defaults", "small-button");

            this.layoutButton.addEventListener("click", async () =>{

                await this.restorePageSettings(p, "layout");
            });

            const layoutTd = UITableCell({"content": [
                this.layoutButton
            ]});

            this.compButton = UIButton("Restore Defaults", "small-button");

            this.compButton.addEventListener("click", async () =>{
                await this.restorePageSettings(p, "components");
            });

            const compTd = UITableCell({"content": [this.compButton]});

            this.bothButton = UIButton("Restore Defaults", "small-button");

            this.bothButton.addEventListener("click", async () =>{
                await this.restorePageSettings(p, "both");
            });

            const bothTd = UITableCell({"content": [this.bothButton]});

            return [
                {"display": p, "className": "text-left"},
                {"display": layoutTd, "bSkipTD": true},
                {"display": compTd, "bSkipTD": true},
                {"display": bothTd, "bSkipTD": true},
            ];
        });




        new TESTUITable(this.wrapper, tableOptions, rows);
    }
    
    render(){

        this.wrapper.innerHTML = ``;

        if(this.mode === "page-settings"){

            return this.renderPageSettings();

        }else if(this.mode === "social-settings" || this.mode === "branding-settings"){

            return this.renderSettings(this.mode);

        }else if(this.mode === "welcome-message-settings"){

            return this.renderWelcomeMessageSettings();

        }else if(this.mode === "date-time-settings"){

            return this.renderDateTimeSettings();

        }else if(this.mode === "restore-page-settings"){

            this.renderRestorePageSettings()
        }
        
    }
}


class AdminRankingManager{

    constructor(parent){

        this.parent = document.querySelector(parent);
        this.wrapper = UIDiv();

        this.bRecalculatingInProgress = false;

        this.mode = "recalculate";
        this.settingCat = "general";

        this.settings = [];
        this.savedSettings = [];

        UIHeader(this.wrapper, "Rankings Manager");

        this.createTabs();

        this.content = UIDiv();
        this.wrapper.append(this.content);

        this.parent.append(this.wrapper);

        this.loadData();
    }

    createTabs(){

        const options = [
            {"value": "settings", "display": "Ranking Values"},
            {"value": "recalculate", "display": "Recalculate Rankings"},
        ];

        this.tabs = new UITabs(this.wrapper, options, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{
            
            this.mode = e.detail.newTab;
            this.render();
        });
    }

    async loadData(){

        try{

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "load-ranking-settings"})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            this.settings = res.settings;
            this.savedSettings = JSON.parse(JSON.stringify(this.settings));

            this.render();

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Load Rankings Data", err.toString());
        }
    }

    getSettingsByIds(ids){

        if(ids.length === 0) return [];

        const found = [];

        for(let i = 0; i < this.settings.length; i++){

            const s = this.settings[i];

            if(ids.indexOf(s.id) !== -1) found.push({...s});
        }

        found.sort((a, b) =>{

            a = a.display_name.toLowerCase();
            b = b.display_name.toLowerCase();

            if(a < b){
                return -1;
            }else if(a > b){
                return 1;
            }

            return 0;
        });

        return found;
    }

    updateSavedSettings(passed){

        for(let i = 0; i < this.savedSettings.length; i++){

            if(passed.indexOf(this.savedSettings[i].id) === -1) continue;

            this.savedSettings[i].points = this.settings[i].points;

        }

        this.renderUnsavedChanges();
    }

    async saveChanges(){

        try{

            if(this.bRecalculatingInProgress){
                alert(`You can not adjust values while recalculating is in progress`);
                return;
            }

            const changes = this.getUnsavedChanges();

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "save-ranking-changes", changes})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            if(res.fails.length > 0){

                const failedSettings = this.getSettingsByIds(res.fails);

                let failedElem = UIDiv("");

                for(let i = 0; i < failedSettings.length; i++){
                    const f = failedSettings[i];
                    failedElem.append(UIB(f.category), " -> ", UIB(f.display_name), " change failed to save.", UIBr());
                }

                new UINotification("error", "Failed To Save All Changes", failedElem);

            }else{

                new UINotification( "pass", "All Changes Saved", "All changes were successfully saved.");
            }

            this.updateSavedSettings(res.passed);

        }catch(err){

            console.trace(err);
            new UINotification("error", "Failed To Save Changes", err.toString());

        }
    }

    getUniqueCategories(){

        const found = new Set();

        for(let i = 0; i < this.settings.length; i++){

            const s = this.settings[i];

            found.add(s.category);
        }

        return [...found].sort((a, b) =>{
            a = a.toLowerCase();
            b = b.toLowerCase();

            if(a < b){
                return -1
            }else if(a > b){
                return 1;
            }

            return 0;
        });
    }

    updateSetting(id, newValue){

        for(let i = 0; i < this.settings.length; i++){

            const s = this.settings[i];
            if(s.id !== id) continue;
            s.points = newValue;
            this.renderUnsavedChanges();
            return;
        }
    }

    getUnsavedChanges(){

        const changes = [];

        for(let i = 0; i < this.settings.length; i++){

            const currentValue = this.settings[i].points;
            const oldValue = this.savedSettings[i].points;

            if(currentValue != oldValue){
                changes.push({"id": this.settings[i].id, "value": currentValue});
            }
        }

        return changes;
    }

    renderUnsavedChanges(){

        const changes = this.getUnsavedChanges();
        this.unsavedChanges.innerHTML = "";

        if(changes.length === 0){
            this.unsavedChanges.className = "hidden";
            this.saveButton.className = "hidden";
            return;
        }

        this.unsavedChanges.className = "warning";
        this.saveButton.className = "submit-button";
        this.unsavedChanges.append(`You have ${changes.length} unsaved ${plural(changes.length, "change")}`);
    }

    renderSettings(){

        this.content.innerHTML = ``;

        UIHeader(this.content, "Ranking Values");

        this.unsavedChanges = new UIDiv("warning");
        this.unsavedChanges.className = "hidden";
        this.content.append(this.unsavedChanges);

        const form = UIDiv("form");

        const list = UIUnorderedList([
            `Adjust how many points a player gets for each event and adjust time penalties.`,
            `For time penalties every 0.01 is 1% of the original score, 
            a value of 1 will keep the players score the same, setting it to 0.1 will reduce the players score by 90%`,
            `You must recalculate rankings for the changes to take effect.`]);

     

        new UIInfo(form, [list]);

        const cats = this.getUniqueCategories();

        const selectRow = UIDiv("form-row");
        selectRow.append(UILabel("Category"));

        const options = cats.map((c) =>{
            return {"value": c, "display": c.toUpperCase()};
        });

        new UISelect(selectRow, options, this.settingCat, (newValue) =>{
            this.settingCat = newValue;
            this.render();
        });

        form.append(selectRow);

        form.append(UIBr());

        for(let i = 0; i < this.settings.length; i++){

            const s = this.settings[i];

            if(s.category !== this.settingCat) continue;

            form.append(UIFormInputRow(s.display_name, `setting_${i}`, "number", s.points, `${s.display_name}...`, (newValue) =>{
                this.updateSetting(s.id, newValue);
            }));
        }

        this.saveButton = document.createElement("input");
        this.saveButton.type = "button";
        this.saveButton.value = "Save Changes";
        this.saveButton.className = "hidden";

        this.saveButton.addEventListener("click", () =>{
            this.saveChanges();
        });

        form.append(this.saveButton);

        this.renderUnsavedChanges();

        this.content.append(form);
    }


    async recalculateAllRankings(){

        try{

            if(this.bRecalculatingInProgress){
                alert(`Recalculating is already in progress please wait.`);
                return;
            }

            this.bRecalculatingInProgress = true;

            const req = await fetch("/admin/", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "recalculate-all-rankings"})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            new UINotification("pass", "Rankings Recalculated", res.message);
            
        }catch(err){
            
            console.trace(err);

            new UINotification( "error", "Failed To Recalculate Rankings", err.toString())

        }finally{

            this.bRecalculatingInProgress = false;
        }
    }

    renderRecalculateRankings(){

        this.content.innerHTML = ``;

        UIHeader(this.content, "Recalculate Rankings");
        

        new UIInfo(this.content, [
            `Recalculate all Map and Gametype Rankings, you may want to do this after adjusting ranking values to apply the changes.`
        ]);


        const form = UIDiv("form");

        this.recalculateButton = document.createElement("button");
        this.recalculateButton.innerHTML = "Recalculate All Rankings";
        this.recalculateButton.className = "submit-button";
        if(this.bRecalculatingInProgress) this.recalculateButton.className = "hidden";

        this.recalculateButton.addEventListener("click", () =>{

            this.recalculateAllRankings();
        });

        form.append(this.recalculateButton);

        this.content.append(form);
    }

    render(){

        this.content.innerHTML = ``;

        if(this.mode === "settings"){

            return this.renderSettings();

        }else if(this.mode === "recalculate"){
            return this.renderRecalculateRankings();
        }
    }
}


class AdminClearDatabase{

    constructor(parent){

        this.parent = document.querySelector(parent);

        this.wrapper = UIDiv();

        this.parent.append(this.wrapper);

        this.bDeleteInProgress = false;

        this.render();
    }

    async clearTables(){

        try{

            if(this.bDeleteInProgress){
                throw new Error(`Already clearing database tables.`);
            }

            this.bDeleteInProgress = true;
            
            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "clear-database-tables"})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            new UINotification( "pass", "Database Tables Cleared", "All Player and Match data has been deleted.");

        }catch(err){

            console.trace(err);
            new UINotification("error", "Failed To Clear Database Tables", err.toString());

        }finally{

            this.bDeleteInProgress = false;
        }
    }

    render(){

        this.wrapper.innerHTML = ``;
        UIHeader(this.wrapper, "Clear Database Tables");
    
        new UIInfo(this.wrapper, [`Delete all match and player data, site settings and data are not affected.`]);


        const form = UIDiv("form");
        form.className = "form";

        const clearButton = document.createElement("button");
        clearButton.innerHTML = `Clear Database Tables`;
        clearButton.className = "submit-button";
        clearButton.style.cssText = "background-color:var(--team-color-red);";

        clearButton.addEventListener("click", () =>{

            if(window.confirm("Are you sure you want to delete all player and match data? This action can not be undone.")){
                this.clearTables();
            }
        });

        form.append(clearButton);
        this.wrapper.append(form);
    }
}


class AdminCTFLeagueManager{

    constructor(parent){

        this.parent = document.querySelector(parent);

        this.mode = "recalculate";
        this.settings = [];
        this.savedSettings = [];
        this.bActionInProgress = false;

        this.wrapper = UIDiv();
        this.content = UIDiv();

        UIHeader(this.wrapper, "CTF League Manager");
        this.createTabs();

        this.unsavedChanges = UIDiv("hidden");

        this.wrapper.append(this.unsavedChanges, this.content);
        this.parent.append(this.wrapper);
        
        this.render();
        this.loadSettings();
    }

    async loadSettings(){

        try{

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "load-ctf-league-settings"})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            this.settings = res.settings;
            this.savedSettings = JSON.parse(JSON.stringify(this.settings));

            console.log(this.settings);
            this.render();

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Load Settings", err.toString());
        }
    }

    async saveChanges(){

        try{

            if(this.bActionInProgress){
                throw new Error(`Previous save is still processing, please wait.`);
            }

            const changes = this.getUnsavedChanges();

            if(changes.length === 0) return;

            this.bActionInProgress = true;

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "save-ctf-league-settings", changes})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            this.savedSettings = JSON.parse(JSON.stringify(this.settings));

            new UINotification("pass", "Changes Saved", "CTF League settings have been updated.");
            this.render();

        }catch(err){
            console.trace(err);
            new UINotification( "error", "Failed To Save Changes", err.toString());
        }finally{

            this.bActionInProgress = false;
        }
    }

    createTabs(){

        const options = [
            {"value": "recalculate", "display": "Recalculate Tables"},
            {"value": "settings", "display": "League Settings"},

        ];

        this.tabs = new UITabs(this.wrapper, options, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{
            this.mode = e.detail.newTab;
            this.render();
        });
    }


    createInfoElem(){

        const content = [];

        if(this.mode === "recalculate"){

            content.push(`Recalculate existing CTF league tables`);
        }else{

            content.push(`Change the settings for all CTF league tables.`);
        }

        if(this.mode !== "recalculate"){
            content.push(UIBr(),UIBr(), `Whole League Refreshes refer to automatic recalculating of every CTF League table, 
            the importer will carry out this process every 24 hours since the previous whole league refresh.`);

        }

        new UIInfo(this.content, content)

    }


    updateSetting(id, value){

        for(let i = 0; i < this.settings.length; i++){

            const s = this.settings[i];

            if(s.id != id) continue;
            s.value = value.toString();
            break;
        }

        const unsaved = this.getUnsavedChanges();

        if(unsaved.length > 0){

            this.unsavedChanges.className = "warning";
            this.unsavedChanges.innerHTML = `You have ${unsaved.length} unsaved changes.`;

            this.saveButton.className = "submit-button";

        }else{
            this.unsavedChanges.className = "hidden";
            this.saveButton.className = "hidden";
        }
    }

    getUnsavedChanges(){

        const found = [];

        for(let i = 0; i < this.settings.length; i++){

            const newSetting = this.settings[i];
            const oldSettings = this.savedSettings[i];

            if(newSetting.value.toString() !== oldSettings.value.toString()){

                found.push({"id": newSetting.id, "value": newSetting.value});
            }
        }

        return found;
    }

    async recalculateAllTables(){

        try{

            if(this.bActionInProgress){
                new UINotification( "warning", "Please Wait", `A previous action is still being processed.`);
                return;
            }

            this.bActionInProgress = true;

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "recalculate-ctf-league-tables"})
            });

            const res = await req.json();

            console.log(res);

            if(res.error !== undefined) throw new Error(res.error);

            new UINotification("pass", "Success", `CTF league tables recalculated successfully.`);

            this.bActionInProgress = false;
            await this.loadSettings();

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Recalculate CTF League Tables", err.toString());
        }
    }

    renderRecalculate(){

        const form = UIDiv("form");

        const button = UIButton("Recalculate All Tables", "submit-button");

        button.addEventListener("click", () =>{
            this.recalculateAllTables();
        });

        form.append(button);

        this.content.append(form);
    }

    render(){

        this.content.innerHTML = ``;

        this.createInfoElem();

        if(this.mode === "recalculate"){
            this.renderRecalculate()
            return;
        }

        const form = UIDiv("form");

        for(let i = 0; i < this.settings.length; i++){

            const s = this.settings[i];


            const row = new UIDiv("form-row");

            row.append(UILabel(s.name));

            if(s.type === "datetime"){

                const elem = UIDiv("form-read-only");
                elem.append(toDateString(s.value, TIME_ZONE, true));
                row.append(elem);
                
            }else if(s.type === "bool"){

                const elem = new UITrueFalse(s.value === "true", `setting_${i}`, false, (newValue) =>{
                    this.updateSetting(s.id, newValue);
                });

                row.append(elem.wrapper);

            }else if(s.type === "integer"){

                row.append(UIInput("number", `setting_${i}`, s.value, s.name, (newValue) =>{
                    this.updateSetting(s.id, newValue);
                }));
            }   

            form.append(row);
        }


        this.saveButton = document.createElement("button");
        this.saveButton.innerHTML = "Save Changes";
        this.saveButton.className = `submit-button ${(this.getUnsavedChanges().length === 0) ? "hidden" : ""}`;

        this.saveButton.addEventListener("click", () =>{
            this.saveChanges();
        });
        form.append(this.saveButton);

        this.content.append(form);
    }
}

class AdminMatchesManager{

    constructor(parent){

        this.parent = document.querySelector(parent);

        this.servers = [];
        this.selectedServer = "0";
        this.gametypes = [];
        this.selectedGametype = "0";
        this.maps = [];
        this.selectedMap = "0";
        this.perPage = 25;
        this.page = 1;

        this.deletePending = [];
        this.bDeleteInProgress = false;
        this.bDeleteDuplicatesInProgress = false;

        this.selectedTab = "duplicate-matches";

        this.data = [];
        this.totalMatches = 0;

        UIHeader(this.parent, "Matches Manager", "matches");

        this.createTabs();

        this.init();
    }

    createTabs(){

        const options = [
            {"value": "match-list", "display": "Match List"},
            {"value": "duplicate-matches", "display": "Duplicate Matches"}
        ];

        this.tabs = new UITabs(this.parent, options, this.selectedTab);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{
            this.selectedTab = e.detail.newTab;
            this.pagination.updateResults(1, 0, this.perPage);
            this.loadData();
        });
    }

    async init(){
        
        this.wrapper = UIDiv("form");

        this.parent.append(this.wrapper);

        this.searchForm = UIDiv("form");

        this.wrapper.append(this.searchForm);

        await this.loadNames();

        const serverOptions = this.servers.map((s) =>{
            return {"value": s.id, "display": s.name};
        });

        const serverRow = UIDiv("form-row");
        serverRow.append(UILabel("Server"));

        this.serverSelect = new UISelect(
            serverRow, 
            serverOptions, 
            this.selectedServer, 
            (newValue) =>{
                this.selectedServer = newValue;
                this.loadData();
            } 
        );

        const gametypeOptions = this.gametypes.map((g) =>{
            return {"value": g.id, "display": g.name};
        });

        const gametypeRow = UIDiv("form-row");
        gametypeRow.append(UILabel("Gametype"));

        this.gametypeSelect = new UISelect(
            gametypeRow, 
            gametypeOptions, 
            this.selectedGametype, 
            (newValue) =>{
                this.selectedGametype = newValue;
                this.loadData();
            } 
        );


        const mapOptions = this.maps.map((m) =>{
            return {"value": m.id, "display": m.name};
        });

        const mapRow = UIDiv("form-row");

        mapRow.append(UILabel("Map"));

        this.mapSelect = new UISelect(
            mapRow, 
            mapOptions, 
            this.selectedMap, 
            (newValue) =>{
                this.selectedMap = newValue;
                this.loadData();
            } 
        );


        this.searchForm.append(serverRow, gametypeRow, mapRow);

        this.content = UIDiv();
        this.content.innerHTML = ``;
        this.parent.append(this.content);

        this.pagination = new UIPagination(this.parent, (newPage) =>{

            this.page = newPage;
            this.loadData();

        }, this.totalMatches, this.perPage, this.page);

        await this.loadData();
    }

    async loadNames(){

        try{


            const req = await fetch(`/admin`, {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "get-all-matches-names"})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            this.servers = res.servers;
            this.gametypes = res.gametypes;
            this.maps = res.maps;

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Load Names", err.toString());
        }
    }

    getJSONBody(){

        const body = {}

        if(this.selectedTab === "match-list"){
            body.mode = "search-matches";
            body.server = this.selectedServer;
            body.gametype = this.selectedGametype;
            body.map = this.selectedMap;
            body.page = this.page;
            body.perPage = this.perPage;

        }else if(this.selectedTab === "duplicate-matches"){
            body.mode = "get-duplicate-matches";
        }

        return body;
    }


    parseResponse(res){

        if(res.error !== undefined) throw new Error(res.error);

        if(this.selectedTab === "match-list"){

            this.data = res.data;
            this.totalMatches = res.total;
            this.pagination.updateResults(this.page, res.total, this.perPage);

        }else if(this.selectedTab === "duplicate-matches"){

            this.data = res.matches;
            this.totalMatches = 0;
        }

    }

    async loadData(){

        try{

            const req = await fetch(`/admin`, {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify(this.getJSONBody())
            });

            const res = await req.json();

            this.parseResponse(res);
    
            this.render();

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Load Data", err.toString());
        }
    }

    async deleteMatch(id, rowElem){

        let bFailed = false;

        try{

            this.bDeleteInProgress = true;

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "delete-match", "id": id})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

        }catch(err){

            bFailed = true;
            console.trace(err);
            new UINotification("error", "Failed To Delete Match", err.toString());

        }finally{

            this.bDeleteInProgress = false;

            if(!bFailed){
                rowElem.remove();
                this.totalMatches--;
                this.pagination.updateResults(this.page, this.totalMatches, this.perPage);
            }else{
                rowElem.style.cssText = "background-color:var(--team-color-red)";
                const actionElem = document.querySelector(`#match-action-${id}`);
                actionElem.innerHTML = `Error`;
            }
            
            if(this.deletePending.length === 0) return;
            const nextId = this.deletePending[0];

            const nextRow = document.querySelector(`#match-row-${nextId}`);
            this.deletePending.splice(0, 1);
            await this.deleteMatch(nextId, nextRow);
        }
    }

    addToDelete(id){

        const rowElem = document.querySelector(`#match-row-${id}`);
        rowElem.style.cssText = "background-color:var(--team-color-yellow);";

        if(this.deletePending.indexOf(id) !== -1){

            new UINotification(
                "warning", 
                `Please Wait`, 
                `The match is already queued for deletion please wait.`
            );
            return;
        }

        if(!this.bDeleteInProgress){
            this.deleteMatch(id, rowElem);
        }else{
            this.deletePending.push(id);
        }
    }

    renderMatchList(){


        new UIInfo(this.content, [`Clicking a link opens the match in a new tab`]);

        const rows = [];

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            const url = `/match/${d.id}`;
            const urlTarget = `_blank`;

            const row = {"id": `match-row-${d.id}`, "columns": [
                {"content": d.date, "parse": ["date"], "className": "date", url, urlTarget},
                {"content": d.server_name, url, urlTarget, "className": "tiny-font" },
                {"content": d.gametype_name, url, urlTarget, "className": "tiny-font"},
                {"content": d.map_name, url, urlTarget, "className": "tiny-font"},
                {"content": d.players, url, urlTarget},
                {"content": d.playtime, "parse": ["playtime"], "className": "playtime", url, urlTarget}
            ]};

            const deleteButton = document.createElement("button");
            deleteButton.innerHTML = "Delete Match";
            deleteButton.className = "delete-button";

            deleteButton.addEventListener("click", () =>{
                const elem = document.querySelector(`#match-action-${d.id}`);
                //put loading thing here
                elem.innerHTML = ``;
                elem.append(UILoading("test"));
                this.addToDelete(d.id);
            });

            const actionTd = {"content": deleteButton, "id": `match-action-${d.id}`};
            row.columns.push(actionTd);
            rows.push(row);
        }

        const table = new UITable(this.content, {
            "headers": ["Date", "Server", "Gametype", "Map", "Players", "Playtime", "Delete"],
            "width": 1
        }, rows);

    }

    
    async deleteAllDuplicates(){

        if(this.bDeleteDuplicatesInProgress){
            new UINotification("error", "Failed To Delete Duplicates", `Already Processing`);
            return;
        }

        try{

            
            this.bDeleteDuplicatesInProgress = true;
            this.deleteAllDupButton.className = "hidden";

            this.deleteDupInfo.append(UILoading());

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "delete-all-match-duplicates"})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            new UINotification("pass", "Duplicates Deleted", "Duplicate matches have successfully been deleted.");
            await this.loadData();

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Delete Duplicates", err.toString());
        }finally{

            this.bDeleteDuplicatesInProgress = false;
            this.deleteAllDupButton.className = "delete-button";
        }
    }

    renderDuplicates(){

    
        const deleteDupInfo = [
            `Delete all duplicate matches.`,
            `Remove all duplicate matches leaving only their most recent import of each match.`,
            `This action also recalculates player totals, gametype totals, map totals, and player rankings.`
        ];

        const tRows = [];

        for(let i = 0; i < this.data.length; i++){

            const d = this.data[i];

            const url = `/match/${d.latest_id}`;
            const urlTarget = "_blank";
            
            tRows.push([
                {"content": d.latest_date, "parse": ["date"], "className": "date", url, urlTarget},
                {"content": d.server_name, "className": "tiny-font", url, urlTarget},
                {"content": d.gametype_name, "className": "tiny-font", url, urlTarget},
                {"content": d.map_name, "className": "tiny-font", url, urlTarget},
                {"content": d.total_matches - 1, url, urlTarget}
            ]);

        }

        if(this.data.length === 0){

            tRows.push([{"content": "None Found", "colSpan": 5}]);
        }


        this.deleteAllDupButton = document.createElement("button");
        this.deleteAllDupButton.innerHTML = `Delete All Duplicate Matches`;
        this.deleteAllDupButton.className = "delete-button";

        this.deleteAllDupButton.addEventListener("click", () =>{
            this.deleteAllDuplicates();
        });

        this.deleteDupInfo = new UIInfo(this.content, [UIUnorderedList(deleteDupInfo), UIBr(), this.deleteAllDupButton])

         const table = new UITable(this.content, {
            "headers": ["Date", "Server", "Gametype", "Map", "Total Duplicates"],
            "width": 1
            },
            tRows
        );

    }

    render(){

        this.content.innerHTML = ``;

        if(this.selectedTab === "match-list"){
            this.searchForm.className = "margin-bottom-1";
            this.renderMatchList();
            return;
        }

        this.searchForm.className = "hidden";
        
        if(this.selectedTab === "duplicate-matches"){
            this.renderDuplicates();
            return;
        }
    }
}


class AdminServersManager{

    constructor(parent){

        this.parent = document.querySelector(parent);

        
        this.header = UIHeader(this.parent, "Servers Manager", "servers");

        this.mode = "list";

        this.createTabs();

        this.wrapper = UIDiv();
        this.parent.append(this.wrapper);

        this.servers = [];

        this.oldSelectedServer = 0;
        this.newSelectedServer = 0;
        this.currentRenameNameSelected = 0;
        this.currentNewName = "";

        this.bMergeInProgress = false;

        this.loadData();
    }

    createTabs(){

        const options = [
            {"display": "Basic Info", "value": "list"},
            {"display": "Merge Servers", "value": "merge"},
            {"display": "Rename Servers", "value": "rename"},
        ];
        this.tabs = new UITabs(this.parent, options, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{
            this.mode = e.detail.newTab;
            this.render();
        })
    }


    async loadData(){

        try{

            const req = await fetch("/admin/", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "load-servers"})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);
            this.servers = res.servers;
            
        }catch(err){
            console.trace(err);
            new UINotification( "error", "Failed To Load Data", err.toString());
        }finally{
            this.render();
        }
    }


    renderList(){
        
        UIHeader(this.wrapper, "Server List");

        const tableOptions = {
            "className": "t-width-1",
            "headers": ["Name","First Match","Last Match", "Playtime", "Total Matches"].map((h) =>{
                return {"display": h}
            })
        };

        const data = [];

        for(let i = 0; i < this.servers.length; i++){

            const s = this.servers[i];

            data.push([
                {"value": s.name.toLowerCase(), "display": s.name, "className": "text-left"}, 
                {"value": s.first_match, "display": toDateString(s.first_match, TIME_ZONE, true),  "className": "date"}, 
                {"value": s.last_match, "display": toDateString(s.last_match, TIME_ZONE, true),  "className": "date"}, 
                {"value": s.playtime, "display": toPlaytime(s.playtime), "className": "playtime"}, 
                {"value":s.matches}
            ]);
        }

        this.table = new TESTUITable(this.wrapper, tableOptions, data);

    }


    checkMergeValid(){

        const oldServer = parseInt(this.oldSelectedServer);
        const newServer = parseInt(this.newSelectedServer);
        if(oldServer === 0 || newServer === 0) return false;

        return oldServer !== newServer;
    }

    updateMerge(){

        const bValid = this.checkMergeValid();

        this.mergeSubmitWrapper.innerHTML = ``;

        if(!bValid){

            const elems = [];

            this.mergeSubmitButton.className = "hidden";

            if(this.newSelectedServer === this.oldSelectedServer){
                elems.push("You can not merge a server into itself.");
            }

            if(this.newSelectedServer == 0 || this.oldSelectedServer == 0){
                this.mergeSubmitWrapper.className = "hidden";
                return;
            }

            this.mergeSubmitWrapper.className = "error";
            this.mergeSubmitWrapper.append(elems);

            return;

        }
        
        this.mergeSubmitButton.className = "submit-button";
        this.mergeSubmitWrapper.className = "hidden";
        
    }

    async mergeServers(){

        try{

            if(this.bMergeInProgress) return;

            this.bMergeInProgress = true;
            this.mergeSubmitButton.className = "hidden";

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({
                    "mode": "merge-servers", 
                    "oldServer": this.oldSelectedServer, 
                    "newServer": this.newSelectedServer
                })
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            new UINotification("pass", "Merged Servers Successfully", `Total matches updated ${res.rowsChanged}`);

            this.oldSelectedServer = 0;
            await this.loadData();
           

        }catch(err){
            console.trace(err);
            new UINotification( "error", "Failed To Merge Servers", err.toString());
        }finally{

            this.bMergeInProgress = false;

        }
    }

    getServerSelectOptions(){

        const data = this.servers.map((s) =>{
            return {"display": s.name, "value": s.id};
        }); 

        data.unshift({"value": 0, "display": "Please Select A Server"});

        return data;
    }

    renderMerge(){

        UIHeader(this.wrapper, "Merge Servers");


        const infoElems = UIUnorderedList([
            "Merge one server into another.",
            "You may want to do this if one of your Unreal Tournament servers has had a name change.",
            "Updates matches played on Old Server id to use the New Server id, deleting Old Server from the server list."
        ]);

        new UIInfo(this.wrapper, [infoElems]);
        
        const form = UIDiv("form");

        const serverOptions = this.getServerSelectOptions();

        const oldRow = UIDiv("form-row");

        oldRow.append(UILabel("Old Server"));
        
        new UISelect(oldRow, serverOptions, this.oldSelectedServer, (e) =>{
            this.oldSelectedServer = e;
            this.updateMerge();
        });

        form.append(oldRow);

        const newRow = UIDiv("form-row");

        newRow.append(UILabel("New Server"));
        
        new UISelect(newRow, serverOptions, this.newSelectedServer, (e) =>{
            this.newSelectedServer = e;
            this.updateMerge();
        });

        form.append(newRow);

        this.mergeSubmitWrapper = UIDiv();
        this.mergeSubmitWrapper.className = "hidden";

        this.mergeSubmitButton = document.createElement("button");
        this.mergeSubmitButton.className = "submit-button hidden";
        this.mergeSubmitButton.innerHTML = `Merge Servers`;

        this.mergeSubmitButton.addEventListener("click", (e) =>{
            this.mergeServers();
        });

        form.append(this.mergeSubmitButton, this.mergeSubmitWrapper);

        this.wrapper.append(form);
    }

    getServerById(target){

        target = parseInt(target);

        for(let i = 0; i < this.servers.length; i++){

            const s = this.servers[i];
            const id = parseInt(s.id);

            if(id === target) return s.name;
        }

        return "";
    }


    //dont want 2 servers with same name
    bRenameValid(){

        const newName = this.currentNewName.toLowerCase();

        if(newName === "") return false;

        for(let i = 0; i < this.servers.length; i++){

            const s = this.servers[i];

            const currentName = s.name.toLowerCase();
            if(currentName === newName && this.currentRenameNameSelected !== s.id) return false;
        }
        

        return true;
    }

    updateRenameArea(){

        if(!this.bRenameValid()){

            this.renameSubmitError.className = "error";
            this.renameSubmit.className = "hidden";

            let message = `You can not have two servers with the same name.`;

            if(this.currentNewName === ""){
                message = `You can not name a server a blank string.`;
            }

            this.renameSubmitError.innerHTML = message;
        }else{
            this.renameSubmitError.className = "hidden";
            this.renameSubmit.className = "submit-button";
            this.renameSubmitError.innerHTML = "";
        }
    }

    async renameServer(){

        try{

            const req = await fetch("/admin/", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({
                    "mode": "rename-server", 
                    "id": this.currentRenameNameSelected,
                    "newName": this.currentNewName
                })
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);
            new UINotification( "pass", "Success", "Rename completed.");
            this.currentRenameNameSelected = 0;
            this.currentNewName = "";
            this.loadData();

        }catch(err){

            console.trace(err);
            new UINotification("error", "Failed To Rename Server", err.toString());

        }
    }
    renderRename(){

        UIHeader(this.wrapper, "Rename Servers");

        const form = UIDiv("form");

        const serverOptions = this.getServerSelectOptions();

        const currentRow = UIDiv("form-row");

        currentRow.append(UILabel("Current Name"));
        
        new UISelect(currentRow, serverOptions, this.currentRenameNameSelected, (e) =>{

            this.currentRenameNameSelected = parseInt(e);
            const selectedName = this.getServerById(e);
            this.currentNewName = selectedName;
            this.newNameInput.value = selectedName;

            this.updateRenameArea();
            
        });

        form.append(currentRow);

        const newRow = UIDiv("form-row");
        newRow.append(UILabel("New Name"));

        this.newNameInput = UIInput("text", "new-name", this.currentNewName, "New Name", (e) =>{

            this.currentNewName = e;

            this.updateRenameArea();
        });

        newRow.append(this.newNameInput);

        form.append(newRow);


        this.renameSubmitError = UIDiv("hidden");
        this.renameSubmitError.innerHTML = ``;
        form.append(this.renameSubmitError);

        this.renameSubmit = document.createElement("button");
        this.renameSubmit.className = "hidden";
        this.renameSubmit.innerHTML = "Rename Server";

        this.renameSubmit.addEventListener("click", () =>{

            this.renameServer();
        });
        form.append(this.renameSubmit);

        this.wrapper.append(form);

    }

    render(){
        
        this.wrapper.innerHTML = ``;

        if(this.mode === "list"){
            this.renderList();
        }else if(this.mode === "merge"){
            this.renderMerge();
        }else if(this.mode === "rename"){
            this.renderRename();
        }
    }
}



class AdminJSONManager{

    constructor(parent){

        this.parent = document.querySelector(parent);

        this.settings = {};
        this.savedSettings = {};

        UIHeader(this.parent, "JSON API Manager");

        this.warning = UIDiv("hidden");
        this.warning.append("You have unsaved changes.");
        this.wrapper = UIDiv("form");
        
        this.parent.append(this.warning, this.wrapper);
        
        this.bCreatedElems = false;
        this.formElems = [];
       // this.form.append("Enable or disable the JSON API.");

        this.mode = "match";
        this.bSavingInProgress = false;

        this.createTabs();
        
        this.parent.append(this.wrapper);

        this.loadData();

    }

    async loadData(){

        try{

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "load-json-settings"})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            this.settings = res;
         
            this.savedSettings = JSON.parse(JSON.stringify(res));

            this.render();
            
        }catch(err){

            new UINotification("error", "Failed To Load Data", err.toString());
        }
    }

    createTabs(){

        const options = [
            {"display": "Match", "value": "match"}
        ];

        this.tabs = new UITabs(this.parent, options, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{
            this.mode = e.detail.newTab;
            this.render();
        });
    }

    getUnsavedChanges(){

        const changes = [];

        for(let i = 0; i < this.settings.length; i++){

            if(this.settings[i].setting_value !== this.savedSettings[i].setting_value){

                changes.push(this.settings[i]);
            }
        }

        return changes;
    }

    flagUnsavedChanges(){   

        const changes = this.getUnsavedChanges();


        if(changes.length === 0){
            this.warning.className = "hidden";
            this.saveChangesElem.className = "hidden";
            return;
        }
            
        this.warning.className = "warning";
        this.warning.innerHTML = `You have ${changes.length} unsaved changes.`;
        this.saveChangesElem.className = "submit-button";
    }


    async saveChanges(){

        try{

            if(this.bSavingInProgress){
                new UINotification("note", "Please Wait", "Previous changes are still being applied.");
                return;
            }

            this.bSavingInProgress = true;
            
            const changes = this.getUnsavedChanges();

            const toSave = changes.map((c) =>{
                return {"id": c.id, "value": c.setting_value};
            });

     
            const req = await fetch("/admin/", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "save-json-api-settings", "changes": [...toSave]})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);


            await this.loadData();
            this.bSavingInProgress = false;
            this.flagUnsavedChanges();

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Save Changes", err.toString());
        }
    }
    createElems(){

        if(this.bCreatedElems) return;

        for(let i = 0; i < this.settings.length; i++){

            const s = this.settings[i];

            if(this.formElems[s.category] === undefined){
                this.formElems[s.category] = [];
            }

            const row = UIDiv("form-row");
            const label = UILabel(s.setting_name);

            let tInput = null;

            if(s.setting_type === "bool"){

                tInput = new UITrueFalse(this.settings[i].setting_value === "1", s.setting_name, false, (e) =>{
                    this.settings[i].setting_value = (e === true) ? "1" : "0"; 
                    this.flagUnsavedChanges();
                });
            }

            row.append(label, tInput.wrapper);

            this.formElems[s.category].push(row);
            this.wrapper.append(row);
        }

        this.bCreatedElems = true;

        this.saveChangesElem = document.createElement("button");
        this.saveChangesElem.className = "hidden";
        this.saveChangesElem.append("Save Changes");
        
        this.saveChangesElem.addEventListener("click", () =>{
            this.saveChanges();
        });

        this.wrapper.append(this.saveChangesElem);
        
    }

    render(){

        this.createElems();

        const cats = Object.keys(this.formElems);

        for(let i = 0; i < cats.length; i++){

            for(let x = 0; x < this.formElems[cats[i]].length; x++){

                const elem = this.formElems[cats[i]][x];

                if(cats[i] === this.mode){
                    elem.className = "form-row";
                }else{
                    elem.className = "hidden";
                }
            }
        }
    }
}

class AdminSQLiteBackupManager{

    constructor(parent){

        this.parent = document.querySelector(parent);

        this.wrapper = UIDiv();
        this.mode = "tables";

        this.bBackupInProgress = false;
        this.selectedBackup = "";
        this.bRestoreInProgress = false;
        this.selectedTable = "";
        this.bWrapColumnNamesInQuotes = true;
        this.bPrefixTableName = false;
        this.tableAlias = "";

        this.createTabs();

        this.dbStats = null;

        this.content = UIDiv();
        this.wrapper.append(this.content);

        this.parent.append(this.wrapper);

        this.loadData();

    }

    createTabs(){

        const tabOptions = [
            {"display": "Database Stats", "value": "stats"},
            {"display": "Saved Backups", "value": "saved-backups"},
            {"display": "Create Backup", "value": "create-backup"},
            {"display": "Restore From Backup", "value": "restore-from-backup"},
            {"display": "Tables", "value": "tables"},
        ];


        this.tabs = new UITabs(this.wrapper, tabOptions, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{

            if(this.bBackupInProgress || this.bRestoreInProgress){
                this.tabs.setMode(this.mode);
                return;
            }

            this.mode = e.detail.newTab;
            this.render();
        });
    }


    async loadData(){

        try{

            const req = await fetch("/admin/", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "load-sqlite-stats"})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            this.dbStats = res;

            this.render();


        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Load SQLite Stats", err.toString());
        }
    }

    async createBackup(){

        try{

            if(this.bBackupInProgress){
                new UINotification("warning", "Please Wait", "Backup already in progress, please wait.");
                return;
            }

            this.bBackupInProgress = true;

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "create-sqlite-backup"})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            new UINotification("pass", "Backup Created", `Backup created and saved as ./backups/sqlite/${res}.gz`);

            await this.loadData();
            console.log(res);

        }catch(err){

            console.trace(err);
            new UINotification("error", "Failed To Create SQLite Backup", err.toString());

        }finally{

            this.bBackupInProgress = false;
        }
    }

    renderStats(){

        if(this.mode !== "stats") return;

        UIHeader(this.content, "Database Stats");

        new UIInfo(this.content, ["These are the current stats of your SQLite database."]);

        const basicRows = [
            [
                {"value":"File Size", "className": "text-left"},
                {"value": toByteString(this.dbStats.sqliteStats.fileSize)}
            ],
            [
                {"value":"Last Modified", "className": "text-left"},
                {"value": toDateString(new Date(this.dbStats.sqliteStats.modifiedTime).toISOString(), TIME_ZONE), "className": "date"}
            ]
        ];

        new TESTUITable(this.content, {
            "headers":["Property", "Value"].map((h) =>{ return {"display": h}}),
            "className": "table-no-min-width",
            "bNoSort": true
        }, basicRows);


        let totalRows = 0;

        const rows = this.dbStats.sqliteStats.tableStats.map((r) =>{

            totalRows += r.rows;

            return [
                {"value":r.table.toLowerCase(), "display": r.table, "className": "text-left"},
                {"value": r.info.totalColumns},
                {"value": r.rows}
            ]
        });



        new TESTUITable(this.content, {
            "className": "table-no-min-width",
            "headers": ["Table Name", "Total Columns", "Total Rows"].map((r) =>{ return {"display": r}}),
            "footer": [
                {"display": "Totals"},
                {"display": "SUM", "dataType": "int"},
                {"display": "SUM", "dataType": "int"},
            ]
        }, rows);


    }

    renderCreateBackup(){

        if(this.mode !== "create-backup") return;

        UIHeader(this.content, "Create Backup");
        new UIInfo(this.content, ["Create a backup of your database with SQLite's built in backup creation."]);

        const form = UIDiv("form");

        const button = document.createElement("button");
        button.className = "submit-button";
        button.append("Create Backup");
        button.addEventListener("click", () =>{
            this.createBackup();
        });

        form.append(button);

        this.content.append(form);
    }

    renderSavedBackups(){

        if(this.mode !== "saved-backups") return;

        UIHeader(this.content, "Saved Backups");
        
        new UIInfo(this.content, [
            "These are the backups you currently have for your node-utstats-lite install.",
            UIBr(),
            "SQLite backups are located in the website's ",
            UIB("/backups/sqlite/"), ` folder.`
        ]);
        
        const tableOptions = {
            "headers": [
                "File", "Last Modified", "Size"
            ],
        };

        const rows = this.dbStats.backups.map((b) =>{
            return [
                {"content": b.name, "className": "text-left"},
                {"content": new Date(b.stats.mtimeMs),  "className": "date"},
                toByteString(b.stats.size),
            ];
        });

        new UITable(this.content, tableOptions, rows);
    }



    updateSelectedInfo(){
        
        this.selectedInfoElem.innerHTML = "";


        let data = null;

        for(let i = 0; i < this.dbStats.backups.length; i++){

            const b = this.dbStats.backups[i];

            if(b.name !== this.selectedBackup) continue;
            data = b;
            break;
        }

        if(data === null){
            new UIInfo(this.selectedInfoElem, ["You have not selected a backup"]);
            return;
        }

        const elems = [];

        elems.push(
            UIB(data.name), 
            UIBr(), 
            UIBr(),
            `Backup created ${toDateString(new Date(data.stats.birthtimeMs).toISOString(), TIME_ZONE)}`,
            UIBr(),
            `Size ${toByteString(data.stats.size)}(compressed)`
        );

        this.restoreButton = document.createElement("button");
        this.restoreButton.className = "submit-button";
        this.restoreButton.append("Restore Database From Backup");

        this.restoreButton.addEventListener("click", () =>{
            this.restoreFromBackup();
        });

        this.selectedInfoElem.append(this.restoreButton);


        new UIInfo(this.selectedInfoElem, elems);
    }

    async restoreFromBackup(){

        try{

            if(this.bRestoreInProgress){

                return;
            }

            this.bRestoreInProgress = true;
            
            this.restoreButton.className = "hidden";

            if(this.selectedBackup === ""){

                throw new Error("You have not selected a backup");
            }

            const req = await fetch("/admin/", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({
                    "mode": "restore-from-sqlite-backup",
                    "backup": this.selectedBackup
                })
            });

            const res = await req.json();

            if(res.error !== undefined){
                throw new Error(res.error);
            }

            console.log(res);

            new UINotification( "pass", `Restore Complete`, `Restore from backup completed`);

        }catch(err){
            console.trace(err);
            new UINotification( "error", `Failed To Restore From Backup`, err.toString());
        }finally{

            this.bRestoreInProgress = false;
            this.restoreButton.className = "submit-button";
        }
    }
    renderRestoreFromBackup(){

        if(this.mode !== "restore-from-backup") return;

        UIHeader(this.content, "Restore From Backup");

        new UIInfo(this.content, ["Restore the database to a previous backed up state."]);

        const warning = UIDiv("error");
        const warningTitle = UIDiv("error-title");
        warningTitle.append("Warning");

        warning.append(warningTitle);
        warning.append(
            `- Make sure the importer process is turned off before performing this action.`,
            UIBr(),
            `- The site's current database will be swapped with the selected backup, if the current database is locked the process will fail.`,
            UIBr(),
            "- Your current login session may become invalid after restore is complete."

        );
        this.content.append(warning);

        const form = UIDiv("form");

        const row = UIDiv("form-row");

        row.append(UILabel("Selected Backup"));

        const selectOptions = this.dbStats.backups.map((b) =>{
            return {"display": b.name, "value": b.name};
        });

        selectOptions.unshift({"display": "- Please Select A Backup -", "value": ""});

        this.selectedInfoElem = UIDiv("text-center");

        const select = new UISelect(row, selectOptions, "", (e) =>{

            this.selectedBackup = e;

            this.updateSelectedInfo();
        });

        form.append(row);
        this.content.append(form, this.selectedInfoElem);
    }


    getTableStats(target){

        for(let i = 0; i < this.dbStats.sqliteStats.tableStats.length; i++){

            const t = this.dbStats.sqliteStats.tableStats[i];

            if(t.table === target) return t;
        }
        return null;
    }

    updateColumnsOutput(){

        this.columnsOutputElem.innerHTML = ``;
        const stats = this.getTableStats(this.selectedTable);

        const names = stats.info.columns.map((c) => { 

            let name = c.name;

            if(this.bPrefixTableName){
                if(this.tableAlias === ""){
                    name = `${this.selectedTable}.${name}`;
                }else{
                    name = `${this.tableAlias}.${name}`;
                }
            }

            if(this.bWrapColumnNamesInQuotes){
                return `"${name}"`;
            }else{
                return name;
            }
            
        });
        
        this.columnsOutputElem.append(names.toString().replaceAll(",", ", "));
    }

    renderTables(){

        if(this.mode !== "tables") return;

        UIHeader(this.content, "Tables");
        const form = UIDiv("form");

       

        const tableOptions = this.dbStats.sqliteStats.tableStats.map((t) =>{
            return {"display": t.table, "value": t.table};
        });

        if(tableOptions.length > 0 && this.selectedTable === ""){
            this.selectedTable = tableOptions[0].value;
        }

        const selectRow = UIDiv("form-row");
        selectRow.append(UILabel("Selected Table"));

        new UISelect(selectRow, tableOptions, this.selectedTable, (e) =>{
            this.selectedTable = e;
            this.render();
        });

        form.append(selectRow);
        this.content.append(form);

        const stats = this.getTableStats(this.selectedTable);

        if(stats === null){
            new UINotification("error", "Failed To Get Table Stats", "stats is null")
            return;
        }

        new UIInfo(form, [UIUnorderedList([`Total Rows: ${stats.rows}`])]);

        const columnsOptions = {
            "bNoSort": true,
            "headers": [
                "Name", "Type", "Not NULL", "Default Value"
            ].map((h) =>{
                return {"display": h}
            })
        };


        const columnRows = stats.info.columns.map((c) =>{
            return [
                {"display": c.name, "value": c.name.toLowerCase(), "className": "text-left"},
                {"value": c.type},
                {"display": (c.notnull === 1).toString().toUpperCase(), "value": c.notnull},
                {"value": c.dflt_value},
            ]
        });

        

        UIHeader(this.content, "Column List");
        
        this.columnsOutputElem = document.createElement("textarea");
        this.columnsOutputElem.className = "select-all";

        const columnsForm = UIDiv("form");

        const quotesRow = UIDiv("form-row");
        quotesRow.append(UILabel("Wrap Names In Quotes"));

        const quotesTF = new UITrueFalse(this.bWrapColumnNamesInQuotes, "quotes", false, (e) =>{
            this.bWrapColumnNamesInQuotes = e;
            //this.render();
            this.updateColumnsOutput();
        });

        quotesRow.append(quotesTF.elem);

    
        const prefixNameRow = UIDiv("form-row");
        prefixNameRow.append(UILabel("Prefix Table Name"));

        const prefixTF = new UITrueFalse(this.bPrefixTableName, "prefix", false, (e) =>{
            this.bPrefixTableName = e;
            this.render();
        });

        prefixNameRow.append(prefixTF.elem);


        const prefixAliasRow = UIDiv("form-row");
        prefixAliasRow.append(UILabel("Table Name Alias"));

        const prefixInput = UIInput("text", "table-alias", this.tableAlias, "Table Alias", (e) =>{
            this.tableAlias = e;
            //this.render();
            this.updateColumnsOutput();
        });

        prefixAliasRow.append(prefixInput);


        columnsForm.append(quotesRow, prefixNameRow, prefixAliasRow);
        columnsForm.append(this.columnsOutputElem);
        this.content.append(columnsForm);
        this.updateColumnsOutput();

        
        UIHeader(this.content, "Columns");
        new TESTUITable(this.content, columnsOptions, columnRows);
    }

    render(){

        this.content.innerHTML = ``;

        this.renderStats();
        this.renderCreateBackup();
        this.renderSavedBackups();
        this.renderRestoreFromBackup();
        this.renderTables();
    }
}

class AdminPlayerForceName{

    constructor(parent, parentMode){

        this.parent = parent;

        this.wrapper = UIDiv("hidden");
        this.mode = "current";
        this.selectedHWID = "";
        this.hwidSearch = "";
        this.overrideName = "";
        this.bActionInProgress = false;
        this.mac1Filter = "";
        this.mac2Filter = "";
        this.selectedMAC1 = "";
        this.selectedMAC2 = "";
        this.bOnlyDisplayOnBothMacMatch = false;
        this.nameSearch = "";

        this.hwidToNames = [];
        this.uniqueHWIDS = [];
        this.uniqueMacs = [];
        this.uniqueMac1s = [];
        this.uniqueMac2s = [];
        this.uniqueNames = [];
        this.macToNames = [];
        this.bothToNames = [];
        this.uniqueHWIDMACs = [];
        this.nameOverrideHistory = [];

        this.parent.append(this.wrapper);

        this.bActive = parentMode === "force-name";

        this.data = [];
        this.usage = [];
        this.uniqueHWIDS = [];
       
        this.createElems();
        this.loadData();
   
    }



    async loadData(){
        

        try{

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "load-admin-force-names-data"})
            });

            const res = await req.json();

            if(res.error !== undefined){

                throw new Error(res.error);
            }

            this.usage = res.usage;
            this.hwidToNames = res.hwidToNames;
            this.macToNames = res.macToNames;
            this.bothToNames = res.bothToNames;
            this.nameOverrideHistory = res.renameHistory;

            const hwids = new Set();
            const allMacs = new Set();
            const mac1s = new Set();
            const mac2s = new Set();
            const names = new Set();
            const hwidAndMac = new Set();

            for(let i = 0; i < this.usage.length; i++){

                const d = this.usage[i];

                if(d.hwid !== "" && d.hwid !== "N/A"){
                    hwids.add(d.hwid)
                    hwidAndMac.add([d.hwid, d.mac1, d.mac2]);
                }

                if(d.mac1 !== ""){
                    mac1s.add(d.mac1);
                    allMacs.add(d.mac1);
                }

                if(d.mac2 !== ""){
                    mac2s.add(d.mac2);
                    allMacs.add(d.mac2);
                }

                names.add(d.name);
            }

            this.uniqueHWIDS = [...hwids];
            this.uniqueMacs = [...allMacs];
            this.uniqueMac1s = [...mac1s];
            this.uniqueMac2s = [...mac2s];
            this.uniqueNames = [...mac2s];
            this.uniqueHWIDMACs = [...hwidAndMac];

            this.uniqueHWIDS.sort(sortByStringInsensitive);
            this.uniqueMacs.sort(sortByStringInsensitive);
            this.uniqueMac1s.sort(sortByStringInsensitive);
            this.uniqueMac2s.sort(sortByStringInsensitive);
            this.uniqueNames.sort(sortByStringInsensitive);

            this.uniqueHWIDMACs.sort((a, b) =>{

                const hwidA = a[0];
                const hwidB = b[0];

                const mac1A = a[1];
                const mac1B = b[1];

                const mac2A = a[2];
                const mac2B = b[2];

                if(hwidA < hwidB){
                    return -1;
                }else if(hwidA > hwidB){
                    return 1;
                }

                if(mac1A < mac1B){
                    return -1;
                }else if(mac1A > mac1B){
                    return 1;
                }

                if(mac2A < mac2B){
                    return -1;
                }else if(mac2A > mac2B){
                    return 1;
                }
                return 0;
            });

            this.render();

        }catch(err){
            console.trace(err);

            new UINotification("error", "Failed To Load Data", err.toString())
        }
    }

    setActive(value){
        this.bActive = value;
        this.render();
    }

    createTabs(){

        const tabOptions = [
            {"display": "Current Data", "value": "current"},
            {"display": "Search Usage By Name", "value": "name-search"},
            {"display": "Name Override History", "value": "rename-history"},
            {"display": "Force BY HWID & MAC Addresses", "value": "both"},
            {"display": "Force By HWID", "value": "hwid"},
            {"display": "Force By MAC Addresses", "value": "mac"}
            
        ];

        this.tabs = new UITabs(this.wrapper, tabOptions, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{

            this.mode = e.detail.newTab;
            this.render();
        });
    }

    createElems(){

        const infoContent = [`Force a player's name by overriding the name used in the stats logs.`,
            UIBr(),
            `If a single target player is forced by multiple methods the name override will use the highest priority one and skip the rest, the priority order:`,
            UIUnorderedList([
                `HWID & MAC Combination`,
                `HWID`,
                `MAC Combination`,
                `Single MAC Address`
            ])
        ];


        new UIInfo(this.wrapper, infoContent);

        this.createTabs();
        this.content = UIDiv();
        
        this.form = UIDiv("form");
        
        this.content.append(this.form);

        this.wrapper.append(this.content);

    }

    createCurrentHWIDRows(){

        return this.hwidToNames.map((h) =>{

            const deleteButton = document.createElement("button");
            deleteButton.className = "delete-button";
            deleteButton.innerHTML = "Delete";

            deleteButton.addEventListener("click", () =>{
                deleteButton.className = "hidden";
                this.deleteForceHWIDToName(h.hwid, true);
            });

            return [
                {"className": "text-left", "content": h.name}, 
                h.hwid,
                {"content": h.date_added, "className": "date", "parse": ["date"]},
                {"content": deleteButton}
            ];
        });
    }


    createBothToNamesRows(){

        return this.bothToNames.map((b) =>{

            const deleteButton = document.createElement("button");
            deleteButton.className = "delete-button";
            deleteButton.append("Delete");
            deleteButton.addEventListener("click", () =>{

                this.deleteForceByBoth(b.hwid, b.mac1, b.mac2, true);
            })
            
            return [
                {"content": b.name, "className": "text-left"},
                {"content": b.hwid, "className": "tiny-font"},
                {"content": b.mac1, "className": "tiny-font"},
                {"content": b.mac2, "className": "tiny-font"},
                {"content": b.date_added, "className": "date", "parse": ["date"]},
                {"content": deleteButton}
            ]
        });
    }


    createMACRows(){

        return this.macToNames.map((m) =>{

            const deleteButton = UIButton("Delete", "delete-button");
            
            deleteButton.addEventListener("click", () =>{

                this.deleteForceMacToName(m.mac1, m.mac2, true);
            });

            return [
                {"className": "text-left", "content": m.name},
                m.mac1,
                m.mac2,
                {"content": m.date_added, "className": "date", "parse": ["date"]},
                {"content": deleteButton}
            ];
        });
    }

    renderCurrentData(){

        if(this.mode !== "current"){

            return;
        }

        this.form.innerHTML = "";

        const tableOptions = {
            "headers": ["Type", "Value"]
        };

        const rows = [
            [{"content": `Total Forced HWIDs to Names`, "className": "text-left"}, this.hwidToNames.length],
            [{"content": `Total Forced MAC Address Combinations to Names`, "className": "text-left"}, this.macToNames.length],    
            [{"content": `Total Forced HWID & MAC Address Combinations to Names`, "className": "text-left"}, this.bothToNames.length],    
            [{"content": `Unique Player Names`, "className": "text-left"}, this.uniqueNames.length],
            [{"content": `Unique HWIDs`, "className": "text-left"}, this.uniqueHWIDS.length],
            [{"content": `Unique HWIDs and MAC Combinations`, "className": "text-left"}, this.uniqueHWIDMACs.length],
            [{"content": `Total Unique MAC Address Combinations`, "className": "text-left"}, this.uniqueMacs.length],
            [{"content": `Unique MAC1 Addresses`, "className": "text-left"}, this.uniqueMac1s.length],
            [{"content": `Unique MAC2 Addresses`, "className": "text-left"}, this.uniqueMac2s.length],
        ];

        const t = new UITable(this.form, tableOptions, rows);

        new UIHeader(this.form, "Current Names Forced By HWID & MAC Addresses");

        const bothOptions = {
            "width": 1,
            "perPage": 20,
            "headers": ["Name", "HWID", "MAC1", "MAC2", "Created", "Delete"]
        };

        this.bothToNamesTable = new UITable(this.form, bothOptions, this.createBothToNamesRows());

        new UIHeader(this.form, "Current Names Forced By HWID");

        const hwidOptions = {
            "width": 1,
            "headers": ["Name", "HWID", "Created", "Delete"],
            "perPage": 20
        };

        
        this.hwidTable = new UITable(this.form, hwidOptions, this.createCurrentHWIDRows());

        new UIHeader(this.form, "Current Names Forced By MAC Addresses");

        const macOptions = {
            "width":1,
            "perPage": 20,
            "headers": ["Name", "MAC1", "MAC2", "Created", "Delete"]
        };

        this.macTable = new UITable(this.form, macOptions, this.createMACRows());
    }


    getNameForcedToHWID(target){


        for(let i = 0; i < this.hwidToNames.length; i++){

            const h = this.hwidToNames[i];

            if(h.hwid == target) return h;

        }

        return null;
    }

    async deleteForceHWIDToName(selectedHWID, bSkipRender){

        try{

            selectedHWID = selectedHWID.toUpperCase();

            if(this.bActionInProgress){
                throw new Error("Please wait for previous action to complete.");
            }

            this.bActionInProgress = true;

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({
                    "mode": "delete-force-hwid-to-name", 
                    "hwid": selectedHWID
                })
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            new UINotification( "pass", "Success", "Forced HWID to name deleted successfully");
            
            if(!bSkipRender){
                await this.loadData();
            }else{

                const newHWIDS = [];

                for(let i = 0; i < this.hwidToNames.length; i++){

                    const h = this.hwidToNames[i];
                    //if(h.hwid)

                    if(h.hwid !== selectedHWID){
                        newHWIDS.push(h);
                    }
                }


                this.hwidToNames = newHWIDS;
                this.hwidTable.updateRows(this.createCurrentHWIDRows());
            }

        }catch(err){

            console.trace(err);

            new UINotification("error", "Failed To Delete HWID To Name", err.toString());
        }finally{

            this.bActionInProgress = false;
        }
    }

    updateHWIDToNames(hwid, newName){


        hwid = hwid.toUpperCase();

        for(let i = 0; i < this.hwidToNames.length; i++){

            const h = this.hwidToNames[i];

            if(h.hwid.toUpperCase() === hwid){
                h.name = newName;
                return;
            }
        }
    }


    async renameHWIDToName(hwid, newName){

        try{

            if(this.bActionInProgress){
                new UINotification("error", "Please Wait", "A previous action has not finished.");
                return;
            }

            this.bActionInProgress = true;

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "rename-force-hwid-to-name", hwid, "name": newName})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            this.updateHWIDToNames(hwid, newName);
            this.render();

            new UINotification("pass", "Successful", "Force name by HWID successfully updated.");

            

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Rename Force Name BY HWID", err.toString());
        }finally{

            this.bActionInProgress = false;
        }
    }

    updateHWIDInfo(){

        this.hwidInfoElem.innerHTML = "";
        this.hwidInfoElem.className = "";

        if(this.selectedHWID === ""){
            return;
        }

        const target = this.selectedHWID.toUpperCase();

        UIHeader(this.hwidInfoElem, "Selected HWID History");

        const forcedName = this.getNameForcedToHWID(target);

        if(forcedName !== null){

            const error = UIDiv("warning");
            

            const deleteButton = document.createElement("button");
            deleteButton.className = "submit-button";
            deleteButton.append(`Delete Existing HWID To Name`);

            deleteButton.addEventListener("click", () =>{
                
                this.deleteForceHWIDToName(this.selectedHWID, false);
                
            });

            error.append(
                `HWID is already forced to `, 
                UIB(forcedName.name), UIBr(), UIBr(),
                "You can delete the existing forced name by HWID by clicking the button below.", 
                UIBr(), UIBr(),
                deleteButton, UIBr(), UIBr()
            );

            

            const renameForm = UIDiv();

            renameForm.append(`Rename the existing name forced by this HWID.`, UIBr());

            const currentNameElem = UIDiv("form-row");
            const dummyNameElem = document.createElement("input");
            dummyNameElem.type = "text";
            dummyNameElem.className = "textbox";
            dummyNameElem.disabled = true;
            dummyNameElem.value = forcedName.name;

            currentNameElem.append(UILabel("Current Name"), dummyNameElem);

            const newNameRow = UIDiv("form-row");

            this.newNameElem = document.createElement("input");

            this.newNameElem.type = "text";
            this.newNameElem.className = "textbox";

            newNameRow.append(UILabel("New Name"), this.newNameElem);

            

            const renameButton = UIButton("Rename Entry", "submit-button");

            renameButton.addEventListener("click", () =>{
                this.renameHWIDToName(this.selectedHWID, this.newNameElem.value);
            });

            renameForm.append(UIBr(), currentNameElem, newNameRow, renameButton);
            

            error.append(renameForm);
            this.hwidInfoElem.append(error);

        }

        const matches = [];

        for(let i = 0; i < this.usage.length; i++){

            const d = this.usage[i];

            if(d.hwid === target){
                matches.push(d);
            }
        }

        if(matches.length === 0){

            this.hwidInfoElem.append(`No data found for `, UIB(this.selectedHWID), ".");
            return;
        }

        const elems = [];

        
        const rows = [];

        for(let i = 0; i < matches.length; i++){

            const m = matches[i];

            //elems.push(m.name, UIBr());

            rows.push([
                {"content": [UICountryFlag(m.country), m.name], "className": "text-left"},
                {"content": m.mac1, "className": "tiny-font"},
                {"content": m.mac2, "className": "tiny-font"},
                {"content": m.first_seen, "parse": ["date"], "className": "date tiny-font"},
                {"content": m.last_seen, "parse": ["date"], "className": "date tiny-font"},
                {"content": m.total_playtime, "parse": ["mmss"], "className": "mmss"},
                {"content": m.total_matches},
            ]);

        }

        const tableOptions = {
            "headers": ["Name", "MAC1", "MAC2", "First Seen", "Last Seen", "Playtime", "Total Matches"]
        };

        this.hwidInfoElem.className = "";

        const table = new UITable(this.hwidInfoElem, tableOptions, rows);

        //display used by info here
        this.hwidInfoElem.append(...elems);
    }


    filterHWIDSelect(){

        const options = [{"display": "- Please Select A HWID -", "value": ""}];

        const search = this.hwidSearch.toLowerCase();

        for(let i = 0; i < this.uniqueHWIDS.length; i++){

            const h = this.uniqueHWIDS[i].toLowerCase();
            

            if(h.includes(search)){
                options.push({"display": h.toUpperCase(), "value": h.toUpperCase()});
            }

        }

        this.hwidSelect.updateOptions(options, this.hwidSearch);
    }


    async forceHWIDToName(){

        try{

            if(this.bActionInProgress){
                throw new Error("Please Wait For Previous Action To Complete");
                return;
            }

            this.bActionInProgress = true;

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "force-hwid-to-use-name", "hwid": this.selectedHWID, "name": this.overrideName})
            });

            const res = await req.json();

            if(res.error !== undefined){
                throw new Error(res.error);
            }

            new UINotification("pass", "HWID Forced To Use Name", "Changes saved successfully");
            //this.selectedHWID = "";
            this.hwidSearch = "";

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Force HWID To Use Name", err.toString())
        }finally{

            await this.loadData();
            this.bActionInProgress = false;
        }
    }

    createHWIDFormElems(){

        this.hwidInfoElem = UIDiv("info");

        this.hwidInfoElem.append("No HWID selected");

        const row = UIDiv("form-row");
        row.append(UILabel("Exisiting HWIDs"));

        this.hwidSelect = new UISelect(row, [], this.hwidSearch, (e) =>{

            this.hwidSearch = e;
            this.selectedHWIDInput.value = e;
            this.selectedHWID = e;

            if(this.mode === "hwid"){
                this.updateHWIDInfo();
            }else{
                this.updateForceByBothHistory();
            }

        });
        
        this.filterHWIDSelect();

        this.updateHWIDInfo();

        this.selectedHWIDInput = UIInput("text", "select-hwid", this.selectedHWID, "Selected HWID", (e) =>{
            this.selectedHWID = e;
            this.updateHWIDInfo();
        });
        

        this.hwidSearchElem = UIFormInputRow("Filter Existing HWIDs", "id", "text", this.hwidSearch, "placeholder", (e) =>{

            this.hwidSearch = e;

            this.filterHWIDSelect();

            if(this.mode === "hwid"){

                this.updateHWIDInfo();
                
                
            }else{
                this.updateForceByBothHistory();
            }    
        });

        const selectedRow = UIDiv("form-row");
        selectedRow.append(UILabel("Selected HWID"), this.selectedHWIDInput);

        if(this.mode === "both") return [selectedRow, row];

        this.hwidNameOverrideElem = new UIFormInputRow(
            "Name To Force", 
            "hwid-force-name", 
            "text", 
            this.overrideName, 
            "name...", 
            (e) =>{
                this.overrideName = e;
            }
        );

        
        this.form.append(this.hwidSearchElem, row, selectedRow, this.hwidNameOverrideElem);

    }


    renderForceByHWID(){

        if(this.mode !== "hwid") return;

        this.form.innerHTML = "";

        const hwids = [];

        this.createHWIDFormElems(hwids);


        const submit = document.createElement("button");
        submit.className = "submit-button";
        submit.append("Save Force Name");

        submit.addEventListener("click", () =>{
            this.forceHWIDToName();
        });

        this.form.append(
            this.hwidInfoElem, submit
        );
        

    }

    createMacSelectOptions(filter){

        filter = filter.toLowerCase();
        const found = [];

        for(let i = 0; i < this.uniqueMacs.length; i++){

            const m = this.uniqueMacs[i].toLowerCase();

            if(!m.includes(filter)) continue;

            found.push({"display": m.toUpperCase(), "value": m});
        }

        found.unshift({"display": "- None Selected -", "value": ""});

        return found;
    }

    getForcedByMacName(mac1, mac2){


        if(mac1 === mac2 && mac1 === "") return [];

        const found = [];

        for(let i = 0; i < this.macToNames.length; i++){

            const m = this.macToNames[i];

            const currentMac1 = m.mac1;
            const currentMac2 = m.mac2;

            if((currentMac1 === mac1 && currentMac2 === mac2) || (currentMac1 === mac2 && currentMac2 === mac1)){
                found.push(m);
                continue;
            }

            if(currentMac1 === mac1 || currentMac1 === mac2){
                found.push(m);
                continue;
            }

            if(currentMac2 !== "" && (currentMac2 === mac1 || currentMac2 === mac2)){
                found.push(m);
                continue;
            }


        }

        return found;
    }


    async deleteForceMacToName(mac1, mac2, bSkipRender){

        try{

            if(this.bActionInProgress) throw new Error("Previous action has not finished, please wait.");

            this.bActionInProgress = true;

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "delete-force-mac-to-name", "mac1": mac1, "mac2": mac2})
            });

            const res = await req.json();

            if(res.error !== undefined){
                throw new Error(res.error);
            }

            if(!bSkipRender){

                await this.loadData();

            }else{

                const newData = [];

                for(let i = 0; i < this.macToNames.length; i++){

                    const m = this.macToNames[i];

                    if(m.mac1 === mac1 && m.mac2 === mac2) continue;
                    newData.push(m);
                }

                this.macToNames = newData;
                this.macTable.updateRows(this.createMACRows());
            }

            
            new UINotification( "pass", "Success", "Deleted force MAC to name.");

        }catch(err){

            console.trace(err);
            new UINotification("error", "Failed To Delete Force MAC To Name", err.toString());

        }finally{

            this.bActionInProgress = false;
        }
    }

    updateMacWarning(){

        this.macWarningElem.innerHTML = "";
        this.macWarningElem.className = "";

        const matches = this.getForcedByMacName(this.selectedMAC1, this.selectedMAC2);

        if(matches.length === 0) return;


        this.macWarningElem.className = "warning";

        const useElems = [];

        const rows = [];

        for(let i = 0; i < matches.length; i++){

            const m = matches[i];

            const deleteButton = document.createElement("button");
            deleteButton.className = "delete-button";
            deleteButton.append("Delete Force Name");
            deleteButton.addEventListener("click", () =>{
                this.deleteForceMacToName(m.mac1, m.mac2, false);
            });


            if(m.mac2 !== ""){

                rows.push([
                    {"content": `${m.mac1} + ${m.mac2}`, "className": "text-left"},
                    {"content": m.name, "className": "text-left"},
                    {"content": m.date_added, "className": "date", "parse": ["date"]},
                    {"content": deleteButton},
                ]);

            }else{

                rows.push([
                    {"content": m.mac1, "className": "text-left"},
                    {"content": m.name, "className": "text-left"},
                    {"content": m.date_added, "className": "date", "parse": ["date"]},
                    {"content": deleteButton},
                ]);
            }
        }

        this.macWarningElem.append(
            UIB(`MAC address(es) are already forced to use ${matches.length} ${plural(matches.length, "name")}`),
            UIBr(), UIBr()
        );

        new UITable(this.macWarningElem, {"headers": ["MAC Addresses", "Name", "Created", "Delete"]}, rows);
        
    }

    renderMacHistory(){

        this.macInfoElem.innerHTML = "";
        this.macInfoElem.className = "";
        

        this.updateMacWarning();

        if(this.selectedMAC1 === "" && this.selectedMAC2 === ""){
            this.macInfoElem.className = "info";
            this.macInfoElem.append("No address(es) selected.");
            return;
        }

        const found = [];

        for(let i = 0; i < this.usage.length; i++){

            const u = this.usage[i];

            let matchType = [];

            const m1 = u.mac1;
            const m2 = u.mac2;

            if(this.bOnlyDisplayOnBothMacMatch){

                if(this.selectedMAC1 !== "" && this.selectedMAC2 !== ""){

                    if(this.selectedMAC1 === this.selectedMAC2){

                        if(m1 === this.selectedMAC1 || m2 === this.selectedMAC1){
                            matchType.push("m1", "m2");
                        }

                    }else{

                        if(m1 === this.selectedMAC1 && m2 === this.selectedMAC2){
                            matchType.push("m1", "m2");
                        }else if(m1 === this.selectedMAC2 && m2 === this.selectedMAC1){
                            matchType.push("m1", "m2");   
                        }
                    }

                }

            }else{


                if(this.selectedMAC1 !== ""){

                    if(m1 !== "" && m1 === this.selectedMAC1){
                        matchType.push("m1");
                    }
                    if(m2 !== "" && m2 === this.selectedMAC1){
                        matchType.push("m2");
                    }
                }

                if(this.selectedMAC2 !== ""){

                    if(m1 !== "" && m1 === this.selectedMAC2){
                        matchType.push("m1");
                    }
                    if(m2 !== "" && m2 === this.selectedMAC2){
                        matchType.push("m2");
                    }
                }

            }

            if(matchType.length === 0) continue;

            found.push({"match": matchType, "data": u});
        }


        const tableOptions = {
            "headers": ["Name", "MAC1", "MAC2", "First Seen", "Last Seen", "Playtime", "Total Matches"]
        };

        const rows = found.map((f) =>{

            const {match, data} = f;


            return [
                {"content": [UICountryFlag(data.country), data.name], "className": "text-left"},
                {
                    "content": data.mac1, 
                    "className": `tiny-font ${(match.indexOf("m1") !== -1) ? "team-green yellow-font" :""}`
                },
                {
                    "content": data.mac2, 
                    "className": `tiny-font ${(match.indexOf("m2") !== -1) ? "team-green yellow-font" :""}`
                },
                {"content": data.first_seen, "parse": ["date"], "className": "date"},
                {"content": data.last_seen, "parse": ["date"], "className": "date"},
                {"content": data.total_playtime, "parse": ["mmss"], "className": "mmss"},
                {"content": data.total_matches}
            ];
        });

        if(rows.length === 0){

            rows.push([{"colSpan": 7, "content": "No matches found"}]);
        }

        const table = new UITable(this.macInfoElem, tableOptions, rows);
    }


    async saveForceToMacAddresses(){

        try{

            if(this.bActionInProgress){
                throw new Error("Previous action still being processed");
            }

            this.bActionInProgress = true;


            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({
                    "mode": "save-force-name-by-mac-addresses",
                    "name": this.overrideName,
                    "mac1": this.selectedMAC1,
                    "mac2": this.selectedMAC2
                })
            });

            const res = await req.json();

            if(res.error !== undefined){
                throw new Error(res.error);
            }

            await this.loadData();
            new UINotification("pass", "Success", "Force name by MAC addresses complete.");

        }catch(err){

            console.trace(err);
            new UINotification("error", "Failed To Apply Force Name By MAC Addresses", err.toString());

        }finally{

            this.bActionInProgress = false;
        }
    }

    renderMacFormElems(){

        this.mac1Options = this.createMacSelectOptions(this.mac1Filter);
        this.mac2Options = this.createMacSelectOptions(this.mac2Filter);

        const bothMatchTF = new UITrueFalse(this.bOnlyDisplayOnBothMacMatch, "both-match-needed", false, (e) =>{

            this.bOnlyDisplayOnBothMacMatch = e;

            if(this.mode === "mac"){
                this.renderMacHistory();
            }else{
                this.updateForceByBothHistory();
            }
        })


        const tfRow = UIDiv("form-row");
        tfRow.append(UILabel("Both MAC Addresses Must Match(History output)"));
        tfRow.append(bothMatchTF.elem);
        this.form.append(tfRow);

        const filter1Row = UIFormInputRow("Filter MAC1 Options", "m1", "text", this.mac1Filter, "mac1...", (e) =>{
            this.mac1Filter = e;
            this.mac1Options = this.createMacSelectOptions(this.mac1Filter);
            this.mac1Select.updateOptions(this.mac1Options);
        });
        
        this.form.append(filter1Row);



        this.selectedMAC1Input = document.createElement("input");
        this.selectedMAC1Input.type = "text";
        this.selectedMAC1Input.className = "textbox";
        this.selectedMAC1Input.value = this.selectedMAC1;
        this.selectedMAC1Input.placeholder = "Selected Mac1...";
        this.selectedMAC1Input.addEventListener("input", (e) =>{

            this.selectedMAC1 = e.target.value.toUpperCase();

            if(this.mode === "mac"){
                this.renderMacHistory();
            }else{
                this.updateForceByBothHistory();
            }
        });


        const mac1Row = UIDiv("form-row");
        mac1Row.append(UILabel("Filtered Existing MAC Addresses"));

        this.mac1Select = new UISelect(mac1Row, this.mac1Options, this.selectedMAC1, (e) =>{

            this.selectedMAC1 = e.toUpperCase();
            this.selectedMAC1Input.value = e.toUpperCase();

            if(this.mode === "mac"){
                this.renderMacHistory();
            }else{
                this.updateForceByBothHistory();
            }
        });

        const mac1SelectRow = UIDiv("form-row");

        

        mac1SelectRow.append(UILabel("Selected MAC1"), this.selectedMAC1Input);

        this.form.append(mac1Row, mac1SelectRow, UIBr());


        


        const filter2Row = UIFormInputRow("Filter MAC2 Options", "m12", "text", this.mac2Filter, "mac2...", (e) =>{
            this.mac2Filter = e;
            this.mac2Options = this.createMacSelectOptions(this.mac2Filter);
            this.mac2Select.updateOptions(this.mac2Options);
            this.selectedMAC2 = "";
        });
        
        this.form.append(filter2Row);

        const row2 = UIDiv("form-row");
        row2.append(UILabel("Filtered Existing MAC Addresses"));


        

        this.selectedMAC2Input = document.createElement("input");
        this.selectedMAC2Input.type = "text";
        this.selectedMAC2Input.className = "textbox";
        this.selectedMAC2Input.value = this.selectedMAC2;
        this.selectedMAC2Input.placeholder = "Selected Mac2...";

        this.selectedMAC2Input.addEventListener("input", (e) =>{

            this.selectedMAC2 = e.target.value.toUpperCase();

            if(this.mode === "mac"){
                this.renderMacHistory();
            }else{
                this.updateForceByBothHistory();
            }
        });

        row2.append(this.selectedMAC2Input);

        const mac2Row = UIDiv("form-row");
        mac2Row.append(UILabel("Selected MAC2"), this.selectedMAC2Input);

        this.mac2Select = new UISelect(row2, this.mac2Options, this.selectedMAC2, (e) =>{

            this.selectedMAC2 = e.toUpperCase();

            this.selectedMAC2Input.value = e.toUpperCase();

            if(this.mode === "mac"){
                this.renderMacHistory();
            }else{
                this.updateForceByBothHistory();
            }
        });
        
        this.form.append(row2, mac2Row, UIBr());

        const nameRow = UIFormInputRow("Name To Force", "new-name", "text", this.overrideName, "Name to user...", (e) =>{
            this.overrideName = e;
        })

        this.form.append(nameRow);

    }

    renderForceByMac(){

        if(this.mode !== "mac") return;



        const infoContent = [
            UIUnorderedList([
                "Force a player name by a single MAC address or by a pair of MAC addresses.",
                "To force a name by a single address simply leave the second HWID empty.",
                `If both MAC1 and MAC2 are the same value you still have to select the same address in both dropdowns for the history to show.`
            ]),
            UIBr(),
            "When ", UIB("Both MAC Addresses Must Match"), ` is disabled, history is displayed if there are any matches to the selected MAC addresses.`,
            UIBr(),UIBr(),
            "When ", UIB("Both MAC Addresses Must Match"), ` is enabled, history is only displayed 
            if both mac addresses are found in a single combination, 
            it doesn't matter which order they are in to be matched.`,
            
        ];

        new UIInfo(this.form, infoContent);


        this.renderMacFormElems();

        this.macWarningElem = UIDiv("hidden");
        this.form.append(this.macWarningElem);

        
        const button = document.createElement("button");
        button.className = "submit-button";

        button.append("Save Changes");
        button.addEventListener("click", () =>{
            this.saveForceToMacAddresses();
        });

        this.form.append(button, UIBr(), UIBr());

        UIHeader(this.form, "Selected MAC Address(es) History");
        this.macInfoElem = UIDiv();
        
        this.form.append(this.macInfoElem);

        this.renderMacHistory();

    }


    getMatchHWIDAndMacs(hwid, mac1, mac2){

        if(hwid === "" && mac1 === "" && mac2 === "") return [];

        const found = [];

        const currentMACS = [mac1, mac2];

        for(let i = 0; i < this.usage.length; i++){

            const u = this.usage[i];
            
            if(u.hwid === "" && u.mac1 === "" && u.mac2 === "") continue;


            if(u.hwid === this.selectedHWID){
                found.push(u);
                continue;
            }
            const m1Index = currentMACS.indexOf(u.mac1);
            const m2Index = currentMACS.indexOf(u.mac2);

            if(this.bOnlyDisplayOnBothMacMatch && u.mac1 !== "" && u.mac2 !== ""){

                if(m1Index !== -1 && m2Index !== -1){
                    found.push(u);
                
                }

                continue;
            }

            if((u.mac1 !== "" && m1Index !== -1) || (u.mac2 !== "" && m2Index !== -1)){
                found.push(u);
            }

        }

        return found;
    }

    getExistingForceByBoth(hwid, mac1, mac2){

        const found = [];

        for(let i = 0; i < this.bothToNames.length; i++){

            const b = this.bothToNames[i];
            

            if(b.hwid !== "" && hwid !== b.hwid) continue;
       
            if(b.mac1 === "" && b.mac2 === "") continue;


            if((b.mac1 === mac1 || b.mac1 === mac2) && (b.mac2 === mac1 || b.mac2 === mac2)){

                found.push(b);
                continue;
            }

            
        }
        return found;

    }

    async deleteForceByBoth(hwid, mac1, mac2, bSkipRender){

        try{

            if(this.bActionInProgress){

                new UINotification("error", "Failed To Delete Force By Both", "A previous action has not finished, please wait until it's finished.");
                return;
            }

            this.bActionInProgress = true;

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "delete-force-name-by-both", hwid, mac1, mac2})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);


            if(!bSkipRender){
                await this.loadData();
            }else{

                const newData = [];

                for(let i = 0; i < this.bothToNames.length; i++){

                    const b = this.bothToNames[i];

                    if(b.hwid === hwid && b.mac1 === mac1 && b.mac2 === mac2) continue;
                    newData.push(b);
                }

                this.bothToNames = newData;

                this.bothToNamesTable.updateRows(this.createBothToNamesRows());
            }
            new UINotification("pass", "Success", "Deleted force name by HWID and MAC combination.");
            


        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Delete Force By Both", err.toString());
        }finally{

            this.bActionInProgress = false;
        }

    }
    updateForceByBothHistory(){

        this.bothHistoryElem.innerHTML = ``;


        UIHeader(this.bothHistoryElem, "HWID & MAC Combination History");

        if(this.selectedHWID === "" && this.selectedMAC1 === "" && this.selectedMAC2 === ""){

            this.bothHistoryElem.append("No HWID or MAC addresses selected.");
            return;
        }

        const matches = this.getMatchHWIDAndMacs(this.selectedHWID, this.selectedMAC1, this.selectedMAC2);
      
        const matchClass = "team-green yellow-font";

        const rows = matches.map((m) =>{

            let hwidClass, mac1Class, mac2Class = "";
   
            if(m.hwid === this.selectedHWID){
                hwidClass = matchClass;
            }

            if(m.mac1 !== "" && (m.mac1 === this.selectedMAC1 || m.mac1 === this.selectedMAC2)){
                mac1Class = matchClass;
            }

            if(m.mac2 !== "" && (m.mac2 === this.selectedMAC1 || m.mac2 === this.selectedMAC2)){
                mac2Class = matchClass;
            }
          

            return [
                {"content": [UICountryFlag(m.country), m.name], "className": "text-left"},
                {"content": m.hwid, "className": `${hwidClass} tiny-font`},
                {"content": m.mac1, "className": `${mac1Class} tiny-font`},
                {"content": m.mac2, "className": `${mac2Class} tiny-font`},
                {"content": m.last_seen, "className": "date", "parse": ["date"]},
                {"content": m.total_playtime, "className": "mmss", "parse": ["mmss"]}
                
            ];


        });

        const existingForceByBoth = this.getExistingForceByBoth(this.selectedHWID, this.selectedMAC1, this.selectedMAC2);

        if(existingForceByBoth.length !== 0){

            const warning = UIDiv("warning");

            warning.append(UIB(`Existing HWID & MAC address combinations.`), UIBr(), UIBr());

            const tableOptions = {
                "width": 1,
                "headers": ["Forced Name", "HWID", "MAC1", "MAC2", "Created", "Action"]
            };
            
            const rows = [];

            for(let i = 0; i < existingForceByBoth.length; i++){

                const e = existingForceByBoth[i];

                const button = document.createElement("button");
                button.className = "delete-button";
                button.append("Delete Force By Both");
                button.addEventListener("click", () =>{

                    this.deleteForceByBoth(e.hwid, e.mac1, e.mac2, false);
                });

                rows.push([
                    {"content": e.name, "className": "text-left"},
                    {"content": e.hwid, "className": "tiny-font"},
                    {"content": e.mac1, "className": "tiny-font"},
                    {"content": e.mac2, "className": "tiny-font"},
                    {"content": e.date_added, "parse": ["date"], "className": "date"},
                    {"content": button}
                ]);
            }

            const table = new UITable(warning, tableOptions, rows);
            this.bothHistoryElem.append(warning);
        }



        if(rows.length === 0){

            rows.push([{"content": "No matches found", "colSpan": 5}]);
        }


        const tableOptions = {
            "width": 1,
            "headers": ["Name", "HWID", "MAC1", "MAC2", "Last Seen", "Total Playtime"]
        };

        this.forceByBothTable = new UITable(this.bothHistoryElem, tableOptions, rows);



    }


    async forceByBoth(){

        try{

            if(this.bActionInProgress){

                new UINotification("error", "Failed To Force By HWID & MAC Addresses", "Previous action is still being processed.");
                return;
            }

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({
                    "mode": "force-name-by-both", 
                    "name": this.overrideName,
                    "hwid": this.selectedHWID, 
                    "mac1": this.selectedMAC1, 
                    "mac2": this.selectedMAC2
                })
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            await this.loadData();
            new UINotification("pass", "Success", `HWID and MAC combination is now force to use the name ${this.overrideName}`);


        }catch(err){

            console.trace(err);
            new UINotification("error", "Failed To Force By HWID & MAC Addresses", err.toString());
            
        }finally{

            this.bActionInProgress = false;
        }
    }

    renderForceByBoth(){

        if(this.mode !== "both") return;


        new UIInfo(this.form, [
            UIUnorderedList([
                `Force a player's name when both HWID and MAC addresses match.`,
                "If the HWID string is empty or N/A it can't be used, and will not be displayed in the history.",
                "If BOTH MAC strings are empty the combination can't be used, and will not be displayed in the history."
            ])
        ]);

        const [selectedHWIDRow, hwidRow] = this.createHWIDFormElems();

        this.form.append(this.hwidSearchElem, hwidRow, selectedHWIDRow, UIBr());
        this.renderMacFormElems();
        const submit = document.createElement("button");
        submit.className = "submit-button";
        submit.append("Save Changes");
        submit.addEventListener("click", () =>{
            this.forceByBoth();
        });

        this.form.append(submit, UIBr(), UIBr());


        this.bothHistoryElem = UIDiv();
        this.form.append(this.bothHistoryElem);
        this.updateForceByBothHistory();
    }

    renderOverrideHistory(){

        if(this.mode !== "rename-history") return;

        const tableOptions = {
            "width": 1,
            "perPage": 20,
            "headers": ["Match Link", "Player Profile", "Original Name", "Override Name", "Override Type"]
        };

        const rows = this.nameOverrideHistory.map((h) =>{

            return [
                {"content": UIA(`View Match`, `/match/${h.match_id}`, "_blank")},
                {"content": UIA(`View Player`, `/player/${h.player_id}`, "_blank")},
                {"content": h.original_name},
                {"content": h.new_name},
                {"content": h.force_type },
            ];
        });
        

        const table = new UITable(this.form, tableOptions, rows);
    }


    getNameSearchRows(){

        const rows = [];

        for(let i = 0; i < this.usage.length; i++){

            const u = this.usage[i];

            if(u.name.indexOf(this.nameSearch) === -1) continue;

            const hwidCol = UITableCell({"content": u.hwid, "className": "tiny-font hover"});

            hwidCol.addEventListener("click", () =>{
                this.selectedHWID = u.hwid;
            });

            const mac1Col = UITableCell({"content": u.mac1, "className": "tiny-font hover"});

            mac1Col.addEventListener("click", () =>{
                this.selectedMAC1 = u.mac1;
            });

            const mac2Col = UITableCell({"content": u.mac2, "className": "tiny-font hover"});

            mac2Col.addEventListener("click", () =>{
                this.selectedMAC2 = u.mac2;
            });

            rows.push([
                {"content": [UICountryFlag(u.country), u.name], "className": "text-left"},
                {"content": hwidCol, "bSkipTd": true},
                {"content": mac1Col, "bSkipTd": true},
                {"content": mac2Col, "bSkipTd": true},
                {"content": u.last_seen, "parse": ["date"], "className": "date tiny-font"},
                {"content": u.total_playtime, "parse": ["mmss"], "className": "mmss"},
            ]);
        }

        return rows;
    }

    renderSearchByName(){

        if(this.mode !== "name-search") return;

        new UIInfo(this.form, [`Search for HWID and MAC usage history by player name.`, UIBr(),
            `Click on a HWID, MAC1, or MAC2 to set it as your selected value for that type.`]);

        const searchRow = UIFormInputRow("Search By Name", "name-search", "text", this.nameSearch, "Search By Name...", (e) =>{

            this.nameSearch = e;

            this.nameSearchTable.updateRows(this.getNameSearchRows());
        });

        this.form.append(searchRow, UIBr());

        const tableOptions = {
            "width": 1,
            "perPage": 100,
            "headers": ["Name", "HWID", "MAC1", "MAC2", "Last Seen", "Total Playtime"]
        };

        this.nameSearchTable = new UITable(this.form, tableOptions, this.getNameSearchRows());
        
    }

    render(){

        if(!this.bActive){
            this.wrapper.className = "hidden";
        }else{
            this.wrapper.className = "";
        }

        this.form.innerHTML = "";

        this.renderCurrentData();
        this.renderSearchByName();
        this.renderOverrideHistory();
        this.renderForceByHWID();
        this.renderForceByMac();
        this.renderForceByBoth();

    }
}

class AdminRenamePlayer{

    constructor(parent, parentMode, reqQuery){

        this.parent = parent;

        this.wrapper = UIDiv();

        this.mode = reqQuery?.by ?? "ip";


        this.bAutoPreview = reqQuery.by !== undefined;
     
        this.usageData = [];
        this.hwidToNames = [];
        this.macToNames = [];
        this.bothToNames = [];
        this.playerNames = [];
        this.ipList = [];
        this.macList = [];

        this.resetPreviewData();

        this.bSelectAll = false;

        this.nameFilter = "";
        this.hwidFilter = (this.mode === "hwid" && reqQuery.target !== undefined) ? reqQuery.target : "";
        this.ipFilter = (this.mode === "ip" && reqQuery.target !== undefined) ? reqQuery.target : "";
        this.macFilter = (this.mode === "mac" && reqQuery.target !== undefined) ? reqQuery.target : "";


        this.selectedHWID = this.hwidFilter;
        this.selectedIP = this.ipFilter;
        this.selectedMAC = this.macFilter;

        this.selectedName = "";

        this.bCreatePlayer = false;

        this.parent.append(this.wrapper);

        this.bActive = parentMode === "rename";
        
        this.createElems();
        this.loadData();
      
    }

    resetPreviewData(){

        this.previewData = {"data": [],
            "uniqueHWIDs": [],
            "uniqueIps": [],
            "uniqueMacs": [],
            "uniqueMac1s": [],
            "uniqueMac2s": [],
            "uniqueNames": [],
            "historyBy": {"hwid": "", "mac": "", "ip": ""}
        };
    }

    setActive(value){
        this.bActive = value;

        this.render();
    }


    createTabs(){

        const options = [
            {"display": "Rename By HWID History", "value": "hwid"},
            {"display": "Rename By IP History", "value": "ip"},
            {"display": "Rename By MAC History", "value": "mac"},
          //  {"display": "Rename By HWID & MAC History", "value": "both"},
        ];


        this.tabs = new UITabs(this.wrapper, options, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{
            //console.log(e.detail.newTab);
            this.mode = e.detail.newTab;
            this.resetPreviewData();
            this.selectedHWID = "";
            this.selectedMAC = "";
            this.selectedIP = "";
            this.updatePreview();
            this.render();
        })
    }

    createElems(){

        new UIInfo(this.wrapper, [`Rename a player in existing data.`]);

        this.createTabs();


        this.form = UIDiv("form");


        this.wrapper.append(this.form);

        this.previewElem = UIDiv();
        this.wrapper.append(this.previewElem);
    }

    async previewChanges(hwid, mac, ip){

        try{

            if(hwid === "" && mac === "" && ip === "") return;

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({
                    "mode": "preview-force-name",
                    hwid,
                    mac,
                    ip
                })
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            this.previewData = res;
            for(let i = 0; i < this.previewData.data.length; i++){

                const d = this.previewData.data[i];
                d.selected = false;
            }

            this.updatePreview();

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Load Preview Data", err.toString());
        }
    }


    async updateSelectedEntries(){

        try{

            const toUpdate = [];

            for(let i = 0; i < this.previewData.data.length; i++){

                const d = this.previewData.data[i];

                if(d.selected){
                    toUpdate.push(d.id);
                }
            }


            if(toUpdate.length === 0){
                throw new Error(`No matches selected to rename player`);
            }

            let renameType = "";

            if(this.selectedHWID !== ""){
                renameType = "Manual By HWID";
            }

            if(this.selectedIP !== ""){
                renameType = "Manual By IP";
            }

            if(this.selectedMAC !== ""){
                renameType = "Manual BY MAC";
            }

            if(renameType === "") throw new Error(`renameType is blank`);

            new UINotification("processing", "Action In Progress", "Please Wait");

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({
                    "mode": "rename-player-by-history", 
                    renameType,
                    "rowIds": toUpdate,
                    "name": this.selectedName,
                    "bCreatePlayer": this.bCreatePlayer
                })
            });


            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            new UINotification("pass", "Success", "Player history updated successfully");
            this.resetPreviewData();
            this.updatePreview();
            await this.loadData();

        }catch(err){

            console.trace(err);

            new UINotification("error", "Failed To Rename Player", err.toString());
        }

    }

    updatePreview(){

        if(this.previewData.data.length === 0){
            this.previewElem.className = "hidden";
        }else{
            this.previewElem.className = "";
        }

        this.previewElem.innerHTML = ``;

        UIHeader(this.previewElem, "Full Match History");

        const totalMatches = this.previewData.data.length;
        const {uniqueHWIDS, uniqueIps, uniqueMacs, uniqueNames, historyBy} = this.previewData;


        const tableOptions = {
            "className": "t-width-1",
            "headers": [
                
                
                {"display": "Name"},
                {"display": "Date"},
                {"display": "HWID"},
                {"display": "IP"},        
                {"display": "Map"},
                {"display": "Playtime"},
                {"display": "Result"},
                {"display": "Selected"},
            ]
        };

        const rows = this.previewData.data.map((d, i) =>{

            const nameDisplay = UITableCell({
                "className": "text-left font-small"
            });
            nameDisplay.append(UICountryFlag(d.country), d.player_name);

            const sel = new UITrueFalse(d.selected, `select-${i}`, true, (e) =>{
        
                this.previewData.data[i].selected = e;
            });

            return [
                {"value":d.player_name.toLowerCase(), "display": nameDisplay, "bSkipTD": true},
                {"value":d.match_date, "display": toDateString(d.match_date, TIME_ZONE, true), "className": "date font-small"},   
                {"value": d.hwid.toLowerCase(), "display": d.hwid.toUpperCase(), "className": "font-small"},
                {"value": d.ip, "className": "font-small"},
                
                {"value":d.map_name.toLowerCase(), "display": d.map_name, "className": "font-small"},
                {"value":d.time_on_server, "display": MMSS(d.time_on_server), "className": "mmss"},
                {"value":d.match_result, "display": toMatchResultString(d.match_result), "className": "font-small"},
                {
                    "value": "", 
                    "display": sel.elem,
                    "bSkipTD": true
                },
            ]
        });

        const createIfNotRow = UIDiv("form-row");
        
        const createButton = new UITrueFalse(this.bCreatePlayer, "create-player", false, (e) =>{
    
            this.bCreatePlayer = e;
        })

        createIfNotRow.append(UILabel("Create Player If Name Doesn't Exist"), createButton.wrapper);


        const currentButton = UIButton("Apply Changes To Selected Data", "submit-button");
        currentButton.addEventListener("click", () =>{

            this.updateSelectedEntries();
        });

        const buttonWrapper = UIDiv("form");

        this.selectAllInput = new UITrueFalse(this.bSelectAll, "select-all", false, (e) =>{
    

            this.bSelectAll = !this.bSelectAll;

            for(let i = 0; i < this.previewData.data.length; i++){

                const d = this.previewData.data[i];
                d.selected = this.bSelectAll;
            }

            this.updatePreview();
        })


        const selectAllRow = UIDiv("form-row");
        selectAllRow.append(UILabel("Select All"), this.selectAllInput.wrapper);
        
        buttonWrapper.append(selectAllRow);

        buttonWrapper.append(createIfNotRow, currentButton);

        this.previewElem.append(buttonWrapper); 

        const previewInfoContent = [
            `Matches found for search conditions of: `
        ];

        if(historyBy.hwid !== ""){

            previewInfoContent.push(UIB("HWID"), ` of `, historyBy.hwid);

            previewInfoContent.push(UIUnorderedList([
                `HWID was used in a total of ${totalMatches} ${plural(totalMatches, "match")}.`,
                ` ${uniqueNames.length} Unique ${plural(uniqueNames.length, "name")} used.`,
                ` ${uniqueIps.length} Unique IP ${plural(uniqueIps.length, "address")} used.`,
                ` ${uniqueMacs.length} Unique MAC(MAC1 or MAC2) ${plural(uniqueMacs.length, "address")} used.`
            ]));
        }

        if(historyBy.ip !== ""){
            previewInfoContent.push(UIB("IP Address"), ` of `, historyBy.ip);
        }

        if(historyBy.mac !== ""){
            previewInfoContent.push(UIB("MAC Address"), ` of `, historyBy.mac);
        }

        const info = new UIInfo(buttonWrapper, previewInfoContent);
        const table = new TESTUITable(this.previewElem, tableOptions, rows);

    }


    async loadData(){

        try{

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({
                    "mode": "load-admin-player-names"
                })
            });

            const res = await req.json();


            if(res.error !== undefined) throw new Error(res.error);

            this.usageData = res.usage;
            this.hwidToNames = res.hwidToNames;
            this.macToNames = res.macToNames;
            this.bothToNames = res.bothToNames;
            this.playerNames = res.playerNames;
            this.ipList = res.ips;
            this.macList = res.uniqueMACs;

            if(this.bAutoPreview){

                await this.previewChanges(this.selectedHWID, "", this.selectedIP);
            }

            this.render();

        }catch(err){

            console.trace(err);
            new UINotification("error", "Failed To Load Data", err.toString());
        }
    }

    getHWIDSelectOptions(){

        const found = new Set();

        for(let i = 0; i < this.usageData.length; i++){

            const d = this.usageData[i];

            const current = d.hwid.toUpperCase();

            if(current === "N/A"){
                console.warn(`HWID is N/A skipping`);
                continue;
            }

            if(this.hwidFilter === "" && current !== ""){
                found.add(current);
                continue;
            }

            if(current === "" || this.hwidFilter === "") continue;

            if(current.includes(this.hwidFilter)){
                found.add(current);
            }
        }

        const options = [...found].map((v) =>{
            return {"display": v, "value": v}
        });


        options.sort((a, b) =>{

            a = a.value;
            b = b.value;

            if(a < b){
                return -1;
            }else if(a > b){
                return 1;
            }
            
            return 0;
        });

        options.unshift({"display": "- Please Select An Option -", "value": 0});

        return options;
    }

    getExistingNamesOptions(){

        const options = [];

        for(let i = 0; i < this.playerNames.length; i++){

            const {name} = this.playerNames[i];

            if(this.nameFilter === "" || name.toLowerCase().includes(this.nameFilter)){
                options.push({"display": name, "value": name});
            }
        }

        options.unshift({"display": "- Optional Select Existing Name -", "value": ""});

        return options;
    }


    renderHWIDForm(){

        const filterHwidRow = UIDiv("form-row");

        filterHwidRow.append(UILabel("Filter HWIDS"));

        this.filterHWIDInput = UIInput("text", "hwid-filter", this.hwidFilter, "Filter HWIDS", (e) =>{

            this.hwidFilter = e.toUpperCase();
        
            const newOptions = this.getHWIDSelectOptions();

            this.bSelectAll = false;
    
            this.hwidSelect.unselect();
            this.resetPreviewData();
            if(this.hwidFilter !== ""){
                this.previewChanges(this.hwidFilter, "", "");
            }
            this.updatePreview();
            this.hwidSelect.updateOptions(newOptions, this.hwidFilter); 
        });

        filterHwidRow.append(this.filterHWIDInput);

        const hwidRow = UIDiv("form-row");
        hwidRow.append(UILabel("HWID"));


        this.hwidSelect = new UISelect(hwidRow, this.getHWIDSelectOptions(), this.selectedHWID, (e) =>{
            
            this.selectedHWID = e.toUpperCase();
            
            //this.selectAllInput.setValue(false);
            this.bSelectAll = false;
            this.previewChanges(this.selectedHWID, "", "");
        });

        // this.hwidSelect = UISelect();

        this.form.append(filterHwidRow, hwidRow);
    }

    getIpsOptions(){

        const options = [];

        for(let i = 0; i < this.ipList.length; i++){

            const ip = this.ipList[i];

            if(ip === "") continue;

            if(this.ipFilter !== "" && !ip.includes(this.ipFilter)) continue;
            options.push({"display": ip, "value": ip});
        }

        options.unshift({"display": "- Please Select An Option - ", "value": -1});

        return options;
    }

    renderIPForm(){


        const filterRow = UIDiv("form-row");
        

        const ipFilter = UIInput("text", "ip-filter", this.ipFilter, "Filter IP addresses...", (e) =>{
            this.ipFilter = e;

            this.ipSelect.updateOptions(this.getIpsOptions(), this.ipFilter);
        });

        filterRow.append(UILabel("Filter IPs"), ipFilter);


        const ipsRow = UIDiv("form-row");
        ipsRow.append(UILabel("IP"));

        this.ipSelect = new UISelect(ipsRow, this.getIpsOptions(), this.selectedIP, (e) =>{

            this.selectedIP = e;
            this.previewChanges("", "", this.selectedIP);
        });

        this.form.append(filterRow, ipsRow);
    }

    getMacOptions(){

        const options = [];

        for(let i = 0; i < this.macList.length; i++){

            const mac = this.macList[i];

            if(this.macFilter === "" || mac.includes(this.macFilter)){
                options.push({"display": mac, "value": mac});
            }
        }

        options.sort((a,b) =>{

            a = a.value;
            b = b.value;
            if(a < b){
                return -1;
            }else if(a > b){
                return 1;
            }

            return 0;
        });

        options.unshift({"display": "- Please Select A MAC Address", "value": ""});

        return options;
    }

    renderForm(){

        this.form.innerHTML = ``;

        if(this.mode === "hwid" || this.mode === "both"){

            this.renderHWIDForm();
        }

        if(this.mode === "ip"){
            this.renderIPForm();
        }



        if(this.mode === "mac" || this.mode === "both"){
            const macFilterRow = UIDiv("form-row");
            

            const macFilterElem = UIInput("text", "filter-max", this.macFilter, "Filter MACS...", (e) =>{
                this.macFilter = e.toUpperCase();

                const newOptions = this.getMacOptions();

                this.bSelectAll = false;
    
                this.macSelect.unselect();
                this.resetPreviewData();
                if(this.macFilter !== ""){
                    this.previewChanges("", this.macFilter, "");
                }
                this.updatePreview();
                this.macSelect.updateOptions(newOptions, this.macFilter); 
            });

            macFilterRow.append(UILabel("Filter MAC Addresses"), macFilterElem);

            const macRow = UIDiv("form-row");
            macRow.append(UILabel("MAC"));

            this.macSelect = new UISelect(macRow, this.getMacOptions(), this.selectedMAC, (e) =>{

                this.selectedMAC = e;
                this.previewChanges("", this.selectedMAC, "");
            });


            this.form.append(macFilterRow, macRow);

        }


        const filterNameRow = UIDiv("form-row");
        filterNameRow.append(UILabel("Filter Existing Player Names"));
        filterNameRow.append(UIInput("text", "filter-name", this.nameFilter, "Filter names...", (e) =>{

            this.nameFilter = e.toLowerCase();
            const newOptions = this.getExistingNamesOptions();

            if(!this.existingNameSelect.updateOptions(newOptions, this.selectedName)){

                this.existingNameSelect.unselect();
                this.nameFilter = "";
               
            }
        }));


        const existingNamesRow = UIDiv("form-row");
        existingNamesRow.append(UILabel("Select An Existing Player Name"));

        this.existingNameSelect = new UISelect(existingNamesRow, this.getExistingNamesOptions(), this.selectedName, (e) =>{
     
            this.selectedName = e;
            this.newNameInput.value = this.selectedName;
        });

        const nameRow = UIDiv("form-row");
        nameRow.append(UILabel("Name To Use"));



        this.newNameInput = new UIInput("text", "new-name", this.selectedName, "Player Name...", (e) =>{
            this.selectedName = e;
        })
        nameRow.append(this.newNameInput);

        this.form.append(UIBr(),UIBr(),filterNameRow, existingNamesRow,UIBr(),UIBr(), nameRow);

    }

    render(){

        if(this.bActive){
            this.wrapper.className = ``;
        }else{
            this.wrapper.className = "hidden";
        }

        this.renderForm();
    }

}

class AdminPlayersImporterSettings{

    constructor(parent, parentMode){

        this.parent = parent;

        this.parentMode = parentMode;
        this.bActive = parentMode === "importer";
        this.bUnsavedChanges = false;
        this.bActionInProgress = false;

        this.savedSettings = [];
        this.settings = [];

        this.wrapper = UIDiv("hidden");

        

        this.content = UIDiv();
        
        this.wrapper.append(this.content);
        this.createInfo();
        
        this.createForm();
        this.parent.append(this.wrapper);

        //if(!this.bActive) return;

        this.loadData();


        
    }

    async loadData(){

        try{


            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "load-player-settings"})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            this.settings = res.settings;
            this.savedSettings = JSON.parse(JSON.stringify(res.settings));

            this.render();

        }catch(err){

            console.trace(err);
            new UINotification("error", "Failed To Load Player Settings", err.toString());
        }
    }

    createInfo(){

        new UIInfo(this.content, `These settings are applied to all logs imported no matter which server or method used.`);

        this.warning = UIDiv((this.bUnsavedChanges) ? "warning": "hidden");
        const saveButton = UIButton("Save Changes", "submit-button");
        saveButton.addEventListener("click", () =>{
            this.saveChanges();
        });
        this.warning.append("You have unsaved changes!", UIBr(), UIBr(), saveButton);
        
        this.content.append(this.warning);

        
    }

    createForm(){

        this.form = new UIDiv("form");



        this.content.append(this.form);
    }

    setActive(newActive){

        this.bActive = newActive;
        this.render();
    }

    getUnsavedChanges(){

        const found = [];

        for(let i = 0; i < this.settings.length; i++){

            const o = this.savedSettings[i];
            const n = this.settings[i];

            if(o.value !== n.value) found.push({"id": n.id, "value": n.value});
        }

        return found;
    }

    async saveChanges(){

        try{

            if(this.bActionInProgress){
                new UINotification("error", "Please Wait", "A previous action has not finished.");
                return;
            }

            this.bActionInProgress = true;

            const changes = this.getUnsavedChanges();

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "save-player-settings", changes})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            new UINotification("pass", "Success", "Changes saved successfully");

            this.savedSettings = JSON.parse(JSON.stringify(this.settings));
            this.warning.className = "hidden";
            this.bUnsavedChanges = false;

        }catch(err){

            console.trace(err);
            new UINotification("error", "Failed To Save Changes", err.toString());

        }finally{

            this.bActionInProgress = false;
        }
    }

    updateSetting(id, value){


        for(let i = 0; i < this.settings.length; i++){

            const s = this.settings[i];

            if(s.id === id){
                s.value = value;
                break;
            }
        }

        //check for other changes as well and update warning

        for(let i = 0; i < this.settings.length; i++){

            const oldS = this.savedSettings[i];
            const newS = this.settings[i];

            if(oldS.value !== newS.value){

                this.bUnsavedChanges = true;
                this.warning.className = "warning";
                return;
            }
        }

        this.bUnsavedChanges = false;
        this.warning.className = "hidden";
    }

    render(){

        if(!this.bActive){
            this.wrapper.className = "hidden";
        }else{
            this.wrapper.className = "";
        }

        this.form.innerHTML = "";

        for(let i = 0; i < this.settings.length; i++){

            const s = this.settings[i];

            const row = UIDiv("form-row");
            row.append(UILabel(s.name));

            if(s.value_type === "bool"){

                const tf = new UITrueFalse(s.value, `row-${i}`, false, (e) =>{
                    this.updateSetting(s.id, e);
                });

                row.append(tf.elem);
            }
            
            this.form.append(row);
        }
    }
}

class AdminPlayersWeaponsRecalculator{

    constructor(parent, parentMode){

        this.parent = parent;

        this.bActive = parentMode === "recalc-weapon-totals";

        this.wrapper = UIDiv();
        this.parent.append(this.wrapper);
        this.createElems();
        this.render();
    }

    async recalculate(){

        try{

            this.button.className = "hidden";

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "recalculate-player-weapon-totals"})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);
            new UINotification("pass", "Success", "Player weapon totals recalculated successfully.");

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Recalculate Weapon Totals", err.toString());
        }finally{

            this.button.className = "submit-button";
        }
    }

    createElems(){

        this.info = new UIInfo(this.wrapper, [
            "Recalculate player weapon totals for all gametypes and maps.",
            UIBr(),
            `In update version 2.6.0 map totals and additional stat types where added, 
            you can run this tool to generate the missing data without the need for reimporting logs.`
        ]);

        this.form = UIDiv("form");

        this.button = UIButton("Recalculate Totals", "submit-button");

        this.button.addEventListener("click", () =>{

            this.recalculate();
        });

        this.form.append(this.button);
        this.wrapper.append(this.form);
    }

    setActive(value){

        this.bActive = value;
        this.render();
    }

    render(){

        if(!this.bActive){

            this.wrapper.className = "hidden";
            return;
        }else{
            this.wrapper.className = "";
        }

    }
}


class AdminPlayersTotalsRecalculator{

    constructor(parent, parentMode){

        this.parent = parent;

        this.bActive = parentMode === "recalculate";

        this.wrapper = UIDiv();
        this.parent.append(this.wrapper);
        this.createElems();
        this.render();
    }


    async recalculate(){

        try{

            const req = await fetch(`/admin`, {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "recalculate-players-totals"})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            new UINotification("pass", `Player Totals Recalculated`, `Player totals recalculated successfully`);

        }catch(err){
            console.trace(err);
            new UINotification("error", `Failed To Recalculate Player Totals`, err.toString());
        }
    }


    createElems(){

        this.info = new UIInfo(this.wrapper, [
            "Recalculate all player totals",
            
        ]);

        this.form = UIDiv("form");

        this.button = UIButton("Recalculate Totals", "submit-button");

        this.button.addEventListener("click", () =>{
            this.recalculate();
        });

        this.form.append(this.button);
        this.wrapper.append(this.form);
    }

    setActive(value){

        this.bActive = value;
        this.render();
    }

    render(){

        if(!this.bActive){

            this.wrapper.className = "hidden";
            return;
        }else{
            this.wrapper.className = "";
        }

    }
}

class AdminPlayersManager{

    constructor(parent, reqQuery){

        this.parent = document.querySelector(parent);

        this.wrapper = UIDiv();
        
        this.parent.append(this.wrapper);

        this.reqQuery = reqQuery;
        this.mode = reqQuery?.sub ?? "rename";

        this.importerSettings = new AdminPlayersImporterSettings(this.parent, this.mode);
        this.renamePlayer = new AdminRenamePlayer(this.parent, this.mode, reqQuery);
        this.forceNameManager = new AdminPlayerForceName(this.parent, this.mode);
        this.playerWeaponsRecalculator = new AdminPlayersWeaponsRecalculator(this.parent, this.mode);
        this.recalculateAll = new AdminPlayersTotalsRecalculator(this.parent, this.mode);

        UIHeader(this.wrapper, "Player Manager");

        this.createTabs();
        this.content = UIDiv();

        this.wrapper.append(this.content);

        this.render();
    }

    createTabs(){

        const tabOptions = [
            {"display": "Importer Settings", "value": "importer"},
            {"display": "Rename Player", "value": "rename"},
            {"display": "Force Player Name", "value": "force-name"},
            {"display": "Recalculate Player Totals", "value": "recalculate"},
            {"display": "Recalculate Player Weapon Totals", "value": "recalc-weapon-totals"},
        ];

        this.tabs = new UITabs(this.wrapper, tabOptions, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{

            this.forceNameManager.setActive(e.detail.newTab === "force-name");
            this.importerSettings.setActive(e.detail.newTab === "importer");
            this.playerWeaponsRecalculator.setActive(e.detail.newTab === "recalc-weapon-totals");
            this.recalculateAll.setActive(e.detail.newTab === "recalculate");
            this.renamePlayer.setActive(e.detail.newTab === "rename");
       
            
            this.mode = e.detail.newTab;
            
        });
    }


    renderForceName(){

        if(this.mode !== "force-name") return;

        this.forceNameManager.render();
    
    }

    renderImporterSettings(){

        if(this.mode !== "importer") return;

        this.importerSettings.render();
    }

    renderRecalculateWeapons(){

        if(this.mode !== "recalc-weapon-totals") return;

        this.playerWeaponsRecalculator.render();
    }

    renderRecalculateAll(){

        if(this.mode !== "recalculate") return;

        this.recalculateAll.render();

    }


    renderRename(){

        if(this.mode !== "rename") return;
        this.renamePlayer.render();
    }

    render(){

        this.content.innerHTML = ``;

        this.renderImporterSettings();
        this.renderForceName();
        this.renderRecalculateWeapons();
        this.renderRecalculateAll();
        this.renderRename();
    }
}


class AdminSeasonsManager{

    constructor(parent){

        this.parent = document.querySelector(parent);

        this.wrapper = UIDiv();
        this.mode = "automatic";

        this.data = {
            "seasons": []
        };

        this.savedSeasonsSettings = {};
        this.seasonsSettings = {};
        this.timeFrameOptions = [];

        UIHeader(this.wrapper, "Seasons Manager");
        this.content = UIDiv();
        
        this.parent.append(this.wrapper);

        this.createName = "";
        this.createStartDate = new Date().toISOString();
        this.createEndDate = new Date().toISOString();
        this.selectedSeason = -1;
        this.editSeason = {
            "name": "",
            "startDate": new Date().toISOString(),
            "endDate": new Date().toISOString()
        };

        this.bActionInProgress = false;

        this.createTabs();
        this.wrapper.append(this.content);
        this.init();
        
    }

    async init(){

        await this.loadSettings();
        await this.loadData();
    }

    getSeasonById(id){

        for(let i = 0; i < this.data.seasons.length; i++){

            const d = this.data.seasons[i];
            if(d.id === id) return d;
        }
        return null;
    }

    createTabs(){

        const options = [
            {"display": "List", "value": "list"},
            {"display": "Automatic Seasons", "value": "automatic"},
            {"display": "Create Season", "value": "create"},
            {"display": "Edit Season", "value": "edit"},
            {"display": "Recalculate Season", "value": "recalculate"}
        ];

        this.tabs = new UITabs(this.wrapper, options, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{
            this.mode = e.detail.newTab;
            if(this.mode === "edit" || this.mode === "recalculate") this.selectedSeason = -1;
            this.render();
        });
    }

    async loadSettings(){

        try{

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "load-seasons-settings"})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);
            this.savedSeasonsSettings = JSON.parse(JSON.stringify(res.data));
            this.seasonsSettings = res.data;
            this.timeFrameOptions = res.timeFrames;

        }catch(err){

            console.trace(err);
            new UINotification("error", "Failed To Load Seasons Settings", err.toString());
        }
    }

    async loadData(){

        try{

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "load-seasons"})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);
            this.data.seasons = res.data;

            this.render();

        }catch(err){

            console.trace(err);
            new UINotification("error", "Failed To Load Data", err.toString());
        }
    }

    renderSeasonsList(){

        if(this.mode !== "list") return;

        new UIInfo(this.content, [
            `Seasons that have been created.`
        ]);
        const tableOptions = {
            "className": "t-width-1",
            "headers": [
                {"display": "Name"},
                {"display": "Start Date"},
                {"display": "End Date"},
                {"display": "Total Matches"},
                {"display": "Total Playtime"},
                {"display": "Total Players"},
            ]
        };

        const rows = this.data.seasons.map((s) =>{

            return [
                {"display": s.name, "value": s.name.toLowerCase(), "className": "text-left"},
                {"display": toDateString(s.start_date, TIME_ZONE, true), "value": s.start_date, "className": "date"},
                {"display": toDateString(s.end_date, TIME_ZONE, true), "value": s.end_date, "className": "date"},
                {"value": s.total_matches},
                {"value": s.total_playtime, "display": toPlaytime(s.total_playtime), "className": "playtime"},
                {"value": s.total_players}
            ];
        });

        new TESTUITable(this.content, tableOptions, rows);

    }


    async createSeason(){

        try{

            if(this.bActionInProgress){
                new UINotification("warning", "Please Wait", `A previous action is still being processed.`);
                return;
            }

            if(this.createName === "") throw new Error(`Season name can't be an empty string`);

            if(this.createEndDate <= this.createStartDate){
                throw new Error(`The season end date must be later than the start date.`);
            }

            this.bActionInProgress = true;

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({
                    "mode": "create-season",
                    "name": this.createName,
                    "startDate": this.createStartDate,
                    "endDate": this.createEndDate
                })
            });

            const res = await req.json();

            if(res.error !== undefined){

                if(res.conflicts !== undefined) console.log(res.conflicts);
                throw new Error(res.error);
            }

            

            new UINotification("pass", "Season Created", `Season successfully created.`);
            await this.loadData();

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Create Season", err.toString());
        }finally{

            this.bActionInProgress = false;
        }
    }

    async saveSeasonChanges(){

        try{

            if(this.bActionInProgress){
                new UINotification("warning", "Please Wait", `A previous action is still being processed.`);
                return;
            }

            if(this.editSeason.name === "") throw new Error(`Season name can't be an empty string`);

            if(this.editSeason.startDate >= this.editSeason.endDate){
                throw new Error(`The season end date must be later than the start date.`);
            }
  

            this.bActionInProgress = true;

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({
                    "mode": "edit-season",
                    "season": this.selectedSeason,
                    "name": this.editSeason.name,
                    "startDate": new Date(this.editSeason.startDate),
                    "endDate": new Date(this.editSeason.endDate)
                })
            });

            const res = await req.json();

            if(res.error !== undefined){

                if(res.conflicts !== undefined) console.log(res.conflicts);
                throw new Error(res.error);
            }

            

            new UINotification("pass", "Changes Saved", `Season updated successfully.`);
            await this.loadData();

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Edit Season", err.toString());
        }finally{

            this.bActionInProgress = false;
        }
    }

    async deleteSeason(){

        try{

            if(this.bActionInProgress){
                new UINotification("warning", "Please Wait", `A previous action is still being processed.`);
                return;
            }

            this.bActionInProgress = true;

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "delete-season", "season": this.selectedSeason})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            new UINotification("pass", "Success", `Season deleted successfully.`);

            this.selectedSeason = -1;
            await this.loadData();

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Delete Season", err.toString());
        }finally{
            this.bActionInProgress = false;
        }
    }

  

    renderCreateSeason(){

        if(this.mode !== "create") return;

        new UIInfo(this.content, [`Create a new season.`]);

        const form = UIDiv("form");

        const nameRow = UIDiv("form-row");
        nameRow.append(UILabel("Season Name"));


        const nameInput = UIInput("text", "season-name", this.createName, "Season Name", (e) =>{
    
            this.createName = e;
        });

        nameRow.append(nameInput);


        const startRow = UIDiv("form-row");

        startRow.append(UILabel("Start Date (UTC)"));


        const startInput = UIInput("datetime-local", "start-date", stripISOSecondsAndMS(this.createStartDate), "start date", (e) =>{
            
            const value = new Date(`${e}:00Z`).toISOString();

            console.log(value);

            this.createStartDate = value;
        
        });

        startRow.append(startInput);


        const endInput = UIInput("datetime-local", "end-date", stripISOSecondsAndMS(this.createEndDate), "end date", (e) =>{
            
            try{

                const value = new Date(`${e}:59.999Z`).toISOString();
                this.createEndDate = value;

            }catch(err){

                if(err.name === "RangeError"){
     
                    endInput.value = stripISOSecondsAndMS(this.createEndDate);
                }
            }

        });

        
        
        const endRow = UIDiv("form-row");
        endRow.append(UILabel("End Date (UTC)"), endInput);

        form.append(nameRow, startRow, endRow);


        const button = UIButton("Create Season", "submit-button");

        button.addEventListener("click", () =>{
            this.createSeason();
        });
        form.append(button);
        this.content.append(form);
    }


    getSeasonOptions(){

        const seasonOptions = this.data.seasons.map((s) =>{
            return {"display": s.name, "value": s.id}
        });

        seasonOptions.sort((a, b) =>{

            a = a.display.toLowerCase();
            b = b.display.toLowerCase();
            if(a > b){
                return 1;
            }else if(a < b){
                return -1;
            }

            return 0;
        });

        seasonOptions.unshift({"display": "- Please Select A Season -", "value": -1});

        return seasonOptions;
    }

    renderEditSeason(){

        if(this.mode !== "edit") return;

        new UIInfo(this.content, [UIUnorderedList([
            "Edit an existing season.",
            `Existing data will automatically be adjusted to any date changes.`])
        ]);


        const form = UIDiv("form");

        const selectRow = UIDiv("form-row");
        selectRow.append(UILabel("Selected Season"));

        const seasonOptions = this.getSeasonOptions();

        const dropDown = new UISelect(selectRow, seasonOptions, this.selectedSeason, (newValue) =>{

            this.selectedSeason = parseInt(newValue);

            const seasonInfo = this.getSeasonById(this.selectedSeason);
     
            if(seasonInfo === null && this.selectedSeason !== -1){

                throw new Error(`Failed to find data`);

            }else if(this.selectedSeason === -1){

                this.editSeason = {
                    "name": "",
                    "startDate": new Date().toISOString(),
                    "endDate": new Date().toISOString()
                };
                this.editNameInput.value = "";
                this.editStartDateInput.value = stripISOSecondsAndMS(this.editSeason.startDate);
          
                this.editEndDateInput.value = stripISOSecondsAndMS(this.editSeason.endDate);
                return;
            }

            this.editNameInput.value = seasonInfo.name;
         
            this.editStartDateInput.value = stripISOSecondsAndMS(seasonInfo.start_date);
          
            this.editEndDateInput.value = stripISOSecondsAndMS(seasonInfo.end_date);
          
            this.editSeason.name = seasonInfo.name;
            this.editSeason.startDate = seasonInfo.start_date;
            this.editSeason.endDate = seasonInfo.end_date;
        });


        
        this.editNameRow = UIDiv("form-row");
        this.editNameRow.append(UILabel("Name"));
        this.editNameInput = UIInput("text", "season-name", this.editSeason.name, "Season Name....", (newValue) =>{
            this.editSeason.name = newValue;
        });
  

        this.editNameRow.append(this.editNameInput);


        this.editStartDateRow = UIDiv("form-row");
        this.editStartDateRow.append(UILabel("Start Date (UTC)"));
        this.editStartDateInput = UIInput("datetime-local", "start-date", stripISOSecondsAndMS(this.editSeason.startDate), "Start Date", (e) =>{
            
            this.editSeason.startDate = new Date(`${e}:00Z`).toISOString();
        });
   
        this.editStartDateRow.append(this.editStartDateInput);

        this.editEndDateRow = UIDiv("form-row");
        this.editEndDateRow.append(UILabel("End Date (UTC)"));
        this.editEndDateInput = UIInput("datetime-local", "start-date", stripISOSecondsAndMS(this.editSeason.endDate), "End Date", (e) =>{
            
            this.editSeason.endDate = new Date(`${e}:59.999Z`).toISOString();
        });
      
        this.editEndDateRow.append(this.editEndDateInput);

        this.saveEditButton = UIButton("Save Changes", "submit-button");

        this.saveEditButton.addEventListener("click", () =>{

            this.saveSeasonChanges();
        });

        form.append(selectRow, UIBr(), this.editNameRow, this.editStartDateRow, this.editEndDateRow, this.saveEditButton);

        this.content.append(form);


        UIHeader(this.content, "Delete Selected Season");
        const deleteForm = UIDiv("form");
        new UIInfo(deleteForm, [UIUnorderedList([
            [`Deleting a season `, UIB("will not delete"),` any match data.`],
            [`Matches that where assigned to the season will have their seasonId change to 0(no season).`],
            `All totals, rankings, records, ctf league data for the season will be deleted.`
        ])]);

        const deleteButton = UIButton("Delete Season","delete-button");
        deleteButton.addEventListener("click", () =>{
            this.deleteSeason();
        });
        deleteForm.append(deleteButton);
        this.content.append(deleteForm);
    }

    async recalculateSeason(){

        try{

            if(this.bActionInProgress){
                new UINotification("warning", "Action In Progress", `Please wait for previous action to finish`);
                return;
            }

            this.bActionInProgress = true;

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "recalculate-season", "season": this.selectedSeason})
            });

            const res = await req.json();
    
            if(res.error !== undefined) throw new Error(res.error);
            new UINotification("pass", "Success", `Season recalculated successfully`);
            
            await this.loadData();

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Recalculate Seasons", err.toString());
        }finally{

            this.bActionInProgress = false;
        }
    }

    renderRecalculateSeason(){

        if(this.mode !== "recalculate") return;

        new UIInfo(this.content, [UIUnorderedList([
            `Create season data from existing data without the need of reimporting logs.`,
            `Previously imported matches will automatically be assigned to the season if applicable.`
        ])]);

        const form = UIDiv("form");
        const seasonRow = UIDiv("form-row");

        seasonRow.append(UILabel("Selected Season"));

        const seasonOptions = this.getSeasonOptions();

        seasonOptions.unshift({"display": "All Time Data", "value": 0});

        new UISelect(seasonRow, seasonOptions, this.selectedSeason, (e) =>{
            this.selectedSeason = parseInt(e);
        });

        form.append(seasonRow);

        const button = UIButton("Recalculate Season","submit-button");

        button.addEventListener("click", () =>{
            this.recalculateSeason();
        });

        form.append(button);

        this.content.append(form);
    }

    getUnsavedSettings(){

        const found = [];

        const keys = Object.keys(this.savedSeasonsSettings);

        for(let i = 0; i < keys.length; i++){

            const k = keys[i];

            const saved = this.savedSeasonsSettings[k];
            const current = this.seasonsSettings[k];

            if(saved.value !== current.value) found.push(current);
        }

        return found;
    }

    async saveSettings(){

        try{

            if(this.bActionInProgress){
                new UINotification("warning", "Action In Progress", `Please wait for previous action to finish`);
                return;
            }

            this.bActionInProgress = true;

            const changes = this.getUnsavedSettings();

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "save-seasons-settings", changes})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);


            await this.loadSettings();
            
            this.render();

        }catch(err){

            console.trace(err);
            new UINotification("error", "Failed To Save Setting Changes", err.toString());

        }finally{
            this.bActionInProgress = false;
        }
    }

    renderUnsavedChanges(){

        const settings = this.getUnsavedSettings();

        this.unsavedChangesElem.className = (settings.length > 0) ? "warning" : "hidden";

        this.unsavedChangesElem.innerHTML = ``;

        this.unsavedChangesElem.append(`You have ${settings.length} unsaved setting changes.`);

        this.saveButton = UIButton("Save Changes", "submit-button");
        this.saveButton.addEventListener("click", () =>{

            this.saveSettings();
        });
        this.unsavedChangesElem.append(this.saveButton);
    }


    async deleteAllSeasonsCreateAutoSeasons(){

        try{

            if(this.bActionInProgress){

                new UINotification("warning", "Please Wait", "A previous action has not finished.");
                return;
            }

            this.bActionInProgress = true;

            new UINotification("note", "Creating New Seasons", "Seasons are being created, you can leave this area of the site and the process will continue.");

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({
                    "mode": "delete-all-seasons-create-auto-seasons"
                })
            })

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            this.bActionInProgress = false;

            new UINotification("pass", "Created New Seasons", "All seasons have been successfully created.");

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Delete All Seasons & Create Auto Seasons", err.toString());
        }
    }

    renderDeleteAllCreateAutoSeasons(){

        UIHeader(this.content, "Delete All Seasons And Create Automatic Seasons");

        const infoContent = [
            UIUnorderedList([
                `This process will delete all existing seasons data, and then create new seasons data defined by the settings above.`,
                `No match data will be deleted.`
            ])
        ];

        const info = new UIInfo(this.content, infoContent);

        const form = UIDiv("form text-center");
        const button = UIButton(`Delete All Seasons And Create New Auto Seasons Data`,"delete-button");

        button.addEventListener("click", () =>{
            this.deleteAllSeasonsCreateAutoSeasons();
        })
        form.append(button);
        this.content.append(form);


    }
    renderAutomaticSeasons(){

        if(this.mode !== "automatic") return;

        this.unsavedChangesElem = UIDiv("warning");
        this.content.append(this.unsavedChangesElem);

        this.renderUnsavedChanges();

        

        const infoContent = [
            UIUnorderedList([`Enable or disable automatic seasons creation.`,
            `If automatic seasons are enabled and no matches where played during a timeframe that season will not be created.`])
            
        ];
        new UIInfo(this.content, infoContent);

        const form = UIDiv("form");

        const enabledRow = UIDiv("form-row");

        const autoTF = new UITrueFalse(this.seasonsSettings["Automatic Seasons"].value === "true", "auto-seasons", false, (e) =>{
            this.seasonsSettings["Automatic Seasons"].value = e.toString();

            this.renderUnsavedChanges();
        });

        enabledRow.append(UILabel("Automatic Season Creation"), autoTF.wrapper);
        
        const timeRow = UIDiv("form-row");
        timeRow.append(UILabel("Automatic Time Frame Interval"));

        const timeOptions = this.timeFrameOptions.map((t) =>{
            return {"display": t.name, "value": t.value};
        });

        new UISelect(timeRow, timeOptions, this.seasonsSettings["Automatic Seasons Timeframe"].value, (e) =>{
            this.seasonsSettings["Automatic Seasons Timeframe"].value = e;
            this.renderUnsavedChanges();
        });

        form.append(enabledRow, timeRow);

        this.content.append(form);


        this.renderDeleteAllCreateAutoSeasons();


    }

    render(){
        

        this.content.innerHTML = ``;
        this.renderSeasonsList();
        this.renderAutomaticSeasons();
        this.renderCreateSeason();
        this.renderEditSeason();
        this.renderRecalculateSeason();
    }
}

class UIPlayerProfileManager{

    constructor(parent, basicInfo){

        this.parent = document.querySelector(parent);
        this.basicInfo = basicInfo;

        this.playerId = this.basicInfo.id;

        this.mode = "general";

        if(this.playerId === undefined) throw new Error(`playerId is undefined`);

        this.data = [];
        //don't load this until switching to tab
        this.playerHistory = [];

        this.wrapper = UIDiv();
        UIHeader(this.wrapper, "Admin Player Manager")
        this.parent.append(this.wrapper);

        this.createTabs();

        this.content = UIDiv();
        this.wrapper.append(this.content);

        this.loadData();
    }

    createTabs(){

        const options = [
            {"display": "General Summary", "value": "general"},
            {"display": "HWIDS", "value": "hwid"},
            {"display": "IPS", "value": "ip"},
            {"display": "History", "value": "history"}
        ];

        this.tabs = new UITabs(this.wrapper, options, this.mode);

        this.tabs.wrapper.addEventListener("tabChanged", (e) =>{
            this.mode = e.detail.newTab;
            this.render();
        });
        this.wrapper.append();
    }

    async loadData(){

        try{

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "load-player-profile", "id": this.playerId})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            this.data = res.data;

            this.uniqueHWIDS = new Set();
            this.uniqueIps = new Set();

            for(let i = 0; i < res.data.uniqueTypesToPlayerId.length; i++){

                const d = res.data.uniqueTypesToPlayerId[i];

                if(d.type === "ip"){
                    this.uniqueIps.add(d.value);
                }else if(d.type === "hwid"){
                    this.uniqueHWIDS.add(d.value);
                }
            }

            this.uniqueHWIDS = [...this.uniqueHWIDS];
            this.uniqueIps = [...this.uniqueIps];
       

            this.render();

        }catch(err){

            console.trace(err);
            new UINotification("error", "Failed To Fetch Data", err.toString());
        }
    }

    renderUsedUnique(type){


        const infoContent = [];

        if(type === "ip"){
           infoContent.push(`Unique IPs linked to this player name via match data.`);
        }else if(type === "hwid"){
            infoContent.push(`Unique HWIDs linked to this player name via match data.`);
        }

        new UIInfo(this.content, infoContent);

        const tableOptions = {
            "className": "t-width-1",
            "headers": [
                type.toUpperCase(), "First Used", 
                "Last Used", "Total Uses",
                "Playtime"
            ].map((h) =>{ return {"display": h}})
        };


        const rows = [];

        for(let i = 0; i < this.data.uniqueTypesToPlayerId.length; i++){

            const d = this.data.uniqueTypesToPlayerId[i];

            if(d.type !== type) continue;


            let valueData = {"display": d.value, "value": d.value};

            if(type === "hwid"){
                valueData.url =`/admin/?mode=players&sub=rename&by=hwid&target=${d.value}`
                valueData.utlTarget = "_blank"
            }else if(type === "ip"){
                valueData.url =`/admin/?mode=players&sub=rename&by=ip&target=${d.value}`
                valueData.utlTarget = "_blank"
            }
            rows.push([
                valueData,
                {"display": toDateString(d.first_used, TIME_ZONE, true), "value": d.first_used, "className": "date"},
                {"display": toDateString(d.last_used, TIME_ZONE, true), "value": d.last_used, "className": "date"},
                {"value": d.uses},
                {"value": d.total_playtime, "display": toPlaytime(d.total_playtime), "className": "playtime"},
            ]);
        }

        new TESTUITable(this.content, tableOptions, rows);
    }

    renderGeneral(){


        const listContent = [
            [`Last Active: `, toDateString(this.basicInfo.last_active, TIME_ZONE, true)],
            [`Unique IPs Used: `, UIB(this.uniqueIps.length)],
            [`Unique HWIDs Used: `, UIB(this.uniqueHWIDS.length)],
        ];

        const form = UIDiv("form");
        form.append(UIUnorderedList(listContent));
        new UIInfo(this.content, [form]);
   
    }


    async loadHistory(){

        try{

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "load-player-profile-history", "id": this.playerId})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);


            this.playerHistory = res;

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Load History", err.toString());
        }
    }

    async renderHistory(){

        await this.loadHistory();

        new UIInfo(this.content, [
            `View recent activity associated to this player name, clicking on an ip, 
            hwid, or mac address will open the admin page in another tab.`
        ]);

        const tableOptions = {
            "className": "t-width-1",
            "sortBy": 0,
            "bAscOrder": false,
            "perPage": 50,
            "headers": [
                "Date", "IP", "HWID", "MAC1", "MAC2"
            ].map((h) => { return {"display": h}})
        }

        const rows = this.playerHistory.map((p) =>{

            const matchLink = document.createElement("a");
            matchLink.href = `/season/0/match/${p.match_id}`;
            matchLink.target = "_blank";
            matchLink.append(toDateString(p.match_date, TIME_ZONE, true));

            const urlTarget = "_blank";

            const urlBase = "/admin/?mode=players&sub=rename&by="

            return [
                {
                    "display": matchLink,
                    "value": p.match_date,
                    "className": "date"
                },
                {
                    "url": `${urlBase}ip&target=${p.ip}`,
                    urlTarget,
                    "value": p.ip,
                    "display": [UICountryFlag(p.country), p.ip]
                }, 
                {
                    "url": `${urlBase}hwid&target=${p.hwid}`,
                    urlTarget,
                    "value": p.hwid,
                    "className": "font-small"
                },
                {
                    "url": `${urlBase}mac&target=${p.mac1}`,
                    urlTarget,
                    "value": p.mac1,
                    "className": "font-small"
                },
                {
                    "url": `${urlBase}mac&target=${p.mac2}`,
                    urlTarget,
                    "value": p.mac2,
                    "className": "font-small"
                }
                
            ];
        });

        new TESTUITable(this.content, tableOptions, rows)

    }

    render(){

        this.content.innerHTML = ``;

        if(this.mode === "hwid" || this.mode === "ip"){
            this.renderUsedUnique(this.mode);
        }else if(this.mode === "general"){
            this.renderGeneral();
        }else if(this.mode === "history"){
            this.renderHistory();
        }
    }
}

class AdminInstallHistory{

    constructor(parent){

        this.parent = document.querySelector(parent);

        this.wrapper = UIDiv();
        this.data = [];
        
        UIHeader(this.wrapper, "Installer History");

        this.parent.append(this.wrapper);

        this.loadData();
    }

    async loadData(){

        try{

            const req = await fetch("/admin", {
                "headers": {"Content-type": "application/json"},
                "method": "POST",
                "body": JSON.stringify({"mode": "install-history"})
            });

            const res = await req.json();

            if(res.error !== undefined) throw new Error(res.error);

            this.data = res;

            this.render();

        }catch(err){
            console.trace(err);
            new UINotification("error", "Failed To Fetch Data", err.toString());
        }
    }

    render(){
        
        const tableOptions = {
            "headers": ["Version", "Started", "Ended", "Time Took", "Outcome", "Error Message"].map((h) =>{
                return {"display": h}
            })
        };

        const rows = this.data.map((d) =>{

            let colorClass = "team-none";

            if(d.outcome === "pass"){
                colorClass = "team-green";
            }else if(d.outcome === "fail"){
                colorClass = "team-red";
            }

            return [
                {"display": d.version, "value": d.version.toLowerCase()},
                {"display": toDateString(d.start_date,TIME_ZONE), "value": d.start_date},
                {"display": toDateString(d.end_date,TIME_ZONE), "value": d.end_date},
                {"display": toPlaytime(d.time_took, true), "value": d.time_took},
                {"display": d.outcome.toUpperCase(), "value": d.outcome.toLowerCase(), "className": colorClass},
                {"display": d.error_message, "value": d.error_message.toLowerCase()},
            ];
        }); 

        new TESTUITable(this.wrapper, tableOptions, rows);
    }
}