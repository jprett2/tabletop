// Build Railroad Track: pick the railroad, place its track one cube at a time, end the build after
// the first; the build finishes by itself at five track, an empty box or no hex left to enter.
export enum ActionType {
    ChooseBuild = 'ChooseBuild',
    BuildTrack = 'BuildTrack',
    EndBuild = 'EndBuild',
    FinishBuild = 'FinishBuild'
}
