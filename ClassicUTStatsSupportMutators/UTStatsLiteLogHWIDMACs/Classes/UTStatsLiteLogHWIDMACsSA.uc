//=============================================================================
// NodeUTStatsServerActor.
//=============================================================================
class UTStatsLiteLogHWIDMACsSA expands Actor;


function PostBeginPlay(){

    Log( "---------- Adding UTStats lite HWID,MAC1,MAC2 mutator --------------" );
	Level.Game.BaseMutator.AddMutator(Level.Game.Spawn( class 'UTStatsLiteLogHWIDMACs' ) );

  	Destroy();
}

defaultproperties
{
}
