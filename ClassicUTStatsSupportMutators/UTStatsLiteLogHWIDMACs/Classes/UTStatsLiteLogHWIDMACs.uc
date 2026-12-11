class UTStatsLiteLogHWIDMACs expands Mutator;

struct nPlayer{
	var int id;
	var string HWID;
	var string MAC1;
	var string MAC2;
	var bool bBot;
};

var nPlayer nPlayers[255];

function printLog(string s){
	Level.Game.LocalLog.LogEventString(Level.Game.LocalLog.GetTimeStamp() $ Chr(9) $ s);
}

function int getPlayerIndex(PlayerReplicationInfo p){

	local int i;

	for(i = 0; i < 255; i++){

		if(nPlayers[i].id == p.PlayerID){
			return i;
		}
	}

	return -1;
}

function int insertNewPlayer(Pawn p){
	
	local int i;

	for(i = 0; i < 255; i++){
		
		if(nPlayers[i].id == -1){

			nPlayers[i].id = p.PlayerReplicationInfo.PlayerID;
			nPlayers[i].HWID = "";
			nPlayers[i].MAC1 = "";
			nPlayers[i].MAC2 = "";
			nPlayers[i].bBot = p.PlayerReplicationInfo.bIsABot;
					
			return i;
		}
	}

	return -1;
}


function int getPlayerIndexById(int TargetId){

	local int i;
	
	for(i = 0; i < 255; i++){
	
		if(nPlayers[i].id == -1) return -1;
		
		if(nPlayers[i].id == TargetId) return i;
		
	}
	
	return -1;
}



function setPlayerHWIDMACS(int PlayerIndex, string HWID, string MAC1, string MAC2){

	local int PlayerId;

    //we only really care about the HWID, macs are just an extra for merge players on website
	if(nPlayers[PlayerIndex].HWID == "" && HWID != ""){
	
		nPlayers[PlayerIndex].HWID = HWID;	
		nPlayers[PlayerIndex].MAC1 = MAC1;	
		nPlayers[PlayerIndex].MAC2 = MAC2;	
		PlayerId = nPlayers[PlayerIndex].id; 	
		printLog("nstats" $Chr(9)$ "HWID" $Chr(9) $ PlayerId $Chr(9)$ HWID);	
		printLog("nstats" $Chr(9)$ "MAC1" $Chr(9) $ PlayerId $Chr(9)$ MAC1);	
		printLog("nstats" $Chr(9)$ "MAC2" $Chr(9) $ PlayerId $Chr(9)$ MAC2);	
		return;
	}
	
}


function checkPlayerHWID(int TargetPlayerIndex){
	
	local Actor ACEActor;
	local string HWID;
    local string MAC1;
    local string MAC2;
	local int PlayerId;
	local nPlayer TargetPlayer;
	
	
	if(TargetPlayerIndex == -1) return;
	
	TargetPlayer = nPlayers[TargetPlayerIndex];
	
	if(TargetPlayer.bBot) return;
	//HWID already set
	if(TargetPlayer.HWID != "") return;
	
	
	foreach AllActors(class'Actor', ACEActor){
	
		if(ACEActor.IsA('IACECheck')){
		
			PlayerId = int(ACEActor.GetPropertyText("PlayerId"));
			
			if(TargetPlayer.id == PlayerId){
				
				HWID = ACEActor.GetPropertyText("HWHash");
                MAC1 = ACEActor.GetPropertyText("UTDCMacHash");
				MAC2 = ACEActor.GetPropertyText("MACHash");
				
				
				setPlayerHWIDMACS(TargetPlayerIndex, HWID, MAC1, MAC2);
				return;
			}
		}
	}
}


function backupCheckPlayerHWID(){

	local int i;
	local nPlayer currentPlayer;
	
	for(i = 0; i < 255; i++){
	
		currentPlayer = nPlayers[i];
		
		if(currentPlayer.id == -1) return;
		if(currentPlayer.bBot) continue;
		if(currentPlayer.HWID != "") continue;
		checkPlayerHWID(i);	
	}
}


function Timer(){
	backupCheckPlayerHWID();
}

function PostBeginPlay(){

	local int i;

	for(i = 0; i < 255; i++){
	
		nPlayers[i].id = -1;
	}
	
	setTimer(10.0, True);
		
}



function ModifyPlayer(Pawn Other){

	local int currentPID;

	if(Other.PlayerReplicationInfo != None && Other.bIsPlayer){

		currentPID = getPlayerIndex(Other.PlayerReplicationInfo);

		if(currentPID == -1){
			currentPID = InsertNewPlayer(Other);
		}	
	
		if(currentPID != -1){
			
			if(!Other.PlayerReplicationInfo.bIsABot){
				checkPlayerHWID(currentPID);
			}
		}
	}

	if (NextMutator != None)
      NextMutator.ModifyPlayer(Other);
}



defaultproperties
{}
