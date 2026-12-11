## Classic UTStats Support Mutators
This is a basic mutator that you can run with the original UTStats mutators that will add the HWID, MAC1, and MAC2 to the stats logs. 
You may want to use the original utstats mutators to have the full weapon damage,accuracy stats.

**You can not run the original utstats mutators with the main utstatslite mutator, logs will fail to be created.**


## Server Packages
```ini
ServerPackages=UTStatsLiteLogHWIDMACs
ServerActors=UTStatsLiteLogHWIDMACs.UTStatsLiteLogHWIDMACsSA
```