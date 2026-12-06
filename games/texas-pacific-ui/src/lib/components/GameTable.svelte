<script lang="ts">
    import { untrack } from 'svelte'
    import {
        ScalingWrapper,
        DefaultSideContent,
        DefaultTableLayout,
        GameSession
    } from '@tabletop/frontend-components'
    import type {
        HydratedTexasPacificGameState,
        TexasPacificGameState
    } from '@tabletop/texas-pacific'
    import History from '$lib/components/History.svelte'
    import PlayersPanel from '$lib/components/PlayersPanel.svelte'
    import Board from '$lib/components/Board.svelte'
    import { TexasPacificGameSession } from '$lib/model/session.svelte'
    import { setGameSession } from '$lib/model/sessionContext.svelte'

    let {
        gameSession
    }: { gameSession: GameSession<TexasPacificGameState, HydratedTexasPacificGameState> } = $props()

    function texasPacificSession(
        session: GameSession<TexasPacificGameState, HydratedTexasPacificGameState>
    ): TexasPacificGameSession {
        if (session instanceof TexasPacificGameSession) {
            return session
        }
        throw new Error('GameTable expected a TexasPacificGameSession')
    }

    setGameSession(untrack(() => texasPacificSession(gameSession)))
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
