import {sqliteInstall} from "./src/sqliteInstall.mjs";


export function install(){



    sqliteInstall(false);


    process.exit();
}

install();

