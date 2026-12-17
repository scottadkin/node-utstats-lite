import { updateServer } from "../servers.mjs";
import { bImportRandomizeNames } from "../../config.mjs";
import { createRandomString } from "../generic.mjs";

export class Server{

    constructor(){

        this.name = "server name";
        this.ip = "";
        this.port = 7777;
    }

    setId(){

        if(bImportRandomizeNames){
            this.name = `${createRandomString(1)}${this.name}`;
        }
        this.id = updateServer(this.name, this.ip, this.port);
    }

}