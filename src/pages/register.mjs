import { getCategorySettings, getSiteWideTimeZone } from "../siteSettings.mjs";

export function renderRegisterPage(req, res, userSession){

    try{

        const brandingSettings = getCategorySettings("Branding");
        const title = `Register - ${brandingSettings?.["Site Name"] ?? "Node UTStats Lite"}`;
        const timeZone = getSiteWideTimeZone();

        res.render("register.ejs",{
            req,
            "host": req.headers.host,
            timeZone,
            title,
            "meta": {"description": "Login", "image": "images/maps/default.jpg"},
            userSession
        });

    }catch(err){
        res.send(`Error: ${err.toString()}`);
    }
    
}