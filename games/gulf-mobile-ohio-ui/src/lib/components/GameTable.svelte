<script lang="ts">
    import { untrack } from 'svelte'
    import {
        ScalingWrapper,
        DefaultSideContent,
        DefaultTableLayout,
        GameSession
    } from '@tabletop/frontend-components'
    import type {
        HydratedGulfMobileOhioGameState,
        GulfMobileOhioGameState
    } from '@tabletop/gulf-mobile-ohio'
    import History from '$lib/components/History.svelte'
    import PlayersPanel from '$lib/components/PlayersPanel.svelte'
    import Board from '$lib/components/Board.svelte'
    import { GulfMobileOhioGameSession } from '$lib/model/session.svelte'
    import { setGameSession } from '$lib/model/sessionContext.svelte'

    let {
        gameSession
    }: { gameSession: GameSession<GulfMobileOhioGameState, HydratedGulfMobileOhioGameState> } =
        $props()

    function gulfMobileOhioSession(
        session: GameSession<GulfMobileOhioGameState, HydratedGulfMobileOhioGameState>
    ): GulfMobileOhioGameSession {
        if (session instanceof GulfMobileOhioGameSession) {
            return session
        }
        throw new Error('GameTable expected a GulfMobileOhioGameSession')
    }

    setGameSession(untrack(() => gulfMobileOhioSession(gameSession)))
</script>

<DefaultTableLayout>
    {#snippet sideContent()}
        <DefaultSideContent>
            {#snippet playersPanel()}
                <PlayersPanel />
            {/snippet}
            {#snippet history()}
                <History />
            {/snippet}
        </DefaultSideContent>
    {/snippet}
    {#snippet gameContent()}
        <div class="grow-0 overflow-hidden" style="flex:1;">
            <ScalingWrapper justify="center" controls="bottom-left">
                <Board />
            </ScalingWrapper>
        </div>
    {/snippet}
</DefaultTableLayout>
