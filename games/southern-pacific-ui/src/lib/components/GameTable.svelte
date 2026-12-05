<script lang="ts">
    import { untrack } from 'svelte'
    import {
        DefaultSideContent,
        DefaultTableLayout,
        GameSession,
        ScalingWrapper
    } from '@tabletop/frontend-components'
    import type { HydratedSpGameState, SpGameState } from '@tabletop/southern-pacific'
    import Board from '$lib/components/Board.svelte'
    import PlayersPanel from '$lib/components/PlayersPanel.svelte'
    import { SpGameSession } from '$lib/model/session.svelte.js'
    import { setGameSession } from '$lib/model/sessionContext.svelte.js'

    let { gameSession }: { gameSession: GameSession<SpGameState, HydratedSpGameState> } = $props()

    function ensureSpGameSession(
        session: GameSession<SpGameState, HydratedSpGameState>
    ): SpGameSession {
        if (session instanceof SpGameSession) {
            return session
        }
        throw new Error('GameTable expected a Southern Pacific game session')
    }

    setGameSession(untrack(() => ensureSpGameSession(gameSession)))
</script>

<DefaultTableLayout>
    {#snippet sideContent()}
        <DefaultSideContent>
            {#snippet playersPanel()}
                <PlayersPanel />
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
