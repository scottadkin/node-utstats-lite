import { createRandomString, removeUNR } from "../generic.mjs";
import { mapSetBGametype, updateMap } from "../maps.mjs";
import { bImportRandomizeNames } from "../../config.mjs";

export class Map{

    constructor(){

        this.name = "";
    }

    parseLine(line){

        const reg = /^(.+?)\t(.+)$/i;
        const result = reg.exec(line);

        if(result === null) return;

        const type = result[1].toLowerCase();
        const value = result[2];

        if(type === "name"){
            this.name = removeUNR(result[2]);
        }
    }


    setId(){

        if(bImportRandomizeNames){
            this.name = createRandomString(20);
        }
        
        this.id = updateMap(this.name);
    }



    setBCTF(){

        mapSetBGametype("ctf", this.id, true)
    }

    setBDom(){

        mapSetBGametype("dom", this.id, true);
    }

}