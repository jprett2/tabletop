<script lang="ts">
    import { untrack } from 'svelte'
    import {
        ScalingWrapper,
        DefaultSideContent,
        DefaultTableLayout,
        GameSession
    } from '@tabletop/frontend-components'
    import type {
        HydratedColoradoMidlandGameState,
        ColoradoMidlandGameState
    } from '@tabletop/colorado-midland'
    import History from '$lib/components/History.svelte'
    import PlayersPanel from '$lib/components/PlayersPanel.svelte'
    import Board from '$lib/components/Board.svelte'
    import { ColoradoMidlandGameSession } from '$lib/model/session.svelte'
    import { setGameSession } from '$lib/model/sessionContext.svelte'

    let {
        gameSession
    }: { gameSession: GameSession<ColoradoMidlandGameState, HydratedColoradoMidlandGameState> } =
        $props()

    function coloradoMidlandSession(
        session: GameSession<ColoradoMidlandGameState, HydratedColoradoMidlandGameState>
    ): ColoradoMidlandGameSession {
        if (session instanceof ColoradoMidlandGameSession) {
            return session
        }
        throw new Error('GameTable expected a ColoradoMidlandGameSession')
    }

    setGameSession(untrack(() => coloradoMidlandSession(gameSession)))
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
