<script lang="ts">
    import { untrack } from 'svelte'
    import {
        ScalingWrapper,
        DefaultSideContent,
        DefaultTableLayout,
        GameSession
    } from '@tabletop/frontend-components'
    import type { HydratedSncfGameState, SncfGameState } from '@tabletop/sncf'
    import History from '$lib/components/History.svelte'
    import PlayersPanel from '$lib/components/PlayersPanel.svelte'
    import Board from '$lib/components/Board.svelte'
    import { SncfGameSession } from '$lib/model/session.svelte'
    import { setGameSession } from '$lib/model/sessionContext.svelte'

    let { gameSession }: { gameSession: GameSession<SncfGameState, HydratedSncfGameState> } =
        $props()

    function sncfSession(
        session: GameSession<SncfGameState, HydratedSncfGameState>
    ): SncfGameSession {
        if (session instanceof SncfGameSession) {
            return session
        }
        throw new Error('GameTable expected a SncfGameSession')
    }

    setGameSession(untrack(() => sncfSession(gameSession)))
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
