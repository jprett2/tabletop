// Build Railroad Track: pick the railroad, place its track one cube at a time, end the build after
// the first; the build finishes by itself at five track, an empty box or no hex left to enter.
// Sell and Buy Stock: sell one share, then buy one or two of another railroad.
export enum ActionType {
    ChooseBuild = 'ChooseBuild',
    BuildTrack = 'BuildTrack',
    EndBuild = 'EndBuild',
    FinishBuild = 'FinishBuild',
    SellShare = 'SellShare',
    BuyShares = 'BuyShares'
}
